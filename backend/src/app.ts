import express from "express";
import authRouter from "./modules/auth/auth.routes.js";
import eventRouter from "./modules/events/event.routes.js";

const app = express();

app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api/events", eventRouter);

app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

export default app;
