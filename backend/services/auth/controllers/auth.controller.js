import crypto from "crypto";
import { getAuth } from "firebase-admin/auth";
import { firebaseApp } from "../config/firebase.js";
import User from "../models/user.model.js";
import redis from "../../../shared/redis/redis.js";


const login = async (req, res) => {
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
        await redis.set(`session:${sessionID}`,{json: JSON.stringify({ 
            userId: user._id ,
            name: user.name,
            email: user.email,
            avatar: user.avatar
        })}, 'EX', 3 * 24 * 60 * 60); // 3 days expiration
        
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

const logout = async (req, res) => {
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

export { login, logout };   