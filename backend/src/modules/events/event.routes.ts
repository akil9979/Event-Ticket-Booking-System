import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { create, list, search } from "./event.controller.js";

const router = Router();

router.post("/", authenticate, requireAdmin, create);
router.get("/search", authenticate, search);
router.get("/", authenticate, list);

export default router;
