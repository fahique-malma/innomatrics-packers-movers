import { Router } from "express";
import { body } from "express-validator";
import {
  adminLogin,
  login,
  logout,
  logoutAdmin,
  logoutUser,
  me,
  refresh,
  refreshAdmin,
  refreshUser,
  register,
} from "../controllers/authController.js";
import {
  authenticate,
  optionalAuthenticate,
} from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/errorMiddleware.js";
import { normalizePhone } from "../utils/normalizers.js";

const router = Router();

const passwordRules = body("password")
  .isString()
  .isLength({ min: 8, max: 72 })
  .withMessage("Password must be 8-72 characters.");

const phoneRule = body("phone").custom((value) => {
  const phone = normalizePhone(value);
  return /^[6-9]\d{9}$/.test(phone);
});

const identifierRule = body("identifier").custom((value) => {
  const identifier = String(value || "").trim();
  if (identifier.includes("@")) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(identifier);
  }
  return /^[6-9]\d{9}$/.test(normalizePhone(identifier));
});

router.post(
  "/register",
  body("name").trim().isLength({ min: 2, max: 80 }),
  body("email").isEmail().normalizeEmail(),
  phoneRule,
  passwordRules,
  validateRequest,
  register
);

router.post(
  "/login",
  identifierRule,
  passwordRules,
  validateRequest,
  login
);

router.post(
  "/admin/login",
  identifierRule,
  passwordRules,
  validateRequest,
  adminLogin
);

router.get("/me", authenticate, me);
router.post("/refresh", refresh);
router.post("/admin/refresh", refreshAdmin);
router.post("/user/refresh", refreshUser);
router.post("/logout", optionalAuthenticate, logout);
router.post("/admin/logout", optionalAuthenticate, logoutAdmin);
router.post("/user/logout", optionalAuthenticate, logoutUser);

export default router;
