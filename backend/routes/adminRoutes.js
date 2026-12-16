import { Router } from "express";
import { body, param, query } from "express-validator";
import {
  approveBooking,
  createInvoice,
  createTracking,
  dashboard,
  deleteUser,
  getAdminProfile,
  getEnquiry,
  getUser,
  listAdmins,
  listBookings,
  listEnquiries,
  listShipments,
  listUsers,
  saveQuotation,
  updateAdminStatus,
  updateAdminProfile,
  updateShipment,
  updateUser,
  updateUserStatus,
} from "../controllers/adminController.js";
import {
  adminCreateFaq,
  adminCreateService,
  adminDeleteFaq,
  adminDeleteService,
  adminListContacts,
  adminListFaqs,
  adminListServices,
  adminUpdateContact,
  adminUpdateFaq,
  adminUpdateService,
  adminUpdateSettings,
} from "../controllers/contentController.js";
import requireAdmin from "../middleware/adminMiddleware.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/errorMiddleware.js";
import { normalizePhone } from "../utils/normalizers.js";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/dashboard", dashboard);
router.get("/profile", getAdminProfile);
router.put(
  "/profile",
  body("name").optional().trim().isLength({ min: 2, max: 80 }),
  body("email").optional().isEmail().normalizeEmail(),
  body("phone")
    .optional()
    .custom((value) => /^[6-9]\d{9}$/.test(normalizePhone(value))),
  body().custom((value) =>
    ["name", "email", "phone"].some((field) => value[field] !== undefined)
  ),
  validateRequest,
  updateAdminProfile
);

router.get(
  "/users",
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1, max: 100 }),
  query("status").optional().isIn(["active", "inactive"]),
  validateRequest,
  listUsers
);
router.get(
  "/users/:id",
  param("id").isMongoId(),
  validateRequest,
  getUser
);
router.put(
  "/users/:id",
  param("id").isMongoId(),
  body("name").optional().trim().isLength({ min: 2, max: 80 }),
  body("email").optional().isEmail().normalizeEmail(),
  body("phone")
    .optional()
    .custom((value) => /^[6-9]\d{9}$/.test(normalizePhone(value))),
  validateRequest,
  updateUser
);
router.patch(
  "/users/:id/status",
  param("id").isMongoId(),
  body("status").isIn(["active", "inactive"]),
  validateRequest,
  updateUserStatus
);
router.delete(
  "/users/:id",
  param("id").isMongoId(),
  body("confirm").optional().isBoolean(),
  validateRequest,
  deleteUser
);

router.get("/admins", listAdmins);
router.patch(
  "/admins/:id/status",
  param("id").isMongoId(),
  body("status").isIn(["active", "inactive"]),
  validateRequest,
  updateAdminStatus
);

router.get(
  "/enquiries",
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1, max: 100 }),
  query("status").optional().isIn(["New", "Quoted", "Booked"]),
  validateRequest,
  listEnquiries
);
router.get(
  "/enquiries/:id",
  param("id").isMongoId(),
  validateRequest,
  getEnquiry
);
router.put(
  "/enquiries/:id/quotation",
  param("id").isMongoId(),
  body("lines").isArray({ min: 1 }),
  body("lines.*.description").trim().isLength({ min: 1, max: 200 }),
  body("lines.*.amount").isFloat({ min: 0 }),
  validateRequest,
  saveQuotation
);
router.post(
  "/enquiries/:id/approve",
  param("id").isMongoId(),
  validateRequest,
  approveBooking
);

router.get("/bookings", listBookings);
router.get("/shipments", listShipments);
router.post(
  "/bookings/:id/tracking",
  param("id").isMongoId(),
  validateRequest,
  createTracking
);
router.post(
  "/bookings/:id/invoice",
  param("id").isMongoId(),
  validateRequest,
  createInvoice
);
router.patch(
  "/shipments/:trackingId",
  param("trackingId").matches(/^SM-[A-Z0-9]{6}$/),
  body("stage").isInt({ min: 0, max: 6 }),
  body("location").trim().isLength({ min: 2, max: 120 }),
  body("eta").optional({ values: "falsy" }).isISO8601(),
  body("remark").optional().isString().isLength({ max: 500 }),
  validateRequest,
  updateShipment
);

router.get("/content/services", adminListServices);
router.post(
  "/content/services",
  body("slug").trim().isLength({ min: 2, max: 80 }),
  body("icon").trim().isLength({ min: 1, max: 80 }),
  body("title").trim().isLength({ min: 2, max: 120 }),
  body("audience").trim().isLength({ min: 2, max: 120 }),
  body("description").trim().isLength({ min: 2, max: 1000 }),
  body("features").isArray({ min: 1 }),
  body("features.*").trim().isLength({ min: 1, max: 200 }),
  body("published").optional().isBoolean(),
  body("order").optional().isInt({ min: 0 }),
  validateRequest,
  adminCreateService
);
router.put(
  "/content/services/:id",
  param("id").isMongoId(),
  body("slug").optional().trim().isLength({ min: 2, max: 80 }),
  body("icon").optional().trim().isLength({ min: 1, max: 80 }),
  body("title").optional().trim().isLength({ min: 2, max: 120 }),
  body("audience").optional().trim().isLength({ min: 2, max: 120 }),
  body("description").optional().trim().isLength({ min: 2, max: 1000 }),
  body("features").optional().isArray({ min: 1 }),
  body("features.*").optional().trim().isLength({ min: 1, max: 200 }),
  body("published").optional().isBoolean(),
  body("order").optional().isInt({ min: 0 }),
  validateRequest,
  adminUpdateService
);
router.delete(
  "/content/services/:id",
  param("id").isMongoId(),
  validateRequest,
  adminDeleteService
);

router.get("/content/faqs", adminListFaqs);
router.post(
  "/content/faqs",
  body("question").trim().isLength({ min: 2, max: 300 }),
  body("answer").trim().isLength({ min: 2, max: 2000 }),
  body("published").optional().isBoolean(),
  body("order").optional().isInt({ min: 0 }),
  validateRequest,
  adminCreateFaq
);
router.put(
  "/content/faqs/:id",
  param("id").isMongoId(),
  body("question").optional().trim().isLength({ min: 2, max: 300 }),
  body("answer").optional().trim().isLength({ min: 2, max: 2000 }),
  body("published").optional().isBoolean(),
  body("order").optional().isInt({ min: 0 }),
  validateRequest,
  adminUpdateFaq
);
router.delete(
  "/content/faqs/:id",
  param("id").isMongoId(),
  validateRequest,
  adminDeleteFaq
);

router.put(
  "/content/settings",
  body("brand").trim().isLength({ min: 2, max: 80 }),
  body("phone").custom((value) => /^[6-9]\d{9}$/.test(normalizePhone(value))),
  body("contactEmail").isEmail().normalizeEmail(),
  body("rates").isObject(),
  body("rates.*").isFloat({ min: 0 }),
  validateRequest,
  adminUpdateSettings
);

router.get(
  "/content/contacts",
  query("status").optional().isIn(["New", "Reviewed", "Closed"]),
  validateRequest,
  adminListContacts
);
router.patch(
  "/content/contacts/:id",
  param("id").isMongoId(),
  body("status").isIn(["New", "Reviewed", "Closed"]),
  validateRequest,
  adminUpdateContact
);

export default router;
