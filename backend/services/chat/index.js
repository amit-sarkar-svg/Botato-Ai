import dotenv  from "dotenv";
import express from "express";
import connectDB from "./config/db.js";
import router from "./routes/chat.route.js";

dotenv.config();

const app = express();
app.use(express.json({ limit: "2mb" }));
const PORT = process.env.PORT || 8001;

app.use("/", router)


app.get("/", (req, res) => {
    res.send("Hello from the chat service!");
});

app.listen(PORT, () => {
    console.log(`Chat server is running on port ${PORT}`);
    connectDB();
});
