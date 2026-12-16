import { Router } from "express";
import { body, header, param } from "express-validator";
import {
  getPublicContent,
  getPublicInventoryCatalog,
  getService,
  getSettings,
  listFaqs,
  listServices,
  submitContact,
  submitEnquiry,
  trackEnquiry,
  trackShipment,
} from "../controllers/contentController.js";
import { optionalAuthenticate } from "../middleware/authMiddleware.js";
import uploadEnquiryMedia from "../middleware/enquiryMediaUpload.js";
import { validateRequest } from "../middleware/errorMiddleware.js";
import { normalizePhone } from "../utils/normalizers.js";

const router = Router();

router.get("/", getPublicContent);
router.get("/settings", getSettings);
router.get("/catalog", getPublicInventoryCatalog);
router.get("/services", listServices);
router.get(
  "/services/:slug",
  param("slug").trim().isLength({ min: 2, max: 80 }),
  validateRequest,
  getService
);
router.get("/faqs", listFaqs);
router.get(
  "/enquiries/:reference",
  param("reference").matches(/^ENQ-[A-Za-z0-9_-]{16,80}$/),
  validateRequest,
  trackEnquiry
);
router.get(
  "/track/:trackingId",
  param("trackingId").matches(/^SM-[A-Z0-9]{6}$/),
  validateRequest,
  trackShipment
);

router.post(
  "/enquiries",
  optionalAuthenticate,
  uploadEnquiryMedia,
  header("idempotency-key")
    .notEmpty()
    .isLength({ min: 16, max: 80 })
    .matches(/^[A-Za-z0-9_-]+$/),
  body("name").trim().isLength({ min: 2, max: 80 }),
  body("phone").custom((value) => /^[6-9]\d{9}$/.test(normalizePhone(value))),
  body("email").optional({ values: "falsy" }).isEmail().normalizeEmail(),
  body("from").trim().isLength({ min: 2, max: 80 }),
  body("fpin").matches(/^[1-9]\d{5}$/),
  body("to").trim().isLength({ min: 2, max: 80 }),
  body("tpin").matches(/^[1-9]\d{5}$/),
  body("date").isISO8601(),
  body("type").trim().notEmpty(),
  body("pack").trim().notEmpty(),
  body("floor").isInt({ min: 0, max: 99 }),
  body("lift").isIn(["Yes", "No"]),
  body("inv").custom(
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
  body("ex").optional().isObject(),
  body("notes").optional().isString().isLength({ max: 1000 }),
  body("files").optional().isArray({ max: 10 }),
  body("files.*").optional().isString().isLength({ min: 1, max: 255 }),
  validateRequest,
  submitEnquiry
);

router.post(
  "/contact",
  header("idempotency-key")
    .optional()
    .isLength({ min: 16, max: 80 })
    .matches(/^[A-Za-z0-9_-]+$/),
  body("name").trim().isLength({ min: 2, max: 80 }),
  body("contact").trim().isLength({ min: 5, max: 120 }),
  body("message").trim().isLength({ min: 5, max: 2000 }),
  validateRequest,
  submitContact
);

export default router;
