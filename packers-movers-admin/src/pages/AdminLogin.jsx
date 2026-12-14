import React from "react";
import AdminLoginForm from "../components/AdminLoginForm";

const AdminLogin = () => (
  <div className="legal-page">
    <div className="c w">
      <AdminLoginForm />
      <div className="note" style={{ marginTop: "16px" }}>
        <b>Prototype.</b> Everything here is sample data. Nothing is sent,
        saved or connected to real shipments or service providers.
      </div>
    </div>
  </div>
);

export default AdminLogin;
