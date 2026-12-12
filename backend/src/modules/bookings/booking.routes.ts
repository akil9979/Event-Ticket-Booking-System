import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { listMine } from "./booking.controller.js";

const router = Router();

router.get("/me", authenticate, listMine);

export default router;
