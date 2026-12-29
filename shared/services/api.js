const isAdminProduction =
  import.meta.env.PROD && import.meta.env.VITE_ADMIN_APP === "true";
const configuredApiUrl = isAdminProduction
  ? "/api"
  : import.meta.env.VITE_API_URL?.trim();

if (!configuredApiUrl && import.meta.env.PROD) {
  throw new Error(
    "VITE_API_URL is required in the production frontend environment."
  );
}

export const API_URL = (
  configuredApiUrl || "http://localhost:5000/api"
).replace(/\/+$/, "");

let accessToken = null;
let refreshPromise = null;

export class ApiRequestError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.details = details;
  }
}

function parseResponse(response, payload) {
  if (response.ok) {
    return payload;
  }

  const error = payload?.error || {};
  throw new ApiRequestError(
    error.message || "The request could not be completed.",
    response.status,
    error.details
  );
}

async function rawRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const isJsonBody =
    options.body && typeof options.body === "object" && !isFormData;
  if (isJsonBody) {
    headers.set("Content-Type", "application/json");
  }

  if (options.auth !== false && accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method || "GET",
      headers,
      credentials: "include",
      body: isJsonBody ? JSON.stringify(options.body) : options.body,
      signal: options.signal,
    });
  } catch (error) {
    throw new ApiRequestError(
      "Unable to reach the server. Check your connection and try again.",
      0,
      error
    );
  }

  if (options.responseType === "blob" && response.ok) {
    return response.blob();
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  return parseResponse(response, payload);
}

async function refreshSession(path) {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = rawRequest(path, {
    method: "POST",
    auth: false,
  })
    .then((payload) => {
      const token = payload?.data?.accessToken || payload?.data?.token;
      if (!token) {
        throw new ApiRequestError(
          "The authentication response did not include an access token.",
          401
        );
      }
      accessToken = token;
      return payload.data;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export function refreshAdminSession() {
  return refreshSession("/admin/auth/refresh");
}

export function refreshUserSession() {
  return refreshSession("/auth/user/refresh");
}

async function request(path, options = {}) {
  try {
    return await rawRequest(path, options);
  } catch (error) {
    if (
      error instanceof ApiRequestError &&
      error.status === 401 &&
      options.auth !== false &&
      options.skipRefresh !== true
    ) {
      try {
        const refreshPath =
          path.startsWith("/admin") || path.startsWith("/auth/admin")
            ? "/admin/auth/refresh"
            : "/auth/user/refresh";
        await refreshSession(refreshPath);
      } catch {
        accessToken = null;
        throw error;
      }
      return rawRequest(path, options);
    }
    throw error;
  }
}

export function setAccessToken(token) {
  accessToken = token;
}

export function clearAccessToken() {
  accessToken = null;
}

async function authenticate(path, body) {
  const payload = await request(path, {
    method: "POST",
    auth: false,
    body,
  });
  accessToken = payload?.data?.accessToken || payload?.data?.token || null;
  return payload.data;
}

export function loginUser({ identifier, password }) {
  return authenticate("/auth/login", { identifier, password });
}

export function registerUser({ name, email, phone, password }) {
  return authenticate("/auth/register", {
    name,
    email,
    phone,
    password,
  });
}

export function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function loginAdmin({ identifier, password }) {
  return authenticate("/admin/auth/login", { identifier, password });
}

export async function logoutAdminSession() {
  await request("/admin/auth/logout", {
    method: "POST",
  });
  accessToken = null;
}

export async function getAdminProfile() {
  return request("/admin/profile");
}

export async function updateAdminProfile(profile) {
  return request("/admin/profile", {
    method: "PUT",
    body: profile,
  });
}

export async function changeAdminPassword({ currentPassword, newPassword }) {
  return request("/admin/auth/change-password", {
    method: "PUT",
    skipRefresh: true,
    body: { currentPassword, newPassword },
  });
}

export async function logoutUserSession() {
  await request("/auth/user/logout", {
    method: "POST",
  });
  accessToken = null;
}

export async function getUserEnquiries() {
  return request("/user/enquiries");
}

export async function getUserBookings() {
  return request("/user/bookings");
}

export async function getUserShipments() {
  return request("/user/shipments");
}

export async function getUserInvoices() {
  return request("/user/invoices");
}

export async function getUserInvoice(invoiceId) {
  return request(`/user/invoices/${encodeURIComponent(invoiceId)}`);
}

export async function getPublicShipment(trackingId) {
  return request(`/content/track/${encodeURIComponent(trackingId)}`, {
    auth: false,
    skipRefresh: true,
  });
}

export async function getPublicEnquiry(reference) {
  return request(`/content/enquiries/${encodeURIComponent(reference)}`, {
    auth: false,
    skipRefresh: true,
  });
}

export async function getPublicContent() {
  return request("/content", { auth: false, skipRefresh: true });
}

export async function getPublicSettings() {
  return request("/content/settings", { auth: false, skipRefresh: true });
}

export async function getPublicInventoryCatalog() {
  return request("/content/catalog", { auth: false, skipRefresh: true });
}

export async function acceptUserQuotation(enquiryId) {
  return request(`/user/enquiries/${enquiryId}/accept`, {
    method: "PATCH",
  });
}

export async function createAdminManualQuotation(payload) {
  return request("/admin/enquiries/manual", {
    method: "POST",
    body: payload,
  });
}

export async function getAdminEnquiries() {
  const firstPage = await request("/admin/enquiries?page=1&limit=100");
  const pageCount = firstPage?.data?.pagination?.pages || 1;
  if (pageCount <= 1) {
    return firstPage;
  }

  const remainingPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) =>
      request(`/admin/enquiries?page=${index + 2}&limit=100`)
    )
  );
  const enquiries = [
    ...(firstPage?.data?.enquiries || []),
    ...remainingPages.flatMap((page) => page?.data?.enquiries || []),
  ];

  return {
    ...firstPage,
    data: {
      ...firstPage.data,
      enquiries,
      pagination: {
        ...firstPage.data.pagination,
        total: enquiries.length,
      },
    },
  };
}

export async function updateAdminEnquiry(enquiryId, enquiry) {
  return request(`/admin/enquiries/${encodeURIComponent(enquiryId)}`, {
    method: "PATCH",
    body: enquiry,
  });
}

export async function updateAdminEnquiryStatus(enquiryId, status) {
  return request(
    `/admin/enquiries/${encodeURIComponent(enquiryId)}/status`,
    {
      method: "PATCH",
      body: { status },
    }
  );
}

export async function deleteAdminEnquiry(enquiryId) {
  return request(`/admin/enquiries/${encodeURIComponent(enquiryId)}`, {
    method: "DELETE",
    body: { confirm: true },
  });
}

export async function getAdminDashboard() {
  return request("/admin/dashboard");
}

export async function getAdminUsers({ page = 1, limit = 20, search = "" } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) params.set("search", search.trim());
  return request(`/admin/users?${params}`);
}

export async function updateAdminUserStatus(userId, status) {
  return request(`/admin/users/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: { status },
  });
}

export async function getAdminBookings() {
  return request("/admin/bookings");
}

export async function getAdminShipments() {
  return request("/admin/shipments");
}

export async function getAdminContacts() {
  return request("/admin/content/contacts");
}

export async function updateAdminContact(contactId, status) {
  return request(`/admin/content/contacts/${contactId}`, {
    method: "PATCH",
    body: { status },
  });
}

export async function updateAdminSettings(settings) {
  return request("/admin/content/settings", {
    method: "PUT",
    body: settings,
  });
}

export async function getAdminSettings() {
  return request("/admin/content/settings");
}

export async function saveAdminQuotation(
  enquiryId,
  lines,
  estimateCharge,
  amountOverrides,
  advanceAmount
) {
  return request(`/admin/enquiries/${enquiryId}/quotation`, {
    method: "PUT",
    body: {
      estimateCharge,
      lines: lines.map((line) => ({
        description: line.d,
        amount: Number(line.a),
      })),
      ...(amountOverrides ? { amountOverrides } : {}),
      ...(advanceAmount !== undefined ? { advanceAmount } : {}),
    },
  });
}

export async function approveAdminEnquiry(enquiryId) {
  return request(`/admin/enquiries/${enquiryId}/approve`, {
    method: "POST",
  });
}

export async function createAdminTracking(bookingId) {
  return request(`/admin/bookings/${bookingId}/tracking`, {
    method: "POST",
  });
}

export async function updateAdminShipment(trackingId, shipment) {
  return request(`/admin/shipments/${trackingId}`, {
    method: "PATCH",
    body: {
      stage: shipment.stage,
      location: shipment.location,
      ...(shipment.eta ? { eta: shipment.eta } : {}),
      ...(shipment.remark ? { remark: shipment.remark } : {}),
    },
  });
}

export async function createAdminInvoice(bookingId) {
  return request(`/admin/bookings/${bookingId}/invoice`, {
    method: "POST",
  });
}

export async function shareAdminInvoice(bookingId) {
  return request(`/admin/bookings/${bookingId}/invoice/share`, {
    method: "POST",
  });
}

export async function submitEnquiryRequest(body, idempotencyKey, files = []) {
  let requestBody = body;
  if (files.length > 0) {
    requestBody = new FormData();
    requestBody.append("payload", JSON.stringify(body));
    files.forEach((file) => requestBody.append("files", file, file.name));
  }
  return request("/content/enquiries", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: requestBody,
  });
}

export async function getAdminEnquiryMedia(enquiryId, fileId) {
  return request(
    `/admin/enquiries/${encodeURIComponent(enquiryId)}/media/${encodeURIComponent(fileId)}`,
    { responseType: "blob" }
  );
}

export async function submitContactRequest(body, idempotencyKey) {
  return request("/content/contact", {
    method: "POST",
    auth: false,
    headers: { "Idempotency-Key": idempotencyKey },
    body,
  });
}

export function getApiErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : "The request could not be completed.";
}

export async function getAdminNextProformaNumber(issueDate) {
  const params = issueDate
    ? `?issueDate=${encodeURIComponent(issueDate)}`
    : "";
  return request(`/admin/proforma-invoices/next-number${params}`);
}

export async function getAdminProformaInvoices({
  search = "",
  status = "All",
  fromDate = "",
  toDate = "",
} = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (status && status !== "All") params.set("status", status);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  const query = params.toString();
  return request(`/admin/proforma-invoices${query ? `?${query}` : ""}`);
}

export async function getAdminProformaInvoice(id) {
  return request(`/admin/proforma-invoices/${encodeURIComponent(id)}`);
}

export async function createAdminProformaInvoice(payload) {
  return request("/admin/proforma-invoices", {
    method: "POST",
    body: payload,
  });
}

export async function updateAdminProformaInvoice(id, payload) {
  return request(`/admin/proforma-invoices/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: payload,
  });
}

export async function updateAdminProformaInvoiceStatus(id, status) {
  return request(`/admin/proforma-invoices/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  });
}

export async function convertAdminProformaToInvoice(id) {
  return request(`/admin/proforma-invoices/${encodeURIComponent(id)}/convert`, {
    method: "POST",
  });
}

export async function deleteAdminProformaInvoice(id) {
  return request(`/admin/proforma-invoices/${encodeURIComponent(id)}`, {
    method: "DELETE",
    body: { confirm: true },
  });
}
