import "dotenv/config";
import express from "express";
import connectDB from "./config/db.js";
import router from "./routes/agent.route.js";


const app = express();
app.use(express.json());
app.use("/",router);
const PORT = process.env.PORT || 8001;

app.get("/", (req, res) => {
    res.send("Hello from the agent service!");
});

app.listen(PORT, () => {
    console.log(`Agent server is running on port ${PORT}`);
    connectDB();
});