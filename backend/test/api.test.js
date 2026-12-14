import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { after, before, beforeEach, test } from "node:test";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../models/User.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_secret_at_least_32_characters_long";

let app;
let mongo;
const execFileAsync = promisify(execFile);

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = (await import("../server.js")).default;
});

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function createAdmin() {
  return User.create({
    name: "Admin",
    email: "admin@example.com",
    phone: "9999900000",
    password: "admin_password_123",
    role: "admin",
    status: "active",
  });
}

test("health endpoint reports a connected database", async () => {
  const response = await request(app).get("/api/health");
  assert.equal(response.status, 200);
  assert.equal(response.body.data.status, "ok");
  assert.equal(response.body.data.database, "connected");
});

test("seed script creates a secure administrator explicitly", async () => {
  const backendDirectory = fileURLToPath(new URL("../", import.meta.url));
  await execFileAsync(process.execPath, ["scripts/seedAdmin.js"], {
    cwd: backendDirectory,
    env: {
      ...process.env,
      MONGODB_URI: mongo.getUri(),
      JWT_SECRET: "test_secret_at_least_32_characters_long",
      ADMIN_NAME: "Seed Admin",
      ADMIN_EMAIL: "seed-admin@example.com",
      ADMIN_PHONE: "9999900001",
      ADMIN_PASSWORD: "seed_password_123",
      NODE_ENV: "test",
    },
  });

  const admin = await User.findOne({ email: "seed-admin@example.com" })
    .select("+password");
  assert.equal(admin.role, "admin");
  assert.equal(admin.status, "active");
  assert.notEqual(admin.password, "seed_password_123");
});

test("registers, logs in, revokes logout, and rejects unauthorized access", async () => {
  const registration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test User",
      email: "user@example.com",
      phone: "9876543210",
      password: "password_123",
    });
  assert.equal(registration.status, 201);
  assert.ok(registration.body.data.token);
  assert.equal(registration.body.data.user.role, "user");
  assert.equal(registration.body.data.user.password, undefined);

  const login = await request(app).post("/api/auth/login").send({
    identifier: "9876543210",
    password: "password_123",
  });
  assert.equal(login.status, 200);

  const profile = await request(app)
    .put("/api/user/me")
    .set("Authorization", `Bearer ${login.body.data.token}`)
    .send({ name: "Updated Test User" });
  assert.equal(profile.status, 200);
  assert.equal(profile.body.data.name, "Updated Test User");

  const unauthorized = await request(app).get("/api/admin/dashboard");
  assert.equal(unauthorized.status, 401);

  const logout = await request(app)
    .post("/api/auth/logout")
    .set("Authorization", `Bearer ${login.body.data.token}`);
  assert.equal(logout.status, 200);

  const revoked = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${login.body.data.token}`);
  assert.equal(revoked.status, 401);
});

test("separates administrator login and protects admin routes", async () => {
  await createAdmin();
  const userRegistration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Normal User",
      email: "normal@example.com",
      phone: "9876501234",
      password: "password_123",
    });

  const userAdminLogin = await request(app)
    .post("/api/auth/admin/login")
    .send({
      identifier: "normal@example.com",
      password: "password_123",
    });
  assert.equal(userAdminLogin.status, 401);

  const adminLogin = await request(app)
    .post("/api/auth/admin/login")
    .send({
      identifier: "admin@example.com",
      password: "admin_password_123",
    });
  assert.equal(adminLogin.status, 200);

  const forbidden = await request(app)
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${userRegistration.body.data.token}`);
  assert.equal(forbidden.status, 403);

  const dashboard = await request(app)
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${adminLogin.body.data.token}`);
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.data.users.total, 1);
});

test("manages users, settings, services, FAQs, and contact messages", async () => {
  await createAdmin();
  const adminLogin = await request(app)
    .post("/api/auth/admin/login")
    .send({
      identifier: "admin@example.com",
      password: "admin_password_123",
    });
  const adminToken = adminLogin.body.data.token;

  const registration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Managed User",
      email: "managed@example.com",
      phone: "9876509876",
      password: "password_123",
    });
  const userId = registration.body.data.user.id;

  const list = await request(app)
    .get("/api/admin/users?search=managed&status=active")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.users.length, 1);

  const update = await request(app)
    .put(`/api/admin/users/${userId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name: "Updated User" });
  assert.equal(update.status, 200);
  assert.equal(update.body.data.name, "Updated User");

  const deactivate = await request(app)
    .patch(`/api/admin/users/${userId}/status`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ status: "inactive" });
  assert.equal(deactivate.status, 200);
  assert.equal(deactivate.body.data.status, "inactive");

  const settings = await request(app)
    .put("/api/admin/content/settings")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      brand: "SwiftMove",
      phone: "9586321047",
      contactEmail: "contact@example.com",
      rates: { "2 BHK": 12000 },
    });
  assert.equal(settings.status, 200);

  const service = await request(app)
    .post("/api/admin/content/services")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      slug: "household",
      icon: "house",
      title: "Household Shifting",
      audience: "For homes",
      description: "Careful household moving.",
      features: ["Packing", "Loading"],
      published: true,
      order: 1,
    });
  assert.equal(service.status, 201);
  const serviceId = service.body.data._id;

  const hiddenService = await request(app)
    .put(`/api/admin/content/services/${serviceId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      description: "Updated description.",
      published: false,
    });
  assert.equal(hiddenService.status, 200);

  const hiddenContent = await request(app).get("/api/content");
  assert.equal(hiddenContent.body.data.services.length, 0);

  const republishedService = await request(app)
    .put(`/api/admin/content/services/${serviceId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ published: true });
  assert.equal(republishedService.status, 200);

  const faq = await request(app)
    .post("/api/admin/content/faqs")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      question: "How do I receive a quotation?",
      answer: "Submit your moving requirements.",
      published: true,
      order: 1,
    });
  assert.equal(faq.status, 201);
  const faqId = faq.body.data._id;

  const updatedFaq = await request(app)
    .put(`/api/admin/content/faqs/${faqId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ answer: "Submit your moving details." });
  assert.equal(updatedFaq.status, 200);

  const publicContent = await request(app).get("/api/content");
  assert.equal(publicContent.status, 200);
  assert.equal(publicContent.body.data.services.length, 1);
  assert.equal(publicContent.body.data.faqs.length, 1);
  assert.equal(publicContent.body.data.settings.brand, "SwiftMove");

  const deletedFaq = await request(app)
    .delete(`/api/admin/content/faqs/${faqId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(deletedFaq.status, 200);

  const deletedService = await request(app)
    .delete(`/api/admin/content/services/${serviceId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(deletedService.status, 200);

  const contact = await request(app).post("/api/content/contact").send({
    name: "Contact User",
    contact: "9876543211",
    message: "Please help plan my move.",
  });
  assert.equal(contact.status, 201);

  const contacts = await request(app)
    .get("/api/admin/content/contacts")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(contacts.status, 200);
  assert.equal(contacts.body.data.length, 1);

  const deleted = await request(app)
    .delete(`/api/admin/users/${userId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ confirm: true });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.data.deleted, true);
});

test("creates enquiries, quotations, bookings, shipments, and invoices", async () => {
  await createAdmin();
  const adminLogin = await request(app)
    .post("/api/auth/admin/login")
    .send({
      identifier: "admin@example.com",
      password: "admin_password_123",
    });
  const adminToken = adminLogin.body.data.token;

  const registration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Moving User",
      email: "moving@example.com",
      phone: "9876512345",
      password: "password_123",
    });
  const userToken = registration.body.data.token;

  const enquiry = await request(app)
    .post("/api/content/enquiries")
    .set("Authorization", `Bearer ${userToken}`)
    .send({
      name: "Moving User",
      phone: "9876512345",
      email: "moving@example.com",
      from: "Bengaluru",
      fpin: "560001",
      to: "Pune",
      tpin: "411001",
      date: "2027-01-15",
      type: "2 BHK",
      pack: "Full packing",
      floor: 2,
      lift: "Yes",
      inv: { Sofa: 1 },
      ex: { ins: true },
      notes: "Handle with care",
      files: [],
    });
  assert.equal(enquiry.status, 201);
  const enquiryId = enquiry.body.data.id;

  const userEnquiries = await request(app)
    .get("/api/user/enquiries")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(userEnquiries.status, 200);
  assert.equal(userEnquiries.body.data.length, 1);

  const quotation = await request(app)
    .put(`/api/admin/enquiries/${enquiryId}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      lines: [
        { description: "Transport", amount: 12000 },
        { description: "Packing", amount: 4500 },
      ],
    });
  assert.equal(quotation.status, 200);

  const approve = await request(app)
    .post(`/api/admin/enquiries/${enquiryId}/approve`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(approve.status, 201);
  const bookingId = approve.body.data._id;

  const tracking = await request(app)
    .post(`/api/admin/bookings/${bookingId}/tracking`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(tracking.status, 201);
  const trackingId = tracking.body.data.trackingId;

  const shipmentUpdate = await request(app)
    .patch(`/api/admin/shipments/${trackingId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      stage: 3,
      location: "Hub",
      eta: "2027-01-16",
      remark: "In transit",
    });
  assert.equal(shipmentUpdate.status, 200);

  const publicTrack = await request(app).get(
    `/api/content/track/${trackingId}`
  );
  assert.equal(publicTrack.status, 200);
  assert.equal(publicTrack.body.data.stage, 3);

  const invoice = await request(app)
    .post(`/api/admin/bookings/${bookingId}/invoice`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(invoice.status, 200);
  assert.match(invoice.body.data.invoiceId, /^INV-/);
});
