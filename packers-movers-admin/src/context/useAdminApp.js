import { createContext, useContext } from "react";

export const AdminAppContext = createContext(null);

export function useAdminApp() {
  const ctx = useContext(AdminAppContext);
  if (!ctx) {
    throw new Error("useAdminApp must be used inside AdminProvider");
  }
  return ctx;
}
