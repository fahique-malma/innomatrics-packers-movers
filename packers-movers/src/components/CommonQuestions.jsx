import React from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import "../styles/common-questions.css";

const QUESTIONS = [
  [
    "How do I receive a quotation?",
    "Share your route, moving date, and inventory in the quote form. Our team reviews your requirements and follows up about the services for your move.",
  ],
  [
    "How early should I book?",
    "Availability depends on your route and preferred date. This prototype does not check live availability or create bookings.",
  ],
  [
    "Is my furniture insured?",
    "Transit insurance is shown as an optional sample add-on. Confirm coverage and terms with your moving provider before booking.",
  ],
  [
    "Do you move vehicles too?",
    "Vehicle transportation is one of the services shown in this prototype. Visit the vehicle service page to learn more.",
  ],
  [
    "Can you move our office without downtime?",
    "Office moves can be planned to reduce disruption, but actual timing depends on your requirements and the moving provider.",
  ],
  [
    "What documents do I need for a move?",
    "Requirements can vary by route and service. This prototype does not verify or collect moving documents, so confirm requirements with your provider.",
  ],
];

function CommonQuestions() {
  return (
    <section
      className="common-questions"
      aria-labelledby="common-questions-title"
    >
      <div className="common-questions-inner">
        <div className="common-questions-intro">
          <span className="common-questions-tag">Moving, made clearer</span>
          <h2 id="common-questions-title">
            A few answers before you move.
          </h2>
          <p>
            Find practical details about planning your move, choosing support,
            and preparing for moving day.
          </p>
          <Link to="/quote" className="b o common-questions-cta">
            Plan your move
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className="common-questions-content">
          <span className="common-questions-kicker">FAQ</span>
          <div className="common-questions-list">
            {QUESTIONS.map(([question, answer], index) => (
              <details className="common-question" key={question}>
                <summary>
                  <span className="common-question-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="common-question-title">{question}</span>
                  <span className="common-question-toggle" aria-hidden="true" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default CommonQuestions;
