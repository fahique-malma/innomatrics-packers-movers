import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  Phone,
  Truck,
} from "lucide-react";
import { useUserApp } from "../context/useUserApp";
import "../styles/footer.css";

const COMPANY_LINKS = [
  { label: "About us", to: "/about" },
  { label: "Services", to: "/services" },
  { label: "Household moving", to: "/services/household" },
  { label: "Office relocation", to: "/services/office" },
  { label: "Vehicle transport", to: "/services/vehicle" },
  { label: "How it works", to: "/works" },
  { label: "Request a quote", to: "/quote" },
  { label: "Track a shipment", to: "/track" },
  { label: "Contact us", to: "/contact" },
];

const CURRENT_YEAR = new Date().getFullYear();

function Footer() {
  const { brand, phone } = useUserApp();
  const telDigits = phone.replace(/[^\d+]/g, "");
  const whatsappDigits = phone.replace(/\D/g, "");

  return (
    <>
      <section className="footer-cta" aria-labelledby="footer-cta-title">
        <div className="footer-cta-content">
          <span className="footer-cta-kicker">
            <MapPin size={15} aria-hidden="true" />
            A smoother move starts here
          </span>
          <h2 id="footer-cta-title">Your next chapter is one move away.</h2>
          <p>
            Planning a move? Request a quote or get in touch with the {brand}{" "}
            team.
          </p>
          <div className="footer-cta-actions">
            <Link to="/quote" className="footer-cta-button primary">
              Get a free quote
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <a href={`tel:${telDigits}`} className="footer-cta-button">
              <Phone size={15} aria-hidden="true" />
              Call us
            </a>
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="footer-cta-button"
            >
              <MessageCircle size={15} aria-hidden="true" />
              WhatsApp
            </a>
          </div>
        </div>
        <div className="footer-cta-road" aria-hidden="true">
          <span className="footer-cta-road-line" />
          <span className="footer-cta-truck">
            <Truck size={58} strokeWidth={1.7} />
          </span>
        </div>
      </section>

      <footer className="site-footer">
        <div className="site-footer-content">
          <div className="site-footer-main">
            <div className="site-footer-brand">
              <Link to="/" className="site-footer-logo" aria-label={`${brand} home`}>
                <img src="/naavika-movers-logo.jpeg" alt={`${brand} – Packers and Movers logo`} />
              </Link>
              <span className="site-footer-tagline">PACKERS &amp; MOVERS</span>
              <p>
                Plan your home, office, or vehicle move with helpful guidance
                from {brand}.
              </p>
            </div>

            <nav className="site-footer-links" aria-label="Company links">
              <h2>Company</h2>
              <ul>
                {COMPANY_LINKS.map(({ label, to }) => (
                  <li key={to}>
                    <Link to={to}>{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="site-footer-contact">
              <h2>Contact</h2>
              <a href={`tel:${telDigits}`}>
                <Phone size={15} aria-hidden="true" />
                <span>{phone}</span>
              </a>
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={15} aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
              <p>Serving moves across India</p>
            </div>
          </div>

        </div>
      </footer>

      <aside className="footer-legal-bar" aria-label="Copyright and safety notice">
        <div className="footer-legal-content">
          <span>&copy; {CURRENT_YEAR} {brand}. All rights reserved by innomatrics technologies.</span>
          <p>
            Verify service details and payment information directly with the
            Naavika movers team.
          </p>
          <div className="footer-legal-links">
            <Link to="/contact">Get in touch</Link>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <Link to="/privacy">Privacy Policy</Link>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Footer;
