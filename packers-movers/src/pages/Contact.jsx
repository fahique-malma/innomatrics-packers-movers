import React, { useState } from "react";
import UiIcon from "@shared/components/UiIcon";
import AnimatedPageBackdrop from "../components/AnimatedPageBackdrop";
import { useUserApp } from "../context/useUserApp";
import "../styles/contact.css";

const CONTACT_EMAIL = "example@gmail.com";

function Contact() {
  const { phone, showToast } = useUserApp();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [err, setErr] = useState("");

  const handleSend = () => {
    const cleanName = name.trim();
    const cleanContact = contact.trim();
    const cleanMsg = message.trim();

    let msg = "";
    if (cleanName.length < 2) {
      msg = "Enter your name.";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanContact) &&
      !/^[6-9]\d{9}$/.test(cleanContact.replace(/[\s-]/g, ""))
    ) {
      msg = "Enter a valid email or 10-digit mobile number.";
    } else if (cleanMsg.length < 5) {
      msg = "Write a short message (at least 5 characters).";
    }

    if (msg) {
      setErr(msg);
      return;
    }

    setErr("");
    setName("");
    setContact("");
    setMessage("");
    showToast(
      "Your message was checked, but this website is not connected to a message service.",
    );
  };

  return (
    <div className="contact-page">
      <AnimatedPageBackdrop variant="contact" />
      <header className="contact-intro">
        <span className="tag">We’re here to help</span>
        <h1>Let’s plan your move</h1>
        <p className="mu">
          Talk to our team about your route, packing needs, or moving date.
        </p>
      </header>

      <div className="contact-layout">
        <section
          className="c w contact-options"
          aria-labelledby="contact-options-title"
        >
          <h2 id="contact-options-title">Get in touch</h2>
          <p className="mu">
            Choose the channel that works best for you. We’re happy to help
            with your moving questions.
          </p>
          <a
            className="contact-method"
            href={`tel:${phone.replace(/[^\d+]/g, "")}`}
          >
            <span className="ic">
              <UiIcon name="phone" size={19} />
            </span>
            <span>
              <small>Call us</small>
              <strong>{phone}</strong>
            </span>
          </a>
          <a
            className="contact-method"
            href={`https://wa.me/${phone.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
          >
            <span className="ic">
              <UiIcon name="message" size={19} />
            </span>
            <span>
              <small>WhatsApp</small>
              <strong>Chat with our team</strong>
            </span>
          </a>
          <a className="contact-method" href={`mailto:${CONTACT_EMAIL}`}>
            <span className="ic">
              <UiIcon name="mail" size={19} />
            </span>
            <span>
              <small>Email</small>
              <strong>{CONTACT_EMAIL}</strong>
            </span>
          </a>
        </section>

        <form
          className="c w contact-form"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >
          <h2>Send an enquiry</h2>
          <p className="mu">
            Share a few details and we’ll help you work out the next step.
          </p>
          <label htmlFor="cn">Name</label>
          <input
            id="cn"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <label htmlFor="cc">Mobile or email</label>
          <input
            id="cc"
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />

          <label htmlFor="cm">Message</label>
          <textarea
            id="cm"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          {err && (
            <div className="er icon-label">
              <UiIcon name="alert" size={16} />
              {err}
            </div>
          )}

          <button type="submit" className="b o">
            Send message
          </button>
          <p className="mu contact-form-note">
            This form checks your message in the browser; it is not connected
            to email. Please use the contact details to reach us.
          </p>
        </form>
      </div>
    </div>
  );
}

export default Contact;
