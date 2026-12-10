import React from "react";
import PrototypeBanner from "../components/PrototypeBanner";
import { useApp } from "../context/useApp";

const ABOUT_STATS = [
  ["12+", "Sample: years of experience"],
  ["8,000+", "Sample: moves completed"],
  ["25", "Sample: cities served"],
];

function About() {
  const { brand } = useApp();

  return (
    <div>
      <h1>About {brand}</h1>
      <PrototypeBanner />
      <p>
        {brand} is a sample company name. Replace this page with your own story,
        years in business, fleet size and licences.
      </p>
      <div className="g">
        {ABOUT_STATS.map(([val, label]) => (
          <div className="c" key={label}>
            <div className="est">{val}</div>
            <p className="mu">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default About;
