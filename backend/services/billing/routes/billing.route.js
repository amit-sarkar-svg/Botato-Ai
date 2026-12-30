import express from "express";
import { createOrder, getPaymentHistory, getPlans, verifyPayment } from "../controllers/billing.controller.js";

const router = express.Router();
router.post("/orders", createOrder);
router.post("/create-payment", createOrder);
router.post("/verify-payment", verifyPayment);
router.get("/plans", getPlans);
router.get("/payments", getPaymentHistory);

export default router;
