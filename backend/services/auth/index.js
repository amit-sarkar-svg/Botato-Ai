import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import router from "./routes/auth.route.js";


const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/", router);
const PORT = process.env.PORT || 8001;


app.get("/", (req, res) => {
    res.send("Hello from the auth service!");
});

app.listen(PORT, () => {
    console.log(`Auth server is running on port ${PORT}`);
    connectDB();
});