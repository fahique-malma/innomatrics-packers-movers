import React, { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
import { useAdminApp } from "../context/useAdminApp";
import {
  ADMIN_TABS,
  SHIPMENT_STAGES,
  calculateEstimate,
  formatINR,
  isQuoteSavedMatch,
} from "@shared/data/mockData";
import "../styles/admin.css";

function EnquiriesTable({
  rows,
  onOpen,
  onStatusChange,
  onEnquiryStatusChange,
  onEdit,
  onDelete,
  loading = false,
  error = "",
  onRetry,
  emptyMessage = "No enquiries have been submitted yet. New customer enquiries will appear here.",
}) {
  if (loading) {
    return <p className="mu">Loading enquiries...</p>;
  }
  if (error) {
    return (
      <div>
        <p className="er">{error}</p>
        {onRetry && (
          <button type="button" className="b s" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    );
  }
  if (!rows.length) {
    return <p className="mu">{emptyMessage}</p>;
  }

  return (
    <div className="tw">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Customer</th>
            <th>Route</th>
            <th>Type</th>
            <th>Request</th>
            <th>Submitted</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id}>
              <td data-label="ID">{x.id}</td>
              <td data-label="Customer">{x.name}</td>
              <td data-label="Route">{x.route}</td>
              <td data-label="Type">{x.type}</td>
              <td data-label="Request">{x.requestType || "—"}</td>
              <td data-label="Submitted">{x.submittedAt || "—"}</td>
              <td data-label="Status">
                {x.source === "Contact" ? (
                  <select
                    aria-label={`Status for ${x.id}`}
                    value={x.status}
                    onChange={(event) =>
                      onStatusChange(x.mongoId, event.target.value)
                    }
                  >
                    {["New", "Reviewed", "Closed"].map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    aria-label={`Status for ${x.id}`}
                    value={x.status}
                    onChange={(event) =>
                      onEnquiryStatusChange(x.mongoId, event.target.value)
                    }
                  >
                    {[
                      "New",
                      "Contacted",
                      "Quotation Sent",
                      "Confirmed",
                      "In Progress",
                      "Completed",
                      "Cancelled",
                      ...(x.status === "Quoted" || x.status === "Booked"
                        ? [x.status]
                        : []),
                    ].map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                )}
              </td>
              <td data-label="">
                <button
                  type="button"
                  className="b s"
                  onClick={() => onOpen(x.id, "/admin/inventory")}
                >
                  Details
                </button>
                {x.source !== "Contact" && (
                  <>
                    <button
                      type="button"
                      className="b o s"
                      onClick={() => onOpen(x.id, "/admin/quotations")}
                    >
                      Quote
                    </button>
                    <button
                      type="button"
                      className="b s"
                      onClick={() => onEdit(x)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="b s"
                      onClick={() => onDelete(x.mongoId)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EnquiryDetailsCard({ enquiry }) {
  const addons =
    [
      enquiry.ex?.ins ? "Transit insurance" : "",
      enquiry.ex?.unp ? "Unpacking" : "",
    ]
      .filter(Boolean)
      .join(", ") || "None";

  return (
    <div className="c w" style={{ margin: "12px 0" }}>
      <h3>
        {enquiry.id}{" "}
        <span className={`tag st-${enquiry.status}`}>{enquiry.status}</span>
      </h3>
      <div className="bd">
        <div>
          <span>Request type</span>
          <b>{enquiry.requestType || "—"}</b>
        </div>
        <div>
          <span>Customer</span>
          <b>{enquiry.name}</b>
        </div>
        <div>
          <span>Mobile</span>
          <b>{enquiry.phone}</b>
        </div>
        <div>
          <span>Email</span>
          <b>{enquiry.email || "—"}</b>
        </div>
        <div>
          <span>Pickup</span>
          <b>
            {(enquiry.from || "") + (enquiry.fpin ? ` – ${enquiry.fpin}` : "") ||
              "—"}
          </b>
        </div>
        <div>
          <span>Destination</span>
          <b>
            {(enquiry.to || "") + (enquiry.tpin ? ` – ${enquiry.tpin}` : "") ||
              "—"}
          </b>
        </div>
        <div>
          <span>Moving date</span>
          <b>{enquiry.date}</b>
        </div>
        <div>
          <span>Submitted</span>
          <b>{enquiry.submittedAt || "—"}</b>
        </div>
        <div>
          <span>House type</span>
          <b>{enquiry.type}</b>
        </div>
        <div>
          <span>Packing</span>
          <b>{enquiry.pack}</b>
        </div>
        <div>
          <span>Floor and lift</span>
          <b>
            Floor {enquiry.floor}, lift {enquiry.lift}
          </b>
        </div>
        <div>
          <span>Add-ons</span>
          <b>{addons}</b>
        </div>
        <div>
          <span>Instructions</span>
          <b>{enquiry.notes || "—"}</b>
        </div>
        {enquiry.source === "Contact" && (
          <div>
            <span>Message</span>
            <b>{enquiry.notes || "—"}</b>
          </div>
        )}
      </div>
      {enquiry.statusHistory?.length > 0 && (
        <div style={{ marginTop: "14px" }}>
          <h4>Progress history</h4>
          {[...enquiry.statusHistory].reverse().map((entry, index) => (
            <p className="mu" key={`${entry.status}-${entry.timestamp}-${index}`}>
              {new Date(entry.timestamp).toLocaleString("en-IN")} ·{" "}
              <b>{entry.status}</b>
              {entry.description ? ` · ${entry.description}` : ""}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function EnquiryEditForm({ enquiry, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => ({
    name: enquiry.name,
    phone: enquiry.phone,
    email: enquiry.email,
    from: enquiry.from,
    fpin: enquiry.fpin,
    to: enquiry.to,
    tpin: enquiry.tpin,
    date: enquiry.dateInput,
    type: enquiry.type,
    pack: enquiry.pack,
    floor: enquiry.floor,
    lift: enquiry.lift,
    notes: enquiry.notes,
    ex: { ...enquiry.ex },
    inv: { ...enquiry.inv },
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newItemName, setNewItemName] = useState("");

  useEffect(() => {
    setDraft({
      name: enquiry.name,
      phone: enquiry.phone,
      email: enquiry.email,
      from: enquiry.from,
      fpin: enquiry.fpin,
      to: enquiry.to,
      tpin: enquiry.tpin,
      date: enquiry.dateInput,
      type: enquiry.type,
      pack: enquiry.pack,
      floor: enquiry.floor,
      lift: enquiry.lift,
      notes: enquiry.notes,
      ex: { ...enquiry.ex },
      inv: { ...enquiry.inv },
    });
    setError("");
  }, [enquiry]);

  const setField = (field, value) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    const saveError = await onSave(enquiry.mongoId, {
      ...draft,
      floor: Number(draft.floor),
      date: draft.date,
      inv: Object.fromEntries(
        Object.entries(draft.inv)
          .filter(([item, quantity]) => item.trim() && Number(quantity) > 0)
          .map(([item, quantity]) => [item.trim(), Number(quantity)])
      ),
    });
    setSaving(false);
    setError(saveError);
    if (!saveError) onCancel();
  };

  return (
    <form className="c w" onSubmit={handleSubmit}>
      <h3>Edit enquiry details</h3>
      <div className="g" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
        <div>
          <label htmlFor="edit-enquiry-name">Customer name</label>
          <input id="edit-enquiry-name" required maxLength={80} value={draft.name} onChange={(event) => setField("name", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-phone">Mobile</label>
          <input id="edit-enquiry-phone" required inputMode="tel" value={draft.phone} onChange={(event) => setField("phone", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-email">Email</label>
          <input id="edit-enquiry-email" type="email" value={draft.email} onChange={(event) => setField("email", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-from">Pickup city</label>
          <input id="edit-enquiry-from" required value={draft.from} onChange={(event) => setField("from", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-fpin">Pickup PIN</label>
          <input id="edit-enquiry-fpin" required inputMode="numeric" value={draft.fpin} onChange={(event) => setField("fpin", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-to">Destination city</label>
          <input id="edit-enquiry-to" required value={draft.to} onChange={(event) => setField("to", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-tpin">Destination PIN</label>
          <input id="edit-enquiry-tpin" required inputMode="numeric" value={draft.tpin} onChange={(event) => setField("tpin", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-date">Moving date</label>
          <input id="edit-enquiry-date" type="date" required value={draft.date} onChange={(event) => setField("date", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-type">House type</label>
          <input id="edit-enquiry-type" required value={draft.type} onChange={(event) => setField("type", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-pack">Packing</label>
          <input id="edit-enquiry-pack" required value={draft.pack} onChange={(event) => setField("pack", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-floor">Floor</label>
          <input id="edit-enquiry-floor" type="number" min="0" max="99" required value={draft.floor} onChange={(event) => setField("floor", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-lift">Lift available</label>
          <select id="edit-enquiry-lift" value={draft.lift} onChange={(event) => setField("lift", event.target.value)}>
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </div>
      </div>
      <label htmlFor="edit-enquiry-notes">Instructions</label>
      <textarea id="edit-enquiry-notes" maxLength={1000} rows={3} value={draft.notes} onChange={(event) => setField("notes", event.target.value)} />
      <fieldset className="fl">
        <legend>Additional services</legend>
        <label>
          <input
            type="checkbox"
            checked={Boolean(draft.ex.ins)}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                ex: { ...previous.ex, ins: event.target.checked },
              }))
            }
          />
          Transit insurance
        </label>
        <label>
          <input
            type="checkbox"
            checked={Boolean(draft.ex.unp)}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                ex: { ...previous.ex, unp: event.target.checked },
              }))
            }
          />
          Unpacking
        </label>
      </fieldset>
      <h4>Inventory</h4>
      {Object.entries(draft.inv).map(([item, quantity]) => (
        <div
          className="r2"
          style={{ marginBottom: "8px" }}
          key={item}
        >
          <label htmlFor={`edit-inventory-${item}`}>{item}</label>
          <input
            id={`edit-inventory-${item}`}
            type="number"
            min="0"
            max="999"
            value={quantity}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                inv: { ...previous.inv, [item]: event.target.value },
              }))
            }
          />
        </div>
      ))}
      <div className="r2">
        <input
          aria-label="New inventory item"
          placeholder="Add inventory item"
          value={newItemName}
          onChange={(event) => setNewItemName(event.target.value)}
        />
        <button
          type="button"
          className="b s"
          onClick={() => {
            const name = newItemName.trim();
            if (!name || Object.prototype.hasOwnProperty.call(draft.inv, name)) {
              return;
            }
            setDraft((previous) => ({
              ...previous,
              inv: { ...previous.inv, [name]: 1 },
            }));
            setNewItemName("");
          }}
        >
          Add item
        </button>
      </div>
      {error && <div className="er" role="alert">{error}</div>}
      <div className="fl">
        <button type="submit" className="b o" disabled={saving}>
          {saving ? "Saving..." : "Save changes"}
        </button>
        <button type="button" className="b l" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function ShipmentUpdater({ shipId, shipment, onSave }) {
  const [shipStage, setShipStage] = useState(shipment.st);
  const [shipLoc, setShipLoc] = useState(shipment.loc);
  const [shipEta, setShipEta] = useState(shipment.eta || "");
  const [shipRem, setShipRem] = useState("");
  const [shipErr, setShipErr] = useState("");

  return (
    <div
      className="g"
      style={{
        gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))",
      }}
    >
      <div className="c w">
        <h3>Update status</h3>
        <label htmlFor="us">Status</label>
        <select
          id="us"
          value={shipStage}
          onChange={(e) => setShipStage(Number(e.target.value))}
        >
          {SHIPMENT_STAGES.map((stage, idx) => (
            <option key={stage} value={idx}>
              {stage}
            </option>
          ))}
        </select>

        <label htmlFor="ul">Last known location</label>
        <input
          id="ul"
          value={shipLoc}
          onChange={(e) => setShipLoc(e.target.value)}
        />

        <label htmlFor="ue">Expected delivery date</label>
        <input
          id="ue"
          type="date"
          value={shipEta}
          onChange={(e) => setShipEta(e.target.value)}
        />

        <label htmlFor="ur">Remarks</label>
        <textarea
          id="ur"
          rows={2}
          value={shipRem}
          onChange={(e) => setShipRem(e.target.value)}
        />

        {shipErr && (
          <div className="er icon-label">
            <UiIcon name="alert" size={16} />
            {shipErr}
          </div>
        )}

        <button
          type="button"
          className="b o"
          onClick={() => {
            const err = onSave(shipId, {
              stage: shipStage,
              loc: shipLoc,
              eta: shipEta,
              rem: shipRem,
            });
            setShipErr(err);
            if (!err) setShipRem("");
          }}
        >
          Save update
        </button>
      </div>

      <div className="c w">
        <h3>Previous updates</h3>
        {[...shipment.h].reverse().map((x, idx) => (
          <div
            className="mu"
            style={{ padding: "4px 0" }}
            key={`${x[0]}-${x[2]}-${idx}`}
          >
            {x[2]} · <b>{SHIPMENT_STAGES[x[0]]}</b> · {x[1]}
            {x[3] ? ` · ${x[3]}` : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

const Admn = ({ section = "dashboard" }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const {
    adminUser,
    brand,
    phone,
    contactEmail,
    rates,
    saveAdminSettings,
    saveAdminProfile,
    changeAdminPassword,
    enquiries,
    customers,
    customersPagination,
    customersLoading,
    customersError,
    customerSearch,
    setCustomerSearch,
    customerPage,
    setCustomerPage,
    refreshCustomers,
    updateCustomerStatus,
    dashboardStats,
    enquiryLoading,
    enquiryError,
    refreshEnquiries,
    bookings,
    shipments,
    showToast,
    logoutAdmin,
    selectedEnquiryId,
    setSelectedEnquiryId,
    adminShipId,
    setAdminShipId,
    updateQuotationLine,
    addQuotationLine,
    removeQuotationLine,
    saveQuotation,
    convertToBooking,
    updateEnquiry,
    updateEnquiryStatus,
    deleteEnquiry,
    generateTrackingId,
    updateShipmentStatus,
    generateInvoice,
    updateContactStatus,
  } = useAdminApp();

  const [statusFilter, setStatusFilter] = useState("All");
  const [requestTypeFilter, setRequestTypeFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [quoteErr, setQuoteErr] = useState("");
  const [previewInvoiceId, setPreviewInvoiceId] = useState("");
  const [settingsDraft, setSettingsDraft] = useState(() => ({
    brand,
    phone,
    contactEmail,
    rates: { ...rates },
  }));
  const [settingsError, setSettingsError] = useState("");
  const [profileDraft, setProfileDraft] = useState({
    name: adminUser?.name || "",
    email: adminUser?.email || "",
    phone: adminUser?.phone || "",
  });
  const [profileError, setProfileError] = useState("");
  const [passwordDraft, setPasswordDraft] = useState({
    currentPassword: "",
    newPassword: "",
  });
  const [passwordError, setPasswordError] = useState("");
  const [editingEnquiryId, setEditingEnquiryId] = useState("");

  useEffect(() => {
    setSettingsDraft({
      brand,
      phone,
      contactEmail,
      rates: { ...rates },
    });
  }, [brand, contactEmail, phone, rates]);

  useEffect(() => {
    setProfileDraft({
      name: adminUser?.name || "",
      email: adminUser?.email || "",
      phone: adminUser?.phone || "",
    });
  }, [adminUser]);

  const activeShipmentId = shipments[adminShipId]
    ? adminShipId
    : Object.keys(shipments)[0] || "";
  const activeShipment = shipments[activeShipmentId] || null;
  const activeShipmentBooking =
    bookings.find((booking) => booking.tid === activeShipmentId) || null;
  const activeShipmentEnquiry =
    enquiries.find(
      (enquiry) => enquiry.id === activeShipmentBooking?.enq
    ) || null;
  const activeTab = ADMIN_TABS.find((tab) => tab.path === pathname);
  const sectionTitle = activeTab?.label || "Dashboard";
  const newEnquiryCount = useMemo(
    () => enquiries.filter((enquiry) => enquiry.status === "New").length,
    [enquiries]
  );
  const bookingsByCustomer = useMemo(() => {
    const counts = new Map();
    for (const booking of bookings) {
      counts.set(booking.cid, (counts.get(booking.cid) || 0) + 1);
    }
    return counts;
  }, [bookings]);

  const handleLogout = async () => {
    try {
      await logoutAdmin();
      navigate("/login");
    } catch (error) {
      showToast(error.message || "Unable to log out. Please try again.");
    }
  };

  const selectedEnquiry =
    enquiries.find((e) => e.id === selectedEnquiryId) || enquiries[0] || null;
  const previewInvoice =
    bookings.find((booking) => booking.id === previewInvoiceId) ||
    (previewInvoiceId === "sample"
      ? {
          id: "SAMPLE",
          inv: "SAMPLE",
          cust: "Customer name",
          route: "Pickup city → Destination city",
          date: "Move date",
          amt: null,
        }
      : null);
  const previewInvoiceEnquiry = previewInvoice
    ? enquiries.find((enquiry) => enquiry.id === previewInvoice.enq)
    : null;
  const previewInvoiceLines =
    previewInvoiceEnquiry?.quote?.lines ||
    (previewInvoiceId === "sample"
      ? [{ d: "Moving and packing services", a: null }]
      : []);

  const filteredEnquiries = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return enquiries.filter((enquiry) => {
      const matchesStatus =
        statusFilter === "All" || enquiry.status === statusFilter;
      const matchesRequestType =
        requestTypeFilter === "All" ||
        enquiry.requestType === requestTypeFilter;
      const matchesSearch =
        !search ||
        `${enquiry.name}${enquiry.phone}${enquiry.email}${enquiry.id}${enquiry.route}${enquiry.notes}`
          .toLowerCase()
          .includes(search);
      return matchesStatus && matchesRequestType && matchesSearch;
    });
  }, [enquiries, requestTypeFilter, searchTerm, statusFilter]);

  const handleOpenEnquiry = (id, to) => {
    setSelectedEnquiryId(id);
    setEditingEnquiryId("");
    setShowPreview(false);
    setQuoteErr("");
    navigate(to);
  };

  const handleEditEnquiry = (enquiry) => {
    setSelectedEnquiryId(enquiry.id);
    setEditingEnquiryId(enquiry.id);
    setShowPreview(false);
    setQuoteErr("");
    navigate("/admin/inventory");
  };

  const renderSection = () => {
    switch (section) {
      case "enquiries":
        return (
          <>
            <h1>Admin</h1>
            <div className="fl">
              {[
                "All",
                "New",
                "Reviewed",
                "Closed",
                "Quoted",
                "Booked",
                "Contacted",
                "Quotation Sent",
                "Confirmed",
                "In Progress",
                "Completed",
                "Cancelled",
              ].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`b s ${statusFilter === status ? "" : "l"}`}
                  onClick={() => setStatusFilter(status)}
                >
                  {status}
                </button>
              ))}
              {["All", "Quote request", "Contact enquiry"].map(
                (requestType) => (
                  <button
                    key={requestType}
                    type="button"
                    className={`b s ${
                      requestTypeFilter === requestType ? "" : "l"
                    }`}
                    onClick={() => setRequestTypeFilter(requestType)}
                  >
                    {requestType}
                  </button>
                )
              )}
              <input
                placeholder="Search name, phone, email, ID or message"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <EnquiriesTable
              rows={filteredEnquiries}
              onOpen={handleOpenEnquiry}
              onStatusChange={updateContactStatus}
              onEnquiryStatusChange={updateEnquiryStatus}
              onEdit={handleEditEnquiry}
              onDelete={deleteEnquiry}
              loading={enquiryLoading}
              error={enquiryError}
              onRetry={() => refreshEnquiries()}
              emptyMessage={
                enquiries.length
                  ? "No enquiries match your search or selected status filter."
                  : undefined
              }
            />
          </>
        );

      case "customers":
        return (
          <>
            <h1>Customers</h1>
            <label htmlFor="customer-search">Search customers</label>
            <input
              id="customer-search"
              type="search"
              value={customerSearch}
              onChange={(event) => {
                setCustomerSearch(event.target.value);
                setCustomerPage(1);
              }}
              placeholder="Name, email or mobile"
            />
            {customersError && (
              <div className="er" role="alert">
                {customersError}
                <button type="button" className="b" onClick={refreshCustomers}>
                  Retry
                </button>
              </div>
            )}
            {customersLoading ? (
              <p className="mu" role="status">Loading customers...</p>
            ) : customers.length ? (
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Mobile</th>
                      <th>Email</th>
                      <th>Bookings</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.id}>
                        <td data-label="Name">{customer.name}</td>
                        <td data-label="Mobile">{customer.phone}</td>
                        <td data-label="Email">{customer.email || "—"}</td>
                        <td data-label="Bookings">
                          {bookingsByCustomer.get(String(customer.id)) || 0}
                        </td>
                        <td data-label="Status">{customer.status}</td>
                        <td data-label="Actions">
                          <button
                            type="button"
                            className="b"
                            onClick={() =>
                              void updateCustomerStatus(
                                customer.id,
                                customer.status === "active"
                                  ? "inactive"
                                  : "active"
                              )
                            }
                          >
                            {customer.status === "active"
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mu">
                No registered customers match this search.
              </p>
            )}
            {customersPagination && customersPagination.pages > 1 && (
              <div className="admin-pagination" aria-label="Customer pages">
                <button
                  type="button"
                  className="b"
                  disabled={customerPage <= 1}
                  onClick={() => setCustomerPage((page) => page - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {customersPagination.page} of {customersPagination.pages}
                </span>
                <button
                  type="button"
                  className="b"
                  disabled={customerPage >= customersPagination.pages}
                  onClick={() => setCustomerPage((page) => page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        );

      case "inventory": {
        if (!selectedEnquiry) {
          return (
            <>
              <h1>Inventory and details</h1>
              <p className="mu">
                Inventory details will appear here after a customer submits an
                enquiry.
              </p>
            </>
          );
        }

        const items = Object.entries(selectedEnquiry.inv || {}).filter(
          ([, qty]) => qty > 0
        );
        const files = selectedEnquiry.files || [];

        return (
          <>
            <h1>Inventory and details</h1>
            <label htmlFor="admin-enq-sel-inv">Enquiry</label>
            <select
              id="admin-enq-sel-inv"
              value={selectedEnquiry.id}
              onChange={(e) => {
                setSelectedEnquiryId(e.target.value);
                setEditingEnquiryId("");
                setShowPreview(false);
              }}
            >
              {enquiries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.id} · {e.name} · {e.status}
                </option>
              ))}
            </select>

            <EnquiryDetailsCard enquiry={selectedEnquiry} />
            {editingEnquiryId === selectedEnquiry.id && (
              <EnquiryEditForm
                enquiry={selectedEnquiry}
                onSave={updateEnquiry}
                onCancel={() => setEditingEnquiryId("")}
              />
            )}

            <div className="c w">
              <h3>Inventory</h3>
              {items.length ? (
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Quantity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map(([item, qty]) => (
                        <tr key={item}>
                          <td data-label="Item">{item}</td>
                          <td data-label="Quantity">{qty}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mu">No items recorded.</p>
              )}
            </div>

            <div className="c w" style={{ marginTop: "14px" }}>
              <h3>Photos and videos</h3>
              {files.length ? (
                <>
                  {files.map((fileName) => (
                    <div className="it" key={fileName}>
                      <span className="icon-label">
                        <UiIcon name="attachment" size={15} />
                        {fileName}
                      </span>
                      <span className="mu">File name only</span>
                    </div>
                  ))}
                  <p className="mu">
                    Only file names are kept. The files themselves are not
                    uploaded or stored here.
                  </p>
                </>
              ) : (
                <p className="mu">No files were selected for this enquiry.</p>
              )}
            </div>
          </>
        );
      }

      case "quotations": {
        if (!selectedEnquiry) {
          return (
            <>
              <h1>Quotations</h1>
              <p className="mu">
                Quotations can be prepared after a customer submits an enquiry.
              </p>
            </>
          );
        }

        const lines = selectedEnquiry.lines || [];
        const total = lines.reduce(
          (sum, l) => sum + (Number(l.a) || 0),
          0
        );
        const staffEstimate = calculateEstimate({
          houseType: selectedEnquiry.type,
          fromCity: selectedEnquiry.from,
          toCity: selectedEnquiry.to,
          packing: selectedEnquiry.pack,
          inv: selectedEnquiry.inv,
          ex: selectedEnquiry.ex,
          lift: selectedEnquiry.lift,
          floor: selectedEnquiry.floor,
          rates,
        });
        const isLocked = !!selectedEnquiry.bookingId;
        const quotationSaved = isQuoteSavedMatch(selectedEnquiry);
        const statusText =
          (isLocked
            ? `Booked as ${selectedEnquiry.bookingId} (locked)`
            : !selectedEnquiry.quote
            ? "Draft, not saved"
            : quotationSaved
            ? `Saved as ${selectedEnquiry.quote.id} · ${selectedEnquiry.quote.saved}`
            : "Unsaved changes") +
          (selectedEnquiry.quote?.accepted && !isLocked
            ? ` · Customer accepted on ${selectedEnquiry.quote.accepted}`
            : "");

        return (
          <>
            <h1>Quotations</h1>
            <label htmlFor="admin-enq-sel-q">Enquiry</label>
            <select
              id="admin-enq-sel-q"
              value={selectedEnquiry.id}
              onChange={(e) => {
                setSelectedEnquiryId(e.target.value);
                setShowPreview(false);
                setQuoteErr("");
              }}
            >
              {enquiries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.id} · {e.name} · {e.status}
                </option>
              ))}
            </select>

            <EnquiryDetailsCard enquiry={selectedEnquiry} />

            <div className="c w admin-staff-estimate">
              <span className="tag">Internal · staff only</span>
              <h3>Planning estimate</h3>
              <p className="mu">
                Use this indicative range for internal planning. Set the
                customer quotation below after reviewing the enquiry.
              </p>
              <strong>
                {formatINR(staffEstimate.lo)} – {formatINR(staffEstimate.hi)}
              </strong>
            </div>

            <div className="c w">
              <h3>Quotation</h3>
              {lines.map((line, idx) => (
                <div className="r2" style={{ marginBottom: "8px" }} key={idx}>
                  <input
                    disabled={isLocked}
                    value={line.d}
                    placeholder="e.g. Packing and transport"
                    aria-label="Description"
                    onChange={(e) => {
                      setQuoteErr("");
                      updateQuotationLine(
                        selectedEnquiry.id,
                        idx,
                        "d",
                        e.target.value
                      );
                    }}
                  />
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      disabled={isLocked}
                      type="number"
                      min="0"
                      placeholder="Amount (₹)"
                      value={Number.isNaN(line.a) ? "" : line.a}
                      aria-label="Amount"
                      onChange={(e) => {
                        setQuoteErr("");
                        updateQuotationLine(
                          selectedEnquiry.id,
                          idx,
                          "a",
                          e.target.value
                        );
                      }}
                    />
                    <button
                      type="button"
                      disabled={isLocked}
                      className="b l s"
                      aria-label="Remove line"
                      onClick={() => {
                        const err = removeQuotationLine(
                          selectedEnquiry.id,
                          idx
                        );
                        setQuoteErr(err);
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                disabled={isLocked}
                className="b l s"
                onClick={() => {
                  setQuoteErr("");
                  addQuotationLine(selectedEnquiry.id);
                }}
              >
                Add line
              </button>

              <p>
                <b>Total: {formatINR(total)}</b> (before tax) ·{" "}
                <span>{statusText}</span>
              </p>

              {quoteErr && (
                <div className="er icon-label" role="alert">
                  <UiIcon name="alert" size={16} />
                  {quoteErr}
                </div>
              )}

              {!isLocked && !quotationSaved && (
                <button
                  type="button"
                  className="b"
                  onClick={() => {
                    saveQuotation(selectedEnquiry.id).then(setQuoteErr);
                  }}
                >
                  Save quotation
                </button>
              )}
              <button
                type="button"
                className="b l"
                onClick={() => setShowPreview((p) => !p)}
              >
                Preview sample quotation
              </button>
              {!isLocked && quotationSaved && (
                <button
                  type="button"
                  className="b o"
                  onClick={() => {
                    const err = convertToBooking(selectedEnquiry.id, () =>
                      navigate("/admin/bookings")
                    );
                    setQuoteErr(err);
                  }}
                >
                  Approve and convert to booking
                </button>
              )}
            </div>

            {showPreview && (
              <div className="sheet" style={{ marginTop: "14px" }}>
                <h2 style={{ color: "#14284b" }}>{brand} · Quotation</h2>
                <p>
                  For {selectedEnquiry.name} · {selectedEnquiry.route} ·{" "}
                  {selectedEnquiry.type}
                </p>
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((l, i) => (
                        <tr key={i}>
                          <td data-label="Item">{l.d || "—"}</td>
                          <td data-label="Amount">
                            {Number.isNaN(l.a) ? "—" : formatINR(l.a)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  <b>Total {formatINR(total)}</b>
                </p>
                <p style={{ fontSize: "12px" }}>
                  On-screen preview only. No PDF file is created.
                </p>
              </div>
            )}
          </>
        );
      }

      case "bookings":
        return (
          <>
            <h1>Bookings</h1>
            {bookings.length ? (
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Enquiry</th>
                      <th>Customer</th>
                      <th>Route</th>
                      <th>Move date</th>
                      <th>Quote</th>
                      <th>Tracking ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td data-label="Booking">{b.id}</td>
                        <td data-label="Enquiry">{b.enq}</td>
                        <td data-label="Customer">{b.cust}</td>
                        <td data-label="Route">{b.route}</td>
                        <td data-label="Move date">{b.date}</td>
                        <td data-label="Quote">{formatINR(b.amt || 0)}</td>
                        <td data-label="Tracking ID">
                          {b.tid ? (
                            <Link
                              to="/admin/shipments"
                              onClick={() => setAdminShipId(b.tid)}
                            >
                              <b>{b.tid}</b>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="b s"
                              onClick={() => generateTrackingId(b.id)}
                            >
                              Generate tracking ID
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mu">
                No bookings yet. Save a quotation and approve it first.
              </p>
            )}
          </>
        );

      case "shipments": {
        const shipKeys = Object.keys(shipments);
        const sh = activeShipment;

        return (
          <>
            <h1>Shipment tracking</h1>
            {shipKeys.length ? (
              <>
                <label htmlFor="admin-ship-sel">Shipment</label>
                <select
                  id="admin-ship-sel"
                  value={activeShipmentId}
                  onChange={(e) => setAdminShipId(e.target.value)}
                >
                  {shipKeys.map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </select>

                {sh && (
                  <>
                    <div className="c w" style={{ margin: "12px 0" }}>
                      <h3>Shipment details</h3>
                      <div className="bd">
                        <div>
                          <span>Customer</span>
                          <b>
                            {activeShipmentEnquiry?.name || sh.cust || "—"}
                          </b>
                        </div>
                        <div>
                          <span>Mobile</span>
                          <b>{activeShipmentEnquiry?.phone || "—"}</b>
                        </div>
                        <div>
                          <span>Enquiry</span>
                          <b>{activeShipmentBooking?.enq || "—"}</b>
                        </div>
                        <div>
                          <span>Booking</span>
                          <b>{activeShipmentBooking?.id || "—"}</b>
                        </div>
                        <div>
                          <span>Route</span>
                          <b>{sh.route}</b>
                        </div>
                        <div>
                          <span>Move date</span>
                          <b>{activeShipmentBooking?.date || "—"}</b>
                        </div>
                        <div>
                          <span>Tracking ID</span>
                          <b>{activeShipmentId}</b>
                        </div>
                      </div>
                    </div>
                    <ShipmentUpdater
                      key={`${activeShipmentId}-${sh.h.length}`}
                      shipId={activeShipmentId}
                      shipment={sh}
                      onSave={updateShipmentStatus}
                    />
                  </>
                )}
              </>
            ) : (
              <p className="mu">
                Shipment tracking will appear after an enquiry is quoted,
                approved as a booking, and given a tracking ID.
              </p>
            )}
          </>
        );
      }

      case "invoices":
        return (
          <>
            <div className="fl" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                className="b l s"
                onClick={() => setPreviewInvoiceId("sample")}
              >
                View sample invoice
              </button>
            </div>
            <h1>Invoices</h1>
            {bookings.length ? (
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Customer</th>
                      <th>Amount</th>
                      <th>Invoice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td data-label="Booking">{b.id}</td>
                        <td data-label="Customer">{b.cust}</td>
                        <td data-label="Amount">{formatINR(b.amt || 0)}</td>
                        <td data-label="Invoice">
                          {b.inv ? (
                            <>
                              <b>{b.inv}</b>{" "}
                              <span className="tag">Sample</span>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="b s"
                              onClick={() => generateInvoice(b.id)}
                            >
                              Generate invoice
                            </button>
                          )}
                          <button
                            type="button"
                            className="b l s"
                            onClick={() => setPreviewInvoiceId(b.id)}
                          >
                            View sample invoice
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mu">
                No bookings yet. Invoices are created from bookings.
              </p>
            )}
            {previewInvoice && (
              <div
                className="sheet"
                style={{ marginTop: "14px" }}
                aria-live="polite"
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "start",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h2 style={{ color: "#14284b" }}>{brand} · Invoice</h2>
                    <p>
                      {previewInvoice.inv || "SAMPLE"} · Booking{" "}
                      {previewInvoice.id}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="b l s"
                    onClick={() => setPreviewInvoiceId("")}
                  >
                    Close preview
                  </button>
                </div>
                <p>
                  Bill to <b>{previewInvoice.cust}</b>
                  <br />
                  Route: {previewInvoice.route}
                  <br />
                  Move date: {previewInvoice.date}
                </p>
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewInvoiceLines.map((line, index) => (
                        <tr key={`${line.d}-${index}`}>
                          <td data-label="Item">{line.d}</td>
                          <td data-label="Amount">
                            {line.a === null ? "—" : formatINR(line.a)}
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td data-label="Item">
                          <b>Total before tax</b>
                        </td>
                        <td data-label="Amount">
                          <b>
                            {previewInvoice.amt === null
                              ? "—"
                              : formatINR(previewInvoice.amt || 0)}
                          </b>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="mu">
                  Sample invoice preview only. It is not a tax invoice and no
                  downloadable file is generated.
                </p>
              </div>
            )}
            <p className="mu">
              No invoice file is created, emailed or downloadable.
            </p>
          </>
        );

      case "config":
        return (
          <>
            <h1>Admin</h1>
            <h3>Company</h3>
            <div className="r2">
              <div>
                <label htmlFor="cfg-brand">Company name</label>
                <input
                  id="cfg-brand"
                  value={settingsDraft.brand}
                  onChange={(e) => {
                    setSettingsError("");
                    setSettingsDraft((prev) => ({
                      ...prev,
                      brand: e.target.value,
                    }));
                  }}
                />
              </div>
              <div>
                <label htmlFor="cfg-phone">Phone</label>
                <input
                  id="cfg-phone"
                  value={settingsDraft.phone}
                  onChange={(e) => {
                    setSettingsError("");
                    setSettingsDraft((prev) => ({
                      ...prev,
                      phone: e.target.value,
                    }));
                  }}
                />
              </div>
            </div>
            <label htmlFor="cfg-email">Contact email</label>
            <input
              id="cfg-email"
              type="email"
              value={settingsDraft.contactEmail}
              onChange={(e) => {
                setSettingsError("");
                setSettingsDraft((prev) => ({
                  ...prev,
                  contactEmail: e.target.value,
                }));
              }}
            />

            <h3 style={{ marginTop: "16px" }}>
              Staff planning rates by house type (₹)
            </h3>
            <div className="r2">
              {Object.entries(rates).map(([houseType]) => (
                <div key={houseType}>
                  <label htmlFor={`rate-${houseType}`}>{houseType}</label>
                  <input
                    id={`rate-${houseType}`}
                    type="number"
                    min="0"
                    value={settingsDraft.rates[houseType]}
                    onChange={(e) => {
                      setSettingsError("");
                      setSettingsDraft((prev) => ({
                        ...prev,
                        rates: {
                          ...prev.rates,
                          [houseType]: e.target.value,
                        },
                      }));
                    }}
                  />
                </div>
              ))}
            </div>
            <p className="mu">
              These rates are used for internal planning estimates only.
            </p>
            {settingsError && (
              <div className="er" role="alert">
                {settingsError}
              </div>
            )}
            <button
              type="button"
              className="b o"
              onClick={async () =>
                setSettingsError(await saveAdminSettings(settingsDraft))
              }
            >
              Save settings
            </button>
            <h3 style={{ marginTop: "24px" }}>Administrator profile</h3>
            <div className="r2">
              <div>
                <label htmlFor="admin-profile-name">Name</label>
                <input
                  id="admin-profile-name"
                  value={profileDraft.name}
                  onChange={(event) => {
                    setProfileError("");
                    setProfileDraft((previous) => ({
                      ...previous,
                      name: event.target.value,
                    }));
                  }}
                />
              </div>
              <div>
                <label htmlFor="admin-profile-phone">Mobile</label>
                <input
                  id="admin-profile-phone"
                  value={profileDraft.phone}
                  onChange={(event) => {
                    setProfileError("");
                    setProfileDraft((previous) => ({
                      ...previous,
                      phone: event.target.value,
                    }));
                  }}
                />
              </div>
            </div>
            <label htmlFor="admin-profile-email">Email</label>
            <input
              id="admin-profile-email"
              type="email"
              value={profileDraft.email}
              onChange={(event) => {
                setProfileError("");
                setProfileDraft((previous) => ({
                  ...previous,
                  email: event.target.value,
                }));
              }}
            />
            {profileError && (
              <div className="er" role="alert">
                {profileError}
              </div>
            )}
            <button
              type="button"
              className="b o"
              onClick={async () =>
                setProfileError(await saveAdminProfile(profileDraft))
              }
            >
              Save administrator profile
            </button>
            <h3 style={{ marginTop: "24px" }}>Change password</h3>
            <div className="r2">
              <div>
                <label htmlFor="admin-current-password">Current password</label>
                <input
                  id="admin-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={passwordDraft.currentPassword}
                  onChange={(event) => {
                    setPasswordError("");
                    setPasswordDraft((previous) => ({
                      ...previous,
                      currentPassword: event.target.value,
                    }));
                  }}
                />
              </div>
              <div>
                <label htmlFor="admin-new-password">New password</label>
                <input
                  id="admin-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  value={passwordDraft.newPassword}
                  onChange={(event) => {
                    setPasswordError("");
                    setPasswordDraft((previous) => ({
                      ...previous,
                      newPassword: event.target.value,
                    }));
                  }}
                />
              </div>
            </div>
            {passwordError && (
              <div className="er" role="alert">
                {passwordError}
              </div>
            )}
            <button
              type="button"
              className="b o"
              onClick={async () => {
                const error = await changeAdminPassword(passwordDraft);
                setPasswordError(error);
                if (!error) {
                  setPasswordDraft({
                    currentPassword: "",
                    newPassword: "",
                  });
                  navigate("/login");
                }
              }}
            >
              Change password
            </button>
          </>
        );

      default: {
        const statValue = (key) =>
          enquiryLoading
            ? "..."
            : enquiryError
              ? "!"
              : dashboardStats?.[key] ?? "—";

        return (
          <>
            <h1>Admin</h1>

            <div className="admin-welcome">
              <div>
                <span className="admin-eyebrow">OVERVIEW</span>
                <h2>Good day, {adminUser?.name || "Administrator"}</h2>
                <p>Here’s what’s happening across your moving operations.</p>
              </div>
              <Link className="admin-primary-action" to="/admin/enquiries">
                Review enquiries <UiIcon name="arrowRight" size={17} />
              </Link>
            </div>

            <div className="admin-stats">
              {[
                {
                  icon: "inbox",
                  label: "Total enquiries",
                  value: statValue("total"),
                  sub: "All contact enquiries",
                  to: "/admin/enquiries",
                },
                {
                  icon: "inbox",
                  label: "New enquiries",
                  value: statValue("new"),
                  sub: "Not yet reviewed",
                  to: "/admin/enquiries",
                },
                {
                  icon: "clock",
                  label: "Pending enquiries",
                  value: statValue("pending"),
                  sub: "Open customer requests",
                  to: "/admin/enquiries",
                },
                {
                  icon: "message",
                  label: "Contacted enquiries",
                  value: statValue("contacted"),
                  sub: "Reviewed by admin",
                  to: "/admin/enquiries",
                },
                {
                  icon: "check",
                  label: "Completed enquiries",
                  value: statValue("completed"),
                  sub: "Closed customer requests",
                  to: "/admin/enquiries",
                },
                {
                  icon: "file",
                  label: "Total quote requests",
                  value: statValue("quoteRequests"),
                  sub: "MongoDB quote submissions",
                  to: "/admin/enquiries",
                },
              ].map(({ icon, label, value, sub, to }) => (
                <Link className="admin-stat-card" key={label} to={to}>
                  <span className="admin-stat-icon" aria-hidden="true">
                    <UiIcon name={icon} size={20} />
                  </span>
                  <div className="admin-stat-copy">
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <small>{sub}</small>
                  </div>
                  <span className="admin-stat-arrow" aria-hidden="true">
                    <UiIcon name="arrowRight" size={16} />
                  </span>
                </Link>
              ))}
            </div>

            <div className="admin-dashboard-grid">
              <div className="c w admin-dashboard-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Latest enquiries</h3>
                    <p className="mu">Recent customer requests</p>
                  </div>
                  <Link className="admin-text-link" to="/admin/enquiries">
                    View all
                  </Link>
                </div>
                <EnquiriesTable
                  rows={enquiries.slice(0, 4)}
                  onOpen={handleOpenEnquiry}
                  onStatusChange={updateContactStatus}
                  onEnquiryStatusChange={updateEnquiryStatus}
                  onEdit={handleEditEnquiry}
                  onDelete={deleteEnquiry}
                  loading={enquiryLoading}
                  error={enquiryError}
                  onRetry={() => refreshEnquiries()}
                />
              </div>

              <div className="c w admin-dashboard-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Shipments in progress</h3>
                    <p className="mu">Current delivery status</p>
                  </div>
                  <Link className="admin-text-link" to="/admin/shipments">
                    Manage
                  </Link>
                </div>
                {Object.entries(shipments).length ? (
                  Object.entries(shipments).map(([tid, sh]) => {
                    const pct = Math.round((sh.st / 6) * 100);
                    return (
                      <div className="admin-shipment-row" key={tid}>
                        <div className="admin-shipment-info">
                          <b>{tid}</b>
                          <span>{sh.route}</span>
                        </div>
                        <div className="admin-shipment-progress">
                          <div className="pg">
                            <i style={{ width: `${pct}%` }} />
                          </div>
                          <small>
                            {SHIPMENT_STAGES[sh.st]} · {pct}%
                          </small>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="mu">No active shipments to show.</p>
                )}
              </div>

              <div className="c w admin-quick-actions">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Workspace</h3>
                    <p className="mu">Quick access to admin tools</p>
                  </div>
                </div>
                <div className="admin-quick-links">
                  {ADMIN_TABS.filter((tab) => !tab.end).map((tab) => (
                    <Link to={tab.path} key={tab.path}>
                      <span aria-hidden="true">
                        <UiIcon name={tab.icon} size={17} />
                      </span>
                      <span>{tab.label}</span>
                      <span aria-hidden="true">
                        <UiIcon name="arrowRight" size={15} />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="admin-note">
                Enquiries, bookings, and shipments are stored in the application
                database and refreshed automatically.
              </div>
            </div>

          </>
        );
      }
    }
  };

  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin">
          <span className="admin-brand-mark">S</span>
          <span>
            <strong>{brand}</strong>
            <small>ADMIN CONSOLE</small>
          </span>
        </Link>
        <div className="admin-nav-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {ADMIN_TABS.map((tab) => (
            <NavLink
              key={tab.path}
              to={tab.path}
              end={tab.end}
              className={({ isActive }) => (isActive ? "active" : undefined)}
            >
              <span className="admin-nav-icon" aria-hidden="true">
                <UiIcon name={tab.icon} size={18} />
              </span>
              <span>{tab.label}</span>
              {tab.path === "/admin/enquiries" && newEnquiryCount > 0 && (
                <span className="admin-nav-count">{newEnquiryCount}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <span className="admin-avatar">A</span>
          <span className="admin-user-copy">
            <strong>{adminUser?.name || "Administrator"}</strong>
            <small>Administrator</small>
          </span>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <strong>{sectionTitle}</strong>
          </div>
          <div className="admin-topbar-actions">
            <Link className="admin-site-link" to="/">
              View customer site
            </Link>
            <button
              type="button"
              className="admin-logout"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </div>
        </header>
        <section className="admin-content">{renderSection()}</section>
      </div>
    </div>
  );
};

export default Admn;
