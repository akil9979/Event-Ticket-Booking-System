import { Router } from "express";
import { requireTrustedOrigin } from "../../middleware/csrf.js";
import { cookieLogin, login, register } from "./auth.controller.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/cookie-login", requireTrustedOrigin, cookieLogin);

export default router;
