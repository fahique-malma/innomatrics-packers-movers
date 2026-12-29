import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, FileSpreadsheet } from "lucide-react";
import UiIcon from "@shared/components/UiIcon";
import { getAdminEnquiryMedia } from "@shared/services/api";
import {
  downloadBusinessDocument,
  printBusinessDocument,
} from "@shared/services/printDocument";
import { useAdminApp } from "../context/useAdminApp";
import PricingSettings from "../components/PricingSettings";
import ProformaInvoiceForm from "../components/ProformaInvoiceForm";
import ProformaInvoiceList from "../components/ProformaInvoiceList";
import ManualQuotationModal from "../components/ManualQuotationModal";
import {
  ADMIN_TABS,
  SHIPMENT_STAGES,
  calculateHousingCharge,
  calculateEstimate,
  calculateInsuranceCharge,
  calculateTransportationCharge,
  formatINR,
} from "@shared/data/mockData";
import {
  calculateInventoryItemTotal,
  calculateInventorySubtotal,
  calculateQuotationPricing,
  normalizeQuotationAmountOverrides,
  resolveInventorySubtotal,
} from "@shared/data/pricing.js";
import "../styles/admin.css";

function isStandardQuotationLine(description) {
  const value = String(description || "").trim();
  return (
    /^transport(?:ation)?\b/i.test(value) ||
    /^(packing charges|housing charge|inventory total|insurance charges|unpacking charges)$/i.test(
      value
    )
  );
}

function EnquiriesTable({
  rows,
  onOpen,
  onStatusChange,
  onEnquiryStatusChange,
  onEdit,
  onDelete,
  loading = false,
  error = "",
  onRetry,
  emptyMessage = "No enquiries have been submitted yet. New customer enquiries will appear here.",
}) {
  if (loading) {
    return <p className="mu">Loading enquiries...</p>;
  }
  if (error) {
    return (
      <div>
        <p className="er">{error}</p>
        {onRetry && (
          <button type="button" className="b s" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    );
  }
  if (!rows.length) {
    return <p className="mu">{emptyMessage}</p>;
  }

  return (
    <div className="tw">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Customer</th>
            <th>Route</th>
            <th>Type</th>
            <th>Request</th>
            <th>Submitted</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id}>
              <td data-label="ID">{x.id}</td>
              <td data-label="Customer">{x.name}</td>
              <td data-label="Route">{x.route}</td>
              <td data-label="Type">{x.type}</td>
              <td data-label="Request">{x.requestType || "—"}</td>
              <td data-label="Submitted">{x.submittedAt || "—"}</td>
              <td data-label="Status">
                {x.source === "Contact" ? (
                  <select
                    aria-label={`Status for ${x.id}`}
                    value={x.status}
                    onChange={(event) =>
                      onStatusChange(x.mongoId, event.target.value)
                    }
                  >
                    {["New", "Reviewed", "Closed"].map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    aria-label={`Status for ${x.id}`}
                    value={x.status}
                    onChange={(event) =>
                      onEnquiryStatusChange(x.mongoId, event.target.value)
                    }
                  >
                    {[
                      "New",
                      "Contacted",
                      "Quotation Sent",
                      "Confirmed",
                      "In Progress",
                      "Completed",
                      "Cancelled",
                      ...(x.status === "Quoted" || x.status === "Booked"
                        ? [x.status]
                        : []),
                    ].map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                )}
              </td>
              <td data-label="">
                <button
                  type="button"
                  className="b s"
                  onClick={() => onOpen(x.id, "/admin/inventory")}
                >
                  Details
                </button>
                {x.source !== "Contact" && (
                  <>
                    <button
                      type="button"
                      className="b o s"
                      onClick={() => onOpen(x.id, "/admin/quotations")}
                    >
                      Quote
                    </button>
                    <button
                      type="button"
                      className="b s"
                      onClick={() => onEdit(x)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="b s"
                      onClick={() => onDelete(x.mongoId)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EnquiryDetailsCard({ enquiry }) {
  const addons =
    [
      enquiry.ex?.ins ? "Transit insurance" : "",
      enquiry.ex?.unp ? "Unpacking" : "",
    ]
      .filter(Boolean)
      .join(", ") || "None";

  return (
    <div className="c w" style={{ margin: "12px 0" }}>
      <h3>
        {enquiry.id}{" "}
        <span className={`tag st-${enquiry.status}`}>{enquiry.status}</span>
      </h3>
      <div className="bd">
        <div>
          <span>Request type</span>
          <b>{enquiry.requestType || "—"}</b>
        </div>
        <div>
          <span>Customer</span>
          <b>{enquiry.name}</b>
        </div>
        <div>
          <span>Mobile</span>
          <b>{enquiry.phone}</b>
        </div>
        <div>
          <span>Email</span>
          <b>{enquiry.email || "—"}</b>
        </div>
        <div>
          <span>Pickup</span>
          <b>
            {(enquiry.from || "") + (enquiry.fpin ? ` – ${enquiry.fpin}` : "") ||
              "—"}
          </b>
        </div>
        <div>
          <span>Destination</span>
          <b>
            {(enquiry.to || "") + (enquiry.tpin ? ` – ${enquiry.tpin}` : "") ||
              "—"}
          </b>
        </div>
        <div>
          <span>Moving date</span>
          <b>{enquiry.date}</b>
        </div>
        <div>
          <span>Submitted</span>
          <b>{enquiry.submittedAt || "—"}</b>
        </div>
        <div>
          <span>House type</span>
          <b>{enquiry.type}</b>
        </div>
        <div>
          <span>Packing</span>
          <b>{enquiry.pack}</b>
        </div>
        <div>
          <span>Floor and lift</span>
          <b>
            Floor {enquiry.floor}, lift {enquiry.lift}
          </b>
        </div>
        <div>
          <span>Add-ons</span>
          <b>{addons}</b>
        </div>
        <div>
          <span>Instructions</span>
          <b>{enquiry.notes || "—"}</b>
        </div>
        {enquiry.leadSource && (
          <div>
            <span>Lead source</span>
            <b>{enquiry.leadSource}</b>
          </div>
        )}
        {enquiry.pickupAddress && (
          <div>
            <span>Pickup address</span>
            <b>{enquiry.pickupAddress}</b>
          </div>
        )}
        {enquiry.dropAddress && (
          <div>
            <span>Drop address</span>
            <b>{enquiry.dropAddress}</b>
          </div>
        )}
        {enquiry.adminRemarks && (
          <div>
            <span>Internal remarks</span>
            <b>{enquiry.adminRemarks}</b>
          </div>
        )}
        {enquiry.source === "Contact" && (
          <div>
            <span>Message</span>
            <b>{enquiry.notes || "—"}</b>
          </div>
        )}
      </div>
      {enquiry.statusHistory?.length > 0 && (
        <div style={{ marginTop: "14px" }}>
          <h4>Progress history</h4>
          {[...enquiry.statusHistory].reverse().map((entry, index) => (
            <p className="mu" key={`${entry.status}-${entry.timestamp}-${index}`}>
              {new Date(entry.timestamp).toLocaleString("en-IN")} ·{" "}
              <b>{entry.status}</b>
              {entry.description ? ` · ${entry.description}` : ""}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function EnquiryEditForm({ enquiry, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => ({
    name: enquiry.name,
    phone: enquiry.phone,
    email: enquiry.email,
    from: enquiry.from,
    fpin: enquiry.fpin,
    to: enquiry.to,
    tpin: enquiry.tpin,
    date: enquiry.dateInput,
    type: enquiry.type,
    pack: enquiry.pack,
    floor: enquiry.floor,
    lift: enquiry.lift,
    notes: enquiry.notes,
    ex: { ...enquiry.ex },
    inv: { ...enquiry.inv },
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newItemName, setNewItemName] = useState("");

  useEffect(() => {
    setDraft({
      name: enquiry.name,
      phone: enquiry.phone,
      email: enquiry.email,
      from: enquiry.from,
      fpin: enquiry.fpin,
      to: enquiry.to,
      tpin: enquiry.tpin,
      date: enquiry.dateInput,
      type: enquiry.type,
      pack: enquiry.pack,
      floor: enquiry.floor,
      lift: enquiry.lift,
      notes: enquiry.notes,
      ex: { ...enquiry.ex },
      inv: { ...enquiry.inv },
    });
    setError("");
  }, [enquiry]);

  const setField = (field, value) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    const saveError = await onSave(enquiry.mongoId, {
      ...draft,
      floor: Number(draft.floor),
      date: draft.date,
      inv: Object.fromEntries(
        Object.entries(draft.inv)
          .filter(([item, quantity]) => item.trim() && Number(quantity) > 0)
          .map(([item, quantity]) => [item.trim(), Number(quantity)])
      ),
    });
    setSaving(false);
    setError(saveError);
    if (!saveError) onCancel();
  };

  return (
    <form className="c w" onSubmit={handleSubmit}>
      <h3>Edit enquiry details</h3>
      <div className="g" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
        <div>
          <label htmlFor="edit-enquiry-name">Customer name</label>
          <input id="edit-enquiry-name" required maxLength={80} value={draft.name} onChange={(event) => setField("name", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-phone">Mobile</label>
          <input id="edit-enquiry-phone" required inputMode="tel" value={draft.phone} onChange={(event) => setField("phone", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-email">Email</label>
          <input id="edit-enquiry-email" type="email" value={draft.email} onChange={(event) => setField("email", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-from">Pickup city</label>
          <input id="edit-enquiry-from" required value={draft.from} onChange={(event) => setField("from", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-fpin">Pickup PIN</label>
          <input id="edit-enquiry-fpin" required inputMode="numeric" value={draft.fpin} onChange={(event) => setField("fpin", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-to">Destination city</label>
          <input id="edit-enquiry-to" required value={draft.to} onChange={(event) => setField("to", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-tpin">Destination PIN</label>
          <input id="edit-enquiry-tpin" required inputMode="numeric" value={draft.tpin} onChange={(event) => setField("tpin", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-date">Moving date</label>
          <input id="edit-enquiry-date" type="date" required value={draft.date} onChange={(event) => setField("date", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-type">House type</label>
          <input id="edit-enquiry-type" required value={draft.type} onChange={(event) => setField("type", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-pack">Packing</label>
          <input id="edit-enquiry-pack" required value={draft.pack} onChange={(event) => setField("pack", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-floor">Floor</label>
          <input id="edit-enquiry-floor" type="number" min="0" max="99" required value={draft.floor} onChange={(event) => setField("floor", event.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-enquiry-lift">Lift available</label>
          <select id="edit-enquiry-lift" value={draft.lift} onChange={(event) => setField("lift", event.target.value)}>
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </div>
      </div>
      <label htmlFor="edit-enquiry-notes">Instructions</label>
      <textarea id="edit-enquiry-notes" maxLength={1000} rows={3} value={draft.notes} onChange={(event) => setField("notes", event.target.value)} />
      <fieldset className="fl">
        <legend>Additional services</legend>
        <label>
          <input
            type="checkbox"
            checked={Boolean(draft.ex.ins)}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                ex: { ...previous.ex, ins: event.target.checked },
              }))
            }
          />
          Transit insurance
        </label>
        <label>
          <input
            type="checkbox"
            checked={Boolean(draft.ex.unp)}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                ex: { ...previous.ex, unp: event.target.checked },
              }))
            }
          />
          Unpacking
        </label>
      </fieldset>
      <h4>Inventory</h4>
      {Object.entries(draft.inv).map(([item, quantity]) => (
        <div
          className="r2"
          style={{ marginBottom: "8px" }}
          key={item}
        >
          <label htmlFor={`edit-inventory-${item}`}>{item}</label>
          <input
            id={`edit-inventory-${item}`}
            type="number"
            min="0"
            max="999"
            value={quantity}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                inv: { ...previous.inv, [item]: event.target.value },
              }))
            }
          />
        </div>
      ))}
      <div className="r2">
        <input
          aria-label="New inventory item"
          placeholder="Add inventory item"
          value={newItemName}
          onChange={(event) => setNewItemName(event.target.value)}
        />
        <button
          type="button"
          className="b s"
          onClick={() => {
            const name = newItemName.trim();
            if (!name || Object.prototype.hasOwnProperty.call(draft.inv, name)) {
              return;
            }
            setDraft((previous) => ({
              ...previous,
              inv: { ...previous.inv, [name]: 1 },
            }));
            setNewItemName("");
          }}
        >
          Add item
        </button>
      </div>
      {error && <div className="er" role="alert">{error}</div>}
      <div className="fl">
        <button type="submit" className="b o" disabled={saving}>
          {saving ? "Saving..." : "Save changes"}
        </button>
        <button type="button" className="b l" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function ManagementFilters({
  id,
  search,
  onSearch,
  status,
  onStatus,
  statuses,
  placeholder,
}) {
  return (
    <div className="admin-management-filters">
      <label className="admin-management-search" htmlFor={`${id}-search`}>
        <span>Search</span>
        <input
          id={`${id}-search`}
          type="search"
          value={search}
          placeholder={placeholder}
          onChange={(event) => onSearch(event.target.value)}
        />
      </label>
      {statuses?.length > 0 && (
        <label htmlFor={`${id}-status`}>
          <span>Status</span>
          <select
            id={`${id}-status`}
            value={status}
            onChange={(event) => onStatus(event.target.value)}
          >
            <option value="All">All statuses</option>
            {statuses.map((value) => (
              <option value={value} key={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

function ManagementPagination({ page, pages, total, onPageChange }) {
  if (pages <= 1) return null;
  return (
    <div className="admin-management-pagination">
      <span>
        Page {page} of {pages} · {total} records
      </span>
      <div>
        <button
          type="button"
          className="b l s"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="b l s"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function DetailsDialog({ title, onClose, children, className = "" }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="admin-detail-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`admin-detail-dialog ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" className="b l s" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="admin-detail-dialog-content">{children}</div>
      </section>
    </div>
  );
}

function CopyIdButton({ value, onCopied, onError }) {
  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(value);
          onCopied();
          return;
        } catch {
          // Use the browser fallback when clipboard permission is denied.
        }
      }
      const input = document.createElement("textarea");
      input.value = value;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      const copied = document.execCommand("copy");
      input.remove();
      if (!copied) throw new Error("Clipboard access is unavailable.");
      onCopied();
    } catch {
      onError();
    }
  };

  return (
    <button type="button" className="b l s" onClick={copy}>
      Copy ID
    </button>
  );
}

function getMediaUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const source = value.trim();
  try {
    const url = new URL(source, window.location.origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (!/^https?:\/\//i.test(source) && !source.startsWith("/")) return "";
    return url.href;
  } catch {
    return "";
  }
}

function parseGridFsReference(value) {
  if (!value.startsWith("gridfs:")) return null;
  const [fileId, encodedName, contentType] = value.slice(7).split("|");
  if (!/^[a-f\d]{24}$/i.test(fileId || "")) return null;
  let name = fileId;
  try {
    name = decodeURIComponent(encodedName || fileId);
  } catch {
    name = encodedName || fileId;
  }
  return { fileId, name, contentType: contentType || "" };
}

function InventoryMediaItem({ enquiryId, name, url, fileId, contentType }) {
  const [mediaUrl, setMediaUrl] = useState(url);
  const [mediaError, setMediaError] = useState("");

  useEffect(() => {
    if (!fileId) return undefined;
    let active = true;
    let objectUrl = "";
    getAdminEnquiryMedia(enquiryId, fileId)
      .then((blob) => {
        if (!active) return;
        const mediaBlob =
          blob.type || !contentType
            ? blob
            : blob.slice(0, blob.size, contentType);
        objectUrl = URL.createObjectURL(mediaBlob);
        setMediaUrl(objectUrl);
      })
      .catch((error) => {
        if (active) {
          setMediaError(
            error instanceof Error ? error.message : "Media could not be loaded."
          );
        }
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [contentType, enquiryId, fileId]);

  const isVideo =
    contentType.startsWith("video/") ||
    /\.(mp4|webm|ogg|mov|m4v)(?:$|[?#])/i.test(url || name);

  return (
    <article className="admin-media-item">
      {mediaUrl ? (
        isVideo ? (
          <video controls preload="metadata">
            <source src={mediaUrl} type={contentType || undefined} />
            Your browser does not support video playback.
          </video>
        ) : (
          <a href={mediaUrl} target="_blank" rel="noreferrer">
            <img src={mediaUrl} alt={name} loading="lazy" />
          </a>
        )
      ) : mediaError ? (
        <p className="admin-media-error" role="alert">{mediaError}</p>
      ) : (
        <p className="mu" role="status">Loading media...</p>
      )}
      {mediaUrl && (
        <div>
          <span title={name}>{name.split(/[\\/]/).pop()}</span>
          <a href={mediaUrl} target="_blank" rel="noreferrer">
            Open
          </a>
          <a href={mediaUrl} download={name.split(/[\\/]/).pop()}>
            Download
          </a>
        </div>
      )}
    </article>
  );
}

function InventoryMediaGallery({ files, enquiryId }) {
  const media = files
    .map((name) => ({
      name,
      url: getMediaUrl(name),
      gridfs: parseGridFsReference(name),
    }))
    .filter((file) => file.url || file.gridfs);
  const filenames = files.filter(
    (file) => !getMediaUrl(file) && !parseGridFsReference(file)
  );

  return (
    <div className="c w admin-inventory-media">
      <h3>Photos and videos</h3>
      {media.length > 0 ? (
        <div className="admin-media-gallery">
          {media.map(({ name, url, gridfs }) => (
            <InventoryMediaItem
              key={gridfs?.fileId || `${name}-${url}`}
              enquiryId={enquiryId}
              name={gridfs?.name || name}
              url={url}
              fileId={gridfs?.fileId}
              contentType={gridfs?.contentType}
            />
          ))}
        </div>
      ) : (
        <p className="mu">No media URLs are available for this record.</p>
      )}
      {filenames.length > 0 && (
        <p className="admin-media-note">
          This record contains filenames only. Its file contents were not
          stored, so these items cannot be previewed or downloaded.
        </p>
      )}
    </div>
  );
}

function ShipmentUpdater({ shipId, shipment, onSave }) {
  const [shipStage, setShipStage] = useState(shipment.st);
  const [shipLoc, setShipLoc] = useState(shipment.loc);
  const [shipEta, setShipEta] = useState(shipment.eta || "");
  const [shipRem, setShipRem] = useState("");
  const [shipErr, setShipErr] = useState("");

  return (
    <div
      className="g"
      style={{
        gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))",
      }}
    >
      <div className="c w">
        <h3>Update status</h3>
        <label htmlFor="us">Status</label>
        <select
          id="us"
          value={shipStage}
          onChange={(e) => setShipStage(Number(e.target.value))}
        >
          {SHIPMENT_STAGES.map((stage, idx) => (
            <option key={stage} value={idx}>
              {stage}
            </option>
          ))}
        </select>

        <label htmlFor="ul">Last known location</label>
        <input
          id="ul"
          value={shipLoc}
          onChange={(e) => setShipLoc(e.target.value)}
        />

        <label htmlFor="ue">Expected delivery date</label>
        <input
          id="ue"
          type="date"
          value={shipEta}
          onChange={(e) => setShipEta(e.target.value)}
        />

        <label htmlFor="ur">Remarks</label>
        <textarea
          id="ur"
          rows={2}
          value={shipRem}
          onChange={(e) => setShipRem(e.target.value)}
        />

        {shipErr && (
          <div className="er icon-label">
            <UiIcon name="alert" size={16} />
            {shipErr}
          </div>
        )}

        <button
          type="button"
          className="b o"
          onClick={() => {
            const err = onSave(shipId, {
              stage: shipStage,
              loc: shipLoc,
              eta: shipEta,
              rem: shipRem,
            });
            setShipErr(err);
            if (!err) setShipRem("");
          }}
        >
          Save update
        </button>
      </div>

      <div className="c w">
        <h3>Previous updates</h3>
        {[...shipment.h].reverse().map((x, idx) => (
          <div
            className="mu"
            style={{ padding: "4px 0" }}
            key={`${x[0]}-${x[2]}-${idx}`}
          >
            {x[2]} · <b>{SHIPMENT_STAGES[x[0]]}</b> · {x[1]}
            {x[3] ? ` · ${x[3]}` : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

const Admn = ({ section = "dashboard" }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const {
    adminUser,
    brand,
    phone,
    contactEmail,
    rates,
    insuranceRate,
    inventoryItems,
    saveAdminSettings,
    saveAdminProfile,
    changeAdminPassword,
    enquiries,
    customers,
    customersPagination,
    customersLoading,
    customersError,
    customerSearch,
    setCustomerSearch,
    customerPage,
    setCustomerPage,
    refreshCustomers,
    updateCustomerStatus,
    dashboardStats,
    enquiryLoading,
    enquiryError,
    refreshEnquiries,
    bookings,
    shipments,
    showToast,
    logoutAdmin,
    selectedEnquiryId,
    setSelectedEnquiryId,
    adminShipId,
    setAdminShipId,
    saveQuotation,
    convertToBooking,
    updateEnquiry,
    updateEnquiryStatus,
    deleteEnquiry,
    generateTrackingId,
    updateShipmentStatus,
    generateInvoice,
    shareInvoice,
    updateContactStatus,
  } = useAdminApp();

  const [statusFilter, setStatusFilter] = useState("All");
  const [requestTypeFilter, setRequestTypeFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [managementSearch, setManagementSearch] = useState("");
  const [managementStatus, setManagementStatus] = useState("All");
  const [managementPage, setManagementPage] = useState(1);
  const [showPreview, setShowPreview] = useState(false);
  const [quotationEstimateDescription, setQuotationEstimateDescription] =
    useState("");
  const [quotationEstimateAmount, setQuotationEstimateAmount] = useState("");
  const [quotationEstimateCharge, setQuotationEstimateCharge] = useState(null);
  const [quotationAdditionalCharges, setQuotationAdditionalCharges] = useState(
    []
  );
  const [quotationAmountOverrides, setQuotationAmountOverrides] =
    useState(() => normalizeQuotationAmountOverrides(null));
  const [quotationAdvanceAmount, setQuotationAdvanceAmount] = useState(0);
  const [editingBreakdownKey, setEditingBreakdownKey] = useState("");
  const [editingBreakdownAmount, setEditingBreakdownAmount] = useState("");
  const [editingInventoryIndex, setEditingInventoryIndex] = useState(null);
  const [editingInventoryPrice, setEditingInventoryPrice] = useState("");
  const [inventoryPriceErr, setInventoryPriceErr] = useState("");
  const [savingInventoryPrice, setSavingInventoryPrice] = useState(false);
  const [inventoryDetailsOpen, setInventoryDetailsOpen] = useState(false);
  const [quotationDetailsOpen, setQuotationDetailsOpen] = useState(false);
  const [shipmentDetailsOpen, setShipmentDetailsOpen] = useState(false);
  const [quoteErr, setQuoteErr] = useState("");
  const [previewInvoiceId, setPreviewInvoiceId] = useState("");
  const [settingsDraft, setSettingsDraft] = useState(() => ({
    brand,
    phone,
    contactEmail,
    rates: { ...rates },
    insuranceRate,
    inventoryItems: [...inventoryItems],
  }));
  const [settingsError, setSettingsError] = useState("");
  const [profileDraft, setProfileDraft] = useState({
    name: adminUser?.name || "",
    email: adminUser?.email || "",
    phone: adminUser?.phone || "",
  });
  const [profileError, setProfileError] = useState("");
  const [passwordDraft, setPasswordDraft] = useState({
    currentPassword: "",
    newPassword: "",
  });
  const [passwordError, setPasswordError] = useState("");
  const [editingEnquiryId, setEditingEnquiryId] = useState("");
  const [manualQuoteOpen, setManualQuoteOpen] = useState(false);
  const openInventoryAfterNavigationRef = useRef(false);
  const isProformaRoute = pathname.startsWith("/admin/proforma-invoices");
  const [proformaMenuOpen, setProformaMenuOpen] = useState(isProformaRoute);

  useEffect(() => {
    setMobileNavOpen(false);
    if (pathname.startsWith("/admin/proforma-invoices")) {
      setProformaMenuOpen(true);
    }
  }, [pathname]);

  useEffect(() => {
    setSettingsDraft({
      brand,
      phone,
      contactEmail,
      rates: { ...rates },
      insuranceRate,
      inventoryItems: [...inventoryItems],
    });
  }, [
    brand,
    contactEmail,
    inventoryItems,
    phone,
    rates,
    insuranceRate,
  ]);

  useEffect(() => {
    setProfileDraft({
      name: adminUser?.name || "",
      email: adminUser?.email || "",
      phone: adminUser?.phone || "",
    });
  }, [adminUser]);

  useEffect(() => {
    setManagementPage(1);
  }, [managementSearch, managementStatus]);

  useEffect(() => {
    setInventoryDetailsOpen(
      section === "inventory" && openInventoryAfterNavigationRef.current
    );
    openInventoryAfterNavigationRef.current = false;
    setQuotationDetailsOpen(false);
    setShipmentDetailsOpen(false);
  }, [section]);

  useEffect(() => {
    setEditingInventoryIndex(null);
    setEditingInventoryPrice("");
    setInventoryPriceErr("");
    setSavingInventoryPrice(false);
  }, [inventoryDetailsOpen, selectedEnquiryId]);

  const activeShipmentId = shipments[adminShipId]
    ? adminShipId
    : Object.keys(shipments)[0] || "";
  const activeShipment = shipments[activeShipmentId] || null;
  const activeShipmentBooking =
    bookings.find((booking) => booking.tid === activeShipmentId) || null;
  const activeShipmentEnquiry =
    enquiries.find(
      (enquiry) => enquiry.id === activeShipmentBooking?.enq
    ) || null;
  const activeTab = ADMIN_TABS.find((tab) => tab.path === pathname);
  const sectionTitle =
    section === "proforma-create"
      ? "Proforma Invoices / Create PI"
      : section === "proforma-edit"
        ? "Proforma Invoices / Edit PI"
        : section === "proforma-list"
          ? "Proforma Invoices / PI List"
          : activeTab?.label || "Dashboard";
  const newEnquiryCount = useMemo(
    () => enquiries.filter((enquiry) => enquiry.status === "New").length,
    [enquiries]
  );
  const bookingsByCustomer = useMemo(() => {
    const counts = new Map();
    for (const booking of bookings) {
      counts.set(booking.cid, (counts.get(booking.cid) || 0) + 1);
    }
    return counts;
  }, [bookings]);

  const handleLogout = async () => {
    try {
      await logoutAdmin();
      navigate("/login");
    } catch (error) {
      showToast(error.message || "Unable to log out. Please try again.");
    }
  };

  const previewInvoice =
    bookings.find((booking) => booking.id === previewInvoiceId) ||
    null;
  const previewInvoiceEnquiry = previewInvoice
    ? enquiries.find((enquiry) => enquiry.id === previewInvoice.enq)
    : null;
  const previewInvoiceLines =
    previewInvoice?.invoice?.lines || previewInvoiceEnquiry?.quote?.lines || [];
  const previewInvoiceInventory =
    previewInvoice?.invoice?.inventory?.length
      ? previewInvoice.invoice.inventory
      : previewInvoiceEnquiry?.quote?.inventory || [];
  const previewInvoiceInventoryTotal = previewInvoice?.invoice
    ? resolveInventorySubtotal(
        previewInvoiceInventory,
        previewInvoice.invoice.inventoryTotal ||
          previewInvoiceEnquiry?.quote?.inventoryTotal
      )
    : null;
  const previewInvoiceHasUnpricedInventory = previewInvoiceInventory.some(
    (item) => calculateInventoryItemTotal(item) === null
  );
  const invoiceDocument = () => {
    const invoiceLines = previewInvoiceLines.filter(
      (line) =>
        !/transport/i.test(line.d || "") &&
        !/^(housing charge|inventory total)$/i.test(String(line.d || "").trim())
    );
    const transportationTotal = previewInvoiceLines
      .filter((line) => /transport/i.test(line.d || ""))
      .reduce((sum, line) => sum + (Number(line.a) || 0), 0);
    return {
      title: "Invoice",
      brand: previewInvoice.invoice.company?.brand || brand,
      phone: previewInvoice.invoice.company?.phone || phone,
      contactEmail:
        previewInvoice.invoice.company?.contactEmail || contactEmail,
      logoUrl: `${window.location.origin}/naavika-movers-logo.jpeg`,
      documentId: previewInvoice.invoice.invoiceId,
      date: previewInvoice.invoice.generatedAt
        ? new Date(previewInvoice.invoice.generatedAt).toLocaleDateString("en-IN")
        : "",
      customerName:
        previewInvoice.invoice.customerName || previewInvoice.cust,
      customerEmail:
        previewInvoice.invoice.customerEmail || previewInvoice.email,
      customerPhone:
        previewInvoice.invoice.customerPhone || previewInvoice.phone,
      route: previewInvoice.route,
      movingDate: previewInvoice.date,
      bookingReference: previewInvoice.id,
      inventory: previewInvoiceInventory,
      inventoryTotal: previewInvoiceInventoryTotal,
      housingDescription:
        previewInvoice.invoice.housingDescription || "Housing charge",
      housingAmount: previewInvoice.invoice.housingAmount,
      lines: invoiceLines.map((line) => ({
        description: line.d,
        amount: line.a,
      })),
      transportationTotal,
      additionalTotal: invoiceLines.reduce(
        (sum, line) => sum + (Number(line.a) || 0),
        0
      ),
      breakdownTotal: previewInvoice.invoice.breakdownTotal,
      discount: previewInvoice.invoice.discount,
      showDiscount: Boolean(previewInvoice.invoice.estimateCharge),
      total: previewInvoice.invoice.total,
      terms: previewInvoice.invoice.terms,
      paymentInformation: previewInvoice.invoice.paymentInformation,
    };
  };

  const filteredEnquiries = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return enquiries.filter((enquiry) => {
      const matchesStatus =
        statusFilter === "All" || enquiry.status === statusFilter;
      const matchesRequestType =
        requestTypeFilter === "All" ||
        enquiry.requestType === requestTypeFilter;
      const matchesSearch =
        !search ||
        `${enquiry.name}${enquiry.phone}${enquiry.email}${enquiry.id}${enquiry.route}${enquiry.notes}`
          .toLowerCase()
          .includes(search);
      return matchesStatus && matchesRequestType && matchesSearch;
    });
  }, [enquiries, requestTypeFilter, searchTerm, statusFilter]);

  const inventoryRecords = useMemo(
    () =>
      enquiries.filter(
        (enquiry) =>
          enquiry.source !== "Contact" &&
          (Object.values(enquiry.inv || {}).some((quantity) => Number(quantity) > 0) ||
            enquiry.files?.length > 0)
      ),
    [enquiries]
  );
  const quotationRecords = useMemo(
    () => enquiries.filter((enquiry) => enquiry.source !== "Contact"),
    [enquiries]
  );
  const shipmentRecords = useMemo(
    () =>
      Object.entries(shipments).map(([id, shipment]) => ({
        ...shipment,
        id,
      })),
    [shipments]
  );
  const filterManagementRecords = (records, getStatus, getSearchText) => {
    const search = managementSearch.trim().toLowerCase();
    return records.filter(
      (record) =>
        (managementStatus === "All" ||
          getStatus(record) === managementStatus) &&
        (!search || getSearchText(record).toLowerCase().includes(search))
    );
  };
  const inventoryMatches = filterManagementRecords(
    inventoryRecords,
    (record) => record.status,
    (record) =>
      `${record.name} ${record.email} ${record.phone} ${record.id} ${record.route}`
  );
  const quotationMatches = filterManagementRecords(
    quotationRecords,
    (record) => record.status,
    (record) =>
      `${record.name} ${record.email} ${record.phone} ${record.id} ${record.quote?.id || ""} ${record.route}`
  );
  const shipmentMatches = filterManagementRecords(
    shipmentRecords,
    (record) => SHIPMENT_STAGES[record.st] || "",
    (record) =>
      `${record.cust} ${record.email} ${record.phone} ${record.id} ${record.bookingId} ${record.route} ${record.loc}`
  );
  const managementPages = Math.max(
    1,
    Math.ceil(
      (section === "inventory"
        ? inventoryMatches.length
        : section === "quotations"
          ? quotationMatches.length
          : shipmentMatches.length) / 10
    )
  );
  const currentManagementPage = Math.min(managementPage, managementPages);
  const pageRecords = (records) =>
    records.slice(
      (currentManagementPage - 1) * 10,
      currentManagementPage * 10
    );
  const selectedInventory =
    inventoryMatches.find((record) => record.id === selectedEnquiryId) ||
    inventoryMatches[0] ||
    null;
  const selectedQuotation =
    quotationMatches.find((record) => record.id === selectedEnquiryId) ||
    quotationMatches[0] ||
    null;

  useEffect(() => {
    setEditingBreakdownKey("");
    setEditingBreakdownAmount("");
    if (!selectedQuotation) {
      setQuotationEstimateDescription("");
      setQuotationEstimateAmount("");
      setQuotationEstimateCharge(null);
      setQuotationAdditionalCharges([]);
      setQuotationAmountOverrides(normalizeQuotationAmountOverrides(null));
      setQuotationAdvanceAmount(0);
      return;
    }
    const savedEstimateCharge = selectedQuotation.quote?.estimateCharge || null;
    setQuotationEstimateCharge(savedEstimateCharge);
    setQuotationEstimateDescription(savedEstimateCharge?.d || "");
    setQuotationEstimateAmount(
      savedEstimateCharge ? String(savedEstimateCharge.a) : ""
    );
    setQuotationAdditionalCharges(
      (selectedQuotation.quote?.lines || [])
        .filter((line) => !isStandardQuotationLine(line.d))
        .map((line) => ({ d: line.d, a: line.a }))
    );
    setQuotationAmountOverrides(
      normalizeQuotationAmountOverrides(
        selectedQuotation.quote?.amountOverrides
      )
    );
    setQuotationAdvanceAmount(
      Number(selectedQuotation.quote?.advanceAmount) || 0
    );
  }, [
    selectedQuotation?.id,
    selectedQuotation?.type,
    selectedQuotation?.quote?.estimateCharge?.d,
    selectedQuotation?.quote?.estimateCharge?.a,
    selectedQuotation?.quote?.lines,
    selectedQuotation?.quote?.amountOverrides,
    selectedQuotation?.quote?.advanceAmount,
  ]);

  const handleOpenEnquiry = (id, to) => {
    setSelectedEnquiryId(id);
    setEditingEnquiryId("");
    setShowPreview(false);
    setQuoteErr("");
    navigate(to);
  };

  const handleEditEnquiry = (enquiry) => {
    setSelectedEnquiryId(enquiry.id);
    setEditingEnquiryId(enquiry.id);
    openInventoryAfterNavigationRef.current = true;
    setInventoryDetailsOpen(true);
    setShowPreview(false);
    setQuoteErr("");
    navigate("/admin/inventory");
  };

  const renderSection = () => {
    switch (section) {
      case "enquiries":
        return (
          <>
            <h1>Admin</h1>
            <div className="fl">
              {[
                "All",
                "New",
                "Reviewed",
                "Closed",
                "Quoted",
                "Booked",
                "Contacted",
                "Quotation Sent",
                "Confirmed",
                "In Progress",
                "Completed",
                "Cancelled",
              ].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`b s ${statusFilter === status ? "" : "l"}`}
                  onClick={() => setStatusFilter(status)}
                >
                  {status}
                </button>
              ))}
              {["All", "Quote request", "Contact enquiry"].map(
                (requestType) => (
                  <button
                    key={requestType}
                    type="button"
                    className={`b s ${
                      requestTypeFilter === requestType ? "" : "l"
                    }`}
                    onClick={() => setRequestTypeFilter(requestType)}
                  >
                    {requestType}
                  </button>
                )
              )}
              <input
                placeholder="Search name, phone, email, ID or message"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <EnquiriesTable
              rows={filteredEnquiries}
              onOpen={handleOpenEnquiry}
              onStatusChange={updateContactStatus}
              onEnquiryStatusChange={updateEnquiryStatus}
              onEdit={handleEditEnquiry}
              onDelete={deleteEnquiry}
              loading={enquiryLoading}
              error={enquiryError}
              onRetry={() => refreshEnquiries()}
              emptyMessage={
                enquiries.length
                  ? "No enquiries match your search or selected status filter."
                  : undefined
              }
            />
          </>
        );

      case "customers":
        return (
          <>
            <h1>Customers</h1>
            <label htmlFor="customer-search">Search customers</label>
            <input
              id="customer-search"
              type="search"
              value={customerSearch}
              onChange={(event) => {
                setCustomerSearch(event.target.value);
                setCustomerPage(1);
              }}
              placeholder="Name, email or mobile"
            />
            {customersError && (
              <div className="er" role="alert">
                {customersError}
                <button type="button" className="b" onClick={refreshCustomers}>
                  Retry
                </button>
              </div>
            )}
            {customersLoading ? (
              <p className="mu" role="status">Loading customers...</p>
            ) : customers.length ? (
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Mobile</th>
                      <th>Email</th>
                      <th>Bookings</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.id}>
                        <td data-label="Name">{customer.name}</td>
                        <td data-label="Mobile">{customer.phone}</td>
                        <td data-label="Email">{customer.email || "—"}</td>
                        <td data-label="Bookings">
                          {bookingsByCustomer.get(String(customer.id)) || 0}
                        </td>
                        <td data-label="Status">{customer.status}</td>
                        <td data-label="Actions">
                          <button
                            type="button"
                            className="b"
                            onClick={() =>
                              void updateCustomerStatus(
                                customer.id,
                                customer.status === "active"
                                  ? "inactive"
                                  : "active"
                              )
                            }
                          >
                            {customer.status === "active"
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mu">
                No registered customers match this search.
              </p>
            )}
            {customersPagination && customersPagination.pages > 1 && (
              <div className="admin-pagination" aria-label="Customer pages">
                <button
                  type="button"
                  className="b"
                  disabled={customerPage <= 1}
                  onClick={() => setCustomerPage((page) => page - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {customersPagination.page} of {customersPagination.pages}
                </span>
                <button
                  type="button"
                  className="b"
                  disabled={customerPage >= customersPagination.pages}
                  onClick={() => setCustomerPage((page) => page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        );

      case "inventory": {
        const selectedEnquiry = selectedInventory;
        if (!selectedEnquiry) {
          return (
            <>
              <h1>Inventory and details</h1>
              {enquiryLoading ? (
                <p className="mu" role="status">Loading inventory records...</p>
              ) : enquiryError ? (
                <div>
                  <p className="er">{enquiryError}</p>
                  <button type="button" className="b s" onClick={refreshEnquiries}>Retry</button>
                </div>
              ) : (
                <p className="mu">No inventory records have been submitted.</p>
              )}
            </>
          );
        }

        const inventoryDetails = selectedEnquiry.inventorySnapshot?.length
          ? selectedEnquiry.inventorySnapshot
          : Object.entries(selectedEnquiry.inv || {})
              .filter(([, quantity]) => quantity > 0)
              .map(([name, quantity]) => ({
                name,
                category: "",
                quantity,
                unitPrice: null,
                totalPrice: null,
              }));
        const inventoryRows = inventoryDetails.map((item, index) => {
          if (editingInventoryIndex !== index) {
            return { ...item, isEditing: false };
          }
          const draftText = String(editingInventoryPrice ?? "").trim();
          const draftPrice = Number(draftText);
          const draftValid =
            draftText !== "" && Number.isFinite(draftPrice) && draftPrice >= 0;
          const roundedDraftPrice = draftValid
            ? Math.round(draftPrice * 100) / 100
            : null;
          return {
            ...item,
            isEditing: true,
            unitPrice: roundedDraftPrice,
            totalPrice:
              roundedDraftPrice === null
                ? null
                : Math.round(
                    roundedDraftPrice * Number(item.quantity) * 100
                  ) / 100,
          };
        });
        const hasUnpricedInventory = inventoryDetails.some(
          (item) => item.totalPrice === null || item.totalPrice === undefined
        );
        const pricedInventoryTotal = inventoryRows.some(
          (item) => item.totalPrice === null || item.totalPrice === undefined
        )
          ? null
          : inventoryRows.reduce(
              (sum, item) => sum + (Number(item.totalPrice) || 0),
              0
            );
        const inventoryPricingLocked = Boolean(selectedEnquiry.bookingId);
        const files = selectedEnquiry.files || [];
        const startInventoryPriceEdit = (index, item) => {
          setInventoryPriceErr("");
          setEditingInventoryIndex(index);
          setEditingInventoryPrice(
            item.unitPrice === null || item.unitPrice === undefined
              ? ""
              : String(item.unitPrice)
          );
        };
        const cancelInventoryPriceEdit = () => {
          setEditingInventoryIndex(null);
          setEditingInventoryPrice("");
          setInventoryPriceErr("");
        };
        const saveInventoryPriceEdit = async () => {
          if (editingInventoryIndex === null || savingInventoryPrice) return;
          const rawPrice = String(editingInventoryPrice ?? "").trim();
          const amount = Number(rawPrice);
          if (!rawPrice || !Number.isFinite(amount) || amount < 0) {
            setInventoryPriceErr(
              "Enter a valid non-negative price per item."
            );
            return;
          }
          const roundedAmount = Math.round(amount * 100) / 100;
          setSavingInventoryPrice(true);
          const saveError = await updateEnquiry(selectedEnquiry.mongoId, {
            inventoryItemPrice: {
              index: editingInventoryIndex,
              unitPrice: roundedAmount,
            },
          });
          setSavingInventoryPrice(false);
          if (saveError) {
            setInventoryPriceErr(saveError);
            return;
          }
          setEditingInventoryIndex(null);
          setEditingInventoryPrice("");
          setInventoryPriceErr("");
        };

        return (
          <>
            <h1>Inventory and details</h1>
            <section className="c w admin-management-panel">
              <div className="admin-management-heading">
                <div>
                  <h3>Submitted inventory</h3>
                  <p className="mu">Customer enquiries with item counts or attached media.</p>
                </div>
                <span className="tag">{inventoryMatches.length} records</span>
              </div>
              <ManagementFilters
                id="inventory"
                search={managementSearch}
                onSearch={setManagementSearch}
                status={managementStatus}
                onStatus={setManagementStatus}
                statuses={["New", "Contacted", "Quotation Sent", "Confirmed", "In Progress", "Completed", "Cancelled", "Quoted", "Booked"]}
                placeholder="Search name, email, phone or inventory ID"
              />
              {enquiryLoading && <p className="mu" role="status">Refreshing inventory...</p>}
              {enquiryError && <p className="er" role="alert">{enquiryError}</p>}
              {inventoryMatches.length ? (
                <>
                  <div className="tw admin-table-wrap">
                    <table className="admin-data-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Email</th>
                          <th>Phone</th>
                          <th>Inventory ID</th>
                          <th>Submitted</th>
                          <th>Status</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pageRecords(inventoryMatches).map((record) => (
                          <tr key={record.id}>
                            <td data-label="Customer"><strong>{record.name}</strong></td>
                            <td data-label="Email">{record.email || "—"}</td>
                            <td data-label="Phone">{record.phone || "—"}</td>
                            <td data-label="Inventory ID">{record.id}</td>
                            <td data-label="Submitted">{record.submittedAt}</td>
                            <td data-label="Status"><span className={`tag st-${record.status.replace(/\s+/g, "-")}`}>{record.status}</span></td>
                            <td data-label="Details">
                              <button type="button" className="b s" onClick={() => {
                                setSelectedEnquiryId(record.id);
                                setEditingEnquiryId("");
                                setInventoryDetailsOpen(true);
                              }}>View Details</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ManagementPagination
                    page={currentManagementPage}
                    pages={managementPages}
                    total={inventoryMatches.length}
                    onPageChange={setManagementPage}
                  />
                </>
              ) : (
                <p className="mu admin-management-empty">No inventory records match your search.</p>
              )}
            </section>
            {inventoryDetailsOpen && (
              <DetailsDialog
                title={`Inventory · ${selectedEnquiry.id}`}
                onClose={() => setInventoryDetailsOpen(false)}
              >
                <EnquiryDetailsCard enquiry={selectedEnquiry} />
                {editingEnquiryId === selectedEnquiry.id && (
                  <EnquiryEditForm
                    enquiry={selectedEnquiry}
                    onSave={updateEnquiry}
                    onCancel={() => setEditingEnquiryId("")}
                  />
                )}
                <div className="c w">
                  <h3>Inventory</h3>
                  {inventoryRows.length ? (
                    <div className="tw">
                      <table>
                        <thead>
                          <tr>
                            <th>Item</th>
                            <th>Quantity</th>
                            <th>Price per item</th>
                            <th>Total price</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {inventoryRows.map((item, index) => (
                            <tr key={`${item.name}-${index}`}>
                              <td data-label="Item">{item.name}</td>
                              <td data-label="Quantity">{item.quantity}</td>
                              <td data-label="Price per item">
                                {item.isEditing ? (
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    className="admin-quotation-breakdown-input"
                                    value={editingInventoryPrice}
                                    aria-label={`Price per item for ${item.name}`}
                                    autoFocus
                                    disabled={savingInventoryPrice}
                                    onChange={(event) => {
                                      setInventoryPriceErr("");
                                      setEditingInventoryPrice(event.target.value);
                                    }}
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") {
                                        event.preventDefault();
                                        void saveInventoryPriceEdit();
                                      } else if (event.key === "Escape") {
                                        cancelInventoryPriceEdit();
                                      }
                                    }}
                                  />
                                ) : item.unitPrice === null ||
                                  item.unitPrice === undefined ? (
                                  "—"
                                ) : (
                                  formatINR(item.unitPrice)
                                )}
                              </td>
                              <td data-label="Total price">
                                {item.totalPrice === null ||
                                item.totalPrice === undefined
                                  ? "—"
                                  : formatINR(item.totalPrice)}
                              </td>
                              <td data-label="Action">
                                {item.isEditing ? (
                                  <div className="admin-quotation-breakdown-actions">
                                    <button
                                      type="button"
                                      className="b s"
                                      disabled={savingInventoryPrice}
                                      onClick={() => void saveInventoryPriceEdit()}
                                    >
                                      {savingInventoryPrice ? "Saving..." : "Save"}
                                    </button>
                                    <button
                                      type="button"
                                      className="b l s"
                                      disabled={savingInventoryPrice}
                                      onClick={cancelInventoryPriceEdit}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    className="b l s"
                                    disabled={inventoryPricingLocked}
                                    aria-label={`Edit price for ${item.name}`}
                                    onClick={() =>
                                      startInventoryPriceEdit(index, item)
                                    }
                                  >
                                    Edit
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td colSpan="3">
                              <b>Grand total</b>
                            </td>
                            <td data-label="Grand total">
                              <b>
                                {pricedInventoryTotal === null
                                  ? "—"
                                  : formatINR(pricedInventoryTotal)}
                              </b>
                            </td>
                            <td>—</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="mu">No items recorded.</p>
                  )}
                  {inventoryPriceErr && (
                    <p className="er" role="alert">
                      {inventoryPriceErr}
                    </p>
                  )}
                  {hasUnpricedInventory && (
                    <p className="mu">
                      Configure a price for every item to calculate the grand
                      total.
                    </p>
                  )}
                </div>
                <InventoryMediaGallery
                  files={files}
                  enquiryId={selectedEnquiry.mongoId}
                />
              </DetailsDialog>
            )}
          </>
        );
      }

      case "quotations": {
        const selectedEnquiry = selectedQuotation;
        if (!selectedEnquiry) {
          return (
            <>
              <h1>Quotations</h1>
              {enquiryLoading ? (
                <p className="mu" role="status">Loading quotations...</p>
              ) : enquiryError ? (
                <div>
                  <p className="er">{enquiryError}</p>
                  <button type="button" className="b s" onClick={refreshEnquiries}>Retry</button>
                </div>
              ) : (
                <p className="mu">No quotations or enquiries are available.</p>
              )}
            </>
          );
        }

        const quotationInventory = selectedEnquiry.quote
          ? selectedEnquiry.quote.inventory || []
          : selectedEnquiry.inventorySnapshot || [];
        const isLocked = !!selectedEnquiry.bookingId;
        const calculatedInventoryTotal =
          calculateInventorySubtotal(quotationInventory);
        const baseInventoryTotal = isLocked
          ? resolveInventorySubtotal(
              quotationInventory,
              selectedEnquiry.quote?.inventoryTotal
            )
          : calculatedInventoryTotal !== null
            ? calculatedInventoryTotal
            : selectedEnquiry.quote?.inventoryTotal ?? null;
        const inventoryTotal =
          quotationAmountOverrides.inventoryTotal ?? baseInventoryTotal;
        const hasUnpricedQuotationInventory = quotationInventory.some(
          (item) => calculateInventoryItemTotal(item) === null
        );
        const baseTransportTotal = isLocked
          ? selectedEnquiry.quote?.transportAmount !== null &&
            selectedEnquiry.quote?.transportAmount !== undefined
            ? Number(selectedEnquiry.quote.transportAmount)
            : calculateTransportationCharge({
                houseType: selectedEnquiry.type,
                fromCity: selectedEnquiry.from,
                toCity: selectedEnquiry.to,
                rates,
              })
          : calculateTransportationCharge({
              houseType: selectedEnquiry.type,
              fromCity: selectedEnquiry.from,
              toCity: selectedEnquiry.to,
              rates,
            });
        const transportTotal =
          quotationAmountOverrides.transport ?? baseTransportTotal;
        const housingDescription = `Housing charge · ${selectedEnquiry.type}`;
        const configuredHousingPrice = calculateHousingCharge({
          houseType: selectedEnquiry.type,
          rates,
        });
        const baseHousingPrice = isLocked
          ? Number(
              selectedEnquiry.quote?.housingAmount ?? configuredHousingPrice
            )
          : configuredHousingPrice;
        const housingPrice =
          quotationAmountOverrides.housing ?? baseHousingPrice;
        const housingPriceValid =
          Number.isFinite(housingPrice) && housingPrice >= 0;
        const estimateCharge = isLocked
          ? selectedEnquiry.quote?.estimateCharge || null
          : quotationEstimateCharge;
        const estimateChargeDescription = String(
          estimateCharge?.d || ""
        ).trim();
        const estimateChargeAmount = estimateCharge
          ? Number(estimateCharge.a)
          : 0;
        const estimateChargeValid =
          !estimateCharge ||
          (estimateChargeDescription !== "" &&
            Number.isFinite(estimateChargeAmount) &&
            estimateChargeAmount >= 0);
        const estimateDescriptionDraft = String(
          quotationEstimateDescription || ""
        ).trim();
        const estimateAmountDraft = String(
          quotationEstimateAmount ?? ""
        ).trim();
        const estimateDraftHasValue =
          estimateDescriptionDraft !== "" || estimateAmountDraft !== "";
        const estimateDraftMatches = estimateCharge
          ? estimateDescriptionDraft === estimateChargeDescription &&
            estimateAmountDraft !== "" &&
            Number.isFinite(Number(estimateAmountDraft)) &&
            Math.round(Number(estimateAmountDraft) * 100) / 100 ===
              estimateChargeAmount
          : !estimateDraftHasValue;
        const additionalChargesValid = quotationAdditionalCharges.every(
          (charge) =>
            String(charge.d || "").trim() &&
            String(charge.a ?? "").trim() !== "" &&
            Number.isFinite(Number(charge.a)) &&
            Number(charge.a) >= 0
        );
        const additionalTotal =
          additionalChargesValid && estimateChargeValid
          ? Math.round(
              quotationAdditionalCharges.reduce(
                (sum, charge) => sum + Math.round(Number(charge.a) * 100) / 100,
                0
              ) * 100
            ) / 100
          : null;
        const breakdownEstimate = calculateEstimate({
          houseType: selectedEnquiry.type,
          fromCity: selectedEnquiry.from,
          toCity: selectedEnquiry.to,
          packing: selectedEnquiry.pack,
          inv: selectedEnquiry.inv,
          ex: selectedEnquiry.ex,
          lift: selectedEnquiry.lift,
          floor: selectedEnquiry.floor,
          rates,
          insuranceRate,
        });
        const basePackingCharge = breakdownEstimate.packingCost || 0;
        const packingCharge =
          quotationAmountOverrides.packing ?? basePackingCharge;
        const savedInsuranceCharge = selectedEnquiry.quote?.lines?.find(
          (line) => /^insurance charges$/i.test(String(line.d || "").trim())
        )?.a;
        const calculatedInsuranceCharge = selectedEnquiry.ex?.ins
          ? calculateInsuranceCharge(baseInventoryTotal, insuranceRate) ?? 0
          : 0;
        const baseInsuranceCharge =
          isLocked && Number.isFinite(Number(savedInsuranceCharge))
            ? Number(savedInsuranceCharge)
            : calculatedInsuranceCharge;
        const insuranceCharge =
          quotationAmountOverrides.insurance ?? baseInsuranceCharge;
        const baseUnpackingCharge = breakdownEstimate.unpackingCost || 0;
        const unpackingCharge =
          quotationAmountOverrides.unpacking ?? baseUnpackingCharge;
        const quotationPricing = calculateQuotationPricing({
          inventory: quotationInventory,
          inventoryTotal,
          transportAmount: transportTotal,
          additionalCharges:
            housingPriceValid && additionalTotal !== null
              ? [
                  housingPrice,
                  packingCharge,
                  insuranceCharge,
                  unpackingCharge,
                  ...quotationAdditionalCharges.map((charge) =>
                    Math.round(Number(charge.a) * 100) / 100
                  ),
                ]
              : [],
          taxRate: 0,
        });
        const transportPricingReady = Number.isFinite(transportTotal);
        const pricingReady =
          !hasUnpricedQuotationInventory &&
          inventoryTotal !== null &&
          transportPricingReady &&
          housingPriceValid &&
          estimateChargeValid &&
          (isLocked || estimateDraftMatches) &&
          additionalTotal !== null &&
          additionalChargesValid &&
          quotationPricing !== null;
        const breakdownTotal = pricingReady ? quotationPricing.total : null;
        const advanceAmount = Number(quotationAdvanceAmount) || 0;
        const preAdvanceTotal = pricingReady
          ? estimateCharge
            ? estimateChargeAmount
            : quotationPricing.total
          : null;
        const advanceAmountValid =
          Number.isFinite(advanceAmount) &&
          advanceAmount >= 0 &&
          (preAdvanceTotal === null || advanceAmount < preAdvanceTotal);
        const total =
          pricingReady && advanceAmountValid
            ? Math.round((preAdvanceTotal - advanceAmount) * 100) / 100
            : null;
        const discount =
          pricingReady && estimateCharge
            ? Math.round(
                Math.abs(quotationPricing.total - estimateChargeAmount) * 100
              ) / 100
            : 0;
        const savedAdditionalCharges = (selectedEnquiry.quote?.lines || [])
          .filter((line) => !isStandardQuotationLine(line.d))
          .map((line) => ({
            d: String(line.d || "").trim(),
            a: Math.round(Number(line.a) * 100) / 100,
          }));
        const currentAdditionalCharges = quotationAdditionalCharges.map(
          (charge) => ({
            d: String(charge.d || "").trim(),
            a: Math.round(Number(charge.a) * 100) / 100,
          })
        );
        const additionalChargesSaved =
          JSON.stringify(savedAdditionalCharges) ===
          JSON.stringify(currentAdditionalCharges);
        const quotationDocumentLines = [
          { description: "Packing charges", amount: packingCharge },
          { description: "Insurance charges", amount: insuranceCharge },
          { description: "Unpacking charges", amount: unpackingCharge },
          ...quotationAdditionalCharges.map((charge) => ({
            description: charge.d,
            amount: Number(charge.a),
          })),
        ];
        const savedEstimateCharge = selectedEnquiry.quote?.estimateCharge
          ? {
              d: String(selectedEnquiry.quote.estimateCharge.d || "").trim(),
              a:
                Math.round(
                  Number(selectedEnquiry.quote.estimateCharge.a) * 100
                ) / 100,
            }
          : null;
        const currentEstimateCharge = estimateCharge
          ? {
              d: estimateChargeDescription,
              a: Math.round(estimateChargeAmount * 100) / 100,
            }
          : null;
        const estimateChargeSaved =
          JSON.stringify(savedEstimateCharge) ===
          JSON.stringify(currentEstimateCharge);
        const savedAmountOverrides = normalizeQuotationAmountOverrides(
          selectedEnquiry.quote?.amountOverrides
        );
        const currentAmountOverrides = normalizeQuotationAmountOverrides(
          quotationAmountOverrides
        );
        const amountOverridesSaved =
          JSON.stringify(savedAmountOverrides) ===
          JSON.stringify(currentAmountOverrides);
        const staffEstimate = calculateEstimate({
          houseType: selectedEnquiry.type,
          fromCity: selectedEnquiry.from,
          toCity: selectedEnquiry.to,
          packing: selectedEnquiry.pack,
          inv: selectedEnquiry.inv,
          ex: selectedEnquiry.ex,
          lift: selectedEnquiry.lift,
          floor: selectedEnquiry.floor,
          rates,
          insuranceRate,
        });
        const quotationSaved =
          !!selectedEnquiry.quote &&
          additionalChargesSaved &&
          estimateChargeSaved &&
          amountOverridesSaved &&
          (isLocked ||
            (Number(selectedEnquiry.quote?.housingAmount || 0) ===
                housingPrice &&
              Number(selectedEnquiry.quote?.inventoryTotal) === inventoryTotal &&
              Number(selectedEnquiry.quote?.transportAmount) ===
                transportTotal &&
              Number(selectedEnquiry.quote?.total) === total &&
              Number(selectedEnquiry.quote?.advanceAmount || 0) ===
                advanceAmount));
        const statusText =
          (isLocked
            ? `Booked as ${selectedEnquiry.bookingId} (locked)`
            : !selectedEnquiry.quote
            ? "Draft, not saved"
            : quotationSaved
            ? `Saved as ${selectedEnquiry.quote.id} · ${selectedEnquiry.quote.saved}`
            : "Unsaved changes") +
          (selectedEnquiry.quote?.accepted && !isLocked
            ? ` · Customer accepted on ${selectedEnquiry.quote.accepted}`
            : "");

        const startBreakdownEdit = (key, value) => {
          setQuoteErr("");
          setEditingBreakdownKey(key);
          setEditingBreakdownAmount(
            value === null || value === undefined || value === ""
              ? ""
              : String(value)
          );
        };
        const cancelBreakdownEdit = () => {
          setEditingBreakdownKey("");
          setEditingBreakdownAmount("");
        };
        const saveBreakdownEdit = () => {
          const amount = Number(editingBreakdownAmount);
          if (
            String(editingBreakdownAmount ?? "").trim() === "" ||
            !Number.isFinite(amount) ||
            amount < 0
          ) {
            setQuoteErr("Enter a valid non-negative amount.");
            return;
          }
          const roundedAmount = Math.round(amount * 100) / 100;
          if (editingBreakdownKey === "advance") {
            if (
              preAdvanceTotal !== null &&
              roundedAmount >= preAdvanceTotal
            ) {
              setQuoteErr(
                "Advance amount must be less than the total amount."
              );
              return;
            }
            setQuotationAdvanceAmount(roundedAmount);
          } else if (editingBreakdownKey.startsWith("additional-")) {
            const chargeIndex = Number(
              editingBreakdownKey.slice("additional-".length)
            );
            setQuotationAdditionalCharges((current) =>
              current.map((item, itemIndex) =>
                itemIndex === chargeIndex
                  ? { ...item, a: roundedAmount }
                  : item
              )
            );
          } else {
            setQuotationAmountOverrides((current) => ({
              ...current,
              [editingBreakdownKey]: roundedAmount,
            }));
          }
          setQuoteErr("");
          cancelBreakdownEdit();
        };
        const renderBreakdownRow = ({
          rowKey,
          description,
          amount,
          editable = true,
        }) => {
          const isEditing = editingBreakdownKey === rowKey;
          const hasAmount =
            amount !== null &&
            amount !== undefined &&
            Number.isFinite(Number(amount));
          return (
            <tr key={rowKey}>
              <td>{description}</td>
              <td>
                {isEditing ? (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="admin-quotation-breakdown-input"
                    value={editingBreakdownAmount}
                    aria-label={`Edit amount for ${description}`}
                    autoFocus
                    onChange={(event) => {
                      setQuoteErr("");
                      setEditingBreakdownAmount(event.target.value);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        saveBreakdownEdit();
                      } else if (event.key === "Escape") {
                        cancelBreakdownEdit();
                      }
                    }}
                  />
                ) : hasAmount ? (
                  formatINR(amount)
                ) : (
                  "—"
                )}
              </td>
              <td>
                {editable ? (
                  isEditing ? (
                    <div className="admin-quotation-breakdown-actions">
                      <button
                        type="button"
                        disabled={isLocked}
                        className="b s"
                        onClick={saveBreakdownEdit}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="b l s"
                        onClick={cancelBreakdownEdit}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isLocked}
                      className="b l s"
                      aria-label={`Edit amount for ${description}`}
                      onClick={() => startBreakdownEdit(rowKey, amount)}
                    >
                      Edit
                    </button>
                  )
                ) : (
                  "—"
                )}
              </td>
            </tr>
          );
        };

        return (
          <>
            <h1>Quotations</h1>
            <section className="c w admin-management-panel">
              <div className="admin-management-heading">
                <div>
                  <h3>Quotation requests</h3>
                  <p className="mu">Review moving requests, quotation amounts, and current status.</p>
                </div>
                <div className="admin-management-heading-actions">
                  <span className="tag">{quotationMatches.length} records</span>
                  <button
                    type="button"
                    className="b s"
                    onClick={() => setManualQuoteOpen(true)}
                  >
                    + Add Manual Quotation
                  </button>
                </div>
              </div>
              <ManagementFilters
                id="quotation"
                search={managementSearch}
                onSearch={setManagementSearch}
                status={managementStatus}
                onStatus={setManagementStatus}
                statuses={["New", "Contacted", "Quotation Sent", "Confirmed", "In Progress", "Completed", "Cancelled", "Quoted", "Booked"]}
                placeholder="Search customer, quotation ID or route"
              />
              {enquiryLoading && <p className="mu" role="status">Refreshing quotations...</p>}
              {enquiryError && <p className="er" role="alert">{enquiryError}</p>}
              {quotationMatches.length ? (
                <>
                  <div className="tw admin-table-wrap">
                    <table className="admin-data-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Email</th>
                          <th>Phone</th>
                          <th>Quotation ID</th>
                          <th>Moving details</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Submitted</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pageRecords(quotationMatches).map((record) => (
                          <tr key={record.id}>
                            <td data-label="Customer"><strong>{record.name}</strong></td>
                            <td data-label="Email">{record.email || "—"}</td>
                            <td data-label="Phone">{record.phone || "—"}</td>
                            <td data-label="Quotation ID">{record.quote?.id || "Not prepared"}</td>
                            <td data-label="Moving details">{record.route} · {record.date}</td>
                            <td data-label="Amount">{record.quote ? formatINR(record.quote.total) : "—"}</td>
                            <td data-label="Status">
                              <div className="admin-quote-status">
                                <span className={`tag st-${record.status.replace(/\s+/g, "-")}`}>{record.status}</span>
                              <select
                                aria-label={`Status for ${record.id}`}
                                value={record.status}
                                onChange={(event) => updateEnquiryStatus(record.mongoId, event.target.value)}
                              >
                                {["New", "Contacted", "Quotation Sent", "Confirmed", "In Progress", "Completed", "Cancelled", ...(record.status === "Quoted" || record.status === "Booked" ? [record.status] : [])].map((status) => (
                                  <option key={status} value={status}>{status}</option>
                                ))}
                              </select>
                              </div>
                            </td>
                            <td data-label="Submitted">{record.submittedAt}</td>
                            <td data-label="Details">
                              <button type="button" className="b s" onClick={() => {
                                setSelectedEnquiryId(record.id);
                                setShowPreview(false);
                                setQuoteErr("");
                                setQuotationDetailsOpen(true);
                              }}>View Details</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ManagementPagination
                    page={currentManagementPage}
                    pages={managementPages}
                    total={quotationMatches.length}
                    onPageChange={setManagementPage}
                  />
                </>
              ) : (
                <p className="mu admin-management-empty">No quotation requests match your search.</p>
              )}
            </section>

            {manualQuoteOpen && (
              <ManualQuotationModal
                brand={brand}
                showToast={showToast}
                onClose={() => setManualQuoteOpen(false)}
                onSaved={async () => {
                  await refreshEnquiries({ background: true });
                }}
              />
            )}

            {quotationDetailsOpen && (
              <DetailsDialog
                title={`Quotation · ${selectedEnquiry.id}`}
                onClose={() => setQuotationDetailsOpen(false)}
                className="admin-quotation-dialog"
              >
                <EnquiryDetailsCard enquiry={selectedEnquiry} />

                <div className="c w admin-staff-estimate">
              <span className="tag">Internal · staff only</span>
              <h3>Planning estimate</h3>
              <p className="mu">
                Use this indicative range for internal planning. Set the
                customer quotation below after reviewing the enquiry.
              </p>
              <strong>
                {formatINR(staffEstimate.lo)} – {formatINR(staffEstimate.hi)}
              </strong>
                </div>

                <div className="c w">
                  <h3>Quotation</h3>
                  <label htmlFor="quotation-estimate-description">
                    Estimate and final Grand Total
                  </label>
                  <p className="mu">
                    This amount becomes the Grand Total. The difference from
                    the pricing breakdown is shown as the discount.
                  </p>
                  <div className="r2 admin-quotation-charge-row">
                    <input
                      id="quotation-estimate-description"
                      disabled={isLocked}
                      value={quotationEstimateDescription}
                      maxLength={120}
                      placeholder="Estimate description"
                      aria-label="Estimate charge description"
                      onChange={(event) => {
                        setQuoteErr("");
                        setQuotationEstimateDescription(event.target.value);
                      }}
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={isLocked}
                      value={quotationEstimateAmount}
                      placeholder="Amount (₹)"
                      aria-label="Estimate amount and grand total"
                      onChange={(event) => {
                        setQuoteErr("");
                        setQuotationEstimateAmount(event.target.value);
                      }}
                    />
                  </div>
                  <div className="admin-quotation-estimate-actions">
                    <button
                      type="button"
                      disabled={isLocked}
                      className="b l s"
                      onClick={() => {
                        const description =
                          quotationEstimateDescription.trim();
                        const amount = Number(quotationEstimateAmount);
                        if (
                          !description ||
                          !quotationEstimateAmount.trim() ||
                          !Number.isFinite(amount) ||
                          amount < 0
                        ) {
                          setQuoteErr(
                            "Enter an estimate description and a valid non-negative amount."
                          );
                          return;
                        }
                        const roundedAmount =
                          Math.round(amount * 100) / 100;
                        setQuotationEstimateCharge({
                          d: description,
                          a: roundedAmount,
                        });
                        setQuotationEstimateDescription(description);
                        setQuotationEstimateAmount(String(roundedAmount));
                        setQuoteErr("");
                      }}
                    >
                      {estimateCharge
                        ? "Update estimate charge"
                        : "Add estimate charge"}
                    </button>
                    {estimateCharge && !isLocked && (
                      <button
                        type="button"
                        className="b l s"
                        onClick={() => {
                          setQuotationEstimateCharge(null);
                          setQuotationEstimateDescription("");
                          setQuotationEstimateAmount("");
                          setQuoteErr("");
                        }}
                      >
                        Remove estimate charge
                      </button>
                    )}
                  </div>
                  {!estimateDraftMatches && (
                    <p className="mu">
                      Add or update the estimate charge to include these edits
                      in the pricing.
                    </p>
                  )}
                  <h4>Additional charges</h4>
                  {quotationAdditionalCharges.map((charge, index) => (
                    <div
                      className="r2 admin-quotation-charge-row"
                      key={`additional-charge-${index}`}
                    >
                      <input
                        disabled={isLocked}
                        value={charge.d}
                        maxLength={120}
                        placeholder="Charge description"
                        aria-label={`Additional charge ${index + 1} description`}
                        onChange={(event) => {
                          setQuoteErr("");
                          setQuotationAdditionalCharges((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, d: event.target.value }
                                : item
                            )
                          );
                        }}
                      />
                      <div className="admin-quotation-charge-amount">
                        <input
                          disabled={isLocked}
                          type="number"
                          min="0"
                          step="0.01"
                          value={charge.a}
                          placeholder="Amount (₹)"
                          aria-label={`Additional charge ${index + 1} amount`}
                          onChange={(event) => {
                            setQuoteErr("");
                            setQuotationAdditionalCharges((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, a: event.target.value }
                                  : item
                              )
                            );
                          }}
                        />
                        <button
                          type="button"
                          disabled={isLocked}
                          className="b l s"
                          aria-label={`Remove additional charge ${index + 1}`}
                          onClick={() =>
                            setQuotationAdditionalCharges((current) =>
                              current.filter(
                                (_, itemIndex) => itemIndex !== index
                              )
                            )
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={isLocked}
                    className="b l s"
                    onClick={() => {
                      setQuoteErr("");
                      setQuotationAdditionalCharges((current) => [
                        ...current,
                        { d: "", a: "" },
                      ]);
                    }}
                  >
                    Add additional charge
                  </button>
                  <h4>Pricing breakdown</h4>
                  <div className="tw admin-table-wrap">
                    <table className="admin-data-table">
                      <thead>
                        <tr>
                          <th>Description</th>
                          <th>Amount</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {renderBreakdownRow({
                          rowKey: "transport",
                          description: `Transportation · ${selectedEnquiry.from} → ${selectedEnquiry.to}`,
                          amount: transportPricingReady ? transportTotal : null,
                        })}
                        {renderBreakdownRow({
                          rowKey: "packing",
                          description: "Packing charges",
                          amount: packingCharge,
                        })}
                        {renderBreakdownRow({
                          rowKey: "housing",
                          description: housingDescription || "Housing charge",
                          amount: housingPriceValid ? housingPrice : null,
                        })}
                        {renderBreakdownRow({
                          rowKey: "inventoryTotal",
                          description: "Inventory total",
                          amount: inventoryTotal,
                          editable: false,
                        })}
                        {renderBreakdownRow({
                          rowKey: "insurance",
                          description: "Insurance charges",
                          amount: insuranceCharge,
                        })}
                        {renderBreakdownRow({
                          rowKey: "unpacking",
                          description: "Unpacking charges",
                          amount: unpackingCharge,
                        })}
                        {quotationAdditionalCharges.map((charge, index) =>
                          renderBreakdownRow({
                            rowKey: `additional-${index}`,
                            description:
                              charge.d || `Additional charge ${index + 1}`,
                            amount:
                              String(charge.a ?? "").trim() !== "" &&
                              Number.isFinite(Number(charge.a))
                                ? Number(charge.a)
                                : null,
                          })
                        )}
                        <tr>
                          <td><b>Total amount</b></td>
                          <td><b>{breakdownTotal === null ? "—" : formatINR(breakdownTotal)}</b></td>
                          <td>—</td>
                        </tr>
                        {renderBreakdownRow({
                          rowKey: "advance",
                          description: "Advance amount",
                          amount: advanceAmount,
                        })}
                        {estimateCharge && (
                          <tr>
                            <td>Discount</td>
                            <td>{formatINR(discount)}</td>
                            <td>—</td>
                          </tr>
                        )}
                        <tr>
                          <td><b>Payable</b></td>
                          <td><b>{total === null ? "—" : formatINR(total)}</b></td>
                          <td>—</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
              {hasUnpricedQuotationInventory && (
                <p className="er" role="alert">
                  Inventory pricing is incomplete. Configure a price for every
                  item in Settings before saving or previewing this quotation.
                </p>
              )}
              {!additionalChargesValid && (
                <p className="er" role="alert">
                  Enter a description and a valid non-negative amount for each
                  additional charge.
                </p>
              )}
              {pricingReady && !advanceAmountValid && (
                <p className="er" role="alert">
                  Enter an advance amount that is non-negative and less than
                  the total amount.
                </p>
              )}
              <p>
                <b>
                  Payable: {total === null ? "—" : formatINR(total)}
                </b>
                {" "}·{" "}
                <span>{statusText}</span>
              </p>

              {quoteErr && (
                <div className="er icon-label" role="alert">
                  <UiIcon name="alert" size={16} />
                  {quoteErr}
                </div>
              )}

              {!isLocked && !quotationSaved && (
                <button
                  type="button"
                  className="b"
                  disabled={!pricingReady || !(total > 0)}
                  onClick={() =>
                    saveQuotation(
                      selectedEnquiry.id,
                      estimateCharge,
                      quotationAdditionalCharges,
                      quotationAmountOverrides,
                      advanceAmount
                    ).then(setQuoteErr)
                  }
                >
                  Save quotation
                </button>
              )}
              <button
                type="button"
                className="b l"
                disabled={!pricingReady || !(total > 0)}
                onClick={() => setShowPreview((p) => !p)}
              >
                {showPreview ? "Close quotation preview" : "Preview quotation"}
              </button>
              {showPreview && pricingReady && total > 0 && (
                <div className="admin-document-preview" style={{ marginTop: "14px" }}>
                  <div className="admin-document-header">
                    <div>
                      <img
                          className="admin-document-logo"
                          src="/naavika-movers-logo.jpeg"
                          alt={`${selectedEnquiry.quote?.company?.brand || brand} logo`}
                        />
                      <h2>{selectedEnquiry.quote?.company?.brand || brand}</h2>
                      <p>
                        {selectedEnquiry.quote?.company?.phone || phone}
                        {selectedEnquiry.quote?.company?.contactEmail || contactEmail
                          ? ` · ${selectedEnquiry.quote?.company?.contactEmail || contactEmail}`
                          : ""}
                      </p>
                    </div>
                    <div>
                      <h2>Quotation</h2>
                      <b>{selectedEnquiry.quote?.id || "Draft quotation"}</b>
                      <p>{selectedEnquiry.quote?.saved || new Date().toLocaleDateString("en-IN")}</p>
                    </div>
                  </div>
                  <div className="admin-document-details">
                    <div>
                      <b>Customer</b>
                      <p>{selectedEnquiry.name}</p>
                      <p>{selectedEnquiry.phone}</p>
                      <p>{selectedEnquiry.email || "—"}</p>
                    </div>
                    <div>
                      <b>Move details</b>
                      <p>Pickup: {selectedEnquiry.from} {selectedEnquiry.fpin}</p>
                      <p>Destination: {selectedEnquiry.to} {selectedEnquiry.tpin}</p>
                      <p>Moving date: {selectedEnquiry.date}</p>
                      <p>{selectedEnquiry.type} · {selectedEnquiry.pack}</p>
                    </div>
                  </div>
                  {quotationInventory.length > 0 && (
                    <>
                      <h3>Inventory</h3>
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
                            {quotationInventory.map((item, index) => (
                              <tr key={`${item.name}-${index}`}>
                                <td>{item.name}</td>
                                <td>{item.quantity}</td>
                                <td>
                                  {item.unitPrice === null ||
                                  item.unitPrice === undefined
                                    ? "—"
                                    : formatINR(item.unitPrice)}
                                </td>
                                <td>
                                  {item.totalPrice === null ||
                                  item.totalPrice === undefined
                                    ? "—"
                                    : formatINR(item.totalPrice)}
                                </td>
                              </tr>
                            ))}
                            <tr>
                              <td colSpan="3"><b>Inventory subtotal</b></td>
                              <td>
                                <b>
                                  {inventoryTotal === null
                                    ? "—"
                                    : formatINR(inventoryTotal)}
                                </b>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                  <h3>Pricing breakdown</h3>
                  <div className="tw admin-table-wrap">
                    <table className="admin-data-table">
                      <thead><tr><th>Description</th><th>Amount</th></tr></thead>
                      <tbody>
                        <tr><td>Transportation · {selectedEnquiry.from} → {selectedEnquiry.to}</td><td>{transportPricingReady ? formatINR(transportTotal) : "—"}</td></tr>
                        <tr><td>Packing charges</td><td>{formatINR(packingCharge)}</td></tr>
                        <tr><td>{housingDescription || "Housing charge"}</td><td>{housingPriceValid ? formatINR(housingPrice) : "—"}</td></tr>
                        <tr><td>Inventory total</td><td>{inventoryTotal === null ? "—" : formatINR(inventoryTotal)}</td></tr>
                        <tr><td>Insurance charges</td><td>{formatINR(insuranceCharge)}</td></tr>
                        <tr><td>Unpacking charges</td><td>{formatINR(unpackingCharge)}</td></tr>
                        {quotationAdditionalCharges.map((charge, index) => (
                          <tr key={`pricing-charge-${index}`}>
                            <td>{charge.d}</td>
                            <td>
                              {String(charge.a ?? "").trim() !== "" &&
                              Number.isFinite(Number(charge.a))
                                ? formatINR(Number(charge.a))
                                : "—"}
                            </td>
                          </tr>
                        ))}
                        <tr><td><b>Total amount</b></td><td><b>{breakdownTotal === null ? "—" : formatINR(breakdownTotal)}</b></td></tr>
                        <tr><td>Advance amount</td><td>{formatINR(advanceAmount)}</td></tr>
                        {estimateCharge && (
                          <tr><td>Discount</td><td>{formatINR(discount)}</td></tr>
                        )}
                        <tr><td><b>Payable</b></td><td><b>{total === null ? "—" : formatINR(total)}</b></td></tr>
                      </tbody>
                    </table>
                  </div>
                  {selectedEnquiry.quote?.terms && (
                    <div>
                      <b>Terms and conditions</b>
                      <p className="admin-document-terms">
                        {selectedEnquiry.quote.terms}
                      </p>
                    </div>
                  )}
                  {selectedEnquiry.quote?.paymentInformation && (
                    <div>
                      <b>Payment information</b>
                      <p className="admin-document-terms">
                        {selectedEnquiry.quote.paymentInformation}
                      </p>
                    </div>
                  )}
                  <div className="admin-document-actions">
                    <button
                      type="button"
                      className="b l s"
                      onClick={() => {
                        const opened = printBusinessDocument({
                          title: "Quotation",
                          brand: selectedEnquiry.quote?.company?.brand || brand,
                          phone: selectedEnquiry.quote?.company?.phone || phone,
                          contactEmail:
                            selectedEnquiry.quote?.company?.contactEmail ||
                            contactEmail,
                          logoUrl:
                            `${window.location.origin}/naavika-movers-logo.jpeg`,
                          documentId:
                            selectedEnquiry.quote?.id || selectedEnquiry.id,
                          enquiryId: selectedEnquiry.id,
                          date:
                            selectedEnquiry.quote?.saved ||
                            new Date().toLocaleDateString("en-IN"),
                          customerName: selectedEnquiry.name,
                          customerEmail: selectedEnquiry.email,
                          customerPhone: selectedEnquiry.phone,
                          pickup: `${selectedEnquiry.from} ${selectedEnquiry.fpin}`,
                          destination: `${selectedEnquiry.to} ${selectedEnquiry.tpin}`,
                          movingDate: selectedEnquiry.date,
                          houseType: selectedEnquiry.type,
                          packing: selectedEnquiry.pack,
                          inventory: quotationInventory,
                          inventoryTotal,
                          breakdownTotal,
                          discount,
                          showDiscount: Boolean(estimateCharge),
                          advanceAmount,
                          housingDescription,
                          housingAmount: housingPrice,
                          lines: quotationDocumentLines,
                          transportationTotal: transportTotal,
                          additionalTotal:
                            additionalTotal +
                            packingCharge +
                            insuranceCharge +
                            unpackingCharge,
                          total,
                          totalLabel: "Payable",
                          terms: selectedEnquiry.quote?.terms,
                          paymentInformation:
                            selectedEnquiry.quote?.paymentInformation,
                        });
                        if (!opened) {
                          showToast("Allow pop-ups to print this quotation.");
                        }
                      }}
                    >
                      Print
                    </button>
                    <button
                      type="button"
                      className="b o s"
                      onClick={() => {
                        void downloadBusinessDocument({
                          title: "Quotation",
                          brand: selectedEnquiry.quote?.company?.brand || brand,
                          phone: selectedEnquiry.quote?.company?.phone || phone,
                          contactEmail:
                            selectedEnquiry.quote?.company?.contactEmail ||
                            contactEmail,
                          logoUrl:
                            `${window.location.origin}/naavika-movers-logo.jpeg`,
                          documentId:
                            selectedEnquiry.quote?.id || selectedEnquiry.id,
                          enquiryId: selectedEnquiry.id,
                          date:
                            selectedEnquiry.quote?.saved ||
                            new Date().toLocaleDateString("en-IN"),
                          customerName: selectedEnquiry.name,
                          customerEmail: selectedEnquiry.email,
                          customerPhone: selectedEnquiry.phone,
                          pickup: `${selectedEnquiry.from} ${selectedEnquiry.fpin}`,
                          destination: `${selectedEnquiry.to} ${selectedEnquiry.tpin}`,
                          movingDate: selectedEnquiry.date,
                          houseType: selectedEnquiry.type,
                          packing: selectedEnquiry.pack,
                          inventory: quotationInventory,
                          inventoryTotal,
                          breakdownTotal,
                          discount,
                          showDiscount: Boolean(estimateCharge),
                          advanceAmount,
                          housingDescription,
                          housingAmount: housingPrice,
                          lines: quotationDocumentLines,
                          transportationTotal: transportTotal,
                          additionalTotal:
                            additionalTotal +
                            packingCharge +
                            insuranceCharge +
                            unpackingCharge,
                          total,
                          totalLabel: "Payable",
                          terms: selectedEnquiry.quote?.terms,
                          paymentInformation:
                            selectedEnquiry.quote?.paymentInformation,
                        }).catch((error) => {
                          showToast(
                            error.message || "The quotation PDF could not be downloaded."
                          );
                        });
                      }}
                    >
                      Download PDF
                    </button>
                  </div>
                </div>
              )}
              {!isLocked && quotationSaved && (
                <button
                  type="button"
                  className="b o"
                  onClick={() => {
                    const err = convertToBooking(selectedEnquiry.id, () =>
                      navigate("/admin/bookings")
                    );
                    setQuoteErr(err);
                  }}
                >
                  Approve and convert to booking
                </button>
              )}
              {selectedEnquiry.mongoId && (
                <button
                  type="button"
                  className="b s"
                  onClick={() =>
                    navigate(
                      `/admin/proforma-invoices/new?enquiryId=${encodeURIComponent(
                        selectedEnquiry.mongoId
                      )}`
                    )
                  }
                >
                  Generate PI
                </button>
              )}
                </div>

              </DetailsDialog>
            )}
          </>
        );
      }

      case "bookings":
        return (
          <>
            <h1>Bookings</h1>
            {bookings.length ? (
              <div className="tw admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Enquiry</th>
                      <th>Customer</th>
                      <th>Route</th>
                      <th>Move date</th>
                      <th>Quote</th>
                      <th>Tracking ID</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td data-label="Booking">
                          <span className="admin-copy-value">{b.id}<CopyIdButton value={b.id} onCopied={() => showToast("Copied successfully")} onError={() => showToast("Unable to copy this ID.")} /></span>
                        </td>
                        <td data-label="Enquiry">{b.enq}</td>
                        <td data-label="Customer">{b.cust}</td>
                        <td data-label="Route">{b.route}</td>
                        <td data-label="Move date">{b.date}</td>
                        <td data-label="Quote">{formatINR(b.amt || 0)}</td>
                        <td data-label="Tracking ID">
                          {b.tid ? (
                            <span className="admin-copy-value">
                              <Link
                                to="/admin/shipments"
                                onClick={() => setAdminShipId(b.tid)}
                              >
                                <b>{b.tid}</b>
                              </Link>
                              <CopyIdButton value={b.tid} onCopied={() => showToast("Copied successfully")} onError={() => showToast("Unable to copy this ID.")} />
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="b s"
                              onClick={() => generateTrackingId(b.id)}
                            >
                              Generate tracking ID
                            </button>
                          )}
                        </td>
                        <td data-label="Actions">
                          <button
                            type="button"
                            className="b s"
                            onClick={() =>
                              navigate(
                                `/admin/proforma-invoices/new?bookingId=${encodeURIComponent(
                                  b.mongoId
                                )}`
                              )
                            }
                          >
                            Generate PI
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mu">
                No bookings yet. Save a quotation and approve it first.
              </p>
            )}
          </>
        );

      case "shipments": {
        const sh = activeShipment;

        return (
          <>
            <h1>Shipment tracking</h1>
            <section className="c w admin-management-panel">
              <div className="admin-management-heading">
                <div>
                  <h3>Shipments</h3>
                  <p className="mu">Track every booking and update its latest progress.</p>
                </div>
                <span className="tag">{shipmentMatches.length} records</span>
              </div>
              <ManagementFilters
                id="shipment"
                search={managementSearch}
                onSearch={setManagementSearch}
                status={managementStatus}
                onStatus={setManagementStatus}
                statuses={SHIPMENT_STAGES}
                placeholder="Search customer, shipment ID, booking ID or route"
              />
              {enquiryLoading && <p className="mu" role="status">Refreshing shipments...</p>}
              {enquiryError && <p className="er" role="alert">{enquiryError}</p>}
              {shipmentMatches.length ? (
                <>
                  <div className="tw admin-table-wrap">
                    <table className="admin-data-table">
                      <thead>
                        <tr>
                          <th>Shipment ID</th>
                          <th>Booking ID</th>
                          <th>Customer</th>
                          <th>Pickup</th>
                          <th>Destination</th>
                          <th>Status</th>
                          <th>Expected delivery</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pageRecords(shipmentMatches).map((shipment) => {
                          const [pickup, destination] = (shipment.route || "").split(" → ");
                          return (
                            <tr key={shipment.id}>
                              <td data-label="Shipment ID"><span className="admin-copy-value"><strong>{shipment.id}</strong><CopyIdButton value={shipment.id} onCopied={() => showToast("Copied successfully")} onError={() => showToast("Unable to copy this ID.")} /></span></td>
                              <td data-label="Booking ID"><span className="admin-copy-value">{shipment.bookingId || "—"}{shipment.bookingId && <CopyIdButton value={shipment.bookingId} onCopied={() => showToast("Copied successfully")} onError={() => showToast("Unable to copy this ID.")} />}</span></td>
                              <td data-label="Customer">{shipment.cust || "—"}</td>
                              <td data-label="Pickup">{pickup || "—"}</td>
                              <td data-label="Destination">{destination || "—"}</td>
                              <td data-label="Status"><span className={`tag st-${SHIPMENT_STAGES[shipment.st]?.replace(/\s+/g, "-") || "New"}`}>{SHIPMENT_STAGES[shipment.st] || "Unknown"}</span></td>
                              <td data-label="Expected delivery">{shipment.eta || "—"}</td>
                              <td data-label="Details"><button type="button" className="b s" onClick={() => {
                                setAdminShipId(shipment.id);
                                setShipmentDetailsOpen(true);
                              }}>View Details</button></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <ManagementPagination
                    page={currentManagementPage}
                    pages={managementPages}
                    total={shipmentMatches.length}
                    onPageChange={setManagementPage}
                  />
                </>
              ) : (
                <p className="mu admin-management-empty">
                  {enquiryLoading ? "Loading shipment records..." : "No shipments match your search."}
                </p>
              )}
            </section>
            {shipmentRecords.length && sh && shipmentDetailsOpen ? (
              <DetailsDialog
                title={`Shipment · ${activeShipmentId}`}
                onClose={() => setShipmentDetailsOpen(false)}
              >
                <div className="c w">
                  <h3>Shipment details</h3>
                  <div className="bd">
                    <div>
                      <span>Customer</span>
                      <b>{activeShipmentEnquiry?.name || sh.cust || "—"}</b>
                    </div>
                    <div>
                      <span>Mobile</span>
                      <b>{activeShipmentEnquiry?.phone || sh.phone || "—"}</b>
                    </div>
                    <div>
                      <span>Email</span>
                      <b>{activeShipmentEnquiry?.email || sh.email || "—"}</b>
                    </div>
                    <div>
                      <span>Enquiry</span>
                      <b>{activeShipmentBooking?.enq || "—"}</b>
                    </div>
                    <div>
                      <span>Booking</span>
                      <span className="admin-copy-value">
                        <b>{sh.bookingId || activeShipmentBooking?.id || "—"}</b>
                        {(sh.bookingId || activeShipmentBooking?.id) && (
                          <CopyIdButton
                            value={sh.bookingId || activeShipmentBooking.id}
                            onCopied={() => showToast("Copied successfully")}
                            onError={() => showToast("Unable to copy this ID.")}
                          />
                        )}
                      </span>
                    </div>
                    <div>
                      <span>Route</span>
                      <b>{sh.route}</b>
                    </div>
                    <div>
                      <span>Move date</span>
                      <b>{activeShipmentBooking?.date || sh.bookingDate || "—"}</b>
                    </div>
                    <div>
                      <span>Tracking ID</span>
                      <span className="admin-copy-value">
                        <b>{activeShipmentId}</b>
                        <CopyIdButton
                          value={activeShipmentId}
                          onCopied={() => showToast("Copied successfully")}
                          onError={() => showToast("Unable to copy this ID.")}
                        />
                      </span>
                    </div>
                    <div>
                      <span>Expected delivery</span>
                      <b>{sh.eta || "—"}</b>
                    </div>
                    <div>
                      <span>Current location</span>
                      <b>{sh.loc || "—"}</b>
                    </div>
                  </div>
                </div>
                <ShipmentUpdater
                  key={`${activeShipmentId}-${sh.h.length}`}
                  shipId={activeShipmentId}
                  shipment={sh}
                  onSave={updateShipmentStatus}
                />
              </DetailsDialog>
            ) : !shipmentRecords.length ? (
              <p className="mu">
                Shipment tracking will appear after a booking is given a tracking ID.
              </p>
            ) : null}
          </>
        );
      }

      case "proforma-list":
        return <ProformaInvoiceList />;

      case "proforma-create":
        return <ProformaInvoiceForm mode="create" />;

      case "proforma-edit":
        return <ProformaInvoiceForm mode="edit" />;

      case "invoices":
        return (
          <>
            <h1>Invoices</h1>
            {bookings.length ? (
              <div className="tw admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Customer</th>
                      <th>Amount</th>
                      <th>Invoice</th>
                      <th>Sharing</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td data-label="Booking">{b.id}</td>
                        <td data-label="Customer">{b.cust}</td>
                        <td data-label="Amount">{formatINR(b.amt || 0)}</td>
                        <td data-label="Invoice">
                          {b.invoice ? (
                            <b>{b.invoice.invoiceId}</b>
                          ) : b.inv ? (
                            <span>{b.inv} · record not linked</span>
                          ) : (
                            <span>Not generated</span>
                          )}
                        </td>
                        <td data-label="Sharing">
                          {b.invoice?.sharedAt ? (
                            <span className="tag st-Completed">Shared</span>
                          ) : b.invoice ? (
                            <span className="tag">Not shared</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td data-label="Actions">
                          {!b.invoice && (
                            <button
                              type="button"
                              className="b s"
                              onClick={() => generateInvoice(b.id)}
                            >
                              {b.inv ? "Complete invoice record" : "Generate invoice"}
                            </button>
                          )}
                          {b.invoice && (
                            <>
                              <button
                                type="button"
                                className="b l s"
                                onClick={() => setPreviewInvoiceId(b.id)}
                              >
                                View invoice
                              </button>{" "}
                              {!b.invoice.sharedAt && (
                                <button
                                  type="button"
                                  className="b o s"
                                  disabled={!b.cid}
                                  title={
                                    b.cid
                                      ? "Share in the customer's authenticated account"
                                      : "This booking is not linked to a customer account"
                                  }
                                  onClick={() => shareInvoice(b.id)}
                                >
                                  Share invoice
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mu">
                No bookings yet. Invoices are created from bookings.
              </p>
            )}
            {previewInvoice?.invoice && (
              <DetailsDialog
                title={`Invoice · ${previewInvoice.invoice.invoiceId}`}
                onClose={() => setPreviewInvoiceId("")}
              >
                <div className="admin-document-preview">
                  <div className="admin-document-header">
                    <div>
                      <img
                          className="admin-document-logo"
                          src="/naavika-movers-logo.jpeg"
                          alt={`${previewInvoice.invoice.company.brand || brand} logo`}
                        />
                      <h2>{previewInvoice.invoice.company?.brand || brand}</h2>
                      <p>
                        {previewInvoice.invoice.company?.phone || phone}
                        {previewInvoice.invoice.company?.contactEmail || contactEmail
                          ? ` · ${previewInvoice.invoice.company?.contactEmail || contactEmail}`
                          : ""}
                      </p>
                    </div>
                    <div>
                      <h2>Invoice</h2>
                      <b>{previewInvoice.invoice.invoiceId}</b>
                      <p>
                        {previewInvoice.invoice.generatedAt
                          ? new Date(previewInvoice.invoice.generatedAt).toLocaleDateString("en-IN")
                          : "—"}
                      </p>
                    </div>
                  </div>
                  <div className="admin-document-details">
                    <div>
                      <b>Customer</b>
                      <p>{previewInvoice.invoice.customerName || previewInvoice.cust}</p>
                      <p>{previewInvoice.invoice.customerPhone || previewInvoice.phone || "—"}</p>
                      <p>{previewInvoice.invoice.customerEmail || previewInvoice.email || "—"}</p>
                    </div>
                    <div>
                      <b>Booking details</b>
                      <p>Booking: {previewInvoice.id}</p>
                      <p>Enquiry: {previewInvoice.enq || "—"}</p>
                      <p>Route: {previewInvoice.route}</p>
                      <p>Moving date: {previewInvoice.date}</p>
                    </div>
                  </div>
                  {previewInvoiceInventory.length > 0 && (
                    <>
                      <h3>Inventory and item pricing</h3>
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
                            {previewInvoiceInventory.map((item, index) => (
                              <tr key={`${item.name}-${index}`}>
                                <td>{item.name}</td>
                                <td>{item.quantity}</td>
                                <td>
                                  {item.unitPrice == null
                                    ? "—"
                                    : formatINR(item.unitPrice)}
                                </td>
                                <td>
                                  {item.totalPrice == null
                                    ? "—"
                                    : formatINR(item.totalPrice)}
                                </td>
                              </tr>
                            ))}
                            <tr>
                              <td colSpan="3"><b>Inventory total</b></td>
                              <td>
                                <b>
                                  {previewInvoiceInventoryTotal === null
                                    ? "—"
                                    : formatINR(
                                        previewInvoiceInventoryTotal
                                      )}
                                </b>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                  <div className="tw admin-table-wrap">
                    <table className="admin-data-table">
                      <thead><tr><th>Description</th><th>Amount</th></tr></thead>
                      <tbody>
                        {previewInvoiceLines.map((line, index) => (
                          <tr key={`${line.d}-${index}`}>
                            <td>{line.d}</td>
                            <td>{formatINR(line.a)}</td>
                          </tr>
                        ))}
                        {!previewInvoiceLines.some((line) =>
                          /housing charge/i.test(line.d || "")
                        ) && (
                          <tr>
                            <td>{previewInvoice.invoice.housingDescription || "Housing charge"}</td>
                            <td>{formatINR(previewInvoice.invoice.housingAmount)}</td>
                          </tr>
                        )}
                        <tr>
                          <td><b>Total amount</b></td>
                          <td><b>{formatINR(previewInvoice.invoice.breakdownTotal)}</b></td>
                        </tr>
                        {(previewInvoice.invoice.discount > 0 ||
                          previewInvoice.invoice.estimateCharge) && (
                          <tr>
                            <td>Discount</td>
                            <td>{formatINR(previewInvoice.invoice.discount)}</td>
                          </tr>
                        )}
                        <tr>
                          <td><b>Grand total</b></td>
                          <td><b>{formatINR(previewInvoice.invoice.total)}</b></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {previewInvoice.invoice.terms && (
                    <p className="admin-document-terms">
                      <b>Terms and conditions</b><br />
                      {previewInvoice.invoice.terms}
                    </p>
                  )}
                  {previewInvoice.invoice.paymentInformation && (
                    <p className="admin-document-terms">
                      <b>Payment information</b><br />
                      {previewInvoice.invoice.paymentInformation}
                    </p>
                  )}
                  {previewInvoiceHasUnpricedInventory && (
                    <p className="er" role="alert">
                      This invoice is missing item-price snapshots. Its
                      historical prices cannot be safely reconstructed from
                      current settings.
                    </p>
                  )}
                  <div className="admin-document-actions">
                    <button
                      type="button"
                      className="b l s"
                      disabled={previewInvoiceHasUnpricedInventory}
                      onClick={() => {
                        const opened = printBusinessDocument(invoiceDocument());
                        if (!opened) {
                          showToast("Allow pop-ups to print this invoice.");
                        }
                      }}
                    >
                      Print
                    </button>
                    <button
                      type="button"
                      className="b o s"
                      disabled={previewInvoiceHasUnpricedInventory}
                      onClick={() => {
                        void downloadBusinessDocument(invoiceDocument()).catch(
                          (error) =>
                            showToast(
                              error.message ||
                                "The invoice PDF could not be downloaded."
                            )
                        );
                      }}
                    >
                      Download PDF
                    </button>
                  </div>
                </div>
              </DetailsDialog>
            )}
          </>
        );

      case "config":
        return (
          <>
            <h1>Admin</h1>
            <h3>Company</h3>
            <div className="r2">
              <div>
                <label htmlFor="cfg-brand">Company name</label>
                <input
                  id="cfg-brand"
                  value={settingsDraft.brand}
                  onChange={(e) => {
                    setSettingsError("");
                    setSettingsDraft((prev) => ({
                      ...prev,
                      brand: e.target.value,
                    }));
                  }}
                />
              </div>
              <div>
                <label htmlFor="cfg-phone">Phone</label>
                <input
                  id="cfg-phone"
                  value={settingsDraft.phone}
                  onChange={(e) => {
                    setSettingsError("");
                    setSettingsDraft((prev) => ({
                      ...prev,
                      phone: e.target.value,
                    }));
                  }}
                />
              </div>
            </div>
            <label htmlFor="cfg-email">Contact email</label>
            <input
              id="cfg-email"
              type="email"
              value={settingsDraft.contactEmail}
              onChange={(e) => {
                setSettingsError("");
                setSettingsDraft((prev) => ({
                  ...prev,
                  contactEmail: e.target.value,
                }));
              }}
            />
            <h3 style={{ marginTop: "16px" }}>
              House-type rates (₹)
            </h3>
            <div className="r2">
              {Object.entries(rates).map(([houseType]) => (
                <div key={houseType}>
                  <label htmlFor={`rate-${houseType}`}>{houseType}</label>
                  <input
                    id={`rate-${houseType}`}
                    type="number"
                    min="0"
                    value={settingsDraft.rates[houseType]}
                    onChange={(e) => {
                      setSettingsError("");
                      setSettingsDraft((prev) => ({
                        ...prev,
                        rates: {
                          ...prev.rates,
                          [houseType]: e.target.value,
                        },
                      }));
                    }}
                  />
                </div>
              ))}
            </div>
            <p className="mu">
              These rates set the housing charge and provide the base for
              route-based transportation pricing.
            </p>
            <label htmlFor="insurance-rate">Transit insurance rate (%)</label>
            <input
              id="insurance-rate"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={settingsDraft.insuranceRate}
              onChange={(e) => {
                setSettingsError("");
                setSettingsDraft((prev) => ({
                  ...prev,
                  insuranceRate: e.target.value,
                }));
              }}
            />
            <p className="mu">
              Applied to the inventory subtotal when transit insurance is
              selected.
            </p>
            <PricingSettings
              draft={settingsDraft}
              onChange={(draft) => {
                setSettingsError("");
                setSettingsDraft(draft);
              }}
            />
            {settingsError && (
              <div className="er" role="alert">
                {settingsError}
              </div>
            )}
            <button
              type="button"
              className="b o"
              onClick={async () =>
                setSettingsError(await saveAdminSettings(settingsDraft))
              }
            >
              Save settings
            </button>
            <h3 style={{ marginTop: "24px" }}>Administrator profile</h3>
            <div className="r2">
              <div>
                <label htmlFor="admin-profile-name">Name</label>
                <input
                  id="admin-profile-name"
                  value={profileDraft.name}
                  onChange={(event) => {
                    setProfileError("");
                    setProfileDraft((previous) => ({
                      ...previous,
                      name: event.target.value,
                    }));
                  }}
                />
              </div>
              <div>
                <label htmlFor="admin-profile-phone">Mobile</label>
                <input
                  id="admin-profile-phone"
                  value={profileDraft.phone}
                  onChange={(event) => {
                    setProfileError("");
                    setProfileDraft((previous) => ({
                      ...previous,
                      phone: event.target.value,
                    }));
                  }}
                />
              </div>
            </div>
            <label htmlFor="admin-profile-email">Email</label>
            <input
              id="admin-profile-email"
              type="email"
              value={profileDraft.email}
              onChange={(event) => {
                setProfileError("");
                setProfileDraft((previous) => ({
                  ...previous,
                  email: event.target.value,
                }));
              }}
            />
            {profileError && (
              <div className="er" role="alert">
                {profileError}
              </div>
            )}
            <button
              type="button"
              className="b o"
              onClick={async () =>
                setProfileError(await saveAdminProfile(profileDraft))
              }
            >
              Save administrator profile
            </button>
            <h3 style={{ marginTop: "24px" }}>Change password</h3>
            <div className="r2">
              <div>
                <label htmlFor="admin-current-password">Current password</label>
                <input
                  id="admin-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={passwordDraft.currentPassword}
                  onChange={(event) => {
                    setPasswordError("");
                    setPasswordDraft((previous) => ({
                      ...previous,
                      currentPassword: event.target.value,
                    }));
                  }}
                />
              </div>
              <div>
                <label htmlFor="admin-new-password">New password</label>
                <input
                  id="admin-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  value={passwordDraft.newPassword}
                  onChange={(event) => {
                    setPasswordError("");
                    setPasswordDraft((previous) => ({
                      ...previous,
                      newPassword: event.target.value,
                    }));
                  }}
                />
              </div>
            </div>
            {passwordError && (
              <div className="er" role="alert">
                {passwordError}
              </div>
            )}
            <button
              type="button"
              className="b o"
              onClick={async () => {
                const error = await changeAdminPassword(passwordDraft);
                setPasswordError(error);
                if (!error) {
                  setPasswordDraft({
                    currentPassword: "",
                    newPassword: "",
                  });
                  navigate("/login");
                }
              }}
            >
              Change password
            </button>
          </>
        );

      default: {
        const statValue = (key) =>
          enquiryLoading
            ? "..."
            : enquiryError
              ? "!"
              : dashboardStats?.[key] ?? "—";

        return (
          <>
            <h1>Admin</h1>

            <div className="admin-welcome">
              <div>
                <span className="admin-eyebrow">OVERVIEW</span>
                <h2>Good day, {adminUser?.name || "Administrator"}</h2>
                <p>Here’s what’s happening across your moving operations.</p>
              </div>
              <Link className="admin-primary-action" to="/admin/enquiries">
                Review enquiries <UiIcon name="arrowRight" size={17} />
              </Link>
            </div>

            <div className="admin-stats">
              {[
                {
                  icon: "inbox",
                  label: "Total enquiries",
                  value: statValue("total"),
                  sub: "All contact enquiries",
                  to: "/admin/enquiries",
                },
                {
                  icon: "inbox",
                  label: "New enquiries",
                  value: statValue("new"),
                  sub: "Not yet reviewed",
                  to: "/admin/enquiries",
                },
                {
                  icon: "clock",
                  label: "Pending enquiries",
                  value: statValue("pending"),
                  sub: "Open customer requests",
                  to: "/admin/enquiries",
                },
                {
                  icon: "message",
                  label: "Contacted enquiries",
                  value: statValue("contacted"),
                  sub: "Reviewed by admin",
                  to: "/admin/enquiries",
                },
                {
                  icon: "check",
                  label: "Completed enquiries",
                  value: statValue("completed"),
                  sub: "Closed customer requests",
                  to: "/admin/enquiries",
                },
                {
                  icon: "file",
                  label: "Total quote requests",
                  value: statValue("quoteRequests"),
                  sub: "MongoDB quote submissions",
                  to: "/admin/enquiries",
                },
              ].map(({ icon, label, value, sub, to }) => (
                <Link className="admin-stat-card" key={label} to={to}>
                  <span className="admin-stat-icon" aria-hidden="true">
                    <UiIcon name={icon} size={20} />
                  </span>
                  <div className="admin-stat-copy">
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <small>{sub}</small>
                  </div>
                  <span className="admin-stat-arrow" aria-hidden="true">
                    <UiIcon name="arrowRight" size={16} />
                  </span>
                </Link>
              ))}
            </div>

            <div className="admin-dashboard-grid">
              <div className="c w admin-dashboard-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Latest enquiries</h3>
                    <p className="mu">Recent customer requests</p>
                  </div>
                  <Link className="admin-text-link" to="/admin/enquiries">
                    View all
                  </Link>
                </div>
                <EnquiriesTable
                  rows={enquiries.slice(0, 4)}
                  onOpen={handleOpenEnquiry}
                  onStatusChange={updateContactStatus}
                  onEnquiryStatusChange={updateEnquiryStatus}
                  onEdit={handleEditEnquiry}
                  onDelete={deleteEnquiry}
                  loading={enquiryLoading}
                  error={enquiryError}
                  onRetry={() => refreshEnquiries()}
                />
              </div>

              <div className="c w admin-dashboard-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Shipments in progress</h3>
                    <p className="mu">Current delivery status</p>
                  </div>
                  <Link className="admin-text-link" to="/admin/shipments">
                    Manage
                  </Link>
                </div>
                {Object.entries(shipments).length ? (
                  Object.entries(shipments).map(([tid, sh]) => {
                    const pct = Math.round((sh.st / 6) * 100);
                    return (
                      <div className="admin-shipment-row" key={tid}>
                        <div className="admin-shipment-info">
                          <b>{tid}</b>
                          <span>{sh.route}</span>
                        </div>
                        <div className="admin-shipment-progress">
                          <div className="pg">
                            <i style={{ width: `${pct}%` }} />
                          </div>
                          <small>
                            {SHIPMENT_STAGES[sh.st]} · {pct}%
                          </small>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="mu">No active shipments to show.</p>
                )}
              </div>

              <div className="c w admin-quick-actions">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Workspace</h3>
                    <p className="mu">Quick access to admin tools</p>
                  </div>
                </div>
                <div className="admin-quick-links">
                  {ADMIN_TABS.filter((tab) => !tab.end).map((tab) => (
                    <React.Fragment key={tab.path}>
                      <Link to={tab.path}>
                        <span aria-hidden="true">
                          <UiIcon name={tab.icon} size={17} />
                        </span>
                        <span>{tab.label}</span>
                        <span aria-hidden="true">
                          <UiIcon name="arrowRight" size={15} />
                        </span>
                      </Link>
                      {tab.path === "/admin/shipments" && (
                        <Link to="/admin/proforma-invoices">
                          <span aria-hidden="true">
                            <FileSpreadsheet size={17} />
                          </span>
                          <span>Proforma Invoices</span>
                          <span aria-hidden="true">
                            <UiIcon name="arrowRight" size={15} />
                          </span>
                        </Link>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div className="admin-note">
                Enquiries, bookings, and shipments are stored in the application
                database and refreshed automatically.
              </div>
            </div>

          </>
        );
      }
    }
  };

  return (
    <div className="admin-app">
      {mobileNavOpen && (
        <button
          type="button"
          className="admin-nav-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={`admin-sidebar${mobileNavOpen ? " is-open" : ""}`}>
        <Link
          className="admin-brand"
          to="/admin"
          onClick={() => setMobileNavOpen(false)}
        >
          <img
            className="admin-brand-mark"
            src="/naavika-movers-logo.jpeg"
            alt={`${brand} logo`}
          />
          <span>
            <strong>{brand}</strong>
            <small>ADMIN CONSOLE</small>
          </span>
        </Link>
        <div className="admin-nav-label">WORKSPACE</div>
        <nav
          className="admin-nav"
          id="admin-navigation"
          aria-label="Admin navigation"
        >
          {ADMIN_TABS.map((tab) => (
            <React.Fragment key={tab.path}>
              <NavLink
                to={tab.path}
                end={tab.end}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) => (isActive ? "active" : undefined)}
              >
                <span className="admin-nav-icon" aria-hidden="true">
                  <UiIcon name={tab.icon} size={18} />
                </span>
                <span>{tab.label}</span>
                {tab.path === "/admin/enquiries" && newEnquiryCount > 0 && (
                  <span className="admin-nav-count">{newEnquiryCount}</span>
                )}
              </NavLink>
              {tab.path === "/admin/shipments" && (
                <div className="admin-nav-group">
                  <button
                    type="button"
                    className={`admin-nav-group-toggle${
                      isProformaRoute ? " active" : ""
                    }`}
                    aria-expanded={proformaMenuOpen}
                    onClick={() => setProformaMenuOpen((open) => !open)}
                  >
                    <span className="admin-nav-icon" aria-hidden="true">
                      <FileSpreadsheet size={18} />
                    </span>
                    <span>Proforma Invoices</span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={`admin-nav-chevron${
                        proformaMenuOpen ? " is-open" : ""
                      }`}
                    />
                  </button>
                  {proformaMenuOpen && (
                    <div className="admin-nav-submenu">
                      <NavLink
                        to="/admin/proforma-invoices/new"
                        onClick={() => setMobileNavOpen(false)}
                        className={({ isActive }) =>
                          isActive ? "active" : undefined
                        }
                      >
                        <span>Create PI</span>
                      </NavLink>
                      <NavLink
                        to="/admin/proforma-invoices"
                        end
                        onClick={() => setMobileNavOpen(false)}
                        className={({ isActive }) =>
                          isActive ? "active" : undefined
                        }
                      >
                        <span>PI List</span>
                      </NavLink>
                    </div>
                  )}
                </div>
              )}
            </React.Fragment>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <span className="admin-avatar">A</span>
          <span className="admin-user-copy">
            <strong>{adminUser?.name || "Administrator"}</strong>
            <small>Administrator</small>
          </span>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-topbar-start">
            <button
              type="button"
              className="admin-menu-toggle"
              aria-label={
                mobileNavOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={mobileNavOpen}
              aria-controls="admin-navigation"
              onClick={() => setMobileNavOpen((open) => !open)}
            >
              <span className="admin-menu-icon" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </button>
            <div className="admin-breadcrumb">
              <span>Workspace</span>
              <span aria-hidden="true">/</span>
              <strong>{sectionTitle}</strong>
            </div>
          </div>
          <div className="admin-topbar-actions">
            <Link className="admin-site-link" to="/">
              View customer site
            </Link>
            <button
              type="button"
              className="admin-logout"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </div>
        </header>
        <section className="admin-content">{renderSection()}</section>
      </div>
    </div>
  );
};

export default Admn;
