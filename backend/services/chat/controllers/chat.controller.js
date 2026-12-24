import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";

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
        const {conversationId, role, content} = req.body;
        const userId = req.get("x-user-id");
        if (!userId) {
            return res.status(401).json({ message: "User identity is required" });
        }
        const conversation = await Conversation.exists({ _id: conversationId, userId });
        if (!conversation) {
            return res.status(404).json({ message: "Conversation not found" });
        }
        const message = await Message.create({
            conversationId,
            role,
            content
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