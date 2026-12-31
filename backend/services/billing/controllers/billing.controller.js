import crypto from "node:crypto";
import axios from "axios";
import Payment from "../models/payment.model.js";
import { getPlanById, plans } from "../config/plans.js";
import { razorpay } from "../config/razorpay.js";

const userIdFromRequest = (req) => req.get("x-user-id");

export const getPlans = (_req, res) => res.status(200).json({ plans });

export const createOrder = async (req, res) => {
    const userId = userIdFromRequest(req);
    const { planId } = req.body ?? {};
    if (!userId) return res.status(401).json({ message: "Authentication required" });

    const plan = getPlanById(planId);
    if (!plan) return res.status(400).json({ message: "Invalid plan" });
    if (plan.price <= 0) {
        return res.status(400).json({ message: "The free plan does not require checkout" });
    }

    try {
        const order = await razorpay.orders.create({
            amount: Math.round(plan.price * 100),
            currency: plan.currency,
            receipt: crypto.randomUUID(),
            notes: { userId, planId: plan.id },
        });

        await Payment.create({
            userId,
            amount: plan.price,
            orderId: order.id,
            currency: plan.currency,
            credits: plan.credits,
            plan: plan.id,
            status: "pending",
        });

        return res.status(201).json({
            keyId: process.env.RAZORPAY_KEY_ID,
            order: {
                id: order.id,
                amount: order.amount,
                currency: order.currency,
            },
            plan,
        });
    } catch (error) {
        console.error("Could not create Razorpay order:", error.message);
        return res.status(502).json({ message: "Could not create payment order" });
    }
};

export const verifyPayment = async (req, res) => {
    const userId = userIdFromRequest(req);
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body ?? {};
    if (!userId) return res.status(401).json({ message: "Authentication required" });
    if (![razorpayOrderId, razorpayPaymentId, razorpaySignature].every((value) => typeof value === "string" && value.length > 0)) {
        return res.status(400).json({ message: "Missing Razorpay payment details" });
    }

    try {
        const payment = await Payment.findOne({ orderId: razorpayOrderId, userId });
        if (!payment) return res.status(404).json({ message: "Payment order not found" });

        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpayOrderId}|${razorpayPaymentId}`)
            .digest();
        const suppliedSignature = Buffer.from(razorpaySignature, "hex");
        if (suppliedSignature.length !== expectedSignature.length || !crypto.timingSafeEqual(expectedSignature, suppliedSignature)) {
            return res.status(400).json({ message: "Invalid payment signature" });
        }

        // A previous verification may have applied the credits even if the
        // browser timed out before receiving the response. Preserve safe retries
        // without repeating the Razorpay lookup or credit fulfillment.
        if (payment.creditStatus === "applied" && payment.paymentId === razorpayPaymentId) {
            return res.status(200).json({
                message: "Payment was already verified and credits were applied",
                payment,
                alreadyApplied: true,
            });
        }

        const razorpayPayment = await razorpay.payments.fetch(razorpayPaymentId);
        if (
            razorpayPayment.order_id !== payment.orderId ||
            razorpayPayment.amount !== Math.round(payment.amount * 100) ||
            razorpayPayment.currency !== payment.currency ||
            razorpayPayment.status !== "captured"
        ) {
            return res.status(400).json({ message: "Payment is not captured for this order" });
        }

        payment.paymentId = razorpayPayment.id;
        payment.paymentMethod = razorpayPayment.method ?? null;
        payment.status = "paid";
        await payment.save();

        const authServiceUrl = process.env.AUTH_SERVICE_URL || process.env.AUTH_SERVICE || process.env.Auth_SERVICE;
        if (!authServiceUrl || !process.env.INTERNAL_SERVICE_SECRET) {
            console.error("Auth service URL or INTERNAL_SERVICE_SECRET is not configured");
            return res.status(503).json({
                message: "Payment received; credit fulfillment is temporarily unavailable",
                paymentStatus: payment.status,
                creditStatus: payment.creditStatus,
            });
        }

        const plan = getPlanById(payment.plan);
        if (!plan) {
            return res.status(503).json({
                message: "Payment received; this plan is no longer available for credit fulfillment",
                paymentStatus: payment.status,
                creditStatus: payment.creditStatus,
            });
        }

        let fulfillment;
        try {
            fulfillment = await axios.post(`${authServiceUrl.replace(/\/$/, "")}/internal/payments/apply`, {
                userId: payment.userId,
                paymentId: payment.paymentId,
                planId: payment.plan,
                credits: payment.credits,
                validityDays: plan.validityDays,
            }, {
                headers: { "x-internal-service-secret": process.env.INTERNAL_SERVICE_SECRET },
                timeout: 10000,
            });
        } catch (error) {
            console.error("Payment captured but credit fulfillment failed:", error.message);
            return res.status(503).json({
                message: "Payment received; credit fulfillment is pending. Retry verification shortly.",
                paymentStatus: payment.status,
                creditStatus: payment.creditStatus,
            });
        }

        payment.creditStatus = "applied";
        payment.creditsAppliedAt = payment.creditsAppliedAt || new Date();
        await payment.save();

        return res.status(200).json({
            message: "Payment verified and credits applied",
            payment,
            user: fulfillment.data?.user,
        });
    } catch (error) {
        console.error("Could not verify/apply payment:", error.message);
        return res.status(502).json({ message: "Payment verification or account update failed; retry verification" });
    }
};

export const getPaymentHistory = async (req, res) => {
    const userId = userIdFromRequest(req);
    if (!userId) return res.status(401).json({ message: "Authentication required" });

    try {
        const payments = await Payment.find({ userId })
            .sort({ createdAt: -1 })
            .select("amount orderId currency paymentId credits plan status creditStatus creditsAppliedAt paymentMethod createdAt updatedAt")
            .lean();
        return res.status(200).json({ payments });
    } catch (error) {
        console.error("Failed to fetch payment history:", error.message);
        return res.status(500).json({ message: "Could not fetch payment history" });
    }
};
