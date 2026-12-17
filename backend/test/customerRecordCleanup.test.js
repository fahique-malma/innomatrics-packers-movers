import assert from "node:assert/strict";
import test from "node:test";
import { createCustomerRecordCleanupPlan } from "../utils/customerRecordCleanup.js";

const enquiryReferences = ["ENQ-1", "ENQ-2"];
const contactIds = ["contact-1"];

function createPlanInput() {
  const enquiries = enquiryReferences.map((reference, index) => ({
    _id: `enquiry-${index + 1}`,
    reference,
    user: null,
    files: index === 0 ? ["gridfs:file-1"] : [],
  }));
  const bookings = enquiries.map((enquiry, index) => ({
    _id: `booking-${index + 1}`,
    enquiry: enquiry._id,
    user: null,
  }));

  return {
    enquiryReferences,
    contactIds,
    enquiries,
    bookings,
    shipments: [{ _id: "shipment-1", booking: "booking-1" }],
    invoices: [{ _id: "invoice-1", booking: "booking-1" }],
    contactMessages: [{ _id: "contact-1" }],
  };
}

test("cleanup plan includes only selected customer operations and media", () => {
  const plan = createCustomerRecordCleanupPlan(createPlanInput());

  assert.deepEqual(plan.counts, {
    enquiries: 2,
    bookings: 2,
    shipments: 1,
    invoices: 1,
    contactMessages: 1,
    mediaFiles: 1,
  });
  assert.deepEqual(plan.enquiryIds, ["enquiry-1", "enquiry-2"]);
  assert.deepEqual(plan.bookingIds, ["booking-1", "booking-2"]);
  assert.deepEqual(plan.mediaReferences, ["gridfs:file-1"]);
});

test("cleanup plan refuses registered-customer records", () => {
  const input = createPlanInput();
  input.bookings[0].user = "registered-user";
  input.users = [{ _id: "registered-user", role: "user" }];

  assert.throws(
    () => createCustomerRecordCleanupPlan(input),
    /linked to registered customer accounts/
  );

  const invoiceUser = createPlanInput();
  invoiceUser.invoices[0].user = "registered-user";
  invoiceUser.users = [{ _id: "registered-user", role: "user" }];
  assert.throws(
    () => createCustomerRecordCleanupPlan(invoiceUser),
    /linked to registered customer accounts/
  );
});

test("cleanup plan allows links to already-removed customer accounts", () => {
  const input = createPlanInput();
  input.bookings[0].user = "deleted-account";

  const plan = createCustomerRecordCleanupPlan(input);

  assert.equal(plan.counts.bookings, 2);
});

test("cleanup plan refuses missing or unrelated linked records", () => {
  const missingEnquiry = createPlanInput();
  missingEnquiry.enquiries.pop();
  assert.throws(
    () => createCustomerRecordCleanupPlan(missingEnquiry),
    /every requested enquiry reference/
  );

  const unrelatedShipment = createPlanInput();
  unrelatedShipment.shipments[0].booking = "unrelated-booking";
  assert.throws(
    () => createCustomerRecordCleanupPlan(unrelatedShipment),
    /do not match the selected enquiries/
  );
});
