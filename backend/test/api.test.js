import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { after, before, beforeEach, test } from "node:test";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import Enquiry from "../models/Enquiry.js";
import User from "../models/User.js";
import { validateAuthConfiguration } from "../utils/tokens.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_secret_at_least_32_characters_long";
process.env.REFRESH_TOKEN_SECRET =
  "test_refresh_secret_at_least_32_characters";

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
  assert.equal(response.body.data.mongodb.database, undefined);
});

test("public settings endpoint returns null when settings are unconfigured", async () => {
  const response = await request(app).get("/api/content/settings");
  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data, null);
});

test("admin pricing settings publish active items and snapshot enquiry pricing", async () => {
  await createAdmin();
  const adminLogin = await request(app)
    .post("/api/auth/admin/login")
    .send({
      identifier: "admin@example.com",
      password: "admin_password_123",
    });
  const adminToken = adminLogin.body.data.token;
  const userRegistration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Catalog Customer",
      email: "catalog@example.com",
      phone: "9876512346",
      password: "password_123",
    });
  const protectedSettings = await request(app).get(
    "/api/admin/content/settings"
  );
  assert.equal(protectedSettings.status, 401);

  const settings = await request(app)
    .put("/api/admin/content/settings")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      brand: "Moving Company",
      phone: "9586321047",
      contactEmail: "support@example.com",
      rates: { "1 BHK": 8000, "2 BHK": 12000 },
      insuranceRate: 3,
      inventoryItems: [
        {
          name: "Sofa",
          category: "Furniture",
          description: "Three-seat sofa",
          price: 2000,
          active: true,
        },
        {
          name: "Old appliance",
          category: "Appliances",
          description: "",
          price: 1000,
          active: false,
        },
      ],
      distancePricing: [
        {
          origin: "Bengaluru",
          destination: "Pune",
          distanceKm: 840,
          pricePerKm: 20,
          minimumCharge: 100,
          additionalCharge: 500,
        },
      ],
      defaultRatePerKm: 15,
    });
  assert.equal(settings.status, 200);
  const adminSettings = await request(app)
    .get("/api/admin/content/settings")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(adminSettings.status, 200);
  assert.equal(adminSettings.body.data.defaultRatePerKm, 15);
  assert.equal(adminSettings.body.data.taxRate, 0);
  assert.equal(adminSettings.body.data.insuranceRate, 3);

  const catalog = await request(app).get("/api/content/catalog");
  assert.equal(catalog.status, 200);
  assert.deepEqual(
    catalog.body.data.map((item) => item.name),
    ["Sofa"]
  );

  const enquiry = await request(app)
    .post("/api/content/enquiries")
    .set("Authorization", `Bearer ${userRegistration.body.data.token}`)
    .set("Idempotency-Key", "catalog-enquiry-request-key-123")
    .send({
      name: "Catalog Customer",
      phone: "9876512346",
      email: "catalog@example.com",
      from: "Bengaluru",
      fpin: "560001",
      to: "Pune",
      tpin: "411001",
      date: "2027-01-15",
      type: "2 BHK",
      pack: "Full packing",
      floor: 2,
      lift: "Yes",
      inv: { Sofa: 2 },
      files: [],
    });
  assert.equal(enquiry.status, 201);
  const adminEnquiry = await request(app)
    .get(`/api/admin/enquiries/${enquiry.body.data.id}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.deepEqual(adminEnquiry.body.data.inventorySnapshot[0], {
    name: "Sofa",
    category: "Furniture",
    description: "Three-seat sofa",
    quantity: 2,
    unitPrice: 2000,
    totalPrice: 4000,
    itemId: settings.body.data.inventoryItems[0]._id,
  });
  assert.equal(adminEnquiry.body.data.distanceSnapshot.transportAmount, 18100);

  const updatedInventoryPrice = await request(app)
    .patch(`/api/admin/enquiries/${enquiry.body.data.id}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ inventoryItemPrice: { index: 0, unitPrice: 3500 } });
  assert.equal(updatedInventoryPrice.status, 200);
  assert.equal(updatedInventoryPrice.body.data.inventorySnapshot[0].unitPrice, 3500);
  assert.equal(updatedInventoryPrice.body.data.inventorySnapshot[0].totalPrice, 7000);
  assert.equal(
    updatedInventoryPrice.body.data.inventorySnapshot[0].priceOverridden,
    true
  );
  const quotationWithUpdatedInventory = await request(app)
    .put(`/api/admin/enquiries/${enquiry.body.data.id}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ lines: [] });
  assert.equal(quotationWithUpdatedInventory.status, 200);
  assert.equal(
    quotationWithUpdatedInventory.body.data.quotation.inventory[0].unitPrice,
    3500
  );
  assert.equal(
    quotationWithUpdatedInventory.body.data.quotation.inventoryTotal,
    7000
  );

  const inactiveItemEnquiry = await request(app)
    .post("/api/content/enquiries")
    .set("Authorization", `Bearer ${userRegistration.body.data.token}`)
    .set("Idempotency-Key", "inactive-item-enquiry-key-123")
    .send({
      name: "Catalog Customer",
      phone: "9876512346",
      email: "catalog@example.com",
      from: "Bengaluru",
      fpin: "560001",
      to: "Pune",
      tpin: "411001",
      date: "2027-01-15",
      type: "2 BHK",
      pack: "Full packing",
      floor: 2,
      lift: "Yes",
      inv: { "Old appliance": 1 },
      files: [],
    });
  assert.equal(inactiveItemEnquiry.status, 422);
});

test("auth startup configuration rejects missing secrets and invalid expiry values", () => {
  const originalEnvironment = {
    JWT_SECRET: process.env.JWT_SECRET,
    REFRESH_TOKEN_SECRET: process.env.REFRESH_TOKEN_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    REFRESH_TOKEN_EXPIRES_IN: process.env.REFRESH_TOKEN_EXPIRES_IN,
    NODE_ENV: process.env.NODE_ENV,
  };
  try {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "";
    assert.throws(validateAuthConfiguration, /JWT_SECRET is required/);

    process.env.JWT_SECRET = originalEnvironment.JWT_SECRET;
    process.env.REFRESH_TOKEN_SECRET = "";
    assert.throws(
      validateAuthConfiguration,
      /REFRESH_TOKEN_SECRET is required/
    );

    process.env.REFRESH_TOKEN_SECRET = originalEnvironment.REFRESH_TOKEN_SECRET;
    process.env.JWT_EXPIRES_IN = "not-a-duration";
    assert.throws(validateAuthConfiguration, /JWT_EXPIRES_IN is invalid/);
  } finally {
    for (const [name, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("validation errors do not echo submitted credentials", async () => {
  const response = await request(app).post("/api/auth/login").send({
    identifier: "person@example.com",
    password: "secret1",
  });

  assert.equal(response.status, 422);
  assert.equal(JSON.stringify(response.body).includes("secret1"), false);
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
  assert.equal(await admin.comparePassword("seed_password_123"), true);

  await execFileAsync(process.execPath, ["scripts/seedAdmin.js"], {
    cwd: backendDirectory,
    env: {
      ...process.env,
      MONGODB_URI: mongo.getUri(),
      ADMIN_NAME: "Seed Admin",
      ADMIN_EMAIL: "seed-admin@example.com",
      ADMIN_PHONE: "9999900001",
      ADMIN_PASSWORD: "replacement_password_123",
      ADMIN_RESET_PASSWORD: "false",
      NODE_ENV: "test",
    },
  });
  const preservedAdmin = await User.findOne({
    email: "seed-admin@example.com",
  }).select("+password");
  assert.equal(await preservedAdmin.comparePassword("seed_password_123"), true);
  assert.equal(
    await preservedAdmin.comparePassword("replacement_password_123"),
    false
  );

  await execFileAsync(process.execPath, ["scripts/seedAdmin.js"], {
    cwd: backendDirectory,
    env: {
      ...process.env,
      MONGODB_URI: mongo.getUri(),
      ADMIN_NAME: "Seed Admin",
      ADMIN_EMAIL: "seed-admin@example.com",
      ADMIN_PHONE: "9999900001",
      ADMIN_PASSWORD: "replacement_password_123",
      ADMIN_RESET_PASSWORD: "true",
      NODE_ENV: "test",
    },
  });
  const resetAdmin = await User.findOne({
    email: "seed-admin@example.com",
  }).select("+password");
  assert.equal(
    await resetAdmin.comparePassword("replacement_password_123"),
    true
  );
});

test("admin seed refuses to create a second unrelated administrator", async () => {
  await createAdmin();
  const backendDirectory = fileURLToPath(new URL("../", import.meta.url));

  await assert.rejects(
    execFileAsync(process.execPath, ["scripts/seedAdmin.js"], {
      cwd: backendDirectory,
      env: {
        ...process.env,
        MONGODB_URI: mongo.getUri(),
        ADMIN_NAME: "Second Admin",
        ADMIN_EMAIL: "second-admin@example.com",
        ADMIN_PHONE: "9999900001",
        ADMIN_PASSWORD: "second_seed_password_123",
        NODE_ENV: "test",
      },
    })
  );
  assert.equal(await User.countDocuments({ role: "admin" }), 1);
});

test("customer auth supports registration, both login identifiers, refresh, and logout", async () => {
  const agent = request.agent(app);
  const registration = await agent.post("/api/auth/register").send({
    name: "Customer Auth Test",
    email: "customer-auth@example.com",
    phone: "9876543210",
    password: "password_123",
  });
  assert.equal(registration.status, 201);
  assert.ok(
    registration.headers["set-cookie"].some(
      (cookie) =>
        cookie.startsWith("user_refresh_token=") &&
        cookie.includes("HttpOnly") &&
        cookie.includes("Path=/api;")
    )
  );

  const duplicateEmail = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Duplicate Email",
      email: "customer-auth@example.com",
      phone: "9876500001",
      password: "password_123",
    });
  assert.equal(duplicateEmail.status, 409);

  const duplicatePhone = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Duplicate Phone",
      email: "different@example.com",
      phone: "9876543210",
      password: "password_123",
    });
  assert.equal(duplicatePhone.status, 409);

  const emailLogin = await agent.post("/api/auth/login").send({
    identifier: "customer-auth@example.com",
    password: "password_123",
  });
  assert.equal(emailLogin.status, 200);
  assert.ok(emailLogin.body.data.accessToken);

  const wrongPassword = await request(app).post("/api/auth/login").send({
    identifier: "customer-auth@example.com",
    password: "incorrect_password",
  });
  assert.equal(wrongPassword.status, 401);
  const unknownAccount = await request(app).post("/api/auth/login").send({
    identifier: "not-registered@example.com",
    password: "incorrect_password",
  });
  assert.equal(unknownAccount.status, 401);
  assert.equal(
    unknownAccount.body.error.message,
    wrongPassword.body.error.message
  );
  assert.match(
    unknownAccount.body.error.message,
    /If you don't have an account, please sign up/
  );

  const phoneLogin = await agent.post("/api/auth/login").send({
    identifier: "9876543210",
    password: "password_123",
  });
  assert.equal(phoneLogin.status, 200);

  const refreshed = await agent.post("/api/auth/user/refresh");
  assert.equal(refreshed.status, 200);
  assert.ok(refreshed.body.data.accessToken);

  const logout = await agent
    .post("/api/auth/user/logout")
    .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
  assert.equal(logout.status, 200);
  assert.equal((await agent.post("/api/auth/user/refresh")).status, 401);

  const revokedAccess = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
  assert.equal(revokedAccess.status, 401);

  await User.updateOne(
    { email: "customer-auth@example.com" },
    { $set: { status: "inactive" } }
  );
  const inactiveLogin = await request(app).post("/api/auth/login").send({
    identifier: "customer-auth@example.com",
    password: "password_123",
  });
  assert.equal(inactiveLogin.status, 401);
  assert.equal(inactiveLogin.body.error.message, unknownAccount.body.error.message);
});

test("invalid and missing customer refresh cookies return 401 safely", async () => {
  const missing = await request(app).post("/api/auth/user/refresh");
  assert.equal(missing.status, 401);

  const invalid = await request(app)
    .post("/api/auth/user/refresh")
    .set("Cookie", "user_refresh_token=invalid");
  assert.equal(invalid.status, 401);
  assert.ok(
    invalid.headers["set-cookie"].some(
      (cookie) =>
        cookie.startsWith("user_refresh_token=;") &&
        cookie.includes("Path=/api;")
    )
  );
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
  const adminAgent = request.agent(app);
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

  const wrongAdminPassword = await request(app)
    .post("/api/auth/admin/login")
    .send({
      identifier: "admin@example.com",
      password: "wrong_admin_password",
    });
  const unknownAdmin = await request(app)
    .post("/api/auth/admin/login")
    .send({
      identifier: "unknown-admin@example.com",
      password: "wrong_admin_password",
    });
  assert.equal(wrongAdminPassword.status, 401);
  assert.equal(unknownAdmin.status, 401);
  assert.equal(
    unknownAdmin.body.error.message,
    wrongAdminPassword.body.error.message
  );

  const adminLogin = await adminAgent
    .post("/api/auth/admin/login")
    .send({
      identifier: "admin@example.com",
      password: "admin_password_123",
    });
  assert.equal(adminLogin.status, 200);
  const adminRefreshCookie = adminLogin.headers["set-cookie"].find((cookie) =>
    cookie.startsWith("admin_refresh_token=")
  );
  assert.ok(adminRefreshCookie?.includes("HttpOnly"));
  assert.equal(/;\s*(?:Max-Age|Expires)=/i.test(adminRefreshCookie), false);

  const refreshed = await adminAgent.post("/api/auth/refresh");
  assert.equal(refreshed.status, 200);
  assert.ok(refreshed.body.data.accessToken);
  const refreshedAgain = await adminAgent.post("/api/auth/refresh");
  assert.equal(refreshedAgain.status, 200);
  assert.ok(refreshedAgain.body.data.accessToken);

  const forbidden = await request(app)
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${userRegistration.body.data.token}`);
  assert.equal(forbidden.status, 403);

  const contact = await request(app).post("/api/content/contact").send({
    name: "Contact Customer",
    contact: "9876501111",
    message: "Please contact me about a move.",
  });
  assert.equal(contact.status, 201);

  const quote = await request(app)
    .post("/api/content/enquiries")
    .set("Idempotency-Key", "quote-request-test-1234")
    .send({
      name: "Quote Customer",
      phone: "9876502222",
      email: "quote@example.com",
      from: "Bengaluru",
      fpin: "560001",
      to: "Mumbai",
      tpin: "400001",
      date: "2027-01-15",
      type: "2 BHK",
      pack: "Full packing",
      floor: 1,
      lift: "Yes",
      inv: { boxes: 5 },
    });
  assert.equal(quote.status, 201);
  assert.ok(quote.body.data.reference.length >= 20);
  const quoteTracking = await request(app).get(
    `/api/content/enquiries/${quote.body.data.reference}`
  );
  assert.equal(quoteTracking.status, 200);
  assert.equal(quoteTracking.body.data.status, "New");
  assert.equal(quoteTracking.body.data.name, undefined);

  const dashboard = await adminAgent
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.data.users.total, 1);
  assert.equal(dashboard.body.data.enquiries.total, 2);
  assert.equal(dashboard.body.data.enquiries.new, 2);
  assert.equal(dashboard.body.data.enquiries.pending, 2);
  assert.equal(dashboard.body.data.enquiries.contacted, 0);
  assert.equal(dashboard.body.data.enquiries.completed, 0);
  assert.equal(dashboard.body.data.enquiries.quoteRequests, 1);

  const enquiries = await adminAgent
    .get("/api/admin/enquiries")
    .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
  assert.equal(enquiries.body.data.enquiries.length, 1);
  assert.equal(enquiries.body.data.enquiries[0].name, "Quote Customer");

  const contacted = await adminAgent
    .patch(`/api/admin/content/contacts/${contact.body.data.id}`)
    .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`)
    .send({ status: "Reviewed" });
  assert.equal(contacted.status, 200);

  const contactedDashboard = await adminAgent
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
  assert.equal(contactedDashboard.body.data.enquiries.contacted, 1);
  assert.equal(contactedDashboard.body.data.enquiries.pending, 1);
  assert.equal(contactedDashboard.body.data.enquiries.new, 1);

  const logout = await adminAgent
    .post("/api/auth/logout")
    .set("Authorization", `Bearer ${refreshed.body.data.accessToken}`);
  assert.equal(logout.status, 200);

  const revokedRefresh = await adminAgent.post("/api/auth/refresh");
  assert.equal(revokedRefresh.status, 401);
});

test("admin auth aliases protect profile and password changes", async () => {
  await createAdmin();
  const adminAgent = request.agent(app);
  const login = await adminAgent.post("/api/admin/auth/login").send({
    identifier: "admin@example.com",
    password: "admin_password_123",
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.data.user.role, "admin");
  assert.equal((await adminAgent.post("/api/admin/auth/refresh")).status, 200);

  const profile = await adminAgent
    .get("/api/admin/auth/me")
    .set("Authorization", `Bearer ${login.body.data.accessToken}`);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.data.email, "admin@example.com");
  assert.equal(profile.body.data.password, undefined);

  const updatedProfile = await adminAgent
    .put("/api/admin/profile")
    .set("Authorization", `Bearer ${login.body.data.accessToken}`)
    .send({ name: "Updated Admin", phone: "9999900002" });
  assert.equal(updatedProfile.status, 200);
  assert.equal(updatedProfile.body.data.name, "Updated Admin");
  assert.equal(updatedProfile.body.data.phone, "9999900002");

  const incorrectPassword = await adminAgent
    .put("/api/admin/auth/change-password")
    .set("Authorization", `Bearer ${login.body.data.accessToken}`)
    .send({
      currentPassword: "wrong_admin_password",
      newPassword: "new_admin_password_123",
    });
  assert.equal(incorrectPassword.status, 401);

  const changedPassword = await adminAgent
    .put("/api/admin/auth/change-password")
    .set("Authorization", `Bearer ${login.body.data.accessToken}`)
    .send({
      currentPassword: "admin_password_123",
      newPassword: "new_admin_password_123",
    });
  assert.equal(changedPassword.status, 200);
  assert.equal(changedPassword.body.data.passwordChanged, true);

  const revokedAccess = await request(app)
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${login.body.data.accessToken}`);
  assert.equal(revokedAccess.status, 401);
  assert.equal((await adminAgent.post("/api/admin/auth/refresh")).status, 401);

  const mobileAgent = request.agent(app);
  const mobileLogin = await mobileAgent.post("/api/admin/auth/login").send({
    identifier: "9999900002",
    password: "new_admin_password_123",
  });
  assert.equal(mobileLogin.status, 200);
  const logout = await mobileAgent
    .post("/api/admin/auth/logout")
    .set("Authorization", `Bearer ${mobileLogin.body.data.accessToken}`);
  assert.equal(logout.status, 200);
  assert.equal((await mobileAgent.post("/api/admin/auth/refresh")).status, 401);

  const customerRegistration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Normal Customer",
      email: "customer@example.com",
      phone: "9876543210",
      password: "password_123",
    });
  const forbiddenProfile = await request(app)
    .get("/api/admin/auth/me")
    .set("Authorization", `Bearer ${customerRegistration.body.data.accessToken}`);
  assert.equal(forbiddenProfile.status, 403);
});

test("keeps administrator and customer refresh sessions separate", async () => {
  await createAdmin();
  const agent = request.agent(app);

  const adminLogin = await agent.post("/api/auth/admin/login").send({
    identifier: "admin@example.com",
    password: "admin_password_123",
  });
  assert.equal(adminLogin.status, 200);
  const adminRefreshCookie = adminLogin.headers["set-cookie"].find((cookie) =>
    cookie.startsWith("admin_refresh_token=")
  );
  assert.ok(adminRefreshCookie);
  assert.match(adminRefreshCookie, /Path=\/api/i);
  assert.match(adminRefreshCookie, /HttpOnly/i);
  assert.doesNotMatch(adminRefreshCookie, /Domain=|Max-Age=|Expires=/i);

  const userRegistration = await agent.post("/api/auth/register").send({
    name: "Session User",
    email: "session@example.com",
    phone: "9876504321",
    password: "password_123",
  });
  assert.equal(userRegistration.status, 201);
  const userRefreshCookie = userRegistration.headers["set-cookie"].find(
    (cookie) => cookie.startsWith("user_refresh_token=")
  );
  assert.ok(userRefreshCookie);
  assert.match(userRefreshCookie, /Max-Age=/i);

  const userRefresh = await agent.post("/api/auth/user/refresh");
  assert.equal(userRefresh.status, 200);
  assert.equal(userRefresh.body.data.user.role, "user");

  const userLogout = await agent.post("/api/auth/user/logout");
  assert.equal(userLogout.status, 200);
  assert.equal((await agent.post("/api/auth/user/refresh")).status, 401);
  assert.equal((await agent.post("/api/auth/admin/refresh")).status, 200);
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
      brand: "Naavika movers",
      phone: "9586321047",
      contactEmail: "contact@example.com",
      rates: { "2 BHK": 12000 },
    });
  assert.equal(settings.status, 200);

  const publicSettings = await request(app).get("/api/content/settings");
  assert.equal(publicSettings.status, 200);
  assert.equal(publicSettings.body.data.brand, "Naavika movers");
  assert.equal(publicSettings.body.data.phone, "9586321047");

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
  assert.equal(publicContent.body.data.settings.brand, "Naavika movers");
  assert.equal(publicContent.body.data.settings.rates["2 BHK"], 12000);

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

  const configuredSettings = await request(app)
    .put("/api/admin/content/settings")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      brand: "Naavika movers",
      phone: "+91 95863 21047",
      contactEmail: "support@example.com",
      rates: {
        "1 BHK": 8000,
        "2 BHK": 12000,
        "3 BHK": 18000,
        "4 BHK": 25000,
        Villa: 35000,
      },
      inventoryItems: [{ name: "Sofa", price: 2000, active: true }],
      distancePricing: [
        {
          origin: "Bengaluru",
          destination: "Pune",
          distanceKm: 800,
          pricePerKm: 15,
          minimumCharge: 0,
          additionalCharge: 0,
        },
        {
          origin: "Ahmedabad",
          destination: "Kochi",
          distanceKm: 1000,
          pricePerKm: 10,
          minimumCharge: 0,
          additionalCharge: 0,
        },
      ],
      defaultRatePerKm: 15,
      taxRate: 5,
      insuranceRate: 3,
    });
  assert.equal(configuredSettings.status, 200);
  assert.equal(configuredSettings.body.data.insuranceRate, 3);

  const registration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Moving User",
      email: "moving@example.com",
      phone: "9876512345",
      password: "password_123",
    });
  const userToken = registration.body.data.token;

  const idempotencyKey = "test-enquiry-idempotency-123";
  const enquiry = await request(app)
    .post("/api/content/enquiries")
    .set("Idempotency-Key", idempotencyKey)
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

  const dashboard = await request(app)
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.data.enquiries.quoteRequests, 1);

  const duplicateEnquiry = await request(app)
    .post("/api/content/enquiries")
    .set("Idempotency-Key", idempotencyKey)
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
  assert.equal(duplicateEnquiry.status, 201);
  assert.equal(duplicateEnquiry.body.data.id, enquiryId);

  const userEnquiries = await request(app)
    .get("/api/user/enquiries")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(userEnquiries.status, 200);
  assert.equal(userEnquiries.body.data.length, 1);

  const inventoryOnlyQuotation = await request(app)
    .put(`/api/admin/enquiries/${enquiryId}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ lines: [] });
  assert.equal(inventoryOnlyQuotation.status, 200);
  assert.equal(inventoryOnlyQuotation.body.data.quotation.inventoryTotal, 2000);
  assert.equal(inventoryOnlyQuotation.body.data.quotation.transportAmount, 18100);
  assert.equal(inventoryOnlyQuotation.body.data.quotation.housingAmount, 12000);
  assert.equal(
    inventoryOnlyQuotation.body.data.quotation.lines.find(
      (line) => line.description === "Insurance charges"
    ).amount,
    60
  );
  assert.equal(
    inventoryOnlyQuotation.body.data.quotation.breakdownTotal,
    36760
  );
  assert.equal(inventoryOnlyQuotation.body.data.quotation.discount, 0);
  assert.equal(inventoryOnlyQuotation.body.data.quotation.taxRate, 0);
  assert.equal(inventoryOnlyQuotation.body.data.quotation.taxAmount, 0);
  assert.equal(inventoryOnlyQuotation.body.data.quotation.total, 36760);

  const estimateAboveBreakdown = await request(app)
    .put(`/api/admin/enquiries/${enquiryId}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      estimateCharge: {
        description: "Final estimate",
        amount: 50000,
      },
      lines: [],
    });
  assert.equal(estimateAboveBreakdown.status, 200);
  assert.equal(
    estimateAboveBreakdown.body.data.quotation.breakdownTotal,
    36760
  );
  assert.equal(estimateAboveBreakdown.body.data.quotation.discount, 13240);
  assert.equal(estimateAboveBreakdown.body.data.quotation.total, 50000);

  const manualHousingPrice = await request(app)
    .put(`/api/admin/enquiries/${enquiryId}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      housingDescription: "Custom housing",
      housingAmount: -1,
      lines: [],
    });
  assert.equal(manualHousingPrice.status, 422);

  const missingEstimateDescription = await request(app)
    .put(`/api/admin/enquiries/${enquiryId}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ estimateCharge: { amount: 12000 }, lines: [] });
  assert.equal(missingEstimateDescription.status, 422);

  const changedRoute = await request(app)
    .patch(`/api/admin/enquiries/${enquiryId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ from: "Ahmedabad", to: "Kochi" });
  assert.equal(changedRoute.status, 200);

  const quotation = await request(app)
    .put(`/api/admin/enquiries/${enquiryId}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      estimateCharge: {
        description: "Custom estimate package",
        amount: 5000,
      },
      lines: [
        { description: "Transportation", amount: 999 },
        { description: "Packing", amount: 4500 },
        { description: "Insurance", amount: 300 },
      ],
    });
  assert.equal(quotation.status, 200);
  assert.equal(quotation.body.data.status, "Quotation Sent");
  assert.equal(quotation.body.data.quotation.inventoryTotal, 2000);
  assert.equal(
    quotation.body.data.quotation.housingDescription,
    "Housing charge · 2 BHK"
  );
  assert.equal(quotation.body.data.quotation.housingAmount, 12000);
  assert.deepEqual(quotation.body.data.quotation.estimateCharge, {
    description: "Custom estimate package",
    amount: 5000,
  });
  assert.ok(
    quotation.body.data.quotation.lines.some(
      (line) => line.description === "Insurance" && line.amount === 300
    )
  );
  assert.equal(quotation.body.data.quotation.transportAmount, 23300);
  assert.equal(quotation.body.data.quotation.taxAmount, 0);
  assert.equal(quotation.body.data.quotation.breakdownTotal, 48060);
  assert.equal(quotation.body.data.quotation.discount, 43060);
  assert.equal(quotation.body.data.quotation.total, 5000);

  const fallbackRoute = await request(app)
    .patch(`/api/admin/enquiries/${enquiryId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ from: "Chennai", to: "Delhi" });
  assert.equal(fallbackRoute.status, 200);
  const fallbackQuotation = await request(app)
    .put(`/api/admin/enquiries/${enquiryId}/quotation`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      estimateCharge: {
        description: "Updated estimate package",
        amount: 6000,
      },
      distanceKm: 100,
      lines: [
        { description: "Packing", amount: 4500 },
        { description: "Insurance", amount: 300 },
      ],
    });
  assert.equal(fallbackQuotation.status, 200);
  assert.equal(fallbackQuotation.body.data.quotation.transportAmount, 24900);
  assert.equal(fallbackQuotation.body.data.quotation.taxAmount, 0);
  assert.deepEqual(fallbackQuotation.body.data.quotation.estimateCharge, {
    description: "Updated estimate package",
    amount: 6000,
  });
  assert.equal(fallbackQuotation.body.data.quotation.breakdownTotal, 50060);
  assert.equal(fallbackQuotation.body.data.quotation.discount, 44060);
  assert.equal(fallbackQuotation.body.data.quotation.total, 6000);

  const quotedUserEnquiries = await request(app)
    .get("/api/user/enquiries")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(quotedUserEnquiries.status, 200);
  assert.equal(quotedUserEnquiries.body.data[0].quotation.inventoryTotal, 2000);
  assert.equal(
    quotedUserEnquiries.body.data[0].quotation.housingDescription,
    "Housing charge · 2 BHK"
  );
  assert.equal(quotedUserEnquiries.body.data[0].quotation.housingAmount, 12000);
  assert.deepEqual(quotedUserEnquiries.body.data[0].quotation.estimateCharge, {
    description: "Updated estimate package",
    amount: 6000,
  });
  assert.equal(quotedUserEnquiries.body.data[0].quotation.total, 6000);

  const approve = await request(app)
    .post(`/api/admin/enquiries/${enquiryId}/approve`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(approve.status, 201);
  const bookingId = approve.body.data._id;
  await Enquiry.updateOne(
    { _id: enquiryId },
    { $set: { "quotation.inventoryTotal": 0 } }
  );
  const legacyPricedEnquiry = await request(app)
    .get("/api/user/enquiries")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(legacyPricedEnquiry.body.data[0].quotation.inventoryTotal, 2000);
  const confirmedEnquiry = await request(app)
    .get(`/api/admin/enquiries/${enquiryId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(confirmedEnquiry.body.data.status, "Confirmed");
  const blockedDelete = await request(app)
    .delete(`/api/admin/enquiries/${enquiryId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ confirm: true });
  assert.equal(blockedDelete.status, 409);

  const publicEnquiry = await request(app).get(
    `/api/content/enquiries/${enquiry.body.data.reference}`
  );
  assert.equal(publicEnquiry.status, 200);
  assert.equal(publicEnquiry.body.data.status, "Confirmed");
  assert.equal(publicEnquiry.body.data.booked, true);
  assert.equal(publicEnquiry.body.data.name, undefined);

  const userBookings = await request(app)
    .get("/api/user/bookings")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(userBookings.status, 200);
  assert.equal(userBookings.body.data.length, 1);

  const tracking = await request(app)
    .post(`/api/admin/bookings/${bookingId}/tracking`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(tracking.status, 201);
  const trackingId = tracking.body.data.trackingId;

  const adminShipments = await request(app)
    .get("/api/admin/shipments")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(adminShipments.status, 200);
  assert.equal(adminShipments.body.data[0].trackingId, trackingId);
  assert.equal(adminShipments.body.data[0].booking.reference, approve.body.data.reference);
  assert.equal(adminShipments.body.data[0].booking.user.email, "moving@example.com");

  const userShipments = await request(app)
    .get("/api/user/shipments")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(userShipments.status, 200);
  assert.equal(userShipments.body.data.length, 1);
  assert.equal(userShipments.body.data[0].trackingId, trackingId);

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

  const invalidEta = await request(app)
    .patch(`/api/admin/shipments/${trackingId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      stage: 3,
      location: "Hub",
      eta: "2027-01-14",
      remark: "ETA should not precede the moving date.",
    });
  assert.equal(invalidEta.status, 400);

  const publicTrack = await request(app).get(
    `/api/content/track/${trackingId}`
  );
  assert.equal(publicTrack.status, 200);
  assert.equal(publicTrack.body.data.stage, 3);
  assert.equal(publicTrack.body.data.customerName, undefined);

  const invoice = await request(app)
    .post(`/api/admin/bookings/${bookingId}/invoice`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(invoice.status, 200);
  assert.match(invoice.body.data.invoiceId, /^INV-/);
  assert.equal(invoice.body.data.invoice.inventoryTotal, 2000);
  assert.equal(invoice.body.data.invoice.inventory[0].unitPrice, 2000);
  assert.equal(
    invoice.body.data.invoice.housingDescription,
    "Housing charge · 2 BHK"
  );
  assert.equal(invoice.body.data.invoice.housingAmount, 12000);
  assert.deepEqual(invoice.body.data.invoice.estimateCharge, {
    description: "Updated estimate package",
    amount: 6000,
  });
  assert.ok(
    invoice.body.data.invoice.lines.some(
      (line) => line.description === "Insurance" && line.amount === 300
    )
  );
  assert.equal(invoice.body.data.invoice.breakdownTotal, 50060);
  assert.equal(invoice.body.data.invoice.discount, 44060);
  assert.equal(invoice.body.data.invoice.total, 6000);

  const unsharedInvoices = await request(app)
    .get("/api/user/invoices")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(unsharedInvoices.status, 200);
  assert.equal(unsharedInvoices.body.data.length, 0);

  const sharedInvoice = await request(app)
    .post(`/api/admin/bookings/${bookingId}/invoice/share`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(sharedInvoice.status, 200);
  assert.ok(sharedInvoice.body.data.sharedAt);

  const userInvoices = await request(app)
    .get("/api/user/invoices")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(userInvoices.status, 200);
  assert.equal(userInvoices.body.data.length, 1);
  assert.equal(userInvoices.body.data[0].invoiceId, invoice.body.data.invoiceId);
  assert.equal(
    userInvoices.body.data[0].housingDescription,
    "Housing charge · 2 BHK"
  );
  assert.equal(userInvoices.body.data[0].housingAmount, 12000);
  assert.deepEqual(userInvoices.body.data[0].estimateCharge, {
    description: "Updated estimate package",
    amount: 6000,
  });

  const otherRegistration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Other User",
      email: "other@example.com",
      phone: "9876512347",
      password: "password_123",
    });
  const unauthorizedInvoice = await request(app)
    .get(`/api/user/invoices/${invoice.body.data.invoice._id}`)
    .set("Authorization", `Bearer ${otherRegistration.body.data.token}`);
  assert.equal(unauthorizedInvoice.status, 404);
});

test("stores enquiry media in GridFS and serves it only to administrators", async () => {
  await createAdmin();
  const adminLogin = await request(app)
    .post("/api/admin/auth/login")
    .send({
      identifier: "admin@example.com",
      password: "admin_password_123",
    });
  const adminToken = adminLogin.body.data.accessToken;
  const payload = {
    name: "Media Customer",
    phone: "9876512348",
    email: "media@example.com",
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
    ex: {},
    notes: "",
    files: [],
  };
  const upload = await request(app)
    .post("/api/content/enquiries")
    .set("Idempotency-Key", "gridfs-enquiry-media-1234")
    .field("payload", JSON.stringify(payload))
    .attach("files", Buffer.from("sample-image-content"), {
      filename: "living-room.png",
      contentType: "image/png",
    })
    .attach("files", Buffer.from("sample-video-content"), {
      filename: "walkthrough.mp4",
      contentType: "video/mp4",
    });
  assert.equal(upload.status, 201);
  assert.equal(upload.body.data.files.length, 2);
  assert.match(upload.body.data.files[0], /^gridfs:[a-f\d]{24}\|/i);

  const [, mediaId] = upload.body.data.files[0].match(
    /^gridfs:([a-f\d]{24})\|/i
  );
  const media = await request(app)
    .get(`/api/admin/enquiries/${upload.body.data.id}/media/${mediaId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(media.status, 200);
  assert.match(media.headers["content-type"], /image\/png/);
  assert.deepEqual(media.body, Buffer.from("sample-image-content"));

  const [, videoId] = upload.body.data.files[1].match(
    /^gridfs:([a-f\d]{24})\|/i
  );
  const video = await request(app)
    .get(`/api/admin/enquiries/${upload.body.data.id}/media/${videoId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(video.status, 200);
  assert.match(video.headers["content-type"], /video\/mp4/);
  assert.deepEqual(video.body, Buffer.from("sample-video-content"));

  const denied = await request(app).get(
    `/api/admin/enquiries/${upload.body.data.id}/media/${mediaId}`
  );
  assert.equal(denied.status, 401);

  const deletedEnquiry = await request(app)
    .delete(`/api/admin/enquiries/${upload.body.data.id}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ confirm: true });
  assert.equal(deletedEnquiry.status, 200);
  const storedMedia = await new mongoose.mongo.GridFSBucket(
    mongoose.connection.db,
    { bucketName: "enquiry_media" }
  )
    .find()
    .toArray();
  assert.equal(storedMedia.length, 0);
});

test("admin can search, update, and delete enquiries while users are denied", async () => {
  await createAdmin();
  const adminLogin = await request(app)
    .post("/api/admin/auth/login")
    .send({
      identifier: "admin@example.com",
      password: "admin_password_123",
    });
  const adminToken = adminLogin.body.data.accessToken;
  const registration = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Regular User",
      email: "regular@example.com",
      phone: "9876512346",
      password: "password_123",
    });
  const userToken = registration.body.data.accessToken;

  const enquiry = await request(app)
    .post("/api/content/enquiries")
    .set("Idempotency-Key", "admin-crud-enquiry-1234")
    .send({
      name: "Enquiry Customer",
      phone: "9876512347",
      email: "enquiry@example.com",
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

  const search = await request(app)
    .get("/api/admin/enquiries?status=New&search=enquiry%40example.com")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(search.status, 200);
  assert.equal(search.body.data.pagination.total, 1);
  assert.equal(
    search.body.data.enquiries[0].reference,
    enquiry.body.data.reference
  );

  const status = await request(app)
    .patch(`/api/admin/enquiries/${enquiryId}/status`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ status: "Contacted" });
  assert.equal(status.status, 200);
  assert.equal(status.body.data.status, "Contacted");
  assert.equal(
    status.body.data.statusHistory[status.body.data.statusHistory.length - 1]
      .status,
    "Contacted"
  );

  const publicProgress = await request(app).get(
    `/api/content/enquiries/${enquiry.body.data.reference}`
  );
  assert.equal(publicProgress.status, 200);
  assert.equal(publicProgress.body.data.status, "Contacted");
  assert.equal(
    publicProgress.body.data.history.some((entry) => entry.stage === 2),
    false
  );

  const update = await request(app)
    .patch(`/api/admin/enquiries/${enquiryId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Updated Enquiry Customer",
      from: "Mysuru",
      notes: "Updated instructions",
    });
  assert.equal(update.status, 200);
  assert.equal(update.body.data.name, "Updated Enquiry Customer");
  assert.equal(update.body.data.route, "Mysuru → Pune");
  assert.equal(update.body.data.notes, "Updated instructions");

  const deniedUpdate = await request(app)
    .patch(`/api/admin/enquiries/${enquiryId}/status`)
    .set("Authorization", `Bearer ${userToken}`)
    .send({ status: "Completed" });
  assert.equal(deniedUpdate.status, 403);

  const deletion = await request(app)
    .delete(`/api/admin/enquiries/${enquiryId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ confirm: true });
  assert.equal(deletion.status, 200);
  assert.equal(deletion.body.data.deleted, true);
  assert.equal(await Enquiry.countDocuments(), 0);
});
