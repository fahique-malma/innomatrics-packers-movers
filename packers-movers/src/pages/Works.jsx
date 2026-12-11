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
      <ol className="tl works-timeline">
        {STEPS.map(([title, desc], idx) => (
          <li className="d works-step" key={title}>
            <em>{idx + 1}</em>
            <div>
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
