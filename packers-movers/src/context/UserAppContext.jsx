import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { UserAppContext } from "./useUserApp";
import {
  HOUSE_RATES,
  PHONE,
  normalizeBrand,
  validateQuoteStep,
} from "@shared/data/mockData";
import {
  calculateInventoryItemTotal,
  resolveInventorySubtotal,
  resolveInventoryUnitPrice,
} from "@shared/data/pricing.js";
import {
  loadStoredObject,
  parseStoredObject,
} from "@shared/services/storage";
import {
  acceptUserQuotation,
  createIdempotencyKey,
  getUserBookings,
  getUserEnquiries,
  getUserInvoices,
  getUserShipments,
  getPublicInventoryCatalog,
  getPublicSettings,
  getApiErrorMessage,
  loginUser,
  logoutUserSession,
  refreshUserSession,
  registerUser,
  submitEnquiryRequest,
} from "@shared/services/api";

const INITIAL_QUOTE = {
  step: 1,
  name: "",
  phone: "",
  email: "",
  from: "",
  fpin: "",
  to: "",
  tpin: "",
  date: "",
  type: "2 BHK",
  inv: {},
  pack: "Full packing",
  floor: "",
  lift: "Yes",
  notes: "",
  ex: {},
  files: [],
  sent: "",
  err: "",
  fe: {},
  submitting: false,
};

const UPLOADABLE_MEDIA_TYPES = new Set([
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/ogg",
  "video/quicktime",
  "video/webm",
]);

const SETTINGS_STORAGE_KEY = "swiftmove.settings";

function normalizeSettings(settings) {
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
    rates,
  };
}

function loadSettings() {
  return normalizeSettings(loadStoredObject(SETTINGS_STORAGE_KEY, {}));
}


function formatRecordDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function mapInventorySnapshot(items = []) {
  return items.map((item) => {
    const unitPrice = resolveInventoryUnitPrice(item, [], {
      snapshotOnly: true,
    });
    const pricedItem = { ...item, unitPrice };
    return {
      ...pricedItem,
      totalPrice: calculateInventoryItemTotal(pricedItem),
    };
  });
}

function mapUserEnquiry(enquiry, userId, invoice) {
  const quotation = enquiry.quotation;
  const quotationInventory = mapInventorySnapshot(
    quotation?.inventory?.length > 0
      ? quotation.inventory
      : enquiry.inventorySnapshot || []
  );
  const inventoryTotal = resolveInventorySubtotal(
    quotationInventory,
    quotation?.inventoryTotal
  );
  const quoteLines = (quotation?.lines || []).map((line) => ({
    d: line.description,
    a: line.amount,
  }));
  return {
    id: enquiry.reference || enquiry._id,
    mongoId: enquiry._id,
    cid: userId,
    name: enquiry.name,
    phone: enquiry.phone,
    email: enquiry.email || "",
    from: enquiry.pickup?.city || "",
    fpin: enquiry.pickup?.pin || "",
    to: enquiry.destination?.city || "",
    tpin: enquiry.destination?.pin || "",
    route: enquiry.route,
    date: formatRecordDate(enquiry.movingDate),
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
    files: enquiry.files || [],
    inv: Object.fromEntries(
      enquiry.inventory instanceof Map
        ? Array.from(enquiry.inventory.entries())
        : Object.entries(enquiry.inventory || {})
    ),
    inventorySnapshot: enquiry.inventorySnapshot || [],
    invoice: invoice || null,
    status: enquiry.status,
    quote: quotation
      ? {
          id: quotation.id,
          lines: quoteLines,
          inventory: quotationInventory,
          inventoryTotal,
          estimateCharge: quotation.estimateCharge
            ? {
                d: quotation.estimateCharge.description,
                a: Number(quotation.estimateCharge.amount) || 0,
              }
            : null,
          housingDescription: `Housing charge · ${enquiry.houseType}`,
          housingAmount: Number(quotation.housingAmount) || 0,
          taxRate: Number(quotation.taxRate) || 0,
          taxAmount: Number(quotation.taxAmount) || 0,
          transportAmount: quotation.transportAmount ?? null,
          distanceKm: quotation.distanceKm ?? null,
          total: quotation.total,
          saved: formatRecordDate(quotation.savedAt),
          approved: Boolean(quotation.approvedAt),
          accepted: quotation.acceptedAt
            ? formatRecordDate(quotation.acceptedAt)
            : "",
          company: {
            ...quotation.company,
            brand: normalizeBrand(quotation.company?.brand),
          },
          breakdownTotal:
            Number(quotation.breakdownTotal) || Number(quotation.total) || 0,
          advanceAmount: Number(quotation.advanceAmount) || 0,
          discount: Number(quotation.discount) || 0,
          terms: quotation.terms || "",
          validityDays: quotation.validityDays || 15,
          paymentInformation: quotation.paymentInformation || "",
        }
      : null,
    history: enquiry.history || [],
    statusHistory: enquiry.statusHistory || [],
  };
}

function mapUserInvoice(invoice) {
  const inventory = mapInventorySnapshot(invoice.inventory || []);
  return {
    id: invoice._id,
    invoiceId: invoice.invoiceId,
    enquiryId: invoice.enquiry?.reference || "",
    bookingReference: invoice.bookingReference,
    customerName: invoice.customerName,
    customerEmail: invoice.customerEmail || "",
    customerPhone: invoice.customerPhone || "",
    route: invoice.route,
    movingDate: formatRecordDate(invoice.movingDate),
    generatedAt: formatRecordDate(invoice.generatedAt),
    company: {
      ...invoice.company,
      brand: normalizeBrand(invoice.company?.brand),
    },
    breakdownTotal:
      Number(invoice.breakdownTotal) || Number(invoice.total) || 0,
    discount: Number(invoice.discount) || 0,
    lines: (invoice.lines || []).map((line) => ({
      description: line.description,
      amount: line.amount,
    })),
    inventory,
    inventoryTotal: resolveInventorySubtotal(inventory, invoice.inventoryTotal),
    estimateCharge: invoice.estimateCharge
      ? {
          d: invoice.estimateCharge.description,
          a: Number(invoice.estimateCharge.amount) || 0,
        }
      : null,
    housingDescription: invoice.housingDescription || "Housing charge",
    housingAmount: Number(invoice.housingAmount) || 0,
    taxRate: Number(invoice.taxRate) || 0,
    taxAmount: Number(invoice.taxAmount) || 0,
    total: invoice.total,
    terms: invoice.terms || "",
    paymentInformation: invoice.paymentInformation || "",
  };
}

function mapUserBooking(booking, userId) {
  return {
    id: booking.reference,
    mongoId: booking._id,
    enq: booking.enquiry?.reference || "",
    cid: userId,
    cust: booking.customerName,
    route: booking.route,
    date: formatRecordDate(booking.movingDate),
    createdAt: booking.createdAt,
    tid: booking.trackingId || "",
    qid: booking.quotationId,
    amt: booking.amount,
    inv: booking.invoiceId || "",
  };
}

function mapUserShipment(shipment) {
  return {
    trackingId: shipment.trackingId,
    cust: shipment.customerName,
    route: shipment.route,
    st: shipment.stage,
    loc: shipment.location,
    eta: formatRecordDate(shipment.eta),
    rem: shipment.remark || "",
    h: (shipment.history || []).map((entry) => [
      entry.stage,
      entry.location,
      formatRecordDate(entry.timestamp),
      entry.remark || "",
    ]),
  };
}

export function UserProvider({ children }) {
  const [initialSettings] = useState(loadSettings);
  const [brand, setBrand] = useState(initialSettings.brand);
  const [phone, setPhone] = useState(initialSettings.phone);
  const [contactEmail, setContactEmail] = useState(
    initialSettings.contactEmail
  );
  const [rates, setRates] = useState(initialSettings.rates);
  const [user, setUser] = useState(null);
  const [enquiries, setEnquiries] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [shipments, setShipments] = useState({});
  const [userInvoices, setUserInvoices] = useState([]);
  const [inventoryCatalog, setInventoryCatalog] = useState([]);
  const [inventoryCatalogLoading, setInventoryCatalogLoading] = useState(true);
  const [inventoryCatalogError, setInventoryCatalogError] = useState("");
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [auth, setAuth] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTrackId, setActiveTrackId] = useState("");
  const [quote, setQuote] = useState(INITIAL_QUOTE);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState(null);
  const [authModal, setAuthModal] = useState(null);

  const currentCustomerId = user?.id || "";
  const toastTimer = useRef(null);
  const submittingRef = useRef(false);
  const submissionKeyRef = useRef("");
  const uploadFilesRef = useRef([]);
  const currentCustomerIdRef = useRef(currentCustomerId);
  const recordsOwnerRef = useRef("");
  const recordsRequestRef = useRef(null);
  currentCustomerIdRef.current = currentCustomerId;

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  const refreshInventoryCatalog = useCallback(async () => {
    try {
      const payload = await getPublicInventoryCatalog();
      const catalog = payload?.data || [];
      setInventoryCatalog(catalog);
      setInventoryCatalogError("");
      return catalog;
    } catch (error) {
      setInventoryCatalogError(
        "The inventory list could not be loaded. Please try again later."
      );
      throw error;
    }
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.storageArea !== window.localStorage) return;

      try {
        if (event.key === SETTINGS_STORAGE_KEY) {
          const nextSettings = normalizeSettings(
            event.newValue
              ? parseStoredObject(event.newValue, SETTINGS_STORAGE_KEY)
              : {}
          );
          setBrand(nextSettings.brand);
          setPhone(nextSettings.phone);
          setContactEmail(nextSettings.contactEmail);
          setRates(nextSettings.rates);
        }
      } catch (error) {
        console.error("Unable to sync user data from another tab.", error);
        showToast("Some changes from another tab could not be loaded.");
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [showToast]);

  useEffect(() => {
    let active = true;
    getPublicSettings()
      .then((settingsPayload) => {
        if (!active) return;
        if (settingsPayload?.data) {
          const settings = normalizeSettings(settingsPayload.data);
          setBrand(settings.brand);
          setPhone(settings.phone);
          setContactEmail(settings.contactEmail);
          setRates(settings.rates);
        }
      })
      .catch((error) => {
        if (!active) return;
        console.error("Unable to load public company settings.", error);
      });

    refreshInventoryCatalog()
      .catch((error) => {
        if (active) {
          console.error("Unable to load the public inventory catalogue.", error);
        }
      })
      .finally(() => {
        if (active) setInventoryCatalogLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshInventoryCatalog]);

  const fetchUserRecords = useCallback(async (userId) => {
    const [
      enquiryPayload,
      bookingPayload,
      shipmentPayload,
      invoicePayload,
    ] = await Promise.all([
      getUserEnquiries(),
      getUserBookings(),
      getUserShipments(),
      getUserInvoices(),
    ]);
    if (currentCustomerIdRef.current !== userId) return;

    const invoices = (invoicePayload?.data || []).map(mapUserInvoice);
    const invoicesByEnquiry = new Map(
      (invoicePayload?.data || []).map((invoice, index) => [
        String(invoice.enquiry?._id || invoice.enquiry || ""),
        invoices[index],
      ])
    );
    setUserInvoices(invoices);
    setEnquiries((enquiryPayload?.data || []).map((item) =>
      mapUserEnquiry(
        item,
        userId,
        invoicesByEnquiry.get(String(item._id))
      )
    ));
    setBookings(
      (bookingPayload?.data || []).map((item) =>
        mapUserBooking(item, userId)
      )
    );
    setShipments(
      Object.fromEntries(
        (shipmentPayload?.data || []).map((item) => {
          const shipment = mapUserShipment(item);
          return [shipment.trackingId, shipment];
        })
      )
    );
    recordsOwnerRef.current = userId;
  }, []);

  const ensureUserRecords = useCallback((forceRefresh = false) => {
    if (!auth || !currentCustomerId) return Promise.resolve();
    if (!forceRefresh && recordsOwnerRef.current === currentCustomerId) {
      return Promise.resolve();
    }

    const pendingRequest = recordsRequestRef.current;
    if (pendingRequest?.userId === currentCustomerId) {
      return pendingRequest.promise;
    }

    const userId = currentCustomerId;
    setRecordsLoading(true);
    let trackedRequest;
    trackedRequest = fetchUserRecords(userId).finally(() => {
      if (recordsRequestRef.current?.promise === trackedRequest) {
        recordsRequestRef.current = null;
      }
      if (currentCustomerIdRef.current === userId) {
        setRecordsLoading(false);
      }
    });
    recordsRequestRef.current = { userId, promise: trackedRequest };
    return trackedRequest;
  }, [auth, currentCustomerId, fetchUserRecords]);

  useEffect(() => {
    let active = true;
    refreshUserSession()
      .then((session) => {
        if (!active || session?.user?.role !== "user") return;
        currentCustomerIdRef.current = session.user.id;
        setUser(session.user);
        setAuth(true);
      })
      .catch(() => {
        if (active) {
          currentCustomerIdRef.current = "";
          setUser(null);
          setAuth(false);
        }
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const openConfirm = ({ title, body, okLabel, onConfirm }) => {
    setModal({ title, body, okLabel, onConfirm });
  };

  const closeConfirm = () => setModal(null);

  const openAuthModal = (mode = "in") => {
    setAuthModal(mode);
  };

  const closeAuthModal = () => setAuthModal(null);

  const setQuoteField = (key, value) => {
    setQuote((previous) => {
      const nextFieldErrors = { ...previous.fe };
      delete nextFieldErrors[key];
      return {
        ...previous,
        [key]: value,
        fe: nextFieldErrors,
      };
    });
  };

  const setQuoteExtra = (key, checked) => {
    setQuote((previous) => ({
      ...previous,
      ex: { ...previous.ex, [key]: checked },
    }));
  };

  const updateInventoryQty = (item, delta) => {
    setQuote((previous) => {
      const nextValue = Math.max(
        0,
        (previous.inv[item] || 0) + delta
      );
      const nextFieldErrors = { ...previous.fe };
      delete nextFieldErrors.inv;
      return {
        ...previous,
        inv: { ...previous.inv, [item]: nextValue },
        fe: nextFieldErrors,
        err: nextFieldErrors.inv ? previous.err : "",
      };
    });
  };

  const clearInventory = () => {
    setQuote((previous) => ({ ...previous, inv: {} }));
  };

  const handleQuoteFiles = (fileList) => {
    let message = "";
    const accepted = [];
    const acceptedFiles = [];
    Array.from(fileList || []).forEach((file) => {
      if (!UPLOADABLE_MEDIA_TYPES.has(file.type)) {
        message = `This image or video format is not supported. Skipped: ${file.name}`;
      } else if (file.size > 20 * 1024 * 1024) {
        message = `Files must be 20 MB or smaller. Skipped: ${file.name}`;
      } else if (acceptedFiles.length >= 10) {
        message = "You can add up to 10 files. Extra files were skipped.";
      } else {
        accepted.push(file.name);
        acceptedFiles.push(file);
      }
    });
    uploadFilesRef.current = acceptedFiles;
    setQuote((previous) => ({
      ...previous,
      files: accepted,
      err: message,
    }));
  };

  const nextQuoteStep = () => {
    const errors = validateQuoteStep(quote, quote.step);
    const keys = Object.keys(errors);
    if (keys.length) {
      setQuote((previous) => ({
        ...previous,
        fe: errors,
        err: errors.inv || "Please fix the highlighted fields.",
      }));
      return false;
    }
    setQuote((previous) => ({
      ...previous,
      fe: {},
      err: "",
      step: Math.min(5, previous.step + 1),
    }));
    return true;
  };

  const prevQuoteStep = () => {
    setQuote((previous) => ({
      ...previous,
      err: "",
      fe: {},
      step: Math.max(1, previous.step - 1),
    }));
  };

  const jumpQuoteStep = (targetStep) => {
    setQuote((previous) => ({
      ...previous,
      err: "",
      fe: {},
      step: targetStep,
    }));
  };

  const resetQuote = () => {
    submittingRef.current = false;
    submissionKeyRef.current = "";
    const currentCustomer = auth ? user : null;
    setQuote({
      ...INITIAL_QUOTE,
      name: currentCustomer ? currentCustomer.name : "",
      phone: currentCustomer ? currentCustomer.phone : "",
      email: currentCustomer ? currentCustomer.email || "" : "",
    });
  };

  const applyQuickEstimate = ({
    houseType,
    fromCity,
    toCity,
    name,
    phone,
    email,
  }) => {
    const currentCustomer = auth ? user : null;

    setQuote((previous) => {
      const base = previous.sent
        ? {
            ...INITIAL_QUOTE,
            name: currentCustomer ? currentCustomer.name : "",
            phone: currentCustomer ? currentCustomer.phone : "",
            email: currentCustomer ? currentCustomer.email || "" : "",
          }
        : previous;

      return {
        ...base,
        name: name !== undefined ? name : base.name,
        phone: phone !== undefined ? phone : base.phone,
        email: email !== undefined ? email : base.email,
        type: houseType || base.type,
        from: fromCity !== undefined ? fromCity : base.from,
        to: toCity !== undefined ? toCity : base.to,
        step: 2,
        err: "",
        fe: {},
      };
    });
  };

  const submitEnquiry = async () => {
    if (submittingRef.current) return false;
    for (let step = 1; step <= 4; step += 1) {
      const errors = validateQuoteStep(quote, step);
      if (Object.keys(errors).length) {
        setQuote((previous) => ({
          ...previous,
          step,
          fe: errors,
          err: "Please fix the highlighted fields before submitting.",
        }));
        return false;
      }
    }

    submittingRef.current = true;
    submissionKeyRef.current ||= createIdempotencyKey();
    setQuote((previous) => ({
      ...previous,
      submitting: true,
      err: "",
      fe: {},
    }));

    try {
      const payload = await submitEnquiryRequest(
        {
          name: quote.name.trim(),
          phone: quote.phone.trim(),
          email: quote.email.trim(),
          from: quote.from.trim(),
          fpin: quote.fpin,
          to: quote.to.trim(),
          tpin: quote.tpin,
          date: quote.date,
          type: quote.type,
          pack: quote.pack,
          floor: quote.floor,
          lift: quote.lift,
          inv: Object.fromEntries(
            Object.entries(quote.inv).filter(([, quantity]) => quantity > 0)
          ),
          ex: { ...quote.ex },
          notes: quote.notes.trim(),
          files: [],
        },
        submissionKeyRef.current,
        uploadFilesRef.current
      );
      const reference =
        payload?.data?.reference || payload?.data?.id || "";
      const submittedAt = new Date().toISOString();
      setEnquiries((previous) => [
        {
          id: reference,
          mongoId: payload?.data?.id,
          cid: currentCustomerId,
          name: quote.name.trim(),
          phone: quote.phone.trim(),
          email: quote.email.trim(),
          from: quote.from.trim(),
          fpin: quote.fpin,
          to: quote.to.trim(),
          tpin: quote.tpin,
          route: `${quote.from.trim()} → ${quote.to.trim()}`,
          date: quote.date,
          createdAt: submittedAt,
          type: quote.type,
          pack: quote.pack,
          floor: String(quote.floor),
          lift: quote.lift,
          ex: { ...quote.ex },
          notes: quote.notes.trim(),
          files: payload?.data?.files || [...quote.files],
          inv: Object.fromEntries(
            Object.entries(quote.inv).filter(([, quantity]) => quantity > 0)
          ),
          status: payload?.data?.status || "New",
        },
        ...previous,
      ]);

      setQuote((previous) => ({
        ...previous,
        sent: reference,
        submitting: false,
        err: "",
        fe: {},
      }));
      uploadFilesRef.current = [];
      return true;
    } catch (error) {
      setQuote((previous) => ({
        ...previous,
        submitting: false,
        err: getApiErrorMessage(error),
      }));
      return false;
    } finally {
      submittingRef.current = false;
    }
  };

  const completeUserLogin = async (session) => {
    if (session?.user?.role !== "user") {
      throw new Error("This account does not have customer access.");
    }
    const signedInUser = session.user;
    currentCustomerIdRef.current = signedInUser.id;
    recordsOwnerRef.current = "";
    recordsRequestRef.current = null;
    setEnquiries([]);
    setBookings([]);
    setShipments({});
    setUserInvoices([]);
    setUser(signedInUser);
    setAuth(true);
    setAuthChecking(false);
    setQuote((previous) => {
      if (previous.sent) return previous;
      const nextFieldErrors = { ...previous.fe };
      delete nextFieldErrors.name;
      delete nextFieldErrors.phone;
      delete nextFieldErrors.email;
      return {
        ...previous,
        name: signedInUser.name,
        phone: signedInUser.phone,
        email: signedInUser.email || "",
        fe: nextFieldErrors,
        err: Object.keys(nextFieldErrors).length ? previous.err : "",
      };
    });
    showToast("You are logged in.");
  };

  const loginCustomer = async (credentials) => {
    const session = await loginUser(credentials);
    await completeUserLogin(session);
  };

  const registerCustomer = async (details) => {
    const session = await registerUser(details);
    await completeUserLogin(session);
  };

  const logoutCustomer = async () => {
    await logoutUserSession();
    currentCustomerIdRef.current = "";
    recordsOwnerRef.current = "";
    recordsRequestRef.current = null;
    setUser(null);
    setEnquiries([]);
    setBookings([]);
    setShipments({});
    setUserInvoices([]);
    setRecordsLoading(false);
    setAuth(false);
    showToast("You have logged out.");
  };

  const acceptQuotation = (enquiryId) => {
    const enquiry = enquiries.find((item) => item.id === enquiryId);
    if (
      !auth ||
      !enquiry ||
      enquiry.cid !== currentCustomerId ||
      !enquiry.quote ||
      enquiry.quote.approved ||
      enquiry.quote.accepted
    ) {
      return;
    }

    openConfirm({
      title: "Accept this quotation?",
      body: `You are telling our team you want to book with quotation ${enquiry.quote.id}. Our team will then confirm your booking.`,
      okLabel: "Accept quotation",
      onConfirm: async () => {
        try {
          const payload = await acceptUserQuotation(enquiry.mongoId);
          const updatedEnquiry = mapUserEnquiry(
            payload.data,
            user.id,
            enquiry.invoice
          );
          setEnquiries((previous) =>
            previous.map((item) =>
              item.id === enquiryId ? updatedEnquiry : item
            )
          );
          showToast(
            "Quotation accepted. Waiting for our team to confirm the booking."
          );
        } catch (error) {
          showToast(getApiErrorMessage(error));
        }
      },
    });
  };

  const value = {
    brand,
    phone,
    contactEmail,
    rates,
    user,
    userInvoices,
    inventoryCatalog,
    inventoryCatalogLoading,
    inventoryCatalogError,
    refreshInventoryCatalog,
    enquiries,
    bookings,
    shipments,
    recordsLoading,
    ensureUserRecords,
    auth,
    authChecking,
    currentCustomerId,
    activeTrackId,
    setActiveTrackId,
    quote,
    toast,
    showToast,
    modal,
    openConfirm,
    closeConfirm,
    authModal,
    openAuthModal,
    closeAuthModal,
    setQuoteField,
    setQuoteExtra,
    updateInventoryQty,
    clearInventory,
    handleQuoteFiles,
    nextQuoteStep,
    prevQuoteStep,
    jumpQuoteStep,
    resetQuote,
    applyQuickEstimate,
    submitEnquiry,
    loginCustomer,
    registerCustomer,
    logoutCustomer,
    acceptQuotation,
  };

  return (
    <UserAppContext.Provider value={value}>
      {children}
    </UserAppContext.Provider>
  );
}
