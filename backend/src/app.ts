import express from "express";
import { getCorsOrigin } from "./config/env.js";
import { createCorsMiddleware } from "./middleware/cors.js";
import authRouter from "./modules/auth/auth.routes.js";
import eventRouter from "./modules/events/event.routes.js";
import bookingRouter from "./modules/bookings/booking.routes.js";

const app = express();

app.use(createCorsMiddleware(getCorsOrigin()));
app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api/events", eventRouter);
app.use("/api/bookings", bookingRouter);

app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

export default app;
