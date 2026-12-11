import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppContext } from "./useApp";
import {
  ADMIN_ACCOUNT,
  BRAND,
  DEMO_OTP,
  HOUSE_RATES,
  PHONE,
  SAMPLE_CUSTOMERS,
  SAMPLE_ENQUIRIES,
  SHIPMENT_STAGES,
  formatINR,
  formatNow,
  isQuoteSavedMatch,
  normalizePhone10,
  validateQuoteStep,
} from "../data/mockData";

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
};

const CUSTOMERS_STORAGE_KEY = "swiftmove.customers";
const ENQUIRIES_STORAGE_KEY = "swiftmove.enquiries";
const BOOKINGS_STORAGE_KEY = "swiftmove.bookings";
const SHIPMENTS_STORAGE_KEY = "swiftmove.shipments";
const SETTINGS_STORAGE_KEY = "swiftmove.settings";

function parseStoredCollection(value, key) {
  const parsed = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new TypeError(`Stored ${key} data must be an array.`);
  }
  return parsed;
}

function parseStoredObject(value, key) {
  const parsed = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new TypeError(`Stored ${key} data must be an object.`);
  }
  return parsed;
}

function loadStoredCollection(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? parseStoredCollection(stored, key) : fallback;
  } catch (error) {
    console.error(`Unable to load ${key} from local storage.`, error);
    return fallback;
  }
}

function loadStoredObject(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? parseStoredObject(stored, key) : fallback;
  } catch (error) {
    console.error(`Unable to load ${key} from local storage.`, error);
    return fallback;
  }
}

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
      typeof settings.phone === "string" && settings.phone.trim()
        ? settings.phone
        : PHONE,
    rates,
  };
}

function loadAdminSettings() {
  return normalizeAdminSettings(loadStoredObject(SETTINGS_STORAGE_KEY, {}));
}

function withoutSampleEnquiries(enquiries) {
  const sampleIds = new Set(SAMPLE_ENQUIRIES.map((enquiry) => enquiry.id));
  return enquiries.filter((enquiry) => !sampleIds.has(enquiry.id));
}

function loadStoredEnquiries() {
  return withoutSampleEnquiries(
    loadStoredCollection(ENQUIRIES_STORAGE_KEY, [])
  );
}

function nextNumericId(items, prefix, initialValue) {
  const highestId = items.reduce((highest, item) => {
    const value = Number(String(item.id || "").slice(prefix.length));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, initialValue - 1);
  return Math.max(initialValue, highestId + 1);
}

export function AppProvider({ children }) {
  const [initialSettings] = useState(loadAdminSettings);
  const [brand, setBrand] = useState(initialSettings.brand);
  const [phone, setPhone] = useState(initialSettings.phone);
  const [rates, setRates] = useState(initialSettings.rates);

  const [customers, setCustomers] = useState(() =>
    loadStoredCollection(CUSTOMERS_STORAGE_KEY, SAMPLE_CUSTOMERS)
  );
  const [enquiries, setEnquiries] = useState(loadStoredEnquiries);
  const [bookings, setBookings] = useState(() =>
    loadStoredCollection(BOOKINGS_STORAGE_KEY, [])
  );
  const [shipments, setShipments] = useState(() =>
    loadStoredObject(SHIPMENTS_STORAGE_KEY, {})
  );

  const [auth, setAuth] = useState(false);
  const [role, setRole] = useState(null);
  const [currentCustomerId, setCurrentCustomerId] = useState("C4");
  const [selectedEnquiryId, setSelectedEnquiryId] = useState("ENQ-2101");
  const [activeTrackId, setActiveTrackId] = useState("");
  const [adminShipId, setAdminShipId] = useState("");

  const [quote, setQuote] = useState(INITIAL_QUOTE);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState(null);
  const [authModal, setAuthModal] = useState(null); // null | "in" | "up"

  const nextCounters = useRef({
    cust: nextNumericId(customers, "C", 5),
    enq: nextNumericId(enquiries, "ENQ-", 2105),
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

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CUSTOMERS_STORAGE_KEY,
        JSON.stringify(customers)
      );
    } catch (error) {
      console.error("Unable to save customers to local storage.", error);
    }
  }, [customers]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ENQUIRIES_STORAGE_KEY,
        JSON.stringify(enquiries)
      );
    } catch (error) {
      console.error("Unable to save enquiries to local storage.", error);
    }
  }, [enquiries]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        BOOKINGS_STORAGE_KEY,
        JSON.stringify(bookings)
      );
    } catch (error) {
      console.error("Unable to save bookings to local storage.", error);
    }
  }, [bookings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SHIPMENTS_STORAGE_KEY,
        JSON.stringify(shipments)
      );
    } catch (error) {
      console.error("Unable to save shipments to local storage.", error);
    }
  }, [shipments]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.storageArea !== window.localStorage) return;

      try {
        if (event.key === CUSTOMERS_STORAGE_KEY) {
          const nextCustomers = event.newValue
            ? parseStoredCollection(event.newValue, CUSTOMERS_STORAGE_KEY)
            : SAMPLE_CUSTOMERS;
          setCustomers(nextCustomers);
          nextCounters.current.cust = nextNumericId(
            nextCustomers,
            "C",
            5
          );
        }

        if (event.key === ENQUIRIES_STORAGE_KEY) {
          const nextEnquiries = event.newValue
            ? withoutSampleEnquiries(
                parseStoredCollection(
                  event.newValue,
                  ENQUIRIES_STORAGE_KEY
                )
              )
            : [];
          setEnquiries(nextEnquiries);
          nextCounters.current.enq = nextNumericId(
            nextEnquiries,
            "ENQ-",
            2105
          );
        }

        if (event.key === BOOKINGS_STORAGE_KEY) {
          const nextBookings = event.newValue
            ? parseStoredCollection(event.newValue, BOOKINGS_STORAGE_KEY)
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
          setShipments(
            event.newValue
              ? parseStoredObject(event.newValue, SHIPMENTS_STORAGE_KEY)
              : {}
          );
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

  const openAuthModal = (mode = "in") => {
    setAuthModal(mode);
  };

  const closeAuthModal = () => {
    setAuthModal(null);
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
      if (String(rawRate ?? "").trim() === "" || !Number.isFinite(rate) || rate < 0) {
        return `Enter a valid non-negative rate for ${houseType}.`;
      }
      nextRates[houseType] = rate;
    }

    const nextSettings = {
      brand: nextBrand,
      phone: nextPhone,
      rates: nextRates,
    };

    try {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(nextSettings)
      );
    } catch (error) {
      console.error("Unable to save admin settings to local storage.", error);
      return "Settings could not be saved in this browser.";
    }

    setBrand(nextSettings.brand);
    setPhone(nextSettings.phone);
    setRates(nextSettings.rates);
    showToast("Settings saved.");
    return "";
  };

  const setQuoteField = (key, value) => {
    setQuote((prev) => {
      const nextFe = { ...prev.fe };
      delete nextFe[key];
      return { ...prev, [key]: value, fe: nextFe };
    });
  };

  const setQuoteExtra = (key, checked) => {
    setQuote((prev) => ({
      ...prev,
      ex: { ...prev.ex, [key]: checked },
    }));
  };

  const updateInventoryQty = (item, delta) => {
    setQuote((prev) => {
      const nextVal = Math.max(0, (prev.inv[item] || 0) + delta);
      const nextFe = { ...prev.fe };
      delete nextFe.inv;
      return {
        ...prev,
        inv: { ...prev.inv, [item]: nextVal },
        fe: nextFe,
        err: nextFe.inv ? prev.err : "",
      };
    });
  };

  const clearInventory = () => {
    setQuote((prev) => ({ ...prev, inv: {} }));
  };

  const handleQuoteFiles = (fileList) => {
    let msg = "";
    const ok = [];
    Array.from(fileList || []).forEach((f) => {
      if (!/^(image|video)\//.test(f.type)) {
        msg = `Only photos and videos are accepted. Skipped: ${f.name}`;
      } else {
        ok.push(f.name);
      }
    });
    if (ok.length > 10) {
      ok.length = 10;
      msg = "You can add up to 10 files. Extra files were skipped.";
    }
    setQuote((prev) => ({ ...prev, files: ok, err: msg }));
  };

  const nextQuoteStep = () => {
    const errors = validateQuoteStep(quote, quote.step);
    const keys = Object.keys(errors);
    if (keys.length) {
      setQuote((prev) => ({
        ...prev,
        fe: errors,
        err: errors.inv || "Please fix the highlighted fields.",
      }));
      return false;
    }
    setQuote((prev) => ({
      ...prev,
      fe: {},
      err: "",
      step: Math.min(5, prev.step + 1),
    }));
    return true;
  };

  const prevQuoteStep = () => {
    setQuote((prev) => ({
      ...prev,
      err: "",
      fe: {},
      step: Math.max(1, prev.step - 1),
    }));
  };

  const jumpQuoteStep = (targetStep) => {
    setQuote((prev) => ({ ...prev, err: "", fe: {}, step: targetStep }));
  };

  const resetQuote = () => {
    const currentCust = auth
      ? customers.find((c) => c.id === currentCustomerId)
      : null;
    setQuote({
      ...INITIAL_QUOTE,
      name: currentCust ? currentCust.name : "",
      phone: currentCust ? currentCust.phone : "",
      email: currentCust ? currentCust.email || "" : "",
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
    const currentCust = auth
      ? customers.find((c) => c.id === currentCustomerId)
      : null;

    setQuote((prev) => {
      const base = prev.sent
        ? {
            ...INITIAL_QUOTE,
            name: currentCust ? currentCust.name : "",
            phone: currentCust ? currentCust.phone : "",
            email: currentCust ? currentCust.email || "" : "",
          }
        : prev;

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

  const submitEnquiry = () => {
    for (let s = 1; s <= 4; s++) {
      const errors = validateQuoteStep(quote, s);
      if (Object.keys(errors).length) {
        setQuote((prev) => ({
          ...prev,
          step: s,
          fe: errors,
          err: "Please fix the highlighted fields before submitting.",
        }));
        return false;
      }
    }

    const activeCust = auth
      ? customers.find((c) => c.id === currentCustomerId)
      : null;
    const effectivePhone = activeCust ? activeCust.phone : quote.phone.trim();
    const effectiveEmail =
      quote.email.trim() || (activeCust ? activeCust.email || "" : "");

    const clean10 = normalizePhone10(effectivePhone);
    let cust = customers.find((c) => normalizePhone10(c.phone) === clean10);
    let custId;

    if (!cust) {
      custId = `C${nextCounters.current.cust++}`;
      const newCust = {
        id: custId,
        name: quote.name.trim(),
        phone: clean10,
        email: effectiveEmail,
      };
      setCustomers((prev) => [...prev, newCust]);
    } else {
      custId = cust.id;
      if (!cust.email && effectiveEmail) {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === custId ? { ...c, email: effectiveEmail } : c
          )
        );
      }
    }

    const enqId = `ENQ-${nextCounters.current.enq++}`;
    const route = `${quote.from.trim()} → ${quote.to.trim()}`;
    const createdAt = formatNow();
    const baseTransport =
      Math.round(((Number(rates[quote.type]) || 12000) * 0.7) / 100) * 100;

    const newEnquiry = {
      id: enqId,
      cid: custId,
      name: quote.name.trim(),
      phone: effectivePhone,
      email: effectiveEmail,
      from: quote.from.trim(),
      fpin: quote.fpin,
      to: quote.to.trim(),
      tpin: quote.tpin,
      route,
      createdAt,
      history: [
        {
          stage: 0,
          title: "Enquiry received",
          timestamp: createdAt,
          description: "Your moving request was submitted.",
        },
      ],
      type: quote.type,
      date: quote.date,
      pack: quote.pack,
      floor: String(quote.floor),
      lift: quote.lift,
      ex: { ...quote.ex },
      notes: quote.notes.trim(),
      files: [...quote.files],
      inv: Object.fromEntries(
        Object.entries(quote.inv).filter(([, qty]) => qty > 0)
      ),
      status: "New",
      lines: [
        { d: `Transport (${route})`, a: baseTransport },
        { d: "Packing material and labour", a: 4500 },
        { d: "Loading and unloading", a: 2500 },
        { d: "Transit insurance", a: 1500 },
      ],
    };

    setEnquiries((prev) => [newEnquiry, ...prev]);
    setCurrentCustomerId(custId);
    setSelectedEnquiryId(enqId);
    setQuote((prev) => ({
      ...prev,
      sent: enqId,
      err: "",
      fe: {},
    }));
    return true;
  };

  const completeDemoLogin = ({ cid, pendingSignup, loginRole = "user" }) => {
    if (loginRole === "admin") {
      setCurrentCustomerId(ADMIN_ACCOUNT.id);
      setRole("admin");
      setAuth(true);
      showToast("Logged in as Admin.");
      return;
    }

    let targetId = cid;
    let targetCust = customers.find((c) => c.id === cid);

    if (pendingSignup) {
      targetId = `C${nextCounters.current.cust++}`;
      targetCust = {
        id: targetId,
        name: pendingSignup.name,
        phone: pendingSignup.phone,
        email: pendingSignup.email,
      };
      setCustomers((prev) => [...prev, targetCust]);
    }

    setCurrentCustomerId(targetId);
    setRole("user");
    setAuth(true);

    if (targetCust) {
      setQuote((prev) => {
        if (prev.sent) return prev;
        const nextErrors = { ...prev.fe };
        delete nextErrors.name;
        delete nextErrors.phone;
        delete nextErrors.email;
        return {
          ...prev,
          name: targetCust.name,
          phone: targetCust.phone,
          email: targetCust.email || "",
          fe: nextErrors,
          err: Object.keys(nextErrors).length ? prev.err : "",
        };
      });
    }

    showToast("You are logged in.");
  };

  const logoutCustomer = () => {
    setAuth(false);
    setRole(null);
    showToast("You have logged out.");
  };

  const acceptQuotation = (enqId) => {
    const enq = enquiries.find((e) => e.id === enqId);
    if (
      !auth ||
      !enq ||
      enq.cid !== currentCustomerId ||
      !enq.quote ||
      enq.quote.approved ||
      enq.quote.accepted
    ) {
      return;
    }
    openConfirm({
      title: "Accept this quotation?",
      body: `You are telling our team you want to book with quotation ${enq.quote.id} (${formatINR(
        enq.quote.total
      )}, before tax). Our team will then confirm your booking.`,
      okLabel: "Accept quotation",
      onConfirm: () => {
        const acceptedAt = formatNow();
        setEnquiries((prev) =>
          prev.map((e) =>
            e.id === enqId && e.quote && !e.quote.accepted
              ? {
                  ...e,
                  quote: { ...e.quote, accepted: acceptedAt },
                  history: [
                    ...(e.history || []),
                    {
                      stage: 1,
                      title: "Quotation accepted",
                      timestamp: acceptedAt,
                      description: `Quotation ${e.quote.id} accepted by customer.`,
                    },
                  ],
                }
              : e
          )
        );
        showToast(
          "Quotation accepted. Waiting for our team to confirm the booking."
        );
      },
    });
  };

  const updateQuotationLine = (enqId, index, field, value) => {
    setEnquiries((prev) =>
      prev.map((e) => {
        if (e.id !== enqId) return e;
        const nextLines = [...(e.lines || [])];
        nextLines[index] = {
          ...nextLines[index],
          [field]: field === "a" ? (value === "" ? NaN : Number(value)) : value,
        };
        return { ...e, lines: nextLines };
      })
    );
  };

  const addQuotationLine = (enqId) => {
    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === enqId
          ? { ...e, lines: [...(e.lines || []), { d: "", a: 0 }] }
          : e
      )
    );
  };

  const removeQuotationLine = (enqId, index) => {
    const enq = enquiries.find((e) => e.id === enqId);
    if (!enq || (enq.lines || []).length < 2) {
      return "A quotation needs at least one line.";
    }
    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === enqId
          ? { ...e, lines: e.lines.filter((_, idx) => idx !== index) }
          : e
      )
    );
    return "";
  };

  const saveQuotation = (enqId) => {
    const enq = enquiries.find((e) => e.id === enqId);
    if (!enq) return "Enquiry not found.";
    if (enq.bookingId) {
      return "This enquiry is already booked, so its quotation is locked.";
    }
    const lines = enq.lines || [];
    if (lines.some((l) => !String(l.d).trim())) {
      return "Every line needs a description.";
    }
    if (lines.some((l) => !(Number(l.a) >= 0))) {
      return "Every amount must be a number, 0 or more.";
    }
    const total = lines.reduce((sum, l) => sum + (Number(l.a) || 0), 0);
    if (total <= 0) {
      return "The total must be more than ₹0.";
    }

    const cleanLines = lines.map((l) => ({
      d: String(l.d).trim(),
      a: Number(l.a),
    }));
    const quoteId = enq.quote ? enq.quote.id : `Q-${nextCounters.current.qt++}`;
    const quoteSavedAt = formatNow();

    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === enqId
          ? {
              ...e,
              status: e.status === "New" ? "Quoted" : e.status,
              quote: {
                id: quoteId,
                lines: cleanLines,
                total,
                saved: quoteSavedAt,
                approved: false,
              },
              history: [
                ...(e.history || []),
                {
                  stage: 1,
                  title: "Quotation prepared",
                  timestamp: quoteSavedAt,
                  description: `Quotation ${quoteId} saved.`,
                },
              ],
            }
          : e
      )
    );

    showToast(`Quotation ${quoteId} saved. Status: Quoted.`);
    return "";
  };

  const convertToBooking = (enqId, onDone) => {
    const enq = enquiries.find((e) => e.id === enqId);
    if (!enq) return "Enquiry not found.";
    if (enq.bookingId) {
      return `Already booked as ${enq.bookingId}. One enquiry can have only one booking.`;
    }
    if (!enq.quote) {
      return "Save the quotation first, then approve it.";
    }
    if (!isQuoteSavedMatch(enq)) {
      return "The quotation has unsaved changes. Save it again before approving.";
    }

    openConfirm({
      title: "Approve this quotation?",
      body: `This approves ${enq.quote.id} (${formatINR(
        enq.quote.total
      )}) for ${enq.name} and creates one booking. The quotation will be locked.`,
      okLabel: "Approve and create booking",
      onConfirm: () => {
        const bkId = `BK-${nextCounters.current.bk++}`;
        const bookingCreatedAt = formatNow();
        setEnquiries((prev) =>
          prev.map((e) =>
            e.id === enqId
              ? {
                  ...e,
                  bookingId: bkId,
                  status: "Booked",
                  quote: { ...e.quote, approved: true },
                  history: [
                    ...(e.history || []),
                    {
                      stage: 2,
                      title: "Booking confirmed",
                      timestamp: bookingCreatedAt,
                      description: `Booking ${bkId} is confirmed.`,
                    },
                  ],
                }
              : e
          )
        );
        setBookings((prev) => [
          ...prev,
          {
            id: bkId,
            enq: enq.id,
            cid: enq.cid,
            cust: enq.name,
            route: enq.route,
            date: enq.date,
            createdAt: bookingCreatedAt,
            tid: "",
            qid: enq.quote.id,
            amt: enq.quote.total,
          },
        ]);
        showToast(`Booking ${bkId} created. Generate a tracking ID next.`);
        onDone?.();
      },
    });
    return "";
  };

  const generateTrackingId = (bookingId) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking || booking.tid) {
      showToast("This booking already has a tracking ID.");
      return;
    }

    openConfirm({
      title: "Generate a tracking ID?",
      body: `This creates a tracking ID for booking ${booking.id} (${booking.cust}). The customer can then look it up on Track shipment.`,
      okLabel: "Generate ID",
      onConfirm: () => {
        const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        let tid;
        do {
          tid = "SM-";
          for (let i = 0; i < 6; i++) {
            tid += chars[Math.floor(Math.random() * chars.length)];
          }
        } while (shipments[tid] || bookings.some((b) => b.tid === tid));

        const origin = booking.route.split(" → ")[0] || "Origin";
        const trackingCreatedAt = formatNow();
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, tid } : b))
        );
        setEnquiries((prev) =>
          prev.map((enquiry) =>
            enquiry.id === booking.enq
              ? {
                  ...enquiry,
                  history: [
                    ...(enquiry.history || []),
                    {
                      stage: 2,
                      title: "Tracking ID created",
                      timestamp: trackingCreatedAt,
                      description: `Tracking ID ${tid} created.`,
                    },
                  ],
                }
              : enquiry
          )
        );
        setShipments((prev) => ({
          ...prev,
          [tid]: {
            cust: booking.cust,
            route: booking.route,
            st: 0,
            loc: origin,
            eta: "",
            rem: "",
            h: [[0, origin, trackingCreatedAt, "Booking confirmed"]],
          },
        }));
        setAdminShipId(tid);
        setActiveTrackId(tid);
        showToast(`Tracking ID ${tid} created.`);
      },
    });
  };

  const updateShipmentStatus = (shipId, { stage, loc, eta, rem }) => {
    const sh = shipments[shipId];
    if (!sh) return "Shipment not found.";
    const cleanLoc = String(loc || "").trim();
    const cleanRem = String(rem || "").trim();
    const nextStage = Number(stage);

    if (cleanLoc.length < 2) {
      return "Enter the last known location (at least 2 letters).";
    }
    if (nextStage < sh.st && !cleanRem) {
      return "Add a remark explaining why the status is moving back.";
    }
    if (eta && eta < sh.h[0][2].slice(0, 10)) {
      return "Expected delivery cannot be before the booking date.";
    }
    if (
      nextStage === sh.st &&
      cleanLoc === sh.loc &&
      eta === sh.eta &&
      !cleanRem
    ) {
      return "Nothing has changed. Change the status, location, date or remark first.";
    }

    const applyUpdate = () => {
      const timestamp = formatNow();
      setShipments((prev) => ({
        ...prev,
        [shipId]: {
          ...prev[shipId],
          st: nextStage,
          loc: cleanLoc,
          eta,
          rem: cleanRem && cleanRem !== "—" ? cleanRem : prev[shipId].rem,
          h: [
            ...prev[shipId].h,
            [nextStage, cleanLoc, timestamp, cleanRem || "—"],
          ],
        },
      }));
      const booking = bookings.find((item) => item.tid === shipId);
      if (booking) {
        setEnquiries((prev) =>
          prev.map((enquiry) =>
            enquiry.id === booking.enq
              ? {
                  ...enquiry,
                  history: [
                    ...(enquiry.history || []),
                    {
                      stage: 2 + nextStage,
                      title: SHIPMENT_STAGES[nextStage],
                      timestamp,
                      description: `${cleanLoc}${
                        cleanRem ? ` · ${cleanRem}` : ""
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

    if (nextStage >= sh.st && nextStage < 6) {
      applyUpdate();
      return "";
    }

    openConfirm({
      title:
        nextStage === 6 ? "Mark as delivered?" : "Move the status backwards?",
      body:
        nextStage === 6
          ? `This marks ${shipId} as Delivered. You can still correct it later with a remark.`
          : `This moves ${shipId} back from ${SHIPMENT_STAGES[sh.st]} to ${SHIPMENT_STAGES[nextStage]}. The earlier history stays on record.`,
      okLabel: "Confirm update",
      onConfirm: applyUpdate,
    });
    return "";
  };

  const generateInvoice = (bookingId) => {
    const booking = bookings.find((b) => b.id === bookingId);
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
        const invId = `INV-${nextCounters.current.inv++}`;
        setBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId && !b.inv ? { ...b, inv: invId } : b
          )
        );
        showToast(`Sample invoice ${invId} created.`);
      },
    });
  };

  const value = {
    brand,
    phone,
    rates,
    customers,
    enquiries,
    bookings,
    shipments,
    auth,
    role,
    currentCustomerId,
    selectedEnquiryId,
    setSelectedEnquiryId,
    activeTrackId,
    setActiveTrackId,
    adminShipId,
    setAdminShipId,
    quote,
    toast,
    showToast,
    saveAdminSettings,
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
    completeDemoLogin,
    logoutCustomer,
    acceptQuotation,
    updateQuotationLine,
    addQuotationLine,
    removeQuotationLine,
    saveQuotation,
    convertToBooking,
    generateTrackingId,
    updateShipmentStatus,
    generateInvoice,
    demoOtp: DEMO_OTP,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
