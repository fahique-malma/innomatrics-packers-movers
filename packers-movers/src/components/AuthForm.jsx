import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import UiIcon from "./UiIcon";
import { useApp } from "../context/useApp";
import { ADMIN_ACCOUNT, normalizePhone10 } from "../data/mockData";

const AuthForm = ({ initialMode = "in", onClose }) => {
  const navigate = useNavigate();
  const { customers, completeDemoLogin, demoOtp } = useApp();

  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [signupForm, setSignupForm] = useState({
    name: "",
    phone: "",
    email: "",
  });
  const [otpInput, setOtpInput] = useState("");
  const [err, setErr] = useState("");
  const [isNewUserPrompt, setIsNewUserPrompt] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [pendingCid, setPendingCid] = useState("");
  const [pendingRole, setPendingRole] = useState("user");
  const [pendingSignup, setPendingSignup] = useState(null);

  const switchMode = (nextMode, prefill = {}) => {
    setMode(nextMode);
    setStep(1);
    setErr("");
    setIsNewUserPrompt(false);
    setFieldErrors({});
    setOtpInput("");
    setPendingCid("");
    setPendingRole("user");
    setPendingSignup(null);
    if (nextMode === "up" && (prefill.phone || prefill.email)) {
      setSignupForm((prev) => ({
        ...prev,
        phone: prefill.phone || prev.phone,
        email: prefill.email || prev.email,
      }));
    }
  };

  const findAccount = (value) => {
    const v = value.trim().toLowerCase();
    if (v.includes("@")) {
      if (ADMIN_ACCOUNT.email.toLowerCase() === v) {
        return { account: ADMIN_ACCOUNT, accountRole: "admin" };
      }
      const user = customers.find((c) => (c.email || "").toLowerCase() === v);
      return user ? { account: user, accountRole: "user" } : null;
    }

    const p = normalizePhone10(v);
    if (p.length !== 10) return null;
    if (ADMIN_ACCOUNT.phone === p) {
      return { account: ADMIN_ACCOUNT, accountRole: "admin" };
    }
    const user = customers.find((c) => normalizePhone10(c.phone) === p);
    return user ? { account: user, accountRole: "user" } : null;
  };

  const handleLoginContinue = () => {
    const v = identifier.trim();
    const isEmail = v.includes("@");
    setIsNewUserPrompt(false);

    if (!v) {
      setErr("Enter your registered mobile number or email.");
      return;
    }
    if (
      isEmail
        ? !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
        : !/^(\+91|91|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ""))
    ) {
      setErr("Enter a valid 10-digit mobile number or an email address.");
      return;
    }

    const found = findAccount(v);
    if (!found) {
      setIsNewUserPrompt(true);
      setErr(
        `No account found for that ${
          isEmail ? "email" : "mobile number"
        }. If you are a new user, please sign up to create an account.`
      );
      return;
    }

    setErr("");
    setPendingCid(found.account.id);
    setPendingRole(found.accountRole);
    setPendingSignup(null);
    setStep(2);
  };

  const handleGoToSignupFromPrompt = () => {
    const v = identifier.trim();
    const isEmail = v.includes("@");
    switchMode("up", {
      email: isEmail ? v : "",
      phone: !isEmail ? normalizePhone10(v) : "",
    });
  };

  const handleSignupContinue = () => {
    const n = signupForm.name.trim();
    const p = signupForm.phone.trim();
    const e = signupForm.email.trim();
    const ph = p
      .replace(/[\s\-()]/g, "")
      .replace(/^(\+91|91|0)(?=\d{10}$)/, "");
    const fe = {};

    if (!/^[\p{L}][\p{L} .'’-]{1,59}$/u.test(n)) {
      fe.sn = "Enter your full name (letters only, at least 2 characters).";
    }
    if (!/^[6-9]\d{9}$/.test(ph)) {
      fe.sp =
        "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.";
    } else if (
      ph === ADMIN_ACCOUNT.phone ||
      customers.some((c) => normalizePhone10(c.phone) === ph)
    ) {
      fe.sp = "This mobile number is already registered. Please log in instead.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) {
      fe.se = "Enter a valid email like name@example.com.";
    } else if (
      e.toLowerCase() === ADMIN_ACCOUNT.email.toLowerCase() ||
      customers.some((c) => (c.email || "").toLowerCase() === e.toLowerCase())
    ) {
      fe.se = "This email is already registered. Please log in instead.";
    }

    setFieldErrors(fe);
    if (Object.keys(fe).length) {
      setErr("Please fix the highlighted fields.");
      return;
    }

    setErr("");
    setPendingSignup({ name: n, phone: ph, email: e });
    setPendingCid("");
    setPendingRole("user");
    setStep(2);
  };

  const handleVerifyOtp = () => {
    if (otpInput.trim() !== demoOtp) {
      setErr(
        "That code is not correct. In this demo the code is shown on screen."
      );
      return;
    }
    setErr("");
    completeDemoLogin({
      cid: pendingCid,
      pendingSignup,
      loginRole: pendingRole,
    });
    onClose?.();
    navigate(pendingRole === "admin" ? "/admin" : "/dashboard");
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

      {step === 2 ? (
        <div>
          <h3>Enter the verification code</h3>
          <p>
            A real system would send a code to{" "}
            <b>{mode === "up" ? pendingSignup?.phone : identifier}</b>.{" "}
            <b>Demo code: {demoOtp}</b>. No SMS or email is sent in this
            prototype.
          </p>
          <label htmlFor="lc">Verification code</label>
          <input
            id="lc"
            type="text"
            placeholder="6 digits"
            value={otpInput}
            onChange={(e) => setOtpInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleVerifyOtp();
            }}
          />
          {err && (
            <div className="er icon-label">
              <UiIcon name="alert" size={16} />
              {err}
            </div>
          )}
          <button type="button" className="b o" onClick={handleVerifyOtp}>
            Verify and continue
          </button>
          <button
            type="button"
            className="b l"
            onClick={() => {
              setStep(1);
              setErr("");
            }}
          >
            Back
          </button>
        </div>
      ) : mode === "in" ? (
        <div>
          <h3>Log in to your account</h3>
          <label htmlFor="li">Mobile number or registered email</label>
          <input
            id="li"
            type="text"
            placeholder="98000 11111 or name@example.com"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              setIsNewUserPrompt(false);
              setErr("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleLoginContinue();
            }}
          />

          {err && !isNewUserPrompt && (
            <div className="er icon-label">
              <UiIcon name="alert" size={16} />
              {err}
            </div>
          )}

          {isNewUserPrompt && (
            <div className="note" style={{ marginTop: "12px" }}>
              <b>New user?</b> {err}
              <div style={{ marginTop: "8px" }}>
                <button
                  type="button"
                  className="b o s"
                  onClick={handleGoToSignupFromPrompt}
                >
                  Sign up now
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            className="b o"
            style={{ marginTop: "10px" }}
            onClick={handleLoginContinue}
          >
            Continue
          </button>

          <p className="mu">
            Sample user accounts: mobile <b>98000 11111</b>, <b>98000 22222</b>,{" "}
            <b>98000 33333</b> or <b>98000 44444</b>, or email{" "}
            <b>rohan@example.com</b>.
          </p>
          <p className="mu">
            Sample admin account: mobile <b>99999 00000</b> or email{" "}
            <b>admin@swiftmove.in</b>.
          </p>
        </div>
      ) : (
        <div>
          <h3>Create your account</h3>
          <label htmlFor="sn">Full name</label>
          <input
            id="sn"
            type="text"
            className={fieldErrors.sn ? "bad" : undefined}
            placeholder="e.g. Ravi Kumar"
            value={signupForm.name}
            onChange={(e) =>
              setSignupForm((p) => ({ ...p, name: e.target.value }))
            }
          />
          {fieldErrors.sn && <div className="er">{fieldErrors.sn}</div>}

          <label htmlFor="sp">Mobile number</label>
          <input
            id="sp"
            type="tel"
            className={fieldErrors.sp ? "bad" : undefined}
            placeholder="10-digit number"
            value={signupForm.phone}
            onChange={(e) =>
              setSignupForm((p) => ({ ...p, phone: e.target.value }))
            }
          />
          {fieldErrors.sp && <div className="er">{fieldErrors.sp}</div>}

          <label htmlFor="se">Email</label>
          <input
            id="se"
            type="email"
            className={fieldErrors.se ? "bad" : undefined}
            placeholder="you@example.com"
            value={signupForm.email}
            onChange={(e) =>
              setSignupForm((p) => ({ ...p, email: e.target.value }))
            }
          />
          {fieldErrors.se && <div className="er">{fieldErrors.se}</div>}

          {err && (
            <div className="er icon-label">
              <UiIcon name="alert" size={16} />
              {err}
            </div>
          )}

          <button
            type="button"
            className="b o"
            style={{ marginTop: "10px" }}
            onClick={handleSignupContinue}
          >
            Sign up
          </button>
          <p className="mu">
            Demo sign-up: customer details are stored locally in this browser,
            not sent to a server, and are not securely protected.
          </p>
        </div>
      )}

      <p className="mu" style={{ marginBottom: 0 }}>
        Your enquiries, charges and profile are shown only after you log in.
        This is a demo login: there is no password, no real verification and no
        secure storage.
      </p>
    </div>
  );
};

export default AuthForm;
