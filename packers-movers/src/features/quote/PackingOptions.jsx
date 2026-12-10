import React from "react";
import { useApp } from "../../context/useApp";

const PackingOptions = () => {
  const { quote, setQuoteField, setQuoteExtra } = useApp();
  const fe = quote.fe || {};

  return (
    <div>
      <label htmlFor="f-pack">Packing requirement</label>
      <select
        id="f-pack"
        value={quote.pack}
        onChange={(e) => setQuoteField("pack", e.target.value)}
      >
        <option value="Full packing">Full packing</option>
        <option value="Basic packing">Basic packing</option>
        <option value="No packing">No packing</option>
      </select>

      <div className="r2">
        <div>
          <label htmlFor="f-floor">Floor number</label>
          <input
            id="f-floor"
            type="number"
            min="0"
            max="99"
            className={fe.floor ? "bad" : undefined}
            aria-invalid={!!fe.floor}
            placeholder="0 for ground"
            value={quote.floor}
            onChange={(e) => setQuoteField("floor", e.target.value)}
          />
          {fe.floor && <div className="er">{fe.floor}</div>}
        </div>
        <div>
          <label htmlFor="f-lift">Lift available</label>
          <select
            id="f-lift"
            value={quote.lift}
            onChange={(e) => setQuoteField("lift", e.target.value)}
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </div>
      </div>

      <label>Additional services</label>
      <label style={{ fontWeight: 400 }}>
        <input
          type="checkbox"
          style={{ width: "auto" }}
          checked={!!quote.ex?.ins}
          onChange={(e) => setQuoteExtra("ins", e.target.checked)}
        />{" "}
        Transit insurance (sample ₹1,500)
      </label>
      <label style={{ fontWeight: 400 }}>
        <input
          type="checkbox"
          style={{ width: "auto" }}
          checked={!!quote.ex?.unp}
          onChange={(e) => setQuoteExtra("unp", e.target.checked)}
        />{" "}
        Unpacking at destination (sample ₹2,000)
      </label>

      <label htmlFor="f-notes">Additional instructions</label>
      <textarea
        id="f-notes"
        rows={3}
        maxLength={500}
        placeholder="Anything we should know (max 500 characters)"
        value={quote.notes}
        onChange={(e) => setQuoteField("notes", e.target.value)}
      />
    </div>
  );
};

export default PackingOptions;
