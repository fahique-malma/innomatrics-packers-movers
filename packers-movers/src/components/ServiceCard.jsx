import React from "react";
import { Link } from "react-router-dom";
import UiIcon from "./UiIcon";

const ServiceCard = ({ icon, title, description, to, showLearnMore = false, white = false }) => {
  return (
    <Link
      className={`c${white ? " w" : ""}`}
      to={to}
      style={{ display: "block" }}
    >
      <div className="ic">
        <UiIcon name={icon} size={24} />
      </div>
      <h3>{title}</h3>
      <p className="mu">{description}</p>
      {showLearnMore && <b style={{ color: "var(--or)" }}>Learn more</b>}
    </Link>
  );
};

export default ServiceCard;
