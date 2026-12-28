import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
import AnimatedPageBackdrop from "../components/AnimatedPageBackdrop";
import "../styles/works.css";

const STEPS = [
  [
    "Book Your Move",
    "Submit your moving requirements through our booking form.",
    "calendar",
  ],
  [
    "Get a Free Quote",
    "Our team understands your needs and provides a transparent quotation.",
    "file",
  ],
  [
    "Plan Your Move",
    "Confirm the date, schedule, and moving details with our team.",
    "checklist",
  ],
  [
    "Packing & Loading",
    "Our professionals carefully pack and load your belongings.",
    "package",
  ],
  [
    "Safe Transportation",
    "Your belongings are transported safely to the destination.",
    "truck",
  ],
  [
    "Delivery & Unpacking",
    "We deliver your belongings and help you settle in.",
    "house",
  ],
];

const Works = () => {
  const timelineRef = useRef(null);

  useEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline) return undefined;

    let frameId = 0;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const updateTimeline = () => {
      if (frameId) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        const bounds = timeline.getBoundingClientRect();
        const travel = Math.max(bounds.height, 1);
        const progress = prefersReducedMotion
          ? 1
          : Math.min(
              Math.max(
                (window.innerHeight * 0.58 - bounds.top) / travel,
                0,
              ),
              1,
            );
        timeline.style.setProperty("--timeline-progress", progress);
      });
    };

    updateTimeline();
    window.addEventListener("scroll", updateTimeline, { passive: true });
    window.addEventListener("resize", updateTimeline, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateTimeline);
      window.removeEventListener("resize", updateTimeline);
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <div className="works-page">
      <AnimatedPageBackdrop variant="works" />
      <header className="works-hero">
        <span className="works-hero-kicker">A clear path to your new place</span>
        <h1>Your Move, Made Simple</h1>
        <p>
          From the first booking to the final box, every step is planned to keep
          your move clear, organized, and stress-free.
        </p>
      </header>

      <div className="works-journey" ref={timelineRef}>
        <div className="works-timeline-line" aria-hidden="true">
          <span />
        </div>
        <ol className="works-timeline">
          {STEPS.map(([title, description, icon], index) => (
            <li
              className={`works-journey-step ${
                index % 2 ? "works-step-right" : "works-step-left"
              }`}
              key={title}
            >
              <article className="works-step-card">
                <span className="works-step-label">
                  STEP {String(index + 1).padStart(2, "0")}
                </span>
                <h2>{title}</h2>
                <p>{description}</p>
              </article>

              <div className="works-step-node" aria-hidden="true">
                <span className="works-step-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="works-step-icon">
                  <UiIcon name={icon} size={25} strokeWidth={1.8} />
                </span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="works-cta">
        <span>Ready for a smoother move?</span>
        <h2>Get a free quote for your move</h2>
        <Link className="b o" to="/quote">
          Start your quote
        </Link>
      </div>
    </div>
  );
};

export default Works;
