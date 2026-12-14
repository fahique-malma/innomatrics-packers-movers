import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ADMIN_ACCOUNT, normalizePhone10 } from "@shared/data/mockData";
import { useAdminApp } from "../context/useAdminApp";

const AdminLoginForm = () => {
  const navigate = useNavigate();
  const { completeAdminLogin, demoOtp } = useAdminApp();
  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [error, setError] = useState("");

  const handleContinue = () => {
    const value = identifier.trim();
    const isEmail = value.includes("@");
    const normalizedPhone = normalizePhone10(value);
    const matches =
      (isEmail &&
        ADMIN_ACCOUNT.email.toLowerCase() === value.toLowerCase()) ||
      (!isEmail &&
        normalizedPhone.length === 10 &&
        ADMIN_ACCOUNT.phone === normalizedPhone);

    if (!matches) {
      setError("Enter the registered admin mobile number or email.");
      return;
    }

    setError("");
    setStep(2);
  };

  const handleVerify = () => {
    if (otpInput.trim() !== demoOtp) {
      setError("That code is not correct. The demo code is shown below.");
      return;
    }

    completeAdminLogin();
    navigate("/admin");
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

      {step === 2 ? (
        <div>
          <h3>Enter the verification code</h3>
          <p>
            A real system would send a code to <b>{identifier}</b>.{" "}
            <b>Demo code: {demoOtp}</b>. No SMS or email is sent in this
            prototype.
          </p>
          <label htmlFor="admin-login-code">Verification code</label>
          <input
            id="admin-login-code"
            type="text"
            placeholder="6 digits"
            value={otpInput}
            onChange={(event) => {
              setOtpInput(event.target.value);
              setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") handleVerify();
            }}
          />
          {error && <div className="er icon-label">{error}</div>}
          <button type="button" className="b o" onClick={handleVerify}>
            Verify and continue
          </button>
          <button
            type="button"
            className="b l"
            onClick={() => {
              setStep(1);
              setError("");
            }}
          >
            Back
          </button>
        </div>
      ) : (
        <div>
          <h3>Log in to your account</h3>
          <label htmlFor="admin-login-id">
            Admin mobile number or registered email
          </label>
          <input
            id="admin-login-id"
            type="text"
            placeholder="99999 00000 or admin@swiftmove.in"
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
              setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") handleContinue();
            }}
          />
          {error && <div className="er icon-label">{error}</div>}
          <button
            type="button"
            className="b o"
            style={{ marginTop: "10px" }}
            onClick={handleContinue}
          >
            Continue
          </button>
          <p className="mu">
            Sample admin account: mobile <b>99999 00000</b> or email{" "}
            <b>admin@swiftmove.in</b>.
          </p>
        </div>
      )}

      <p className="mu" style={{ marginBottom: 0 }}>
        This is a demo login: there is no password, no real verification and no
        secure storage.
      </p>
    </div>
  );
};

export default AdminLoginForm;
