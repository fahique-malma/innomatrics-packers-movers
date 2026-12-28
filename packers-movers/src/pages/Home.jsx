import React, { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Package, Truck } from "lucide-react";
import ServiceCard from "../components/ServiceCard";
import AnimatedPageBackdrop from "../components/AnimatedPageBackdrop";
import UiIcon from "@shared/components/UiIcon";
import { useUserApp } from "../context/useUserApp";
import {
  CITIES,
  SERVICES,
  validateQuoteStep,
} from "@shared/data/mockData";
import "../styles/home.css";

// SEO meta - these are added via the document head in main.jsx
// but we'll set the page title here
document.title = "Naavika Movers - Professional Packers and Movers in India";

const HOW_IT_WORKS_STEPS = [
  ["Share details", "Tell us what you are moving."],
  [
    "Receive a tailored quotation",
    "Our team reviews your move details and prepares a quotation for you.",
  ],
  [
    "Confirm your booking",
    "Once your requirements are agreed, confirm the moving plan with our team.",
  ],
  ["Move and track", "Follow seven stages to delivery."],
  ["Delivered", "Your belongings arrive and delivery is confirmed."],
];

const WHY_CHOOSE_US = [
  [
    "shield",
    "Insured transit",
    "Consider protection for eligible belongings while in transit.",
    "Ask the provider to explain the policy, declared-value requirements, limits, exclusions, and claims process before you book. Coverage depends on the selected policy.",
  ],
  [
    "camera",
    "Photo-verified inventory",
    "Keep a clear record of what is being moved.",
    "Review the item list before pickup and flag fragile, bulky, or high-value belongings. An agreed inventory helps everyone prepare for loading and delivery.",
  ],
  [
    "tools",
    "Trained packing crew",
    "Choose packing support to suit your belongings.",
    "Protective materials and clear carton labels can make handling and unpacking more orderly. Confirm the packing scope and any special-item requirements in advance.",
  ],
  [
    "mapPin",
    "Shipment status updates",
    "Follow the key stages of your shipment.",
    "Use the shipment timeline to check milestones such as pickup, transit, and delivery. Contact your coordinator if you need clarification on an update.",
  ],
  [
    "receipt",
    "GST invoice",
    "Keep a record of the agreed charges.",
    "Review the service breakdown and applicable taxes before confirming your move. Ask for an itemized invoice so the charges are easy to understand.",
  ],
  [
    "phone",
    "Dedicated coordinator",
    "Keep questions and updates in one conversation.",
    "A designated point of contact can help coordinate move-day details and share updates. Confirm their availability and preferred contact method when you book.",
  ],
];

const POPULAR_ROUTES = [
  ["Bengaluru", "Mumbai"],
  ["Bengaluru", "Hyderabad"],
  ["Delhi", "Pune"],
  ["Chennai", "Bengaluru"],
  ["Mumbai", "Delhi"],
];

const ESTIMATE_PREVIEW_ROUTES = [
  ["Bengaluru", "Mumbai"],
  ["Delhi", "Mumbai"],
  ["Delhi", "Pune"],
  ["Chennai", "Pune"],
  ["Chennai", "Hyderabad"],
  ["Jaipur", "Hyderabad"],
  ["Jaipur", "Kochi"],
  ["Bengaluru", "Kochi"],
];

const MOVING_STORIES = [
  [
    "Aarav & family",
    "A household move feels more manageable when the inventory, packing plan, and delivery details are agreed before moving day.",
    "Bengaluru",
  ],
  [
    "Mira Shah",
    "A room-by-room checklist gives a family a practical way to prepare, set aside essentials, and keep track of cartons.",
    "Pune",
  ],
  [
    "Dev & team",
    "For an office relocation, a phased schedule and labeled equipment can help teams get back to work with less disruption.",
    "Mumbai · Office relocation",
  ],
  [
    "Nisha Rao",
    "Protective wrapping and a confirmed item list help make furniture handling clearer from collection through delivery.",
    "Chennai",
  ],
  [
    "Kabir Mehta",
    "An itemized quotation helps you review the planned services and ask useful questions before confirming a move date.",
    "Hyderabad",
  ],
  [
    "Anaya & family",
    "Knowing the pickup, transit, and delivery stages in advance can make a long-distance move easier to organize.",
    "Delhi",
  ],
];

const GoogleLogo = () => (
  <svg
    className="testimonial-google-logo"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.36 9.14 5.38 12 5.38z"
    />
  </svg>
);

const ReviewCard = ({ story }) => {
  const [name, text, location] = story;

  return (
    <article className="c w testimonial-card">
      <div className="testimonial-card-header">
        <GoogleLogo />
        <div
          className="testimonial-stars"
          role="img"
          aria-label="5 out of 5 stars"
        >
          {Array.from({ length: 5 }, (_, index) => (
            <UiIcon name="star" size={15} key={index} />
          ))}
        </div>
      </div>
      <blockquote>“{text}”</blockquote>
      <p className="testimonial-author">
        <strong>{name}</strong>
        <span>{location}</span>
      </p>
    </article>
  );
};

const DecorativeStar = ({ className = "" }) => {
  const gradientId = useId().replace(/:/g, "");

  return (
    <svg
      className={`testimonial-decor-star ${className}`}
      viewBox="0 0 72 72"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffbd72" />
          <stop offset="0.52" stopColor="#f07c1a" />
          <stop offset="1" stopColor="#c84f05" />
        </linearGradient>
      </defs>
      <polygon
        points="36,5 44.7,25.8 67,27.2 49.7,42.2 55.3,64 36,52.2 16.7,64 22.3,42.2 5,27.2 27.3,25.8"
        fill={`url(#${gradientId})`}
      />
      <path
        d="M36 5 44.7 25.8 67 27.2 49.7 42.2 55.3 64 36 52.2 36 5Z"
        fill="#fff"
        opacity=".16"
      />
    </svg>
  );
};

const getCityCode = (city) => (city ? city.slice(0, 3).toUpperCase() : "---");

const EstimateRoutePreview = React.memo(function EstimateRoutePreview({
  fromCity,
  toCity,
  progress,
}) {
  const [previewRouteIndex, setPreviewRouteIndex] = useState(0);

  useEffect(() => {
    if (
      (fromCity && toCity) ||
      window.matchMedia(
        "(prefers-reduced-motion: reduce), (max-width: 700px)",
      ).matches ||
      ESTIMATE_PREVIEW_ROUTES.length < 2
    ) {
      return undefined;
    }

    const routeStep =
      (fromCity && !toCity) || (toCity && !fromCity) ? 2 : 1;
    const intervalId = window.setInterval(() => {
      setPreviewRouteIndex(
        (index) => (index + routeStep) % ESTIMATE_PREVIEW_ROUTES.length,
      );
    }, 2000);

    return () => window.clearInterval(intervalId);
  }, [fromCity, toCity]);

  const [sampleFromCity, sampleToCity] =
    ESTIMATE_PREVIEW_ROUTES[previewRouteIndex];
  const previewFromCity = fromCity || sampleFromCity;
  const previewToCity = toCity || sampleToCity;

  return (
    <div
      className={`estimate-route${progress === 1 ? " complete" : ""}`}
      aria-hidden="true"
    >
      <div className="estimate-route-stop">
        <strong key={`from-code-${previewFromCity}`}>
          {getCityCode(previewFromCity)}
        </strong>
        <span key={`from-label-${previewFromCity}`}>
          {previewFromCity || "Moving from"}
        </span>
      </div>
      <span className="estimate-route-line">
        <span
          className="estimate-route-fill"
          style={{ transform: `scaleX(${progress})` }}
        />
        <span
          className="estimate-route-truck"
          style={{ left: `${10 + progress * 80}%` }}
        >
          <Truck size={16} />
        </span>
      </span>
      <div className="estimate-route-stop estimate-route-stop-end">
        <strong key={`to-code-${previewToCity}`}>
          {getCityCode(previewToCity)}
        </strong>
        <span key={`to-label-${previewToCity}`}>
          {previewToCity || "Moving to"}
        </span>
      </div>
    </div>
  );
});

const Home = () => {
  const navigate = useNavigate();
  const { rates, quote, applyQuickEstimate } = useUserApp();
  const homeRef = useRef(null);
  const heroRef = useRef(null);
  const heroBackdropRef = useRef(null);
  const estimateCardRef = useRef(null);
  const howStepsRef = useRef(null);
  const scrollProgressRef = useRef(null);
  const scrollTruckRef = useRef(null);

  const [houseType, setHouseType] = useState(quote.type || "2 BHK");
  const [fromCity, setFromCity] = useState(quote.from || "");
  const [toCity, setToCity] = useState(quote.to || "");
  const [passName, setPassName] = useState(quote.name || "");
  const [passPhone, setPassPhone] = useState(quote.phone || "");
  const [passEmail, setPassEmail] = useState(quote.email || "");
  const [passErrors, setPassErrors] = useState({});
  const moveDetailProgress =
    Number(Boolean(houseType)) +
    Number(Boolean(fromCity)) +
    Number(Boolean(toCity)) +
    Number(Boolean(passName.trim())) +
    Number(Boolean(passPhone.trim()));
  const routeProgress = (Number(Boolean(fromCity)) + Number(Boolean(toCity))) / 2;

  useEffect(() => {
    const root = homeRef.current;
    if (!root) return undefined;

    const targets = root.querySelectorAll(
      "[data-reveal], [data-reveal-stagger] > *",
    );
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce), (max-width: 700px)",
    ).matches;
    const showAll = () => {
      targets.forEach((target) => target.classList.add("is-visible"));
    };

    if (!window.IntersectionObserver || prefersReducedMotion) {
      showAll();
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle("is-visible", entry.isIntersecting);
        });
      },
      { rootMargin: "-5% 0px -12% 0px", threshold: 0.12 },
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let frame = 0;
    let scrollRange = 1;
    let viewportWidth = window.innerWidth;
    let lastHowProgress = -1;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce), (max-width: 700px)",
    ).matches;

    const measureLayout = () => {
      scrollRange = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      viewportWidth = document.documentElement.clientWidth;
    };

    const updateScrollMotion = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const scrollY = window.scrollY;
        const progress = Math.min(scrollY / scrollRange, 1);
        const fill = scrollProgressRef.current;
        const truck = scrollTruckRef.current;
        const howSteps = howStepsRef.current;

        if (fill) fill.style.transform = `scaleX(${progress})`;
        if (truck) {
          truck.style.transform = `translate3d(${
            11 + progress * (viewportWidth - 22)
          }px, 0, 0) translateX(-50%)`;
        }
        if (howSteps && !prefersReducedMotion) {
          const bounds = howSteps.getBoundingClientRect();
          const lineHeight = Math.max(bounds.height - 48, 0);
          const lineProgress =
            lineHeight > 0
              ? Math.min(
                  Math.max(
                    (window.innerHeight * 0.56 - bounds.top - 24) / lineHeight,
                    0,
                  ),
                  1,
                )
              : 0;
          if (Math.abs(lineProgress - lastHowProgress) > 0.005) {
            lastHowProgress = lineProgress;
            howSteps.style.setProperty("--how-progress", lineProgress);
          }
        }
      });
    };

    const handleResize = () => {
      measureLayout();
      updateScrollMotion();
    };

    measureLayout();
    updateScrollMotion();
    window.addEventListener("scroll", updateScrollMotion, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateScrollMotion);
      window.removeEventListener("resize", handleResize);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  const updatePassField = (field, value, setValue) => {
    setValue(value);
    setPassErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const handleFreeQuote = (event) => {
    event.preventDefault();
    const errors = {
      ...validateQuoteStep(
        {
          ...quote,
          name: passName,
          phone: passPhone,
          email: passEmail,
        },
        1,
      ),
    };

    if (!fromCity) errors.from = "Please select a pickup city.";
    if (!toCity) errors.to = "Please select a destination city.";

    setPassErrors(errors);
    if (Object.keys(errors).length) return;

    applyQuickEstimate({
      houseType,
      fromCity,
      toCity,
      name: passName.trim(),
      phone: passPhone.trim(),
      email: passEmail.trim(),
    });
    navigate("/quote");
  };

  const handlePopularRoute = (from, to) => {
    applyQuickEstimate({ houseType, fromCity: from, toCity: to });
    navigate("/quote");
  };

  const handleEstimateTilt = (event) => {
    if (
      event.pointerType !== "mouse" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !estimateCardRef.current
    ) {
      return;
    }

    const bounds = estimateCardRef.current.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;

    estimateCardRef.current.style.setProperty(
      "--tilt-x",
      `${x * 4}deg`,
    );
    estimateCardRef.current.style.setProperty(
      "--tilt-y",
      `${y * -4}deg`,
    );
  };

  const resetEstimateTilt = () => {
    if (!estimateCardRef.current) return;
    estimateCardRef.current.style.setProperty("--tilt-x", "0deg");
    estimateCardRef.current.style.setProperty("--tilt-y", "0deg");
  };

  return (
    <div className="home-page" ref={homeRef}>
      <AnimatedPageBackdrop variant="home" />
      <div className="home-scroll-progress" aria-hidden="true">
        <span className="home-scroll-progress-fill" ref={scrollProgressRef} />
        <span className="home-scroll-truck" ref={scrollTruckRef}>
          <Truck size={15} strokeWidth={2.2} />
        </span>
      </div>
      <div
        className="home-hero-backdrop"
        ref={heroBackdropRef}
        aria-hidden="true"
      >
        <span className="home-backdrop-grid" />
        <span className="home-backdrop-ring ring-one" />
        <span className="home-backdrop-ring ring-two" />
        <span className="home-backdrop-shape shape-one" />
        <span className="home-backdrop-shape shape-two" />
        <span className="home-backdrop-float float-box">
          <Package size={18} strokeWidth={1.8} />
        </span>
        <span className="home-backdrop-float float-pin">
          <MapPin size={18} strokeWidth={1.8} />
        </span>
        <svg className="home-backdrop-route" viewBox="0 0 800 220">
          <path d="M18 186 C180 130 226 28 354 62 S582 194 782 34" />
          <circle cx="18" cy="186" r="8" />
          <circle cx="782" cy="34" r="8" />
        </svg>
        <span className="home-backdrop-route-label route-label-one">
          <MapPin size={13} aria-hidden="true" />
          Pickup
        </span>
        <span className="home-backdrop-route-label route-label-two">
          <MapPin size={13} aria-hidden="true" />
          Destination
        </span>
      </div>
      <div className="hx home-hero" data-reveal="hero" ref={heroRef}>
        <div className="home-hero-route-art" aria-hidden="true">
          <svg viewBox="0 0 1200 420" preserveAspectRatio="none">
            <path
              className="home-hero-route-track"
              d="M 18 305 C 148 230 172 110 285 112 S 430 285 538 217 S 705 90 815 145 S 1033 294 1182 116"
            />
            <path
              className="home-hero-route-flow"
              d="M 18 305 C 148 230 172 110 285 112 S 430 285 538 217 S 705 90 815 145 S 1033 294 1182 116"
            />
            <circle className="home-hero-route-pulse start" cx="18" cy="305" r="13" />
            <circle className="home-hero-route-pulse end" cx="1182" cy="116" r="13" />
            <circle className="home-hero-route-node start" cx="18" cy="305" r="5" />
            <circle className="home-hero-route-node end" cx="1182" cy="116" r="5" />
            <g className="home-hero-route-traveler">
              <circle r="14" />
              <g
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.7"
              >
                <path d="M-7-3h8v7h-8z" />
                <path d="M1-1h4l3 3v2H1z" />
                <circle cx="-4" cy="5" r="2" fill="currentColor" />
                <circle cx="5" cy="5" r="2" fill="currentColor" />
              </g>
              <animateMotion
                dur="14s"
                repeatCount="indefinite"
                keyTimes="0;0.5;1"
                keyPoints="0;1;0"
                calcMode="spline"
                keySplines="0.45 0 0.55 1;0.45 0 0.55 1"
                path="M 18 305 C 148 230 172 110 285 112 S 430 285 538 217 S 705 90 815 145 S 1033 294 1182 116"
              />
            </g>
          </svg>
        </div>
        <div className="hg">
          <div className="hl">
            <h1 data-reveal="text" style={{ marginTop: "12px", fontSize: "2.5rem", lineHeight: "1.2" }}>
              Move across India with a crew you can trust
            </h1>
            <p className="home-hero-subtitle">
              Reliable packing, insured transit, and timely delivery across 25+ cities
            </p>
            <p>
              Careful packing, insured transit and live tracking for homes,
              offices and vehicles. Share your move details and request a
              tailored quotation from our team.
            </p>
            <Link className="b o" to="/quote">
              Get free quote
            </Link>
            <Link
              className="b l"
              style={{
                color: "#fff",
                borderColor: "#ffffff77",
                background: "transparent",
              }}
              to="/track"
            >
              Track shipment
            </Link>
            <div className="bg">
              <span>
                <UiIcon name="check" size={14} />
                Insured transit
              </span>
              <span>
                <UiIcon name="check" size={14} />
                GST invoice
              </span>
              <span>
                <UiIcon name="check" size={14} />
                Trained crew
              </span>
              <span>
                <UiIcon name="check" size={14} />
                Shipment status updates
              </span>
            </div>
          </div>

          <div
            className="c w estimate-card"
            ref={estimateCardRef}
            onPointerMove={handleEstimateTilt}
            onPointerLeave={resetEstimateTilt}
          >
            <div className="estimate-pass-layout">
              <div className="estimate-pass-main">
                <div className="estimate-card-heading">
                  <div>
                    <span className="estimate-pass-kicker">
                      Move details · free quote
                    </span>
                    <h3>Plan your move</h3>
                  </div>
                  <span className="estimate-card-icon" aria-hidden="true">
                    <Truck size={19} />
                  </span>
                </div>
                <div
                  className="estimate-progress"
                  role="progressbar"
                  aria-label="Move details"
                  aria-valuemin={0}
                  aria-valuemax={5}
                  aria-valuenow={moveDetailProgress}
                >
                  <span
                    style={{ width: `${(moveDetailProgress / 5) * 100}%` }}
                  />
                </div>
                <EstimateRoutePreview
                  fromCity={fromCity}
                  toCity={toCity}
                  progress={routeProgress}
                />
                <form
                  className="estimate-pass-form"
                  onSubmit={handleFreeQuote}
                  noValidate
                >
                  <div className="estimate-fields">
                    <div className="estimate-field">
                      <label htmlFor="qf">Moving from</label>
                      <select
                        id="qf"
                        value={fromCity}
                        className={passErrors.from ? "bad" : undefined}
                        aria-invalid={Boolean(passErrors.from)}
                        aria-describedby={
                          passErrors.from ? "pass-from-error" : undefined
                        }
                        onChange={(e) =>
                          updatePassField("from", e.target.value, setFromCity)
                        }
                      >
                        <option value="">Select pickup city</option>
                        {CITIES.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>
                      {passErrors.from && (
                        <div className="er" id="pass-from-error">
                          {passErrors.from}
                        </div>
                      )}
                    </div>

                    <div className="estimate-field">
                      <label htmlFor="qt">Moving to</label>
                      <select
                        id="qt"
                        value={toCity}
                        className={passErrors.to ? "bad" : undefined}
                        aria-invalid={Boolean(passErrors.to)}
                        aria-describedby={
                          passErrors.to ? "pass-to-error" : undefined
                        }
                        onChange={(e) =>
                          updatePassField("to", e.target.value, setToCity)
                        }
                      >
                        <option value="">Select destination city</option>
                        {CITIES.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>
                      {passErrors.to && (
                        <div className="er" id="pass-to-error">
                          {passErrors.to}
                        </div>
                      )}
                    </div>

                    <div className="estimate-field">
                      <label htmlFor="pass-name">Full name</label>
                      <input
                        id="pass-name"
                        type="text"
                        autoComplete="name"
                        placeholder="e.g. Ravi Kumar"
                        value={passName}
                        className={passErrors.name ? "bad" : undefined}
                        aria-invalid={Boolean(passErrors.name)}
                        aria-describedby={
                          passErrors.name ? "pass-name-error" : undefined
                        }
                        onChange={(e) =>
                          updatePassField("name", e.target.value, setPassName)
                        }
                      />
                      {passErrors.name && (
                        <div className="er" id="pass-name-error">
                          {passErrors.name}
                        </div>
                      )}
                    </div>

                    <div className="estimate-field">
                      <label htmlFor="pass-email">Email (optional)</label>
                      <input
                        id="pass-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={passEmail}
                        className={passErrors.email ? "bad" : undefined}
                        aria-invalid={Boolean(passErrors.email)}
                        aria-describedby={
                          passErrors.email ? "pass-email-error" : undefined
                        }
                        onChange={(e) =>
                          updatePassField("email", e.target.value, setPassEmail)
                        }
                      />
                      {passErrors.email && (
                        <div className="er" id="pass-email-error">
                          {passErrors.email}
                        </div>
                      )}
                    </div>

                    <div className="estimate-field estimate-field-wide">
                      <label htmlFor="pass-phone">Mobile number</label>
                      <input
                        id="pass-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={14}
                        placeholder="10-digit number"
                        value={passPhone}
                        className={passErrors.phone ? "bad" : undefined}
                        aria-invalid={Boolean(passErrors.phone)}
                        aria-describedby={
                          passErrors.phone ? "pass-phone-error" : undefined
                        }
                        onChange={(e) =>
                          updatePassField("phone", e.target.value, setPassPhone)
                        }
                      />
                      {passErrors.phone && (
                        <div className="er" id="pass-phone-error">
                          {passErrors.phone}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="estimate-actions">
                    <button type="submit" className="b o">
                      Get free quote
                    </button>
                    <button
                      type="button"
                      className="b l"
                      onClick={() => navigate("/services")}
                    >
                      Explore services
                    </button>
                  </div>
                </form>
              </div>
              <aside className="estimate-pass-stub" aria-label="Move summary">
                <span className="estimate-stub-brand">Naavika movers</span>
                <div className="estimate-stub-row">
                  <span>Moving from</span>
                  <strong>{fromCity || "—"}</strong>
                </div>
                <div className="estimate-stub-row">
                  <span>Moving to</span>
                  <strong>{toCity || "—"}</strong>
                </div>
                <div className="estimate-stub-row estimate-stub-house">
                  <label htmlFor="qs">House size</label>
                  <select
                    id="qs"
                    value={houseType}
                    onChange={(e) =>
                      updatePassField("type", e.target.value, setHouseType)
                    }
                  >
                    {Object.keys(rates).map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="estimate-stub-barcode" aria-hidden="true" />
              </aside>
            </div>
          </div>
        </div>
      </div>

      <section
        className="home-service-marquee"
        data-reveal
        aria-label="Naavika movers moving services"
      >
        <h2 className="home-service-marquee-label">Moving with Naavika movers</h2>
        <div className="home-service-marquee-window">
          <div className="home-service-marquee-track">
            {[0, 1].map((group) => (
              <div
                className="home-service-marquee-group"
                key={group}
                aria-hidden={group > 0}
              >
                {Object.values(SERVICES).map((service) => (
                  <span className="home-service-marquee-item" key={service.slug}>
                    {service.title}
                    <span className="home-service-marquee-dot">✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="home-services-section" aria-labelledby="home-services-title">
        <div className="home-services-heading" data-reveal>
          <div>
            <span className="service-experience-kicker">Moving services</span>
            <h2 className="sec" id="home-services-title">
              Find the right way to move.
            </h2>
          </div>
          <div>
            <p className="mu services-intro-copy">
              Explore home, office, vehicle, packing, storage, and business
              moving services.
            </p>
            <Link className="home-services-all" to="/services">
              View all services
              <UiIcon name="arrowRight" size={15} />
            </Link>
          </div>
        </div>
        <div className="g service-grid" data-reveal-stagger>
          {Object.values(SERVICES).map((service, index) => (
            <ServiceCard
              key={service.slug}
              icon={service.icon}
              title={service.title}
              description={service.description}
              features={service.features}
              audience={service.audience}
              to={`/services/${service.slug}`}
              index={index}
            />
          ))}
        </div>
      </section>

      <h2 className="sec">How it works</h2>
      <div className="how-steps" data-reveal-stagger ref={howStepsRef}>
        {HOW_IT_WORKS_STEPS.map(([title, desc], idx) => (
          <article className="how-step" key={title}>
            <span className="how-step-marker" aria-hidden="true">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <div className="c w how-step-content">
              <span className="tag">Step {idx + 1}</span>
              <h3>{title}</h3>
              <p className="mu">{desc}</p>
            </div>
          </article>
        ))}
      </div>

      <h2 className="sec">Why families and offices pick us</h2>
      <p className="mu home-section-intro" data-reveal>
        Practical details and clear communication can make each stage of a move
        easier to manage.
      </p>
      <div className="benefit-grid" data-reveal-stagger>
        {WHY_CHOOSE_US.map(([icon, title, desc, more]) => (
          <article
            className="c w benefit-card"
            key={title}
            tabIndex={0}
            aria-label={`${title}. ${desc} ${more}`}
          >
            <div className="benefit-card-inner">
              <div className="benefit-card-face benefit-card-front">
                <div className="ic benefit-icon">
                  <UiIcon name={icon} size={22} />
                </div>
                <h3>{title}</h3>
                <p className="mu">{desc}</p>
              </div>
              <div className="benefit-card-face benefit-card-back">
                <span>MORE TO KNOW</span>
                <p>{more}</p>
              </div>
            </div>
          </article>
        ))}
      </div>

      <h2 className="sec">Popular routes</h2>
      <div className="fl" data-reveal>
        {POPULAR_ROUTES.map(([from, to]) => (
          <button
            type="button"
            className="b l s"
            key={`${from}-${to}`}
            onClick={() => handlePopularRoute(from, to)}
          >
            {from} → {to}
          </button>
        ))}
      </div>

      <section
        className="testimonial-section"
        aria-labelledby="testimonial-title"
      >
        <div
          className="testimonial-decoration testimonial-decoration--left"
          aria-hidden="true"
        >
          <DecorativeStar className="testimonial-decor-star--main" />
          <span className="testimonial-decor-sphere testimonial-decor-sphere--blue sphere-one" />
          <span className="testimonial-decor-sphere testimonial-decor-sphere--orange sphere-two" />
          <span className="testimonial-decor-sphere testimonial-decor-sphere--blue sphere-three" />
          <div className="testimonial-decor-rating">
            <span>★★★★★</span>
            <small>Customer reviews</small>
          </div>
        </div>
        <div
          className="testimonial-decoration testimonial-decoration--right"
          aria-hidden="true"
        >
          <span className="testimonial-decor-quote">“</span>
          <DecorativeStar className="testimonial-decor-star--small" />
          <DecorativeStar className="testimonial-decor-star--tiny" />
          <span className="testimonial-decor-orb testimonial-decor-orb--blue" />
          <span className="testimonial-decor-orb testimonial-decor-orb--orange" />
          <div className="testimonial-decor-google">
            <strong>G</strong>
            <span>reviews</span>
          </div>
        </div>
        <div className="testimonial-heading">
          <div>
            <h2 className="sec" id="testimonial-title">
              Customer words
            </h2>
            <p className="mu testimonial-disclaimer">
              The best review is a home that feels like yours.
            </p>
          </div>
        </div>
        <div className="testimonial-summary" data-reveal>
          <span className="testimonial-summary-mark" aria-hidden="true">
            <UiIcon name="star" size={16} />
          </span>
          <strong>Reviews</strong>
        </div>
        <div
          className="testimonial-marquee"
          data-reveal
          role="region"
          aria-label="Customer reviews"
        >
          <div className="testimonial-track">
            <div className="testimonial-group">
              {MOVING_STORIES.map((story) => (
                <ReviewCard story={story} key={story[0]} />
              ))}
            </div>
            <div className="testimonial-group" aria-hidden="true">
              {MOVING_STORIES.map((story) => (
                <ReviewCard story={story} key={`duplicate-${story[0]}`} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <div
        className="hx home-cta"
        data-reveal
        style={{ marginTop: "28px", textAlign: "center" }}
      >
        <h2 style={{ color: "#fff" }}>Ready to plan your move?</h2>
        <Link className="b o" to="/quote">
          Get free quote
        </Link>
      </div>
    </div>
  );
};

export default Home;
