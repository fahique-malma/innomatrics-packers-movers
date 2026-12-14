import React, { useEffect } from "react";
import { useUserApp } from "../context/useUserApp";
import AuthForm from "./AuthForm";

const AuthModal = () => {
  const { authModal, closeAuthModal } = useUserApp();

  useEffect(() => {
    if (!authModal) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeAuthModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [authModal, closeAuthModal]);

  if (!authModal) return null;

  return (
    <div
      className="auth-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={authModal === "up" ? "Sign up" : "Log in"}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <AuthForm
        key={authModal}
        initialMode={authModal}
        onClose={closeAuthModal}
      />
    </div>
  );
};

export default AuthModal;
