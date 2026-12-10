import React, { useEffect } from "react";
import { useApp } from "../context/useApp";

const ConfirmModal = () => {
  const { modal, closeConfirm } = useApp();

  useEffect(() => {
    if (!modal) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeConfirm();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modal, closeConfirm]);

  if (!modal) return null;

  return (
    <div
      id="mdl"
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        background: "#0008",
        zIndex: 40,
        display: "grid",
        placeItems: "center",
        padding: "16px",
      }}
    >
      <div className="c w" style={{ maxWidth: "420px", width: "100%" }}>
        <h3>{modal.title}</h3>
        <p>{modal.body}</p>
        <p className="mu">
          Prototype: changes stay in this browser and are not sent to anyone.
          Enquiries and customer records are saved locally; other demo records
          may reset when this tab is refreshed.
        </p>
        <button
          type="button"
          className="b o"
          autoFocus
          onClick={() => {
            const fn = modal.onConfirm;
            closeConfirm();
            fn?.();
          }}
        >
          {modal.okLabel}
        </button>
        <button type="button" className="b l" onClick={closeConfirm}>
          Cancel
        </button>
      </div>
    </div>
  );
};

export default ConfirmModal;
