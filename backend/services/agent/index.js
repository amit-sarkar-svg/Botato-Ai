import  dotenv  from "dotenv";
import express from "express";
import connectDB from "./config/db.js";


const app = express();
app.use(express.json());
const PORT = process.env.PORT || 8001;


dotenv.config();

app.get("/", (req, res) => {
    res.send("Hello from the agent service!");
});

app.listen(PORT, () => {
    console.log(`Agent server is running on port ${PORT}`);
    connectDB();
});