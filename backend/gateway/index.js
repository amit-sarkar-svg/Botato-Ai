import "dotenv/config";
import express from "express";
import proxy from "express-http-proxy";
import cors from "cors";
import cookieParser from "cookie-parser";
import proxyWithHeaders from "./utils/proxyWithHeaders.js";
import protect from "./middleware/auth.middleware.js";
import getCurrentUser from "./controllers/user.controller.js";
import morgan  from "morgan";


const app = express();
const PORT = process.env.PORT || 8000;

app.use(morgan("dev"));

app.use(cookieParser());

app.use(cors({
  origin: process.env.FRONTEND_URL,
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
}));

app.use("/api/auth",
  proxy(process.env.Auth_SERVICE, {
    proxyReqPathResolver: (req) => {
      const queryIndex = req.url.indexOf("?");
      const path = queryIndex === -1 ? req.url : req.url.slice(0, queryIndex);
      const query = queryIndex === -1 ? "" : req.url.slice(queryIndex);

      return (path === "/" ? "/login" : path) + query;
    },
  })
);

app.use("/api/agent", protect, proxyWithHeaders(process.env.Agent_SERVICE));
app.use("/api/chat", protect, proxyWithHeaders(process.env.Chat_SERVICE));
app.use("/api/billing", protect, proxyWithHeaders(process.env.Billing_SERVICE));

app.use("/api/me", protect, getCurrentUser);

app.listen(PORT, () => {
  console.log(`Gateway server is running on port ${PORT}`);
});

app.get("/", (req, res) => {
  res.send("Hello from the gateway!");
});
