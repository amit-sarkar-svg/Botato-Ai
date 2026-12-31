import crypto from "crypto";
import { getAuth } from "firebase-admin/auth";
import { firebaseApp } from "../config/firebase.js";
import User from "../models/user.model.js";
import redis from "../../../shared/redis/redis.js";

const creditCosts = Object.freeze({
    chat: 1,
    search: 1,
    coding: 5,
    pdf: 5,
    pdfrag: 5,
    ppt: 5,
    image: 5,
    imageAnalysis: 5,
});

const internalServiceAuthorized = (req) => {
    const configuredSecret = process.env.INTERNAL_SERVICE_SECRET;
    if (!configuredSecret) return null;
    const expected = Buffer.from(configuredSecret);
    const supplied = Buffer.from(req.get("x-internal-service-secret") ?? "");
    return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
};

const initializeLegacyCredits = async (userId) => {
    await User.updateOne(
        { _id: userId, credits: { $exists: false } },
        { $set: { credits: 100 } },
    );
    const legacyUser = await User.findById(userId).select("credits totalCredits").lean();
    if (legacyUser && legacyUser.totalCredits === undefined) {
        await User.updateOne(
            { _id: userId, totalCredits: { $exists: false } },
            { $set: { totalCredits: Number.isFinite(legacyUser.credits) ? legacyUser.credits : 100 } },
        );
    }
    await User.updateOne(
        { _id: userId, plan: { $exists: false } },
        { $set: { plan: "free", planExpireDate: null } },
    );
};

export const login = async (req, res) => {
    try {
        const { firebaseId, name, email, avatar, token } = req.body;
        const decodedToken = await getAuth(firebaseApp).verifyIdToken(token);
        let user = await User.findOne({ firebaseId: decodedToken.uid });
        if (!user) {
            user = await User.create({ 
                firebaseId: decodedToken.uid,
                name: decodedToken.name || name,
                email: decodedToken.email || email,
                avatar: decodedToken.picture || avatar
            });
        }

        const sessionID = crypto.randomUUID();
        await redis.set(`session:${sessionID}`, JSON.stringify({
            userId: user._id ,
            name: user.name,
            email: user.email,
            avatar: user.avatar
        }), 'EX', 3 * 24 * 60 * 60); // 3 days expiration
        
        res.cookie("sessionID", sessionID, {
            httpOnly: true,
            secure: false, // Set to true in production
            sameSite: "strict",
            maxAge: 3 * 24 * 60 * 60 * 1000 // 1 day
        });

        res.json({ message: "Login successful", user });

    } catch (error) {
        res.status(500).json({ message: "Error occurred while logging in", error });
    }
};

export const logout = async (req, res) => {
    try {
        const sessionID = req.cookies.sessionID;
        if (sessionID) {
            await redis.del(`session:${sessionID}`);
            res.clearCookie("sessionID");
            res.json({ message: "Logout successful" });
        } else {
            res.status(400).json({ message: "No active session found" });
        }
    } catch (error) {
        res.status(500).json({ message: "Error occurred while logging out", error });
    }
};

export const getProfile = async (req, res) => {
    const sessionID = req.cookies?.sessionID;
    if (!sessionID) return res.status(401).json({ message: "No active session" });

    try {
        const sessionData = await redis.get(`session:${sessionID}`);
        if (!sessionData) return res.status(401).json({ message: "Session expired" });

        let session;
        try {
            session = JSON.parse(sessionData);
        } catch {
            return res.status(401).json({ message: "Invalid session" });
        }
        if (!session?.userId) return res.status(401).json({ message: "Invalid session" });

        const user = await User.findById(session.userId)
            .select("name email avatar credits totalCredits plan planExpireDate")
            .lean();
        if (!user) return res.status(404).json({ message: "User not found" });
        return res.status(200).json({ user });
    } catch (error) {
        console.error("Failed to fetch user profile:", error.message);
        return res.status(500).json({ message: "Could not fetch user profile" });
    }
};

export const updateUserPayment = async (req, res) => {
    const authorized = internalServiceAuthorized(req);
    if (authorized === null) {
        return res.status(503).json({ message: "Internal payment updates are not configured" });
    }
    if (!authorized) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    const { userId, paymentId, planId, credits, validityDays } = req.body ?? {};
    if (
        typeof userId !== "string" ||
        !/^[a-f\d]{24}$/i.test(userId) ||
        typeof paymentId !== "string" || !paymentId ||
        !["standard", "premium"].includes(planId) ||
        !Number.isInteger(credits) || credits <= 0 ||
        !Number.isInteger(validityDays) || validityDays <= 0
    ) {
        return res.status(400).json({ message: "Invalid payment update" });
    }

    try {
        await initializeLegacyCredits(userId);
        const updatedUser = await User.findOneAndUpdate(
            { _id: userId, processedPaymentIds: { $ne: paymentId } },
            {
                $inc: { credits, totalCredits: credits },
                $set: {
                    plan: planId,
                    planExpireDate: new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000),
                },
                $addToSet: { processedPaymentIds: paymentId },
            },
            { new: true, runValidators: true },
        ).select("credits totalCredits plan planExpireDate");

        if (updatedUser) {
            return res.status(200).json({ message: "Payment applied", alreadyApplied: false, user: updatedUser });
        }

        const user = await User.findById(userId).select("credits totalCredits plan planExpireDate");
        if (!user) return res.status(404).json({ message: "User not found" });
        return res.status(200).json({ message: "Payment was already applied", alreadyApplied: true, user });

    } catch (error) {
        console.error("Failed to apply payment to user:", error.message);
        return res.status(500).json({ message: "Could not apply payment" });
    }
};

export const deductCredits = async (req, res) => {
    const authorized = internalServiceAuthorized(req);
    if (authorized === null) {
        return res.status(503).json({ message: "Internal credit deductions are not configured" });
    }
    if (!authorized) return res.status(401).json({ message: "Unauthorized" });

    const { userId, agentId, operationId } = req.body ?? {};
    const cost = creditCosts[agentId];
    if (
        typeof userId !== "string" || !/^[a-f\d]{24}$/i.test(userId) ||
        !cost || typeof operationId !== "string" || !/^[a-f\d-]{36}$/i.test(operationId)
    ) {
        return res.status(400).json({ message: "Invalid credit deduction request" });
    }

    try {
        await initializeLegacyCredits(userId);
        const now = new Date();
        const user = await User.findOneAndUpdate(
            {
                _id: userId,
                credits: { $gte: cost },
                processedCreditCharges: { $ne: operationId },
                $and: [
                    { $or: [
                        { plan: "free" },
                        { plan: { $in: ["standard", "premium"] }, planExpireDate: { $gt: now } },
                    ] },
                ],
            },
            {
                $inc: { credits: -cost },
                $addToSet: { processedCreditCharges: operationId },
            },
            { new: true, runValidators: true },
        ).select("credits totalCredits plan planExpireDate");

        if (user) {
            return res.status(200).json({
                message: "Credits deducted",
                charged: cost,
                alreadyCharged: false,
                user,
            });
        }

        const currentUser = await User.findById(userId)
            .select("+processedCreditCharges credits totalCredits plan planExpireDate");
        if (!currentUser) return res.status(404).json({ message: "User not found" });
        if (currentUser.processedCreditCharges?.includes(operationId)) {
            return res.status(200).json({
                message: "Credits were already deducted for this request",
                charged: cost,
                alreadyCharged: true,
                user: currentUser,
            });
        }
        if (currentUser.plan !== "free" && (!currentUser.planExpireDate || currentUser.planExpireDate <= now)) {
            return res.status(403).json({ message: "Your credit plan has expired", credits: currentUser.credits });
        }
        if (currentUser.credits < cost) {
            return res.status(402).json({
                message: `This ${agentId} request needs ${cost} credits; your balance is ${currentUser.credits}.`,
                requiredCredits: cost,
                availableCredits: currentUser.credits,
            });
        }
        return res.status(409).json({ message: "Could not reserve credits; retry the request." });
    } catch (error) {
        console.error("Failed to deduct credits:", error.message);
        return res.status(500).json({ message: "Could not deduct credits" });
    }
};

export const refundCredits = async (req, res) => {
    const authorized = internalServiceAuthorized(req);
    if (authorized === null) {
        return res.status(503).json({ message: "Internal credit refunds are not configured" });
    }
    if (!authorized) return res.status(401).json({ message: "Unauthorized" });

    const { userId, operationId, agentId } = req.body ?? {};
    const cost = creditCosts[agentId];
    if (
        typeof userId !== "string" || !/^[a-f\d]{24}$/i.test(userId) ||
        !cost || typeof operationId !== "string" || !/^[a-f\d-]{36}$/i.test(operationId)
    ) {
        return res.status(400).json({ message: "Invalid credit refund request" });
    }

    try {
        const user = await User.findOneAndUpdate(
            {
                _id: userId,
                processedCreditCharges: operationId,
                refundedCreditCharges: { $ne: operationId },
            },
            {
                $inc: { credits: cost },
                $addToSet: { refundedCreditCharges: operationId },
            },
            { new: true },
        ).select("credits totalCredits plan planExpireDate");
        if (user) {
            return res.status(200).json({ message: "Credits refunded", refunded: true, user });
        }

        const currentUser = await User.findById(userId).select("+refundedCreditCharges credits totalCredits plan planExpireDate");
        if (!currentUser) return res.status(404).json({ message: "User not found" });
        if (currentUser.refundedCreditCharges?.includes(operationId)) {
            return res.status(200).json({ message: "Credits were already refunded", refunded: false, user: currentUser });
        }
        return res.status(409).json({ message: "No matching credit charge was found" });
    } catch (error) {
        console.error("Failed to refund credits:", error.message);
        return res.status(500).json({ message: "Could not refund credits" });
    }
};
