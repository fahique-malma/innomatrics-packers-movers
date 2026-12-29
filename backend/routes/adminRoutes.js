import { Router } from "express";
import { body, param, query } from "express-validator";
import {
  approveBooking,
  createInvoice,
  createManualQuotation,
  createTracking,
  dashboard,
  deleteEnquiry,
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
  shareInvoice,
  updateAdminStatus,
  updateAdminProfile,
  updateEnquiry,
  updateEnquiryStatus,
  updateShipment,
  updateUser,
  updateUserStatus,
} from "../controllers/adminController.js";
import {
  convertProformaToInvoice,
  createProformaInvoice,
  deleteProformaInvoice,
  getNextProformaNumber,
  getProformaInvoice,
  listProformaInvoices,
  updateProformaInvoice,
  updateProformaInvoiceStatus,
} from "../controllers/proformaInvoiceController.js";
import {
  adminCreateFaq,
  adminCreateService,
  adminDeleteFaq,
  adminDeleteService,
  getEnquiryMedia,
  getAdminSettings,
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
  query("status")
    .optional()
    .isIn([
      "New",
      "Contacted",
      "Quotation Sent",
      "Confirmed",
      "In Progress",
      "Completed",
      "Cancelled",
      "Quoted",
      "Booked",
    ]),
  validateRequest,
  listEnquiries
);
router.get(
  "/enquiries/:id",
  param("id").isMongoId(),
  validateRequest,
  getEnquiry
);
router.post(
  "/enquiries/manual",
  body("customerName").trim().isLength({ min: 2, max: 120 }),
  body("phone").custom((value) => /^[6-9]\d{9}$/.test(normalizePhone(value))),
  body("email").optional({ values: "falsy" }).isEmail().normalizeEmail(),
  body("leadSource")
    .optional()
    .isIn(["Phone Call", "WhatsApp", "Walk-in", "Referral"]),
  body("fromCity").trim().isLength({ min: 2, max: 120 }),
  body("toCity").trim().isLength({ min: 2, max: 120 }),
  body("pickupAddress").optional().isString().isLength({ max: 400 }),
  body("dropAddress").optional().isString().isLength({ max: 400 }),
  body("movingDate").optional({ values: "falsy" }).isISO8601(),
  body("houseType").optional().trim().isLength({ max: 80 }),
  body("itemsSummary").optional().isString().isLength({ max: 2000 }),
  body("inventoryItems").optional().isArray({ max: 200 }),
  body("inventoryItems.*.name").optional().trim().isLength({ min: 1, max: 120 }),
  body("inventoryItems.*.quantity").optional().isFloat({ gt: 0 }).toFloat(),
  body("inventoryItems.*.price").optional().isFloat({ min: 0 }).toFloat(),
  body("quotationId").optional().trim().isLength({ max: 80 }),
  body("quotationAmount")
    .optional({ values: "null" })
    .custom((value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0)),
  body("additionalCharges")
    .optional({ values: "null" })
    .custom((value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0)),
  body("status")
    .optional()
    .isIn(["New", "Contacted", "Quotation Sent", "Confirmed", "Cancelled"]),
  body("remarks").optional().isString().isLength({ max: 2000 }),
  validateRequest,
  createManualQuotation
);
router.get(
  "/enquiries/:id/media/:fileId",
  param("id").isMongoId(),
  param("fileId").isMongoId(),
  validateRequest,
  getEnquiryMedia
);
router.patch(
  "/enquiries/:id",
  param("id").isMongoId(),
  body("name").optional().trim().isLength({ min: 2, max: 80 }),
  body("phone")
    .optional()
    .custom((value) => /^[6-9]\d{9}$/.test(normalizePhone(value))),
  body("email").optional({ values: "falsy" }).isEmail().normalizeEmail(),
  body("from").optional().trim().isLength({ min: 2, max: 80 }),
  body("fpin").optional().matches(/^[1-9]\d{5}$/),
  body("to").optional().trim().isLength({ min: 2, max: 80 }),
  body("tpin").optional().matches(/^[1-9]\d{5}$/),
  body("date").optional().isISO8601(),
  body("type").optional().trim().isLength({ min: 1, max: 80 }),
  body("pack").optional().trim().isLength({ min: 1, max: 80 }),
  body("floor").optional().isInt({ min: 0, max: 99 }),
  body("lift").optional().isIn(["Yes", "No"]),
  body("ex").optional().isObject(),
  body("ex.ins").optional().isBoolean(),
  body("ex.unp").optional().isBoolean(),
  body("inv")
    .optional()
    .custom(
      (value) =>
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        Object.entries(value).every(
          ([item, quantity]) =>
            /^[\p{L}\d _-]{1,60}$/u.test(item) &&
            Number.isInteger(Number(quantity)) &&
            Number(quantity) >= 0 &&
            Number(quantity) <= 999
        )
    ),
  body("notes").optional().isString().isLength({ max: 1000 }),
  body("inventoryItemPrice").optional().isObject(),
  body("inventoryItemPrice.index").optional().isInt({ min: 0 }).toInt(),
  body("inventoryItemPrice.unitPrice")
    .optional()
    .isFloat({ min: 0 })
    .toFloat(),
  body().custom(
    (value) =>
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length > 0
  ),
  validateRequest,
  updateEnquiry
);
router.patch(
  "/enquiries/:id/status",
  param("id").isMongoId(),
  body("status").isIn([
    "New",
    "Contacted",
    "Quotation Sent",
    "Confirmed",
    "In Progress",
    "Completed",
    "Cancelled",
    "Quoted",
    "Booked",
  ]),
  validateRequest,
  updateEnquiryStatus
);
router.delete(
  "/enquiries/:id",
  param("id").isMongoId(),
  body("confirm").equals("true"),
  validateRequest,
  deleteEnquiry
);
router.put(
  "/enquiries/:id/quotation",
  param("id").isMongoId(),
  body("estimateCharge").optional({ values: "null" }).isObject(),
  body("estimateCharge.description")
    .optional()
    .trim()
    .isLength({ min: 1, max: 120 }),
  body("estimateCharge.amount").optional().isFloat({ min: 0 }).toFloat(),
  body("amountOverrides").optional({ values: "null" }).isObject(),
  body("amountOverrides.transport")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("amountOverrides.packing")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("amountOverrides.housing")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("amountOverrides.inventoryTotal")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("amountOverrides.insurance")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("amountOverrides.unpacking")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("advanceAmount")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("lines").isArray({ min: 0 }),
  body("lines.*.description").trim().isLength({ min: 1, max: 200 }),
  body("lines.*.amount").isFloat({ min: 0 }).toFloat(),
  body("taxRate").optional().isFloat({ min: 0, max: 100 }).toFloat(),
  body("distanceKm")
    .optional({ values: "null" })
    .isFloat({ min: 0.1 })
    .toFloat(),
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
router.post(
  "/bookings/:id/invoice/share",
  param("id").isMongoId(),
  validateRequest,
  shareInvoice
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
  body("insuranceRate").optional().isFloat({ min: 0, max: 100 }).toFloat(),
  body("inventoryItems").optional().isArray({ max: 200 }),
  body("inventoryItems.*.name")
    .optional()
    .trim()
    .isLength({ min: 1, max: 80 }),
  body("inventoryItems.*.category")
    .optional()
    .trim()
    .isLength({ min: 1, max: 80 }),
  body("inventoryItems.*.description")
    .optional()
    .isString()
    .isLength({ max: 500 }),
  body("inventoryItems.*.price")
    .optional({ values: "null" })
    .isFloat({ min: 0 })
    .toFloat(),
  body("inventoryItems.*.active").optional().isBoolean().toBoolean(),
  body("distancePricing").optional().isArray({ max: 200 }),
  body("distancePricing.*.origin")
    .optional()
    .trim()
    .isLength({ min: 1, max: 120 }),
  body("distancePricing.*.destination")
    .optional()
    .trim()
    .isLength({ min: 1, max: 120 }),
  body("distancePricing.*.distanceKm")
    .optional()
    .isFloat({ min: 0.1 })
    .toFloat(),
  body("distancePricing.*.pricePerKm")
    .optional()
    .isFloat({ min: 0 })
    .toFloat(),
  body("distancePricing.*.minimumCharge")
    .optional()
    .isFloat({ min: 0 })
    .toFloat(),
  body("distancePricing.*.additionalCharge")
    .optional()
    .isFloat({ min: 0 })
    .toFloat(),
  body("defaultRatePerKm").optional().isFloat({ min: 0.01 }).toFloat(),
  body("taxRate").optional().isFloat({ min: 0, max: 100 }).toFloat(),
  validateRequest,
  adminUpdateSettings
);
router.get("/content/settings", getAdminSettings);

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

router.get(
  "/proforma-invoices/next-number",
  query("issueDate").optional().isISO8601(),
  validateRequest,
  getNextProformaNumber
);
router.get(
  "/proforma-invoices",
  query("search").optional().isString().isLength({ max: 120 }),
  query("status")
    .optional()
    .isIn(["All", "Draft", "Sent", "Approved", "Converted", "Expired"]),
  query("fromDate").optional({ values: "falsy" }).isISO8601(),
  query("toDate").optional({ values: "falsy" }).isISO8601(),
  validateRequest,
  listProformaInvoices
);
router.get(
  "/proforma-invoices/:id",
  param("id").isMongoId(),
  validateRequest,
  getProformaInvoice
);
router.post(
  "/proforma-invoices",
  body("bookingId").optional({ values: "falsy" }).isMongoId(),
  body("enquiryId").optional({ values: "falsy" }).isMongoId(),
  body("customerName").trim().isLength({ min: 2, max: 120 }),
  body("customerPhone").optional({ values: "falsy" }).trim().isLength({ max: 30 }),
  body("customerEmail").optional({ values: "falsy" }).isEmail().normalizeEmail(),
  body("pickupAddress").optional().isString().isLength({ max: 300 }),
  body("dropAddress").optional().isString().isLength({ max: 300 }),
  body("route").optional().isString().isLength({ max: 200 }),
  body("houseType").optional().isString().isLength({ max: 80 }),
  body("packing").optional().isString().isLength({ max: 80 }),
  body("movingDate").optional({ values: "falsy" }).isISO8601(),
  body("movingItems").optional().isArray({ max: 200 }),
  body("inventoryTotal").optional({ values: "null" }).isFloat({ min: 0 }).toFloat(),
  body("issueDate").optional({ values: "falsy" }).isISO8601(),
  body("validUntilDate").isISO8601(),
  body("items").isArray({ min: 1, max: 100 }),
  body("items.*.description").trim().isLength({ min: 1, max: 200 }),
  body("items.*.quantity").isFloat({ gt: 0 }).toFloat(),
  body("items.*.rate").isFloat({ min: 0 }).toFloat(),
  body("discount").optional().isFloat({ min: 0 }).toFloat(),
  body("taxType").optional().isIn(["none", "cgst_sgst", "igst"]),
  body("taxRate").optional().isFloat({ min: 0, max: 100 }).toFloat(),
  body("advanceRequested").optional().isFloat({ min: 0 }).toFloat(),
  body("bankDetails").optional().isString().isLength({ max: 1500 }),
  body("notes").optional().isString().isLength({ max: 2000 }),
  body("status").optional().isIn(["Draft", "Sent"]),
  validateRequest,
  createProformaInvoice
);
router.put(
  "/proforma-invoices/:id",
  param("id").isMongoId(),
  body("bookingId").optional({ values: "falsy" }).isMongoId(),
  body("enquiryId").optional({ values: "falsy" }).isMongoId(),
  body("customerName").optional().trim().isLength({ min: 2, max: 120 }),
  body("customerPhone").optional({ values: "falsy" }).trim().isLength({ max: 30 }),
  body("customerEmail").optional({ values: "falsy" }).isEmail().normalizeEmail(),
  body("pickupAddress").optional().isString().isLength({ max: 300 }),
  body("dropAddress").optional().isString().isLength({ max: 300 }),
  body("route").optional().isString().isLength({ max: 200 }),
  body("houseType").optional().isString().isLength({ max: 80 }),
  body("packing").optional().isString().isLength({ max: 80 }),
  body("movingDate").optional({ values: "falsy" }).isISO8601(),
  body("movingItems").optional().isArray({ max: 200 }),
  body("inventoryTotal").optional({ values: "null" }).isFloat({ min: 0 }).toFloat(),
  body("issueDate").optional({ values: "falsy" }).isISO8601(),
  body("validUntilDate").optional({ values: "falsy" }).isISO8601(),
  body("items").optional().isArray({ min: 1, max: 100 }),
  body("items.*.description").optional().trim().isLength({ min: 1, max: 200 }),
  body("items.*.quantity").optional().isFloat({ gt: 0 }).toFloat(),
  body("items.*.rate").optional().isFloat({ min: 0 }).toFloat(),
  body("discount").optional().isFloat({ min: 0 }).toFloat(),
  body("taxType").optional().isIn(["none", "cgst_sgst", "igst"]),
  body("taxRate").optional().isFloat({ min: 0, max: 100 }).toFloat(),
  body("advanceRequested").optional().isFloat({ min: 0 }).toFloat(),
  body("bankDetails").optional().isString().isLength({ max: 1500 }),
  body("notes").optional().isString().isLength({ max: 2000 }),
  body("status").optional().isIn(["Draft", "Sent", "Approved", "Expired"]),
  validateRequest,
  updateProformaInvoice
);
router.patch(
  "/proforma-invoices/:id/status",
  param("id").isMongoId(),
  body("status").isIn(["Draft", "Sent", "Approved", "Expired"]),
  validateRequest,
  updateProformaInvoiceStatus
);
router.post(
  "/proforma-invoices/:id/convert",
  param("id").isMongoId(),
  validateRequest,
  convertProformaToInvoice
);
router.delete(
  "/proforma-invoices/:id",
  param("id").isMongoId(),
  body("confirm").equals("true"),
  validateRequest,
  deleteProformaInvoice
);

export default router;
