import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  Phone,
  Truck,
} from "lucide-react";
import { useApp } from "../context/useApp";
import "../styles/footer.css";

const COMPANY_LINKS = [
  { label: "About us", to: "/about" },
  { label: "Services", to: "/services" },
  { label: "Household moving", to: "/household" },
  { label: "Office relocation", to: "/office" },
  { label: "Vehicle transport", to: "/vehicle" },
  { label: "How it works", to: "/works" },
  { label: "Request a quote", to: "/quote" },
  { label: "Track a shipment", to: "/track" },
  { label: "Contact us", to: "/contact" },
];

const CURRENT_YEAR = new Date().getFullYear();

function Footer() {
  const { brand, phone } = useApp();
  const telDigits = phone.replace(/[^\d+]/g, "");
  const whatsappDigits = phone.replace(/\D/g, "");

  return (
    <>
      <section className="footer-cta" aria-labelledby="footer-cta-title">
        <div className="footer-cta-content">
          <MapPin size={25} aria-hidden="true" />
          <h2 id="footer-cta-title">See you at your new address.</h2>
          <p>
            Planning a move? Get a free quote or get in touch with the {brand}{" "}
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
      </section>

      <footer className="site-footer">
        <div className="site-footer-content">
          <div className="site-footer-main">
            <div className="site-footer-brand">
              <Link to="/" className="site-footer-logo" aria-label={`${brand} home`}>
                <span>{brand}</span>
                <Truck size={19} aria-hidden="true" />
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
                <span>{phone} <small>(sample number)</small></span>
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

          <div className="site-footer-bottom">
            <span>
              &copy; {CURRENT_YEAR} {brand}. Prototype.
            </span>
            <Link to="/contact">Get in touch</Link>
          </div>
        </div>
      </footer>
    </>
  );
}

export default Footer;
