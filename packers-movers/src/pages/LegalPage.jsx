import React from "react";
import { useUserApp } from "../context/useUserApp";

const LEGAL_COPY = {
  terms: {
    title: "Terms & Conditions",
    intro:
      "These prototype terms explain how the Naavika Movers demo website may be used.",
    paragraphs: [
      "The website presents sample moving services, quotations, customer records, and shipment information. It is not a live booking or payment service.",
      "Prices, availability, coverage, and service details shown here are illustrative. Confirm every service, charge, policy, and payment instruction directly with your moving provider.",
      "Do not enter sensitive personal, payment, or identity information into this prototype.",
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro:
      "This prototype stores selected demo information only in your browser.",
    paragraphs: [
      "Customer details, enquiries, settings, bookings, and shipment updates may be saved to local storage for demonstration purposes.",
      "This website does not send form submissions to a server or use them to provide a real moving service.",
      "Clear this site's browser storage at any time to remove locally stored demo records.",
    ],
  },
};

const LegalPage = ({ pageKey }) => {
  const { brand } = useUserApp();
  const copy = LEGAL_COPY[pageKey] || LEGAL_COPY.terms;

  return (
    <div className="legal-page">
      <section className="c w">
        <span className="tag">Prototype information</span>
        <h1>{copy.title}</h1>
        <p>{copy.intro}</p>
        {copy.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p className="mu">
          {brand} is a demonstration website. Contact the moving team directly
          before making a booking or payment.
        </p>
      </section>
    </div>
  );
};

export default LegalPage;
