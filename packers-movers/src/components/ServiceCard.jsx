import React from "react";
import { Link } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
import "../styles/services.css";

const ServiceCard = ({
  icon,
  title,
  description,
  features = [],
  audience = "Moving service",
  to,
  index = 0,
  variant = "standard",
}) => {
  return (
    <Link
      className={`c w service-card service-card--${variant}`}
      to={to}
      style={{ "--service-index": index }}
      aria-label={`View ${title} details`}
    >
      <div className="service-card-top">
        <div className="service-card-icon">
          <UiIcon name={icon} size={21} />
        </div>
        <span className="service-card-index">
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>
      <span className="service-card-audience">{audience}</span>
      <h3>{title}</h3>
      <p className="mu">{description}</p>
      {features.length > 0 && (
        <ul className="service-card-features">
          {features
            .slice(0, variant === "editorial" ? 4 : 3)
            .map((feature) => (
            <li key={feature}>
              <UiIcon name="check" size={14} />
              <span>{feature}</span>
            </li>
            ))}
        </ul>
      )}
      <span className="service-card-link">
        Explore this service
        <UiIcon name="arrowRight" size={15} />
      </span>
    </Link>
  );
};

export default ServiceCard;
