import React from "react";
import { Link } from "react-router-dom";
import UiIcon from "../components/UiIcon";
import { SERVICES } from "../data/mockData";

const ServiceDetail = ({ serviceKey }) => {
  const service = SERVICES[serviceKey] || SERVICES.household;

  return (
    <div>
      <h1>{service.title}</h1>
      <div className="c">
        <div className="ic">
          <UiIcon name={service.icon} size={26} />
        </div>
        <p>{service.description}</p>
        <ul>
          {service.features.map((feat) => (
            <li key={feat}>{feat}</li>
          ))}
        </ul>
        <Link className="b o" to="/quote">
          Get a quote
        </Link>
      </div>
    </div>
  );
};

export default ServiceDetail;
