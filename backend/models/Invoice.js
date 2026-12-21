import mongoose from "mongoose";

const invoiceLineSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const estimateChargeSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 120 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const inventorySnapshotSchema = new mongoose.Schema(
  {
    itemId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, required: true },
    category: { type: String, default: "" },
    description: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, min: 0, default: null },
    totalPrice: { type: Number, min: 0, default: null },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceId: { type: String, required: true, unique: true, index: true },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true,
    },
    enquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Enquiry",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    customerName: { type: String, required: true },
    customerEmail: { type: String, default: "" },
    customerPhone: { type: String, default: "" },
    bookingReference: { type: String, required: true },
    route: { type: String, required: true },
    movingDate: { type: Date, required: true },
    company: {
      brand: { type: String, default: "" },
      phone: { type: String, default: "" },
      contactEmail: { type: String, default: "" },
      logoUrl: { type: String, default: "" },
    },
    lines: { type: [invoiceLineSchema], default: [] },
    inventory: { type: [inventorySnapshotSchema], default: [] },
    inventoryTotal: { type: Number, min: 0, default: 0 },
    estimateCharge: { type: estimateChargeSchema, default: null },
    housingDescription: { type: String, trim: true, default: "Housing charge" },
    housingAmount: { type: Number, min: 0, default: 0 },
    breakdownTotal: { type: Number, min: 0, default: 0 },
    discount: { type: Number, min: 0, default: 0 },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    terms: { type: String, default: "" },
    paymentInformation: { type: String, default: "" },
    generatedAt: { type: Date, required: true, default: Date.now },
    sharedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("Invoice", invoiceSchema);
