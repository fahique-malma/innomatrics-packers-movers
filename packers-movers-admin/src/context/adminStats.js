function countStatuses(records) {
  return records.reduce((counts, record) => {
    counts[record.status] = (counts[record.status] || 0) + 1;
    return counts;
  }, {});
}

export function summarizeEnquiryStats(enquiries, contacts) {
  const enquiryCounts = countStatuses(enquiries);
  const contactCounts = countStatuses(contacts);
  const newEnquiries = enquiryCounts.New || 0;
  const quotedEnquiries =
    (enquiryCounts.Quoted || 0) + (enquiryCounts["Quotation Sent"] || 0);
  const contactedEnquiries =
    (enquiryCounts.Contacted || 0) +
    (enquiryCounts["Quotation Sent"] || 0) +
    (enquiryCounts.Quoted || 0);
  const newContacts = contactCounts.New || 0;
  const reviewedContacts = contactCounts.Reviewed || 0;
  const completedEnquiries =
    (enquiryCounts.Completed || 0) + (enquiryCounts.Booked || 0);

  return {
    total: enquiries.length + contacts.length,
    new: newEnquiries + newContacts,
    pending:
      newEnquiries +
      quotedEnquiries +
      (enquiryCounts.Contacted || 0) +
      (enquiryCounts.Confirmed || 0) +
      (enquiryCounts["In Progress"] || 0) +
      newContacts,
    contacted: contactedEnquiries + reviewedContacts,
    completed: completedEnquiries + (contactCounts.Closed || 0),
    quoteRequests: enquiries.length,
  };
}
