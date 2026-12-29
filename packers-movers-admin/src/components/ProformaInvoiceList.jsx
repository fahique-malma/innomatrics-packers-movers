import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  convertAdminProformaToInvoice,
  deleteAdminProformaInvoice,
  getAdminProformaInvoices,
  updateAdminProformaInvoiceStatus,
} from "@shared/services/api";
import { formatINR } from "@shared/data/mockData";
import { useAdminApp } from "../context/useAdminApp";
import ProformaInvoicePreview from "./ProformaInvoicePreview";
import { downloadProformaInvoicePdf } from "../utils/proformaDocument";

const STATUS_OPTIONS = [
  "All",
  "Draft",
  "Sent",
  "Approved",
  "Converted",
  "Expired",
];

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

const ProformaInvoiceList = () => {
  const navigate = useNavigate();
  const {
    brand,
    phone,
    contactEmail,
    openConfirm,
    refreshEnquiries,
    showToast,
  } = useAdminApp();

  const company = useMemo(
    () => ({ brand, phone, contactEmail }),
    [brand, phone, contactEmail]
  );

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    pendingApprovalCount: 0,
    convertedCount: 0,
    totalValue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [previewPi, setPreviewPi] = useState(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await getAdminProformaInvoices({
        search,
        status: statusFilter,
        fromDate,
        toDate,
      });
      setItems(payload?.data?.items || []);
      setSummary(
        payload?.data?.summary || {
          totalCount: 0,
          pendingApprovalCount: 0,
          convertedCount: 0,
          totalValue: 0,
        }
      );
      setError("");
    } catch (err) {
      setError(err.message || "Could not load proforma invoices.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, fromDate, toDate]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchList();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [fetchList]);

  const handleMarkApproved = async (pi) => {
    try {
      await updateAdminProformaInvoiceStatus(pi._id, "Approved");
      showToast(`${pi.piNumber} marked as Approved.`);
      await fetchList();
    } catch (err) {
      showToast(err.message || "Could not update PI status.");
    }
  };

  const handleConvert = (pi) => {
    if (!pi.booking && !pi.enquiry) {
      showToast(
        "Link this PI to a Quotation or Booking (Edit PI) before converting it to a Tax Invoice."
      );
      return;
    }

    openConfirm({
      title: "Convert to final Tax Invoice?",
      body: `This will copy ${pi.piNumber} (${formatINR(
        pi.grandTotal
      )}) into the Invoices module${
        pi.bookingReference ? ` for booking ${pi.bookingReference}` : ""
      } and mark the PI as Converted.`,
      okLabel: "Convert to Tax Invoice",
      onConfirm: async () => {
        try {
          const payload = await convertAdminProformaToInvoice(pi._id);
          await Promise.all([
            fetchList(),
            refreshEnquiries({ background: true }),
          ]);
          showToast(
            `Converted to Tax Invoice ${payload?.data?.invoice?.invoiceId || ""}.`
          );
          navigate("/admin/invoices");
        } catch (err) {
          showToast(err.message || "Could not convert Proforma Invoice.");
        }
      },
    });
  };

  const handleDelete = (pi) => {
    openConfirm({
      title: "Delete Proforma Invoice?",
      body: `This permanently deletes ${pi.piNumber} for ${pi.customerName}. This cannot be undone.`,
      okLabel: "Delete PI",
      onConfirm: async () => {
        try {
          await deleteAdminProformaInvoice(pi._id);
          showToast(`${pi.piNumber} deleted.`);
          await fetchList();
        } catch (err) {
          showToast(err.message || "Could not delete Proforma Invoice.");
        }
      },
    });
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setFromDate("");
    setToDate("");
  };

  return (
    <div className="admin-pi-page">
      <div className="admin-management-heading">
        <div>
          <h2>Proforma Invoices (PI List)</h2>
          <p className="mu">
            Manage draft, sent, approved, expired, and converted proforma invoices before issuing final tax invoices.
          </p>
        </div>
        <Link className="admin-primary-action" to="/admin/proforma-invoices/new">
          <Plus size={16} /> Create PI
        </Link>
      </div>

      <div className="admin-stats admin-pi-stats">
        <div className="admin-stat-card">
          <div className="admin-stat-copy">
            <span>Total PIs</span>
            <strong>{summary.totalCount}</strong>
            <small>All proforma records</small>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-copy">
            <span>Pending Approval</span>
            <strong>{summary.pendingApprovalCount}</strong>
            <small>Draft & Sent</small>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-copy">
            <span>Converted to Final Invoice</span>
            <strong>{summary.convertedCount}</strong>
            <small>Moved to Invoices</small>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-copy">
            <span>Total PI Value</span>
            <strong>{formatINR(summary.totalValue)}</strong>
            <small>Combined grand total</small>
          </div>
        </div>
      </div>

      <div className="c w admin-management-panel">
        <div className="admin-management-filters">
          <label className="admin-management-search">
            <span>Search PI / Customer / Ref</span>
            <input
              type="search"
              placeholder="Search PI-2026-001, customer name, booking or quote ID..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>From Date</span>
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
            />
          </label>
          <label>
            <span>To Date</span>
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
            />
          </label>
          {(search || statusFilter !== "All" || fromDate || toDate) && (
            <button type="button" className="b s" onClick={resetFilters}>
              Reset
            </button>
          )}
        </div>

        {loading ? (
          <p className="mu">Loading proforma invoices...</p>
        ) : error ? (
          <div>
            <p className="er">{error}</p>
            <button type="button" className="b s" onClick={() => void fetchList()}>
              Retry
            </button>
          </div>
        ) : !items.length ? (
          <p className="mu">
            No proforma invoices found. Click <b>Create PI</b> to create your first one.
          </p>
        ) : (
          <div className="tw admin-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>PI Number</th>
                  <th>Customer & Linked ID</th>
                  <th>Issue / Valid Until</th>
                  <th>Total Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((pi) => {
                  const status = pi.effectiveStatus || pi.status;
                  const linkedId =
                    pi.bookingReference ||
                    pi.quotationId ||
                    pi.enquiryReference ||
                    "Manual";
                  const isConverted = status === "Converted";
                  return (
                    <tr key={pi._id}>
                      <td data-label="PI Number">
                        <b>{pi.piNumber}</b>
                      </td>
                      <td data-label="Customer & Linked ID">
                        <div>{pi.customerName}</div>
                        <small className="mu">{linkedId}</small>
                      </td>
                      <td data-label="Issue / Valid Until">
                        <div>{formatDate(pi.issueDate)}</div>
                        <small className="mu">
                          Valid: {formatDate(pi.validUntilDate)}
                        </small>
                      </td>
                      <td data-label="Total Amount">
                        <b>{formatINR(pi.payableAmount ?? pi.grandTotal)}</b>
                      </td>
                      <td data-label="Status">
                        <span className={`tag pi-status-${status.toLowerCase()}`}>
                          {status}
                        </span>
                      </td>
                      <td data-label="Actions">
                        <div className="admin-pi-row-actions">
                          <button
                            type="button"
                            className="b l s"
                            title="View / Preview"
                            onClick={() => setPreviewPi(pi)}
                          >
                            <Eye size={13} /> View
                          </button>
                          <button
                            type="button"
                            className="b s"
                            title="Download PDF"
                            onClick={() => {
                              void downloadProformaInvoicePdf(pi, company).catch(
                                (err) =>
                                  showToast(err.message || "PDF download failed.")
                              );
                            }}
                          >
                            <Download size={13} /> PDF
                          </button>
                          {!isConverted && (
                            <>
                              <button
                                type="button"
                                className="b s"
                                title="Edit PI"
                                onClick={() =>
                                  navigate(
                                    `/admin/proforma-invoices/${pi._id}/edit`
                                  )
                                }
                              >
                                <Pencil size={13} /> Edit
                              </button>
                              {(status === "Draft" || status === "Sent") && (
                                <button
                                  type="button"
                                  className="b s"
                                  title="Mark Approved"
                                  onClick={() => void handleMarkApproved(pi)}
                                >
                                  <CheckCircle2 size={13} /> Approve
                                </button>
                              )}
                              <button
                                type="button"
                                className="b o s"
                                title="Convert to Tax Invoice"
                                onClick={() => handleConvert(pi)}
                              >
                                <FileCheck2 size={13} /> Convert to Tax Invoice
                              </button>
                              <button
                                type="button"
                                className="b s"
                                title="Delete PI"
                                onClick={() => handleDelete(pi)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previewPi && (
        <ProformaInvoicePreview
          pi={previewPi}
          company={company}
          showToast={showToast}
          onClose={() => setPreviewPi(null)}
        />
      )}
    </div>
  );
};

export default ProformaInvoiceList;
