import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { addSeats, create, list, search, update } from "./event.controller.js";

const router = Router();

router.post("/", authenticate, requireAdmin, create);
router.put("/:id", authenticate, requireAdmin, update);
router.post("/:id/add-seats", authenticate, requireAdmin, addSeats);
router.get("/search", authenticate, search);
router.get("/", authenticate, list);

export default router;
