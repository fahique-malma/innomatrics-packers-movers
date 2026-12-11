import React from "react";
import UiIcon from "../components/UiIcon";
import { useApp } from "../context/useApp";
import "../styles/about.css";

const MOVE_STEPS = [
  [
    "01",
    "Plan your move",
    "Share the route, timing, and items to move to start building a clear plan.",
  ],
  [
    "02",
    "Prepare with care",
    "Review packing options and note the belongings that need extra attention.",
  ],
  [
    "03",
    "Move and follow along",
    "Use the shipment timeline to see how each stage of a move is organized.",
  ],
];

const PRINCIPLES = [
  [
    "checklist",
    "Clear planning",
    "Move details and next steps are organized in one place.",
  ],
  [
    "package",
    "Careful preparation",
    "Packing options help you plan for everyday and fragile items.",
  ],
  [
    "mapPin",
    "Visible progress",
    "A sample tracking timeline makes each stage easy to follow.",
  ],
  [
    "message",
    "Helpful contact options",
    "Phone and WhatsApp links are included as sample contact details.",
  ],
];

function About() {
  const { brand } = useApp();

  return (
    <div className="about-page">
      <section className="about-story" aria-labelledby="about-title">
        <div className="about-visual" aria-hidden="true">
          <div className="about-brand-lockup">
            <span className="about-brand-icon">
              <UiIcon name="truck" size={29} />
            </span>
            <span className="about-brand-name">
              <strong>{brand}</strong>
              <small>PACKERS &amp; MOVERS</small>
            </span>
          </div>

          <div className="about-visual-message">
            <span>YOUR MOVE, STEP BY STEP</span>
            <strong>
              From the first plan
              <br />
              to the new address
            </strong>
          </div>

          <div className="about-route-card">
            <div className="about-route-point">
              <span className="about-route-dot pickup" />
              <span>
                <small>Pickup</small>
                <strong>Home or office</strong>
              </span>
            </div>
            <div className="about-route-journey">
              <span />
              <UiIcon name="truck" size={18} />
              <span />
            </div>
            <div className="about-route-point">
              <span className="about-route-dot destination" />
              <span>
                <small>Destination</small>
                <strong>On the way</strong>
              </span>
            </div>
          </div>

          <div className="about-visual-footer">
            <UiIcon name="package" size={16} />
            <span>Household · Office · Vehicle moves</span>
          </div>
        </div>

        <div className="about-story-copy">
          <span className="about-kicker">ABOUT {brand}</span>
          <h1 id="about-title">Every move starts with a plan.</h1>
          <p>
            Moving home, relocating an office, or arranging vehicle transport
            each comes with its own details. {brand} brings service information,
            a sample estimate, and planning steps together in one place.
          </p>
          <p>
            This experience is designed to make each stage easier to understand
            — from sharing your move details to following a sample shipment
            timeline.
          </p>
          <div className="about-mission">
            <UiIcon name="check" size={19} />
            <span>
              <strong>A clearer moving experience</strong>
              <small>Plan thoughtfully. Keep every detail in view.</small>
            </span>
          </div>
        </div>
      </section>

      <section className="about-journey" aria-labelledby="about-journey-title">
        <div className="about-section-heading">
          <span>OUR APPROACH</span>
          <h2 id="about-journey-title">One move, three clear steps</h2>
        </div>
        <div className="about-steps">
          {MOVE_STEPS.map(([number, title, description]) => (
            <article className="c w about-step" key={number}>
              <span className="about-step-number">{number}</span>
              <h3>{title}</h3>
              <p className="mu">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className="about-principles"
        aria-labelledby="about-principles-title"
      >
        <div className="about-section-heading">
          <span>WHAT MATTERS</span>
          <h2 id="about-principles-title">A thoughtful move, at every step</h2>
        </div>
        <div className="about-principles-grid">
          {PRINCIPLES.map(([icon, title, description]) => (
            <article className="c w about-principle-card" key={title}>
              <span className="ic about-principle-icon">
                <UiIcon name={icon} size={21} />
              </span>
              <h3>{title}</h3>
              <p className="mu">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default About;
