import { Router } from "express";
import { body } from "express-validator";
import {
  adminLogin,
  changeAdminPassword,
  logoutAdmin,
  me,
  refreshAdmin,
} from "../controllers/authController.js";
import { validateRequest } from "../middleware/errorMiddleware.js";
import {
  authenticate,
  optionalAuthenticate,
} from "../middleware/authMiddleware.js";
import requireAdmin from "../middleware/adminMiddleware.js";

const router = Router();

const identifierRule = body("identifier").custom((value) => {
  const identifier = String(value || "").trim();
  if (identifier.includes("@")) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(identifier);
  }
  return /^[6-9]\d{9}$/.test(String(identifier).replace(/\D/g, ""));
});

router.post(
  "/login",
  identifierRule,
  body("password").isString().isLength({ min: 8, max: 72 }),
  validateRequest,
  adminLogin
);
router.post("/refresh", refreshAdmin);
router.post("/logout", optionalAuthenticate, logoutAdmin);
router.get("/me", authenticate, requireAdmin, me);
router.put(
  "/change-password",
  authenticate,
  requireAdmin,
  body("currentPassword").isString().isLength({ min: 8, max: 72 }),
  body("newPassword").isString().isLength({ min: 12, max: 72 }),
  validateRequest,
  changeAdminPassword
);

export default router;
