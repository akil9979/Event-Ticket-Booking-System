import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { cancel, listMine } from "./booking.controller.js";

const router = Router();

router.get("/me", authenticate, listMine);
router.post("/:id/cancel", authenticate, cancel);

export default router;
