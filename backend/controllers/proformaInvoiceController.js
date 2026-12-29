import { randomUUID } from "node:crypto";
import Booking from "../models/Booking.js";
import Enquiry from "../models/Enquiry.js";
import Invoice from "../models/Invoice.js";
import ProformaInvoice from "../models/ProformaInvoice.js";
import Settings from "../models/Settings.js";
import User from "../models/User.js";
import { normalizeBrand } from "../../shared/data/mockData.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

function roundCurrency(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function startOfDay(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function resolveEffectiveStatus(doc) {
  if (
    (doc.status === "Draft" || doc.status === "Sent") &&
    doc.validUntilDate &&
    startOfDay(doc.validUntilDate) < startOfDay(new Date())
  ) {
    return "Expired";
  }
  return doc.status;
}

function serializeProforma(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const subtotal = roundCurrency(plain.subtotal || 0);
  const discount = roundCurrency(plain.discount || 0);
  const advanceRequested = roundCurrency(plain.advanceRequested || 0);
  const grandTotal = roundCurrency(Math.max(0, subtotal - discount));
  const payableAmount = roundCurrency(
    Math.max(0, grandTotal - advanceRequested)
  );
  return {
    ...plain,
    taxType: "none",
    taxRate: 0,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 0,
    taxAmount: 0,
    grandTotal,
    payableAmount,
    effectiveStatus: resolveEffectiveStatus(plain),
  };
}

function computeTotals({ items = [], discount = 0 }) {
  const normalizedItems = items.map((item) => {
    const description = String(item.description || "").trim();
    const quantity = Number(item.quantity);
    const rate = Number(item.rate);
    if (!description) {
      throw new ApiError(400, "Each charge row needs a description.");
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new ApiError(400, "Each charge row needs a quantity greater than 0.");
    }
    if (!Number.isFinite(rate) || rate < 0) {
      throw new ApiError(400, "Each charge row needs a non-negative rate.");
    }
    return {
      description,
      quantity: roundCurrency(quantity),
      rate: roundCurrency(rate),
      amount: roundCurrency(quantity * rate),
    };
  });

  if (!normalizedItems.length) {
    throw new ApiError(400, "Add at least one charge line item.");
  }

  const subtotal = roundCurrency(
    normalizedItems.reduce((sum, item) => sum + item.amount, 0)
  );
  const safeDiscount = roundCurrency(Math.max(0, Number(discount) || 0));
  if (safeDiscount > subtotal) {
    throw new ApiError(400, "Discount cannot exceed the total amount.");
  }

  const grandTotal = roundCurrency(Math.max(0, subtotal - safeDiscount));

  return {
    items: normalizedItems,
    subtotal,
    discount: safeDiscount,
    taxType: "none",
    taxRate: 0,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 0,
    taxAmount: 0,
    grandTotal,
  };
}

async function generateNextPiNumber(issueDate = new Date()) {
  const year = new Date(issueDate).getFullYear() || new Date().getFullYear();
  const prefix = `PI-${year}-`;
  const existing = await ProformaInvoice.find({
    piNumber: new RegExp(`^${escapeRegex(prefix)}\\d+$`),
  })
    .select("piNumber")
    .lean();

  let maxSeq = 0;
  for (const record of existing) {
    const suffix = Number(String(record.piNumber).slice(prefix.length));
    if (Number.isInteger(suffix) && suffix > maxSeq) {
      maxSeq = suffix;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

async function resolveLinkedRecords(body) {
  let enquiry = null;
  let booking = null;

  if (body.bookingId) {
    booking = await Booking.findById(body.bookingId).lean();
    if (!booking) {
      throw new ApiError(404, "Linked booking not found.");
    }
    enquiry = await Enquiry.findById(booking.enquiry).lean();
  } else if (body.enquiryId) {
    enquiry = await Enquiry.findById(body.enquiryId).lean();
    if (!enquiry) {
      throw new ApiError(404, "Linked enquiry/quotation not found.");
    }
    if (enquiry.booking) {
      booking = await Booking.findById(enquiry.booking).lean();
    }
  }

  return { enquiry, booking };
}

function normalizeMovingItems(movingItems = []) {
  if (!Array.isArray(movingItems)) return [];
  return movingItems
    .map((item) => {
      const quantity = Math.max(0, Number(item?.quantity) || 0);
      const rawUnitPrice = item?.unitPrice;
      const unitPrice =
        rawUnitPrice === null || rawUnitPrice === undefined || rawUnitPrice === ""
          ? null
          : roundCurrency(Math.max(0, Number(rawUnitPrice) || 0));
      const rawTotalPrice = item?.totalPrice;
      const totalPrice =
        rawTotalPrice === null || rawTotalPrice === undefined || rawTotalPrice === ""
          ? unitPrice !== null
            ? roundCurrency(unitPrice * quantity)
            : null
          : roundCurrency(Math.max(0, Number(rawTotalPrice) || 0));
      return {
        name: String(item?.name || "").trim(),
        quantity,
        unitPrice,
        totalPrice,
      };
    })
    .filter((item) => item.name && item.quantity > 0);
}

export const getNextProformaNumber = asyncHandler(async (request, response) => {
  const issueDate = request.query.issueDate
    ? new Date(request.query.issueDate)
    : new Date();
  const piNumber = await generateNextPiNumber(
    Number.isNaN(issueDate.getTime()) ? new Date() : issueDate
  );
  response.json({ success: true, data: { piNumber } });
});

export const listProformaInvoices = asyncHandler(async (request, response) => {
  const search = String(request.query.search || "").trim();
  const statusFilter = String(request.query.status || "").trim();
  const fromDate = request.query.fromDate ? new Date(request.query.fromDate) : null;
  const toDate = request.query.toDate ? new Date(request.query.toDate) : null;

  const query = {};
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    query.$or = [
      { piNumber: pattern },
      { customerName: pattern },
      { bookingReference: pattern },
      { quotationId: pattern },
      { enquiryReference: pattern },
    ];
  }
  if (fromDate && !Number.isNaN(fromDate.getTime())) {
    query.issueDate = { ...(query.issueDate || {}), $gte: startOfDay(fromDate) };
  }
  if (toDate && !Number.isNaN(toDate.getTime())) {
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);
    query.issueDate = { ...(query.issueDate || {}), $lte: end };
  }

  const [allDocs, filteredDocs] = await Promise.all([
    ProformaInvoice.find().sort({ createdAt: -1 }).lean(),
    ProformaInvoice.find(query).sort({ createdAt: -1 }).lean(),
  ]);

  const serializedAll = allDocs.map(serializeProforma);
  const summary = {
    totalCount: serializedAll.length,
    pendingApprovalCount: serializedAll.filter(
      (item) =>
        item.effectiveStatus === "Draft" || item.effectiveStatus === "Sent"
    ).length,
    convertedCount: serializedAll.filter(
      (item) => item.effectiveStatus === "Converted"
    ).length,
    totalValue: roundCurrency(
      serializedAll.reduce(
        (sum, item) => sum + (Number(item.payableAmount ?? item.grandTotal) || 0),
        0
      )
    ),
  };

  let items = filteredDocs.map(serializeProforma);
  if (statusFilter && statusFilter !== "All") {
    items = items.filter((item) => item.effectiveStatus === statusFilter);
  }

  response.json({
    success: true,
    data: { items, summary },
  });
});

export const getProformaInvoice = asyncHandler(async (request, response) => {
  const doc = await ProformaInvoice.findById(request.params.id).lean();
  if (!doc) {
    throw new ApiError(404, "Proforma invoice not found.");
  }
  response.json({ success: true, data: serializeProforma(doc) });
});

export const createProformaInvoice = asyncHandler(async (request, response) => {
  const settings = await Settings.findOne({ key: "website" }).lean();
  const { enquiry, booking } = await resolveLinkedRecords(request.body);

  const issueDate = request.body.issueDate
    ? new Date(request.body.issueDate)
    : new Date();
  if (Number.isNaN(issueDate.getTime())) {
    throw new ApiError(400, "Enter a valid issue date.");
  }
  const validUntilDate = request.body.validUntilDate
    ? new Date(request.body.validUntilDate)
    : new Date(issueDate.getTime() + 15 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(validUntilDate.getTime())) {
    throw new ApiError(400, "Enter a valid expiry date.");
  }
  if (startOfDay(validUntilDate) < startOfDay(issueDate)) {
    throw new ApiError(400, "Valid until date cannot be before the issue date.");
  }

  const totals = computeTotals({
    items: request.body.items,
    discount: request.body.discount,
  });

  const advanceRequested = roundCurrency(
    Math.max(0, Number(request.body.advanceRequested) || 0)
  );
  if (advanceRequested > totals.grandTotal) {
    throw new ApiError(400, "Advance amount cannot exceed the total amount.");
  }
  const payableAmount = roundCurrency(
    Math.max(0, totals.grandTotal - advanceRequested)
  );
  const normalizedMovingItems = normalizeMovingItems(request.body.movingItems);
  const inventoryTotal = roundCurrency(
    request.body.inventoryTotal !== undefined &&
      request.body.inventoryTotal !== null
      ? Math.max(0, Number(request.body.inventoryTotal) || 0)
      : normalizedMovingItems.reduce(
          (sum, item) => sum + (Number(item.totalPrice) || 0),
          0
        )
  );

  const initialStatus = request.body.status === "Sent" ? "Sent" : "Draft";
  const sourceType = booking
    ? "Booking"
    : enquiry
      ? "Quotation"
      : "Manual";
  const pickupAddress = String(request.body.pickupAddress || "").trim();
  const dropAddress = String(request.body.dropAddress || "").trim();
  const route =
    String(request.body.route || "").trim() ||
    booking?.route ||
    enquiry?.route ||
    (pickupAddress && dropAddress ? `${pickupAddress} → ${dropAddress}` : "");

  const movingDateInput = request.body.movingDate
    ? new Date(request.body.movingDate)
    : booking?.movingDate || enquiry?.movingDate || null;
  const movingDate =
    movingDateInput && !Number.isNaN(new Date(movingDateInput).getTime())
      ? new Date(movingDateInput)
      : null;

  let created = null;
  let attempts = 0;
  while (!created && attempts < 5) {
    attempts += 1;
    const piNumber = await generateNextPiNumber(issueDate);
    try {
      created = await ProformaInvoice.create({
        piNumber,
        sourceType,
        enquiry: enquiry?._id || null,
        enquiryReference: enquiry?.reference || request.body.enquiryReference || "",
        quotationId:
          enquiry?.quotation?.id ||
          booking?.quotationId ||
          request.body.quotationId ||
          "",
        booking: booking?._id || null,
        bookingReference:
          booking?.reference || request.body.bookingReference || "",
        user: booking?.user || enquiry?.user || null,
        customerName: String(request.body.customerName || "").trim(),
        customerPhone: String(request.body.customerPhone || "").trim(),
        customerEmail: String(request.body.customerEmail || "").trim().toLowerCase(),
        pickupAddress,
        dropAddress,
        route,
        houseType:
          String(request.body.houseType || "").trim() ||
          enquiry?.houseType ||
          "",
        packing:
          String(request.body.packing || "").trim() ||
          enquiry?.packing ||
          "",
        movingDate,
        movingItems: normalizedMovingItems,
        inventoryTotal,
        issueDate,
        validUntilDate,
        ...totals,
        advanceRequested,
        payableAmount,
        bankDetails:
          request.body.bankDetails !== undefined
            ? String(request.body.bankDetails).trim()
            : settings?.paymentInformation || "",
        notes:
          request.body.notes !== undefined && String(request.body.notes).trim()
            ? String(request.body.notes).trim()
            : "This is a Proforma Invoice, not a final tax invoice.",
        company: {
          brand: normalizeBrand(settings?.brand),
          phone: settings?.phone || "",
          contactEmail: settings?.contactEmail || "",
          logoUrl: settings?.logoUrl || "",
        },
        status: initialStatus,
        sentAt: initialStatus === "Sent" ? new Date() : null,
      });
    } catch (error) {
      if (error?.code === 11000 && attempts < 5) {
        continue;
      }
      throw error;
    }
  }

  response.status(201).json({
    success: true,
    data: serializeProforma(created),
  });
});

export const updateProformaInvoice = asyncHandler(async (request, response) => {
  const doc = await ProformaInvoice.findById(request.params.id);
  if (!doc) {
    throw new ApiError(404, "Proforma invoice not found.");
  }
  if (doc.status === "Converted") {
    throw new ApiError(
      409,
      "This proforma invoice has already been converted to a final tax invoice and cannot be edited."
    );
  }

  if (request.body.bookingId !== undefined || request.body.enquiryId !== undefined) {
    const { enquiry, booking } = await resolveLinkedRecords(request.body);
    doc.enquiry = enquiry?._id || null;
    doc.enquiryReference = enquiry?.reference || "";
    doc.quotationId = enquiry?.quotation?.id || booking?.quotationId || "";
    doc.booking = booking?._id || null;
    doc.bookingReference = booking?.reference || "";
    doc.user = booking?.user || enquiry?.user || null;
    doc.sourceType = booking ? "Booking" : enquiry ? "Quotation" : "Manual";
  }

  const issueDate = request.body.issueDate
    ? new Date(request.body.issueDate)
    : doc.issueDate;
  const validUntilDate = request.body.validUntilDate
    ? new Date(request.body.validUntilDate)
    : doc.validUntilDate;
  if (Number.isNaN(issueDate.getTime()) || Number.isNaN(validUntilDate.getTime())) {
    throw new ApiError(400, "Enter valid issue and expiry dates.");
  }
  if (startOfDay(validUntilDate) < startOfDay(issueDate)) {
    throw new ApiError(400, "Valid until date cannot be before the issue date.");
  }

  const totals = computeTotals({
    items: request.body.items ?? doc.items,
    discount: request.body.discount ?? doc.discount,
  });

  const advanceRequested = roundCurrency(
    Math.max(
      0,
      Number(request.body.advanceRequested ?? doc.advanceRequested) || 0
    )
  );
  if (advanceRequested > totals.grandTotal) {
    throw new ApiError(400, "Advance amount cannot exceed the total amount.");
  }
  const payableAmount = roundCurrency(
    Math.max(0, totals.grandTotal - advanceRequested)
  );

  if (request.body.customerName !== undefined) {
    doc.customerName = String(request.body.customerName).trim();
  }
  if (request.body.customerPhone !== undefined) {
    doc.customerPhone = String(request.body.customerPhone).trim();
  }
  if (request.body.customerEmail !== undefined) {
    doc.customerEmail = String(request.body.customerEmail).trim().toLowerCase();
  }
  if (request.body.pickupAddress !== undefined) {
    doc.pickupAddress = String(request.body.pickupAddress).trim();
  }
  if (request.body.dropAddress !== undefined) {
    doc.dropAddress = String(request.body.dropAddress).trim();
  }
  if (request.body.route !== undefined) {
    doc.route = String(request.body.route).trim();
  } else if (doc.pickupAddress && doc.dropAddress) {
    doc.route = `${doc.pickupAddress} → ${doc.dropAddress}`;
  }
  if (request.body.movingDate !== undefined) {
    doc.movingDate = request.body.movingDate
      ? new Date(request.body.movingDate)
      : null;
  }
  if (request.body.movingItems !== undefined) {
    doc.movingItems = normalizeMovingItems(request.body.movingItems);
    doc.inventoryTotal = roundCurrency(
      request.body.inventoryTotal !== undefined &&
        request.body.inventoryTotal !== null
        ? Math.max(0, Number(request.body.inventoryTotal) || 0)
        : doc.movingItems.reduce(
            (sum, item) => sum + (Number(item.totalPrice) || 0),
            0
          )
    );
  } else if (
    request.body.inventoryTotal !== undefined &&
    request.body.inventoryTotal !== null
  ) {
    doc.inventoryTotal = roundCurrency(
      Math.max(0, Number(request.body.inventoryTotal) || 0)
    );
  }
  if (request.body.houseType !== undefined) {
    doc.houseType = String(request.body.houseType).trim();
  }
  if (request.body.packing !== undefined) {
    doc.packing = String(request.body.packing).trim();
  }
  if (request.body.bankDetails !== undefined) {
    doc.bankDetails = String(request.body.bankDetails).trim();
  }
  if (request.body.notes !== undefined) {
    doc.notes = String(request.body.notes).trim();
  }

  doc.issueDate = issueDate;
  doc.validUntilDate = validUntilDate;
  Object.assign(doc, totals);
  doc.advanceRequested = advanceRequested;
  doc.payableAmount = payableAmount;

  if (request.body.status && ["Draft", "Sent", "Approved", "Expired"].includes(request.body.status)) {
    doc.status = request.body.status;
    if (request.body.status === "Sent" && !doc.sentAt) {
      doc.sentAt = new Date();
    }
    if (request.body.status === "Approved" && !doc.approvedAt) {
      doc.approvedAt = new Date();
    }
  } else if (doc.status === "Expired" && startOfDay(validUntilDate) >= startOfDay(new Date())) {
    doc.status = "Draft";
  }

  await doc.save();
  response.json({ success: true, data: serializeProforma(doc) });
});

export const updateProformaInvoiceStatus = asyncHandler(
  async (request, response) => {
    const doc = await ProformaInvoice.findById(request.params.id);
    if (!doc) {
      throw new ApiError(404, "Proforma invoice not found.");
    }
    if (doc.status === "Converted") {
      throw new ApiError(
        409,
        "Converted proforma invoices cannot change status."
      );
    }

    const nextStatus = request.body.status;
    doc.status = nextStatus;
    if (nextStatus === "Sent" && !doc.sentAt) doc.sentAt = new Date();
    if (nextStatus === "Approved" && !doc.approvedAt) doc.approvedAt = new Date();
    await doc.save();

    response.json({ success: true, data: serializeProforma(doc) });
  }
);

export const convertProformaToInvoice = asyncHandler(
  async (request, response) => {
    const pi = await ProformaInvoice.findById(request.params.id);
    if (!pi) {
      throw new ApiError(404, "Proforma invoice not found.");
    }
    if (pi.status === "Converted" && pi.convertedInvoiceId) {
      throw new ApiError(
        409,
        `This proforma invoice was already converted to ${pi.convertedInvoiceId}.`
      );
    }

    let booking = pi.booking ? await Booking.findById(pi.booking) : null;
    let enquiry = pi.enquiry ? await Enquiry.findById(pi.enquiry) : null;

    if (!booking && enquiry?.booking) {
      booking = await Booking.findById(enquiry.booking);
    }
    if (!enquiry && booking?.enquiry) {
      enquiry = await Enquiry.findById(booking.enquiry);
    }

    if (!enquiry && !booking) {
      throw new ApiError(
        409,
        "Link this Proforma Invoice to a Quotation or Booking before converting it to a Tax Invoice."
      );
    }

    let createdBooking = false;
    if (!booking && enquiry) {
      const bookingReference = `BK-${Date.now()}-${Math.floor(Math.random() * 100)}`;
      booking = await Booking.create({
        reference: bookingReference,
        enquiry: enquiry._id,
        user: enquiry.user || pi.user || null,
        customerName: pi.customerName || enquiry.name,
        route: pi.route || enquiry.route || "Local move",
        movingDate: pi.movingDate || enquiry.movingDate || new Date(),
        quotationId: pi.quotationId || enquiry.quotation?.id || pi.piNumber,
        amount: pi.grandTotal,
      });
      createdBooking = true;

      enquiry.booking = booking._id;
      enquiry.status = "Confirmed";
      if (enquiry.quotation && !enquiry.quotation.approvedAt) {
        enquiry.quotation.approvedAt = new Date();
      }
      enquiry.statusHistory.push({
        status: "Confirmed",
        timestamp: new Date(),
        description: `Booking ${bookingReference} created from Proforma Invoice ${pi.piNumber}.`,
      });
      enquiry.history.push({
        stage: 2,
        title: "Booking confirmed",
        timestamp: new Date(),
        description: `Booking ${bookingReference} created from PI ${pi.piNumber}.`,
      });
      await enquiry.save();
    }

    const existingInvoice = await Invoice.findOne({ booking: booking._id });
    if (existingInvoice) {
      throw new ApiError(
        409,
        `Booking ${booking.reference} already has a final tax invoice (${existingInvoice.invoiceId}).`
      );
    }

    const [user, settings] = await Promise.all([
      booking.user ? User.findById(booking.user).lean() : null,
      Settings.findOne({ key: "website" }).lean(),
    ]);

    const invoiceId = `INV-${randomUUID()}`;
    const invoiceLines = pi.items.map((item) => ({
      description:
        item.quantity !== 1
          ? `${item.description} (${item.quantity} × ₹${item.rate})`
          : item.description,
      amount: item.amount,
    }));
    const invoiceInventory = (pi.movingItems || []).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice ?? null,
      totalPrice: item.totalPrice ?? null,
    }));
    const finalPayable = roundCurrency(
      Math.max(0, pi.grandTotal - (Number(pi.advanceRequested) || 0))
    );

    let invoice;
    try {
      invoice = await Invoice.create({
        invoiceId,
        booking: booking._id,
        enquiry: enquiry._id,
        user: booking.user || pi.user || null,
        customerName: pi.customerName || user?.name || booking.customerName,
        customerEmail: pi.customerEmail || user?.email || enquiry?.email || "",
        customerPhone: pi.customerPhone || user?.phone || enquiry?.phone || "",
        bookingReference: booking.reference,
        route: pi.route || booking.route,
        movingDate: pi.movingDate || booking.movingDate,
        company: {
          brand: pi.company?.brand || normalizeBrand(settings?.brand),
          phone: pi.company?.phone || settings?.phone || "",
          contactEmail:
            pi.company?.contactEmail || settings?.contactEmail || "",
          logoUrl: pi.company?.logoUrl || settings?.logoUrl || "",
        },
        lines: invoiceLines,
        inventory: invoiceInventory,
        inventoryTotal: roundCurrency(pi.inventoryTotal || 0),
        housingDescription: "Housing charge",
        housingAmount: 0,
        breakdownTotal: pi.subtotal,
        discount: pi.discount,
        taxRate: 0,
        taxAmount: 0,
        total: finalPayable,
        terms: pi.notes || settings?.quotationTerms || "",
        paymentInformation:
          pi.bankDetails || settings?.paymentInformation || "",
      });
    } catch (error) {
      if (createdBooking) {
        await Booking.deleteOne({ _id: booking._id });
      }
      throw error;
    }

    booking.amount = finalPayable;
    booking.invoiceId = invoiceId;
    await booking.save();

    pi.booking = booking._id;
    pi.bookingReference = booking.reference;
    pi.status = "Converted";
    pi.convertedAt = new Date();
    pi.convertedInvoiceId = invoiceId;
    pi.convertedBookingId = booking._id;
    await pi.save();

    response.status(201).json({
      success: true,
      data: {
        proformaInvoice: serializeProforma(pi),
        invoice: invoice.toObject(),
        booking: booking.toObject(),
      },
    });
  }
);

export const deleteProformaInvoice = asyncHandler(async (request, response) => {
  const doc = await ProformaInvoice.findById(request.params.id);
  if (!doc) {
    throw new ApiError(404, "Proforma invoice not found.");
  }
  if (doc.status === "Converted") {
    throw new ApiError(
      409,
      "Converted proforma invoices cannot be deleted."
    );
  }
  await ProformaInvoice.deleteOne({ _id: doc._id });
  response.json({ success: true, data: { deletedId: String(doc._id) } });
});
