import React from "react";
import AuthForm from "../components/AuthForm";
import PrototypeBanner from "../components/PrototypeBanner";

const Login = ({ initialMode = "in" }) => {
  return (
    <div>
      <h1 style={{ textAlign: "center" }}>
        {initialMode === "up" ? "Sign up" : "Login"}
      </h1>
      <PrototypeBanner />
      <div style={{ display: "flex", justifyContent: "center", marginTop: "16px" }}>
        <AuthForm key={initialMode} initialMode={initialMode} />
      </div>
    </div>
  );
};

export default Login;
