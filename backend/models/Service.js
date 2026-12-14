import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    icon: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    audience: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    features: { type: [String], default: [] },
    published: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

export default mongoose.model("Service", serviceSchema);
