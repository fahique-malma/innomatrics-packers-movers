import React from "react";
import { Link } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
import { useUserApp } from "../../context/useUserApp";
import { STEP_NAMES } from "@shared/data/mockData";
import MovingDetails from "./MovingDetails";
import Inventory from "./Inventory";
import PackingOptions from "./PackingOptions";
import QuoteSummary from "./QuoteSummary";

const QuoteForm = () => {
  const {
    auth,
    quote,
    setActiveTrackId,
    setQuoteField,
    handleQuoteFiles,
    nextQuoteStep,
    prevQuoteStep,
    jumpQuoteStep,
    submitEnquiry,
    resetQuote,
  } = useUserApp();

  if (quote.sent) {
    return (
      <div className="c w">
        <span className="tag">Enquiry reference</span>
        <h2 style={{ marginTop: "8px" }}>{quote.sent}</h2>
        <p>
          Thanks, {quote.name}. Your enquiry has been saved and our team can
          now review your move details.
        </p>
        <p className="mu">
          This enquiry is stored in the production database and will appear in
          the admin dashboard.
        </p>
        {auth ? (
          <Link className="b o" to="/dashboard">
            View in my account
          </Link>
        ) : (
          <p className="mu">
            Keep this reference to track the enquiry.{" "}
            <Link to="/signup">Create an account for future moves</Link>.
          </p>
        )}
        <Link
          className="b l"
          to="/track"
          onClick={() => setActiveTrackId(quote.sent)}
        >
          Track this enquiry
        </Link>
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
  const selectedItemCount = Object.values(quote.inv || {}).reduce(
    (total, quantity) => total + quantity,
    0,
  );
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
                Used to send your quotation and follow up about your move.
              </p>
            </div>
          )}

          {step === 2 && <MovingDetails />}

          {step === 3 && <Inventory />}

          {step === 4 && <PackingOptions />}

          {step === 5 && (
            <div>
              <p className="mu">
                Upload up to 10 photos or videos (20 MB each). Files are stored
                securely with your enquiry for the moving team to review.
              </p>
              <input
                type="file"
                multiple
                accept="image/avif,image/gif,image/heic,image/heif,image/jpeg,image/png,image/webp,video/mp4,video/ogg,video/quicktime,video/webm"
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
                  <span>Items ({selectedItemCount})</span>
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
                      ? `${quote.files.length} file${quote.files.length === 1 ? "" : "s"} selected`
                      : "None"}
                  </b>
                </div>
              </div>
              <p className="mu">
                Our team will review these details and confirm the services
                needed for your move.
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
              <button
                type="button"
                className="b o"
                onClick={submitEnquiry}
                disabled={quote.submitting}
              >
                {quote.submitting ? "Submitting..." : "Submit enquiry"}
              </button>
            )}
          </div>
        </div>

        <QuoteSummary />
      </div>

    </>
  );
};

export default QuoteForm;
