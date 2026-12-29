import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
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
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function loginAdmin() {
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
  return { Authorization: `Bearer ${res.body.data.accessToken}` };
}

test("manual quotation route rejects unauthenticated (401) and customer (403) requests", async () => {
  const payload = {
    customerName: "Caller One",
    phone: "9876543210",
    fromCity: "Bengaluru",
    toCity: "Hyderabad",
  };
  assert.equal(
    (await request(app).post("/api/admin/enquiries/manual").send(payload)).status,
    401
  );

  const reg = await request(app).post("/api/auth/register").send({
    name: "Customer",
    email: "cust@example.com",
    phone: "9876500002",
    password: "customer_password_123",
  });
  assert.equal(
    (
      await request(app)
        .post("/api/admin/enquiries/manual")
        .set({ Authorization: `Bearer ${reg.body.data.accessToken}` })
        .send(payload)
    ).status,
    403
  );
});

test("manual quotation validation catches missing or invalid fields", async () => {
  const auth = await loginAdmin();

  assert.equal(
    (
      await request(app)
        .post("/api/admin/enquiries/manual")
        .set(auth)
        .send({ phone: "9876543210", fromCity: "Bengaluru", toCity: "Pune" })
    ).status,
    422
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/enquiries/manual")
        .set(auth)
        .send({
          customerName: "Bad Phone",
          phone: "12345",
          fromCity: "Bengaluru",
          toCity: "Pune",
        })
    ).status,
    422
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/enquiries/manual")
        .set(auth)
        .send({
          customerName: "Bad Email",
          phone: "9876543210",
          email: "not-an-email",
          fromCity: "Bengaluru",
          toCity: "Pune",
        })
    ).status,
    422
  );
  assert.equal(
    (
      await request(app)
        .post("/api/admin/enquiries/manual")
        .set(auth)
        .send({
          customerName: "Neg Amount",
          phone: "9876543210",
          fromCity: "Bengaluru",
          toCity: "Pune",
          quotationAmount: -100,
        })
    ).status,
    422
  );
});

test("minimal phone-call lead saves with defaults and appears in Quotation requests", async () => {
  const auth = await loginAdmin();

  const res = await request(app)
    .post("/api/admin/enquiries/manual")
    .set(auth)
    .send({
      customerName: "Ramesh Kumar",
      phone: "9876543210",
      fromCity: "Bengaluru",
      toCity: "Mysuru",
    });
  assert.equal(res.status, 201);
  const enq = res.body.data;
  assert.equal(enq.isManual, true);
  assert.equal(enq.leadSource, "Phone Call");
  assert.equal(enq.status, "New");
  assert.equal(enq.email, "");
  assert.equal(enq.route, "Bengaluru → Mysuru");
  assert.equal(enq.quotation, null);

  const list = await request(app).get("/api/admin/enquiries").set(auth);
  assert.equal(list.body.data.enquiries.length, 1);
  assert.equal(list.body.data.enquiries[0].name, "Ramesh Kumar");
});

test("full manual quotation saves custom ID, computes total, rejects duplicate ID, and links to PI", async () => {
  const auth = await loginAdmin();

  const res = await request(app)
    .post("/api/admin/enquiries/manual")
    .set(auth)
    .send({
      customerName: "Priya Sharma",
      phone: "9876543211",
      email: "priya@example.com",
      leadSource: "WhatsApp",
      fromCity: "Bengaluru",
      toCity: "Chennai",
      pickupAddress: "12 MG Road, Indiranagar",
      dropAddress: "45 Anna Nagar",
      movingDate: "2027-02-05",
      houseType: "3 BHK",
      itemsSummary: "1 sofa, 1 fridge, 10 boxes",
      quotationId: "QT-MAN-001",
      quotationAmount: 18000,
      additionalCharges: 2000,
      status: "Quotation Sent",
      remarks: "Needs lift access; call back evening",
    });
  assert.equal(res.status, 201);
  const enq = res.body.data;
  assert.equal(enq.quotation.id, "QT-MAN-001");
  assert.equal(enq.quotation.total, 20000);
  assert.equal(enq.leadSource, "WhatsApp");
  assert.equal(enq.houseType, "3 BHK");
  assert.equal(enq.itemsSummary, "1 sofa, 1 fridge, 10 boxes");
  assert.equal(enq.adminRemarks, "Needs lift access; call back evening");
  assert.equal(enq.status, "Quotation Sent");

  // Duplicate custom quotation ID rejected
  const dup = await request(app)
    .post("/api/admin/enquiries/manual")
    .set(auth)
    .send({
      customerName: "Another Caller",
      phone: "9876543212",
      fromCity: "Pune",
      toCity: "Mumbai",
      quotationId: "QT-MAN-001",
      quotationAmount: 9000,
    });
  assert.equal(dup.status, 409);

  // Auto-generated Quotation ID when amount provided without ID
  const autoRes = await request(app)
    .post("/api/admin/enquiries/manual")
    .set(auth)
    .send({
      customerName: "Walk-in Lead",
      phone: "9876543213",
      leadSource: "Walk-in",
      fromCity: "Chennai",
      toCity: "Coimbatore",
      quotationAmount: 12000,
    });
  assert.equal(autoRes.status, 201);
  assert.ok(autoRes.body.data.quotation.id.startsWith("Q-"));
  assert.equal(autoRes.body.data.quotation.total, 12000);

  // Manual quotation links directly to a Proforma Invoice
  const piRes = await request(app)
    .post("/api/admin/proforma-invoices")
    .set(auth)
    .send({
      enquiryId: enq._id,
      customerName: enq.name,
      customerPhone: enq.phone,
      customerEmail: enq.email,
      pickupAddress: enq.pickupAddress,
      dropAddress: enq.dropAddress,
      houseType: enq.houseType,
      issueDate: "2026-12-29",
      validUntilDate: "2027-01-13",
      items: enq.quotation.lines.map((l) => ({
        description: l.description,
        quantity: 1,
        rate: l.amount,
      })),
    });
  assert.equal(piRes.status, 201);
  assert.equal(piRes.body.data.quotationId, "QT-MAN-001");
  assert.equal(piRes.body.data.payableAmount, 20000);
});

test("manual quotation stores dynamic inventory items, calculates subtotal, and supports override + packing notes", async () => {
  const auth = await loginAdmin();

  // Auto-sync Items Subtotal when quotationAmount is omitted
  const syncedRes = await request(app)
    .post("/api/admin/enquiries/manual")
    .set(auth)
    .send({
      customerName: "Dynamic Items Caller",
      phone: "9876543214",
      fromCity: "Bengaluru",
      toCity: "Hyderabad",
      inventoryItems: [
        { name: "3-Seater Sofa", quantity: 1, price: 2500 },
        { name: "Double Door Fridge", quantity: 1, price: 1500 },
        { name: "Carton Box", quantity: 10, price: 100 },
      ],
      itemsSummary: "fragile glass items",
    });
  assert.equal(syncedRes.status, 201);
  const enq = syncedRes.body.data;
  assert.equal(enq.inventorySnapshot.length, 3);
  assert.equal(enq.quotation.inventory.length, 3);
  assert.equal(enq.quotation.inventoryTotal, 5000);
  assert.equal(enq.quotation.total, 5000);
  assert.equal(enq.notes, "fragile glass items");
  assert.ok(enq.itemsSummary.includes("3-Seater Sofa ×1"));
  assert.ok(enq.itemsSummary.includes("fragile glass items"));

  // Manual override takes precedence while keeping inventory subtotal intact
  const overrideRes = await request(app)
    .post("/api/admin/enquiries/manual")
    .set(auth)
    .send({
      customerName: "Override Caller",
      phone: "9876543215",
      fromCity: "Bengaluru",
      toCity: "Pune",
      inventoryItems: [{ name: "3-Seater Sofa", quantity: 1, price: 2500 }],
      quotationAmount: 4200,
      additionalCharges: 300,
    });
  assert.equal(overrideRes.status, 201);
  assert.equal(overrideRes.body.data.quotation.inventoryTotal, 2500);
  assert.equal(overrideRes.body.data.quotation.total, 4500);
});
