import React from "react";
import { useApp } from "../context/useApp";

const Toast = () => {
  const { toast } = useApp();
  if (!toast) return null;

  return (
    <div id="toast" role="status" aria-live="polite">
      {toast}
    </div>
  );
};

export default Toast;
