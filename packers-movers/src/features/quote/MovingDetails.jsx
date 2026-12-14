import React from "react";
import { useUserApp } from "../../context/useUserApp";
import { CITIES, todayISO } from "@shared/data/mockData";

const MovingDetails = () => {
  const { quote, rates, setQuoteField } = useUserApp();
  const fe = quote.fe || {};

  return (
    <div>
      <div className="r2">
        <div>
          <label htmlFor="f-from">Pickup city</label>
          <select
            id="f-from"
            className={fe.from ? "bad" : undefined}
            aria-invalid={!!fe.from}
            value={quote.from}
            onChange={(e) => setQuoteField("from", e.target.value)}
          >
            <option value="">Select pickup city</option>
            {CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          {fe.from && <div className="er">{fe.from}</div>}
        </div>

        <div>
          <label htmlFor="f-fpin">Pickup PIN code</label>
          <input
            id="f-fpin"
            type="text"
            inputMode="numeric"
            maxLength={6}
            className={fe.fpin ? "bad" : undefined}
            aria-invalid={!!fe.fpin}
            placeholder="6 digits"
            value={quote.fpin}
            onChange={(e) => setQuoteField("fpin", e.target.value)}
          />
          {fe.fpin && <div className="er">{fe.fpin}</div>}
        </div>

        <div>
          <label htmlFor="f-to">Destination city</label>
          <select
            id="f-to"
            className={fe.to ? "bad" : undefined}
            aria-invalid={!!fe.to}
            value={quote.to}
            onChange={(e) => setQuoteField("to", e.target.value)}
          >
            <option value="">Select destination city</option>
            {CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          {fe.to && <div className="er">{fe.to}</div>}
        </div>

        <div>
          <label htmlFor="f-tpin">Destination PIN code</label>
          <input
            id="f-tpin"
            type="text"
            inputMode="numeric"
            maxLength={6}
            className={fe.tpin ? "bad" : undefined}
            aria-invalid={!!fe.tpin}
            placeholder="6 digits"
            value={quote.tpin}
            onChange={(e) => setQuoteField("tpin", e.target.value)}
          />
          {fe.tpin && <div className="er">{fe.tpin}</div>}
        </div>

        <div>
          <label htmlFor="f-date">Moving date</label>
          <input
            id="f-date"
            type="date"
            min={todayISO()}
            className={fe.date ? "bad" : undefined}
            aria-invalid={!!fe.date}
            value={quote.date}
            onChange={(e) => setQuoteField("date", e.target.value)}
          />
          {fe.date && <div className="er">{fe.date}</div>}
        </div>

        <div>
          <label htmlFor="f-type">House type</label>
          <select
            id="f-type"
            value={quote.type}
            onChange={(e) => setQuoteField("type", e.target.value)}
          >
            {Object.keys(rates).map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

export default MovingDetails;
