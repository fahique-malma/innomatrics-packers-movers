import React from "react";
import { Link } from "react-router-dom";
import ServiceCard from "../components/ServiceCard";
import { SERVICES } from "@shared/data/mockData";
import { SERVICE_DETAILS } from "../data/serviceDetails";
import UiIcon from "@shared/components/UiIcon";
import AnimatedPageBackdrop from "../components/AnimatedPageBackdrop";

const Services = () => {
  const services = Object.entries(SERVICES);

  return (
    <div className="services-page">
      <AnimatedPageBackdrop variant="services" />
      <header className="services-hero services-experience-reveal">
        <div className="services-hero-copy">
          <span className="service-experience-kicker">Moving services</span>
          <h1>
            Every move has a
            <span> different rhythm.</span>
          </h1>
          <p className="mu">
            From a single room to a cross-border relocation, explore services
            shaped around your belongings, route, timing, and access.
          </p>
          <Link className="service-cta-button primary" to="/quote">
            Plan my move
            <UiIcon name="arrowRight" size={16} />
          </Link>
        </div>
        <div className="services-hero-art" aria-hidden="true">
          <span className="services-hero-word">MOVE</span>
          <span className="services-orbit services-orbit-one" />
          <span className="services-orbit services-orbit-two" />
          <span className="services-hero-dot" />
        </div>
      </header>

      <nav className="services-discovery-nav services-experience-reveal" aria-label="Service categories">
        <span>Browse by need</span>
        <div>
          {services.map(([key, service]) => (
            <a key={key} href={`#service-${service.slug}`}>
              {SERVICE_DETAILS[key].category}
            </a>
          ))}
        </div>
      </nav>

      <section className="services-discovery" aria-labelledby="services-discovery-title">
        <div className="services-section-heading services-experience-reveal">
          <span className="service-experience-kicker">Choose your move</span>
          <h2 id="services-discovery-title">A service for every kind of transition.</h2>
          <p>
            Open a service to understand who it is for, what it includes, and
            how the move is coordinated.
          </p>
        </div>

        <div className="services-editorial-grid">
          {services.map(([key, service], index) => (
            <div
              className="services-editorial-item services-experience-reveal"
              id={`service-${service.slug}`}
              key={service.slug}
            >
              <span className="services-editorial-label">
                {SERVICE_DETAILS[key].category}
              </span>
              <ServiceCard
                icon={service.icon}
                title={service.title}
                description={service.description}
                features={service.features}
                audience={service.audience}
                to={`/services/${service.slug}`}
                index={index}
                variant="editorial"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="services-closing services-experience-reveal">
        <div>
          <span className="service-experience-kicker">Not sure where to start?</span>
          <h2>Tell us what is moving. We will help shape the plan.</h2>
        </div>
        <Link className="service-cta-button primary" to="/quote">
          Get a free quote
          <UiIcon name="arrowRight" size={16} />
        </Link>
      </section>
    </div>
  );
};

export default Services;
