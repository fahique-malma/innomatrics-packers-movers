import React, { useEffect, useState } from "react";
import UiIcon from "./UiIcon";
import "../styles/preloader.css";

const WebsitePreloader = ({ visible, onComplete, brand }) => {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!visible) return undefined;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reducedMotion ? 240 : 1900;
    const startTime = performance.now();
    let frameId = 0;
    let exitTimer = 0;

    const updateProgress = (timestamp) => {
      const elapsed = timestamp - startTime;
      const linearProgress = Math.min(elapsed / duration, 1);
      const easedProgress =
        1 - Math.pow(1 - linearProgress, reducedMotion ? 1 : 3);
      setProgress(Math.round(easedProgress * 100));

      if (linearProgress < 1) {
        frameId = window.requestAnimationFrame(updateProgress);
        return;
      }

      setProgress(100);
      setExiting(true);
      exitTimer = window.setTimeout(
        onComplete,
        reducedMotion ? 140 : 620,
      );
    };

    frameId = window.requestAnimationFrame(updateProgress);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(exitTimer);
    };
  }, [visible, onComplete]);

  if (!visible) return null;

  const brandHead = brand.slice(0, 5);
  const brandTail = brand.slice(5);

  return (
    <div
      className={`website-preloader${exiting ? " is-exiting" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={`Loading ${brand}`}
    >
      <div className="website-preloader-glow" aria-hidden="true" />
      <div className="website-preloader-center">
        <div className="website-preloader-logo">
          <span>
            {brandHead}
            <b>{brandTail}</b>
          </span>
          <UiIcon name="truck" size={28} className="website-preloader-icon" />
        </div>
        <div className="website-preloader-line" aria-hidden="true">
          <span style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <div
          className="website-preloader-count"
          role="progressbar"
          aria-label="Loading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          {String(progress).padStart(2, "0")}%
        </div>
      </div>
      <span className="website-preloader-caption" aria-hidden="true">
        PACKERS &amp; MOVERS
      </span>
    </div>
  );
};

export default WebsitePreloader;
