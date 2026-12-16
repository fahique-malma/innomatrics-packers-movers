import Booking from "../models/Booking.js";
import Enquiry from "../models/Enquiry.js";
import Invoice from "../models/Invoice.js";
import Shipment from "../models/Shipment.js";
import User from "../models/User.js";
import { resolveInventorySubtotal } from "../../shared/data/pricing.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { normalizePhone } from "../utils/normalizers.js";

function safeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function withCalculatedQuotationInventory(enquiry) {
  if (!enquiry.quotation) return enquiry;
  const inventory =
    enquiry.quotation.inventory?.length > 0
      ? enquiry.quotation.inventory
      : enquiry.inventorySnapshot || [];
  return {
    ...enquiry,
    quotation: {
      ...enquiry.quotation,
      inventory,
      inventoryTotal: resolveInventorySubtotal(
        inventory,
        enquiry.quotation.inventoryTotal
      ),
    },
  };
}

function withCalculatedInvoiceInventory(invoice) {
  const inventory = invoice.inventory || [];
  return {
    ...invoice,
    inventoryTotal: resolveInventorySubtotal(
      inventory,
      invoice.inventoryTotal
    ),
  };
}

export const getProfile = asyncHandler(async (request, response) => {
  response.json({
    success: true,
    data: safeUser(request.user),
  });
});

export const updateProfile = asyncHandler(async (request, response) => {
  const user = await User.findById(request.user._id).select("+password");
  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  if (request.body.password) {
    if (
      !request.body.currentPassword ||
      !(await user.comparePassword(request.body.currentPassword))
    ) {
      throw new ApiError(401, "Current password is required to change password.");
    }
    user.password = request.body.password;
  }

  if (request.body.name) user.name = request.body.name;
  if (request.body.email) user.email = request.body.email.toLowerCase();
  if (request.body.phone) user.phone = normalizePhone(request.body.phone);
  await user.save();

  response.json({
    success: true,
    data: safeUser(user),
  });
});

export const getDashboard = asyncHandler(async (request, response) => {
  const [enquiries, bookings, activeShipments] = await Promise.all([
    Enquiry.countDocuments({ user: request.user._id }),
    Booking.countDocuments({ user: request.user._id }),
    Shipment.countDocuments({
      booking: {
        $in: await Booking.find({ user: request.user._id }).distinct("_id"),
      },
      stage: { $lt: 6 },
    }),
  ]);

  response.json({
    success: true,
    data: {
      enquiries,
      bookings,
      activeShipments,
    },
  });
});

export const listEnquiries = asyncHandler(async (request, response) => {
  const enquiries = await Enquiry.find({ user: request.user._id })
    .sort({ createdAt: -1 })
    .lean();
  response.json({
    success: true,
    data: enquiries.map(withCalculatedQuotationInventory),
  });
});

export const getEnquiry = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findOne({
    _id: request.params.id,
    user: request.user._id,
  });
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }
  response.json({
    success: true,
    data: withCalculatedQuotationInventory(enquiry.toObject()),
  });
});

export const acceptQuotation = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findOne({
    _id: request.params.id,
    user: request.user._id,
  });
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }
  if (!enquiry.quotation) {
    throw new ApiError(409, "No quotation is available.");
  }
  if (enquiry.quotation.approvedAt) {
    throw new ApiError(409, "This quotation has already been approved.");
  }
  if (enquiry.quotation.acceptedAt) {
    throw new ApiError(409, "This quotation has already been accepted.");
  }

  enquiry.quotation.acceptedAt = new Date();
  enquiry.history.push({
    stage: 1,
    title: "Quotation accepted",
    timestamp: new Date(),
    description: `Quotation ${enquiry.quotation.id} accepted by customer.`,
  });
  await enquiry.save();

  response.json({
    success: true,
    data: withCalculatedQuotationInventory(enquiry.toObject()),
  });
});

export const listBookings = asyncHandler(async (request, response) => {
  const bookings = await Booking.find({ user: request.user._id })
    .populate("enquiry")
    .sort({ createdAt: -1 })
    .lean();
  response.json({ success: true, data: bookings });
});

export const listShipments = asyncHandler(async (request, response) => {
  const bookingIds = await Booking.find({ user: request.user._id }).distinct(
    "_id"
  );
  const shipments = await Shipment.find({ booking: { $in: bookingIds } })
    .sort({ createdAt: -1 })
    .lean();
  response.json({ success: true, data: shipments });
});

export const listInvoices = asyncHandler(async (request, response) => {
  const invoices = await Invoice.find({
    user: request.user._id,
    sharedAt: { $ne: null },
  })
    .populate("enquiry", "reference")
    .sort({ sharedAt: -1 })
    .lean();
  response.json({
    success: true,
    data: invoices.map(withCalculatedInvoiceInventory),
  });
});

export const getInvoice = asyncHandler(async (request, response) => {
  const invoice = await Invoice.findOne({
    _id: request.params.id,
    user: request.user._id,
    sharedAt: { $ne: null },
  }).populate("enquiry", "reference");
  if (!invoice) {
    throw new ApiError(404, "Invoice not found.");
  }
  response.json({
    success: true,
    data: withCalculatedInvoiceInventory(invoice.toObject()),
  });
});

export const getShipment = asyncHandler(async (request, response) => {
  const shipment = await Shipment.findOne({
    trackingId: request.params.trackingId.toUpperCase(),
  }).populate("booking");
  if (!shipment || !shipment.booking) {
    throw new ApiError(404, "Shipment not found.");
  }
  if (String(shipment.booking.user) !== String(request.user._id)) {
    throw new ApiError(403, "This shipment does not belong to your account.");
  }
  response.json({ success: true, data: shipment });
});
