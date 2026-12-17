import { fileURLToPath } from "node:url";
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB, disconnectDatabase } from "../config/db.js";
import Booking from "../models/Booking.js";
import ContactMessage from "../models/ContactMessage.js";
import Enquiry from "../models/Enquiry.js";
import Invoice from "../models/Invoice.js";
import Shipment from "../models/Shipment.js";
import User from "../models/User.js";
import { deleteGridFsMedia } from "../middleware/enquiryMediaUpload.js";
import { createCustomerRecordCleanupPlan } from "../utils/customerRecordCleanup.js";

const CONFIRMATION = "DELETE_SELECTED_CUSTOMER_RECORDS";

function parseArguments(args) {
  const parsed = {
    apply: false,
    enquiryReferences: [],
    contactIds: [],
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--apply") {
      parsed.apply = true;
      continue;
    }

    if (argument === "--enquiry" || argument === "--contact") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`${argument} requires an identifier.`);
      }
      if (argument === "--enquiry") {
        parsed.enquiryReferences.push(value);
      } else {
        parsed.contactIds.push(value);
      }
      index += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${argument}`);
  }

  return parsed;
}

async function loadPlan({ enquiryReferences, contactIds }) {
  const enquiries = enquiryReferences.length
    ? await Enquiry.find({ reference: { $in: enquiryReferences } }).lean()
    : [];
  const enquiryIds = enquiries.map((enquiry) => enquiry._id);
  const bookings = enquiryIds.length
    ? await Booking.find({ enquiry: { $in: enquiryIds } }).lean()
    : [];
  const bookingIds = bookings.map((booking) => booking._id);
  const shipments = bookingIds.length
    ? await Shipment.find({ booking: { $in: bookingIds } }).lean()
    : [];
  const invoices = bookingIds.length
    ? await Invoice.find({ booking: { $in: bookingIds } }).lean()
    : [];
  const linkedUserIds = [
    ...new Set(
      [...enquiries, ...bookings, ...invoices]
        .map((record) => record.user)
        .filter(Boolean)
        .map(String)
    ),
  ];
  const [users, contactMessages] = await Promise.all([
    linkedUserIds.length
      ? User.find({ _id: { $in: linkedUserIds } }).select("_id role").lean()
      : [],
    contactIds.length
      ? ContactMessage.find({
          _id: {
            $in: contactIds.map((id) => new mongoose.Types.ObjectId(id)),
          },
        }).lean()
      : [],
  ]);

  return createCustomerRecordCleanupPlan({
    enquiryReferences,
    contactIds,
    enquiries,
    bookings,
    shipments,
    invoices,
    users,
    contactMessages,
  });
}

async function applyPlan({ enquiryReferences, contactIds }) {
  const session = await mongoose.startSession();
  let plan;

  try {
    await session.withTransaction(async () => {
      const enquiries = enquiryReferences.length
        ? await Enquiry.find({
            reference: { $in: enquiryReferences },
          })
            .session(session)
            .lean()
        : [];
      const enquiryIds = enquiries.map((enquiry) => enquiry._id);
      const bookings = enquiryIds.length
        ? await Booking.find({ enquiry: { $in: enquiryIds } })
            .session(session)
            .lean()
        : [];
      const bookingIds = bookings.map((booking) => booking._id);
      const shipments = bookingIds.length
        ? await Shipment.find({ booking: { $in: bookingIds } })
            .session(session)
            .lean()
        : [];
      const invoices = bookingIds.length
        ? await Invoice.find({ booking: { $in: bookingIds } })
            .session(session)
            .lean()
        : [];
      const linkedUserIds = [
        ...new Set(
          [...enquiries, ...bookings, ...invoices]
            .map((record) => record.user)
            .filter(Boolean)
            .map(String)
        ),
      ];
      const users = linkedUserIds.length
        ? await User.find({ _id: { $in: linkedUserIds } })
            .select("_id role")
            .session(session)
            .lean()
        : [];
      const contactMessages = contactIds.length
        ? await ContactMessage.find({
            _id: {
              $in: contactIds.map((id) => new mongoose.Types.ObjectId(id)),
            },
          })
            .session(session)
            .lean()
        : [];

      plan = createCustomerRecordCleanupPlan({
        enquiryReferences,
        contactIds,
        enquiries,
        bookings,
        shipments,
        invoices,
        users,
        contactMessages,
      });

      const invoicesDeleted = await Invoice.deleteMany(
        { _id: { $in: plan.invoiceIds } },
        { session }
      );
      const shipmentsDeleted = await Shipment.deleteMany(
        { _id: { $in: plan.shipmentIds } },
        { session }
      );
      const bookingsDeleted = await Booking.deleteMany(
        { _id: { $in: plan.bookingIds } },
        { session }
      );
      const enquiriesDeleted = await Enquiry.deleteMany(
        { _id: { $in: plan.enquiryIds } },
        { session }
      );
      const contactsDeleted = await ContactMessage.deleteMany(
        { _id: { $in: plan.contactIds } },
        { session }
      );

      const expectedDeletes = [
        [invoicesDeleted.deletedCount, plan.invoiceIds.length, "invoices"],
        [shipmentsDeleted.deletedCount, plan.shipmentIds.length, "shipments"],
        [bookingsDeleted.deletedCount, plan.bookingIds.length, "bookings"],
        [enquiriesDeleted.deletedCount, plan.enquiryIds.length, "enquiries"],
        [
          contactsDeleted.deletedCount,
          plan.contactIds.length,
          "contact messages",
        ],
      ];
      for (const [actual, expected, label] of expectedDeletes) {
        if (actual !== expected) {
          throw new Error(
            `Cleanup transaction stopped: expected to delete ${expected} ${label}, deleted ${actual}.`
          );
        }
      }
    });
  } finally {
    await session.endSession();
  }

  await deleteGridFsMedia(plan.mediaReferences);
  return plan;
}

function printCounts(plan, heading) {
  console.log(heading);
  for (const [recordType, count] of Object.entries(plan.counts)) {
    console.log(`  ${recordType}: ${count}`);
  }
}

function printTargets({ enquiryReferences, contactIds }) {
  if (enquiryReferences.length) {
    console.log(`  enquiry references: ${enquiryReferences.join(", ")}`);
  }
  if (contactIds.length) {
    console.log(`  contact message IDs: ${contactIds.join(", ")}`);
  }
}

export async function runCustomerRecordCleanup(args = process.argv.slice(2)) {
  const options = parseArguments(args);
  if (
    options.apply &&
    process.env.CONFIRM_CUSTOMER_RECORD_CLEANUP !== CONFIRMATION
  ) {
    throw new Error(
      `Set CONFIRM_CUSTOMER_RECORD_CLEANUP=${CONFIRMATION} to apply this cleanup.`
    );
  }

  dotenv.config();
  await connectDB();
  try {
    const plan = await loadPlan(options);
    printCounts(
      plan,
      options.apply ? "Records selected for cleanup:" : "Dry run; no records changed:"
    );
    printTargets(options);

    if (!options.apply) return plan;

    const deletedPlan = await applyPlan(options);
    printCounts(deletedPlan, "Selected customer records were removed:");
    return deletedPlan;
  } finally {
    await disconnectDatabase();
  }
}

const invokedPath = process.argv[1]
  ? path.resolve(process.argv[1])
  : "";
if (invokedPath && fileURLToPath(import.meta.url) === invokedPath) {
  runCustomerRecordCleanup().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
