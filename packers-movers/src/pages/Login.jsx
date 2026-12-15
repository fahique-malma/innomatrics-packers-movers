import React from "react";
import AuthForm from "../components/AuthForm";

const Login = ({ initialMode = "in" }) => {
  return (
    <div>
      <h1 style={{ textAlign: "center" }}>
        {initialMode === "up" ? "Sign up" : "Login"}
      </h1>
      <div style={{ display: "flex", justifyContent: "center", marginTop: "16px" }}>
        <AuthForm key={initialMode} initialMode={initialMode} />
      </div>
    </div>
  );
};

export default Login;
