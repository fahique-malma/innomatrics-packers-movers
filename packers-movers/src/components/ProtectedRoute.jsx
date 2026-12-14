import React from "react";
import { Navigate } from "react-router-dom";
import { useUserApp } from "../context/useUserApp";

const ProtectedRoute = ({ children }) => {
  const { auth } = useUserApp();

  if (!auth) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
