import express from "express";
import { deductCredits, getProfile, login, logout, refundCredits, updateUserPayment } from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/login", login);
router.get("/logout", logout);
router.get("/profile", getProfile);
router.post("/internal/payments/apply", updateUserPayment);
router.post("/internal/credits/deduct", deductCredits);
router.post("/internal/credits/refund", refundCredits);


export default router;
