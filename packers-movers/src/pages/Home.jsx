import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Truck,
} from "lucide-react";
import PrototypeBanner from "../components/PrototypeBanner";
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

const STATS = [
  ["12+", "Years in business"],
  ["8,000+", "Moves completed"],
  ["25", "Cities served"],
  ["4.8/5", "Average rating"],
];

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

const TESTIMONIALS = [
  [
    "Everything arrived intact and we always knew where the truck was.",
    "Sample customer, Bengaluru",
  ],
  [
    "The inventory list made the quote accurate. No last-minute changes.",
    "Sample customer, Pune",
  ],
  [
    "The crew packed our office over a weekend. Monday was normal.",
    "Sample customer, Mumbai",
  ],
];

const FAQS = [
  [
    "Is the online price final?",
    "No. It is an approximate range. Our team verifies your inventory and sends the final quotation.",
  ],
  [
    "Can I track my goods?",
    "Yes. After booking you get a tracking ID to use on the Track shipment page.",
  ],
  [
    "Do you offer insurance?",
    "Optional transit insurance can be added in the quote form.",
  ],
];

const getCityCode = (city) => (city ? city.slice(0, 3).toUpperCase() : "---");

const StatValue = ({ value, active }) => {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (!active) return undefined;

    const numberMatch = value.match(/[\d,]+(?:\.\d+)?/);
    if (!numberMatch) {
      return undefined;
    }

    const target = Number(numberMatch[0].replace(/,/g, ""));
    const decimals = (numberMatch[0].split(".")[1] || "").length;
    const suffix = value.slice(numberMatch.index + numberMatch[0].length);
    const format = (number) =>
      `${number.toLocaleString("en-IN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }

    let frame;
    const start = performance.now();

    const update = (now) => {
      const progress = Math.min((now - start) / 1200, 1);
      const eased = 1 - (1 - progress) ** 3;
      setDisplayValue(format(target * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(update);
      } else {
        setDisplayValue(value);
      }
    };

    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [active, value]);

  return active ? displayValue : value;
};

const Home = () => {
  const navigate = useNavigate();
  const { rates, quote, applyQuickEstimate } = useApp();
  const homeRef = useRef(null);
  const heroRef = useRef(null);
  const estimateCardRef = useRef(null);
  const howStepsRef = useRef(null);
  const scrollProgressRef = useRef(null);
  const scrollTruckRef = useRef(null);

  const [houseType, setHouseType] = useState(quote.type || "2 BHK");
  const [fromCity, setFromCity] = useState(quote.from || "Pune");
  const [toCity, setToCity] = useState(quote.to || "Mumbai");
  const [passName, setPassName] = useState(quote.name || "");
  const [passPhone, setPassPhone] = useState(quote.phone || "");
  const [passEmail, setPassEmail] = useState(quote.email || "");
  const [passErrors, setPassErrors] = useState({});
  const [estimateResult, setEstimateResult] = useState(null);
  const [estimateError, setEstimateError] = useState("");
  const [statsVisible, setStatsVisible] = useState(false);
  const [activeTestimonial, setActiveTestimonial] = useState(0);
  const [pauseTestimonials, setPauseTestimonials] = useState(false);
  const estimateProgress =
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
      "[data-reveal], [data-reveal-stagger] > *, [data-count-reveal]",
    );
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const showAll = () => {
      targets.forEach((target) => target.classList.add("is-visible"));
    };

    if (!window.IntersectionObserver || prefersReducedMotion) {
      showAll();
      if (!prefersReducedMotion) {
        const frame = window.requestAnimationFrame(() => setStatsVisible(true));
        return () => window.cancelAnimationFrame(frame);
      }
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle("is-visible", entry.isIntersecting);
          if (
            entry.isIntersecting &&
            entry.target.hasAttribute("data-count-reveal")
          ) {
            setStatsVisible(true);
          }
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

  useEffect(() => {
    if (
      pauseTestimonials ||
      TESTIMONIALS.length < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setActiveTestimonial((index) => (index + 1) % TESTIMONIALS.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [pauseTestimonials]);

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

  const showTestimonial = (offset) => {
    setActiveTestimonial(
      (index) =>
        (index + offset + TESTIMONIALS.length) % TESTIMONIALS.length,
    );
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
                    <strong>{getCityCode(fromCity)}</strong>
                    <span>{fromCity || "Moving from"}</span>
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
                    <strong>{getCityCode(toCity)}</strong>
                    <span>{toCity || "Moving to"}</span>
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

      <div data-reveal>
        <PrototypeBanner />
      </div>

      <div className="g st" data-count-reveal>
        {STATS.map(([val, label]) => (
          <div className="c w" key={label}>
            <div className="est" aria-label={val}>
              <StatValue value={val} active={statsVisible} />
            </div>
            <span className="mu">{label}</span>
          </div>
        ))}
      </div>
      <p className="mu" data-reveal>
        Figures above are sample content for the prototype.
      </p>

      <h2 className="sec" data-reveal>Our services</h2>
      <div className="g" data-reveal-stagger>
        {Object.values(SERVICES).map((service) => (
          <ServiceCard
            key={service.slug}
            icon={service.icon}
            title={service.title}
            description={service.description}
            to={`/${service.slug}`}
            showLearnMore
            white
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
      <div className="g" data-reveal-stagger>
        {WHY_CHOOSE_US.map(([icon, title, desc]) => (
          <div className="c w" key={title}>
            <div className="ic">
              <UiIcon name={icon} size={24} />
            </div>
            <b>{title}</b>
            <p className="mu">{desc}</p>
          </div>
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

      <h2 className="sec" data-reveal>
        Customer words <span className="tag">Sample content</span>
      </h2>
      <div
        className="testimonial-slider"
        data-reveal
        onMouseEnter={() => setPauseTestimonials(true)}
        onMouseLeave={() => setPauseTestimonials(false)}
        onFocusCapture={() => setPauseTestimonials(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setPauseTestimonials(false);
          }
        }}
      >
        <div className="c w testimonial-card" aria-live="polite">
          <div className="testimonial-stars" aria-label="5 out of 5 stars">
            {Array.from({ length: 5 }, (_, index) => (
              <UiIcon name="star" size={16} key={index} />
            ))}
          </div>
          <blockquote key={activeTestimonial}>
            “{TESTIMONIALS[activeTestimonial][0]}”
          </blockquote>
          <p className="mu">{TESTIMONIALS[activeTestimonial][1]}</p>
        </div>
        <div className="testimonial-controls">
          <button
            type="button"
            className="testimonial-arrow"
            aria-label="Previous testimonial"
            onClick={() => showTestimonial(-1)}
          >
            <ChevronLeft aria-hidden="true" size={20} />
          </button>
          <div className="testimonial-dots" aria-label="Choose a testimonial">
            {TESTIMONIALS.map(([text], index) => (
              <button
                type="button"
                key={text}
                className={`testimonial-dot${
                  index === activeTestimonial ? " active" : ""
                }`}
                aria-label={`Show testimonial ${index + 1}`}
                aria-current={index === activeTestimonial ? "true" : undefined}
                onClick={() => setActiveTestimonial(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="testimonial-arrow"
            aria-label="Next testimonial"
            onClick={() => showTestimonial(1)}
          >
            <ChevronRight aria-hidden="true" size={20} />
          </button>
        </div>
      </div>

      <h2 className="sec" data-reveal>Common questions</h2>
      {FAQS.map(([question, answer]) => (
        <details className="c w home-faq" data-reveal key={question}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            {question}
          </summary>
          <p className="mu">{answer} (Sample answer)</p>
        </details>
      ))}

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
