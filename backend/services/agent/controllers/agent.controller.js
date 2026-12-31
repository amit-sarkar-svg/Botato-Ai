import crypto from "node:crypto";
import axios from "axios";
import graph from "../graph/graph.js";
import routeAgent from "../graph/router.js";
import { addMessage, getMemory } from "../config/memory.js";
import redis from "../../../shared/redis/redis.js";
import { deductCredits, refundCredits } from "../utils/deductCredits.js";

const validAgents = new Set(["auto", "chat", "search", "coding", "pdf", "pdfrag", "ppt", "image", "imageAnalysis"]);

const normalizeImages = (images) =>
    Array.isArray(images)
        ? images
            .map((image) => {
                const value = typeof image === "string" ? { url: image } : image;
                if (!value || typeof value.url !== "string") return null;
                return {
                    url: value.url,
                    ...(typeof value.name === "string" ? { name: value.name.slice(0, 200) } : {}),
                    ...(typeof value.description === "string" ? { description: value.description } : {}),
                };
            })
            .filter(Boolean)
        : [];

export async function agent(req, res) {
    const { prompt, conversationId, agent: requestedAgent } = req.body ?? {};
    const userId = req.get("x-user-id");

    if (!userId) {
        return res.status(401).json({ message: "Sign in to send a message." });
    }
    if (
        typeof prompt !== "string" ||
        !prompt.trim() ||
        typeof conversationId !== "string" ||
        !/^[a-f0-9]{24}$/i.test(conversationId)
    ) {
        return res.status(400).json({ message: "Provide a message and a valid conversation." });
    }

    const selectedAgent = validAgents.has(requestedAgent) ? requestedAgent : "auto";
    const inputImages = normalizeImages(req.body?.images);
    const operationId = crypto.randomUUID();
    const save = (role, content, images = [], agent = undefined, artifacts = []) =>
        axios.post(
            `${process.env.CHAT_SERVICE}/save-conversation`,
            { conversationId, role, content, images, agent, artifacts },
            { headers: { "x-user-id": userId }, timeout: 15000 },
        );

    let debit;
    let chargedAgent;
    let requestCompleted = false;
    try {
        // Check ownership before charging or saving any content.
        const memory = await getMemory(conversationId, userId);
        let ragContext = null;
        if (!req.file) {
            ragContext = await redis.get(`rag:context:${userId}:${conversationId}`).catch(() => null);
            if (!ragContext) {
                ragContext = await redis.get(`rag:pdf:${userId}:${conversationId}`).catch(() => null);
            }
        }
        const hasRagContext = !req.file && (Boolean(ragContext) || memory.some(
            (message) => message.role === "user" && /(?:^|\n)Attached (?:PDF|image):/i.test(message.content),
        ));

        // Resolve Auto before charging so the selected agent's actual price is used.
        const routed = await routeAgent({
            prompt: prompt.trim(),
            agent: selectedAgent,
            file: req.file,
            hasRagContext,
        });
        const resolvedAgent = validAgents.has(routed?.agent) && routed.agent !== "auto"
            ? routed.agent
            : "chat";

        chargedAgent = resolvedAgent;
        debit = await deductCredits(userId, resolvedAgent, operationId);

        await save("user", prompt, inputImages);
        await addMessage(conversationId, userId, "user", prompt, inputImages);

        const result = await graph.invoke({
            prompt: prompt.trim(),
            conversationId,
            userId,
            agent: resolvedAgent,
            images: inputImages,
            file: req.file,
            hasRagContext,
            ragContext,
        });
        const responseText = result?.ai_response;
        if (typeof responseText !== "string" || !responseText.trim()) {
            throw new Error("The selected agent returned no reply.");
        }

        const responseImages = normalizeImages(result.images);
        const responseArtifacts = Array.isArray(result.artifacts) ? result.artifacts : [];
        await save("assistant", responseText, responseImages, result.agent, responseArtifacts);
        await addMessage(conversationId, userId, "assistant", responseText, responseImages);
        requestCompleted = true;

        return res.json({
            conversationId,
            agent: result.agent,
            ai_response: responseText,
            images: responseImages,
            artifacts: responseArtifacts,
            credits: debit.user?.credits,
            creditsCharged: debit.charged,
        });
    } catch (error) {
        let refunded = false;
        // A timeout can happen after auth commits the debit but before its reply
        // reaches this service, so use the same operation ID to safely probe/refund.
        if ((debit || error.status === 503) && chargedAgent && !requestCompleted) {
            try {
                await refundCredits(userId, chargedAgent, operationId);
                refunded = true;
            } catch (refundError) {
                console.error("Could not refund credits after agent failure:", refundError.message);
            }
        }

        console.error("Agent request failed:", error.message);
        if (error.status === 402 || error.status === 403) {
            return res.status(error.status).json(error.details || { message: error.message });
        }
        if (error.status === 503 && !debit) {
            return res.status(503).json({ message: error.message });
        }
        return res.status(502).json({
            message: refunded
                ? "Could not complete the agent request. The credits were restored. Please retry."
                : debit
                    ? "Could not complete the agent request. Credit refund could not be confirmed; retry shortly or contact support."
                    : "Could not complete the agent request.",
        });
    }
}
