import React, { useEffect, useState } from "react";
import UiIcon from "@shared/components/UiIcon";
import AnimatedPageBackdrop from "../components/AnimatedPageBackdrop";
import { useUserApp } from "../context/useUserApp";
import { SHIPMENT_STAGES } from "@shared/data/mockData";
import {
  getApiErrorMessage,
  getPublicEnquiry,
  getPublicShipment,
} from "@shared/services/api";

const TrackShipment = () => {
  const {
    activeTrackId,
    setActiveTrackId,
    shipments,
    auth,
    currentCustomerId,
    bookings,
    enquiries,
    recordsLoading,
    ensureUserRecords,
    showToast,
  } = useUserApp();

  useEffect(() => {
    if (!auth) return undefined;
    let active = true;
    ensureUserRecords().catch((error) => {
      if (active) {
        showToast(error.message || "Unable to load your account records.");
      }
    });
    return () => {
      active = false;
    };
  }, [auth, ensureUserRecords, showToast]);

  const customerEnquiries = auth
    ? enquiries.filter((enquiry) => enquiry.cid === currentCustomerId)
    : enquiries;
  const customerBookings = auth
    ? bookings.filter((booking) => booking.cid === currentCustomerId)
    : bookings;
  const activeBooking = customerBookings.find(
    (booking) => booking.tid === activeTrackId
  );
  const activeEnquiry = customerEnquiries.find(
    (enquiry) =>
      enquiry.id === activeTrackId || enquiry.id === activeBooking?.enq
  );
  const [selectedTrackId, setSelectedTrackId] = useState(() => {
    if (auth) {
      return activeEnquiry?.id || customerEnquiries[0]?.id || "";
    }
    return activeTrackId;
  });
  const [inputId, setInputId] = useState(null);
  const [inputError, setInputError] = useState("");
  const [publicShipment, setPublicShipment] = useState(null);
  const [publicEnquiry, setPublicEnquiry] = useState(null);
  const [trackingError, setTrackingError] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);

  const resolvedSelectedTrackId =
    selectedTrackId ||
    (auth
      ? activeEnquiry?.id || customerEnquiries[0]?.id || ""
      : activeTrackId);
  const resolvedInputId = inputId ?? resolvedSelectedTrackId;
  const lookupKey = String(resolvedSelectedTrackId || "")
    .trim()
    .toUpperCase();
  const accountEnquiry =
    customerEnquiries.find((enquiry) => enquiry.id === lookupKey) ||
    customerEnquiries.find((enquiry) =>
      customerBookings.some(
        (booking) => booking.enq === enquiry.id && booking.tid === lookupKey
      )
    );
  const selectedEnquiry =
    accountEnquiry ||
    (publicEnquiry?.reference === lookupKey
      ? {
          id: publicEnquiry.reference,
          status: publicEnquiry.status,
          createdAt: publicEnquiry.createdAt,
          history: publicEnquiry.history || [],
          statusHistory: publicEnquiry.statusHistory || [],
          quote: publicEnquiry.quotation
            ? {
                id: publicEnquiry.quotation.id,
                saved: publicEnquiry.quotation.savedAt,
                accepted: publicEnquiry.quotation.acceptedAt,
                approved: Boolean(publicEnquiry.quotation.approvedAt),
              }
            : null,
        }
      : null);
  const selectedBooking = customerBookings.find(
    (booking) =>
      booking.enq === selectedEnquiry?.id || booking.tid === lookupKey
  );
  const hasBooking =
    Boolean(selectedBooking) ||
    Boolean(publicEnquiry?.reference === lookupKey && publicEnquiry.booked);
  const enquiryStatus = selectedEnquiry
    ? hasBooking
      ? "Booked"
      : selectedEnquiry.quote?.accepted
      ? "Quotation accepted"
      : selectedEnquiry.status
    : "";
  const shipmentId =
    selectedBooking?.tid ||
    lookupKey;
  const sh =
    (shipmentId && shipments[shipmentId]) ||
    (publicShipment?.trackingId === lookupKey ? publicShipment : null);
  const shipmentHistory = sh && Array.isArray(sh.h) ? sh.h : [];
  const lastHistory = shipmentHistory[shipmentHistory.length - 1] || null;
  const progressPct = sh
    ? Math.round(((sh.st + 1) / SHIPMENT_STAGES.length) * 100)
    : 0;
  const enquiryMilestones = selectedEnquiry
    ? [
        {
          title: "Enquiry received",
          timestamp: selectedEnquiry.createdAt,
          description: "Your moving request was submitted.",
          completed: true,
        },
        {
          title: "Quotation prepared",
          timestamp: selectedEnquiry.quote?.saved,
          description: selectedEnquiry.quote
            ? `Quotation ${selectedEnquiry.quote.id} saved.`
            : "Pending",
          completed: !!selectedEnquiry.quote,
        },
        {
          title: "Booking confirmed",
          timestamp:
            selectedBooking?.createdAt ||
            (publicEnquiry?.reference === lookupKey
              ? publicEnquiry.history?.find((event) => event.stage === 2)
                  ?.timestamp
              : ""),
          description: hasBooking
            ? selectedBooking
              ? `Booking ${selectedBooking.id} is confirmed.`
              : "Booking confirmed."
            : "Pending",
          completed: hasBooking,
        },
      ]
    : [];
  const enquiryStage = hasBooking
    ? 2
    : selectedEnquiry?.quote
    ? 1
    : 0;
  const lifecycleHistory = enquiryMilestones
    .map((milestone, stage) =>
      milestone.completed
        ? {
            stage,
            title: milestone.title,
            timestamp: milestone.timestamp,
            description: milestone.description,
          }
        : null
    )
    .filter(Boolean);
  const shipmentUpdateHistory = shipmentHistory
    .filter((entry) => !selectedBooking || entry[0] !== 0)
    .map((entry) => ({
      stage: 2 + entry[0],
      title: SHIPMENT_STAGES[entry[0]],
      timestamp: entry[2],
      description: [entry[1], entry[3]]
        .filter((value) => value && value !== "—")
        .join(" · "),
    }));
  const enquiryStatusHistory = (selectedEnquiry?.statusHistory || []).map(
    (event, index) => ({
      stage: 3 + index,
      title: `Status: ${event.status}`,
      timestamp: event.timestamp,
      description: event.description || "",
    })
  );
  const historyByEvent = new Map();
  [
    ...lifecycleHistory,
    ...enquiryStatusHistory,
    ...shipmentUpdateHistory,
    ...(selectedEnquiry?.history || []),
  ].forEach((event) => {
    const key = `${event.stage}-${event.title}-${event.timestamp || ""}-${
      event.description || ""
    }`;
    historyByEvent.set(key, event);
  });
  const updateHistory = [...historyByEvent.values()].sort((first, second) =>
    String(first.timestamp || "").localeCompare(
      String(second.timestamp || "")
    )
  );

  const handleTrack = () => {
    const trimmed = (resolvedInputId || "").trim();
    if (!trimmed) {
      setInputError("Enter your enquiry or tracking ID.");
      return;
    }
    const trackingId = trimmed.toUpperCase();
    setSelectedTrackId(trackingId);
    setActiveTrackId(trackingId);
    setInputError("");
    setTrackingError("");
    setPublicShipment(null);
    setPublicEnquiry(null);
  };

  useEffect(() => {
    let active = true;
    const isTrackingId = /^SM-[A-Z0-9]{6}$/.test(lookupKey);
    const isEnquiryReference = /^ENQ-[A-Za-z0-9_-]{16,80}$/.test(lookupKey);
    if ((!isTrackingId && !isEnquiryReference) || shipments[lookupKey]) {
      Promise.resolve().then(() => {
        if (active) setTrackingLoading(false);
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setTrackingLoading(true);
        setTrackingError("");
        return isTrackingId
          ? getPublicShipment(lookupKey)
          : getPublicEnquiry(lookupKey);
      })
      .then((payload) => {
        if (!active || !payload) return;
        const shipment = payload?.data;
        if (isTrackingId) {
          setPublicShipment({
            trackingId: shipment.trackingId,
            route: shipment.route,
            st: shipment.stage,
            loc: shipment.location,
            eta: shipment.eta || "",
            rem: shipment.remark || "",
            h: (shipment.history || []).map((entry) => [
              entry.stage,
              entry.location,
              entry.timestamp,
              entry.remark || "",
            ]),
          });
        } else {
          setPublicEnquiry(shipment);
        }
      })
      .catch((error) => {
        if (active) {
          setPublicShipment(null);
          setPublicEnquiry(null);
          setTrackingError(getApiErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setTrackingLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lookupKey, shipments]);

  return (
    <div className="track-shipment-page">
      <AnimatedPageBackdrop variant="track" />
      <h1>Track shipment</h1>

      <div className="c w">
        {auth && recordsLoading && (
          <p className="mu" role="status">
            Loading your account records...
          </p>
        )}
        {trackingLoading && (
          <p className="mu" role="status">
            Looking up shipment...
          </p>
        )}
        {auth && customerEnquiries.length > 0 && (
          <>
            <label htmlFor="customer-enquiry">Track one of your enquiries</label>
            <select
              id="customer-enquiry"
              value={selectedEnquiry?.id || ""}
              onChange={(e) => {
                const enquiryId = e.target.value;
                setInputId(enquiryId);
                setSelectedTrackId(enquiryId);
                setActiveTrackId(enquiryId);
                setInputError("");
                setTrackingError("");
                setPublicShipment(null);
                setPublicEnquiry(null);
              }}
            >
              <option value="">Select an enquiry</option>
              {customerEnquiries.map((enquiry) => {
                const booking = customerBookings.find(
                  (item) => item.enq === enquiry.id
                );
                return (
                  <option key={enquiry.id} value={enquiry.id}>
                    {enquiry.id} · {enquiry.route} · {enquiry.status}
                    {booking?.tid ? ` · ${booking.tid}` : ""}
                  </option>
                );
              })}
            </select>
          </>
        )}
        <label htmlFor="ti">Enquiry or tracking ID</label>
        <div style={{ display: "flex", gap: "8px" }}>
          <input
            id="ti"
            value={resolvedInputId}
            placeholder="Enter your enquiry or tracking ID"
            onChange={(e) => setInputId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleTrack();
            }}
          />
          <button type="button" className="b o" onClick={handleTrack}>
            Track
          </button>
        </div>
        {inputError && <div className="er">{inputError}</div>}
        {trackingError && <div className="er">{trackingError}</div>}
        <p className="mu">
          Enter an enquiry reference or shipment tracking ID.
        </p>
      </div>

      {sh ? (
        <>
          <div className="c w" style={{ marginTop: "14px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "8px",
              }}
            >
              <div>
                <h2 style={{ margin: 0 }}>{SHIPMENT_STAGES[sh.st]}</h2>
                <span className="mu">
                  {selectedBooking && `${selectedBooking.enq} · `}
                  {sh.route}
                </span>
              </div>
              <span
                className="tag"
                style={{
                  alignSelf: "start",
                  ...(sh.st === 6
                    ? { background: "#cdf0d8", color: "#0f3d22" }
                    : {}),
                }}
              >
                {sh.st === 6 ? "Delivered" : "In progress"}
              </span>
            </div>

            <div className="pg" style={{ marginTop: "14px" }}>
              <i style={{ width: `${progressPct}%` }} />
            </div>

            <div className="dots">
              {SHIPMENT_STAGES.map((stage, idx) => (
                <span key={stage} className={idx === sh.st ? "on" : undefined}>
                  {stage}
                </span>
              ))}
            </div>
            <p className="mu">Stage {sh.st + 1} of 7</p>
          </div>

          {selectedEnquiry && (
            <div className="c w" style={{ marginTop: "14px" }}>
              <h3>Enquiry progress · {selectedEnquiry.id}</h3>
              <ul className="tl">
                {enquiryMilestones.map((milestone) => (
                  <li className="d" key={milestone.title}>
                    <em>✓</em>
                    <div>
                      <b>{milestone.title}</b>
                      <div className="mu">
                        {milestone.timestamp || "Date not recorded"}
                        <br />
                        {milestone.description}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rt">
            {selectedEnquiry && (
              <div className="c">
                <span className="mu icon-label">
                  <UiIcon name="inbox" size={15} />
                  Enquiry status
                </span>
                <br />
                <b>{enquiryStatus}</b>
                <br />
                <span className="mu">{selectedEnquiry.id}</span>
              </div>
            )}
            <div className="c">
              <span className="mu icon-label">
                <UiIcon name="mapPin" size={15} />
                Last location
              </span>
              <br />
              <b>{sh.loc}</b>
            </div>
            <div className="c">
              <span className="mu icon-label">
                <UiIcon name="clock" size={15} />
                Last updated
              </span>
              <br />
              <b>{lastHistory ? lastHistory[2] : "No updates yet"}</b>
            </div>
            <div className="c">
              <span className="mu icon-label">
                <UiIcon name="calendar" size={15} />
                Expected delivery
              </span>
              <br />
              <b>{sh.eta || "Not set"}</b>
            </div>
            <div className="c">
              <span className="mu icon-label">
                <UiIcon name="checklist" size={15} />
                Remarks
              </span>
              <br />
              <b>{sh.rem || "None"}</b>
            </div>
          </div>

          <div
            className="g"
            style={{
              gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))",
            }}
          >
            <div className="c w">
              <h3>Progress timeline</h3>
              <ul className="tl">
                {SHIPMENT_STAGES.map((stage, idx) => {
                  const entry =
                    idx <= sh.st
                      ? shipmentHistory.filter((x) => x[0] === idx).pop()
                      : null;
                  const isCurrent = idx === sh.st;
                  const liClass =
                    idx < sh.st ? "d" : isCurrent ? "n" : undefined;

                  return (
                    <li key={stage} className={liClass}>
                      <em>{idx <= sh.st ? "✓" : idx + 1}</em>
                      <div>
                        <b>{stage}</b>
                        {isCurrent && (
                          <>
                            {" "}
                            <span className="tag">Current</span>
                          </>
                        )}
                        {idx > sh.st ? (
                          <div className="mu">Upcoming</div>
                        ) : entry ? (
                          <div className="mu">
                            {entry[2]} · {entry[1]}
                            {entry[3] && entry[3] !== "—" && (
                              <>
                                <br />
                                {entry[3]}
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="mu">Completed</div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <div className="c w">
                <h3>Update history</h3>
                {updateHistory.length ? (
                  [...updateHistory].reverse().map((event, idx) => (
                    <div
                      className="mu"
                      style={{ padding: "5px 0" }}
                      key={`${event.stage}-${event.timestamp}-${idx}`}
                    >
                      {event.timestamp || "Date not recorded"} ·{" "}
                      <b>{event.title}</b>
                      {event.description && ` · ${event.description}`}
                    </div>
                  ))
                ) : (
                  <p className="mu">No tracking updates recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </>
      ) : selectedEnquiry ? (
        <>
          <div className="c w" style={{ marginTop: "14px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "8px",
              }}
            >
              <div>
                <h2 style={{ margin: 0 }}>Enquiry status</h2>
                <span className="mu">
                  {selectedEnquiry.id} · {selectedEnquiry.route}
                </span>
              </div>
              <span className={`tag st-${selectedEnquiry.status}`}>
                {enquiryStatus}
              </span>
            </div>
            <div className="pg" style={{ marginTop: "14px" }}>
              <i
                style={{
                  width: `${
                    ((enquiryStage + 1) / enquiryMilestones.length) * 100
                  }%`,
                }}
              />
            </div>
            <p className="mu">
              Shipment tracking becomes available after your booking is
              confirmed and a tracking ID is created.
            </p>
          </div>

          <div
            className="g"
            style={{
              gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))",
            }}
          >
            <div className="c w">
              <h3>Enquiry progress</h3>
              <ul className="tl">
                {enquiryMilestones.map((milestone, idx) => {
                  const isComplete = milestone.completed;
                  const isCurrent = idx === enquiryStage;
                  return (
                    <li
                      key={milestone.title}
                      className={
                        idx < enquiryStage ? "d" : isCurrent ? "n" : undefined
                      }
                    >
                      <em>{isComplete ? "✓" : idx + 1}</em>
                      <div>
                        <b>{milestone.title}</b>
                        {isCurrent && (
                          <>
                            {" "}
                            <span className="tag">Current</span>
                          </>
                        )}
                        <div className="mu">
                          {isComplete &&
                            (milestone.timestamp || "Date not recorded")}
                          {isComplete && <br />}
                          {milestone.description}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="c w">
              <h3>Update history</h3>
              {[...updateHistory].reverse().map((event, idx) => (
                <div
                  className="mu"
                  style={{ padding: "5px 0" }}
                  key={`${event.stage}-${event.timestamp}-${idx}`}
                >
                  {event.timestamp || "Date not recorded"} ·{" "}
                  <b>{event.title}</b>
                  {event.description && ` · ${event.description}`}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        lookupKey && (
          <p className="er">
            No enquiry or shipment found for “{lookupKey}”. Check the ID and try
            again.
          </p>
        )
      )}
    </div>
  );
};

export default TrackShipment;
