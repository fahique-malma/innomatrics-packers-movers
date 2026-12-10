import React from "react";
import { Navigate } from "react-router-dom";
import { useApp } from "../context/useApp";

const ProtectedRoute = ({ requireAdmin = false, children }) => {
  const { auth, role } = useApp();

  if (!auth) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
