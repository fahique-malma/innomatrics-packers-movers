function recordId(record) {
  return String(record?._id || "");
}

function assertUnique(values, label) {
  if (new Set(values).size !== values.length) {
    throw new Error(`${label} contains duplicate identifiers.`);
  }
}

function assertExactMatches(requested, found, getKey, label) {
  const foundKeys = new Set(found.map(getKey));
  if (
    requested.length !== foundKeys.size ||
    foundKeys.size !== found.length ||
    requested.some((value) => !foundKeys.has(value))
  ) {
    throw new Error(
      `Cleanup stopped: every requested ${label} must exist exactly once.`
    );
  }
}

export function createCustomerRecordCleanupPlan({
  enquiryReferences,
  contactIds,
  enquiries,
  bookings,
  shipments,
  invoices,
  contactMessages,
}) {
  assertUnique(enquiryReferences, "Enquiry references");
  assertUnique(contactIds, "Contact message IDs");
  if (enquiryReferences.length === 0 && contactIds.length === 0) {
    throw new Error("Specify at least one enquiry reference or contact ID.");
  }

  assertExactMatches(
    enquiryReferences,
    enquiries,
    (enquiry) => enquiry.reference,
    "enquiry reference"
  );
  assertExactMatches(
    contactIds,
    contactMessages,
    recordId,
    "contact message ID"
  );

  if (
    enquiries.some(
      (enquiry) =>
        enquiry.user !== null &&
        enquiry.user !== undefined &&
        String(enquiry.user) !== ""
    ) ||
    bookings.some(
      (booking) =>
        booking.user !== null &&
        booking.user !== undefined &&
        String(booking.user) !== ""
    ) ||
    invoices.some(
        (invoice) =>
          invoice.user !== null &&
          invoice.user !== undefined &&
          String(invoice.user) !== ""
    )
  ) {
    throw new Error(
      "Cleanup stopped: selected records are linked to registered customers."
    );
  }

  const enquiryIds = new Set(enquiries.map(recordId));
  const bookingIds = new Set(bookings.map(recordId));
  if (
    bookings.some((booking) => !enquiryIds.has(String(booking.enquiry))) ||
    shipments.some((shipment) => !bookingIds.has(String(shipment.booking))) ||
    invoices.some((invoice) => !bookingIds.has(String(invoice.booking)))
  ) {
    throw new Error(
      "Cleanup stopped: linked records do not match the selected enquiries."
    );
  }

  return {
    enquiryIds: Array.from(enquiryIds),
    bookingIds: Array.from(bookingIds),
    shipmentIds: shipments.map(recordId),
    invoiceIds: invoices.map(recordId),
    contactIds: contactMessages.map(recordId),
    mediaReferences: enquiries.flatMap((enquiry) => enquiry.files || []),
    counts: {
      enquiries: enquiryIds.size,
      bookings: bookingIds.size,
      shipments: shipments.length,
      invoices: invoices.length,
      contactMessages: contactMessages.length,
      mediaFiles: enquiries.reduce(
        (count, enquiry) => count + (enquiry.files || []).length,
        0
      ),
    },
  };
}
