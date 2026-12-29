import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AdminAppContext } from "./useAdminApp";
import {
  BRAND,
  DEFAULT_INVENTORY_ITEMS,
  DEFAULT_INSURANCE_RATE,
  DEFAULT_RATE_PER_KM,
  HOUSE_RATES,
  INVENTORY_CATEGORIES,
  PHONE,
  SHIPMENT_STAGES,
  calculateEstimate,
  calculateHousingCharge,
  calculateInsuranceCharge,
  calculateTransportationCharge,
  formatINR,
  isQuoteSavedMatch,
  normalizeBrand,
} from "@shared/data/mockData";
import {
  calculateInventoryItemTotal,
  calculateInventorySubtotal,
  calculateQuotationPricing,
  findInventoryCatalogItem,
  normalizeQuotationAmountOverrides,
  resolveInventorySubtotal,
  resolveInventoryUnitPrice,
} from "@shared/data/pricing.js";
import {
  ApiRequestError,
  approveAdminEnquiry,
  changeAdminPassword as changeAdminPasswordRequest,
  clearAccessToken,
  createAdminInvoice,
  createAdminTracking,
  deleteAdminEnquiry as deleteAdminEnquiryRequest,
  getAdminContacts,
  getAdminBookings,
  getAdminEnquiries,
  getAdminSettings,
  getAdminShipments,
  getAdminUsers,
  loginAdmin,
  logoutAdminSession,
  refreshAdminSession,
  saveAdminQuotation as saveAdminQuotationRequest,
  shareAdminInvoice as shareAdminInvoiceRequest,
  updateAdminContact,
  updateAdminEnquiry as updateAdminEnquiryRequest,
  updateAdminEnquiryStatus as updateAdminEnquiryStatusRequest,
  updateAdminProfile,
  updateAdminSettings,
  updateAdminShipment,
  updateAdminUserStatus,
} from "@shared/services/api";
import { summarizeEnquiryStats } from "./adminStats.js";

const INVENTORY_CATEGORY_NAMES = Object.keys(INVENTORY_CATEGORIES);

function normalizeAdminSettings(settings = {}) {
  const savedRates =
    settings.rates && typeof settings.rates === "object"
      ? settings.rates
      : {};
  const rates = Object.fromEntries(
    Object.entries(HOUSE_RATES).map(([houseType, defaultRate]) => {
      const savedRate = Number(savedRates[houseType]);
      return [
        houseType,
        Number.isFinite(savedRate) && savedRate >= 0
          ? savedRate
          : defaultRate,
      ];
    })
  );

  return {
    brand: normalizeBrand(settings.brand),
    phone:
      typeof settings.phone === "string" &&
      settings.phone.trim() &&
      settings.phone.trim() !== "+91 00000 00000"
        ? settings.phone
        : PHONE,
    contactEmail:
      typeof settings.contactEmail === "string" ? settings.contactEmail : "",
    logoUrl: typeof settings.logoUrl === "string" ? settings.logoUrl : "",
    rates,
    insuranceRate:
      Number.isFinite(Number(settings.insuranceRate)) &&
      Number(settings.insuranceRate) >= 0 &&
      Number(settings.insuranceRate) <= 100
        ? Number(settings.insuranceRate)
        : DEFAULT_INSURANCE_RATE,
    inventoryItems: (Array.isArray(settings.inventoryItems)
      ? settings.inventoryItems
      : DEFAULT_INVENTORY_ITEMS
    ).map((item) => ({
      id: item._id || item.id || "",
      name: item.name || "",
      category: INVENTORY_CATEGORY_NAMES.includes(item.category)
        ? item.category
        : "Other",
      description: item.description || "",
      price:
        item.price === null || item.price === undefined
          ? DEFAULT_INVENTORY_ITEMS.find(
              (defaultItem) =>
                defaultItem.name.toLowerCase() ===
                String(item.name || "").toLowerCase()
            )?.price ?? ""
          : Number(item.price),
      active: item.active !== false,
    })),
    distancePricing: (settings.distancePricing || []).map((rule) => ({
      id: rule._id || rule.id || "",
      origin: rule.origin || "",
      destination: rule.destination || "",
      distanceKm: Number(rule.distanceKm) || 0,
      pricePerKm: Number(rule.pricePerKm) || 0,
      minimumCharge: Number(rule.minimumCharge) || 0,
      additionalCharge: Number(rule.additionalCharge) || 0,
      routePrice:
        Math.max(
          Number(rule.minimumCharge || 0),
          Number(rule.distanceKm) * Number(rule.pricePerKm)
        ) + Number(rule.additionalCharge || 0),
    })),
    defaultRatePerKm:
      settings.defaultRatePerKm === null ||
      settings.defaultRatePerKm === undefined
        ? DEFAULT_RATE_PER_KM
        : Number(settings.defaultRatePerKm),
    taxRate:
      settings.taxRate === null || settings.taxRate === undefined
        ? 0
        : Number(settings.taxRate),
    paymentInformation:
      typeof settings.paymentInformation === "string"
        ? settings.paymentInformation
        : "",
    quotationTerms:
      typeof settings.quotationTerms === "string"
        ? settings.quotationTerms
        : "",
  };
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function mapBooking(booking) {
  const invoice = booking.invoice;
  const invoiceInventory = (invoice?.inventory || []).map((item) => {
    const unitPrice = resolveInventoryUnitPrice(item, [], {
      snapshotOnly: true,
    });
    const pricedItem = { ...item, unitPrice };
    return {
      ...pricedItem,
      totalPrice: calculateInventoryItemTotal(pricedItem),
    };
  });
  return {
    id: booking.reference,
    mongoId: booking._id,
    enq: booking.enquiry?.reference || "",
    cid: String(booking.user?._id || booking.user || ""),
    cust: booking.user?.name || booking.customerName,
    email: booking.user?.email || "",
    phone: booking.user?.phone || "",
    route: booking.route,
    date: formatDate(booking.movingDate),
    createdAt: booking.createdAt,
    tid: booking.trackingId || "",
    qid: booking.quotationId,
    amt: booking.amount,
    inv: booking.invoiceId || "",
    invoice: invoice
      ? {
          id: invoice._id,
          invoiceId: invoice.invoiceId,
          sharedAt: invoice.sharedAt || "",
          lines: (invoice.lines || []).map((line) => ({
            d: line.description,
            a: line.amount,
          })),
          inventory: invoiceInventory,
          inventoryTotal: resolveInventorySubtotal(
           invoiceInventory,
           invoice.inventoryTotal
          ),
          estimateCharge: invoice.estimateCharge
           ? {
               d: invoice.estimateCharge.description,
               a: Number(invoice.estimateCharge.amount) || 0,
             }
           : null,
          housingDescription: invoice.housingDescription || "Housing charge",
          housingAmount: Number(invoice.housingAmount) || 0,
          taxAmount: invoice.taxAmount || 0,
          taxRate: invoice.taxRate || 0,
          total: invoice.total,
          customerEmail: invoice.customerEmail || "",
          customerPhone: invoice.customerPhone || "",
          customerName: invoice.customerName || "",
          generatedAt: invoice.generatedAt || "",
          company: {
            ...invoice.company,
            brand: normalizeBrand(invoice.company?.brand),
          },
          breakdownTotal: Number(invoice.breakdownTotal) || Number(invoice.total) || 0,
          discount: Number(invoice.discount) || 0,
          terms: invoice.terms || "",
          paymentInformation: invoice.paymentInformation || "",
        }
      : null,
  };
}

function mapShipment(shipment) {
  const booking =
    shipment.booking && typeof shipment.booking === "object"
      ? shipment.booking
      : {};
  const customer = booking.user || {};
  return {
    id: shipment.trackingId,
    cust: customer.name || shipment.customerName,
    email: customer.email || "",
    phone: customer.phone || "",
    bookingId: booking.reference || "",
    bookingDate: formatDate(booking.movingDate),
    route: shipment.route,
    st: shipment.stage,
    loc: shipment.location,
    eta: shipment.eta ? new Date(shipment.eta).toISOString().slice(0, 10) : "",
    rem: shipment.remark || "",
    createdAt: shipment.createdAt,
    h: (shipment.history || []).map((entry) => [
      entry.stage,
      entry.location,
      formatDate(entry.timestamp),
      entry.remark || "",
    ]),
  };
}

function mapEnquiry(enquiry, inventoryCatalog = DEFAULT_INVENTORY_ITEMS) {
  const quotation = enquiry.quotation;
  const customer =
    enquiry.user && typeof enquiry.user === "object" ? enquiry.user : {};
  const quoteLines = (quotation?.lines || []).map((line) => ({
    d: line.description,
    a: line.amount,
  }));
  const rawInventorySnapshot = enquiry.inventorySnapshot?.length
    ? enquiry.inventorySnapshot
    : Object.entries(
        enquiry.inventory instanceof Map
          ? Object.fromEntries(enquiry.inventory)
          : enquiry.inventory || {}
      )
        .filter(([, quantity]) => Number(quantity) > 0)
        .map(([name, quantity]) => ({ name, quantity }));
  const inventorySnapshot = rawInventorySnapshot.map((item) => {
    const configuredItem = findInventoryCatalogItem(item, inventoryCatalog);
    const unitPrice = resolveInventoryUnitPrice(item, inventoryCatalog);
    const pricedItem = { ...item, unitPrice };
    return {
      itemId: item.itemId || "",
      name: item.name,
      category: item.category || configuredItem?.category || "",
      description: item.description || configuredItem?.description || "",
      quantity: item.quantity,
      unitPrice,
      totalPrice: calculateInventoryItemTotal(pricedItem),
      ...(item.priceOverridden ? { priceOverridden: true } : {}),
    };
  });
  const quotationInventorySource = quotation?.approvedAt
    ? quotation?.inventory?.length > 0
      ? quotation.inventory
      : inventorySnapshot
    : inventorySnapshot.length > 0
      ? inventorySnapshot
      : quotation?.inventory || [];
  const quotationInventory = quotationInventorySource.map((item) => {
    const unitPrice = resolveInventoryUnitPrice(item, inventoryCatalog, {
      snapshotOnly: Boolean(quotation?.approvedAt),
    });
    const pricedItem = { ...item, unitPrice };
    return {
      ...item,
      unitPrice,
      totalPrice: calculateInventoryItemTotal(pricedItem),
    };
  });
  const calculatedInventoryTotal =
    calculateInventorySubtotal(quotationInventory);
  const savedInventoryTotal = Number(quotation?.inventoryTotal);
  const quotationAmountOverrides = normalizeQuotationAmountOverrides(
    quotation?.amountOverrides
  );
  const quotationInventoryTotal =
    quotationAmountOverrides.inventoryTotal ??
    (quotation?.approvedAt
      ? resolveInventorySubtotal(
          quotationInventory,
          quotation.inventoryTotal
        )
      : calculatedInventoryTotal !== null
        ? calculatedInventoryTotal
        : Number.isFinite(savedInventoryTotal) && savedInventoryTotal > 0
          ? savedInventoryTotal
          : null);
  return {
    id: enquiry.reference || enquiry._id,
    mongoId: enquiry._id,
    cid: String(enquiry.user?._id || enquiry.user || ""),
    name: customer.name || enquiry.name,
    phone: customer.phone || enquiry.phone,
    email: customer.email || enquiry.email || "",
    from: enquiry.pickup?.city || "",
    fpin: enquiry.pickup?.pin || "",
    to: enquiry.destination?.city || "",
    tpin: enquiry.destination?.pin || "",
    route: enquiry.route,
    date: formatDate(enquiry.movingDate),
    dateInput: enquiry.movingDate
      ? new Date(enquiry.movingDate).toISOString().slice(0, 10)
      : "",
    submittedAt: formatDate(enquiry.createdAt),
    createdAt: enquiry.createdAt,
    type: enquiry.houseType,
    pack: enquiry.packing,
    floor: String(enquiry.floor),
    lift: enquiry.lift ? "Yes" : "No",
    ex: {
      ins: Boolean(enquiry.extras?.insurance),
      unp: Boolean(enquiry.extras?.unpacking),
    },
    notes: enquiry.notes || "",
    leadSource: enquiry.leadSource || "",
    pickupAddress: enquiry.pickupAddress || "",
    dropAddress: enquiry.dropAddress || "",
    itemsSummary: enquiry.itemsSummary || "",
    adminRemarks: enquiry.adminRemarks || "",
    isManual: Boolean(enquiry.isManual),
    files: enquiry.files || [],
    inv: Object.fromEntries(
      enquiry.inventory instanceof Map
        ? Array.from(enquiry.inventory.entries())
        : Object.entries(enquiry.inventory || {})
    ),
    inventorySnapshot,
    distanceSnapshot: enquiry.distanceSnapshot || null,
    status: enquiry.status,
    bookingId: enquiry.booking
      ? typeof enquiry.booking === "object"
        ? enquiry.booking.reference || String(enquiry.booking._id || "")
        : String(enquiry.booking)
      : "",
    requestType: enquiry.isManual
      ? enquiry.leadSource || "Manual"
      : "Quote request",
    source: "Quote",
    lines: quoteLines.length
      ? quoteLines
      : [{ d: "", a: "" }],
    quote: quotation
      ? {
          id: quotation.id,
          lines: quoteLines,
          inventory: quotationInventory,
          inventoryTotal: quotationInventoryTotal,
          estimateCharge: quotation.estimateCharge
            ? {
                d: quotation.estimateCharge.description,
                a: Number(quotation.estimateCharge.amount) || 0,
              }
            : null,
          amountOverrides: quotationAmountOverrides,
          housingDescription: `Housing charge · ${enquiry.houseType}`,
          housingAmount: Number(quotation.housingAmount) || 0,
          taxRate: Number(quotation.taxRate) || 0,
          taxAmount: Number(quotation.taxAmount) || 0,
          distanceKm: quotation.distanceKm ?? null,
          distanceRatePerKm: quotation.distanceRatePerKm ?? null,
          transportAmount: quotation.transportAmount ?? null,
          total: quotation.total,
          breakdownTotal:
            Number(quotation.breakdownTotal) || Number(quotation.total) || 0,
          advanceAmount: Number(quotation.advanceAmount) || 0,
          discount: Number(quotation.discount) || 0,
          saved: formatDate(quotation.savedAt),
          approved: Boolean(quotation.approvedAt),
          accepted: Boolean(quotation.acceptedAt),
          company: {
            ...quotation.company,
            brand: normalizeBrand(quotation.company?.brand),
          },
          terms: quotation.terms || "",
          validityDays: quotation.validityDays || 15,
          paymentInformation: quotation.paymentInformation || "",
        }
      : null,
    history: enquiry.history || [],
    statusHistory: enquiry.statusHistory || [],
  };
}

function mapContactMessage(message) {
  const contact = String(message.contact || "").trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);

  return {
    id: `CONTACT-${message._id}`,
    mongoId: message._id,
    cid: "",
    name: message.name,
    phone: isEmail ? "" : contact,
    email: isEmail ? contact : "",
    from: "",
    fpin: "",
    to: "",
    tpin: "",
    route: "Contact enquiry",
    date: "—",
    submittedAt: formatDate(message.createdAt),
    createdAt: message.createdAt,
    type: "Contact",
    pack: "",
    floor: "",
    lift: "",
    ex: {},
    notes: message.message,
    files: [],
    inv: {},
    status: message.status,
    requestType: "Contact enquiry",
    lines: [],
    quote: null,
    history: [],
    source: "Contact",
  };
}

export function AdminProvider({ children }) {
  const [brand, setBrand] = useState(BRAND);
  const [phone, setPhone] = useState(PHONE);
  const [contactEmail, setContactEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [rates, setRates] = useState(HOUSE_RATES);
  const [insuranceRate, setInsuranceRate] = useState(DEFAULT_INSURANCE_RATE);
  const [inventoryItems, setInventoryItems] = useState(() =>
    DEFAULT_INVENTORY_ITEMS.map((item) => ({ ...item, id: "" }))
  );
  const [distancePricing, setDistancePricing] = useState([]);
  const [defaultRatePerKm, setDefaultRatePerKm] = useState(
    DEFAULT_RATE_PER_KM
  );
  const [taxRate, setTaxRate] = useState(0);
  const [paymentInformation, setPaymentInformation] = useState("");
  const [quotationTerms, setQuotationTerms] = useState("");
  const [enquiries, setEnquiries] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customersPagination, setCustomersPagination] = useState(null);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customersError, setCustomersError] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerPage, setCustomerPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [shipments, setShipments] = useState({});
  const [auth, setAuth] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [role, setRole] = useState(null);
  const [adminUser, setAdminUser] = useState(null);
  const [enquiryLoading, setEnquiryLoading] = useState(true);
  const [enquiryError, setEnquiryError] = useState("");
  const [dashboardStats, setDashboardStats] = useState(null);
  const [selectedEnquiryId, setSelectedEnquiryId] = useState("");
  const [adminShipId, setAdminShipId] = useState("");
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState(null);

  const toastTimer = useRef(null);
  const enquiryFetchRef = useRef(null);
  const inventoryCatalogRef = useRef(DEFAULT_INVENTORY_ITEMS);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  const fetchEnquiries = useCallback(
    async ({
      background = false,
      inventoryCatalog = inventoryCatalogRef.current,
    } = {}) => {
      if (enquiryFetchRef.current) {
        return enquiryFetchRef.current;
      }

      if (!background) {
        setEnquiryLoading(true);
      }

      const request = (async () => {
        try {
          const [
            enquiryPayload,
            contactPayload,
            bookingPayload,
            shipmentPayload,
          ] = await Promise.all([
            getAdminEnquiries(),
            getAdminContacts(),
            getAdminBookings(),
            getAdminShipments(),
          ]);
          const databaseEnquiries =
            enquiryPayload?.data?.enquiries || [];
          const contactMessages = contactPayload?.data || [];
          setEnquiries([
            ...databaseEnquiries.map((enquiry) =>
              mapEnquiry(enquiry, inventoryCatalog)
            ),
            ...contactMessages.map(mapContactMessage),
          ]);
          setBookings((bookingPayload?.data || []).map(mapBooking));
          setShipments(
            Object.fromEntries(
              (shipmentPayload?.data || []).map((shipment) => [
                shipment.trackingId,
                mapShipment(shipment),
              ])
            )
          );
          setDashboardStats(
            summarizeEnquiryStats(databaseEnquiries, contactMessages)
          );
          setEnquiryError("");
        } catch (error) {
          setEnquiryError(
            error instanceof Error
              ? error.message
              : "Enquiries could not be loaded."
          );
          setDashboardStats(null);
          if (
            error instanceof ApiRequestError &&
            error.status === 401
          ) {
            setAuth(false);
            setRole(null);
            setAdminUser(null);
          }
        } finally {
          if (!background) {
            setEnquiryLoading(false);
          }
        }
      })();
      enquiryFetchRef.current = request;

      try {
        await request;
      } finally {
        if (enquiryFetchRef.current === request) {
          enquiryFetchRef.current = null;
        }
      }
    },
    []
  );

  const fetchCustomers = useCallback(async () => {
    setCustomersLoading(true);
    try {
      const payload = await getAdminUsers({
        page: customerPage,
        limit: 20,
        search: customerSearch,
      });
      setCustomers(payload?.data?.users || []);
      setCustomersPagination(payload?.data?.pagination || null);
      setCustomersError("");
    } catch (error) {
      setCustomersError(
        error instanceof Error ? error.message : "Customers could not be loaded."
      );
      if (error instanceof ApiRequestError && error.status === 401) {
        setAuth(false);
        setRole(null);
        setAdminUser(null);
      }
    } finally {
      setCustomersLoading(false);
    }
  }, [customerPage, customerSearch]);

  useEffect(() => {
    if (!auth) return undefined;
    const timeout = window.setTimeout(() => {
      void fetchCustomers();
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [auth, fetchCustomers]);

  useEffect(() => {
    let active = true;

    refreshAdminSession()
      .then((session) => {
        if (!active) return;
        if (session?.user?.role !== "admin") {
          setAuth(false);
          setRole(null);
          setAdminUser(null);
          return;
        }
        setAuth(true);
        setRole("admin");
        setAdminUser(session.user);
      })
      .catch(() => {
        if (!active) return;
        setAuth(false);
        setRole(null);
        setAdminUser(null);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!auth) return undefined;

    getAdminSettings()
      .then((payload) => {
        const settings = payload?.data?.settings ?? payload?.data;
        if (!settings) {
          inventoryCatalogRef.current = [];
          void fetchEnquiries({ inventoryCatalog: [] });
          return;
        }
        const normalized = normalizeAdminSettings(settings);
        inventoryCatalogRef.current = normalized.inventoryItems;
        setBrand(normalized.brand);
        setPhone(normalized.phone);
        setContactEmail(normalized.contactEmail);
        setLogoUrl(normalized.logoUrl);
        setRates(normalized.rates);
        setInsuranceRate(normalized.insuranceRate);
        setInventoryItems(normalized.inventoryItems);
        setDistancePricing(normalized.distancePricing);
        setDefaultRatePerKm(normalized.defaultRatePerKm);
        setTaxRate(normalized.taxRate);
        setPaymentInformation(normalized.paymentInformation);
        setQuotationTerms(normalized.quotationTerms);
        void fetchEnquiries({ inventoryCatalog: normalized.inventoryItems });
      })
      .catch((error) => {
        console.error("Unable to load company settings.", error);
        showToast("Company settings could not be loaded.");
        inventoryCatalogRef.current = [];
        void fetchEnquiries({ inventoryCatalog: [] });
      });

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        fetchEnquiries({ background: true });
      }
    };
    const interval = window.setInterval(refreshIfVisible, 30000);
    const handleVisibility = () => {
      refreshIfVisible();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [auth, fetchEnquiries, showToast]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const openConfirm = ({ title, body, okLabel, onConfirm }) => {
    setModal({ title, body, okLabel, onConfirm });
  };

  const closeConfirm = () => setModal(null);

  const completeAdminLogin = async ({ identifier, password }) => {
    const session = await loginAdmin({ identifier, password });
    if (session?.user?.role !== "admin") {
      throw new Error("This account does not have administrator access.");
    }
    setRole("admin");
    setAuth(true);
    setAdminUser(session.user);
    setAuthChecking(false);
    showToast("Logged in as Admin.");
    return session.user;
  };

  const logoutAdmin = async () => {
    await logoutAdminSession();
    setAuth(false);
    setRole(null);
    setAdminUser(null);
    showToast("You have logged out.");
  };

  const saveAdminProfile = async (profile) => {
    try {
      const payload = await updateAdminProfile(profile);
      setAdminUser(payload.data);
      showToast("Administrator profile updated.");
      return "";
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "Administrator profile could not be updated.";
    }
  };

  const changeAdminPassword = async (passwords) => {
    try {
      await changeAdminPasswordRequest(passwords);
      clearAccessToken();
      setAuth(false);
      setRole(null);
      setAdminUser(null);
      showToast("Password changed. Sign in again.");
      return "";
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "Password could not be changed.";
    }
  };

  const updateCustomerStatus = async (customerId, status) => {
    try {
      const payload = await updateAdminUserStatus(customerId, status);
      setCustomers((previous) =>
        previous.map((customer) =>
          customer.id === customerId ? payload.data : customer
        )
      );
      showToast("Customer status updated.");
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Customer status could not be updated."
      );
    }
  };

  const saveAdminSettings = async (settings) => {
    const nextBrand = String(settings.brand || "").trim();
    const nextPhone = String(settings.phone || "").trim();
    const nextContactEmail = String(settings.contactEmail || "").trim();
    const nextInsuranceRate = Number(settings.insuranceRate);
    if (!nextBrand) return "Enter a company name.";
    if (!nextPhone) return "Enter a phone number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(nextContactEmail)) {
      return "Enter a valid contact email.";
    }
    if (
      String(settings.insuranceRate ?? "").trim() === "" ||
      !Number.isFinite(nextInsuranceRate) ||
      nextInsuranceRate < 0 ||
      nextInsuranceRate > 100
    ) {
      return "Enter an insurance rate between 0 and 100 percent.";
    }

    const nextRates = {};
    for (const houseType of Object.keys(HOUSE_RATES)) {
      const rawRate = settings.rates?.[houseType];
      const rate = Number(rawRate);
      if (
        String(rawRate ?? "").trim() === "" ||
        !Number.isFinite(rate) ||
        rate < 0
      ) {
        return `Enter a valid non-negative rate for ${houseType}.`;
      }
      nextRates[houseType] = rate;
    }

    try {
      const inventoryCatalog = (settings.inventoryItems || []).map((item) => ({
        ...(item.id ? { _id: item.id } : {}),
        name: String(item.name || "").trim(),
        category: INVENTORY_CATEGORY_NAMES.includes(item.category)
          ? item.category
          : "Other",
        price:
          String(item.price ?? "").trim() === ""
            ? null
            : Number(item.price),
        active: Boolean(item.active),
      }));
      if (
        inventoryCatalog.some(
          (item) =>
            !item.name ||
            (String(item.price ?? "").trim() === "" && !item.id) ||
            !Number.isFinite(item.price) ||
            item.price <= 0
        )
      ) {
        return "Every inventory item needs a name and a positive price.";
      }

      const payload = await updateAdminSettings({
        brand: nextBrand,
        phone: nextPhone,
        contactEmail: nextContactEmail,
        rates: nextRates,
        insuranceRate: nextInsuranceRate,
        inventoryItems: inventoryCatalog,
      });
      const nextSettings = normalizeAdminSettings(payload.data);
      inventoryCatalogRef.current = nextSettings.inventoryItems;
      setBrand(nextSettings.brand);
      setPhone(nextSettings.phone);
      setContactEmail(nextSettings.contactEmail);
      setLogoUrl(nextSettings.logoUrl);
      setRates(nextSettings.rates);
      setInsuranceRate(nextSettings.insuranceRate);
      setInventoryItems(nextSettings.inventoryItems);
      setDistancePricing(nextSettings.distancePricing);
      setDefaultRatePerKm(nextSettings.defaultRatePerKm);
      setTaxRate(nextSettings.taxRate);
      setPaymentInformation(nextSettings.paymentInformation);
      setQuotationTerms(nextSettings.quotationTerms);
      void fetchEnquiries({
        background: true,
        inventoryCatalog: nextSettings.inventoryItems,
      });
      showToast("Company settings saved.");
      return "";
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "Company settings could not be saved.";
    }
  };

  const updateQuotationLine = (enquiryId, index, field, value) => {
    setEnquiries((previous) =>
      previous.map((enquiry) => {
        if (enquiry.id !== enquiryId) return enquiry;
        const nextLines = [...(enquiry.lines || [])];
        nextLines[index] = {
          ...nextLines[index],
          [field]:
            field === "a"
              ? value === ""
                ? NaN
                : Number(value)
              : value,
        };
        return { ...enquiry, lines: nextLines };
      })
    );
  };

  const addQuotationLine = (enquiryId) => {
    setEnquiries((previous) =>
      previous.map((enquiry) =>
        enquiry.id === enquiryId
          ? {
              ...enquiry,
              lines: [...(enquiry.lines || []), { d: "", a: 0 }],
            }
          : enquiry
      )
    );
  };

  const removeQuotationLine = (enquiryId, index) => {
    const enquiry = enquiries.find((item) => item.id === enquiryId);
    if (!enquiry) return "Enquiry not found.";

    setEnquiries((previous) =>
      previous.map((item) =>
        item.id === enquiryId
          ? {
              ...item,
              lines: item.lines.filter((_, lineIndex) => lineIndex !== index),
            }
          : item
      )
    );
    return "";
  };

  const saveQuotation = async (
    enquiryId,
    estimateCharge,
    additionalCharges = [],
    amountOverrides = {},
    advanceAmount = 0
  ) => {
    const enquiry = enquiries.find((item) => item.id === enquiryId);
    if (!enquiry) return "Enquiry not found.";
    if (enquiry.bookingId) {
      return "This enquiry is already booked, so its quotation is locked.";
    }

    const inventory = enquiry.inventorySnapshot?.length
      ? enquiry.inventorySnapshot
      : enquiry.quote?.inventory?.length
        ? enquiry.quote.inventory
        : [];
    const baseInventoryTotal = calculateInventorySubtotal(inventory);
    if (baseInventoryTotal === null) {
      return "Configure a price for every inventory item before saving this quotation.";
    }
    const rawAmountOverrides =
      amountOverrides && typeof amountOverrides === "object"
        ? amountOverrides
        : {};
    const invalidOverride = Object.values(rawAmountOverrides).some(
      (value) =>
        value !== null &&
        value !== undefined &&
        String(value).trim() !== "" &&
        (!Number.isFinite(Number(value)) || Number(value) < 0)
    );
    if (invalidOverride) {
      return "Quotation amount overrides must be non-negative amounts.";
    }
    const cleanAmountOverrides =
      normalizeQuotationAmountOverrides(rawAmountOverrides);
    if (
      estimateCharge &&
      (!String(estimateCharge.d || "").trim() ||
        String(estimateCharge.a ?? "").trim() === "" ||
        !Number.isFinite(Number(estimateCharge.a)) ||
        Number(estimateCharge.a) < 0)
    ) {
      return "The estimate charge needs a description and a non-negative amount.";
    }
    if (
      additionalCharges.some(
        (charge) =>
          !String(charge.d || "").trim() ||
          String(charge.a ?? "").trim() === "" ||
          !Number.isFinite(Number(charge.a)) ||
          Number(charge.a) < 0
      )
    ) {
      return "Each additional charge needs a description and a non-negative amount.";
    }
    const transportAmount =
      cleanAmountOverrides.transport ??
      (enquiry.quote?.approved &&
      Number.isFinite(Number(enquiry.quote.transportAmount))
        ? Number(enquiry.quote.transportAmount)
        : calculateTransportationCharge({
            houseType: enquiry.type,
            fromCity: enquiry.from,
            toCity: enquiry.to,
            rates,
          }));
    const housingAmount =
      cleanAmountOverrides.housing ??
      calculateHousingCharge({
        houseType: enquiry.type,
        rates,
      });
    const cleanEstimateCharge = estimateCharge
      ? {
          description: String(estimateCharge.d).trim(),
          amount: Math.round(Number(estimateCharge.a) * 100) / 100,
        }
      : null;
    const cleanAdditionalCharges = additionalCharges.map((charge) => ({
      d: String(charge.d).trim(),
      a: Math.round(Number(charge.a) * 100) / 100,
    }));
    const estimate = calculateEstimate({
      houseType: enquiry.type,
      fromCity: enquiry.from,
      toCity: enquiry.to,
      packing: enquiry.pack,
      inv: enquiry.inv,
      ex: enquiry.ex,
      lift: enquiry.lift,
      floor: enquiry.floor,
      rates,
      insuranceRate,
    });
    const inventoryTotal =
      cleanAmountOverrides.inventoryTotal ?? baseInventoryTotal;
    const packingAmount =
      cleanAmountOverrides.packing ?? (estimate.packingCost || 0);
    const unpackingAmount =
      cleanAmountOverrides.unpacking ?? (estimate.unpackingCost || 0);
    const insuranceAmount =
      cleanAmountOverrides.insurance ??
      (enquiry.ex?.ins
        ? calculateInsuranceCharge(baseInventoryTotal, insuranceRate) ?? 0
        : 0);
    const pricing = calculateQuotationPricing({
      inventory,
      inventoryTotal,
      transportAmount,
      additionalCharges: [
        housingAmount,
        packingAmount,
        insuranceAmount,
        unpackingAmount,
        ...cleanAdditionalCharges.map((charge) => charge.a),
      ],
      taxRate: 0,
    });
    if (!pricing) {
      return "Quotation pricing contains an invalid amount.";
    }
    const parsedAdvanceAmount = Number(advanceAmount ?? 0);
    if (
      !Number.isFinite(parsedAdvanceAmount) ||
      parsedAdvanceAmount < 0
    ) {
      return "Advance amount must be a non-negative amount.";
    }
    const cleanAdvanceAmount =
      Math.round(parsedAdvanceAmount * 100) / 100;
    const preAdvanceTotal = cleanEstimateCharge?.amount ?? pricing.total;
    if (preAdvanceTotal <= 0) {
      return "The quotation total must be greater than ₹0.";
    }
    if (cleanAdvanceAmount >= preAdvanceTotal) {
      return "Advance amount must be less than the total amount.";
    }

    try {
      const payload = await saveAdminQuotationRequest(
        enquiry.mongoId,
        cleanAdditionalCharges,
        cleanEstimateCharge,
        cleanAmountOverrides,
        cleanAdvanceAmount
      );
      const updatedEnquiry = mapEnquiry(payload.data, inventoryItems);
      setEnquiries((previous) =>
        previous.map((item) =>
          item.id === enquiryId ? updatedEnquiry : item
        )
      );
      showToast(
        `Quotation ${updatedEnquiry.quote?.id || ""} saved. Status: Quotation Sent.`
      );
      return "";
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "Quotation could not be saved.";
    }
  };

  const updateEnquiry = async (enquiryId, details) => {
    try {
      const payload = await updateAdminEnquiryRequest(enquiryId, details);
      const updatedEnquiry = mapEnquiry(payload.data, inventoryItems);
      setEnquiries((previous) =>
        previous.map((item) =>
          item.mongoId === enquiryId ? updatedEnquiry : item
        )
      );
      showToast("Enquiry details updated.");
      return "";
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "Enquiry details could not be updated.";
    }
  };

  const updateEnquiryStatus = async (enquiryId, status) => {
    try {
      const payload = await updateAdminEnquiryStatusRequest(enquiryId, status);
      const updatedEnquiry = mapEnquiry(payload.data, inventoryItems);
      setEnquiries((previous) =>
        previous.map((item) =>
          item.mongoId === enquiryId ? updatedEnquiry : item
        )
      );
      showToast(`Enquiry status changed to ${status}.`);
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Enquiry status could not be updated."
      );
    }
  };

  const deleteEnquiry = (enquiryId) => {
    const enquiry = enquiries.find((item) => item.mongoId === enquiryId);
    if (!enquiry || enquiry.source === "Contact") return;
    if (enquiry.bookingId) {
      showToast("Booked enquiries cannot be deleted because they have operational records.");
      return;
    }

    openConfirm({
      title: "Delete this enquiry?",
      body: `This permanently deletes enquiry ${enquiry.id} and cannot be undone.`,
      okLabel: "Delete enquiry",
      onConfirm: async () => {
        try {
          await deleteAdminEnquiryRequest(enquiryId);
          setEnquiries((previous) =>
            previous.filter((item) => item.mongoId !== enquiryId)
          );
          setSelectedEnquiryId((selectedId) =>
            selectedId === enquiry.id ? "" : selectedId
          );
          await fetchEnquiries({ background: true });
          showToast("Enquiry deleted.");
        } catch (error) {
          showToast(
            error instanceof Error
              ? error.message
              : "Enquiry could not be deleted."
          );
        }
      },
    });
  };

  const convertToBooking = (enquiryId, onDone) => {
    const enquiry = enquiries.find((item) => item.id === enquiryId);
    if (!enquiry) return "Enquiry not found.";
    if (enquiry.bookingId) {
      return `Already booked as ${enquiry.bookingId}. One enquiry can have only one booking.`;
    }
    if (!enquiry.quote) {
      return "Save the quotation first, then approve it.";
    }
    if (!isQuoteSavedMatch(enquiry)) {
      return "The quotation has unsaved changes. Save it again before approving.";
    }

    openConfirm({
      title: "Approve this quotation?",
      body: `This approves ${enquiry.quote.id} (${formatINR(
        enquiry.quote.total
      )}) for ${enquiry.name} and creates one booking. The quotation will be locked.`,
      okLabel: "Approve and create booking",
      onConfirm: async () => {
        try {
          const payload = await approveAdminEnquiry(enquiry.mongoId);
          await fetchEnquiries({ background: true });
          showToast(
            `Booking ${payload.data.reference} created. Generate a tracking ID next.`
          );
          onDone?.();
        } catch (error) {
          showToast(
            error instanceof Error
              ? error.message
              : "Booking could not be created."
          );
        }
      },
    });
    return "";
  };

  const generateTrackingId = (bookingId) => {
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking || booking.tid) {
      showToast("This booking already has a tracking ID.");
      return;
    }

    openConfirm({
      title: "Generate a tracking ID?",
      body: `This creates a tracking ID for booking ${booking.id} (${booking.cust}).`,
      okLabel: "Generate ID",
      onConfirm: async () => {
        try {
          const payload = await createAdminTracking(booking.mongoId);
          await fetchEnquiries({ background: true });
          setAdminShipId(payload.data.trackingId);
          showToast(`Tracking ID ${payload.data.trackingId} created.`);
        } catch (error) {
          showToast(
            error instanceof Error
              ? error.message
              : "Tracking ID could not be created."
          );
        }
      },
    });
  };

  const updateShipmentStatus = (
    shipmentId,
    { stage, loc, eta, rem }
  ) => {
    const shipment = shipments[shipmentId];
    if (!shipment) return "Shipment not found.";

    const cleanLocation = String(loc || "").trim();
    const cleanRemark = String(rem || "").trim();
    const nextStage = Number(stage);

    if (cleanLocation.length < 2) {
      return "Enter the last known location (at least 2 letters).";
    }
    if (nextStage < shipment.st && !cleanRemark) {
      return "Add a remark explaining why the status is moving back.";
    }
    if (
      nextStage === shipment.st &&
      cleanLocation === shipment.loc &&
      eta === shipment.eta &&
      !cleanRemark
    ) {
      return "Nothing has changed. Change the status, location, date or remark first.";
    }

    const applyUpdate = async () => {
      try {
        await updateAdminShipment(shipmentId, {
          stage: nextStage,
          location: cleanLocation,
          eta,
          remark: cleanRemark,
        });
        await fetchEnquiries({ background: true });
        showToast("Update saved. Customers can see it on Track shipment.");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Shipment update could not be saved."
        );
      }
    };

    if (nextStage >= shipment.st && nextStage < 6) {
      void applyUpdate();
      return "";
    }

    openConfirm({
      title:
        nextStage === 6 ? "Mark as delivered?" : "Move the status backwards?",
      body:
        nextStage === 6
          ? `This marks ${shipmentId} as Delivered. You can still correct it later with a remark.`
          : `This moves ${shipmentId} back from ${SHIPMENT_STAGES[shipment.st]} to ${SHIPMENT_STAGES[nextStage]}. The earlier history stays on record.`,
      okLabel: "Confirm update",
      onConfirm: () => void applyUpdate(),
    });
    return "";
  };

  const generateInvoice = (bookingId) => {
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking || booking.invoice) {
      showToast("This booking already has an invoice.");
      return;
    }

    openConfirm({
      title: "Generate an invoice?",
      body: `This creates an invoice snapshot for booking ${booking.id} (${booking.cust}) for ${formatINR(
        booking.amt || 0
      )}. The amount and quotation details are saved with the invoice.`,
      okLabel: "Generate invoice",
      onConfirm: async () => {
        try {
          const payload = await createAdminInvoice(booking.mongoId);
          setBookings((previous) =>
            previous.map((item) =>
              item.id === bookingId ? mapBooking(payload.data) : item
            )
          );
          showToast(`Invoice reference ${payload.data.invoiceId} created.`);
        } catch (error) {
          showToast(
            error instanceof Error
              ? error.message
              : "Invoice could not be created."
          );
        }
      },
    });
  };

  const shareInvoice = async (bookingId) => {
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking?.invoice || !booking.cid) {
      showToast("This invoice is not linked to an eligible customer account.");
      return;
    }
    try {
      const payload = await shareAdminInvoiceRequest(booking.mongoId);
      setBookings((previous) =>
        previous.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                invoice: {
                  ...item.invoice,
                  sharedAt: payload.data.sharedAt,
                },
              }
            : item
        )
      );
      showToast(`Invoice ${payload.data.invoiceId} shared with the customer.`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Invoice could not be shared."
      );
    }
  };

  const updateContactStatus = async (contactId, status) => {
    try {
      const payload = await updateAdminContact(contactId, status);
      const updatedMessage = mapContactMessage(payload.data);
      setEnquiries((previous) =>
        previous.map((item) =>
          item.mongoId === contactId ? updatedMessage : item
        )
      );
      await fetchEnquiries({ background: true });
      showToast("Contact enquiry status updated.");
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Contact enquiry status could not be updated."
      );
    }
  };

  const value = {
    brand,
    phone,
    contactEmail,
    logoUrl,
    rates,
    insuranceRate,
    inventoryItems,
    distancePricing,
    defaultRatePerKm,
    taxRate,
    paymentInformation,
    quotationTerms,
    enquiries,
    customers,
    customersPagination,
    customersLoading,
    customersError,
    customerSearch,
    setCustomerSearch,
    customerPage,
    setCustomerPage,
    refreshCustomers: fetchCustomers,
    updateCustomerStatus,
    enquiryLoading,
    enquiryError,
    dashboardStats,
    refreshEnquiries: fetchEnquiries,
    bookings,
    shipments,
    auth,
    authChecking,
    role,
    selectedEnquiryId,
    setSelectedEnquiryId,
    adminShipId,
    setAdminShipId,
    toast,
    showToast,
    saveAdminSettings,
    saveAdminProfile,
    changeAdminPassword,
    modal,
    openConfirm,
    closeConfirm,
    completeAdminLogin,
    logoutAdmin,
    updateQuotationLine,
    addQuotationLine,
    removeQuotationLine,
    saveQuotation,
    convertToBooking,
    generateTrackingId,
    updateShipmentStatus,
    generateInvoice,
    shareInvoice,
    updateEnquiry,
    updateEnquiryStatus,
    deleteEnquiry,
    updateContactStatus,
    adminUser,
  };

  return (
    <AdminAppContext.Provider value={value}>
      {children}
    </AdminAppContext.Provider>
  );
}
