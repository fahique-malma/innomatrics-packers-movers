import mongoose from "mongoose";

const quotationLineSchema = new mongoose.Schema(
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

const amountOverridesSchema = new mongoose.Schema(
  {
    transport: { type: Number, min: 0, default: null },
    packing: { type: Number, min: 0, default: null },
    housing: { type: Number, min: 0, default: null },
    inventoryTotal: { type: Number, min: 0, default: null },
    insurance: { type: Number, min: 0, default: null },
    unpacking: { type: Number, min: 0, default: null },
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
    priceOverridden: { type: Boolean },
  },
  { _id: false }
);

const quotationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    lines: { type: [quotationLineSchema], default: [] },
    inventory: { type: [inventorySnapshotSchema], default: [] },
    inventoryTotal: { type: Number, min: 0, default: 0 },
    estimateCharge: { type: estimateChargeSchema, default: null },
    amountOverrides: { type: amountOverridesSchema, default: null },
    housingDescription: { type: String, trim: true, default: "Housing charge" },
    housingAmount: { type: Number, min: 0, default: 0 },
    breakdownTotal: { type: Number, min: 0, default: 0 },
    advanceAmount: { type: Number, min: 0, default: 0 },
    discount: { type: Number, min: 0, default: 0 },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    distanceKm: { type: Number, min: 0, default: null },
    distanceRatePerKm: { type: Number, min: 0, default: null },
    transportAmount: { type: Number, min: 0, default: null },
    total: { type: Number, required: true, min: 0 },
    savedAt: { type: Date, required: true },
    company: {
      brand: { type: String, default: "" },
      phone: { type: String, default: "" },
      contactEmail: { type: String, default: "" },
      logoUrl: { type: String, default: "" },
    },
    terms: { type: String, default: "" },
    validityDays: { type: Number, min: 1, default: 15 },
    paymentInformation: { type: String, default: "" },
    approvedAt: { type: Date },
    acceptedAt: { type: Date },
  },
  { _id: false }
);

const distanceSnapshotSchema = new mongoose.Schema(
  {
    origin: { type: String, default: "" },
    destination: { type: String, default: "" },
    distanceKm: { type: Number, min: 0, default: null },
    pricePerKm: { type: Number, min: 0, default: null },
    minimumCharge: { type: Number, min: 0, default: 0 },
    additionalCharge: { type: Number, min: 0, default: 0 },
    transportAmount: { type: Number, min: 0, default: null },
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    stage: { type: Number, required: true },
    title: { type: String, required: true },
    timestamp: { type: Date, required: true },
    description: { type: String, default: "" },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [
        "New",
        "Contacted",
        "Quotation Sent",
        "Confirmed",
        "In Progress",
        "Completed",
        "Cancelled",
        "Quoted",
        "Booked",
      ],
      required: true,
    },
    timestamp: { type: Date, required: true },
    description: { type: String, default: "" },
  },
  { _id: false }
);

const enquirySchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: "" },
    pickup: {
      city: { type: String, required: true, trim: true },
      pin: { type: String, default: "", trim: true },
    },
    destination: {
      city: { type: String, required: true, trim: true },
      pin: { type: String, default: "", trim: true },
    },
    route: { type: String, required: true, trim: true },
    movingDate: { type: Date, required: true },
    houseType: { type: String, required: true },
    packing: { type: String, required: true },
    floor: { type: Number, required: true, min: 0 },
    lift: { type: Boolean, required: true },
    extras: {
      insurance: { type: Boolean, default: false },
      unpacking: { type: Boolean, default: false },
    },
    notes: { type: String, trim: true, default: "" },
    leadSource: { type: String, trim: true, default: "" },
    pickupAddress: { type: String, trim: true, default: "" },
    dropAddress: { type: String, trim: true, default: "" },
    itemsSummary: { type: String, trim: true, default: "" },
    adminRemarks: { type: String, trim: true, default: "" },
    isManual: { type: Boolean, default: false },
    files: { type: [String], default: [] },
    inventory: { type: Map, of: Number, default: {} },
    inventorySnapshot: { type: [inventorySnapshotSchema], default: [] },
    distanceSnapshot: { type: distanceSnapshotSchema, default: null },
    status: {
      type: String,
      enum: [
        "New",
        "Contacted",
        "Quotation Sent",
        "Confirmed",
        "In Progress",
        "Completed",
        "Cancelled",
        "Quoted",
        "Booked",
      ],
      default: "New",
      index: true,
    },
    quotation: { type: quotationSchema, default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true }
);

enquirySchema.index({ createdAt: -1 });
enquirySchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("Enquiry", enquirySchema);
