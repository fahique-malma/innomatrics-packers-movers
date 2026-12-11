import React from "react";
import { Link } from "react-router-dom";
import UiIcon from "../../components/UiIcon";
import { useApp } from "../../context/useApp";
import { STEP_NAMES, calculateEstimate, formatINR } from "../../data/mockData";
import MovingDetails from "./MovingDetails";
import Inventory from "./Inventory";
import PackingOptions from "./PackingOptions";
import QuoteSummary from "./QuoteSummary";

const QuoteForm = () => {
  const {
    auth,
    role,
    openAuthModal,
    quote,
    setActiveTrackId,
    rates,
    setQuoteField,
    handleQuoteFiles,
    nextQuoteStep,
    prevQuoteStep,
    jumpQuoteStep,
    submitEnquiry,
    resetQuote,
  } = useApp();

  const estimate = calculateEstimate({
    houseType: quote.type,
    fromCity: quote.from,
    toCity: quote.to,
    packing: quote.pack,
    inv: quote.inv,
    ex: quote.ex,
    lift: quote.lift,
    floor: quote.floor,
    rates,
  });

  if (quote.sent) {
    return (
      <div className="c w">
        <span className="tag">Demo reference</span>
        <h2 style={{ marginTop: "8px" }}>{quote.sent}</h2>
        <p>
          Thanks, {quote.name}. In a live system our team would now check your
          inventory and photos, then send a final quotation.
        </p>
        <div className="bd">
          <div>
            <span>Approximate estimate</span>
            <b>
              {formatINR(estimate.lo)} – {formatINR(estimate.hi)}
            </b>
          </div>
        </div>
        <p className="mu">
          Prototype: this enquiry is saved locally and appears in the admin
          enquiries list. It syncs across tabs on this site, but is not sent to
          a server.
        </p>
        {auth ? (
          <Link className="b o" to="/dashboard">
            View in my account
          </Link>
        ) : (
          <button
            type="button"
            className="b o"
            onClick={() => openAuthModal("in")}
          >
            Log in to view in my account
          </button>
        )}
        <Link
          className="b l"
          to="/track"
          onClick={() => setActiveTrackId(quote.sent)}
        >
          Track this enquiry
        </Link>
        {role === "admin" && (
          <Link className="b l" to="/admin/enquiries">
            See it in admin
          </Link>
        )}
        <button type="button" className="b l" onClick={resetQuote}>
          Start another
        </button>
      </div>
    );
  }

  const fe = quote.fe || {};
  const step = quote.step;
  const selectedItemsSummary = Object.entries(quote.inv || {})
    .filter(([, qty]) => qty > 0)
    .map(([name, qty]) => `${name} ×${qty}`)
    .join(", ");
  const addonsSummary =
    [
      quote.ex?.ins ? "Transit insurance" : "",
      quote.ex?.unp ? "Unpacking" : "",
    ]
      .filter(Boolean)
      .join(", ") || "None";

  return (
    <>
      <div className="steps">
        {[1, 2, 3, 4, 5].map((i) => (
          <i
            key={i}
            className={i <= step ? "d" : undefined}
            style={{ cursor: "pointer" }}
            onClick={() => jumpQuoteStep(i)}
            title={`Step ${i}: ${STEP_NAMES[i - 1]}`}
          />
        ))}
      </div>

      <p>
        <b>Step {step} of 5:</b> {STEP_NAMES[step - 1]}
      </p>

      <div
        className="g"
        style={{
          gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))",
          alignItems: "start",
        }}
      >
        <div className="c w">
          {step === 1 && (
            <div>
              <label htmlFor="f-name">Full name</label>
              <input
                id="f-name"
                type="text"
                className={fe.name ? "bad" : undefined}
                aria-invalid={!!fe.name}
                placeholder="e.g. Ravi Kumar"
                value={quote.name}
                onChange={(e) => setQuoteField("name", e.target.value)}
              />
              {fe.name && <div className="er">{fe.name}</div>}

              <div className="r2">
                <div>
                  <label htmlFor="f-phone">Mobile number</label>
                  <input
                    id="f-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    className={fe.phone ? "bad" : undefined}
                    aria-invalid={!!fe.phone}
                    placeholder="10-digit number"
                    value={quote.phone}
                    onChange={(e) => setQuoteField("phone", e.target.value)}
                  />
                  {fe.phone && <div className="er">{fe.phone}</div>}
                </div>
                <div>
                  <label htmlFor="f-email">Email (optional)</label>
                  <input
                    id="f-email"
                    type="email"
                    className={fe.email ? "bad" : undefined}
                    aria-invalid={!!fe.email}
                    placeholder="you@example.com"
                    value={quote.email}
                    onChange={(e) => setQuoteField("email", e.target.value)}
                  />
                  {fe.email && <div className="er">{fe.email}</div>}
                </div>
              </div>

              <p className="mu">
                Used only to send your quotation. (Prototype: nothing is sent.)
              </p>
            </div>
          )}

          {step === 2 && <MovingDetails />}

          {step === 3 && <Inventory />}

          {step === 4 && <PackingOptions />}

          {step === 5 && (
            <div>
              <p className="mu">
                Photos help us verify your inventory. Nothing is uploaded in this
                demo. Only the file names are saved with your enquiry.
              </p>
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={(e) => handleQuoteFiles(e.target.files)}
              />
              {quote.files.map((fileName) => (
                <div className="mu icon-label" key={fileName}>
                  <UiIcon name="attachment" size={15} />
                  {fileName}
                </div>
              ))}

              <h3 style={{ marginTop: "18px" }}>Review your enquiry</h3>
              <div className="bd">
                <div>
                  <span>Name</span>
                  <b>{quote.name || "—"}</b>
                </div>
                <div>
                  <span>Mobile</span>
                  <b>{quote.phone || "—"}</b>
                </div>
                <div>
                  <span>Email</span>
                  <b>{quote.email || "—"}</b>
                </div>
                <div>
                  <span>Pickup</span>
                  <b>
                    {quote.from || "—"} {quote.fpin}
                  </b>
                </div>
                <div>
                  <span>Destination</span>
                  <b>
                    {quote.to || "—"} {quote.tpin}
                  </b>
                </div>
                <div>
                  <span>Moving date</span>
                  <b>{quote.date || "—"}</b>
                </div>
                <div>
                  <span>House type</span>
                  <b>{quote.type}</b>
                </div>
                <div>
                  <span>Items ({estimate.invCount})</span>
                  <b>{selectedItemsSummary || "—"}</b>
                </div>
                <div>
                  <span>Packing</span>
                  <b>{quote.pack}</b>
                </div>
                <div>
                  <span>Floor and lift</span>
                  <b>
                    {quote.floor || "—"} / lift {quote.lift}
                  </b>
                </div>
                <div>
                  <span>Add-ons</span>
                  <b>{addonsSummary}</b>
                </div>
                <div>
                  <span>Instructions</span>
                  <b>{quote.notes || "—"}</b>
                </div>
                <div>
                  <span>Photos and videos</span>
                  <b>
                    {quote.files.length
                      ? `${quote.files.length} selected (names only)`
                      : "None"}
                  </b>
                </div>
                <div>
                  <span>Approx. estimate</span>
                  <b>
                    {formatINR(estimate.lo)} – {formatINR(estimate.hi)}
                  </b>
                </div>
              </div>
              <p className="mu">
                The estimate is indicative and uses sample pricing. Our team
                confirms the final quotation.
              </p>
            </div>
          )}

          {quote.err && (
            <p className="er icon-label">
              <UiIcon name="alert" size={16} />
              {quote.err}
            </p>
          )}

          <div style={{ marginTop: "16px" }}>
            {step > 1 && (
              <button type="button" className="b l" onClick={prevQuoteStep}>
                Back
              </button>
            )}
            {step < 5 ? (
              <button type="button" className="b o" onClick={nextQuoteStep}>
                Next
              </button>
            ) : (
              <button type="button" className="b o" onClick={submitEnquiry}>
                Submit enquiry (demo)
              </button>
            )}
          </div>
        </div>

        <QuoteSummary />
      </div>

      <div className="mbar">
        <span>Approx. estimate</span>
        <b id="mr">
          {formatINR(estimate.lo)} – {formatINR(estimate.hi)}
        </b>
      </div>
    </>
  );
};

export default QuoteForm;
