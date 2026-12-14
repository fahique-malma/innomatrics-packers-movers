import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { UserAppContext } from "./useUserApp";
import {
  BRAND,
  DEMO_OTP,
  HOUSE_RATES,
  PHONE,
  SAMPLE_BOOKINGS,
  SAMPLE_CUSTOMERS,
  SAMPLE_ENQUIRIES,
  SAMPLE_SHIPMENTS,
  formatNow,
  normalizePhone10,
  validateQuoteStep,
} from "@shared/data/mockData";
import {
  loadStoredCollection,
  loadStoredObject,
  parseStoredCollection,
  parseStoredObject,
  saveStoredValue,
} from "@shared/services/storage";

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

function loadSettings() {
  return normalizeSettings(loadStoredObject(SETTINGS_STORAGE_KEY, {}));
}

function withoutSampleEnquiries(enquiries) {
  const sampleIds = new Set(SAMPLE_ENQUIRIES.map((enquiry) => enquiry.id));
  return enquiries.filter((enquiry) => !sampleIds.has(enquiry.id));
}

function loadStoredEnquiries() {
  return [
    ...SAMPLE_ENQUIRIES,
    ...withoutSampleEnquiries(
      loadStoredCollection(ENQUIRIES_STORAGE_KEY, [])
    ),
  ];
}

function withoutSampleBookings(bookings) {
  const sampleIds = new Set(SAMPLE_BOOKINGS.map((booking) => booking.id));
  return bookings.filter((booking) => !sampleIds.has(booking.id));
}

function loadStoredBookings() {
  return [
    ...SAMPLE_BOOKINGS,
    ...withoutSampleBookings(loadStoredCollection(BOOKINGS_STORAGE_KEY, [])),
  ];
}

function loadStoredShipments() {
  return {
    ...SAMPLE_SHIPMENTS,
    ...loadStoredObject(SHIPMENTS_STORAGE_KEY, {}),
  };
}

function nextNumericId(items, prefix, initialValue) {
  const highestId = items.reduce((highest, item) => {
    const value = Number(String(item.id || "").slice(prefix.length));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, initialValue - 1);
  return Math.max(initialValue, highestId + 1);
}

export function UserProvider({ children }) {
  const [initialSettings] = useState(loadSettings);
  const [brand, setBrand] = useState(initialSettings.brand);
  const [phone, setPhone] = useState(initialSettings.phone);
  const [rates, setRates] = useState(initialSettings.rates);
  const [customers, setCustomers] = useState(() =>
    loadStoredCollection(CUSTOMERS_STORAGE_KEY, SAMPLE_CUSTOMERS)
  );
  const [enquiries, setEnquiries] = useState(loadStoredEnquiries);
  const [bookings, setBookings] = useState(loadStoredBookings);
  const [shipments, setShipments] = useState(loadStoredShipments);
  const [auth, setAuth] = useState(false);
  const [role, setRole] = useState(null);
  const [currentCustomerId, setCurrentCustomerId] = useState("C4");
  const [activeTrackId, setActiveTrackId] = useState("");
  const [quote, setQuote] = useState(INITIAL_QUOTE);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState(null);
  const [authModal, setAuthModal] = useState(null);

  const nextCounters = useRef({
    cust: nextNumericId(customers, "C", 5),
    enq: nextNumericId(enquiries, "ENQ-", 2105),
  });
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  useEffect(() => {
    saveStoredValue(CUSTOMERS_STORAGE_KEY, customers);
  }, [customers]);

  useEffect(() => {
    saveStoredValue(ENQUIRIES_STORAGE_KEY, enquiries);
  }, [enquiries]);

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
        if (event.key === CUSTOMERS_STORAGE_KEY) {
          const nextCustomers = event.newValue
            ? parseStoredCollection(event.newValue, CUSTOMERS_STORAGE_KEY)
            : SAMPLE_CUSTOMERS;
          setCustomers(nextCustomers);
          nextCounters.current.cust = nextNumericId(nextCustomers, "C", 5);
        }

        if (event.key === ENQUIRIES_STORAGE_KEY) {
          const nextEnquiries = event.newValue
            ? withoutSampleEnquiries(
                parseStoredCollection(event.newValue, ENQUIRIES_STORAGE_KEY)
              )
            : [];
          setEnquiries([...SAMPLE_ENQUIRIES, ...nextEnquiries]);
          nextCounters.current.enq = nextNumericId(
            nextEnquiries,
            "ENQ-",
            2105
          );
        }

        if (event.key === BOOKINGS_STORAGE_KEY) {
          const nextBookings = event.newValue
            ? withoutSampleBookings(
                parseStoredCollection(event.newValue, BOOKINGS_STORAGE_KEY)
              )
            : [];
          setBookings([...SAMPLE_BOOKINGS, ...nextBookings]);
        }

        if (event.key === SHIPMENTS_STORAGE_KEY) {
          setShipments({
            ...SAMPLE_SHIPMENTS,
            ...(event.newValue
              ? parseStoredObject(event.newValue, SHIPMENTS_STORAGE_KEY)
              : {}),
          });
        }

        if (event.key === SETTINGS_STORAGE_KEY) {
          const nextSettings = normalizeSettings(
            event.newValue
              ? parseStoredObject(event.newValue, SETTINGS_STORAGE_KEY)
              : {}
          );
          setBrand(nextSettings.brand);
          setPhone(nextSettings.phone);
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
    Array.from(fileList || []).forEach((file) => {
      if (!/^(image|video)\//.test(file.type)) {
        message = `Only photos and videos are accepted. Skipped: ${file.name}`;
      } else {
        accepted.push(file.name);
      }
    });
    if (accepted.length > 10) {
      accepted.length = 10;
      message = "You can add up to 10 files. Extra files were skipped.";
    }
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
    const currentCustomer = auth
      ? customers.find((customer) => customer.id === currentCustomerId)
      : null;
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
    const currentCustomer = auth
      ? customers.find((customer) => customer.id === currentCustomerId)
      : null;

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

  const submitEnquiry = () => {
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

    const activeCustomer = auth
      ? customers.find((customer) => customer.id === currentCustomerId)
      : null;
    const effectivePhone = activeCustomer
      ? activeCustomer.phone
      : quote.phone.trim();
    const effectiveEmail =
      quote.email.trim() ||
      (activeCustomer ? activeCustomer.email || "" : "");
    const cleanPhone = normalizePhone10(effectivePhone);
    let customer = customers.find(
      (item) => normalizePhone10(item.phone) === cleanPhone
    );
    let customerId;

    if (!customer) {
      customerId = `C${nextCounters.current.cust++}`;
      const newCustomer = {
        id: customerId,
        name: quote.name.trim(),
        phone: cleanPhone,
        email: effectiveEmail,
      };
      setCustomers((previous) => [...previous, newCustomer]);
    } else {
      customerId = customer.id;
      if (!customer.email && effectiveEmail) {
        setCustomers((previous) =>
          previous.map((item) =>
            item.id === customerId
              ? { ...item, email: effectiveEmail }
              : item
          )
        );
      }
    }

    const enquiryId = `ENQ-${nextCounters.current.enq++}`;
    const route = `${quote.from.trim()} → ${quote.to.trim()}`;
    const createdAt = formatNow();
    const baseTransport =
      Math.round(((Number(rates[quote.type]) || 12000) * 0.7) / 100) *
      100;

    const newEnquiry = {
      id: enquiryId,
      cid: customerId,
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
        Object.entries(quote.inv).filter(([, quantity]) => quantity > 0)
      ),
      status: "New",
      lines: [
        { d: `Transport (${route})`, a: baseTransport },
        { d: "Packing material and labour", a: 4500 },
        { d: "Loading and unloading", a: 2500 },
        { d: "Transit insurance", a: 1500 },
      ],
    };

    setEnquiries((previous) => [newEnquiry, ...previous]);
    setCurrentCustomerId(customerId);
    setQuote((previous) => ({
      ...previous,
      sent: enquiryId,
      err: "",
      fe: {},
    }));
    return true;
  };

  const completeDemoLogin = ({ cid, pendingSignup }) => {
    let targetId = cid;
    let targetCustomer = customers.find(
      (customer) => customer.id === cid
    );

    if (pendingSignup) {
      targetId = `C${nextCounters.current.cust++}`;
      targetCustomer = {
        id: targetId,
        name: pendingSignup.name,
        phone: pendingSignup.phone,
        email: pendingSignup.email,
      };
      setCustomers((previous) => [...previous, targetCustomer]);
    }

    setCurrentCustomerId(targetId);
    setRole("user");
    setAuth(true);

    if (targetCustomer) {
      setQuote((previous) => {
        if (previous.sent) return previous;
        const nextFieldErrors = { ...previous.fe };
        delete nextFieldErrors.name;
        delete nextFieldErrors.phone;
        delete nextFieldErrors.email;
        return {
          ...previous,
          name: targetCustomer.name,
          phone: targetCustomer.phone,
          email: targetCustomer.email || "",
          fe: nextFieldErrors,
          err: Object.keys(nextFieldErrors).length ? previous.err : "",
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
      onConfirm: () => {
        const acceptedAt = formatNow();
        setEnquiries((previous) =>
          previous.map((item) =>
            item.id === enquiryId && item.quote && !item.quote.accepted
              ? {
                  ...item,
                  quote: { ...item.quote, accepted: acceptedAt },
                  history: [
                    ...(item.history || []),
                    {
                      stage: 1,
                      title: "Quotation accepted",
                      timestamp: acceptedAt,
                      description: `Quotation ${item.quote.id} accepted by customer.`,
                    },
                  ],
                }
              : item
          )
        );
        showToast(
          "Quotation accepted. Waiting for our team to confirm the booking."
        );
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
    completeDemoLogin,
    logoutCustomer,
    acceptQuotation,
    demoOtp: DEMO_OTP,
  };

  return (
    <UserAppContext.Provider value={value}>
      {children}
    </UserAppContext.Provider>
  );
}
