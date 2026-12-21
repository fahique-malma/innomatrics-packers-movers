import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminApp } from "../context/useAdminApp";

const AdminLoginForm = () => {
  const navigate = useNavigate();
  const { completeAdminLogin } = useAdminApp();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!identifier.trim() || !password) {
      setError("Enter your administrator email or mobile number and password.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await completeAdminLogin({
        identifier: identifier.trim(),
        password,
      });
      navigate("/admin");
    } catch (loginError) {
      setError(loginError.message || "Administrator login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="c w auth-card">
      <div className="auth-card-head">
        <div>
          <button type="button" className="b s">
            Log in
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
          <h3>Log in to your account</h3>
          <label htmlFor="admin-login-id">
            Admin mobile number or registered email
          </label>
          <input
            id="admin-login-id"
            type="text"
            placeholder="99999 00000 or admin@naavikamovers.in"
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
              setError("");
            }}
          />
          <label htmlFor="admin-login-password">Password</label>
          <input
            id="admin-login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
          />
          {error && <div className="er icon-label">{error}</div>}
          <button
            type="submit"
            className="b o"
            style={{ marginTop: "10px" }}
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
      </form>
    </div>
  );
};

export default AdminLoginForm;
