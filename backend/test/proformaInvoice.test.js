import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import Booking from "../models/Booking.js";
import Enquiry from "../models/Enquiry.js";
import Invoice from "../models/Invoice.js";
import ProformaInvoice from "../models/ProformaInvoice.js";
import Settings from "../models/Settings.js";
import User from "../models/User.js";
import {
  BRAND,
  DEFAULT_INSURANCE_RATE,
  DEFAULT_INVENTORY_ITEMS,
  DEFAULT_RATE_PER_KM,
  HOUSE_RATES,
  PHONE,
} from "../../shared/data/mockData.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_secret_at_least_32_characters_long";
process.env.REFRESH_TOKEN_SECRET =
  "test_refresh_secret_at_least_32_characters";

let app;
let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = (await import("../server.js")).default;
});

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
  await Settings.create({
    key: "website",
    brand: BRAND,
    phone: PHONE,
    contactEmail: "admin@example.com",
    rates: HOUSE_RATES,
    insuranceRate: DEFAULT_INSURANCE_RATE,
    inventoryItems: DEFAULT_INVENTORY_ITEMS.map((item) => ({ ...item })),
    defaultRatePerKm: DEFAULT_RATE_PER_KM,
    taxRate: 0,
    paymentInformation: "Bank: Test Bank | A/C: 123456 | IFSC: TEST0001",
    quotationTerms: "Standard relocation terms apply.",
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function createAndLoginAdmin() {
  await User.create({
    name: "Admin",
    email: "admin@example.com",
    phone: "9999900000",
    password: "admin_password_123",
    role: "admin",
    status: "active",
  });
  const res = await request(app).post("/api/admin/auth/login").send({
    identifier: "admin@example.com",
    password: "admin_password_123",
  });
  assert.equal(res.status, 200);
  return { Authorization: `Bearer ${res.body.data.accessToken}` };
}

async function createAndLoginCustomer() {
  const res = await request(app).post("/api/auth/register").send({
    name: "Customer User",
    email: "customer@example.com",
    phone: "9876500001",
    password: "customer_password_123",
  });
  assert.equal(res.status, 201);
  return { Authorization: `Bearer ${res.body.data.accessToken}` };
}

async function createEnquiryWithQuote(auth, { advanceAmount = 0, estimateCharge = null, lines = [] } = {}) {
  const enqRes = await request(app)
    .post("/api/content/enquiries")
    .set("Idempotency-Key", randomUUID())
    .send({
      name: "Arjun Mehta",
      phone: "9876543210",
      email: "arjun@example.com",
      from: "Bengaluru",
      fpin: "560001",
      to: "Chennai",
      tpin: "600001",
      date: "2027-02-10",
      type: "2 BHK",
      pack: "Standard",
      floor: 2,
      lift: "Yes",
      ex: { ins: true, unp: false },
      inv: { Sofa: 2, Refrigerator: 1 },
      notes: "Fragile items",
    });
  assert.equal(enqRes.status, 201);

  const enqList = await request(app).get("/api/admin/enquiries").set(auth);
  const enqDoc = enqList.body.data.enquiries[0];

  const qRes = await request(app)
    .put(`/api/admin/enquiries/${enqDoc._id}/quotation`)
    .set(auth)
    .send({
      lines,
      advanceAmount,
      ...(estimateCharge ? { estimateCharge } : {}),
    });
  assert.equal(qRes.status, 200);
  return qRes.body.data;
}

function basePiPayload(overrides = {}) {
  return {
    customerName: "Arjun Mehta",
    customerPhone: "9876543210",
    customerEmail: "arjun@example.com",
    pickupAddress: "Bengaluru 560001",
    dropAddress: "Chennai 600001",
    houseType: "2 BHK",
    packing: "Standard",
    issueDate: "2026-12-29",
    validUntilDate: "2027-01-13",
    items: [
      { description: "Packing charges", quantity: 1, rate: 4000 },
      { description: "Transportation", quantity: 1, rate: 10000 },
    ],
    discount: 0,
    advanceRequested: 0,
    ...overrides,
  };
}

test("PI routes deny unauthenticated users (401) and normal customers (403)", async () => {
  const fakeId = new mongoose.Types.ObjectId().toString();
  const unauthChecks = [
    request(app).get("/api/admin/proforma-invoices"),
    request(app).get("/api/admin/proforma-invoices/next-number"),
    request(app).post("/api/admin/proforma-invoices").send(basePiPayload()),
    request(app).put(`/api/admin/proforma-invoices/${fakeId}`).send({ customerName: "Test" }),
    request(app).patch(`/api/admin/proforma-invoices/${fakeId}/status`).send({ status: "Approved" }),
    request(app).post(`/api/admin/proforma-invoices/${fakeId}/convert`),
    request(app).delete(`/api/admin/proforma-invoices/${fakeId}`).send({ confirm: true }),
  ];
  for (const req of unauthChecks) {
    assert.equal((await req).status, 401);
  }

  const custAuth = await createAndLoginCustomer();
  assert.equal(
    (await request(app).get("/api/admin/proforma-invoices").set(custAuth)).status,
    403
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/proforma-invoices")
        .set(custAuth)
        .send(basePiPayload())
    ).status,
    403
  );
});

test("PI numbering auto-increments per year and does not reuse deleted sequences", async () => {
  const auth = await createAndLoginAdmin();

  const n1 = await request(app)
    .get("/api/admin/proforma-invoices/next-number?issueDate=2026-12-29")
    .set(auth);
  assert.equal(n1.body.data.piNumber, "PI-2026-001");

  const p1 = await request(app).post("/api/admin/proforma-invoices").set(auth).send(basePiPayload());
  const p2 = await request(app).post("/api/admin/proforma-invoices").set(auth).send(basePiPayload());
  const p3 = await request(app).post("/api/admin/proforma-invoices").set(auth).send(basePiPayload());
  assert.equal(p1.body.data.piNumber, "PI-2026-001");
  assert.equal(p2.body.data.piNumber, "PI-2026-002");
  assert.equal(p3.body.data.piNumber, "PI-2026-003");

  // Delete middle PI; next number should stay PI-2026-004
  await request(app)
    .delete(`/api/admin/proforma-invoices/${p2.body.data._id}`)
    .set(auth)
    .send({ confirm: true });
  const n4 = await request(app)
    .get("/api/admin/proforma-invoices/next-number?issueDate=2026-12-29")
    .set(auth);
  assert.equal(n4.body.data.piNumber, "PI-2026-004");

  // Next year resets sequence to 001
  const p2027 = await request(app)
    .post("/api/admin/proforma-invoices")
    .set(auth)
    .send(basePiPayload({ issueDate: "2027-01-05", validUntilDate: "2027-01-20" }));
  assert.equal(p2027.body.data.piNumber, "PI-2027-001");
});

test("PI validation rejects invalid payloads and handles zero/decimal edge cases", async () => {
  const auth = await createAndLoginAdmin();

  assert.equal(
    (await request(app).post("/api/admin/proforma-invoices").set(auth).send(basePiPayload({ customerName: "A" }))).status,
    422
  );
  assert.equal(
    (await request(app).post("/api/admin/proforma-invoices").set(auth).send(basePiPayload({ items: [] }))).status,
    422
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/proforma-invoices")
        .set(auth)
        .send(basePiPayload({ items: [{ description: "Bad qty", quantity: 0, rate: 100 }] }))
    ).status,
    422
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/proforma-invoices")
        .set(auth)
        .send(basePiPayload({ items: [{ description: "Bad rate", quantity: 1, rate: -5 }] }))
    ).status,
    422
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/proforma-invoices")
        .set(auth)
        .send(basePiPayload({ issueDate: "2026-12-29", validUntilDate: "2026-12-20" }))
    ).status,
    400
  );
  assert.equal(
    (await request(app).post("/api/admin/proforma-invoices").set(auth).send(basePiPayload({ discount: 99999 }))).status,
    400
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/proforma-invoices")
        .set(auth)
        .send(basePiPayload({ advanceRequested: 99999 }))
    ).status,
    400
  );
  assert.equal(
    (await request(app).get("/api/admin/proforma-invoices/not-an-id").set(auth)).status,
    422
  );
  assert.equal(
    (await request(app).get(`/api/admin/proforma-invoices/${new mongoose.Types.ObjectId()}`).set(auth)).status,
    404
  );

  // Zero-rate & decimal qty/rate edge case
  const edge = await request(app)
    .post("/api/admin/proforma-invoices")
    .set(auth)
    .send(
      basePiPayload({
        items: [
          { description: "Unpacking charges", quantity: 1, rate: 0 },
          { description: "Cartons", quantity: 3, rate: 33.33 },
        ],
      })
    );
  assert.equal(edge.status, 201);
  assert.equal(edge.body.data.subtotal, 99.99);
  assert.equal(edge.body.data.payableAmount, 99.99);

  // Delete without confirm:true is rejected
  assert.equal(
    (await request(app).delete(`/api/admin/proforma-invoices/${edge.body.data._id}`).set(auth).send({})).status,
    422
  );
});

test("CGST/SGST/IGST are always removed on both create and update", async () => {
  const auth = await createAndLoginAdmin();

  const created = await request(app)
    .post("/api/admin/proforma-invoices")
    .set(auth)
    .send(
      basePiPayload({
        taxType: "cgst_sgst",
        taxRate: 18,
        discount: 1000,
        advanceRequested: 3000,
      })
    );
  assert.equal(created.status, 201);
  assert.equal(created.body.data.taxType, "none");
  assert.equal(created.body.data.taxRate, 0);
  assert.equal(created.body.data.cgstAmount, 0);
  assert.equal(created.body.data.sgstAmount, 0);
  assert.equal(created.body.data.igstAmount, 0);
  assert.equal(created.body.data.taxAmount, 0);
  assert.equal(created.body.data.subtotal, 14000);
  assert.equal(created.body.data.grandTotal, 13000);
  assert.equal(created.body.data.payableAmount, 10000);

  const updated = await request(app)
    .put(`/api/admin/proforma-invoices/${created.body.data._id}`)
    .set(auth)
    .send({ taxType: "igst", taxRate: 12, discount: 500 });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.taxType, "none");
  assert.equal(updated.body.data.taxRate, 0);
  assert.equal(updated.body.data.taxAmount, 0);
  assert.equal(updated.body.data.grandTotal, 13500);
  assert.equal(updated.body.data.payableAmount, 10500);
});

test("PI matches Quotation with discount (estimateCharge), advance, and priced inventory", async () => {
  const auth = await createAndLoginAdmin();
  const enquiry = await createEnquiryWithQuote(auth, {
    lines: [{ description: "Stair carry charge", amount: 500 }],
    advanceAmount: 2000,
    estimateCharge: { description: "Agreed package", amount: 28000 },
  });
  const q = enquiry.quotation;

  const items = q.lines.map((line) => ({
    description: /^housing charge$/i.test(line.description)
      ? q.housingDescription
      : line.description,
    quantity: 1,
    rate: line.amount,
  }));

  const piRes = await request(app)
    .post("/api/admin/proforma-invoices")
    .set(auth)
    .send(
      basePiPayload({
        enquiryId: enquiry._id,
        houseType: enquiry.houseType,
        packing: enquiry.packing,
        movingDate: enquiry.movingDate,
        movingItems: q.inventory.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          totalPrice: i.totalPrice,
        })),
        inventoryTotal: q.inventoryTotal,
        items,
        discount: q.discount,
        advanceRequested: q.advanceAmount,
      })
    );
  assert.equal(piRes.status, 201);
  const pi = piRes.body.data;
  assert.equal(pi.sourceType, "Quotation");
  assert.equal(pi.quotationId, q.id);
  assert.equal(pi.enquiryReference, enquiry.reference);
  assert.equal(pi.houseType, "2 BHK");
  assert.equal(pi.packing, "Standard");
  assert.equal(pi.movingItems.length, 2);
  assert.equal(pi.inventoryTotal, q.inventoryTotal);
  assert.equal(pi.subtotal, q.breakdownTotal);
  assert.equal(pi.discount, q.discount);
  assert.equal(pi.advanceRequested, q.advanceAmount);
  assert.equal(pi.payableAmount, q.total);
  assert.equal(pi.taxAmount, 0);
});

test("Status lifecycle, auto-expiry, renewal, search, filters, and summary totals", async () => {
  const auth = await createAndLoginAdmin();

  const draft = (
    await request(app)
      .post("/api/admin/proforma-invoices")
      .set(auth)
      .send(basePiPayload({ customerName: "Alpha Movers", issueDate: "2026-12-10", validUntilDate: "2027-01-20" }))
  ).body.data;

  const sent = (
    await request(app)
      .post("/api/admin/proforma-invoices")
      .set(auth)
      .send(basePiPayload({ customerName: "Beta Corp", status: "Sent", issueDate: "2026-12-15", validUntilDate: "2027-01-20", advanceRequested: 4000 }))
  ).body.data;
  assert.equal(sent.status, "Sent");
  assert.ok(sent.sentAt);

  const expiredDraft = (
    await request(app)
      .post("/api/admin/proforma-invoices")
      .set(auth)
      .send(basePiPayload({ customerName: "Gamma Old", issueDate: "2025-01-01", validUntilDate: "2025-01-15" }))
  ).body.data;
  assert.equal(expiredDraft.effectiveStatus, "Expired");

  // Past-dated Approved PI stays Approved (does not expire)
  const approvedOld = (
    await request(app)
      .post("/api/admin/proforma-invoices")
      .set(auth)
      .send(basePiPayload({ customerName: "Delta Approved", issueDate: "2025-01-01", validUntilDate: "2025-01-15" }))
  ).body.data;
  const approvedRes = await request(app)
    .patch(`/api/admin/proforma-invoices/${approvedOld._id}/status`)
    .set(auth)
    .send({ status: "Approved" });
  assert.equal(approvedRes.body.data.effectiveStatus, "Approved");
  assert.ok(approvedRes.body.data.approvedAt);

  // Renewing expired PI back to valid date keeps it usable
  await ProformaInvoice.updateOne({ _id: expiredDraft._id }, { status: "Expired" });
  const renewed = await request(app)
    .put(`/api/admin/proforma-invoices/${expiredDraft._id}`)
    .set(auth)
    .send({ validUntilDate: "2027-02-01" });
  assert.equal(renewed.body.data.status, "Draft");
  assert.equal(renewed.body.data.effectiveStatus, "Draft");

  // List summary
  const all = (await request(app).get("/api/admin/proforma-invoices").set(auth)).body.data;
  assert.equal(all.summary.totalCount, 4);
  assert.equal(all.summary.pendingApprovalCount, 3); // draft, sent, renewed draft
  assert.equal(all.summary.convertedCount, 0);
  assert.equal(all.summary.totalValue, 14000 + 10000 + 14000 + 14000);

  // Search by customer name & PI number
  const byName = (await request(app).get("/api/admin/proforma-invoices?search=Beta").set(auth)).body.data;
  assert.equal(byName.items.length, 1);
  assert.equal(byName.items[0]._id, sent._id);

  const byNumber = (await request(app).get(`/api/admin/proforma-invoices?search=${draft.piNumber}`).set(auth)).body.data;
  assert.equal(byNumber.items.length, 1);
  assert.equal(byNumber.items[0]._id, draft._id);

  // Status filter
  const onlyApproved = (await request(app).get("/api/admin/proforma-invoices?status=Approved").set(auth)).body.data;
  assert.equal(onlyApproved.items.length, 1);
  assert.equal(onlyApproved.items[0]._id, approvedOld._id);

  // Date range filter
  const byDate = (await request(app).get("/api/admin/proforma-invoices?fromDate=2026-12-12&toDate=2026-12-20").set(auth)).body.data;
  assert.equal(byDate.items.length, 1);
  assert.equal(byDate.items[0]._id, sent._id);
});

test("Convert to Tax Invoice: manual blocked, quotation creates booking+invoice, duplicate blocked, audit guards enforced", async () => {
  const auth = await createAndLoginAdmin();

  // Manual PI cannot convert
  const manual = (await request(app).post("/api/admin/proforma-invoices").set(auth).send(basePiPayload())).body.data;
  assert.equal(
    (await request(app).post(`/api/admin/proforma-invoices/${manual._id}/convert`).set(auth)).status,
    409
  );

  // Quotation-linked PI converts cleanly (creates Booking + Invoice)
  const enquiry = await createEnquiryWithQuote(auth, { advanceAmount: 2000 });
  const q = enquiry.quotation;
  const pi = (
    await request(app)
      .post("/api/admin/proforma-invoices")
      .set(auth)
      .send(
        basePiPayload({
          enquiryId: enquiry._id,
          movingItems: q.inventory.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            totalPrice: i.totalPrice,
          })),
          inventoryTotal: q.inventoryTotal,
          items: q.lines.map((l) => ({
            description: /^housing charge$/i.test(l.description)
              ? q.housingDescription
              : l.description,
            quantity: 1,
            rate: l.amount,
          })),
          advanceRequested: q.advanceAmount,
        })
      )
  ).body.data;

  const converted = await request(app)
    .post(`/api/admin/proforma-invoices/${pi._id}/convert`)
    .set(auth);
  assert.equal(converted.status, 201);
  const { booking, invoice, proformaInvoice } = converted.body.data;
  assert.equal(proformaInvoice.effectiveStatus, "Converted");
  assert.equal(invoice.total, q.total);
  assert.equal(invoice.taxRate, 0);
  assert.equal(invoice.taxAmount, 0);
  assert.equal(invoice.inventoryTotal, q.inventoryTotal);
  assert.equal((await Booking.findById(booking._id)).invoiceId, invoice.invoiceId);
  assert.ok(await Invoice.findById(invoice._id));
  assert.equal((await Enquiry.findById(enquiry._id)).status, "Confirmed");

  // Re-converting already converted PI -> 409
  assert.equal(
    (await request(app).post(`/api/admin/proforma-invoices/${pi._id}/convert`).set(auth)).status,
    409
  );

  // Creating a second PI on the same Booking and trying to convert -> 409 (invoice already exists)
  const pi2 = (
    await request(app)
      .post("/api/admin/proforma-invoices")
      .set(auth)
      .send(basePiPayload({ bookingId: booking._id }))
  ).body.data;
  assert.equal(pi2.sourceType, "Booking");
  assert.equal(pi2.bookingReference, booking.reference);
  assert.equal(
    (await request(app).post(`/api/admin/proforma-invoices/${pi2._id}/convert`).set(auth)).status,
    409
  );

  // Converted PI audit guards
  assert.equal(
    (await request(app).put(`/api/admin/proforma-invoices/${pi._id}`).set(auth).send({ customerName: "No" })).status,
    409
  );
  assert.equal(
    (await request(app).patch(`/api/admin/proforma-invoices/${pi._id}/status`).set(auth).send({ status: "Draft" })).status,
    409
  );
  assert.equal(
    (await request(app).delete(`/api/admin/proforma-invoices/${pi._id}`).set(auth).send({ confirm: true })).status,
    409
  );
});

test("Convert PI linked directly to an existing Booking without an invoice reuses that Booking", async () => {
  const auth = await createAndLoginAdmin();
  const enquiry = await createEnquiryWithQuote(auth);
  const approveRes = await request(app)
    .post(`/api/admin/enquiries/${enquiry._id}/approve`)
    .set(auth);
  assert.equal(approveRes.status, 201);
  const booking = approveRes.body.data;

  const pi = (
    await request(app)
      .post("/api/admin/proforma-invoices")
      .set(auth)
      .send(
        basePiPayload({
          bookingId: booking._id,
          items: enquiry.quotation.lines.map((l) => ({
            description: l.description,
            quantity: 1,
            rate: l.amount,
          })),
        })
      )
  ).body.data;
  assert.equal(pi.sourceType, "Booking");

  const conv = await request(app)
    .post(`/api/admin/proforma-invoices/${pi._id}/convert`)
    .set(auth);
  assert.equal(conv.status, 201);
  assert.equal(String(conv.body.data.booking._id), String(booking._id));
  assert.equal(conv.body.data.invoice.bookingReference, booking.reference);
  assert.equal(conv.body.data.invoice.total, pi.payableAmount);
  assert.equal(await Booking.countDocuments(), 1);
});
