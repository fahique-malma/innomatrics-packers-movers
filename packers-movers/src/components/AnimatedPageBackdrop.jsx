import React from "react";

const AnimatedPageBackdrop = ({ variant }) => (
  <div
    className={`animated-page-backdrop animated-page-backdrop--${variant}`}
    aria-hidden="true"
  >
    <span className="animated-page-backdrop__orb orb-one" />
    <span className="animated-page-backdrop__orb orb-two" />
    <span className="animated-page-backdrop__orb orb-three" />
    <span className="animated-page-backdrop__dots" />
    <span className="animated-page-backdrop__particles" />
    <svg
      className="animated-page-backdrop__curves"
      viewBox="0 0 1200 420"
      preserveAspectRatio="none"
    >
      <path className="curve-one" d="M-80 344 C 170 86, 414 462, 690 190 S 1040 112, 1280 314" />
      <path className="curve-two" d="M-100 116 C 210 386, 390 46, 660 246 S 1020 430, 1290 98" />
    </svg>
  </div>
);

export default AnimatedPageBackdrop;
