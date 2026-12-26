import axios from "axios";
import graph from "../graph/graph.js";
import { addMessage, getMemory } from "../config/memory.js";


export async function agent(req, res) {
    const { prompt, conversationId, agent } = req.body ?? {};
    const requestedAgent = ["auto", "chat", "search", "coding", "pdf", "ppt", "image"].includes(agent)
        ? agent
        : "auto";

    const userId = req.get("x-user-id");
    if (!userId) return res.status(401).json({ message: "Sign in to send a message." });
    if (typeof prompt !== "string" || !prompt.trim() ||
        typeof conversationId !== "string" || !/^[a-f0-9]{24}$/i.test(conversationId)) {
        return res.status(400).json({ message: "Provide a message and a valid conversation." });
    }

    const save = (role, content) => axios.post(
        `${process.env.CHAT_SERVICE}/save-conversation`,
        { conversationId, role, content },
        { headers: { "x-user-id": userId }, timeout: 15000 }
    );

    try {
        // This also verifies ownership through the chat service and warms the cache.
        await getMemory(conversationId, userId);
        await save("user", prompt);
        await addMessage(conversationId, userId, "user", prompt);
        const result = await graph.invoke({ prompt, conversationId, userId, agent: requestedAgent });
        if (typeof result.ai_response !== "string" || !result.ai_response.trim()) {
            return res.status(502).json({ message: "The selected agent returned no reply." });
        }
        await save("assistant", result.ai_response);
        await addMessage(conversationId, userId, "assistant", result.ai_response);
        return res.json({ conversationId, agent: result.agent, ai_response: result.ai_response });
    } catch (error) {
        console.error("Agent request failed:", error.message);
        return res.status(502).json({ message: "Could not complete the agent request." });
    }
}
