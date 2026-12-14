import React from "react";
import { useUserApp } from "../context/useUserApp";

const Toast = () => {
  const { toast } = useUserApp();
  if (!toast) return null;

  return (
    <div id="toast" role="status" aria-live="polite">
      {toast}
    </div>
  );
};

export default Toast;
