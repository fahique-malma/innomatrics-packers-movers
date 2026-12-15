import React from "react";
import { Navigate } from "react-router-dom";
import { useUserApp } from "../context/useUserApp";

const ProtectedRoute = ({ children }) => {
  const { auth, authChecking } = useUserApp();

  if (authChecking) {
    return <p className="mu">Checking your account session...</p>;
  }
  if (!auth) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
