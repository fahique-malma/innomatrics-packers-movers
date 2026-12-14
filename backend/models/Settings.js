import mongoose from "mongoose";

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
    rates: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  { timestamps: true }
);

export default mongoose.model("Settings", settingsSchema);
