import React from "react";
import { Navigate } from "react-router-dom";
import AdminLoginForm from "../components/AdminLoginForm";
import { useAdminApp } from "../context/useAdminApp";

const AdminLogin = () => {
  const { auth, authChecking } = useAdminApp();

  if (authChecking) {
    return <p className="mu">Checking administrator session...</p>;
  }
  if (auth) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="legal-page">
      <div className="c w">
        <AdminLoginForm />
      </div>
    </div>
  );
};

export default AdminLogin;
