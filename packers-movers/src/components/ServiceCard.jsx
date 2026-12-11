import React from "react";
import { Link } from "react-router-dom";
import UiIcon from "./UiIcon";
import "../styles/services.css";

const ServiceCard = ({ icon, title, description, to }) => {
  return (
    <Link className="c w service-card" to={to}>
      <div className="service-card-icon">
        <UiIcon name={icon} size={21} />
      </div>
      <h3>{title}</h3>
      <p className="mu">{description}</p>
      <span className="service-card-link">
        View details
        <UiIcon name="arrowRight" size={15} />
      </span>
    </Link>
  );
};

export default ServiceCard;
