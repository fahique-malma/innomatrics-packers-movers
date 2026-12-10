import React from "react";
import { Link } from "react-router-dom";
import { SERVICES } from "../data/mockData";

const ServiceDetail = ({ serviceKey }) => {
  const service = SERVICES[serviceKey] || SERVICES.household;

  return (
    <div>
      <h1>{service.title}</h1>
      <div className="c">
        <div className="ic">{service.icon}</div>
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
