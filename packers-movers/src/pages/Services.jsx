import React from "react";
import ServiceCard from "../components/ServiceCard";
import { SERVICES } from "../data/mockData";

const Services = () => {
  return (
    <div className="services-page">
      <div className="services-page-intro">
        <span className="tag">Moving services</span>
        <h1>Moves made simpler, from start to finish.</h1>
        <p className="mu">
          Explore home, office, vehicle, packing, storage, and international
          moving options. Choose a service to see what is included.
        </p>
      </div>
      <div className="g service-grid">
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
