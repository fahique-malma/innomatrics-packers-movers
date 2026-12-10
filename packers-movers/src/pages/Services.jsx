import React from "react";
import ServiceCard from "../components/ServiceCard";
import { SERVICES } from "../data/mockData";

const Services = () => {
  return (
    <div>
      <h1>Services</h1>
      <div className="g">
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
    </div>
  );
};

export default Services;
