import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Download,
  Eye,
  Mail,
  MessageCircle,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  createAdminProformaInvoice,
  getAdminNextProformaNumber,
  getAdminProformaInvoice,
  updateAdminProformaInvoice,
  updateAdminProformaInvoiceStatus,
} from "@shared/services/api";
import {
  calculateEstimate,
  calculateHousingCharge,
  calculateInsuranceCharge,
  calculateTransportationCharge,
} from "@shared/data/mockData";
import {
  calculateInventoryItemTotal,
  calculateInventorySubtotal,
  normalizeQuotationAmountOverrides,
} from "@shared/data/pricing.js";
import { useAdminApp } from "../context/useAdminApp";
import ProformaInvoicePreview from "./ProformaInvoicePreview";
import {
  buildProformaShareText,
  downloadProformaInvoicePdf,
} from "../utils/proformaDocument";

const DEFAULT_NOTE = "This is a Proforma Invoice, not a final tax invoice.";

function toDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function addDays(dateString, days) {
  const base = dateString ? new Date(`${dateString}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return "";
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

function roundCurrency(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function emptyRow() {
  return { description: "", quantity: 1, rate: 0 };
}

function buildRowsAndTotalsFromEnquiry(enquiry, { rates, insuranceRate }) {
  const quote = enquiry?.quote;
  const inventorySource = quote?.inventory?.length
    ? quote.inventory
    : enquiry?.inventorySnapshot || [];
  const movingItems = inventorySource.map((item) => {
    const unitPrice =
      item.unitPrice === null || item.unitPrice === undefined
        ? null
        : roundCurrency(item.unitPrice);
    const totalPrice =
      item.totalPrice === null || item.totalPrice === undefined
        ? calculateInventoryItemTotal({ ...item, unitPrice })
        : roundCurrency(item.totalPrice);
    return {
      name: item.name,
      quantity: Number(item.quantity) || 1,
      unitPrice,
      totalPrice,
    };
  });

  const overrides = normalizeQuotationAmountOverrides(quote?.amountOverrides);
  const inventoryTotal = roundCurrency(
    overrides.inventoryTotal ??
      quote?.inventoryTotal ??
      calculateInventorySubtotal(movingItems) ??
      0
  );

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

  const transportAmount = roundCurrency(
    overrides.transport ??
      quote?.transportAmount ??
      calculateTransportationCharge({
        houseType: enquiry.type,
        fromCity: enquiry.from,
        toCity: enquiry.to,
        rates,
      }) ??
      0
  );
  const packingAmount = roundCurrency(
    overrides.packing ?? (estimate.packingCost || 0)
  );
  const housingAmount = roundCurrency(
    overrides.housing ??
      quote?.housingAmount ??
      calculateHousingCharge({ houseType: enquiry.type, rates }) ??
      0
  );
  const insuranceAmount = roundCurrency(
    overrides.insurance ??
      (enquiry.ex?.ins
        ? calculateInsuranceCharge(inventoryTotal, insuranceRate) ?? 0
        : 0)
  );
  const unpackingAmount = roundCurrency(
    overrides.unpacking ?? (estimate.unpackingCost || 0)
  );

  const routeLabel =
    enquiry.from && enquiry.to
      ? `${enquiry.from} → ${enquiry.to}`
      : enquiry.route || "";

  let rows = [];
  if (quote?.lines?.length) {
    rows = quote.lines
      .filter((line) => String(line.d || "").trim())
      .map((line) => {
        const desc = String(line.d).trim();
        return {
          description:
            /^housing charge$/i.test(desc) && quote.housingDescription
              ? quote.housingDescription
              : desc,
          quantity: 1,
          rate: roundCurrency(line.a || 0),
        };
      });
  } else {
    rows = [
      {
        description: routeLabel
          ? `Transportation · ${routeLabel}`
          : "Transportation",
        quantity: 1,
        rate: transportAmount,
      },
      {
        description: "Packing charges",
        quantity: 1,
        rate: packingAmount,
      },
      {
        description:
          quote?.housingDescription ||
          (enquiry.type ? `Housing charge · ${enquiry.type}` : "Housing charge"),
        quantity: 1,
        rate: housingAmount,
      },
      {
        description: "Inventory total",
        quantity: 1,
        rate: inventoryTotal,
      },
      {
        description: "Insurance charges",
        quantity: 1,
        rate: insuranceAmount,
      },
      {
        description: "Unpacking charges",
        quantity: 1,
        rate: unpackingAmount,
      },
    ];
  }

  const discount = roundCurrency(Number(quote?.discount) || 0);
  const advanceRequested = roundCurrency(Number(quote?.advanceAmount) || 0);

  return {
    rows: rows.length ? rows : [emptyRow()],
    movingItems,
    inventoryTotal,
    discount,
    advanceRequested,
  };
}

const ProformaInvoiceForm = ({ mode = "create" }) => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const {
    brand,
    phone,
    contactEmail,
    rates,
    insuranceRate,
    paymentInformation,
    enquiries,
    bookings,
    showToast,
  } = useAdminApp();

  const company = useMemo(
    () => ({ brand, phone, contactEmail }),
    [brand, phone, contactEmail]
  );

  const today = toDateInput(new Date());
  const [piId, setPiId] = useState(id || "");
  const [piNumber, setPiNumber] = useState("Auto-generated");
  const [status, setStatus] = useState("Draft");
  const [linkedValue, setLinkedValue] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [enquiryId, setEnquiryId] = useState("");
  const [bookingReference, setBookingReference] = useState("");
  const [enquiryReference, setEnquiryReference] = useState("");
  const [quotationId, setQuotationId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [dropAddress, setDropAddress] = useState("");
  const [route, setRoute] = useState("");
  const [houseType, setHouseType] = useState("");
  const [packing, setPacking] = useState("");
  const [movingDate, setMovingDate] = useState("");
  const [movingItems, setMovingItems] = useState([]);
  const [inventoryTotal, setInventoryTotal] = useState(0);
  const [issueDate, setIssueDate] = useState(today);
  const [validUntilDate, setValidUntilDate] = useState(addDays(today, 15));
  const [items, setItems] = useState([
    { description: "Transportation", quantity: 1, rate: 0 },
    { description: "Packing charges", quantity: 1, rate: 0 },
    { description: "Housing charge", quantity: 1, rate: 0 },
    { description: "Inventory total", quantity: 1, rate: 0 },
    { description: "Insurance charges", quantity: 1, rate: 0 },
    { description: "Unpacking charges", quantity: 1, rate: 0 },
  ]);
  const [discount, setDiscount] = useState(0);
  const [advanceRequested, setAdvanceRequested] = useState(0);
  const [bankDetails, setBankDetails] = useState(paymentInformation || "");
  const [notes, setNotes] = useState(DEFAULT_NOTE);
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const autoAppliedRef = useRef(false);

  const quotationEnquiries = useMemo(
    () =>
      enquiries.filter(
        (enquiry) => enquiry.source !== "Contact" && (enquiry.quote || !enquiry.bookingId)
      ),
    [enquiries]
  );

  useEffect(() => {
    if (mode === "create" && !bankDetails && paymentInformation) {
      setBankDetails(paymentInformation);
    }
  }, [mode, paymentInformation, bankDetails]);

  useEffect(() => {
    if (mode !== "create") return;
    let active = true;
    getAdminNextProformaNumber(issueDate)
      .then((payload) => {
        if (active && payload?.data?.piNumber) {
          setPiNumber(payload.data.piNumber);
        }
      })
      .catch(() => {
        if (active) setPiNumber("Auto-generated");
      });
    return () => {
      active = false;
    };
  }, [mode, issueDate]);

  useEffect(() => {
    if (mode !== "edit" || !id) return;
    let active = true;
    setLoading(true);
    getAdminProformaInvoice(id)
      .then((payload) => {
        if (!active) return;
        const doc = payload?.data;
        if (!doc) {
          setError("Proforma invoice not found.");
          return;
        }
        setPiId(doc._id);
        setPiNumber(doc.piNumber);
        setStatus(doc.effectiveStatus || doc.status);
        setBookingId(doc.booking || "");
        setEnquiryId(doc.enquiry || "");
        setBookingReference(doc.bookingReference || "");
        setEnquiryReference(doc.enquiryReference || "");
        setQuotationId(doc.quotationId || "");
        if (doc.booking) {
          setLinkedValue(`booking:${doc.booking}`);
        } else if (doc.enquiry) {
          setLinkedValue(`enquiry:${doc.enquiry}`);
        } else {
          setLinkedValue("");
        }
        setCustomerName(doc.customerName || "");
        setCustomerPhone(doc.customerPhone || "");
        setCustomerEmail(doc.customerEmail || "");
        setPickupAddress(doc.pickupAddress || "");
        setDropAddress(doc.dropAddress || "");
        setRoute(doc.route || "");
        setHouseType(doc.houseType || "");
        setPacking(doc.packing || "");
        setMovingDate(toDateInput(doc.movingDate));
        setMovingItems(doc.movingItems || []);
        setInventoryTotal(Number(doc.inventoryTotal) || 0);
        setIssueDate(toDateInput(doc.issueDate) || today);
        setValidUntilDate(toDateInput(doc.validUntilDate) || addDays(today, 15));
        setItems(
          doc.items?.length
            ? doc.items.map((item) => ({
                description: item.description,
                quantity: Number(item.quantity) || 1,
                rate: Number(item.rate) || 0,
              }))
            : [emptyRow()]
        );
        setDiscount(Number(doc.discount) || 0);
        setAdvanceRequested(Number(doc.advanceRequested) || 0);
        setBankDetails(doc.bankDetails || "");
        setNotes(doc.notes || DEFAULT_NOTE);
        setError("");
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load proforma invoice.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, id, today]);

  const applyLinkedRecord = useCallback(
    (selection) => {
      setLinkedValue(selection);
      if (!selection) {
        setBookingId("");
        setEnquiryId("");
        setBookingReference("");
        setEnquiryReference("");
        setQuotationId("");
        setHouseType("");
        setPacking("");
        setMovingItems([]);
        setInventoryTotal(0);
        return;
      }

      const [kind, targetId] = selection.split(":");
      if (kind === "booking") {
        const booking = bookings.find(
          (item) => item.mongoId === targetId || item.id === targetId
        );
        if (!booking) return;
        const linkedEnquiry = enquiries.find(
          (item) => item.id === booking.enq
        );
        setBookingId(booking.mongoId || "");
        setBookingReference(booking.id || "");
        setEnquiryId(linkedEnquiry?.mongoId || "");
        setEnquiryReference(linkedEnquiry?.id || booking.enq || "");
        setQuotationId(booking.qid || linkedEnquiry?.quote?.id || "");
        setCustomerName(booking.cust || linkedEnquiry?.name || "");
        setCustomerPhone(booking.phone || linkedEnquiry?.phone || "");
        setCustomerEmail(booking.email || linkedEnquiry?.email || "");
        setPickupAddress(
          linkedEnquiry
            ? [linkedEnquiry.from, linkedEnquiry.fpin].filter(Boolean).join(" ")
            : booking.route?.split(" → ")[0] || ""
        );
        setDropAddress(
          linkedEnquiry
            ? [linkedEnquiry.to, linkedEnquiry.tpin].filter(Boolean).join(" ")
            : booking.route?.split(" → ")[1] || ""
        );
        setRoute(booking.route || linkedEnquiry?.route || "");
        setHouseType(linkedEnquiry?.type || "");
        setPacking(linkedEnquiry?.pack || "");
        setMovingDate(linkedEnquiry?.dateInput || "");

        if (linkedEnquiry) {
          const data = buildRowsAndTotalsFromEnquiry(linkedEnquiry, {
            rates,
            insuranceRate,
          });
          setMovingItems(data.movingItems);
          setInventoryTotal(data.inventoryTotal);
          setItems(data.rows);
          setDiscount(data.discount);
          setAdvanceRequested(data.advanceRequested);
          if (linkedEnquiry.quote?.terms) {
            setNotes(`${linkedEnquiry.quote.terms}\n\n${DEFAULT_NOTE}`);
          }
          if (!bankDetails && linkedEnquiry.quote?.paymentInformation) {
            setBankDetails(linkedEnquiry.quote.paymentInformation);
          }
        } else {
          setMovingItems([]);
          setInventoryTotal(0);
          setItems([
            {
              description: `Relocation services (${booking.id})`,
              quantity: 1,
              rate: roundCurrency(booking.amt || 0),
            },
          ]);
          setDiscount(0);
          setAdvanceRequested(0);
        }
        showToast(`Auto-filled exact details from booking ${booking.id}.`);
      } else if (kind === "enquiry") {
        const enquiry = enquiries.find(
          (item) => item.mongoId === targetId || item.id === targetId
        );
        if (!enquiry) return;
        const linkedBooking = bookings.find(
          (item) => item.enq === enquiry.id
        );
        setEnquiryId(enquiry.mongoId || "");
        setEnquiryReference(enquiry.id || "");
        setQuotationId(enquiry.quote?.id || "");
        setBookingId(linkedBooking?.mongoId || "");
        setBookingReference(linkedBooking?.id || "");
        setCustomerName(enquiry.name || "");
        setCustomerPhone(enquiry.phone || "");
        setCustomerEmail(enquiry.email || "");
        setPickupAddress(
          [enquiry.from, enquiry.fpin].filter(Boolean).join(" ")
        );
        setDropAddress([enquiry.to, enquiry.tpin].filter(Boolean).join(" "));
        setRoute(enquiry.route || "");
        setHouseType(enquiry.type || "");
        setPacking(enquiry.pack || "");
        setMovingDate(enquiry.dateInput || "");

        const data = buildRowsAndTotalsFromEnquiry(enquiry, {
          rates,
          insuranceRate,
        });
        setMovingItems(data.movingItems);
        setInventoryTotal(data.inventoryTotal);
        setItems(data.rows);
        setDiscount(data.discount);
        setAdvanceRequested(data.advanceRequested);
        if (enquiry.quote?.terms) {
          setNotes(`${enquiry.quote.terms}\n\n${DEFAULT_NOTE}`);
        }
        if (!bankDetails && enquiry.quote?.paymentInformation) {
          setBankDetails(enquiry.quote.paymentInformation);
        }
        showToast(
          `Auto-filled exact details from ${enquiry.quote?.id || enquiry.id}.`
        );
      }
    },
    [bookings, enquiries, rates, insuranceRate, bankDetails, showToast]
  );

  useEffect(() => {
    if (mode !== "create" || autoAppliedRef.current) return;
    const qpBooking = searchParams.get("bookingId");
    const qpEnquiry = searchParams.get("enquiryId");
    if (qpBooking && bookings.length) {
      const target = bookings.find(
        (item) => item.mongoId === qpBooking || item.id === qpBooking
      );
      if (target) {
        autoAppliedRef.current = true;
        applyLinkedRecord(`booking:${target.mongoId}`);
      }
    } else if (qpEnquiry && enquiries.length) {
      const target = enquiries.find(
        (item) => item.mongoId === qpEnquiry || item.id === qpEnquiry
      );
      if (target) {
        autoAppliedRef.current = true;
        applyLinkedRecord(`enquiry:${target.mongoId}`);
      }
    }
  }, [mode, searchParams, bookings, enquiries, applyLinkedRecord]);

  const computedItems = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        amount: roundCurrency(
          (Number(item.quantity) || 0) * (Number(item.rate) || 0)
        ),
      })),
    [items]
  );

  const totals = useMemo(() => {
    const subtotal = roundCurrency(
      computedItems.reduce((sum, item) => sum + item.amount, 0)
    );
    const safeDiscount = roundCurrency(Math.max(0, Number(discount) || 0));
    const grandTotal = roundCurrency(Math.max(0, subtotal - safeDiscount));
    const safeAdvance = roundCurrency(
      Math.max(0, Number(advanceRequested) || 0)
    );
    const payableAmount = roundCurrency(Math.max(0, grandTotal - safeAdvance));
    return {
      subtotal,
      discount: safeDiscount,
      grandTotal,
      advanceRequested: safeAdvance,
      payableAmount,
    };
  }, [computedItems, discount, advanceRequested]);

  const previewRecord = useMemo(
    () => ({
      piNumber,
      status,
      effectiveStatus: status,
      bookingReference,
      enquiryReference,
      quotationId,
      customerName,
      customerPhone,
      customerEmail,
      pickupAddress,
      dropAddress,
      route: route || [pickupAddress, dropAddress].filter(Boolean).join(" → "),
      houseType,
      packing,
      movingDate,
      movingItems,
      inventoryTotal,
      issueDate,
      validUntilDate,
      items: computedItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      grandTotal: totals.grandTotal,
      advanceRequested: totals.advanceRequested,
      payableAmount: totals.payableAmount,
      bankDetails,
      notes,
      company,
    }),
    [
      piNumber,
      status,
      bookingReference,
      enquiryReference,
      quotationId,
      customerName,
      customerPhone,
      customerEmail,
      pickupAddress,
      dropAddress,
      route,
      houseType,
      packing,
      movingDate,
      movingItems,
      inventoryTotal,
      issueDate,
      validUntilDate,
      computedItems,
      totals,
      bankDetails,
      notes,
      company,
    ]
  );

  const validateForm = () => {
    if (customerName.trim().length < 2) {
      return "Enter the customer's full name.";
    }
    if (!issueDate || !validUntilDate) {
      return "Select both issue date and valid until date.";
    }
    if (validUntilDate < issueDate) {
      return "Valid until date cannot be before the issue date.";
    }
    const cleanRows = items.filter((item) => item.description.trim());
    if (!cleanRows.length) {
      return "Add at least one charge line item with a description.";
    }
    if (
      cleanRows.some(
        (item) =>
          !(Number(item.quantity) > 0) ||
          !Number.isFinite(Number(item.rate)) ||
          Number(item.rate) < 0
      )
    ) {
      return "Each charge row needs quantity > 0 and a non-negative rate.";
    }
    if (totals.discount > totals.subtotal) {
      return "Discount cannot exceed the total amount.";
    }
    if (totals.advanceRequested > totals.grandTotal) {
      return "Advance amount cannot exceed the total amount.";
    }
    return "";
  };

  const buildPayload = (nextStatus) => ({
    bookingId: bookingId || undefined,
    enquiryId: enquiryId || undefined,
    customerName: customerName.trim(),
    customerPhone: customerPhone.trim(),
    customerEmail: customerEmail.trim(),
    pickupAddress: pickupAddress.trim(),
    dropAddress: dropAddress.trim(),
    route: route || [pickupAddress, dropAddress].filter(Boolean).join(" → "),
    houseType: houseType.trim(),
    packing: packing.trim(),
    movingDate: movingDate || undefined,
    movingItems,
    inventoryTotal,
    issueDate,
    validUntilDate,
    items: items
      .filter((item) => item.description.trim())
      .map((item) => ({
        description: item.description.trim(),
        quantity: Number(item.quantity),
        rate: Number(item.rate),
      })),
    discount: totals.discount,
    taxType: "none",
    taxRate: 0,
    advanceRequested: totals.advanceRequested,
    bankDetails,
    notes,
    ...(nextStatus ? { status: nextStatus } : {}),
  });

  const persistPi = async ({ nextStatus } = {}) => {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return null;
    }
    setError("");
    setSaving(true);
    try {
      const payload = buildPayload(nextStatus);
      const response = piId
        ? await updateAdminProformaInvoice(piId, payload)
        : await createAdminProformaInvoice(payload);
      const saved = response.data;
      setPiId(saved._id);
      setPiNumber(saved.piNumber);
      setStatus(saved.effectiveStatus || saved.status);
      return saved;
    } catch (err) {
      setError(err.message || "Could not save Proforma Invoice.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    const saved = await persistPi({ nextStatus: "Draft" });
    if (saved) {
      showToast(`Proforma Invoice ${saved.piNumber} saved as Draft.`);
      navigate("/admin/proforma-invoices");
    }
  };

  const handleDownloadPdf = async () => {
    const saved = await persistPi();
    if (!saved) return;
    try {
      await downloadProformaInvoicePdf(saved, company);
      showToast(`Downloaded ${saved.piNumber}.pdf`);
    } catch (err) {
      showToast(err.message || "PDF download failed.");
    }
  };

  const handleSendEmail = async () => {
    const saved = await persistPi({ nextStatus: "Sent" });
    if (!saved) return;
    try {
      if (
        saved.status !== "Sent" &&
        saved.status !== "Approved" &&
        saved.status !== "Converted"
      ) {
        await updateAdminProformaInvoiceStatus(saved._id, "Sent");
        setStatus("Sent");
      }
      const subject = encodeURIComponent(
        `Proforma Invoice ${saved.piNumber} - ${brand}`
      );
      const body = encodeURIComponent(buildProformaShareText(saved, company));
      window.open(
        `mailto:${encodeURIComponent(saved.customerEmail || "")}?subject=${subject}&body=${body}`,
        "_self"
      );
      showToast(`${saved.piNumber} marked as Sent and email draft opened.`);
    } catch (err) {
      showToast(err.message || "Could not open email draft.");
    }
  };

  const handleSendWhatsApp = async () => {
    const saved = await persistPi({ nextStatus: "Sent" });
    if (!saved) return;
    try {
      const digits = String(saved.customerPhone || "").replace(/\D/g, "");
      const phoneParam = digits.length === 10 ? `91${digits}` : digits;
      const text = encodeURIComponent(buildProformaShareText(saved, company));
      const url = phoneParam
        ? `https://wa.me/${phoneParam}?text=${text}`
        : `https://wa.me/?text=${text}`;
      window.open(url, "_blank", "noopener,noreferrer");
      showToast(`${saved.piNumber} marked as Sent and WhatsApp opened.`);
    } catch (err) {
      showToast(err.message || "Could not open WhatsApp.");
    }
  };

  const updateRow = (index, field, value) => {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const isLocked = status === "Converted";

  if (loading) {
    return <p className="mu">Loading Proforma Invoice...</p>;
  }

  return (
    <div className="admin-pi-page">
      <div className="admin-management-heading">
        <div>
          <h2>
            {mode === "edit"
              ? `Edit Proforma Invoice · ${piNumber}`
              : "Create Proforma Invoice (PI)"}
          </h2>
          <p className="mu">
            Auto-fill from an existing Quotation or Booking to match its exact items, details, and payable amount.
          </p>
        </div>
        <button
          type="button"
          className="b s"
          onClick={() => navigate("/admin/proforma-invoices")}
        >
          Back to PI List
        </button>
      </div>

      {isLocked && (
        <p className="note">
          This Proforma Invoice has already been converted to a final tax invoice and is read-only.
        </p>
      )}
      {error && (
        <p className="er" role="alert">
          {error}
        </p>
      )}

      <div className="c w admin-pi-card">
        <h3>1. Link to Existing Record & PI Metadata</h3>
        <div className="admin-pi-grid admin-pi-grid-3">
          <label className="admin-pi-field admin-pi-span-2">
            <span>Link Quotation or Booking (Auto-fill)</span>
            <select
              value={linkedValue}
              disabled={isLocked}
              onChange={(event) => applyLinkedRecord(event.target.value)}
            >
              <option value="">Manual entry (no linked record)</option>
              {quotationEnquiries.length > 0 && (
                <optgroup label="Quotations / Enquiries">
                  {quotationEnquiries.map((enquiry) => (
                    <option
                      key={`enq-${enquiry.mongoId}`}
                      value={`enquiry:${enquiry.mongoId}`}
                    >
                      {enquiry.quote?.id
                        ? `${enquiry.quote.id} (${enquiry.id})`
                        : enquiry.id}{" "}
                      · {enquiry.name} · {enquiry.route}
                    </option>
                  ))}
                </optgroup>
              )}
              {bookings.length > 0 && (
                <optgroup label="Bookings">
                  {bookings.map((booking) => (
                    <option
                      key={`bk-${booking.mongoId}`}
                      value={`booking:${booking.mongoId}`}
                    >
                      {booking.id} · {booking.cust} · {booking.route}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <label className="admin-pi-field">
            <span>PI Number</span>
            <input type="text" value={piNumber} readOnly />
          </label>
          <label className="admin-pi-field">
            <span>Issue Date</span>
            <input
              type="date"
              value={issueDate}
              disabled={isLocked}
              onChange={(event) => setIssueDate(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Valid Until Date</span>
            <input
              type="date"
              value={validUntilDate}
              disabled={isLocked}
              onChange={(event) => setValidUntilDate(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Status</span>
            <div>
              <span className={`tag pi-status-${status.toLowerCase()}`}>
                {status}
              </span>
            </div>
          </label>
        </div>
      </div>

      <div className="c w admin-pi-card">
        <h3>2. Customer & Move Details</h3>
        <div className="admin-pi-grid admin-pi-grid-3">
          <label className="admin-pi-field">
            <span>Customer Name *</span>
            <input
              type="text"
              value={customerName}
              disabled={isLocked}
              placeholder="e.g., Arjun Mehta"
              onChange={(event) => setCustomerName(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Phone</span>
            <input
              type="tel"
              value={customerPhone}
              disabled={isLocked}
              placeholder="+91 98765 43210"
              onChange={(event) => setCustomerPhone(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Email</span>
            <input
              type="email"
              value={customerEmail}
              disabled={isLocked}
              placeholder="customer@example.com"
              onChange={(event) => setCustomerEmail(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Pickup</span>
            <input
              type="text"
              value={pickupAddress}
              disabled={isLocked}
              placeholder="Pickup city & PIN"
              onChange={(event) => setPickupAddress(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Destination</span>
            <input
              type="text"
              value={dropAddress}
              disabled={isLocked}
              placeholder="Destination city & PIN"
              onChange={(event) => setDropAddress(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Moving Date</span>
            <input
              type="date"
              value={movingDate}
              disabled={isLocked}
              onChange={(event) => setMovingDate(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>House Type</span>
            <input
              type="text"
              value={houseType}
              disabled={isLocked}
              placeholder="e.g., 2 BHK"
              onChange={(event) => setHouseType(event.target.value)}
            />
          </label>
          <label className="admin-pi-field">
            <span>Packing</span>
            <input
              type="text"
              value={packing}
              disabled={isLocked}
              placeholder="e.g., Standard / Premium"
              onChange={(event) => setPacking(event.target.value)}
            />
          </label>
        </div>

        {movingItems.length > 0 && (
          <div style={{ marginTop: "16px" }}>
            <h4 style={{ margin: "0 0 8px" }}>Inventory</h4>
            <div className="tw admin-table-wrap">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Quantity</th>
                    <th>Price per item</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {movingItems.map((item, idx) => (
                    <tr key={`${item.name}-${idx}`}>
                      <td>{item.name}</td>
                      <td>{item.quantity}</td>
                      <td>
                        {item.unitPrice === null || item.unitPrice === undefined
                          ? "—"
                          : formatMoney(item.unitPrice)}
                      </td>
                      <td>
                        {item.totalPrice === null || item.totalPrice === undefined
                          ? "—"
                          : formatMoney(item.totalPrice)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan="3">
                      <b>Inventory subtotal</b>
                    </td>
                    <td>
                      <b>{formatMoney(inventoryTotal)}</b>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="c w admin-pi-card">
        <div className="admin-management-heading">
          <h3>3. Pricing Breakdown</h3>
          {!isLocked && (
            <button
              type="button"
              className="b s"
              onClick={() => setItems((prev) => [...prev, emptyRow()])}
            >
              <Plus size={14} /> Add row
            </button>
          )}
        </div>
        <div className="tw admin-table-wrap">
          <table className="admin-data-table admin-pi-charges-table">
            <thead>
              <tr>
                <th>Description</th>
                <th style={{ width: "120px" }}>Qty / Units</th>
                <th style={{ width: "150px" }}>Rate (₹)</th>
                <th style={{ width: "150px" }}>Amount</th>
                {!isLocked && <th style={{ width: "64px" }} />}
              </tr>
            </thead>
            <tbody>
              {computedItems.map((row, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      type="text"
                      value={row.description}
                      disabled={isLocked}
                      placeholder="e.g., Packing charges"
                      onChange={(event) =>
                        updateRow(idx, "description", event.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={row.quantity}
                      disabled={isLocked}
                      onChange={(event) =>
                        updateRow(idx, "quantity", event.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.rate}
                      disabled={isLocked}
                      onChange={(event) =>
                        updateRow(idx, "rate", event.target.value)
                      }
                    />
                  </td>
                  <td>
                    <b>{formatMoney(row.amount)}</b>
                  </td>
                  {!isLocked && (
                    <td>
                      <button
                        type="button"
                        className="b s"
                        aria-label={`Remove row ${idx + 1}`}
                        disabled={items.length <= 1}
                        onClick={() =>
                          setItems((prev) =>
                            prev.filter((_, rowIndex) => rowIndex !== idx)
                          )
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="admin-pi-bottom-grid">
        <div className="c w admin-pi-card">
          <h3>4. Payment / Bank Details & Terms</h3>
          <label className="admin-pi-field">
            <span>Company Bank Account / UPI Info</span>
            <textarea
              rows={4}
              value={bankDetails}
              disabled={isLocked}
              placeholder={
                "Account Name: Naavika Movers\nBank / Branch:\nA/C No:\nIFSC:\nUPI ID:"
              }
              onChange={(event) => setBankDetails(event.target.value)}
            />
          </label>
          <label className="admin-pi-field" style={{ marginTop: "12px" }}>
            <span>Terms & Notes</span>
            <textarea
              rows={3}
              value={notes}
              disabled={isLocked}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>

        <div className="c w admin-pi-card">
          <h3>5. Total Summary</h3>
          <div className="admin-pi-grid admin-pi-grid-2">
            <label className="admin-pi-field">
              <span>Advance amount (₹)</span>
              <input
                type="number"
                min="0"
                step="any"
                value={advanceRequested}
                disabled={isLocked}
                onChange={(event) => setAdvanceRequested(event.target.value)}
              />
            </label>
            <label className="admin-pi-field">
              <span>Discount (₹)</span>
              <input
                type="number"
                min="0"
                step="any"
                value={discount}
                disabled={isLocked}
                onChange={(event) => setDiscount(event.target.value)}
              />
            </label>
          </div>

          <div className="admin-pi-summary">
            <div>
              <span>Total amount</span>
              <b>{formatMoney(totals.subtotal)}</b>
            </div>
            <div>
              <span>Advance amount</span>
              <span>{formatMoney(totals.advanceRequested)}</span>
            </div>
            {totals.discount > 0 && (
              <div>
                <span>Discount</span>
                <span>{formatMoney(totals.discount)}</span>
              </div>
            )}
            <div className="admin-pi-summary-grand">
              <span>Payable</span>
              <span>{formatMoney(totals.payableAmount)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="admin-pi-actions-bar">
        {!isLocked && (
          <button
            type="button"
            className="b"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
          >
            <Save size={15} /> {saving ? "Saving..." : "Save as Draft"}
          </button>
        )}
        <button
          type="button"
          className="b l"
          onClick={() => setPreviewOpen(true)}
        >
          <Eye size={15} /> Preview PDF
        </button>
        <button
          type="button"
          className="b o"
          disabled={saving || isLocked}
          onClick={() => void handleDownloadPdf()}
        >
          <Download size={15} /> Generate & Download PDF
        </button>
        {!isLocked && (
          <>
            <button
              type="button"
              className="b s"
              disabled={saving}
              onClick={() => void handleSendEmail()}
            >
              <Mail size={15} /> Send via Email
            </button>
            <button
              type="button"
              className="b s"
              disabled={saving}
              onClick={() => void handleSendWhatsApp()}
            >
              <MessageCircle size={15} /> Send via WhatsApp
            </button>
          </>
        )}
      </div>

      {previewOpen && (
        <ProformaInvoicePreview
          pi={previewRecord}
          company={company}
          showToast={showToast}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
};

export default ProformaInvoiceForm;
