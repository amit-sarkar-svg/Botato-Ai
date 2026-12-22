import redis from "../../shared/redis/redis.js";


const protect = async (req, res, next) => {
    try {
        const sessionID = req.cookies.sessionID;
        if (!sessionID) {
            return res.status(401).json({ message: "Unauthorized: No session ID found" });
        }

        const sessionData = await redis.get(`session:${sessionID}`);
        if (!sessionData) {
            return res.status(401).json({ message: "Unauthorized: Invalid session ID" });
        }
        
        try {
            req.user = JSON.parse(sessionData);
        } catch {
            // Older sessions stored as "[object Object]" cannot be restored.
            return res.status(401).json({ message: "Unauthorized: Invalid session data" });
        }
        next();

    } catch (error) {
        res.status(500).json({ message: "Error occurred while verifying session", error });
    }
};

export default protect;