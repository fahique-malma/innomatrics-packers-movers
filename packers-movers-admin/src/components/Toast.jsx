import React from "react";
import { useAdminApp } from "../context/useAdminApp";

const Toast = () => {
  const { toast } = useAdminApp();
  if (!toast) return null;

  return (
    <div id="toast" role="status" aria-live="polite">
      {toast}
    </div>
  );
};

export default Toast;
