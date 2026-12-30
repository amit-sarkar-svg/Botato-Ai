import "dotenv/config";
import express from "express";
import connectDB from "./config/db.js";
import router from "./routes/billing.route.js";


const app = express();
app.use(express.json());
app.use("/", router);
const PORT = process.env.PORT || 8004;


app.get("/", (req, res) => {
    res.send("Hello from the billing service!");
});

const start = async () => {
    await connectDB();
    app.listen(PORT, () => {
        console.log(`Billing server is running on port ${PORT}`);
    });
};

start().catch((error) => {
    console.error("Failed to start billing service:", error);
    process.exit(1);
});
