import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { create as createBooking } from "../bookings/booking.controller.js";
import { addSeats, create, list, listFeatured, remove, search, update } from "./event.controller.js";

const router = Router();

router.post("/", authenticate, requireAdmin, create);
router.put("/:id", authenticate, requireAdmin, update);
router.delete("/:id", authenticate, requireAdmin, remove);
router.post("/:id/add-seats", authenticate, requireAdmin, addSeats);
router.post("/:id/book", authenticate, createBooking);
router.get("/featured", listFeatured);
router.get("/search", authenticate, search);
router.get("/", authenticate, list);

export default router;
