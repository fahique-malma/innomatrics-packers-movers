import React, { useState } from "react";
import PrototypeBanner from "../components/PrototypeBanner";
import { useApp } from "../context/useApp";

function Contact() {
  const { phone, showToast } = useApp();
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
    showToast("Demo only: your message was checked but not sent or saved.");
  };

  return (
    <div>
      <h1>Contact us</h1>
      <PrototypeBanner />

      <div className="g">
        <div className="c">
          <p>📞 {phone} (sample number)</p>
          <p>💬 WhatsApp button at bottom right (sample number)</p>
          <p>✉️ hello@example.com (sample)</p>
        </div>

        <div className="c w">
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

          {err && <div className="er">⚠ {err}</div>}

          <button type="button" className="b o" onClick={handleSend}>
            Send message (demo)
          </button>
          <p className="mu">Prototype: messages are not sent or stored.</p>
        </div>
      </div>
    </div>
  );
}

export default Contact;
