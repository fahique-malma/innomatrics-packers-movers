import { Router } from "express";
import { body, param } from "express-validator";
import {
  acceptQuotation,
  getDashboard,
  getEnquiry,
  getInvoice,
  getProfile,
  getShipment,
  listBookings,
  listEnquiries,
  listInvoices,
  listShipments,
  updateProfile,
} from "../controllers/userController.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/errorMiddleware.js";
import { normalizePhone } from "../utils/normalizers.js";

const router = Router();
router.use(authenticate);

router.get("/me", getProfile);
router.put(
  "/me",
  body("name").optional().trim().isLength({ min: 2, max: 80 }),
  body("email").optional().isEmail().normalizeEmail(),
  body("phone")
    .optional()
    .custom((value) => /^[6-9]\d{9}$/.test(normalizePhone(value))),
  body("currentPassword").optional().isString().isLength({ min: 8 }),
  body("password").optional().isString().isLength({ min: 8, max: 72 }),
  validateRequest,
  updateProfile
);
router.get("/dashboard", getDashboard);
router.get("/enquiries", listEnquiries);
router.get(
  "/enquiries/:id",
  param("id").isMongoId(),
  validateRequest,
  getEnquiry
);
router.patch(
  "/enquiries/:id/accept",
  param("id").isMongoId(),
  validateRequest,
  acceptQuotation
);
router.get("/bookings", listBookings);
router.get("/shipments", listShipments);
router.get("/invoices", listInvoices);
router.get(
  "/invoices/:id",
  param("id").isMongoId(),
  validateRequest,
  getInvoice
);
router.get(
  "/shipments/:trackingId",
  param("trackingId").matches(/^SM-[A-Z0-9]{6}$/),
  validateRequest,
  getShipment
);

export default router;
