import mongoose from "mongoose";
import {
  DEFAULT_INVENTORY_ITEMS,
  DEFAULT_INSURANCE_RATE,
  DEFAULT_RATE_PER_KM,
} from "../../shared/data/mockData.js";

const inventoryItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: {
      type: String,
      trim: true,
      default: "Other",
      maxlength: 80,
    },
    description: { type: String, trim: true, default: "", maxlength: 500 },
    price: { type: Number, min: 0, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const distancePricingSchema = new mongoose.Schema(
  {
    origin: { type: String, required: true, trim: true, maxlength: 120 },
    destination: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    distanceKm: { type: Number, required: true, min: 0 },
    pricePerKm: { type: Number, required: true, min: 0 },
    minimumCharge: { type: Number, required: true, min: 0, default: 0 },
    additionalCharge: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true }
);

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "website",
      index: true,
    },
    brand: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    contactEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    logoUrl: { type: String, trim: true, maxlength: 500, default: "" },
    rates: {
      type: Map,
      of: Number,
      default: {},
    },
    insuranceRate: {
      type: Number,
      min: 0,
      max: 100,
      default: DEFAULT_INSURANCE_RATE,
    },
    inventoryItems: {
      type: [inventoryItemSchema],
      default: () => DEFAULT_INVENTORY_ITEMS.map((item) => ({ ...item })),
    },
    distancePricing: { type: [distancePricingSchema], default: [] },
    defaultRatePerKm: {
      type: Number,
      min: 0,
      default: DEFAULT_RATE_PER_KM,
    },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    quotationTerms: { type: String, trim: true, maxlength: 2000, default: "" },
    quotationValidityDays: { type: Number, min: 1, max: 365, default: 15 },
    paymentInformation: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
  },
  { timestamps: true }
);

export default mongoose.model("Settings", settingsSchema);
