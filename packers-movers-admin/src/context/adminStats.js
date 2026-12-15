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
  const quotedEnquiries = enquiryCounts.Quoted || 0;
  const newContacts = contactCounts.New || 0;
  const reviewedContacts = contactCounts.Reviewed || 0;

  return {
    total: enquiries.length + contacts.length,
    new: newEnquiries + newContacts,
    pending: newEnquiries + quotedEnquiries + newContacts,
    contacted: quotedEnquiries + reviewedContacts,
    completed: (enquiryCounts.Booked || 0) + (contactCounts.Closed || 0),
    quoteRequests: enquiries.length,
  };
}
