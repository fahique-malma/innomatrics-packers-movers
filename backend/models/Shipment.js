import mongoose from "mongoose";

const shipmentHistorySchema = new mongoose.Schema(
  {
    stage: { type: Number, required: true, min: 0, max: 6 },
    location: { type: String, required: true },
    timestamp: { type: Date, required: true },
    remark: { type: String, default: "" },
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true,
    },
    customerName: { type: String, required: true },
    route: { type: String, required: true },
    stage: { type: Number, required: true, min: 0, max: 6, default: 0 },
    location: { type: String, required: true },
    eta: { type: Date },
    remark: { type: String, default: "" },
    history: { type: [shipmentHistorySchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model("Shipment", shipmentSchema);
