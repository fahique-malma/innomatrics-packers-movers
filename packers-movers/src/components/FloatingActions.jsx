import React from "react";
import { useApp } from "../context/useApp";

const FloatingActions = () => {
  const { phone } = useApp();
  const telDigits = phone.replace(/[^\d+]/g, "") || "+910000000000";
  const waDigits = phone.replace(/\D/g, "") || "910000000000";

  return (
    <div className="fab">
      <a
        href={`https://wa.me/${waDigits}`}
        style={{ background: "#25d366", color: "#fff" }}
        title="WhatsApp (sample number)"
      >
        💬
      </a>
      <a
        href={`tel:${telDigits}`}
        style={{ background: "var(--btn)", color: "#fff" }}
        title="Call (sample number)"
      >
        📞
      </a>
    </div>
  );
};

export default FloatingActions;
