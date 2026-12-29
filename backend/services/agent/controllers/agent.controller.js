import axios from "axios";
import graph from "../graph/graph.js";
import { addMessage, getMemory } from "../config/memory.js";

const validAgents = new Set(["auto", "chat", "search", "coding", "pdf", "ppt", "image"]);

const normalizeImages = (images) =>
    Array.isArray(images)
        ? images
            .map((image) => {
                const value = typeof image === "string" ? { url: image } : image;
                if (!value || typeof value.url !== "string") return null;
                return {
                    url: value.url,
                    ...(typeof value.name === "string"
                        ? { name: value.name.slice(0, 200) }
                        : {}),
                    ...(typeof value.description === "string"
                        ? { description: value.description }
                        : {}),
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
    const save = (role, content, images = [], agent = undefined, artifacts = []) =>
        axios.post(
            `${process.env.CHAT_SERVICE}/save-conversation`,
            { conversationId, role, content, images, agent, artifacts },
            { headers: { "x-user-id": userId }, timeout: 15000 },
        );

    try {
        // Loading verifies conversation ownership before any message is written.
        await getMemory(conversationId, userId);
        await save("user", prompt, inputImages);
        await addMessage(conversationId, userId, "user", prompt, inputImages);

        const result = await graph.invoke({
            prompt: prompt.trim(),
            conversationId,
            userId,
            agent: selectedAgent,
            images: inputImages,
        });
        const responseText = result?.ai_response;
        if (typeof responseText !== "string" || !responseText.trim()) {
            return res.status(502).json({ message: "The selected agent returned no reply." });
        }

        const responseImages = normalizeImages(result.images);
        const responseArtifacts = Array.isArray(result.artifacts)
            ? result.artifacts
            : [];
        await save(
            "assistant",
            responseText,
            responseImages,
            result.agent,
            responseArtifacts,
        );
        await addMessage(
            conversationId,
            userId,
            "assistant",
            responseText,
            responseImages,
        );

        return res.json({
            conversationId,
            agent: result.agent,
            ai_response: responseText,
            images: responseImages,
            artifacts: responseArtifacts,
        });
    } catch (error) {
        console.error("Agent request failed:", error.message);
        return res.status(502).json({ message: "Could not complete the agent request." });
    }
}
