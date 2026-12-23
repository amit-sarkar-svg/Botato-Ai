import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";

const createConversation = async (req, res) => {
    try {
        const userId = req.headers["x-user-id"];
        console.log("User ID from headers:", userId);
        const conversation = await Conversation.create({
            userId: userId,
            title: req.body.title || "New Chat"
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
            userId: userId,
            title: req.body.title || "New Chat"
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
        const updatedConversation = await Conversation.findByIdAndUpdate(
            conversationId,
            { title },
            { new: true }
        );
        res.status(200).json(updatedConversation);

    } catch (error) {
        console.error("Error updating conversation:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const saveConversation = async (req, res) => {
    try {
        const {conversationId, role, content} = req.body;
        const message = await Message.create({
            conversationId,
            role,
            content
        }).sort({ createdAt: -1 })
        res.status(201).json(message);

    } catch (error) {
        console.error("Error saving message:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getMessages = async (req, res) => {
    try {
        const {conversationId, role, content} = req.body;
        const messages = await Message.find({
            conversationId:req.params.conversationId,
        });
        res.status(201).json(messages);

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