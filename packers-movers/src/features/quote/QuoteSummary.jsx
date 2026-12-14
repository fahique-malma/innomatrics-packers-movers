import React from "react";
import { Link } from "react-router-dom";
import "../../styles/quote.css";

const NEXT_STEPS = [
  [
    "Share your move details",
    "Tell us about your route, moving date, and belongings.",
  ],
  [
    "Our team reviews your request",
    "Your details help the team understand the services and handling you need.",
  ],
  [
    "Discuss the next steps",
    "The team can follow up to confirm your requirements and quotation.",
  ],
];

const QuoteSummary = () => (
  <aside className="stk quote-guidance" aria-labelledby="quote-guidance-title">
    <div className="c w">
      <span className="tag">What happens next</span>
      <h3 id="quote-guidance-title">A clear plan for your move</h3>
      <ol className="quote-guidance-list">
        {NEXT_STEPS.map(([title, description], index) => (
          <li key={title}>
            <span className="quote-guidance-number">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span>
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
          </li>
        ))}
      </ol>
      <Link className="b l" to="/contact">
        Have a question? Contact us
      </Link>
    </div>
  </aside>
);

export default QuoteSummary;
