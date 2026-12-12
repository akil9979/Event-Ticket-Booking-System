import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { create } from "./event.controller.js";

const router = Router();

router.post("/", authenticate, requireAdmin, create);

export default router;
