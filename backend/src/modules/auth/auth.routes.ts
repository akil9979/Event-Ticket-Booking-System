import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireTrustedOrigin } from "../../middleware/csrf.js";
import { cookieLogin, login, logout, me, register } from "./auth.controller.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/cookie-login", requireTrustedOrigin, cookieLogin);
router.get("/me", authenticate, me);
router.post("/logout", requireTrustedOrigin, logout);

export default router;
