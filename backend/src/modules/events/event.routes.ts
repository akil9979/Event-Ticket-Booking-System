import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { create, list } from "./event.controller.js";

const router = Router();

router.post("/", authenticate, requireAdmin, create);
router.get("/", authenticate, list);

export default router;
