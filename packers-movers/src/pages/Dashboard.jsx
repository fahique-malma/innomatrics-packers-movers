import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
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

  useEffect(() => {
    let active = true;
    ensureUserRecords().catch((error) => {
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
    </div>
  );
};

export default Dashboard;
