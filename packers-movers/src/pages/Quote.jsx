import React from "react";
import PrototypeBanner from "../components/PrototypeBanner";
import { useApp } from "../context/useApp";
import QuoteForm from "../features/quote/QuoteForm";

const Quote = () => {
  const { quote } = useApp();

  return (
    <div className="quote-page">
      <h1>{quote.sent ? "Enquiry received" : "Request a quote"}</h1>
      <PrototypeBanner />
      <QuoteForm />
    </div>
  );
};

export default Quote;
