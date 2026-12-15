import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AdminAppContext } from "./useAdminApp";
import {
  BRAND,
  HOUSE_RATES,
  PHONE,
  SHIPMENT_STAGES,
  formatINR,
  formatNow,
  isQuoteSavedMatch,
} from "@shared/data/mockData";
import {
  loadStoredCollection,
  loadStoredObject,
  parseStoredCollection,
  parseStoredObject,
  saveStoredValue,
} from "@shared/services/storage";
import {
  ApiRequestError,
  getAdminContacts,
  getAdminEnquiries,
  loginAdmin,
  logoutAdminSession,
  refreshAdminSession,
} from "@shared/services/api";
import { summarizeEnquiryStats } from "./adminStats.js";

const BOOKINGS_STORAGE_KEY = "swiftmove.bookings";
const SHIPMENTS_STORAGE_KEY = "swiftmove.shipments";
const SETTINGS_STORAGE_KEY = "swiftmove.settings";

function normalizeAdminSettings(settings) {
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
    brand:
      typeof settings.brand === "string" && settings.brand.trim()
        ? settings.brand
        : BRAND,
    phone:
      typeof settings.phone === "string" &&
      settings.phone.trim() &&
      settings.phone.trim() !== "+91 00000 00000"
        ? settings.phone
        : PHONE,
    rates,
  };
}

function loadAdminSettings() {
  return normalizeAdminSettings(loadStoredObject(SETTINGS_STORAGE_KEY, {}));
}

function withoutSampleBookings(bookings) {
  const sampleIds = new Set(["BK-5001"]);
  return bookings.filter((booking) => !sampleIds.has(booking.id));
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

function mapEnquiry(enquiry) {
  const quotation = enquiry.quotation;
  const quoteLines = (quotation?.lines || []).map((line) => ({
    d: line.description,
    a: line.amount,
  }));

  return {
    id: enquiry.reference || enquiry._id,
    mongoId: enquiry._id,
    cid: enquiry.user?._id || enquiry.user || "",
    name: enquiry.name,
    phone: enquiry.phone,
    email: enquiry.email || "",
    from: enquiry.pickup?.city || "",
    fpin: enquiry.pickup?.pin || "",
    to: enquiry.destination?.city || "",
    tpin: enquiry.destination?.pin || "",
    route: enquiry.route,
    date: formatDate(enquiry.movingDate),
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
    files: enquiry.files || [],
    inv: Object.fromEntries(
      enquiry.inventory instanceof Map
        ? Array.from(enquiry.inventory.entries())
        : Object.entries(enquiry.inventory || {})
    ),
    status: enquiry.status,
    requestType: "Quote request",
    source: "Quote",
    lines: quoteLines,
    quote: quotation
      ? {
          id: quotation.id,
          lines: quoteLines,
          total: quotation.total,
          saved: formatDate(quotation.savedAt),
          approved: Boolean(quotation.approvedAt),
          accepted: Boolean(quotation.acceptedAt),
        }
      : null,
    history: enquiry.history || [],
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

function loadStoredBookings() {
  return withoutSampleBookings(loadStoredCollection(BOOKINGS_STORAGE_KEY, []));
}

function loadStoredShipments() {
  const shipments = loadStoredObject(SHIPMENTS_STORAGE_KEY, {});
  delete shipments["SM-DEMO-1001"];
  return shipments;
}

function nextNumericId(items, prefix, initialValue) {
  const highestId = items.reduce((highest, item) => {
    const value = Number(String(item.id || "").slice(prefix.length));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, initialValue - 1);
  return Math.max(initialValue, highestId + 1);
}

export function AdminProvider({ children }) {
  const [initialSettings] = useState(loadAdminSettings);
  const [brand, setBrand] = useState(initialSettings.brand);
  const [phone, setPhone] = useState(initialSettings.phone);
  const [rates, setRates] = useState(initialSettings.rates);
  const [enquiries, setEnquiries] = useState([]);
  const [bookings, setBookings] = useState(loadStoredBookings);
  const [shipments, setShipments] = useState(loadStoredShipments);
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

  const nextCounters = useRef({
    bk: nextNumericId(bookings, "BK-", 5001),
    qt: nextNumericId(
      enquiries
        .filter((enquiry) => enquiry.quote?.id)
        .map((enquiry) => ({ id: enquiry.quote.id })),
      "Q-",
      3103
    ),
    inv: nextNumericId(
      bookings
        .filter((booking) => booking.inv)
        .map((booking) => ({ id: booking.inv })),
      "INV-",
      7001
    ),
  });
  const toastTimer = useRef(null);
  const enquiryFetchRef = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  const fetchEnquiries = useCallback(
    async ({ background = false } = {}) => {
      if (enquiryFetchRef.current) {
        return enquiryFetchRef.current;
      }

      if (!background) {
        setEnquiryLoading(true);
      }

      const request = (async () => {
        try {
          const [enquiryPayload, contactPayload] = await Promise.all([
            getAdminEnquiries(),
            getAdminContacts(),
          ]);
          const databaseEnquiries =
            enquiryPayload?.data?.enquiries || [];
          const contactMessages = contactPayload?.data || [];
          setEnquiries([
            ...databaseEnquiries.map(mapEnquiry),
            ...contactMessages.map(mapContactMessage),
          ]);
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

    fetchEnquiries();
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
  }, [auth, fetchEnquiries]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  useEffect(() => {
    saveStoredValue(BOOKINGS_STORAGE_KEY, bookings);
  }, [bookings]);

  useEffect(() => {
    saveStoredValue(SHIPMENTS_STORAGE_KEY, shipments);
  }, [shipments]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.storageArea !== window.localStorage) return;

      try {
        if (event.key === BOOKINGS_STORAGE_KEY) {
          const nextBookings = event.newValue
            ? withoutSampleBookings(
                parseStoredCollection(event.newValue, BOOKINGS_STORAGE_KEY)
              )
            : [];
          setBookings(nextBookings);
          nextCounters.current.bk = nextNumericId(
            nextBookings,
            "BK-",
            5001
          );
          nextCounters.current.inv = nextNumericId(
            nextBookings
              .filter((booking) => booking.inv)
              .map((booking) => ({ id: booking.inv })),
            "INV-",
            7001
          );
        }

        if (event.key === SHIPMENTS_STORAGE_KEY) {
          const nextShipments = event.newValue
            ? parseStoredObject(event.newValue, SHIPMENTS_STORAGE_KEY)
            : {};
          delete nextShipments["SM-DEMO-1001"];
          setShipments(nextShipments);
        }

        if (event.key === SETTINGS_STORAGE_KEY) {
          const nextSettings = normalizeAdminSettings(
            event.newValue
              ? parseStoredObject(event.newValue, SETTINGS_STORAGE_KEY)
              : {}
          );
          setBrand(nextSettings.brand);
          setPhone(nextSettings.phone);
          setRates(nextSettings.rates);
        }
      } catch (error) {
        console.error("Unable to sync admin data from another tab.", error);
        showToast("Some changes from another tab could not be loaded.");
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [showToast]);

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

  const saveAdminSettings = (settings) => {
    const nextBrand = String(settings.brand || "").trim();
    const nextPhone = String(settings.phone || "").trim();
    if (!nextBrand) return "Enter a company name.";
    if (!nextPhone) return "Enter a phone number.";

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

    const nextSettings = {
      brand: nextBrand,
      phone: nextPhone,
      rates: nextRates,
    };

    if (!saveStoredValue(SETTINGS_STORAGE_KEY, nextSettings)) {
      return "Settings could not be saved in this browser.";
    }

    setBrand(nextSettings.brand);
    setPhone(nextSettings.phone);
    setRates(nextSettings.rates);
    showToast("Settings saved.");
    return "";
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
    if (!enquiry || (enquiry.lines || []).length < 2) {
      return "A quotation needs at least one line.";
    }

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

  const saveQuotation = (enquiryId) => {
    const enquiry = enquiries.find((item) => item.id === enquiryId);
    if (!enquiry) return "Enquiry not found.";
    if (enquiry.bookingId) {
      return "This enquiry is already booked, so its quotation is locked.";
    }

    const lines = enquiry.lines || [];
    if (lines.some((line) => !String(line.d).trim())) {
      return "Every line needs a description.";
    }
    if (lines.some((line) => !(Number(line.a) >= 0))) {
      return "Every amount must be a number, 0 or more.";
    }

    const total = lines.reduce(
      (sum, line) => sum + (Number(line.a) || 0),
      0
    );
    if (total <= 0) return "The total must be more than ₹0.";

    const cleanLines = lines.map((line) => ({
      d: String(line.d).trim(),
      a: Number(line.a),
    }));
    const quoteId = enquiry.quote
      ? enquiry.quote.id
      : `Q-${nextCounters.current.qt++}`;
    const quoteSavedAt = formatNow();

    setEnquiries((previous) =>
      previous.map((item) =>
        item.id === enquiryId
          ? {
              ...item,
              status: item.status === "New" ? "Quoted" : item.status,
              quote: {
                id: quoteId,
                lines: cleanLines,
                total,
                saved: quoteSavedAt,
                approved: false,
              },
              history: [
                ...(item.history || []),
                {
                  stage: 1,
                  title: "Quotation prepared",
                  timestamp: quoteSavedAt,
                  description: `Quotation ${quoteId} saved.`,
                },
              ],
            }
          : item
      )
    );

    showToast(`Quotation ${quoteId} saved. Status: Quoted.`);
    return "";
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
      onConfirm: () => {
        const bookingId = `BK-${nextCounters.current.bk++}`;
        const bookingCreatedAt = formatNow();
        setEnquiries((previous) =>
          previous.map((item) =>
            item.id === enquiryId
              ? {
                  ...item,
                  bookingId,
                  status: "Booked",
                  quote: { ...item.quote, approved: true },
                  history: [
                    ...(item.history || []),
                    {
                      stage: 2,
                      title: "Booking confirmed",
                      timestamp: bookingCreatedAt,
                      description: `Booking ${bookingId} is confirmed.`,
                    },
                  ],
                }
              : item
          )
        );
        setBookings((previous) => [
          ...previous,
          {
            id: bookingId,
            enq: enquiry.id,
            cid: enquiry.cid,
            cust: enquiry.name,
            route: enquiry.route,
            date: enquiry.date,
            createdAt: bookingCreatedAt,
            tid: "",
            qid: enquiry.quote.id,
            amt: enquiry.quote.total,
          },
        ]);
        showToast(`Booking ${bookingId} created. Generate a tracking ID next.`);
        onDone?.();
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
      onConfirm: () => {
        const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        let trackingId;
        do {
          trackingId = "SM-";
          for (let i = 0; i < 6; i += 1) {
            trackingId += chars[Math.floor(Math.random() * chars.length)];
          }
        } while (
          shipments[trackingId] ||
          bookings.some((item) => item.tid === trackingId)
        );

        const origin = booking.route.split(" → ")[0] || "Origin";
        const trackingCreatedAt = formatNow();
        setBookings((previous) =>
          previous.map((item) =>
            item.id === bookingId ? { ...item, tid: trackingId } : item
          )
        );
        setEnquiries((previous) =>
          previous.map((enquiry) =>
            enquiry.id === booking.enq
              ? {
                  ...enquiry,
                  history: [
                    ...(enquiry.history || []),
                    {
                      stage: 2,
                      title: "Tracking ID created",
                      timestamp: trackingCreatedAt,
                      description: `Tracking ID ${trackingId} created.`,
                    },
                  ],
                }
              : enquiry
          )
        );
        setShipments((previous) => ({
          ...previous,
          [trackingId]: {
            cust: booking.cust,
            route: booking.route,
            st: 0,
            loc: origin,
            eta: "",
            rem: "",
            h: [[0, origin, trackingCreatedAt, "Booking confirmed"]],
          },
        }));
        setAdminShipId(trackingId);
        showToast(`Tracking ID ${trackingId} created.`);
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
    if (eta && eta < shipment.h[0][2].slice(0, 10)) {
      return "Expected delivery cannot be before the booking date.";
    }
    if (
      nextStage === shipment.st &&
      cleanLocation === shipment.loc &&
      eta === shipment.eta &&
      !cleanRemark
    ) {
      return "Nothing has changed. Change the status, location, date or remark first.";
    }

    const applyUpdate = () => {
      const timestamp = formatNow();
      setShipments((previous) => ({
        ...previous,
        [shipmentId]: {
          ...previous[shipmentId],
          st: nextStage,
          loc: cleanLocation,
          eta,
          rem:
            cleanRemark && cleanRemark !== "—"
              ? cleanRemark
              : previous[shipmentId].rem,
          h: [
            ...previous[shipmentId].h,
            [nextStage, cleanLocation, timestamp, cleanRemark || "—"],
          ],
        },
      }));

      const booking = bookings.find((item) => item.tid === shipmentId);
      if (booking) {
        setEnquiries((previous) =>
          previous.map((enquiry) =>
            enquiry.id === booking.enq
              ? {
                  ...enquiry,
                  history: [
                    ...(enquiry.history || []),
                    {
                      stage: 2 + nextStage,
                      title: SHIPMENT_STAGES[nextStage],
                      timestamp,
                      description: `${cleanLocation}${
                        cleanRemark ? ` · ${cleanRemark}` : ""
                      }`,
                    },
                  ],
                }
              : enquiry
          )
        );
      }
      showToast("Update saved. Customers see it on Track shipment.");
    };

    if (nextStage >= shipment.st && nextStage < 6) {
      applyUpdate();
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
      onConfirm: applyUpdate,
    });
    return "";
  };

  const generateInvoice = (bookingId) => {
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking || booking.inv) {
      showToast("This booking already has an invoice.");
      return;
    }

    openConfirm({
      title: "Generate an invoice?",
      body: `This creates a sample invoice for booking ${booking.id} (${booking.cust}) for ${formatINR(
        booking.amt || 0
      )} before tax.`,
      okLabel: "Generate invoice",
      onConfirm: () => {
        const invoiceId = `INV-${nextCounters.current.inv++}`;
        setBookings((previous) =>
          previous.map((item) =>
            item.id === bookingId && !item.inv
              ? { ...item, inv: invoiceId }
              : item
          )
        );
        showToast(`Sample invoice ${invoiceId} created.`);
      },
    });
  };

  const value = {
    brand,
    phone,
    rates,
    enquiries,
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
    adminUser,
  };

  return (
    <AdminAppContext.Provider value={value}>
      {children}
    </AdminAppContext.Provider>
  );
}
