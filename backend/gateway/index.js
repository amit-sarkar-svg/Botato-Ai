import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
  console.log(`Gateway server is running on port ${PORT}`);
});

app.get("/", (req, res) => {
  res.send("Hello from the gateway!");
});
