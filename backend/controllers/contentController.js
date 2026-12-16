import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import ContactMessage from "../models/ContactMessage.js";
import Enquiry from "../models/Enquiry.js";
import Faq from "../models/Faq.js";
import Service from "../models/Service.js";
import Settings from "../models/Settings.js";
import Shipment from "../models/Shipment.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { normalizePhone } from "../utils/normalizers.js";
import {
  createGridFsReference,
  getBucket,
  markEnquiryMediaCommitted,
} from "../middleware/enquiryMediaUpload.js";

export const getPublicContent = asyncHandler(async (_request, response) => {
  const [settings, services, faqs] = await Promise.all([
    Settings.findOne({ key: "website" })
      .select("brand phone contactEmail rates")
      .lean(),
    Service.find({ published: true }).sort({ order: 1, title: 1 }).lean(),
    Faq.find({ published: true }).sort({ order: 1, createdAt: 1 }).lean(),
  ]);

  response.json({
    success: true,
    data: {
      settings,
      services,
      faqs,
    },
  });
});

export const getSettings = asyncHandler(async (_request, response) => {
  const settings = await Settings.findOne({ key: "website" })
    .select("brand phone contactEmail rates")
    .lean();
  response.json({ success: true, data: settings });
});

export const getAdminSettings = asyncHandler(async (_request, response) => {
  const settings = await Settings.findOne({ key: "website" }).lean();
  response.json({ success: true, data: settings });
});

export const getPublicInventoryCatalog = asyncHandler(
  async (_request, response) => {
    const settings = await Settings.findOne({ key: "website" })
      .select("inventoryItems")
      .lean();
    response.json({
      success: true,
      data: (settings?.inventoryItems || []).filter(
        (item) =>
          item.active && item.price !== null && item.price !== undefined
      ),
    });
  }
);

export const listServices = asyncHandler(async (_request, response) => {
  const services = await Service.find({ published: true })
    .sort({ order: 1, title: 1 })
    .lean();
  response.json({ success: true, data: services });
});

export const getService = asyncHandler(async (request, response) => {
  const service = await Service.findOne({
    slug: request.params.slug.toLowerCase(),
    published: true,
  }).lean();
  if (!service) {
    throw new ApiError(404, "Service not found.");
  }
  response.json({ success: true, data: service });
});

export const listFaqs = asyncHandler(async (_request, response) => {
  const faqs = await Faq.find({ published: true })
    .sort({ order: 1, createdAt: 1 })
    .lean();
  response.json({ success: true, data: faqs });
});

export const submitEnquiry = asyncHandler(async (request, response) => {
  const body = request.body;
  const idempotencyKey = request.get("idempotency-key");
  const reference = `ENQ-${idempotencyKey || randomUUID()}`;

  const existing = await Enquiry.findOne({ reference });
  if (existing) {
    response.status(201).json({
      success: true,
      data: {
        id: existing._id,
        reference: existing.reference,
        status: existing.status,
        files: existing.files,
      },
    });
    return;
  }

  const createdAt = new Date();
  const settings = await Settings.findOne({ key: "website" })
    .select("inventoryItems distancePricing defaultRatePerKm")
    .lean();
  const items = settings?.inventoryItems || [];
  const inventory = Object.entries(body.inv || {})
    .map(([name, quantity]) => {
      const count = Number(quantity);
      if (count <= 0) return null;
      const item = items.find(
        (candidate) =>
          candidate.name.toLowerCase() === name.toLowerCase()
      );
      if (item && !item.active) {
        throw new ApiError(
          422,
          `${item.name} is no longer available for new enquiries.`
        );
      }
      const unitPrice =
        item && item.price !== null && item.price !== undefined
          ? Number(item.price)
          : null;
      return {
        itemId: item?._id || null,
        name: item?.name || name,
        category: item?.category || "",
        description: item?.description || "",
        quantity: count,
        unitPrice,
        totalPrice:
          unitPrice === null
            ? null
            : Math.round(unitPrice * count * 100) / 100,
      };
    })
    .filter(Boolean);

  const routeRule = (settings?.distancePricing || []).find(
    (rule) =>
      rule.origin.toLowerCase() === body.from.trim().toLowerCase() &&
      rule.destination.toLowerCase() === body.to.trim().toLowerCase()
  );
  const distanceSnapshot = routeRule
    ? {
        origin: routeRule.origin,
        destination: routeRule.destination,
        distanceKm: routeRule.distanceKm,
        pricePerKm: routeRule.pricePerKm,
        minimumCharge: routeRule.minimumCharge,
        additionalCharge: routeRule.additionalCharge,
        transportAmount:
          Math.max(
            routeRule.minimumCharge,
            routeRule.distanceKm * routeRule.pricePerKm
          ) + routeRule.additionalCharge,
      }
    : {
        origin: body.from,
        destination: body.to,
        distanceKm: null,
        pricePerKm: settings?.defaultRatePerKm ?? null,
        minimumCharge: 0,
        additionalCharge: 0,
        transportAmount: null,
      };

  let enquiry;
  let created = false;
  try {
    enquiry = await Enquiry.create({
      reference,
      user: request.user?._id || null,
      name: body.name,
      phone: normalizePhone(body.phone),
      email: body.email ? body.email.toLowerCase() : "",
      pickup: {
        city: body.from,
        pin: body.fpin,
      },
      destination: {
        city: body.to,
        pin: body.tpin,
      },
      route: `${body.from} → ${body.to}`,
      movingDate: body.date,
      houseType: body.type,
      packing: body.pack,
      floor: body.floor,
      lift: body.lift === "Yes",
      extras: {
        insurance: Boolean(body.ex?.ins),
        unpacking: Boolean(body.ex?.unp),
      },
      notes: body.notes || "",
      files: request.files?.length
        ? request.files.map(createGridFsReference)
        : body.files || [],
      inventory: body.inv || {},
      inventorySnapshot: inventory,
      distanceSnapshot,
      history: [
        {
          stage: 0,
          title: "Enquiry received",
          timestamp: createdAt,
          description: "Your moving request was submitted.",
        },
      ],
      statusHistory: [
        {
          status: "New",
          timestamp: createdAt,
          description: "Your enquiry was received.",
        },
      ],
    });
    created = true;
  } catch (error) {
    if (!idempotencyKey || error?.code !== 11000) {
      throw error;
    }
    enquiry = await Enquiry.findOne({ reference });
    if (!enquiry) {
      throw error;
    }
  }

  if (created) markEnquiryMediaCommitted(request);

  response.status(201).json({
    success: true,
    data: {
      id: enquiry._id,
      reference: enquiry.reference,
      status: enquiry.status,
      files: enquiry.files,
    },
  });
});

export const getEnquiryMedia = asyncHandler(
  async (request, response, next) => {
    const enquiry = await Enquiry.findById(request.params.id).select("files");
    if (!enquiry) {
      throw new ApiError(404, "Enquiry not found.");
    }

    const filePrefix = `gridfs:${request.params.fileId}|`;
    if (!enquiry.files.some((file) => file.startsWith(filePrefix))) {
      throw new ApiError(404, "Media file not found.");
    }

    const fileId = new mongoose.Types.ObjectId(request.params.fileId);
    const bucket = getBucket();
    const [file] = await bucket.find({ _id: fileId }).toArray();
    if (!file) {
      throw new ApiError(404, "Media file not found.");
    }

    const contentType = file.metadata?.contentType;
    if (
      typeof contentType !== "string" ||
      (!contentType.startsWith("image/") &&
        !contentType.startsWith("video/"))
    ) {
      throw new ApiError(415, "This media type cannot be previewed.");
    }

    response.set({
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    });

    const download = bucket.openDownloadStream(fileId);
    download.on("error", (error) => {
      if (response.headersSent) {
        response.destroy(error);
      } else {
        next(error);
      }
    });
    download.pipe(response);
  }
);

export const trackEnquiry = asyncHandler(async (request, response) => {
  const enquiry = await Enquiry.findOne({
    reference: request.params.reference,
  })
    .select(
      "reference status createdAt history statusHistory quotation.id quotation.savedAt quotation.acceptedAt quotation.approvedAt booking"
    )
    .lean();
  if (!enquiry) {
    throw new ApiError(404, "Enquiry not found.");
  }

  response.json({
    success: true,
    data: {
      reference: enquiry.reference,
      status: enquiry.status,
      createdAt: enquiry.createdAt,
      history: enquiry.history,
      statusHistory: enquiry.statusHistory,
      quotation: enquiry.quotation
        ? {
            id: enquiry.quotation.id,
            savedAt: enquiry.quotation.savedAt,
            acceptedAt: enquiry.quotation.acceptedAt,
            approvedAt: enquiry.quotation.approvedAt,
          }
        : null,
      booked: Boolean(enquiry.booking),
    },
  });
});

export const trackShipment = asyncHandler(async (request, response) => {
  const shipment = await Shipment.findOne({
    trackingId: request.params.trackingId.toUpperCase(),
  });
  if (!shipment) {
    throw new ApiError(404, "Shipment not found.");
  }

  response.json({
    success: true,
    data: {
      trackingId: shipment.trackingId,
      route: shipment.route,
      stage: shipment.stage,
      location: shipment.location,
      eta: shipment.eta,
      remark: shipment.remark,
      history: shipment.history,
    },
  });
});

export const submitContact = asyncHandler(async (request, response) => {
  const submissionKey = request.get("idempotency-key");
  if (submissionKey) {
    const existing = await ContactMessage.findOne({ submissionKey });
    if (existing) {
      response.status(201).json({
        success: true,
        data: {
          id: existing._id,
          status: existing.status,
        },
      });
      return;
    }
  }

  const message = await ContactMessage.create({
    name: request.body.name,
    contact: request.body.contact,
    message: request.body.message,
    ...(submissionKey ? { submissionKey } : {}),
  });
  response.status(201).json({
    success: true,
    data: {
      id: message._id,
      status: message.status,
    },
  });
});

export const adminListServices = asyncHandler(async (_request, response) => {
  const services = await Service.find().sort({ order: 1, title: 1 });
  response.json({ success: true, data: services });
});

export const adminCreateService = asyncHandler(async (request, response) => {
  const service = await Service.create(request.body);
  response.status(201).json({ success: true, data: service });
});

export const adminUpdateService = asyncHandler(async (request, response) => {
  const service = await Service.findByIdAndUpdate(
    request.params.id,
    { $set: request.body },
    { returnDocument: "after", runValidators: true }
  );
  if (!service) {
    throw new ApiError(404, "Service not found.");
  }
  response.json({ success: true, data: service });
});

export const adminDeleteService = asyncHandler(async (request, response) => {
  const service = await Service.findByIdAndDelete(request.params.id);
  if (!service) {
    throw new ApiError(404, "Service not found.");
  }
  response.json({ success: true, data: { deleted: true } });
});

export const adminListFaqs = asyncHandler(async (_request, response) => {
  const faqs = await Faq.find().sort({ order: 1, createdAt: 1 });
  response.json({ success: true, data: faqs });
});

export const adminCreateFaq = asyncHandler(async (request, response) => {
  const faq = await Faq.create(request.body);
  response.status(201).json({ success: true, data: faq });
});

export const adminUpdateFaq = asyncHandler(async (request, response) => {
  const faq = await Faq.findByIdAndUpdate(
    request.params.id,
    { $set: request.body },
    { returnDocument: "after", runValidators: true }
  );
  if (!faq) {
    throw new ApiError(404, "FAQ not found.");
  }
  response.json({ success: true, data: faq });
});

export const adminDeleteFaq = asyncHandler(async (request, response) => {
  const faq = await Faq.findByIdAndDelete(request.params.id);
  if (!faq) {
    throw new ApiError(404, "FAQ not found.");
  }
  response.json({ success: true, data: { deleted: true } });
});

export const adminUpdateSettings = asyncHandler(async (request, response) => {
  const body = request.body;
  const set = {
    brand: body.brand,
    phone: body.phone,
    contactEmail: body.contactEmail,
    rates: body.rates,
  };
  const optionalSettings = [
    "inventoryItems",
    "distancePricing",
    "defaultRatePerKm",
    "quotationTerms",
    "quotationValidityDays",
    "paymentInformation",
    "logoUrl",
  ];
  optionalSettings.forEach((key) => {
    if (body[key] !== undefined) set[key] = body[key];
  });

  if (body.inventoryItems) {
    set.inventoryItems = body.inventoryItems.map((item) => ({
      ...item,
      category: item.category || "Other",
      description: item.description || "",
    }));
    const names = body.inventoryItems.map((item) => item.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      throw new ApiError(422, "Inventory item names must be unique.");
    }
  }
  if (body.distancePricing) {
    const routes = body.distancePricing.map(
      (rule) =>
        `${rule.origin.trim().toLowerCase()}|${rule.destination.trim().toLowerCase()}`
    );
    if (new Set(routes).size !== routes.length) {
      throw new ApiError(422, "Distance pricing routes must be unique.");
    }
  }

  const settings = await Settings.findOneAndUpdate(
    { key: "website" },
    { $set: set },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
  response.json({ success: true, data: settings });
});

export const adminListContacts = asyncHandler(async (request, response) => {
  const status = request.query.status;
  const query = status ? { status } : {};
  const messages = await ContactMessage.find(query)
    .sort({ createdAt: -1 })
    .lean();
  response.json({ success: true, data: messages });
});

export const adminUpdateContact = asyncHandler(async (request, response) => {
  const message = await ContactMessage.findByIdAndUpdate(
    request.params.id,
    { $set: { status: request.body.status } },
    { returnDocument: "after", runValidators: true }
  );
  if (!message) {
    throw new ApiError(404, "Contact message not found.");
  }
  response.json({ success: true, data: message });
});
