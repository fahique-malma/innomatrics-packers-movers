export function normalizePhone(value) {
  return String(value || "")
    .replace(/\D/g, "")
    .replace(/^(\+91|91|0)(?=\d{10}$)/, "")
    .slice(-10);
}

export function cleanText(value) {
  return String(value ?? "").trim();
}
