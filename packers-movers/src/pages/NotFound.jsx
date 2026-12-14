import React from "react";
import { Link } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";

const NotFound = () => (
  <div className="service-not-found">
    <span className="service-not-found-number">404</span>
    <div>
      <span className="service-experience-kicker">Page not found</span>
      <h1>That route does not exist.</h1>
      <p>
        The page you requested could not be found. Return to the services page
        or continue to the homepage.
      </p>
      <div className="service-not-found-actions">
        <Link className="service-cta-button primary" to="/services">
          Explore services
          <UiIcon name="arrowRight" size={16} />
        </Link>
        <Link className="service-cta-button" to="/">
          Go to homepage
        </Link>
      </div>
    </div>
  </div>
);

export default NotFound;
