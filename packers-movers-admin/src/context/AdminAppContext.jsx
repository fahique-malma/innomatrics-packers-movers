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
  isQuoteSavedMatch,
} from "@shared/data/mockData";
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
  getAdminShipments,
  getAdminUsers,
  getPublicContent,
  loginAdmin,
  logoutAdminSession,
  refreshAdminSession,
  saveAdminQuotation as saveAdminQuotationRequest,
  updateAdminContact,
  updateAdminEnquiry as updateAdminEnquiryRequest,
  updateAdminEnquiryStatus as updateAdminEnquiryStatusRequest,
  updateAdminProfile,
  updateAdminSettings,
  updateAdminShipment,
  updateAdminUserStatus,
} from "@shared/services/api";
import { summarizeEnquiryStats } from "./adminStats.js";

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
    contactEmail:
      typeof settings.contactEmail === "string" ? settings.contactEmail : "",
    rates,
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

function mapEnquiry(enquiry) {
  const quotation = enquiry.quotation;
  const customer =
    enquiry.user && typeof enquiry.user === "object" ? enquiry.user : {};
  const quoteLines = (quotation?.lines || []).map((line) => ({
    d: line.description,
    a: line.amount,
  }));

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
    files: enquiry.files || [],
    inv: Object.fromEntries(
      enquiry.inventory instanceof Map
        ? Array.from(enquiry.inventory.entries())
        : Object.entries(enquiry.inventory || {})
    ),
    status: enquiry.status,
    bookingId: enquiry.booking
      ? typeof enquiry.booking === "object"
        ? enquiry.booking.reference || String(enquiry.booking._id || "")
        : String(enquiry.booking)
      : "",
    requestType: "Quote request",
    source: "Quote",
    lines: quoteLines.length ? quoteLines : [{ d: "", a: "" }],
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
  const [rates, setRates] = useState(HOUSE_RATES);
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
            ...databaseEnquiries.map(mapEnquiry),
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

    fetchEnquiries();
    getPublicContent()
      .then((payload) => {
        const settings = payload?.data?.settings;
        if (!settings) return;
        const normalized = normalizeAdminSettings(settings);
        setBrand(normalized.brand);
        setPhone(normalized.phone);
        setContactEmail(normalized.contactEmail);
        setRates(normalized.rates);
      })
      .catch((error) => {
        console.error("Unable to load company settings.", error);
        showToast("Company settings could not be loaded.");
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
    if (!nextBrand) return "Enter a company name.";
    if (!nextPhone) return "Enter a phone number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(nextContactEmail)) {
      return "Enter a valid contact email.";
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
      const payload = await updateAdminSettings({
        brand: nextBrand,
        phone: nextPhone,
        contactEmail: nextContactEmail,
        rates: nextRates,
      });
      const nextSettings = normalizeAdminSettings(payload.data);
      setBrand(nextSettings.brand);
      setPhone(nextSettings.phone);
      setContactEmail(nextSettings.contactEmail);
      setRates(nextSettings.rates);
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

  const saveQuotation = async (enquiryId) => {
    const enquiry = enquiries.find((item) => item.id === enquiryId);
    if (!enquiry) return "Enquiry not found.";
    if (enquiry.bookingId) {
      return "This enquiry is already booked, so its quotation is locked.";
    }

    const lines = enquiry.lines || [];
    if (!lines.length) return "Add at least one quotation line.";
    if (lines.some((line) => !String(line.d).trim())) {
      return "Enter a description for every quotation line.";
    }
    if (
      lines.some(
        (line) =>
          line.a === "" ||
          line.a === null ||
          line.a === undefined ||
          !(Number(line.a) >= 0)
      )
    ) {
      return "Every amount must be a number, 0 or more.";
    }

    const total = lines.reduce(
      (sum, line) => sum + (Number(line.a) || 0),
      0
    );
    if (total <= 0) {
      return "Quotation total must be greater than ₹0. Enter a positive amount.";
    }

    const cleanLines = lines.map((line) => ({
      d: String(line.d).trim(),
      a: Number(line.a),
    }));
    try {
      const payload = await saveAdminQuotationRequest(
        enquiry.mongoId,
        cleanLines
      );
      const updatedEnquiry = mapEnquiry(payload.data);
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
      const updatedEnquiry = mapEnquiry(payload.data);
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
      const updatedEnquiry = mapEnquiry(payload.data);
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
    rates,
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
