import { createContext, useContext } from "react";

export const UserAppContext = createContext(null);

export function useUserApp() {
  const ctx = useContext(UserAppContext);
  if (!ctx) {
    throw new Error("useUserApp must be used inside UserProvider");
  }
  return ctx;
}
