import React from "react";
import { useUserApp } from "../context/useUserApp";
import QuoteForm from "../features/quote/QuoteForm";
import AnimatedPageBackdrop from "../components/AnimatedPageBackdrop";

const Quote = () => {
  const { quote } = useUserApp();

  return (
    <div className="quote-page">
      <AnimatedPageBackdrop variant="quote" />
      <h1>{quote.sent ? "Enquiry received" : "Request a quote"}</h1>
      <QuoteForm />
    </div>
  );
};

export default Quote;
