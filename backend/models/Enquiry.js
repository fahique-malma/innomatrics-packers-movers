import mongoose from "mongoose";

const quotationLineSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const quotationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    lines: { type: [quotationLineSchema], default: [] },
    total: { type: Number, required: true, min: 0 },
    savedAt: { type: Date, required: true },
    approvedAt: { type: Date },
    acceptedAt: { type: Date },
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
      pin: { type: String, required: true, trim: true },
    },
    destination: {
      city: { type: String, required: true, trim: true },
      pin: { type: String, required: true, trim: true },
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
    files: { type: [String], default: [] },
    inventory: { type: Map, of: Number, default: {} },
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
