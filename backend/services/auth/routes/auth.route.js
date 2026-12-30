import express from "express";
import { getProfile, login, logout, updateUserPayment } from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/login", login);
router.get("/logout", logout);
router.get("/profile", getProfile);
router.post("/internal/payments/apply", updateUserPayment);

export default router;
