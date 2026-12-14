import React, { useEffect, useRef } from "react";

const Reveal = ({
  as: Component = "div",
  children,
  className = "",
  threshold = 0.12,
  rootMargin = "-5% 0px -12% 0px",
  ...props
}) => {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return undefined;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (!window.IntersectionObserver || prefersReducedMotion) {
      element.classList.add("is-visible");
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) =>
          entry.target.classList.toggle("is-visible", entry.isIntersecting),
        );
      },
      { rootMargin, threshold },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin, threshold]);

  return (
    <Component
      ref={elementRef}
      className={`route-section ${className}`.trim()}
      {...props}
    >
      {children}
    </Component>
  );
};

export default Reveal;