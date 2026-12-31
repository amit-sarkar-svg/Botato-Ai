import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import mongoose from "mongoose";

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

const normalizeArtifacts = (artifacts) =>
    Array.isArray(artifacts)
        ? artifacts
            .slice(0, 100)
            .map((artifact, index) => {
                if (!artifact || typeof artifact !== "object") return null;
                const files = Array.isArray(artifact.files)
                    ? artifact.files
                        .slice(0, 100)
                        .filter(
                            (file) =>
                                file &&
                                typeof file.name === "string" &&
                                typeof file.content === "string",
                        )
                        .map((file) => ({
                            name: file.name.slice(0, 500),
                            content: file.content,
                            ...(typeof file.language === "string"
                                ? { language: file.language.slice(0, 80) }
                                : {}),
                        }))
                    : [];
                return {
                    id: Number.isInteger(artifact.id) ? artifact.id : index,
                    name: typeof artifact.name === "string"
                        ? artifact.name.slice(0, 500)
                        : `Artifact ${index + 1}`,
                    type: typeof artifact.type === "string"
                        ? artifact.type.slice(0, 80)
                        : "file",
                    ...(typeof artifact.url === "string"
                        ? { url: artifact.url.slice(0, 1500000) }
                        : {}),
                    ...(typeof artifact.language === "string"
                        ? { language: artifact.language.slice(0, 80) }
                        : {}),
                    ...(typeof artifact.content === "string"
                        ? { content: artifact.content }
                        : {}),
                    ...(files.length ? { files } : {}),
                };
            })
            .filter(Boolean)
        : [];

const createConversation = async (req, res) => {
    try {
        const userId = req.headers["x-user-id"];
        console.log("User ID from headers:", userId);
        const conversation = await Conversation.create({
            userId: userId,
            title: req.body?.title || "New Chat"
        });
        res.status(201).json(conversation);
    } catch (error) {
        console.error("Error creating conversation:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getConversation = async (req, res) => {
    try {
        const userId = req.headers["x-user-id"];
        console.log("User ID from headers:", userId);
        const conversation = await Conversation.find({
            userId
        }).sort({ createdAt: -1 })

        res.status(200).json(conversation);

    } catch (error) {
        console.error("Error fetching conversation:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateConversation = async (req, res) => {
    try {
        const { conversationId, title } = req.body;
        const updatedConversation = await Conversation.findOneAndUpdate(
            { _id: conversationId, userId: req.get("x-user-id") },
            { title },
            { new: true }
        );
        if (!updatedConversation) return res.status(404).json({ message: "Conversation not found" });
        res.status(200).json(updatedConversation);

    } catch (error) {
        console.error("Error updating conversation:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const saveConversation = async (req, res) => {
    try {
        const { conversationId, role, content, agent } = req.body ?? {};
        const userId = req.get("x-user-id");
        if (!userId) {
            return res.status(401).json({ message: "User identity is required" });
        }
        if (
            !mongoose.isValidObjectId(conversationId) ||
            !["user", "assistant"].includes(role) ||
            typeof content !== "string" ||
            !content.trim() ||
            (agent !== undefined &&
                !["chat", "search", "coding", "pdf", "pdfrag", "ppt", "image", "imageAnalysis"].includes(agent))
        ) {
            return res.status(400).json({ message: "Provide a valid conversation, role, and message." });
        }
        const conversation = await Conversation.exists({ _id: conversationId, userId });
        if (!conversation) {
            return res.status(404).json({ message: "Conversation not found" });
        }
        const message = await Message.create({
            conversationId,
            role,
            content,
            artifacts: normalizeArtifacts(req.body?.artifacts),
            ...(typeof agent === "string" ? { agent } : {}),
            images: normalizeImages(req.body?.images),
        })
        res.status(201).json(message);

    } catch (error) {
        console.error("Error saving message:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getMessages = async (req, res) => {
    try {
        const conversationId = req.params.conversationId;
        const userId = req.get("x-user-id");
        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).json({ message: "Invalid conversation ID." });
        }
        if (!userId || !await Conversation.exists({ _id: conversationId, userId })) {
            return res.status(404).json({ message: "Conversation not found" });
        }
        const messages = await Message.find({
            conversationId
        }).sort({ createdAt: 1, _id: 1 });
        res.status(200).json(messages);

    } catch (error) {
        console.error("Error fetching messages:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};


export {
    createConversation,
    getConversation,
    updateConversation,
    saveConversation,
    getMessages
};
