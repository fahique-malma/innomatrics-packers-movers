import mongoose from "mongoose";

const proformaItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 0.01, default: 1 },
    rate: { type: Number, required: true, min: 0, default: 0 },
    amount: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const proformaMovingItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    quantity: { type: Number, required: true, min: 0, default: 1 },
    unitPrice: { type: Number, min: 0, default: null },
    totalPrice: { type: Number, min: 0, default: null },
  },
  { _id: false }
);

export const PROFORMA_STATUSES = [
  "Draft",
  "Sent",
  "Approved",
  "Converted",
  "Expired",
];

export const PROFORMA_TAX_TYPES = ["none", "cgst_sgst", "igst"];

const proformaInvoiceSchema = new mongoose.Schema(
  {
    piNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    sourceType: {
      type: String,
      enum: ["Quotation", "Booking", "Manual"],
      default: "Manual",
    },
    enquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Enquiry",
      default: null,
      index: true,
    },
    enquiryReference: { type: String, trim: true, default: "" },
    quotationId: { type: String, trim: true, default: "" },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
      index: true,
    },
    bookingReference: { type: String, trim: true, default: "" },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerPhone: { type: String, trim: true, default: "", maxlength: 30 },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      maxlength: 160,
    },
    pickupAddress: { type: String, trim: true, default: "", maxlength: 300 },
    dropAddress: { type: String, trim: true, default: "", maxlength: 300 },
    route: { type: String, trim: true, default: "", maxlength: 200 },
    houseType: { type: String, trim: true, default: "", maxlength: 80 },
    packing: { type: String, trim: true, default: "", maxlength: 80 },
    movingDate: { type: Date, default: null },
    movingItems: { type: [proformaMovingItemSchema], default: [] },
    inventoryTotal: { type: Number, min: 0, default: 0 },
    issueDate: { type: Date, required: true, default: Date.now },
    validUntilDate: { type: Date, required: true },
    items: { type: [proformaItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0, default: 0 },
    discount: { type: Number, min: 0, default: 0 },
    taxType: {
      type: String,
      enum: PROFORMA_TAX_TYPES,
      default: "none",
    },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    cgstAmount: { type: Number, min: 0, default: 0 },
    sgstAmount: { type: Number, min: 0, default: 0 },
    igstAmount: { type: Number, min: 0, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    grandTotal: { type: Number, required: true, min: 0, default: 0 },
    advanceRequested: { type: Number, min: 0, default: 0 },
    payableAmount: { type: Number, min: 0, default: 0 },
    bankDetails: { type: String, trim: true, default: "", maxlength: 1500 },
    notes: {
      type: String,
      trim: true,
      default: "This is a Proforma Invoice, not a final tax invoice.",
      maxlength: 2000,
    },
    company: {
      brand: { type: String, default: "" },
      phone: { type: String, default: "" },
      contactEmail: { type: String, default: "" },
      logoUrl: { type: String, default: "" },
    },
    status: {
      type: String,
      enum: PROFORMA_STATUSES,
      default: "Draft",
      index: true,
    },
    sentAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    convertedAt: { type: Date, default: null },
    convertedInvoiceId: { type: String, default: "" },
    convertedBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },
  },
  { timestamps: true }
);

proformaInvoiceSchema.index({ createdAt: -1 });
proformaInvoiceSchema.index({ status: 1, issueDate: -1 });

export default mongoose.model("ProformaInvoice", proformaInvoiceSchema);
