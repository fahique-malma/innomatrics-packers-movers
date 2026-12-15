import React from "react";
import { Navigate } from "react-router-dom";
import { useAdminApp } from "../context/useAdminApp";

const ProtectedRoute = ({ children }) => {
  const { auth, authChecking, role } = useAdminApp();

  if (authChecking) {
    return <p className="mu">Checking administrator session...</p>;
  }

  if (!auth || role !== "admin") {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
