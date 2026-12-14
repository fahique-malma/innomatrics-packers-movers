import React from "react";
import { Link, useParams } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
import { SERVICES } from "@shared/data/mockData";
import { useUserApp } from "../context/useUserApp";
import { SERVICE_DETAILS } from "../data/serviceDetails";
import ServiceCard from "../components/ServiceCard";
import NotFound from "./NotFound";

const ServiceDetail = () => {
  const { serviceSlug } = useParams();
  const { phone } = useUserApp();
  const serviceKey = Object.keys(SERVICES).find(
    (key) => SERVICES[key].slug === serviceSlug,
  );

  if (!serviceKey) return <NotFound />;

  const service = SERVICES[serviceKey];
  const details = SERVICE_DETAILS[serviceKey];
  const serviceNumber = Object.keys(SERVICES).indexOf(serviceKey) + 1;
  const relatedServices = details.related.map((key) => ({
    key,
    ...SERVICES[key],
  }));
  const tel = phone.replace(/[^\d+]/g, "");

  return (
    <article className="service-detail-page">
      <Link className="service-detail-back" to="/services">
        <UiIcon name="arrowLeft" size={15} />
        All services
      </Link>

      <header className="service-detail-hero service-detail-reveal">
        <div className="service-detail-hero-copy">
          <span className="service-experience-kicker">
            {details.category} / {String(serviceNumber).padStart(2, "0")}
          </span>
          <h1>
            {service.title}
            <span className="service-detail-title-accent">
              {details.kicker}
            </span>
          </h1>
          <p>{service.description}</p>
          <div className="service-detail-actions">
            <Link className="service-cta-button primary" to="/quote">
              Get a free quote
              <UiIcon name="arrowRight" size={16} />
            </Link>
            <a className="service-detail-text-link" href="#service-overview">
              Explore the service
              <UiIcon name="arrowRight" size={15} />
            </a>
          </div>
        </div>

        <div className="service-detail-hero-art" aria-hidden="true">
          <span className="service-detail-giant-number">
            {String(serviceNumber).padStart(2, "0")}
          </span>
          <span className="service-detail-orbit" />
          <span className="service-detail-orbit small" />
          <div className="service-detail-icon">
            <UiIcon name={service.icon} size={30} />
          </div>
        </div>
      </header>

      <section
        className="service-detail-overview service-detail-reveal"
        id="service-overview"
      >
        <div className="service-detail-section-number">01</div>
        <div className="service-detail-overview-copy">
          <span className="service-experience-kicker">The service</span>
          <h2>What this move is designed to solve.</h2>
          <p>{details.overview}</p>
        </div>
        <div className="service-detail-overview-notes">
          <div>
            <span>Who needs it</span>
            <p>{details.who}</p>
          </div>
          <div>
            <span>Problems it solves</span>
            <p>{details.problems}</p>
          </div>
        </div>
      </section>

      <section
        className="service-detail-included service-detail-reveal"
        aria-labelledby="service-included-title"
      >
        <div className="service-detail-section-heading">
          <span className="service-detail-section-number">02</span>
          <div>
            <span className="service-experience-kicker">What is included</span>
            <h2 id="service-included-title">Support matched to the move.</h2>
          </div>
        </div>
        <div className="service-detail-feature-grid">
          {details.included.map((feature, index) => (
            <article key={feature}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <UiIcon name="check" size={18} />
              <h3>{feature}</h3>
            </article>
          ))}
        </div>
        <p className="service-detail-footnote">
          Inclusions, timing, and availability depend on the route and
          confirmed quotation.
        </p>
      </section>

      <section
        className="service-detail-process service-detail-reveal"
        aria-labelledby="service-process-title"
      >
        <div className="service-detail-process-heading">
          <span className="service-detail-section-number">03</span>
          <span className="service-experience-kicker">Our process</span>
          <h2 id="service-process-title">From the first detail to handover.</h2>
        </div>
        <div className="service-detail-timeline">
          {details.process.map(([title, description], index) => (
            <article
              className="service-detail-step service-detail-reveal"
              key={title}
            >
              <span className="service-detail-step-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        className="service-detail-advantages service-detail-reveal"
        aria-labelledby="service-advantages-title"
      >
        <div className="service-detail-advantages-heading">
          <span className="service-detail-section-number">04</span>
          <div>
            <span className="service-experience-kicker">Why choose us</span>
            <h2 id="service-advantages-title">Practical advantages, explained.</h2>
          </div>
        </div>
        <div className="service-detail-advantage-grid">
          {details.advantages.map(([title, description], index) => (
            <article key={title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className="service-detail-related service-detail-reveal"
        aria-labelledby="service-related-title"
      >
        <div className="service-detail-section-heading">
          <span className="service-detail-section-number">05</span>
          <div>
            <span className="service-experience-kicker">Related services</span>
            <h2 id="service-related-title">Keep exploring.</h2>
          </div>
        </div>
        <div className="service-detail-related-grid">
          {relatedServices.map((related, index) => (
            <ServiceCard
              key={related.key}
              icon={related.icon}
              title={related.title}
              description={related.description}
              features={related.features}
              audience={related.audience}
              to={`/services/${related.slug}`}
              index={index}
              variant="related"
            />
          ))}
        </div>
      </section>

      <section className="service-detail-enquiry service-detail-reveal">
        <div>
          <span className="service-experience-kicker">Ready when you are</span>
          <h2>Let&apos;s plan your {service.title.toLowerCase()}.</h2>
          <p>Share your route and requirements to begin a tailored quotation.</p>
        </div>
        <div className="service-detail-enquiry-actions">
          <Link className="service-cta-button primary" to="/quote">
            Get a free quote
            <UiIcon name="arrowRight" size={16} />
          </Link>
          <a className="service-detail-call" href={`tel:${tel}`}>
            <UiIcon name="phone" size={16} />
            Call {phone}
          </a>
        </div>
      </section>
    </article>
  );
};

export default ServiceDetail;
