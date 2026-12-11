import React from "react";
import { Link, useNavigate } from "react-router-dom";
import UiIcon from "../components/UiIcon";
import { useApp } from "../context/useApp";
import { ADMIN_ACCOUNT, SHIPMENT_STAGES, formatINR } from "../data/mockData";

const SAMPLE_DOC_MSG = "No downloadable file is attached to this record.";

const Dashboard = () => {
  const navigate = useNavigate();
  const {
    role,
    customers,
    currentCustomerId,
    enquiries,
    bookings,
    shipments,
    setActiveTrackId,
    logoutCustomer,
    acceptQuotation,
    showToast,
  } = useApp();

  const handleLogout = () => {
    logoutCustomer();
    navigate("/login");
  };

  if (role === "admin") {
    return (
      <div>
        <div className="hx" style={{ padding: "22px" }}>
          <h2 style={{ color: "#fff", margin: 0 }}>
            Welcome back, {ADMIN_ACCOUNT.name}
          </h2>
          <p style={{ margin: "4px 0 0", color: "#cdd8ee" }}>
            Signed in as Administrator.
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
            Logged in as <b>{ADMIN_ACCOUNT.name}</b>{" "}
            <span className="tag">Admin</span>
          </span>
          <div style={{ display: "flex", gap: "8px" }}>
            <Link className="b o s" to="/admin">
              Open Admin panel
            </Link>
            <button type="button" className="b l s" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>

        <div className="g k">
          {[
            ["inbox", "All enquiries", enquiries.length],
            ["users", "Customers", customers.length],
            ["package", "Bookings", bookings.length],
            ["truck", "Shipments", Object.keys(shipments).length],
          ].map(([icon, label, val]) => (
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
          ))}
        </div>

        <div className="c w">
          <h3>My profile</h3>
          <div className="bd">
            <div>
              <span>Name</span>
              <b>{ADMIN_ACCOUNT.name}</b>
            </div>
            <div>
              <span>Role</span>
              <b>Administrator</b>
            </div>
            <div>
              <span>Mobile</span>
              <b>{ADMIN_ACCOUNT.phone}</b>
            </div>
            <div>
              <span>Email</span>
              <b>{ADMIN_ACCOUNT.email}</b>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const customer =
    customers.find((c) => c.id === currentCustomerId) || customers[0];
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
          <h3>My enquiries</h3>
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
                  {e.quote.id} · {formatINR(e.quote.total)}
                  <br />
                  <span className="mu">
                    {e.quote.approved ? "Approved" : "Awaiting approval"} ·{" "}
                    {e.quote.saved}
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
          <h3>My charges</h3>
          {customerEnquiries.length ? (
            customerEnquiries.map((e) => {
              if (!e.quote) {
                return (
                  <p className="mu" key={e.id}>
                    {e.id} · {e.route}: quotation pending. Our team sets the
                    final charges after checking your details.
                  </p>
                );
              }
              const q = e.quote;
              return (
                <div key={e.id}>
                  <h3 style={{ fontSize: "16px", marginTop: "14px" }}>
                    {q.id} · {e.route}{" "}
                    <span
                      className={`tag st-${q.approved ? "Booked" : "Quoted"}`}
                    >
                      {q.approved
                        ? "Approved"
                        : q.accepted
                        ? "Accepted by you"
                        : "Awaiting your acceptance"}
                    </span>
                  </h3>
                  <div className="tw">
                    <table>
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {q.lines.map((line) => (
                          <tr key={line.d}>
                            <td data-label="Item">{line.d}</td>
                            <td data-label="Amount">{formatINR(line.a)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td data-label="Item">
                            <b>Total (before tax)</b>
                          </td>
                          <td data-label="Amount">
                            <b>{formatINR(q.total)}</b>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {q.approved ? (
                    <p>
                      <b>Booking {e.bookingId || ""} confirmed.</b>
                    </p>
                  ) : q.accepted ? (
                    <p className="mu">
                      You accepted this quotation on {q.accepted}. Waiting for
                      our team to confirm your booking.
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="b o"
                      onClick={() => acceptQuotation(e.id)}
                    >
                      Accept quotation and request booking
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <p className="mu">
              No charges yet. Charges appear after you send an enquiry and we
              prepare a quotation.
            </p>
          )}
          <div className="note">
            Sample amounts, before tax, subject to admin verification. Online
            payments are not available.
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
    </div>
  );
};

export default Dashboard;
