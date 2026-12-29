import React from "react";
import { Download, Printer, X } from "lucide-react";
import {
  downloadProformaInvoicePdf,
  printProformaInvoice,
} from "../utils/proformaDocument";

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

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

const ProformaInvoicePreview = ({ pi, company, onClose, showToast }) => {
  if (!pi) return null;

  const brand = company?.brand || pi.company?.brand || "Naavika movers";
  const phone = company?.phone || pi.company?.phone || "";
  const contactEmail = company?.contactEmail || pi.company?.contactEmail || "";
  const status = pi.effectiveStatus || pi.status || "Draft";
  const subtotal = Number(pi.subtotal) || 0;
  const discount = Number(pi.discount) || 0;
  const totalAmount =
    pi.grandTotal !== undefined
      ? Number(pi.grandTotal) || 0
      : Math.max(0, subtotal - discount);
  const advancePaid = Number(pi.advanceRequested) || 0;
  const payableAmount =
    pi.payableAmount !== undefined
      ? Number(pi.payableAmount) || 0
      : Math.max(0, totalAmount - advancePaid);
  const inventoryTotal =
    pi.inventoryTotal !== undefined && pi.inventoryTotal !== null
      ? Number(pi.inventoryTotal) || 0
      : (pi.movingItems || []).reduce(
          (sum, item) => sum + (Number(item.totalPrice) || 0),
          0
        );

  return (
    <div
      className="admin-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Proforma Invoice preview for ${pi.piNumber || "Draft"}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="admin-detail-dialog admin-pi-preview-dialog">
        <header>
          <div>
            <h2>Proforma Invoice · {pi.piNumber || "DRAFT"}</h2>
          </div>
          <button
            type="button"
            className="b s"
            onClick={onClose}
            aria-label="Close preview"
          >
            <X size={16} /> Close
          </button>
        </header>
        <div className="admin-detail-dialog-content">
          <div className="admin-document-preview">
            <div className="admin-document-header">
              <div>
                <img
                  className="admin-document-logo"
                  src="/naavika-movers-logo.jpeg"
                  alt={`${brand} logo`}
                />
                <h2>{brand}</h2>
                <p>
                  {[phone, contactEmail].filter(Boolean).join(" · ") || "—"}
                </p>
              </div>
              <div>
                <h2>Proforma Invoice</h2>
                <b>{pi.piNumber || "DRAFT"}</b>
                <p>
                  Issue: {formatDate(pi.issueDate)} · Valid until:{" "}
                  {formatDate(pi.validUntilDate)}
                </p>
                <p>
                  <span className={`tag pi-status-${status.toLowerCase()}`}>
                    {status}
                  </span>
                </p>
              </div>
            </div>

            <div className="admin-pi-banner">
              This is a Proforma Invoice, not a final tax invoice.
            </div>

            <div className="admin-document-details">
              <div>
                <b>Customer</b>
                <p>{pi.customerName || "—"}</p>
                <p>{pi.customerPhone || "—"}</p>
                <p>{pi.customerEmail || "—"}</p>
              </div>
              <div>
                <b>Move details</b>
                <p>Pickup: {pi.pickupAddress || pi.route || "—"}</p>
                <p>Destination: {pi.dropAddress || "—"}</p>
                <p>Moving date: {formatDate(pi.movingDate)}</p>
                {(pi.houseType || pi.packing) && (
                  <p>
                    {[pi.houseType, pi.packing].filter(Boolean).join(" · ")}
                  </p>
                )}
                {pi.enquiryReference && <p>Enquiry: {pi.enquiryReference}</p>}
                {pi.quotationId && <p>Quotation: {pi.quotationId}</p>}
                {pi.bookingReference && <p>Booking: {pi.bookingReference}</p>}
                {pi.convertedInvoiceId && (
                  <p>
                    Final Invoice: <b>{pi.convertedInvoiceId}</b>
                  </p>
                )}
              </div>
            </div>

            {pi.movingItems?.length > 0 && (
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
                      {pi.movingItems.map((item, idx) => (
                        <tr key={`${item.name}-${idx}`}>
                          <td>{item.name}</td>
                          <td>{item.quantity}</td>
                          <td>
                            {item.unitPrice === null ||
                            item.unitPrice === undefined
                              ? "—"
                              : formatMoney(item.unitPrice)}
                          </td>
                          <td>
                            {item.totalPrice === null ||
                            item.totalPrice === undefined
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
              </>
            )}

            <h3>Pricing breakdown</h3>
            <div className="tw admin-table-wrap">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Qty</th>
                    <th>Rate</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(pi.items || []).map((item, idx) => (
                    <tr key={`${item.description}-${idx}`}>
                      <td>{item.description}</td>
                      <td>{item.quantity}</td>
                      <td>{formatMoney(item.rate)}</td>
                      <td>{formatMoney(item.amount)}</td>
                    </tr>
                  ))}
                  {discount > 0 && (
                    <tr>
                      <td colSpan="3">Discount</td>
                      <td>− {formatMoney(discount)}</td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan="3">Total amount</td>
                    <td>{formatMoney(totalAmount)}</td>
                  </tr>
                  <tr>
                    <td colSpan="3">Advance paid</td>
                    <td>− {formatMoney(advancePaid)}</td>
                  </tr>
                  <tr>
                    <td colSpan="3">
                      <b>Payable</b>
                    </td>
                    <td>
                      <b>{formatMoney(payableAmount)}</b>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {pi.notes && (
              <div className="admin-pi-preview-box">
                <b>Terms and conditions</b>
                <p className="admin-document-terms">{pi.notes}</p>
              </div>
            )}

            {pi.bankDetails && (
              <div className="admin-pi-preview-box">
                <b>Payment information</b>
                <p className="admin-document-terms">{pi.bankDetails}</p>
              </div>
            )}

            <div className="admin-document-actions admin-pi-actions-bar">
              <button
                type="button"
                className="b l s"
                onClick={() => {
                  const opened = printProformaInvoice(pi, company);
                  if (!opened) {
                    showToast?.("Allow pop-ups to print this Proforma Invoice.");
                  }
                }}
              >
                <Printer size={15} /> Print
              </button>
              <button
                type="button"
                className="b o s"
                onClick={() => {
                  void downloadProformaInvoicePdf(pi, company).catch((err) => {
                    showToast?.(err.message || "Could not generate PDF.");
                  });
                }}
              >
                <Download size={15} /> Download PDF
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProformaInvoicePreview;
