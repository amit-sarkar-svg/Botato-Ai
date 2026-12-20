import express from "express";
import dotenv from "dotenv";
import proxy from "express-http-proxy";
import cors from "cors";
import cookieParser from "cookie-parser";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cookieParser());

app.use(cors({
  origin: process.env.FRONTEND_URL,
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
}));

app.use(
  "/auth",
  proxy(process.env.Auth_SERVICE, {
    proxyReqPathResolver: (req) => {
      const queryIndex = req.url.indexOf("?");
      const path = queryIndex === -1 ? req.url : req.url.slice(0, queryIndex);
      const query = queryIndex === -1 ? "" : req.url.slice(queryIndex);

      return (path === "/" ? "/login" : path) + query;
    },
  })
);

app.listen(PORT, () => {
  console.log(`Gateway server is running on port ${PORT}`);
});

app.get("/", (req, res) => {
  res.send("Hello from the gateway!");
});
