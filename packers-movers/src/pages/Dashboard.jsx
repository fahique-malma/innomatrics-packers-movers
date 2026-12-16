import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
import { printBusinessDocument } from "@shared/services/printDocument";
import { useUserApp } from "../context/useUserApp";
import { SHIPMENT_STAGES } from "@shared/data/mockData";

const SAMPLE_DOC_MSG = "No downloadable file is attached to this record.";

const Dashboard = () => {
  const navigate = useNavigate();
  const {
    user,
    enquiries,
    bookings,
    shipments,
    recordsLoading,
    ensureUserRecords,
    setActiveTrackId,
    logoutCustomer,
    showToast,
  } = useUserApp();
  const [previewInvoice, setPreviewInvoice] = React.useState(null);

  useEffect(() => {
    let active = true;
    ensureUserRecords(true).catch((error) => {
      if (active) {
        showToast(error.message || "Unable to load your account records.");
      }
    });
    return () => {
      active = false;
    };
  }, [ensureUserRecords, showToast]);

  const handleLogout = async () => {
    try {
      await logoutCustomer();
      navigate("/login");
    } catch (error) {
      showToast(error.message || "Unable to log out. Please try again.");
    }
  };

  const customer = user;
  const customerEnquiries = enquiries.filter((e) => e.cid === customer.id);
  const customerBookings = bookings.filter((b) => b.cid === customer.id);
  const trackedBookings = customerBookings.filter(
    (booking) => booking.tid && shipments[booking.tid]
  );
  const customerQuotes = customerEnquiries.filter((e) => e.quote);

  return (
    <div>
      <div className="hx" style={{ padding: "22px" }}>
        <h2 style={{ color: "#fff", margin: 0 }}>
          Welcome back, {customer.name.split(" ")[0]}
        </h2>
        <p style={{ margin: "4px 0 0", color: "#cdd8ee" }}>
          Welcome to your account.
        </p>
      </div>

      <div
        className="c w"
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "10px",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <span>
          Logged in as <b>{customer.name}</b>
        </span>
        <button type="button" className="b l s" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <div className="g k">
        {[
          ["inbox", "Enquiries", customerEnquiries.length],
          ["file", "Quotations", customerQuotes.length],
          ["package", "Bookings", customerBookings.length],
          ["truck", "Shipments", trackedBookings.length],
        ].map(([icon, label, val]) =>
          label === "Enquiries" ? (
            <a
              className="c kp"
              key={label}
              href="#my-enquiries"
              aria-label={`View all ${customerEnquiries.length} enquiries`}
            >
              <span className="ic">
                <UiIcon name={icon} />
              </span>
              <div>
                <div className="est" style={{ fontSize: "22px" }}>
                  {val}
                </div>
                <span className="mu">{label}</span>
              </div>
            </a>
          ) : (
            <div className="c kp" key={label}>
              <span className="ic">
                <UiIcon name={icon} />
              </span>
              <div>
                <div className="est" style={{ fontSize: "22px" }}>
                  {val}
                </div>
                <span className="mu">{label}</span>
              </div>
            </div>
          )
        )}
      </div>
      {recordsLoading && (
        <p className="mu" role="status">
          Loading your account records...
        </p>
      )}

      <div
        className="g"
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}
      >
        <div className="c w">
          <h3>Active shipment</h3>
          {trackedBookings.length ? (
            trackedBookings.map((booking) => {
              const shipment = shipments[booking.tid];
              const progressPct = Math.round(
                ((shipment.st + 1) / SHIPMENT_STAGES.length) * 100
              );

              return (
                <div className="it" key={booking.id}>
                  <div>
                    <b>{booking.enq} · {booking.tid}</b>
                    <div className="mu">{booking.route}</div>
                    <div className="pg" style={{ margin: "8px 0" }}>
                      <i style={{ width: `${progressPct}%` }} />
                    </div>
                    <div>
                      {SHIPMENT_STAGES[shipment.st]} · {shipment.loc}
                    </div>
                    <div className="mu">
                      Expected delivery {shipment.eta || "not set"}
                    </div>
                  </div>
                  <Link
                    className="b o s"
                    to="/track"
                    onClick={() => setActiveTrackId(booking.tid)}
                  >
                    Track
                  </Link>
                </div>
              );
            })
          ) : (
            <p className="mu">
              No tracked shipments yet. A tracking ID appears after your
              booking is confirmed.
            </p>
          )}
        </div>

        <div className="c w" id="my-enquiries" tabIndex="-1">
          <div className="fl" style={{ justifyContent: "space-between" }}>
            <h3>My enquiries</h3>
            <button
              type="button"
              className="b l s"
              onClick={() =>
                ensureUserRecords(true).catch((error) =>
                  showToast(error.message || "Unable to refresh your records.")
                )
              }
            >
              Refresh records
            </button>
          </div>
          {customerEnquiries.length ? (
            customerEnquiries.map((e) => (
              <div className="it" key={e.id}>
                <span>
                  {e.id}
                  <br />
                  <span className="mu">
                    {e.route} · {e.date}
                  </span>
                </span>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <span className={`tag st-${e.status}`}>{e.status}</span>
                  <Link
                    className="b l s"
                    to="/track"
                    onClick={() => setActiveTrackId(e.id)}
                  >
                    Track
                  </Link>
                  {e.invoice && (
                    <button
                      type="button"
                      className="b o s"
                      onClick={() => setPreviewInvoice(e.invoice)}
                    >
                      View Invoice
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="mu">No enquiries yet.</p>
          )}
          <Link className="b l s" to="/quote" style={{ marginTop: "10px" }}>
            New enquiry
          </Link>
        </div>

        <div className="c w">
          <h3>My quotations</h3>
          {customerQuotes.length ? (
            customerQuotes.map((e) => (
              <div className="it" key={e.quote.id}>
                <span>
                  {e.quote.id} · {e.route}
                  <br />
                  <span className="mu">
                    {e.quote.approved
                      ? "Booking approved"
                      : e.quote.accepted
                      ? "Awaiting booking confirmation"
                      : "Quotation ready"}
                  </span>
                </span>
                <button
                  type="button"
                  className="b l s"
                  onClick={() => showToast(SAMPLE_DOC_MSG)}
                >
                  View
                </button>
              </div>
            ))
          ) : (
            <p className="mu">
              No quotations yet. We send one after checking your enquiry.
            </p>
          )}
        </div>

        <div className="c w">
          <h3>My bookings</h3>
          {customerBookings.length ? (
            customerBookings.map((b) => (
              <div className="it" key={b.id}>
                <span>
                  {b.id} · {b.route}
                  <br />
                  <span className="mu">
                    Move date {b.date} ·{" "}
                    {b.tid ? `Tracking ${b.tid}` : "Tracking ID pending"}
                  </span>
                </span>
                <span className="tag st-Booked">Booked</span>
              </div>
            ))
          ) : (
            <p className="mu">No bookings yet.</p>
          )}
        </div>

        <div className="c w" style={{ gridColumn: "1/-1" }}>
          <h3>Quotation progress</h3>
          {customerEnquiries.length ? (
            customerEnquiries.map((e) => {
              const status = !e.quote
                ? "Under review"
                : e.quote.approved
                ? "Booking approved"
                : e.quote.accepted
                ? "Awaiting booking confirmation"
                : "Quotation ready";

              return (
                <div className="it" key={e.id}>
                  <span>
                    <b>{e.id}</b> · {e.route}
                    <br />
                    <span className="mu">{status}</span>
                  </span>
                  <Link className="b l s" to="/contact">
                    Contact team
                  </Link>
                </div>
              );
            })
          ) : (
            <p className="mu">
              No quotation updates yet. Submit a move request and our team will
              follow up about the next steps.
            </p>
          )}
          <div className="note">
            Your team will share quotation details with you directly.
          </div>
        </div>

        <div className="c w">
          <h3>Documents</h3>
          {customerQuotes.length ? (
            customerQuotes.map((e) => (
              <div className="it" key={e.quote.id}>
                <span>
                  Quotation {e.quote.id}
                  <br />
                  <span className="mu">Sample, not downloadable</span>
                </span>
                <button
                  type="button"
                  className="b l s"
                  onClick={() => showToast(SAMPLE_DOC_MSG)}
                >
                  Download
                </button>
              </div>
            ))
          ) : (
            <p className="mu">No documents yet.</p>
          )}
        </div>

        <div className="c w">
          <h3>My profile</h3>
          <div className="bd">
            <div>
              <span>Name</span>
              <b>{customer.name}</b>
            </div>
            <div>
              <span>Mobile</span>
              <b>{customer.phone}</b>
            </div>
            <div>
              <span>Email</span>
              <b>{customer.email || "—"}</b>
            </div>
            <div>
              <span>Customer ID</span>
              <b>{customer.id}</b>
            </div>
          </div>
          <p className="mu">
            Demo profile. Customer details are stored locally in this browser
            and are not securely protected.
          </p>
        </div>

        <div className="c w">
          <h3>Need help?</h3>
          <p className="mu">
            Support is not connected yet.
          </p>
          <Link className="b s" to="/contact">
            Contact support
          </Link>
        </div>
      </div>
      {previewInvoice && (
        <div
          className="invoice-modal-backdrop"
          role="presentation"
          onClick={() => setPreviewInvoice(null)}
        >
          <section
            className="invoice-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-invoice-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="invoice-dialog-header">
              <div>
                {previewInvoice.company?.logoUrl && (
                  <img
                    className="invoice-company-logo"
                    src={previewInvoice.company.logoUrl}
                    alt={`${previewInvoice.company.brand || "Company"} logo`}
                  />
                )}
                <h2 id="customer-invoice-title">
                  {previewInvoice.company?.brand || "Invoice"}
                </h2>
                <p>
                  {previewInvoice.company?.phone || ""}
                  {previewInvoice.company?.contactEmail
                    ? ` · ${previewInvoice.company.contactEmail}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="b l s"
                onClick={() => setPreviewInvoice(null)}
              >
                Close
              </button>
            </div>
            <h3>Invoice {previewInvoice.invoiceId}</h3>
            <div className="bd">
              <div><span>Enquiry</span><b>{previewInvoice.enquiryId}</b></div>
              <div><span>Booking</span><b>{previewInvoice.bookingReference}</b></div>
              <div><span>Customer</span><b>{previewInvoice.customerName}</b></div>
              <div><span>Route</span><b>{previewInvoice.route}</b></div>
              <div><span>Moving date</span><b>{previewInvoice.movingDate}</b></div>
              <div><span>Invoice date</span><b>{previewInvoice.generatedAt}</b></div>
            </div>
            <div className="tw">
              <table>
                <thead><tr><th>Description</th><th>Amount</th></tr></thead>
                <tbody>
                  {previewInvoice.lines.map((line, index) => (
                    <tr key={`${line.description}-${index}`}>
                      <td data-label="Description">{line.description}</td>
                      <td data-label="Amount">{new Intl.NumberFormat("en-IN", {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 2,
                      }).format(Number(line.amount) || 0)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td data-label="Subtotal">Subtotal</td>
                    <td data-label="Amount">{new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 2,
                    }).format((Number(previewInvoice.total) || 0) - previewInvoice.taxAmount)}</td>
                  </tr>
                  <tr>
                    <td data-label="Tax">Tax ({previewInvoice.taxRate}%)</td>
                    <td data-label="Amount">{new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 2,
                    }).format(previewInvoice.taxAmount)}</td>
                  </tr>
                  <tr>
                    <td data-label="Grand total"><b>Grand total</b></td>
                    <td data-label="Amount"><b>{new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 2,
                    }).format(Number(previewInvoice.total) || 0)}</b></td>
                  </tr>
                </tbody>
              </table>
            </div>
            {previewInvoice.terms && (
              <p className="admin-document-terms">
                <b>Terms and conditions</b><br />{previewInvoice.terms}
              </p>
            )}
            {previewInvoice.paymentInformation && (
              <p className="admin-document-terms">
                <b>Payment information</b><br />{previewInvoice.paymentInformation}
              </p>
            )}
            <button
              type="button"
              className="b o"
              onClick={() => {
                const opened = printBusinessDocument({
                  title: "Invoice",
                  brand: previewInvoice.company?.brand,
                  phone: previewInvoice.company?.phone,
                  contactEmail: previewInvoice.company?.contactEmail,
                  logoUrl: previewInvoice.company?.logoUrl,
                  documentId: previewInvoice.invoiceId,
                  date: previewInvoice.generatedAt,
                  customerName: previewInvoice.customerName,
                  customerEmail: previewInvoice.customerEmail,
                  customerPhone: previewInvoice.customerPhone,
                  route: previewInvoice.route,
                  movingDate: previewInvoice.movingDate,
                  bookingReference: previewInvoice.bookingReference,
                  lines: previewInvoice.lines,
                  subtotal:
                    (Number(previewInvoice.total) || 0) -
                    previewInvoice.taxAmount,
                  taxRate: previewInvoice.taxRate,
                  taxAmount: previewInvoice.taxAmount,
                  total: previewInvoice.total,
                  terms: previewInvoice.terms,
                  paymentInformation: previewInvoice.paymentInformation,
                });
                if (!opened) {
                  showToast("Allow pop-ups to print or save this invoice as a PDF.");
                }
              }}
            >
              Download / Print PDF
            </button>
          </section>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
