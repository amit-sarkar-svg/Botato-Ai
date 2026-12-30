import express from "express";
import { getPaymentHistory, getPlans } from "../controllers/billing.controller.js";

const router = express.Router();

router.get("/plans", getPlans);
router.get("/payments", getPaymentHistory);

export default router;
