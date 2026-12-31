import express from "express";
import fs from "node:fs/promises";
import { agent } from "../controllers/agent.controller.js";
import upload from "../config/multer.js";

const router = express.Router();
const parseUpload = (req, res, next) => {
  upload.single("file")(req, res, (error) => {
    if (!error) return next();
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    return res.status(tooLarge ? 413 : 400).json({
      message: tooLarge ? "Attachments must be 10 MB or smaller." : error.message,
    });
  });
};

router.post("/chat", parseUpload, async (req, res, next) => {
  try {
    await agent(req, res, next);
  } finally {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
  }
});

export default router;
