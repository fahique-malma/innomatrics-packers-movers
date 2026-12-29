import { randomUUID } from "node:crypto";
import Booking from "../models/Booking.js";
import ContactMessage from "../models/ContactMessage.js";
import Enquiry from "../models/Enquiry.js";
import Invoice from "../models/Invoice.js";
import Settings from "../models/Settings.js";
import Shipment from "../models/Shipment.js";
import User from "../models/User.js";
import {
  calculateEstimate,
  calculateHousingCharge,
  calculateInsuranceCharge,
  calculateTransportationCharge,
  getDistanceKm,
  normalizeBrand,
} from "../../shared/data/mockData.js";
import {
  calculateQuotationPricing,
  findInventoryCatalogItem,
  resolveInventorySubtotal,
  resolveInventoryUnitPrice,
} from "../../shared/data/pricing.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { normalizePhone } from "../utils/normalizers.js";
import { createTrackingId } from "../utils/references.js";
import { deleteGridFsMedia } from "../middleware/enquiryMediaUpload.js";

const ENQUIRY_STATUSES = [
  "New",
  "Contacted",
  "Quotation Sent",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled",
  "Quoted",
  "Booked",
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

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

export const dashboard = asyncHandler(async (_request, response) => {
  const [
    totalUsers,
    activeUsers,
    totalContacts,
    newContacts,
    contactedContacts,
    completedContacts,
    totalQuoteRequests,
    newQuoteRequests,
    pendingQuoteRequests,
    contactedQuoteRequests,
    completedQuoteRequests,
    totalBookings,
    activeShipments,
    revenue,
  ] = await Promise.all([
    User.countDocuments({ role: "user" }),
    User.countDocuments({ role: "user", status: "active" }),
    ContactMessage.countDocuments(),
    ContactMessage.countDocuments({ status: "New" }),
    ContactMessage.countDocuments({ status: "Reviewed" }),
    ContactMessage.countDocuments({ status: "Closed" }),
    Enquiry.countDocuments(),
    Enquiry.countDocuments({ status: "New" }),
    Enquiry.countDocuments({
      status: {
        $in: [
          "New",
          "Contacted",
          "Quoted",
          "Quotation Sent",
          "Confirmed",
          "In Progress",
          "Booked",
        ],
      },
    }),
    Enquiry.countDocuments({
      status: {
        $in: [
          "Contacted",
          "Quoted",
          "Quotation Sent",
          "Confirmed",
          "In Progress",
          "Booked",
        ],
      },
    }),
    Enquiry.countDocuments({
      status: { $in: ["Completed", "Booked"] },
    }),
    Booking.countDocuments(),
    Shipment.countDocuments({ stage: { $lt: 6 } }),
    Booking.aggregate([
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  response.json({
    success: true,
    data: {
      users: {
        total: totalUsers,
        active: activeUsers,
        inactive: totalUsers - activeUsers,
      },
      enquiries: {
        total: totalContacts + totalQuoteRequests,
        new: newContacts + newQuoteRequests,
        pending: newContacts + pendingQuoteRequests,
        contacted: contactedContacts + contactedQuoteRequests,
        completed: completedContacts + completedQuoteRequests,
        quoteRequests: totalQuoteRequests,
      },
      bookings: {
        total: totalBookings,
        revenue: revenue[0]?.total || 0,
      },
      activeShipments,
    },
  });
});

export const listUsers = asyncHandler(async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 20));
  const search = String(request.query.search || "").trim();
  const status = request.query.status;
  const query = { role: "user" };

  if (status === "active" || status === "inactive") {
    query.status = status;
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    query.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(query),
  ]);

  response.json({
    success: true,
    data: {
      users: users.map(safeUser),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    },
  });
});

export const getUser = asyncHandler(async (request, response) => {
  const user = await User.findOne({
    _id: request.params.id,
    role: "user",
  });
  if (!user) {
    throw new ApiError(404, "User not found.");
  }
  response.json({ success: true, data: safeUser(user) });
});

export const getAdminProfile = asyncHandler(async (request, response) => {
  response.json({ success: true, data: safeUser(request.user) });
});

export const updateAdminProfile = asyncHandler(async (request, response) => {
  const admin = await User.findOne({
    _id: request.user._id,
    role: "admin",
  });
  if (!admin) {
    throw new ApiError(404, "Administrator not found.");
  }

  if (request.body.name !== undefined) admin.name = request.body.name;
  if (request.body.email !== undefined) {
    admin.email = request.body.email.toLowerCase();
  }
  if (request.body.phone !== undefined) {
    admin.phone = normalizePhone(request.body.phone);
  }
  await admin.save();
  response.json({ success: true, data: safeUser(admin) });
});

export const updateUser = asyncHandler(async (request, response) => {
  const user = await User.findOne({
    _id: request.params.id,
    role: "user",
  });
  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  if (request.body.name) user.name = request.body.name;
  if (request.body.email) user.email = request.body.email.toLowerCase();
  if (request.body.phone) user.phone = normalizePhone(request.body.phone);
  await user.save();

  response.json({ success: true, data: safeUser(user) });
});

export const updateUserStatus = asyncHandler(async (request, response) => {
  const user = await User.findOne({
    _id: request.params.id,
    role: "user",
  });
  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  user.status = request.body.status;
  await user.save();
  response.json({ success: true, data: safeUser(user) });
});

export const deleteUser = asyncHandler(async (request, response) => {
  if (request.body.confirm !== true) {
    throw new ApiError(400, "Set confirm to true to delete this user.");
  }

  const user = await User.findOne({
    _id: request.params.id,
    role: "user",
  });
  if (!user) {
    throw new ApiError(404, "User not found.");
  }
  if (String(user._id) === String(request.user._id)) {
    throw new ApiError(400, "An administrator cannot delete their own account.");
  }

  const bookings = await Booking.find({ user: user._id }).distinct("_id");
  const mediaReferences = await Enquiry.find({ user: user._id }).distinct(
    "files"
  );
  await Shipment.deleteMany({ booking: { $in: bookings } });
  await Booking.deleteMany({ user: user._id });
  await Enquiry.deleteMany({ user: user._id });
  await deleteGridFsMedia(mediaReferences);
  await User.deleteOne({ _id: user._id });

  response.json({
    success: true,
    data: {
      deleted: true,
      deletedOperations: {
        bookings: bookings.length,
      },
    },
  });
});

export const listAdmins = asyncHandler(async (_request, response) => {
  const admins = await User.find({ role: "admin" }).sort({ createdAt: 1 });
  response.json({
    success: true,
    data: admins.map(safeUser),
  });
});

export const updateAdminStatus = asyncHandler(async (request, response) => {
  const admin = await User.findOne({
    _id: request.params.id,
    role: "admin",
  });
  if (!admin) {
    throw new ApiError(404, "Administrator not found.");
  }
  if (String(admin._id) === String(request.user._id)) {
    throw new ApiError(400, "You cannot change your own administrator status.");
  }
  if (request.body.status === "inactive") {
    const activeAdmins = await User.countDocuments({
      role: "admin",
      status: "active",
    });
    if (activeAdmins <= 1) {
      throw new ApiError(400, "At least one administrator must remain active.");
    }
  }

  admin.status = request.body.status;
  await admin.save();
  response.json({ success: true, data: safeUser(admin) });
});

export const listEnquiries = asyncHandler(async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 20));
  const status = request.query.status;
  const search = String(request.query.search || "").trim();
  const query = {};

  if (ENQUIRY_STATUSES.includes(status)) {
    query.status = status;
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    query.$or = [
      { reference: pattern },
      { name: pattern },
      { phone: pattern },
      { email: pattern },
      { route: pattern },
      { "pickup.city": pattern },
      { "destination.city": pattern },
    ];
  }

  const [enquiries, total] = await Promise.all([
    Enquiry.find(query)
      .populate("user", "name email phone")
      .populate("booking", "reference")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(query),
  ]);

  response.json({
    success: true,
    data: {
      enquiries,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    },
  });
});

export const getEnquiry = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findById(request.params.id).populate(
    "user",
    "name email phone"
  ).populate("booking", "reference");
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }
  response.json({ success: true, data: enquiry });
});

export const updateEnquiry = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }

  const body = request.body;
  if (body.name !== undefined) enquiry.name = body.name;
  if (body.phone !== undefined) enquiry.phone = normalizePhone(body.phone);
  if (body.email !== undefined) enquiry.email = body.email.toLowerCase();
  if (body.from !== undefined) enquiry.pickup.city = body.from;
  if (body.fpin !== undefined) enquiry.pickup.pin = body.fpin;
  if (body.to !== undefined) enquiry.destination.city = body.to;
  if (body.tpin !== undefined) enquiry.destination.pin = body.tpin;
  if (body.from !== undefined || body.to !== undefined) {
    enquiry.route = `${enquiry.pickup.city} → ${enquiry.destination.city}`;
    if (enquiry.quotation && !enquiry.quotation.approvedAt) {
      enquiry.quotation.distanceKm = null;
      enquiry.quotation.distanceRatePerKm = null;
      enquiry.quotation.transportAmount = null;
    }
    const settings = await Settings.findOne({ key: "website" })
      .select("rates")
      .lean();
    enquiry.distanceSnapshot = {
      origin: enquiry.pickup.city,
      destination: enquiry.destination.city,
      distanceKm: getDistanceKm(
        enquiry.pickup.city,
        enquiry.destination.city
      ),
      transportAmount: calculateTransportationCharge({
        houseType: enquiry.houseType,
        fromCity: enquiry.pickup.city,
        toCity: enquiry.destination.city,
        rates: settings?.rates,
      }),
    };
  }
  if (body.date !== undefined) enquiry.movingDate = body.date;
  if (body.type !== undefined) enquiry.houseType = body.type;
  if (body.pack !== undefined) enquiry.packing = body.pack;
  if (body.floor !== undefined) enquiry.floor = body.floor;
  if (body.lift !== undefined) enquiry.lift = body.lift === "Yes";
  if (body.ex !== undefined) {
    enquiry.extras = {
      insurance: Boolean(body.ex.ins),
      unpacking: Boolean(body.ex.unp),
    };
  }
  if (body.notes !== undefined) enquiry.notes = body.notes;
  if (body.inv !== undefined) enquiry.inventory = body.inv;
  if (body.inventoryItemPrice !== undefined) {
    const update = body.inventoryItemPrice;
    const itemIndex = Number(update?.index);
    const submittedUnitPrice = update?.unitPrice;
    const unitPrice = Number(submittedUnitPrice);
    if (!Number.isInteger(itemIndex) || itemIndex < 0) {
      throw new ApiError(422, "Inventory item index is invalid.");
    }
    if (
      submittedUnitPrice === undefined ||
      submittedUnitPrice === null ||
      String(submittedUnitPrice).trim() === "" ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0
    ) {
      throw new ApiError(
        422,
        "Inventory price per item must be a non-negative amount."
      );
    }
    const sourceSnapshot = enquiry.inventorySnapshot?.length
      ? enquiry.inventorySnapshot.map((item) => ({
          itemId: item.itemId || null,
          name: item.name,
          category: item.category || "",
          description: item.description || "",
          quantity: item.quantity,
          unitPrice: item.unitPrice ?? null,
          totalPrice: item.totalPrice ?? null,
          ...(item.priceOverridden ? { priceOverridden: true } : {}),
        }))
      : (
          enquiry.inventory instanceof Map
            ? Array.from(enquiry.inventory.entries())
            : Object.entries(enquiry.inventory || {})
        )
          .filter(([, quantity]) => Number(quantity) > 0)
          .map(([name, quantity]) => ({
            itemId: null,
            name,
            category: "",
            description: "",
            quantity: Number(quantity),
            unitPrice: null,
            totalPrice: null,
          }));
    if (itemIndex >= sourceSnapshot.length) {
      throw new ApiError(422, "Inventory item could not be found.");
    }
    const roundedUnitPrice = Math.round(unitPrice * 100) / 100;
    sourceSnapshot[itemIndex] = {
      ...sourceSnapshot[itemIndex],
      unitPrice: roundedUnitPrice,
      totalPrice:
        Math.round(
          roundedUnitPrice * Number(sourceSnapshot[itemIndex].quantity) * 100
        ) / 100,
      priceOverridden: true,
    };
    enquiry.inventorySnapshot = sourceSnapshot;
  }

  await enquiry.save();
  response.json({ success: true, data: enquiry });
});

export const updateEnquiryStatus = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }
  if (enquiry.status !== request.body.status) {
    enquiry.status = request.body.status;
    enquiry.statusHistory.push({
      status: request.body.status,
      timestamp: new Date(),
      description: "An administrator updated the enquiry status.",
    });
    await enquiry.save();
  }
  response.json({ success: true, data: enquiry });
});

export const deleteEnquiry = asyncHandler(async (request, response) => {
  if (request.body.confirm !== true) {
    throw new ApiError(400, "Set confirm to true to delete this enquiry.");
  }
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }
  if (enquiry.booking) {
    throw new ApiError(
      409,
      "A booked enquiry cannot be deleted because it has operational records."
    );
  }
  await Enquiry.deleteOne({ _id: enquiry._id });
  await deleteGridFsMedia(enquiry.files);
  response.json({ success: true, data: { deleted: true } });
});

export const saveQuotation = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }
  if (enquiry.booking) {
    throw new ApiError(409, "A booked enquiry cannot be re-quoted.");
  }
  if (enquiry.quotation?.approvedAt) {
    throw new ApiError(409, "An approved quotation cannot be changed.");
  }

  if (!Array.isArray(request.body.lines)) {
    throw new ApiError(422, "Quotation charges must be provided as a list.");
  }
  if (
    request.body.housingDescription !== undefined ||
    request.body.housingAmount !== undefined
  ) {
    throw new ApiError(
      422,
      "Housing charge is determined by Settings; use estimateCharge for extra pricing."
    );
  }
  const submittedEstimateCharge = request.body.estimateCharge;
  let estimateCharge = null;
  if (submittedEstimateCharge !== undefined && submittedEstimateCharge !== null) {
    const description = String(submittedEstimateCharge.description || "").trim();
    const amount = Number(submittedEstimateCharge.amount);
    if (
      !description ||
      description.length > 120 ||
      String(submittedEstimateCharge.amount ?? "").trim() === "" ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      throw new ApiError(
        422,
        "Estimate charge needs a description and a non-negative amount."
      );
    }
    estimateCharge = {
      description,
      amount: Math.round(amount * 100) / 100,
    };
  }
  const submittedLines = request.body.lines.map((line) => ({
    description: String(line.description || "").trim(),
    amount: Math.round(Number(line.amount) * 100) / 100,
  }));
  if (
    submittedLines.some(
      (line) =>
        !line.description ||
        !Number.isFinite(line.amount) ||
        line.amount < 0
    )
  ) {
    throw new ApiError(
      422,
      "Every quotation charge needs a description and a non-negative amount."
    );
  }
  const submittedAmountOverrides =
    request.body.amountOverrides &&
    typeof request.body.amountOverrides === "object"
      ? request.body.amountOverrides
      : {};
  const resolveAmountOverride = (key) => {
    const raw = submittedAmountOverrides[key];
    if (raw === undefined || raw === null || raw === "") return null;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new ApiError(
        422,
        "Quotation amount overrides must be non-negative amounts."
      );
    }
    return Math.round(amount * 100) / 100;
  };
  const amountOverrides = {
    transport: resolveAmountOverride("transport"),
    packing: resolveAmountOverride("packing"),
    housing: resolveAmountOverride("housing"),
    inventoryTotal: resolveAmountOverride("inventoryTotal"),
    insurance: resolveAmountOverride("insurance"),
    unpacking: resolveAmountOverride("unpacking"),
  };
  const hasAmountOverrides = Object.values(amountOverrides).some(
    (value) => value !== null
  );
  const submittedAdvanceAmount = request.body.advanceAmount;
  let advanceAmount = 0;
  if (
    submittedAdvanceAmount !== undefined &&
    submittedAdvanceAmount !== null &&
    String(submittedAdvanceAmount).trim() !== ""
  ) {
    const parsedAdvanceAmount = Number(submittedAdvanceAmount);
    if (!Number.isFinite(parsedAdvanceAmount) || parsedAdvanceAmount < 0) {
      throw new ApiError(
        422,
        "Advance amount must be a non-negative amount."
      );
    }
    advanceAmount = Math.round(parsedAdvanceAmount * 100) / 100;
  }
  const settings = await Settings.findOne({ key: "website" }).lean();
  const housingDescription = `Housing charge · ${enquiry.houseType}`;
  const roundedHousingAmount =
    amountOverrides.housing ??
    calculateHousingCharge({
      houseType: enquiry.houseType,
      rates: settings?.rates,
    });
  const configuredItems = settings?.inventoryItems || [];
  const legacyInventoryEntries =
    enquiry.inventory instanceof Map
      ? Array.from(enquiry.inventory.entries())
      : Object.entries(enquiry.inventory || {});
  const sourceInventory = enquiry.inventorySnapshot?.length
    ? enquiry.inventorySnapshot
    : legacyInventoryEntries.map(([name, quantity]) => ({
        name,
        quantity,
      }));
  const inventory = sourceInventory.map((item) => {
    const configuredItem = findInventoryCatalogItem(item, configuredItems);
    const unitPrice = resolveInventoryUnitPrice(item, configuredItems);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new ApiError(
        422,
        `Configure a price for ${item.name} before saving this quotation.`
      );
    }
    return {
      itemId: item.itemId || configuredItem?._id || null,
      name: item.name,
      category: item.category || configuredItem?.category || "",
      description: item.description || configuredItem?.description || "",
      quantity: item.quantity,
      unitPrice,
      totalPrice: Math.round(unitPrice * item.quantity * 100) / 100,
      ...(item.priceOverridden ? { priceOverridden: true } : {}),
    };
  });
  const additionalLines = submittedLines.filter(
    (line) => !/^transport(?:ation)?\b/i.test(line.description.trim())
  );
  const distanceKm = getDistanceKm(
    enquiry.pickup.city,
    enquiry.destination.city
  );
  const distanceRatePerKm = null;
  const transportAmount =
    amountOverrides.transport ??
    calculateTransportationCharge({
      houseType: enquiry.houseType,
      fromCity: enquiry.pickup.city,
      toCity: enquiry.destination.city,
      rates: settings?.rates,
    });
  const transportDescription =
    `Transportation · ${enquiry.pickup.city} → ${enquiry.destination.city}`;
  const chargeEstimate = calculateEstimate({
    houseType: enquiry.houseType,
    fromCity: enquiry.pickup.city,
    toCity: enquiry.destination.city,
    packing: enquiry.packing,
    inv:
      enquiry.inventory instanceof Map
        ? Object.fromEntries(enquiry.inventory)
        : enquiry.inventory || {},
    ex: {
      ins: Boolean(enquiry.extras?.insurance),
      unp: Boolean(enquiry.extras?.unpacking),
    },
    lift: enquiry.lift ? "Yes" : "No",
    floor: enquiry.floor,
    rates: settings?.rates,
    insuranceRate: settings?.insuranceRate,
  });
  const packingAmount =
    amountOverrides.packing ?? (chargeEstimate.packingCost || 0);
  const unpackingAmount =
    amountOverrides.unpacking ?? (chargeEstimate.unpackingCost || 0);
  const baseInventoryAmount = resolveInventorySubtotal(inventory) || 0;
  const inventoryAmount =
    amountOverrides.inventoryTotal ?? baseInventoryAmount;
  const baseInsuranceAmount = enquiry.extras?.insurance
    ? calculateInsuranceCharge(baseInventoryAmount, settings?.insuranceRate) ?? 0
    : 0;
  const insuranceAmount =
    amountOverrides.insurance ?? baseInsuranceAmount;
  const lines = [
    { description: transportDescription, amount: transportAmount },
    { description: "Packing charges", amount: packingAmount },
    { description: "Housing charge", amount: roundedHousingAmount },
    { description: "Inventory total", amount: inventoryAmount },
    { description: "Insurance charges", amount: insuranceAmount },
    { description: "Unpacking charges", amount: unpackingAmount },
    ...additionalLines,
  ];
  const taxRate = 0;
  const pricing = calculateQuotationPricing({
    inventory,
    inventoryTotal: inventoryAmount,
    transportAmount,
    additionalCharges: [
      roundedHousingAmount,
      packingAmount,
      insuranceAmount,
      unpackingAmount,
      ...additionalLines.map((line) => line.amount),
    ],
    taxRate,
  });
  if (!pricing) {
    throw new ApiError(422, "Quotation pricing contains an invalid amount.");
  }
  const { inventoryTotal, taxAmount } = pricing;
  const breakdownTotal = pricing.total;
  const preAdvanceTotal = estimateCharge ? estimateCharge.amount : breakdownTotal;
  if (preAdvanceTotal <= 0) {
    throw new ApiError(422, "Quotation total must be greater than zero.");
  }
  if (advanceAmount >= preAdvanceTotal) {
    throw new ApiError(
      422,
      "Advance amount must be less than the quotation total."
    );
  }
  const total = Math.round((preAdvanceTotal - advanceAmount) * 100) / 100;
  const discount = estimateCharge
    ? Math.round(Math.abs(breakdownTotal - preAdvanceTotal) * 100) / 100
    : 0;
  if (total <= 0) {
    throw new ApiError(422, "Quotation total must be greater than zero.");
  }
  const quotationId =
    enquiry.quotation?.id || `Q-${randomUUID()}`;

  enquiry.quotation = {
    id: quotationId,
    lines,
    inventory,
    inventoryTotal,
    estimateCharge,
    amountOverrides: hasAmountOverrides ? amountOverrides : null,
    housingDescription,
    housingAmount: roundedHousingAmount,
    breakdownTotal,
    advanceAmount,
    discount,
    taxRate,
    taxAmount,
    distanceKm,
    distanceRatePerKm,
    transportAmount,
    total,
    savedAt: new Date(),
    company: {
      brand: normalizeBrand(settings?.brand),
      phone: settings?.phone || "",
      contactEmail: settings?.contactEmail || "",
      logoUrl: settings?.logoUrl || "",
    },
    terms: settings?.quotationTerms || "",
    validityDays: settings?.quotationValidityDays || 15,
    paymentInformation: settings?.paymentInformation || "",
  };
  enquiry.status = "Quotation Sent";
  enquiry.statusHistory.push({
    status: "Quotation Sent",
    timestamp: new Date(),
    description: `Quotation ${quotationId} prepared.`,
  });
  enquiry.history.push({
    stage: 1,
    title: "Quotation prepared",
    timestamp: new Date(),
    description: `Quotation ${quotationId} saved.`,
  });
  await enquiry.save();

  response.json({ success: true, data: enquiry });
});

export const approveBooking = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findById(request.params.id);
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }
  if (!enquiry.quotation) {
    throw new ApiError(409, "Save a quotation before approving.");
  }
  if (enquiry.booking) {
    throw new ApiError(409, "This enquiry is already booked.");
  }

  const bookingReference = `BK-${Date.now()}-${Math.floor(Math.random() * 100)}`;
  const booking = await Booking.create({
    reference: bookingReference,
    enquiry: enquiry._id,
    user: enquiry.user,
    customerName: enquiry.name,
    route: enquiry.route,
    movingDate: enquiry.movingDate,
    quotationId: enquiry.quotation.id,
    amount: enquiry.quotation.total,
  });

  enquiry.quotation.approvedAt = new Date();
  enquiry.booking = booking._id;
  enquiry.status = "Confirmed";
  enquiry.statusHistory.push({
    status: "Confirmed",
    timestamp: new Date(),
    description: `Booking ${bookingReference} confirmed.`,
  });
  enquiry.history.push({
    stage: 2,
    title: "Booking confirmed",
    timestamp: new Date(),
    description: `Booking ${bookingReference} is confirmed.`,
  });

  try {
    await enquiry.save();
  } catch (error) {
    await Booking.deleteOne({ _id: booking._id });
    throw error;
  }

  response.status(201).json({ success: true, data: booking });
});

export const listBookings = asyncHandler(async (_request, response) => {
  const bookings = await Booking.find()
    .populate("enquiry", "reference")
    .populate("user", "name email phone")
    .sort({ createdAt: -1 })
    .exec();
  const invoices = await Invoice.find({
    booking: { $in: bookings.map((booking) => booking._id) },
  }).lean();
  const invoicesByBooking = new Map(
    invoices.map((invoice) => [String(invoice.booking), invoice])
  );
  response.json({
    success: true,
    data: bookings.map((booking) => ({
      ...booking.toObject(),
      invoice: invoicesByBooking.get(String(booking._id)) || null,
    })),
  });
});

export const listShipments = asyncHandler(async (_request, response) => {
  const shipments = await Shipment.find()
    .populate({
      path: "booking",
      select: "reference movingDate user",
      populate: {
        path: "user",
        select: "name email phone",
      },
    })
    .sort({ createdAt: -1 })
    .lean();
  response.json({ success: true, data: shipments });
});

export const createTracking = asyncHandler(async (request, response) => {
  const booking = await Booking.findById(request.params.id);
  if (!booking) {
    throw new ApiError(404, "Booking not found.");
  }
  if (booking.trackingId) {
    throw new ApiError(409, "This booking already has a tracking ID.");
  }

  let trackingId;
  do {
    trackingId = createTrackingId();
  } while (await Shipment.exists({ trackingId }));

  const origin = booking.route.split(" → ")[0] || "Origin";
  const shipment = await Shipment.create({
    trackingId,
    booking: booking._id,
    customerName: booking.customerName,
    route: booking.route,
    stage: 0,
    location: origin,
    history: [
      {
        stage: 0,
        location: origin,
        timestamp: new Date(),
        remark: "Booking confirmed",
      },
    ],
  });

  booking.trackingId = trackingId;
  await booking.save();
  response.status(201).json({ success: true, data: shipment });
});

export const updateShipment = asyncHandler(async (request, response) => {
  const shipment = await Shipment.findOne({
    trackingId: request.params.trackingId.toUpperCase(),
  });
  if (!shipment) {
    throw new ApiError(404, "Shipment not found.");
  }

  const nextStage = request.body.stage;
  if (request.body.eta) {
    const booking = await Booking.findById(shipment.booking).select(
      "movingDate"
    );
    if (
      booking &&
      new Date(request.body.eta) < new Date(booking.movingDate)
    ) {
      throw new ApiError(
        400,
        "Expected delivery cannot be before the moving date."
      );
    }
  }
  if (nextStage < shipment.stage && !request.body.remark) {
    throw new ApiError(400, "A remark is required when moving a stage backward.");
  }
  if (
    nextStage === shipment.stage &&
    request.body.location === shipment.location &&
    !request.body.remark &&
    !request.body.eta
  ) {
    throw new ApiError(400, "No shipment changes were provided.");
  }

  shipment.stage = nextStage;
  shipment.location = request.body.location;
  shipment.remark = request.body.remark || shipment.remark;
  if (request.body.eta) shipment.eta = request.body.eta;
  shipment.history.push({
    stage: nextStage,
    location: request.body.location,
    timestamp: new Date(),
    remark: request.body.remark || "",
  });
  await shipment.save();

  response.json({ success: true, data: shipment });
});

export const createInvoice = asyncHandler(async (request, response) => {
  const booking = await Booking.findById(request.params.id);
  if (!booking) {
    throw new ApiError(404, "Booking not found.");
  }
  let invoice = await Invoice.findOne({ booking: booking._id });
  if (invoice) {
    if (booking.invoiceId !== invoice.invoiceId) {
      booking.invoiceId = invoice.invoiceId;
      await booking.save();
    }
    response.json({
      success: true,
      data: { ...booking.toObject(), invoice: invoice.toObject() },
    });
    return;
  }

  const [enquiry, user, settings] = await Promise.all([
    Enquiry.findById(booking.enquiry).lean(),
    booking.user ? User.findById(booking.user).lean() : null,
    Settings.findOne({ key: "website" }).lean(),
  ]);
  if (!enquiry) {
    throw new ApiError(409, "The booking's enquiry could not be found.");
  }
  const invoiceId =
    booking.invoiceId ||
    `INV-${randomUUID()}`;
  const invoiceInventory = enquiry.quotation?.inventory?.length
    ? enquiry.quotation.inventory
    : enquiry.inventorySnapshot || [];
  const inventoryTotal = resolveInventorySubtotal(
    invoiceInventory,
    enquiry.quotation?.inventoryTotal
  );
  if (inventoryTotal === null) {
    throw new ApiError(
      409,
      "The saved quotation is missing item prices, so an accurate invoice cannot be generated."
    );
  }
  invoice = await Invoice.create({
    invoiceId,
    booking: booking._id,
    enquiry: enquiry._id,
    user: booking.user,
    customerName: user?.name || booking.customerName,
    customerEmail: user?.email || enquiry.email || "",
    customerPhone: user?.phone || enquiry.phone || "",
    bookingReference: booking.reference,
    route: booking.route,
    movingDate: booking.movingDate,
    company: {
      brand: normalizeBrand(settings?.brand),
      phone: settings?.phone || "",
      contactEmail: settings?.contactEmail || "",
      logoUrl: settings?.logoUrl || "",
    },
    lines: (enquiry.quotation?.lines || []).map((line) => ({
      description: line.description,
      amount: line.amount,
    })),
    inventory: invoiceInventory,
    inventoryTotal,
    estimateCharge: enquiry.quotation?.estimateCharge || null,
    housingDescription: enquiry.quotation?.housingDescription || "Housing charge",
    housingAmount: enquiry.quotation?.housingAmount || 0,
    breakdownTotal:
      enquiry.quotation?.breakdownTotal ?? enquiry.quotation?.total ?? booking.amount,
    discount: enquiry.quotation?.discount || 0,
    taxRate: enquiry.quotation?.taxRate || 0,
    taxAmount: enquiry.quotation?.taxAmount || 0,
    total: booking.amount,
    terms: enquiry.quotation?.terms || settings?.quotationTerms || "",
    paymentInformation:
      enquiry.quotation?.paymentInformation ||
      settings?.paymentInformation ||
      "",
  });

  booking.invoiceId = invoiceId;
  await booking.save();
  response.json({
    success: true,
    data: { ...booking.toObject(), invoice: invoice.toObject() },
  });
});

export const shareInvoice = asyncHandler(async (request, response) => {
  const booking = await Booking.findById(request.params.id);
  if (!booking) {
    throw new ApiError(404, "Booking not found.");
  }
  const invoice = await Invoice.findOne({ booking: booking._id });
  if (!invoice) {
    throw new ApiError(409, "Generate an invoice before sharing it.");
  }
  const enquiry = await Enquiry.findById(booking.enquiry).select("user");
  if (
    !booking.user ||
    !enquiry?.user ||
    String(booking.user) !== String(enquiry.user) ||
    String(invoice.user) !== String(booking.user)
  ) {
    throw new ApiError(
      409,
      "This booking is not linked to a customer account for secure sharing."
    );
  }

  invoice.sharedAt = new Date();
  await invoice.save();
  response.json({ success: true, data: invoice });
});

export const createManualQuotation = asyncHandler(async (request, response) => {
  const settings = await Settings.findOne({ key: "website" }).lean();
  const customerName = String(request.body.customerName || "").trim();
  const phone = normalizePhone(request.body.phone);
  const email = String(request.body.email || "").trim().toLowerCase();
  const leadSource = String(request.body.leadSource || "Phone Call").trim();
  const fromCity = String(request.body.fromCity || "").trim();
  const toCity = String(request.body.toCity || "").trim();
  const pickupAddress = String(request.body.pickupAddress || "").trim();
  const dropAddress = String(request.body.dropAddress || "").trim();
  const movingDateInput = request.body.movingDate
    ? new Date(request.body.movingDate)
    : new Date();
  const movingDate = Number.isNaN(movingDateInput.getTime())
    ? new Date()
    : movingDateInput;
  const houseType = String(request.body.houseType || "Not specified").trim();
  const rawPackingNotes = String(request.body.itemsSummary || "").trim();
  const rawInventoryItems = Array.isArray(request.body.inventoryItems)
    ? request.body.inventoryItems
    : [];
  const inventorySnapshot = rawInventoryItems
    .map((item) => {
      const name = String(item?.name || "").trim();
      const quantity = Number(item?.quantity);
      const unitPrice = Number(item?.price);
      if (
        !name ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0
      ) {
        return null;
      }
      const cleanQty = Math.round(quantity * 100) / 100;
      const cleanPrice = Math.round(unitPrice * 100) / 100;
      return {
        itemId: null,
        name,
        category: "Manual",
        description: "",
        quantity: cleanQty,
        unitPrice: cleanPrice,
        totalPrice: Math.round(cleanQty * cleanPrice * 100) / 100,
      };
    })
    .filter(Boolean);
  const inventoryTotal =
    Math.round(
      inventorySnapshot.reduce((sum, item) => sum + item.totalPrice, 0) * 100
    ) / 100;
  const inventoryMap = Object.fromEntries(
    inventorySnapshot.map((item) => [item.name, item.quantity])
  );
  const autoItemsSummary = inventorySnapshot
    .map((item) => `${item.name} ×${item.quantity}`)
    .join(", ");
  const itemsSummary = [autoItemsSummary, rawPackingNotes]
    .filter(Boolean)
    .join(autoItemsSummary && rawPackingNotes ? " | Notes: " : "");
  const remarks = String(request.body.remarks || "").trim();
  const status = String(request.body.status || "New").trim();
  const customQuotationId = String(request.body.quotationId || "").trim();

  const rawQuotationAmount = request.body.quotationAmount;
  const hasQuotationAmount =
    rawQuotationAmount !== undefined &&
    rawQuotationAmount !== null &&
    String(rawQuotationAmount).trim() !== "";
  const quotationAmount = hasQuotationAmount
    ? Math.round(Number(rawQuotationAmount) * 100) / 100
    : inventorySnapshot.length
      ? inventoryTotal
      : 0;
  if (hasQuotationAmount && (!Number.isFinite(quotationAmount) || quotationAmount < 0)) {
    throw new ApiError(422, "Quotation amount must be a non-negative number.");
  }

  const rawAdditional = request.body.additionalCharges;
  const hasAdditional =
    rawAdditional !== undefined &&
    rawAdditional !== null &&
    String(rawAdditional).trim() !== "";
  const additionalCharges = hasAdditional
    ? Math.round(Number(rawAdditional) * 100) / 100
    : 0;
  if (hasAdditional && (!Number.isFinite(additionalCharges) || additionalCharges < 0)) {
    throw new ApiError(422, "Additional charges / Tax must be a non-negative number.");
  }

  if (customQuotationId) {
    const duplicate = await Enquiry.exists({
      "quotation.id": customQuotationId,
    });
    if (duplicate) {
      throw new ApiError(
        409,
        `Quotation ID "${customQuotationId}" already exists.`
      );
    }
  }

  const shouldCreateQuote =
    hasQuotationAmount ||
    hasAdditional ||
    Boolean(customQuotationId) ||
    inventorySnapshot.length > 0;
  const quotationId = customQuotationId || `Q-${randomUUID()}`;
  const total = Math.round((quotationAmount + additionalCharges) * 100) / 100;

  let quotation = null;
  if (shouldCreateQuote) {
    const lines = [];
    if (inventorySnapshot.length > 0 && quotationAmount === inventoryTotal) {
      lines.push({
        description: "Inventory total",
        amount: inventoryTotal,
      });
    } else if (quotationAmount > 0 || additionalCharges === 0) {
      lines.push({
        description: "Base relocation charges",
        amount: quotationAmount,
      });
    }
    if (additionalCharges > 0) {
      lines.push({
        description: "Additional charges / Tax (GST)",
        amount: additionalCharges,
      });
    }
    quotation = {
      id: quotationId,
      lines,
      inventory: inventorySnapshot,
      inventoryTotal,
      estimateCharge: null,
      amountOverrides: null,
      housingDescription: `Housing charge · ${houseType}`,
      housingAmount: 0,
      breakdownTotal: total,
      advanceAmount: 0,
      discount: 0,
      taxRate: 0,
      taxAmount: 0,
      distanceKm: null,
      distanceRatePerKm: null,
      transportAmount: null,
      total,
      savedAt: new Date(),
      company: {
        brand: normalizeBrand(settings?.brand),
        phone: settings?.phone || "",
        contactEmail: settings?.contactEmail || "",
        logoUrl: settings?.logoUrl || "",
      },
      terms: settings?.quotationTerms || "",
      validityDays: settings?.quotationValidityDays || 15,
      paymentInformation: settings?.paymentInformation || "",
    };
  }

  const now = new Date();
  const reference = `ENQ-${randomUUID()}`;
  const route = `${fromCity} → ${toCity}`;

  const enquiry = await Enquiry.create({
    reference,
    name: customerName,
    phone,
    email,
    pickup: { city: fromCity, pin: "" },
    destination: { city: toCity, pin: "" },
    route,
    movingDate,
    houseType,
    packing: "Standard",
    floor: 0,
    lift: false,
    extras: { insurance: false, unpacking: false },
    notes: rawPackingNotes || itemsSummary,
    inventory: inventoryMap,
    inventorySnapshot,
    leadSource,
    pickupAddress,
    dropAddress,
    itemsSummary,
    adminRemarks: remarks,
    isManual: true,
    status,
    quotation,
    statusHistory: [
      {
        status,
        timestamp: now,
        description: `Manual quotation created (${leadSource}).`,
      },
    ],
    history: [
      {
        stage: quotation ? 1 : 0,
        title: "Manual quotation added",
        timestamp: now,
        description: `Added manually via ${leadSource}${quotation ? ` (${quotation.id})` : ""}.`,
      },
    ],
  });

  response.status(201).json({ success: true, data: enquiry });
});
