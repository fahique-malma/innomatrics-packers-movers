import React from "react";
import { Link } from "react-router-dom";

const STEPS = [
  [
    "Send your details",
    "Fill the short quote form with your move and items.",
  ],
  ["Get an estimate", "See an approximate range straight away."],
  [
    "Receive a final quotation",
    "Our team checks your photos and sends a fixed quote.",
  ],
  ["Confirm booking", "Approve the quote and pick your date."],
  ["Pack, move, track", "Follow seven stages with your tracking ID."],
];

const Works = () => {
  return (
    <div className="works-page">
      <h1>How it works</h1>
      <p className="works-intro">
        A clear walkthrough of planning, preparing, and following your move.
      </p>
      <ol className="tl works-timeline">
        {STEPS.map(([title, desc], idx) => (
          <li className="d works-step" key={title}>
            <em aria-hidden="true">{String(idx + 1).padStart(2, "0")}</em>
            <div className="works-step-copy">
              <span>STEP {String(idx + 1).padStart(2, "0")}</span>
              <b>{title}</b>
              <div className="mu">{desc}</div>
            </div>
          </li>
        ))}
      </ol>
      <Link className="b o" to="/quote">
        Start your quote
      </Link>
    </div>
  );
};

export default Works;
