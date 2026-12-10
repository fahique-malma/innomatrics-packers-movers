import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PrototypeBanner from "../components/PrototypeBanner";
import ServiceCard from "../components/ServiceCard";
import { useApp } from "../context/useApp";
import { CITIES, SERVICES } from "../data/mockData";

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
  ["🛡️", "Insured transit", "Optional cover for your goods."],
  ["📸", "Photo-verified inventory", "Fewer surprises on moving day."],
  ["🧰", "Trained packing crew", "Proper materials for every item."],
  ["📍", "Live shipment tracking", "Always know where your goods are."],
  ["🧾", "GST invoice", "Clear, itemised billing."],
  ["☎️", "Dedicated coordinator", "One contact from start to finish."],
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

const Home = () => {
  const navigate = useNavigate();
  const { rates, quote, applyQuickEstimate } = useApp();

  const [houseType, setHouseType] = useState(quote.type || "2 BHK");
  const [fromCity, setFromCity] = useState(quote.from || "");
  const [toCity, setToCity] = useState(quote.to || "");

  const handleQuickEstimate = () => {
    applyQuickEstimate({ houseType, fromCity, toCity });
    navigate("/quote");
  };

  const handlePopularRoute = (from, to) => {
    applyQuickEstimate({ houseType, fromCity: from, toCity: to });
    navigate("/quote");
  };

  return (
    <div>
      <div className="hx">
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
              <span>✓ Insured transit</span>
              <span>✓ GST invoice</span>
              <span>✓ Trained crew</span>
              <span>✓ Live tracking</span>
            </div>
          </div>

          <div className="c w">
            <h3>Quick estimate</h3>
            <label htmlFor="qs">House size</label>
            <select
              id="qs"
              value={houseType}
              onChange={(e) => setHouseType(e.target.value)}
            >
              {Object.keys(rates).map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>

            <label htmlFor="qf">Moving from</label>
            <select
              id="qf"
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
            >
              <option value="">Select pickup city</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>

            <label htmlFor="qt">Moving to</label>
            <select
              id="qt"
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
            >
              <option value="">Select destination city</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="b o"
              style={{ width: "100%", marginTop: "14px" }}
              onClick={handleQuickEstimate}
            >
              See approximate price
            </button>
            <p className="mu">Sample pricing. Not a real quote.</p>
          </div>
        </div>
      </div>

      <PrototypeBanner />

      <div className="g st">
        {STATS.map(([val, label]) => (
          <div className="c w" key={label}>
            <div className="est">{val}</div>
            <span className="mu">{label}</span>
          </div>
        ))}
      </div>
      <p className="mu">Figures above are sample content for the prototype.</p>

      <h2 className="sec">Our services</h2>
      <div className="g">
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

      <h2 className="sec">How it works</h2>
      <div className="g">
        {HOW_IT_WORKS_STEPS.map(([title, desc], idx) => (
          <div className="c" key={title}>
            <span className="tag">Step {idx + 1}</span>
            <h3 style={{ marginTop: "8px" }}>{title}</h3>
            <p className="mu">{desc}</p>
          </div>
        ))}
      </div>

      <h2 className="sec">Why families and offices pick us</h2>
      <div className="g">
        {WHY_CHOOSE_US.map(([icon, title, desc]) => (
          <div className="c w" key={title}>
            <div className="ic">{icon}</div>
            <b>{title}</b>
            <p className="mu">{desc}</p>
          </div>
        ))}
      </div>

      <h2 className="sec">Popular routes</h2>
      <div className="fl">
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

      <h2 className="sec">
        Customer words <span className="tag">Sample content</span>
      </h2>
      <div className="g">
        {TESTIMONIALS.map(([quoteText, author]) => (
          <div className="c w" key={author}>
            “{quoteText}”
            <p className="mu">{author}</p>
          </div>
        ))}
      </div>

      <h2 className="sec">Common questions</h2>
      {FAQS.map(([question, answer]) => (
        <details className="c w" style={{ margin: "8px 0" }} key={question}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            {question}
          </summary>
          <p className="mu">{answer} (Sample answer)</p>
        </details>
      ))}

      <div className="hx" style={{ marginTop: "28px", textAlign: "center" }}>
        <h2 style={{ color: "#fff" }}>Ready to plan your move?</h2>
        <Link className="b o" to="/quote">
          Get free quote
        </Link>
      </div>
    </div>
  );
};

export default Home;
