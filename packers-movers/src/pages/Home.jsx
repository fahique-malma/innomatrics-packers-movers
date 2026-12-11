import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Truck } from "lucide-react";
import ServiceCard from "../components/ServiceCard";
import UiIcon from "../components/UiIcon";
import { useApp } from "../context/useApp";
import {
  CITIES,
  SERVICES,
  calculateEstimate,
  formatINR,
  validateQuoteStep,
} from "../data/mockData";
import "../styles/home.css";

const HOW_IT_WORKS_STEPS = [
  ["Share details", "Tell us what you are moving."],
  ["See an estimate", "Get an approximate range instantly."],
  ["Confirm quote", "We verify and send a fixed price."],
  ["Move and track", "Follow seven stages to delivery."],
];

const WHY_CHOOSE_US = [
  ["shield", "Insured transit", "Optional cover for your goods."],
  ["camera", "Photo-verified inventory", "Fewer surprises on moving day."],
  ["tools", "Trained packing crew", "Proper materials for every item."],
  ["mapPin", "Live shipment tracking", "Always know where your goods are."],
  ["receipt", "GST invoice", "Clear, itemised billing."],
  ["phone", "Dedicated coordinator", "One contact from start to finish."],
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

const TESTIMONIALS = [
  [
    "Everything arrived intact, and the regular updates made planning easier.",
    "Bengaluru",
  ],
  [
    "The inventory checklist helped us get ready before moving day.",
    "Pune",
  ],
  [
    "Our office move was planned carefully around the team's schedule.",
    "Mumbai · Office move",
  ],
  [
    "The furniture was handled carefully from packing through delivery.",
    "Chennai",
  ],
  [
    "The estimate helped us understand the details before making plans.",
    "Hyderabad",
  ],
  [
    "Knowing what to expect at each step made the move feel simpler.",
    "Delhi",
  ],
];

const getCityCode = (city) => (city ? city.slice(0, 3).toUpperCase() : "---");

const Home = () => {
  const navigate = useNavigate();
  const { rates, quote, applyQuickEstimate } = useApp();
  const homeRef = useRef(null);
  const heroRef = useRef(null);
  const estimateCardRef = useRef(null);
  const howStepsRef = useRef(null);
  const testimonialTrackRef = useRef(null);
  const scrollProgressRef = useRef(null);
  const scrollTruckRef = useRef(null);

  const [houseType, setHouseType] = useState(quote.type || "2 BHK");
  const [fromCity, setFromCity] = useState(quote.from || "");
  const [toCity, setToCity] = useState(quote.to || "");
  const [previewRouteIndex, setPreviewRouteIndex] = useState(0);
  const [passName, setPassName] = useState(quote.name || "");
  const [passPhone, setPassPhone] = useState(quote.phone || "");
  const [passEmail, setPassEmail] = useState(quote.email || "");
  const [passErrors, setPassErrors] = useState({});
  const [estimateResult, setEstimateResult] = useState(null);
  const [estimateError, setEstimateError] = useState("");
  const estimateProgress =
    Number(Boolean(houseType)) +
    Number(Boolean(fromCity)) +
    Number(Boolean(toCity)) +
    Number(Boolean(passName.trim())) +
    Number(Boolean(passPhone.trim()));
  const routeProgress = (Number(Boolean(fromCity)) + Number(Boolean(toCity))) / 2;
  const [sampleFromCity, sampleToCity] =
    ESTIMATE_PREVIEW_ROUTES[previewRouteIndex];
  const previewFromCity = fromCity || sampleFromCity;
  const previewToCity = toCity || sampleToCity;

  useEffect(() => {
    if (
      (fromCity && toCity) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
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

  useEffect(() => {
    const root = homeRef.current;
    if (!root) return undefined;

    const targets = root.querySelectorAll(
      "[data-reveal], [data-reveal-stagger] > *",
    );
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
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
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const updateScrollMotion = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const scrollRange = Math.max(
          document.documentElement.scrollHeight - window.innerHeight,
          1,
        );
        const progress = Math.min(window.scrollY / scrollRange, 1);
        const viewportWidth = document.documentElement.clientWidth;
        const fill = scrollProgressRef.current;
        const truck = scrollTruckRef.current;
        const hero = heroRef.current;
        const howSteps = howStepsRef.current;

        if (fill) fill.style.transform = `scaleX(${progress})`;
        if (truck) {
          truck.style.left = `${11 + progress * (viewportWidth - 22)}px`;
        }
        if (hero && !prefersReducedMotion) {
          hero.style.setProperty(
            "--hero-drift",
            `${Math.min(window.scrollY * 0.08, 36)}px`,
          );
        }
        if (howSteps && !prefersReducedMotion) {
          const bounds = howSteps.getBoundingClientRect();
          const lineHeight = Math.max(howSteps.offsetHeight - 48, 0);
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
          howSteps.style.setProperty(
            "--how-progress",
            `${lineHeight * lineProgress}px`,
          );
        }
      });
    };

    updateScrollMotion();
    window.addEventListener("scroll", updateScrollMotion, { passive: true });
    window.addEventListener("resize", updateScrollMotion, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateScrollMotion);
      window.removeEventListener("resize", updateScrollMotion);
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
    setEstimateResult(null);
    setEstimateError("");
  };

  const handleQuickEstimate = () => {
    if (!fromCity || !toCity) {
      setEstimateResult(null);
      setEstimateError("Select both cities to see an estimate.");
      return;
    }

    setEstimateError("");
    setEstimateResult(
      calculateEstimate({ houseType, fromCity, toCity, rates }),
    );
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

    if (!fromCity) errors.from = "Choose a pickup city.";
    if (!toCity) errors.to = "Choose a destination city.";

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

  const scrollTestimonials = (direction) => {
    const track = testimonialTrackRef.current;
    const firstCard = track?.firstElementChild;
    if (!track || !firstCard) return;

    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 14;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";

    track.scrollBy({
      left: direction * (firstCard.getBoundingClientRect().width + gap),
      behavior,
    });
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
      <div className="home-scroll-progress" aria-hidden="true">
        <span className="home-scroll-progress-fill" ref={scrollProgressRef} />
        <span className="home-scroll-truck" ref={scrollTruckRef}>
          <Truck size={15} strokeWidth={2.2} />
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
          </svg>
          <span className="home-hero-route-traveler">
            <Truck size={14} strokeWidth={2.5} />
          </span>
        </div>
        <div className="hg">
          <div className="hl">
            <span className="tag">Sample brand</span>
            <h1 style={{ marginTop: "12px" }}>
              Move across India with a crew you can trust
            </h1>
            <p>
              Careful packing, insured transit and live tracking for homes,
              offices and vehicles. Get an approximate price in two minutes.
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
                Live tracking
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
                      Moving pass · free quote
                    </span>
                    <h3>Quick estimate</h3>
                  </div>
                  <span className="estimate-card-icon" aria-hidden="true">
                    <Truck size={19} />
                  </span>
                </div>
                <div
                  className="estimate-progress"
                  role="progressbar"
                  aria-label="Estimate details"
                  aria-valuemin={0}
                  aria-valuemax={5}
                  aria-valuenow={estimateProgress}
                >
                  <span
                    style={{ width: `${(estimateProgress / 5) * 100}%` }}
                  />
                </div>
                <div
                  className={`estimate-route${routeProgress === 1 ? " complete" : ""}`}
                  aria-hidden="true"
                >
                  <div className="estimate-route-stop">
                    <strong
                      key={`from-code-${previewFromCity}`}
                    >
                      {getCityCode(previewFromCity)}
                    </strong>
                    <span key={`from-label-${previewFromCity}`}>
                      {previewFromCity || "Moving from"}
                    </span>
                  </div>
                  <span className="estimate-route-line">
                    <span
                      className="estimate-route-fill"
                      style={{ transform: `scaleX(${routeProgress})` }}
                    />
                    <span
                      className="estimate-route-truck"
                      style={{ left: `${10 + routeProgress * 80}%` }}
                    >
                      <Truck size={16} />
                    </span>
                  </span>
                  <div className="estimate-route-stop estimate-route-stop-end">
                    <strong
                      key={`to-code-${previewToCity}`}
                    >
                      {getCityCode(previewToCity)}
                    </strong>
                    <span key={`to-label-${previewToCity}`}>
                      {previewToCity || "Moving to"}
                    </span>
                  </div>
                </div>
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
                  {estimateError && (
                    <div className="er estimate-error" role="alert">
                      {estimateError}
                    </div>
                  )}
                  <div className="estimate-actions">
                    <button type="submit" className="b o">
                      Get free quote
                    </button>
                    <button
                      type="button"
                      className="b l"
                      onClick={handleQuickEstimate}
                    >
                      See approximate price
                    </button>
                  </div>
                  {estimateResult && (
                    <div className="estimate-result" role="status">
                      <span>Approximate estimate</span>
                      <strong>
                        {formatINR(estimateResult.lo)} –{" "}
                        {formatINR(estimateResult.hi)}
                      </strong>
                    </div>
                  )}
                </form>
              </div>
              <aside className="estimate-pass-stub" aria-label="Move summary">
                <span className="estimate-stub-brand">Swift Move</span>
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
            <p className="mu">Sample pricing. Not a real quote.</p>
          </div>
        </div>
      </div>

      <h2 className="sec" data-reveal>
        Our services
      </h2>
      <p className="mu services-intro-copy" data-reveal>
        Explore home, office, vehicle, packing, storage, and business moving
        services.
      </p>
      <div className="g service-grid" data-reveal-stagger>
        {Object.values(SERVICES).map((service) => (
          <ServiceCard
            key={service.slug}
            icon={service.icon}
            title={service.title}
            description={service.description}
            to={`/${service.slug}`}
          />
        ))}
      </div>

      <h2 className="sec" data-reveal>How it works</h2>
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

      <h2 className="sec" data-reveal>Why families and offices pick us</h2>
      <div className="benefit-grid" data-reveal-stagger>
        {WHY_CHOOSE_US.map(([icon, title, desc]) => (
          <article className="c w benefit-card" key={title}>
            <div className="ic benefit-icon">
              <UiIcon name={icon} size={22} />
            </div>
            <h3>{title}</h3>
            <p className="mu">{desc}</p>
          </article>
        ))}
      </div>

      <h2 className="sec" data-reveal>Popular routes</h2>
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
        <div className="testimonial-heading">
          <h2 className="sec" id="testimonial-title" data-reveal>
            Customer words <span className="tag">Sample content</span>
          </h2>
          <div className="testimonial-controls" aria-label="Review carousel controls">
            <button
              type="button"
              className="testimonial-control"
              aria-label="Show previous customer reviews"
              aria-controls="testimonial-track"
              onClick={() => scrollTestimonials(-1)}
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="testimonial-control"
              aria-label="Show next customer reviews"
              aria-controls="testimonial-track"
              onClick={() => scrollTestimonials(1)}
            >
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          className="testimonial-grid"
          data-reveal
          id="testimonial-track"
          ref={testimonialTrackRef}
          role="region"
          aria-label="Customer reviews"
          tabIndex={0}
        >
          {TESTIMONIALS.map(([text, location]) => (
            <article className="c w testimonial-card" key={text}>
              <div
                className="testimonial-stars"
                role="img"
                aria-label="5 out of 5 stars"
              >
                {Array.from({ length: 5 }, (_, index) => (
                  <UiIcon name="star" size={15} key={index} />
                ))}
              </div>
              <blockquote>“{text}”</blockquote>
              <p className="testimonial-author">
                <strong>Sample customer</strong>
                <span>{location} · Sample review</span>
              </p>
            </article>
          ))}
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
