import Payment from "../models/payment.model.js";
import { plans } from "../config/plans.js";

export const getPlans = (_req, res) => res.status(200).json({ plans });

export const getPaymentHistory = async (req, res) => {
    const userId = req.get("x-user-id");
    if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
    }

    try {
        const payments = await Payment.find({ userId })
            .sort({ createdAt: -1 })
            .select("amount orderId currency paymentId credits plan status paymentMethod createdAt updatedAt")
            .lean();
        return res.status(200).json({ payments });
    } catch (error) {
        console.error("Failed to fetch payment history:", error);
        return res.status(500).json({ message: "Could not fetch payment history" });
    }
};
