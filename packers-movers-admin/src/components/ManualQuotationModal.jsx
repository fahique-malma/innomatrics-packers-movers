import React, { useMemo, useState } from "react";
import { Mail, MessageCircle, Plus, Save, Send, Trash2, X } from "lucide-react";
import { createAdminManualQuotation } from "@shared/services/api";
import { formatINR } from "@shared/data/mockData";

const LEAD_SOURCES = ["Phone Call", "WhatsApp", "Walk-in", "Referral"];
const MOVE_TYPES = ["1 BHK", "2 BHK", "3 BHK", "Office", "Vehicle Only"];
const STATUS_OPTIONS = [
  "New",
  "Contacted",
  "Quotation Sent",
  "Confirmed",
  "Cancelled",
];

function emptyItemRow() {
  return { name: "", quantity: "", price: "" };
}

function initialForm() {
  return {
    customerName: "",
    phone: "",
    email: "",
    leadSource: "Phone Call",
    fromCity: "",
    toCity: "",
    pickupAddress: "",
    dropAddress: "",
    movingDate: "",
    houseType: "",
    packingNotes: "",
    quotationId: "",
    quotationAmount: "",
    additionalCharges: "",
    status: "New",
    remarks: "",
  };
}

function buildShareMessage(saved, brand) {
  const quoteId = saved.quotation?.id || saved.reference;
  const lines = [
    `Hello ${saved.name},`,
    "",
    `Here are your quotation details from ${brand || "Naavika movers"}:`,
    `Quotation ID: ${quoteId}`,
    `Route: ${saved.route}`,
    saved.houseType && saved.houseType !== "Not specified"
      ? `Move Type: ${saved.houseType}`
      : "",
    saved.movingDate
      ? `Preferred Moving Date: ${new Date(saved.movingDate).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}`
      : "",
    saved.itemsSummary ? `Items: ${saved.itemsSummary}` : "",
    saved.quotation ? `Total Amount: ${formatINR(saved.quotation.total)}` : "",
    `Status: ${saved.status}`,
    "",
    "Please reply or call us to confirm your booking.",
  ].filter(Boolean);
  return lines.join("\n");
}

const ManualQuotationModal = ({ brand, onClose, onSaved, showToast }) => {
  const [form, setForm] = useState(initialForm);
  const [items, setItems] = useState([emptyItemRow()]);
  const [amountOverridden, setAmountOverridden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedRecord, setSavedRecord] = useState(null);

  const itemsSubtotal = useMemo(() => {
    const sum = items.reduce((acc, row) => {
      const qty = Number(row.quantity);
      const price = Number(row.price);
      if (
        row.quantity !== "" &&
        row.price !== "" &&
        Number.isFinite(qty) &&
        Number.isFinite(price) &&
        qty > 0 &&
        price >= 0
      ) {
        return acc + qty * price;
      }
      return acc;
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [items]);

  const hasAnyItemValue = useMemo(
    () =>
      items.some(
        (row) => row.quantity !== "" && row.price !== ""
      ),
    [items]
  );

  const effectiveQuotationAmount = amountOverridden
    ? form.quotationAmount
    : hasAnyItemValue
      ? String(itemsSubtotal)
      : form.quotationAmount;

  const computedTotal = useMemo(() => {
    const base =
      effectiveQuotationAmount === "" ? 0 : Number(effectiveQuotationAmount);
    const extra =
      form.additionalCharges === "" ? 0 : Number(form.additionalCharges);
    if (!Number.isFinite(base) || !Number.isFinite(extra)) return null;
    return Math.round((Math.max(0, base) + Math.max(0, extra)) * 100) / 100;
  }, [effectiveQuotationAmount, form.additionalCharges]);

  const updateField = (field, value) => {
    setError("");
    if (field === "quotationAmount") {
      if (value === "") {
        setAmountOverridden(false);
      } else {
        setAmountOverridden(true);
      }
    }
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateItemRow = (index, field, value) => {
    setError("");
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const addItemRow = () => {
    setItems((prev) => [...prev, emptyItemRow()]);
  };

  const removeItemRow = (index) => {
    setItems((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
    );
  };

  const validate = () => {
    if (form.customerName.trim().length < 2) {
      return "Customer Name is required (at least 2 characters).";
    }
    const digits = form.phone.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return "Enter a valid 10-digit Indian mobile number.";
    }
    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())
    ) {
      return "Enter a valid email address or leave it blank.";
    }
    if (form.fromCity.trim().length < 2) {
      return "Pickup Location / From City is required.";
    }
    if (form.toCity.trim().length < 2) {
      return "Drop Location / To City is required.";
    }

    for (let i = 0; i < items.length; i += 1) {
      const row = items[i];
      const touched =
        row.name.trim() !== "" || row.quantity !== "" || row.price !== "";
      if (!touched) continue;
      if (!row.name.trim()) {
        return `Enter an Item Name for row ${i + 1}.`;
      }
      if (row.quantity === "" || !(Number(row.quantity) > 0)) {
        return `Enter a valid Quantity (> 0) for "${row.name.trim()}".`;
      }
      if (
        row.price === "" ||
        !Number.isFinite(Number(row.price)) ||
        Number(row.price) < 0
      ) {
        return `Enter a valid non-negative Price (₹) for "${row.name.trim()}".`;
      }
    }

    if (
      effectiveQuotationAmount !== "" &&
      (!Number.isFinite(Number(effectiveQuotationAmount)) ||
        Number(effectiveQuotationAmount) < 0)
    ) {
      return "Quotation Amount must be a non-negative number.";
    }
    if (
      form.additionalCharges !== "" &&
      (!Number.isFinite(Number(form.additionalCharges)) ||
        Number(form.additionalCharges) < 0)
    ) {
      return "Additional Charges / Tax (GST) must be a non-negative number.";
    }
    return "";
  };

  const handleSave = async ({ openShare = false } = {}) => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const cleanItems = items
      .filter((row) => row.name.trim())
      .map((row) => ({
        name: row.name.trim(),
        quantity: Number(row.quantity),
        price: Number(row.price),
      }));

    setSaving(true);
    setError("");
    try {
      const payload = {
        customerName: form.customerName.trim(),
        phone: form.phone.trim(),
        ...(form.email.trim() ? { email: form.email.trim() } : {}),
        leadSource: form.leadSource,
        fromCity: form.fromCity.trim(),
        toCity: form.toCity.trim(),
        pickupAddress: form.pickupAddress.trim(),
        dropAddress: form.dropAddress.trim(),
        ...(form.movingDate ? { movingDate: form.movingDate } : {}),
        houseType: form.houseType || "Not specified",
        inventoryItems: cleanItems,
        itemsSummary: form.packingNotes.trim(),
        quotationId: form.quotationId.trim(),
        ...(effectiveQuotationAmount !== ""
          ? { quotationAmount: Number(effectiveQuotationAmount) }
          : {}),
        ...(form.additionalCharges !== ""
          ? { additionalCharges: Number(form.additionalCharges) }
          : {}),
        status: openShare && form.status === "New" ? "Quotation Sent" : form.status,
        remarks: form.remarks.trim(),
      };

      const response = await createAdminManualQuotation(payload);
      const saved = response.data;
      await onSaved?.(saved);

      if (openShare) {
        setSavedRecord(saved);
        showToast?.("Manual quotation saved. Choose Email or WhatsApp to share.");
      } else {
        showToast?.("Manual quotation added to Quotation requests.");
        onClose?.();
      }
    } catch (err) {
      setError(err.message || "Could not save manual quotation.");
    } finally {
      setSaving(false);
    }
  };

  const handleShareEmail = () => {
    if (!savedRecord) return;
    const quoteId = savedRecord.quotation?.id || savedRecord.reference;
    const subject = encodeURIComponent(
      `Quotation ${quoteId} - ${brand || "Naavika movers"}`
    );
    const body = encodeURIComponent(buildShareMessage(savedRecord, brand));
    window.open(
      `mailto:${encodeURIComponent(savedRecord.email || "")}?subject=${subject}&body=${body}`,
      "_self"
    );
  };

  const handleShareWhatsApp = () => {
    if (!savedRecord) return;
    const digits = String(savedRecord.phone || "").replace(/\D/g, "");
    const phoneParam = digits.length === 10 ? `91${digits}` : digits;
    const text = encodeURIComponent(buildShareMessage(savedRecord, brand));
    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="admin-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add Manual Quotation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose?.();
      }}
    >
      <div className="admin-detail-dialog admin-manual-quote-dialog">
        <header>
          <div>
            <h2>
              {savedRecord
                ? "Quotation Saved · Share"
                : "Add Manual Quotation"}
            </h2>
          </div>
          <button
            type="button"
            className="b s"
            disabled={saving}
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} /> Close
          </button>
        </header>

        <div className="admin-detail-dialog-content">
          {savedRecord ? (
            <div className="admin-manual-share-panel">
              <p>
                Saved quotation for <b>{savedRecord.name}</b> (
                {savedRecord.route})
                {savedRecord.quotation?.id ? (
                  <>
                    {" "}
                    · <b>{savedRecord.quotation.id}</b>
                  </>
                ) : null}
                {savedRecord.quotation ? (
                  <>
                    {" "}
                    · <b>{formatINR(savedRecord.quotation.total)}</b>
                  </>
                ) : null}
                .
              </p>
              <pre className="admin-manual-share-preview">
                {buildShareMessage(savedRecord, brand)}
              </pre>
              <div className="admin-pi-actions-bar">
                <button
                  type="button"
                  className="b s"
                  onClick={handleShareEmail}
                >
                  <Mail size={15} /> Send via Email
                </button>
                <button
                  type="button"
                  className="b o s"
                  onClick={handleShareWhatsApp}
                >
                  <MessageCircle size={15} /> Send via WhatsApp
                </button>
                <button type="button" className="b l s" onClick={onClose}>
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="admin-manual-quote-form">
              {error && (
                <p className="er" role="alert">
                  {error}
                </p>
              )}

              <section className="admin-manual-quote-section">
                <h3>1. Customer Details</h3>
                <div className="admin-pi-grid admin-pi-grid-2">
                  <label className="admin-pi-field">
                    <span>Customer Name *</span>
                    <input
                      type="text"
                      value={form.customerName}
                      placeholder="Enter full name"
                      onChange={(event) =>
                        updateField("customerName", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Phone Number *</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={form.phone}
                      placeholder="10-digit mobile number"
                      onChange={(event) =>
                        updateField("phone", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Email Address (Optional)</span>
                    <input
                      type="email"
                      value={form.email}
                      placeholder="customer@example.com"
                      onChange={(event) =>
                        updateField("email", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Lead Source</span>
                    <select
                      value={form.leadSource}
                      onChange={(event) =>
                        updateField("leadSource", event.target.value)
                      }
                    >
                      {LEAD_SOURCES.map((source) => (
                        <option key={source} value={source}>
                          {source}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </section>

              <section className="admin-manual-quote-section">
                <h3>2. Moving Details</h3>
                <div className="admin-pi-grid admin-pi-grid-2">
                  <label className="admin-pi-field">
                    <span>Pickup Location / From City *</span>
                    <input
                      type="text"
                      value={form.fromCity}
                      placeholder="Enter pickup city"
                      onChange={(event) =>
                        updateField("fromCity", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Drop Location / To City *</span>
                    <input
                      type="text"
                      value={form.toCity}
                      placeholder="Enter drop city"
                      onChange={(event) =>
                        updateField("toCity", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Pickup Address (Optional)</span>
                    <textarea
                      rows={2}
                      value={form.pickupAddress}
                      placeholder="Full pickup address"
                      onChange={(event) =>
                        updateField("pickupAddress", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Drop Address (Optional)</span>
                    <textarea
                      rows={2}
                      value={form.dropAddress}
                      placeholder="Full drop address"
                      onChange={(event) =>
                        updateField("dropAddress", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Preferred Moving Date</span>
                    <input
                      type="date"
                      value={form.movingDate}
                      onChange={(event) =>
                        updateField("movingDate", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Property / Move Type</span>
                    <select
                      value={form.houseType}
                      onChange={(event) =>
                        updateField("houseType", event.target.value)
                      }
                    >
                      <option value="">Select move type</option>
                      {MOVE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </section>

              <section className="admin-manual-quote-section">
                <h3>3. Inventory / Items Summary</h3>
                <div className="tw admin-table-wrap">
                  <table className="admin-data-table admin-manual-items-table">
                    <thead>
                      <tr>
                        <th>Item Name</th>
                        <th style={{ width: "110px" }}>Quantity</th>
                        <th style={{ width: "130px" }}>Price (₹)</th>
                        <th style={{ width: "52px" }} />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((row, idx) => (
                        <tr key={idx}>
                          <td>
                            <input
                              type="text"
                              aria-label={`Item ${idx + 1} name`}
                              value={row.name}
                              placeholder="e.g., 3-Seater Sofa"
                              onChange={(event) =>
                                updateItemRow(idx, "name", event.target.value)
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              aria-label={`Item ${idx + 1} quantity`}
                              value={row.quantity}
                              placeholder="1"
                              onChange={(event) =>
                                updateItemRow(idx, "quantity", event.target.value)
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              aria-label={`Item ${idx + 1} price`}
                              value={row.price}
                              placeholder="2500"
                              onChange={(event) =>
                                updateItemRow(idx, "price", event.target.value)
                              }
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="b s"
                              aria-label={`Remove item ${idx + 1}`}
                              disabled={items.length <= 1}
                              onClick={() => removeItemRow(idx)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="admin-manual-items-footer">
                  <button
                    type="button"
                    className="b l s"
                    onClick={addItemRow}
                  >
                    <Plus size={14} /> Add Item
                  </button>
                  <div className="admin-manual-items-subtotal">
                    Items Subtotal: <b>{formatINR(itemsSubtotal)}</b>
                  </div>
                </div>

                <label className="admin-pi-field" style={{ marginTop: "12px" }}>
                  <span>Additional Packing Notes (Optional)</span>
                  <input
                    type="text"
                    value={form.packingNotes}
                    placeholder="e.g., fragile glass items"
                    onChange={(event) =>
                      updateField("packingNotes", event.target.value)
                    }
                  />
                </label>
              </section>

              <section className="admin-manual-quote-section">
                <h3>4. Quotation & Pricing</h3>
                <div className="admin-pi-grid admin-pi-grid-2">
                  <label className="admin-pi-field">
                    <span>Quotation ID</span>
                    <input
                      type="text"
                      value={form.quotationId}
                      placeholder="Leave blank to auto-generate"
                      onChange={(event) =>
                        updateField("quotationId", event.target.value)
                      }
                    />
                  </label>
                  <label className="admin-pi-field">
                    <span>Status</span>
                    <select
                      value={form.status}
                      onChange={(event) =>
                        updateField("status", event.target.value)
                      }
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-pi-field">
                    <span>
                      Quotation Amount (₹)
                      {hasAnyItemValue && !amountOverridden
                        ? " · synced from items"
                        : ""}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={effectiveQuotationAmount}
                      placeholder=""
                      onChange={(event) =>
                        updateField("quotationAmount", event.target.value)
                      }
                    />
                    {hasAnyItemValue && amountOverridden && (
                      <button
                        type="button"
                        className="admin-text-link admin-manual-sync-btn"
                        onClick={() => {
                          setAmountOverridden(false);
                          setForm((prev) => ({
                            ...prev,
                            quotationAmount: "",
                          }));
                        }}
                      >
                        Reset to Items Subtotal ({formatINR(itemsSubtotal)})
                      </button>
                    )}
                  </label>
                  <label className="admin-pi-field">
                    <span>Additional Charges / Tax (GST) (Optional)</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.additionalCharges}
                      placeholder=""
                      onChange={(event) =>
                        updateField("additionalCharges", event.target.value)
                      }
                    />
                  </label>
                </div>
                {(effectiveQuotationAmount !== "" ||
                  form.additionalCharges !== "") &&
                  computedTotal !== null && (
                    <p className="admin-manual-total-preview">
                      Estimated Total: <b>{formatINR(computedTotal)}</b>
                    </p>
                  )}
              </section>

              <section className="admin-manual-quote-section">
                <h3>5. Internal Admin Notes</h3>
                <label className="admin-pi-field">
                  <span>Remarks / Call Notes</span>
                  <textarea
                    rows={3}
                    value={form.remarks}
                    placeholder="e.g., needs lift access, call back evening"
                    onChange={(event) =>
                      updateField("remarks", event.target.value)
                    }
                  />
                </label>
              </section>

              <div className="admin-manual-quote-actions">
                <button
                  type="button"
                  className="b l"
                  disabled={saving}
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="b"
                  disabled={saving}
                  onClick={() => void handleSave({ openShare: false })}
                >
                  <Save size={15} /> {saving ? "Saving..." : "Save Quotation"}
                </button>
                <button
                  type="button"
                  className="b o"
                  disabled={saving}
                  onClick={() => void handleSave({ openShare: true })}
                >
                  <Send size={15} /> Save & Send
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ManualQuotationModal;
