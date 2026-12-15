import React, { useEffect, useRef } from "react";

const INTERACTIVE_SELECTOR =
  "a, button, input, select, textarea, [role='button'], [tabindex]";
const MAGNETIC_SELECTOR =
  "a, button, .b, .footer-cta-button, .service-card, .benefit-card, .testimonial-card, .contact-method, .admin-stat-card";
const GLOW_SELECTOR =
  ".b, .footer-cta-button, .service-card, .benefit-card, .testimonial-card, .estimate-card, .about-step, .about-principle-card, .service-detail-step, .contact-method, .admin-stat-card";

const CursorEffect = () => {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const spotlightRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    );
    const mobileViewport = window.matchMedia("(max-width: 820px)");
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    if (
      !finePointer.matches ||
      mobileViewport.matches ||
      reducedMotion.matches
    ) {
      return undefined;
    }

    const dot = dotRef.current;
    const ring = ringRef.current;
    const spotlight = spotlightRef.current;
    const canvas = canvasRef.current;
    if (!dot || !ring || !spotlight || !canvas) return undefined;

    const context = canvas.getContext("2d");
    if (!context) return undefined;

    let targetX = -100;
    let targetY = -100;
    let ringX = targetX;
    let ringY = targetY;
    let spotlightX = targetX;
    let spotlightY = targetY;
    let frameId = 0;
    let lastSpawnTime = 0;
    let lastRoutePoint = null;
    let magneticTarget = null;
    let magneticOriginalTransform = "";
    let magneticOriginalTransition = "";

    const particles = [];
    const routePoints = [];

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const resetMagneticTarget = () => {
      if (!magneticTarget) return;
      magneticTarget.style.transform = magneticOriginalTransform;
      magneticTarget.style.transition = magneticOriginalTransition;
      magneticTarget = null;
    };

    const setMagneticTarget = (target) => {
      if (target === magneticTarget) return;
      resetMagneticTarget();
      if (!target) return;

      magneticTarget = target;
      magneticOriginalTransform = target.style.transform;
      magneticOriginalTransition = target.style.transition;
      target.style.transition =
        "transform 170ms cubic-bezier(0.2, 0.75, 0.25, 1)";
    };

    const updateMagnetic = (event, target) => {
      setMagneticTarget(target);
      if (!target) return;

      const bounds = target.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      const strength = target.matches(".service-card") ? 5 : 3;
      target.style.transform = `translate3d(${x * strength}px, ${
        y * strength
      }px, 0)`;
    };

    const spawnParticle = (x, y) => {
      if (particles.length >= 24) particles.shift();
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.32,
        vy: (Math.random() - 0.5) * 0.32,
        size: 1.2 + Math.random() * 2.2,
        life: 1,
      });
    };

    const drawRoute = (timestamp) => {
      if (routePoints.length < 2) return;

      context.save();
      context.setLineDash([2, 11]);
      context.lineDashOffset = -(timestamp * 0.018);
      context.lineCap = "round";
      context.lineWidth = 1.25;

      for (let index = 1; index < routePoints.length; index += 1) {
        const previous = routePoints[index - 1];
        const current = routePoints[index];
        const alpha =
          (index / routePoints.length) * current.life * 0.24;
        context.strokeStyle = `rgba(75, 135, 205, ${alpha})`;
        context.beginPath();
        context.moveTo(previous.x, previous.y);
        context.quadraticCurveTo(
          (previous.x + current.x) / 2,
          previous.y - 12,
          current.x,
          current.y,
        );
        context.stroke();
      }

      context.restore();
    };

    const drawParticles = () => {
      context.save();
      context.globalCompositeOperation = "lighter";
      for (let index = particles.length - 1; index >= 0; index -= 1) {
        const particle = particles[index];
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.life -= 0.025;
        if (particle.life <= 0) {
          particles.splice(index, 1);
          continue;
        }

        const radius = particle.size * particle.life;
        context.beginPath();
        context.arc(particle.x, particle.y, radius * 3.4, 0, Math.PI * 2);
        context.fillStyle = `rgba(76, 143, 214, ${particle.life * 0.09})`;
        context.fill();
        context.beginPath();
        context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(124, 179, 235, ${particle.life * 0.62})`;
        context.fill();
      }
      context.restore();
    };

    const animateCursor = (timestamp) => {
      ringX += (targetX - ringX) * 0.18;
      ringY += (targetY - ringY) * 0.18;
      spotlightX += (targetX - spotlightX) * 0.075;
      spotlightY += (targetY - spotlightY) * 0.075;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      spotlight.style.transform = `translate3d(${spotlightX}px, ${spotlightY}px, 0) translate(-50%, -50%)`;

      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      drawRoute(timestamp);
      drawParticles();
      for (let index = routePoints.length - 1; index >= 0; index -= 1) {
        routePoints[index].life -= 0.016;
        if (routePoints[index].life <= 0) routePoints.splice(index, 1);
      }

      const ringMoving =
        Math.abs(targetX - ringX) > 0.15 ||
        Math.abs(targetY - ringY) > 0.15;
      const spotlightMoving =
        Math.abs(targetX - spotlightX) > 0.15 ||
        Math.abs(targetY - spotlightY) > 0.15;
      const trailMoving = particles.length > 0 || routePoints.length > 1;

      if (ringMoving || spotlightMoving || trailMoving) {
        frameId = window.requestAnimationFrame(animateCursor);
      } else {
        frameId = 0;
      }
    };

    const startAnimation = () => {
      if (!frameId) {
        frameId = window.requestAnimationFrame(animateCursor);
      }
    };

    const updatePosition = (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      dot.classList.add("is-visible");
      ring.classList.add("is-visible");
      spotlight.classList.add("is-visible");

      const distance = lastRoutePoint
        ? Math.hypot(targetX - lastRoutePoint.x, targetY - lastRoutePoint.y)
        : 999;
      if (distance > 7) {
        routePoints.push({ x: targetX, y: targetY, life: 1 });
        if (routePoints.length > 14) routePoints.shift();
        lastRoutePoint = { x: targetX, y: targetY };
      }

      if (distance > 8 && event.timeStamp - lastSpawnTime > 32) {
        spawnParticle(targetX, targetY);
        lastSpawnTime = event.timeStamp;
      }

      const glowTarget = event.target.closest(GLOW_SELECTOR);
      const visualTarget = event.target.closest(".about-visual");
      const cursorTarget = glowTarget || visualTarget;
      if (cursorTarget) {
        if (glowTarget) glowTarget.classList.add("cursor-glow-target");
        const bounds = cursorTarget.getBoundingClientRect();
        cursorTarget.style.setProperty(
          "--cursor-x",
          `${event.clientX - bounds.left}px`,
        );
        cursorTarget.style.setProperty(
          "--cursor-y",
          `${event.clientY - bounds.top}px`,
        );
      }

      const magneticTargetElement = event.target.closest(MAGNETIC_SELECTOR);
      updateMagnetic(event, magneticTargetElement);
      startAnimation();
    };

    const updateHover = (event) => {
      const target =
        event.type === "pointerout" ? event.relatedTarget : event.target;
      const interactive =
        target instanceof Element
          ? target.closest(INTERACTIVE_SELECTOR)
          : null;
      const textInput =
        target instanceof Element
          ? target.closest("input, textarea")
          : null;
      ring.classList.toggle("is-hovering", Boolean(interactive));
      ring.classList.toggle("is-text", Boolean(textInput));
    };

    const updatePressed = (event) => {
      ring.classList.toggle("is-pressed", event.type === "pointerdown");
    };

    const hideCursor = () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
      resetMagneticTarget();
      particles.length = 0;
      routePoints.length = 0;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      dot.classList.remove("is-visible");
      ring.classList.remove("is-visible", "is-hovering", "is-text", "is-pressed");
      spotlight.classList.remove("is-visible");
    };

    const handleViewportChange = () => {
      if (mobileViewport.matches) {
        document.documentElement.classList.remove("has-custom-cursor");
        hideCursor();
      } else {
        document.documentElement.classList.add("has-custom-cursor");
      }
    };

    resizeCanvas();
    document.documentElement.classList.add("has-custom-cursor");
    document.addEventListener("pointermove", updatePosition, { passive: true });
    document.addEventListener("pointerover", updateHover, { passive: true });
    document.addEventListener("pointerout", updateHover, { passive: true });
    document.addEventListener("pointerdown", updatePressed, { passive: true });
    document.addEventListener("pointerup", updatePressed, { passive: true });
    document.documentElement.addEventListener("mouseleave", hideCursor);
    window.addEventListener("resize", resizeCanvas, { passive: true });
    mobileViewport.addEventListener("change", handleViewportChange);

    return () => {
      document.documentElement.classList.remove("has-custom-cursor");
      document.removeEventListener("pointermove", updatePosition);
      document.removeEventListener("pointerover", updateHover);
      document.removeEventListener("pointerout", updateHover);
      document.removeEventListener("pointerdown", updatePressed);
      document.removeEventListener("pointerup", updatePressed);
      document.documentElement.removeEventListener("mouseleave", hideCursor);
      window.removeEventListener("resize", resizeCanvas);
      mobileViewport.removeEventListener("change", handleViewportChange);
      resetMagneticTarget();
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="cursor-effect-particles"
        aria-hidden="true"
      />
      <span className="cursor-effect-dot" ref={dotRef} aria-hidden="true" />
      <span className="cursor-effect-ring" ref={ringRef} aria-hidden="true" />
      <span
        className="cursor-effect-spotlight"
        ref={spotlightRef}
        aria-hidden="true"
      />
    </>
  );
};

export default CursorEffect;
