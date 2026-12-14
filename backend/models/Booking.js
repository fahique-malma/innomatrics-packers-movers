import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    enquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Enquiry",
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
    customerName: { type: String, required: true },
    route: { type: String, required: true },
    movingDate: { type: Date, required: true },
    quotationId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    trackingId: {
      type: String,
      default: "",
      index: true,
    },
    invoiceId: {
      type: String,
      default: "",
      index: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Booking", bookingSchema);
