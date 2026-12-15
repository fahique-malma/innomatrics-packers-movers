import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import UiIcon from "@shared/components/UiIcon";
import { useUserApp } from "../context/useUserApp";
import { getApiErrorMessage } from "@shared/services/api";
import { normalizePhone10 } from "@shared/data/mockData";

const AuthForm = ({ initialMode = "in", onClose }) => {
  const navigate = useNavigate();
  const { loginCustomer, registerCustomer } = useUserApp();
  const [mode, setMode] = useState(initialMode);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [signupForm, setSignupForm] = useState({
    name: "",
    phone: "",
    email: "",
  });
  const [err, setErr] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErr("");
    setFieldErrors({});
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setErr("");
    setFieldErrors({});
    if (mode === "in") {
      const value = identifier.trim();
      const isEmail = value.includes("@");
      if (
        !value ||
        (isEmail
          ? !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
          : normalizePhone10(value).length !== 10)
      ) {
        setErr("Enter a valid registered mobile number or email address.");
        return;
      }
      if (password.length < 8 || password.length > 72) {
        setErr("Enter your password (8-72 characters).");
        return;
      }
    } else {
      const name = signupForm.name.trim();
      const phone = normalizePhone10(signupForm.phone);
      const email = signupForm.email.trim().toLowerCase();
      const errors = {};
      if (!/^[\p{L}][\p{L} .'’-]{1,59}$/u.test(name)) {
        errors.name = "Enter your full name (at least 2 characters).";
      }
      if (!/^[6-9]\d{9}$/.test(phone)) {
        errors.phone = "Enter a valid 10-digit Indian mobile number.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        errors.email = "Enter a valid email address.";
      }
      if (password.length < 8 || password.length > 72) {
        errors.password = "Password must be 8-72 characters.";
      }
      setFieldErrors(errors);
      if (Object.keys(errors).length) {
        setErr("Please fix the highlighted fields.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "in") {
        await loginCustomer({
          identifier: identifier.trim(),
          password,
        });
      } else {
        await registerCustomer({
          name: signupForm.name.trim(),
          phone: normalizePhone10(signupForm.phone),
          email: signupForm.email.trim(),
          password,
        });
      }
      onClose?.();
      navigate("/dashboard");
    } catch (error) {
      setErr(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="c w auth-card">
      <div className="auth-card-head">
        <div>
          <button
            type="button"
            className={`b s ${mode === "in" ? "" : "l"}`}
            onClick={() => switchMode("in")}
          >
            Log in
          </button>
          <button
            type="button"
            className={`b s ${mode === "up" ? "" : "l"}`}
            onClick={() => switchMode("up")}
          >
            Sign up
          </button>
        </div>
        {onClose && (
          <button
            type="button"
            className="auth-close"
            aria-label="Close popup"
            onClick={onClose}
          >
            ✕
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        {mode === "in" ? (
          <>
            <h3>Log in to your account</h3>
            <label htmlFor="user-login-id">Mobile number or email</label>
            <input
              id="user-login-id"
              type="text"
              autoComplete="username"
              placeholder="Mobile number or name@example.com"
              value={identifier}
              onChange={(event) => {
                setIdentifier(event.target.value);
                setErr("");
              }}
            />
          </>
        ) : (
          <>
            <h3>Create your account</h3>
            <label htmlFor="user-signup-name">Full name</label>
            <input
              id="user-signup-name"
              type="text"
              autoComplete="name"
              className={fieldErrors.name ? "bad" : undefined}
              placeholder="e.g. Ravi Kumar"
              value={signupForm.name}
              onChange={(event) =>
                setSignupForm((previous) => ({
                  ...previous,
                  name: event.target.value,
                }))
              }
            />
            {fieldErrors.name && <div className="er">{fieldErrors.name}</div>}

            <label htmlFor="user-signup-phone">Mobile number</label>
            <input
              id="user-signup-phone"
              type="tel"
              autoComplete="tel"
              className={fieldErrors.phone ? "bad" : undefined}
              placeholder="10-digit number"
              value={signupForm.phone}
              onChange={(event) =>
                setSignupForm((previous) => ({
                  ...previous,
                  phone: event.target.value,
                }))
              }
            />
            {fieldErrors.phone && <div className="er">{fieldErrors.phone}</div>}

            <label htmlFor="user-signup-email">Email</label>
            <input
              id="user-signup-email"
              type="email"
              autoComplete="email"
              className={fieldErrors.email ? "bad" : undefined}
              placeholder="you@example.com"
              value={signupForm.email}
              onChange={(event) =>
                setSignupForm((previous) => ({
                  ...previous,
                  email: event.target.value,
                }))
              }
            />
            {fieldErrors.email && <div className="er">{fieldErrors.email}</div>}
          </>
        )}

        <label htmlFor="user-password">Password</label>
        <input
          id="user-password"
          type="password"
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          className={fieldErrors.password ? "bad" : undefined}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErr("");
          }}
        />
        {fieldErrors.password && (
          <div className="er">{fieldErrors.password}</div>
        )}
        {err && (
          <div className="er icon-label" role="alert">
            <UiIcon name="alert" size={16} />
            {err}
          </div>
        )}
        <button
          type="submit"
          className="b o"
          style={{ marginTop: "10px" }}
          disabled={submitting}
        >
          {submitting
            ? "Please wait..."
            : mode === "in"
              ? "Log in"
              : "Create account"}
        </button>
      </form>

      <p className="mu" style={{ marginBottom: 0 }}>
        Your password is used only for secure authentication and is never saved
        in this browser.
      </p>
    </div>
  );
};

export default AuthForm;
