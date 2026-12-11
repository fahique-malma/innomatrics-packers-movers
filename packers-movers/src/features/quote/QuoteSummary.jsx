import React from "react";
import { useApp } from "../../context/useApp";
import UiIcon from "../../components/UiIcon";
import { calculateEstimate, formatINR } from "../../data/mockData";

const QuoteSummary = () => {
  const { quote, rates } = useApp();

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

  const formatSigned = (v) => (v < 0 ? `−${formatINR(-v)}` : formatINR(v));
  const hint =
    !quote.from.trim() || !quote.to.trim()
      ? "Add pickup and destination cities for a closer range."
      : estimate.invCount
      ? ""
      : "Add your household items for a closer range.";

  return (
    <div id="est" className="stk">
      <div className="c w">
        <h3>Approximate estimate</h3>
        <div className="est">
          {formatINR(estimate.lo)} – {formatINR(estimate.hi)}
        </div>
        <p className="mu">Sample pricing rules, not real market rates.</p>

        <div className="bd">
          {estimate.rows.map(([label, amount]) => (
            <div key={label}>
              <span>{label}</span>
              <b>{formatSigned(amount)}</b>
            </div>
          ))}
          <div className="tt">
            <span>Middle of range</span>
            <b>{formatINR(estimate.mid)}</b>
          </div>
        </div>

        {hint && (
          <p className="mu icon-label">
            <UiIcon name="lightbulb" size={16} />
            {hint}
          </p>
        )}

        <div className="note">
          Indicative only. The final quotation is subject to admin verification.
        </div>
      </div>
    </div>
  );
};

export default QuoteSummary;
