import express from "express";
import {
    createConversation,
    getConversation,
    updateConversation,
    saveConversation,
    getMessages
} from "../controllers/chat.controller.js";

const router = express.Router();

router.post("/create-conversation", createConversation);
router.get("/create-conversation", createConversation);
router.get("/get-conversation", getConversation);
router.post("/update-conversation", updateConversation);
router.post("/save-conversation", saveConversation);
router.get("/get-messages/:conversationId", getMessages);

export default router;
