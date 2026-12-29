import { jsPDF } from "jspdf";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function pdfCurrency(value) {
  return `INR ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)}`;
}

function pdfText(value) {
  return String(value ?? "—")
    .replace(/₹/g, "INR ")
    .replace(/[–—]/g, "-")
    .replace(/→/g, " to ")
    .replace(/×/g, " x ");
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

function computePiAmounts(pi) {
  const subtotal = Number(pi.subtotal) || 0;
  const discount = Number(pi.discount) || 0;
  const totalAmount =
    pi.grandTotal !== undefined
      ? Number(pi.grandTotal) || 0
      : Math.max(0, subtotal - discount);
  const advanceAmount = Number(pi.advanceRequested) || 0;
  const payableAmount =
    pi.payableAmount !== undefined
      ? Number(pi.payableAmount) || 0
      : Math.max(0, totalAmount - advanceAmount);
  const inventoryTotal =
    pi.inventoryTotal !== undefined && pi.inventoryTotal !== null
      ? Number(pi.inventoryTotal) || 0
      : (pi.movingItems || []).reduce(
          (sum, item) => sum + (Number(item.totalPrice) || 0),
          0
        );
  return { totalAmount, advanceAmount, discount, payableAmount, inventoryTotal };
}

function loadLogoData(urlValue) {
  if (!urlValue) return Promise.resolve(null);
  return fetch(urlValue)
    .then((response) => (response.ok ? response.blob() : null))
    .then((blob) => {
      if (!blob) return null;
      return new Promise((resolve) => {
        const objectUrl = URL.createObjectURL(blob);
        const image = new Image();
        image.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            const context = canvas.getContext("2d");
            if (!context) {
              resolve(null);
              return;
            }
            context.drawImage(image, 0, 0);
            resolve(canvas.toDataURL("image/png"));
          } catch {
            resolve(null);
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        };
        image.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        };
        image.src = objectUrl;
      });
    })
    .catch(() => null);
}

function pdfFilename(value) {
  const safeName = Array.from(String(value || "proforma-invoice"))
    .map((char) => {
      const code = char.charCodeAt(0);
      if (code < 32 || '<>:"/\\|?*'.includes(char)) return "-";
      return char;
    })
    .join("")
    .trim();
  return `${safeName || "proforma-invoice"}.pdf`;
}

export function buildProformaShareText(pi, company = {}) {
  const brand = company.brand || pi.company?.brand || "Naavika movers";
  const { totalAmount, advanceAmount, discount, payableAmount } =
    computePiAmounts(pi);
  const linkedRef = [
    pi.bookingReference ? `Booking: ${pi.bookingReference}` : "",
    pi.quotationId ? `Quote: ${pi.quotationId}` : "",
    !pi.bookingReference && !pi.quotationId && pi.enquiryReference
      ? `Enquiry: ${pi.enquiryReference}`
      : "",
  ]
    .filter(Boolean)
    .join(" | ");

  return [
    `Proforma Invoice: ${pi.piNumber}`,
    `From: ${brand}`,
    `Customer: ${pi.customerName}`,
    linkedRef ? `Ref: ${linkedRef}` : "",
    `Issue Date: ${formatDate(pi.issueDate)} | Valid Until: ${formatDate(pi.validUntilDate)}`,
    pi.route ? `Route: ${pi.route}` : "",
    discount > 0 ? `Discount: - ${formatINR(discount)}` : "",
    `Total Amount: ${formatINR(totalAmount)}`,
    `Advance Paid: - ${formatINR(advanceAmount)}`,
    `Payable: ${formatINR(payableAmount)}`,
    "",
    "Note: This is a Proforma Invoice, not a final tax invoice.",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function downloadProformaInvoicePdf(pi, company = {}) {
  const brand = company.brand || pi.company?.brand || "Naavika movers";
  const phone = company.phone || pi.company?.phone || "";
  const contactEmail = company.contactEmail || pi.company?.contactEmail || "";
  const { totalAmount, advanceAmount, discount, payableAmount, inventoryTotal } =
    computePiAmounts(pi);
  const logoUrl = `${window.location.origin}/naavika-movers-logo.jpeg`;
  const logo = await loadLogoData(logoUrl);

  const doc = new jsPDF({ format: "a4", unit: "mm" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (height) => {
    if (y + height > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const addHeading = (label) => {
    ensureSpace(12);
    doc.setFillColor(245, 247, 251);
    doc.rect(margin, y - 4.5, contentWidth, 8, "F");
    doc.setTextColor(20, 40, 75);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text(pdfText(label), margin + 2, y + 1);
    y += 7;
  };

  const addTable = (headers, rows, widths, { keepLastRows = 0 } = {}) => {
    const drawHeader = () => {
      doc.setFillColor(20, 40, 75);
      doc.rect(margin, y, contentWidth, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      let x = margin;
      headers.forEach((header, idx) => {
        const align = header.align || "left";
        const tx = align === "right" ? x + widths[idx] - 2 : x + 2;
        doc.text(pdfText(header.label), tx, y + 5.5, { align });
        x += widths[idx];
      });
      y += 8;
      doc.setTextColor(23, 35, 60);
    };
    const rowHeight = (row) => {
      doc.setFont("helvetica", row.bold ? "bold" : "normal");
      doc.setFontSize(9);
      const wrapped = row.cells.map((cell, idx) =>
        doc.splitTextToSize(pdfText(cell), widths[idx] - 4)
      );
      return Math.max(...wrapped.map((lines) => lines.length), 1) * 4.5 + 4;
    };
    const drawRow = (row) => {
      doc.setFont("helvetica", row.bold ? "bold" : "normal");
      doc.setFontSize(9);
      const wrapped = row.cells.map((cell, idx) =>
        doc.splitTextToSize(pdfText(cell), widths[idx] - 4)
      );
      const height = rowHeight(row);
      if (y + height > pageHeight - margin) {
        doc.addPage();
        y = margin;
        drawHeader();
      }
      if (row.highlight) {
        doc.setFillColor(245, 247, 251);
        doc.rect(margin, y, contentWidth, height, "F");
      }
      let x = margin;
      wrapped.forEach((cellLines, idx) => {
        doc.setDrawColor(217, 222, 234);
        doc.rect(x, y, widths[idx], height);
        const align = headers[idx].align || "left";
        const tx = align === "right" ? x + widths[idx] - 2 : x + 2;
        doc.text(cellLines, tx, y + 5, { align });
        x += widths[idx];
      });
      y += height;
    };

    ensureSpace(14);
    drawHeader();
    const finalCount = Math.min(keepLastRows, rows.length);
    const mainRows = rows.slice(0, rows.length - finalCount);
    const finalRows = rows.slice(rows.length - finalCount);
    mainRows.forEach(drawRow);
    const finalHeight = finalRows.reduce((sum, row) => sum + rowHeight(row), 0);
    if (finalRows.length && y + finalHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
      drawHeader();
    }
    finalRows.forEach(drawRow);
    y += 5;
  };

  if (logo) {
    doc.addImage(logo, "PNG", margin, y, 24, 18);
  }
  const textX = margin + (logo ? 29 : 0);
  doc.setTextColor(20, 40, 75);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(pdfText(brand), textX, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(82, 97, 121);
  doc.text(
    pdfText([phone, contactEmail].filter(Boolean).join(" · ")),
    textX,
    y + 12
  );

  doc.setTextColor(20, 40, 75);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("PROFORMA INVOICE", pageWidth - margin, y + 6, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(82, 97, 121);
  doc.text(pdfText(pi.piNumber || "DRAFT"), pageWidth - margin, y + 11.5, {
    align: "right",
  });
  doc.text(
    pdfText(`Issue: ${formatDate(pi.issueDate)} | Valid: ${formatDate(pi.validUntilDate)}`),
    pageWidth - margin,
    y + 16.5,
    { align: "right" }
  );

  y += 23;
  doc.setDrawColor(240, 124, 26);
  doc.setLineWidth(0.9);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(240, 124, 26);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, contentWidth, 8, "FD");
  doc.setTextColor(154, 52, 18);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    "This is a Proforma Invoice, not a final tax invoice.",
    margin + 3,
    y + 5.2
  );
  y += 13;

  addHeading("Customer and move details");
  const half = contentWidth / 2 - 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(23, 35, 60);
  const leftLines = [
    `Customer: ${pi.customerName || "—"}`,
    pi.customerPhone ? `Phone: ${pi.customerPhone}` : "",
    pi.customerEmail ? `Email: ${pi.customerEmail}` : "",
    pi.enquiryReference ? `Enquiry ID: ${pi.enquiryReference}` : "",
    pi.quotationId ? `Quotation ID: ${pi.quotationId}` : "",
    pi.bookingReference ? `Booking ID: ${pi.bookingReference}` : "",
  ].filter(Boolean);
  const rightLines = [
    `Pickup: ${pi.pickupAddress || pi.route || "—"}`,
    `Destination: ${pi.dropAddress || "—"}`,
    `Moving date: ${formatDate(pi.movingDate)}`,
    pi.houseType ? `House type: ${pi.houseType}` : "",
    pi.packing ? `Packing: ${pi.packing}` : "",
    `Status: ${pi.effectiveStatus || pi.status || "Draft"}`,
  ].filter(Boolean);

  const leftWrapped = leftLines.flatMap((line) =>
    doc.splitTextToSize(pdfText(line), half)
  );
  const rightWrapped = rightLines.flatMap((line) =>
    doc.splitTextToSize(pdfText(line), half)
  );
  doc.text(leftWrapped, margin, y);
  doc.text(rightWrapped, margin + half + 8, y);
  y += Math.max(leftWrapped.length, rightWrapped.length) * 4.5 + 6;

  // Inventory table matching Quotation
  if (pi.movingItems?.length) {
    addHeading("Inventory");
    addTable(
      [
        { label: "Item", align: "left" },
        { label: "Quantity", align: "left" },
        { label: "Price per item", align: "right" },
        { label: "Total", align: "right" },
      ],
      [
        ...pi.movingItems.map((item) => ({
          cells: [
            item.name,
            String(item.quantity),
            item.unitPrice == null ? "—" : pdfCurrency(item.unitPrice),
            item.totalPrice == null ? "—" : pdfCurrency(item.totalPrice),
          ],
        })),
        {
          cells: ["Inventory subtotal", "", "", pdfCurrency(inventoryTotal)],
          bold: true,
          highlight: true,
        },
      ],
      [
        contentWidth * 0.4,
        contentWidth * 0.14,
        contentWidth * 0.23,
        contentWidth * 0.23,
      ],
      { keepLastRows: 1 }
    );
  }

  // Pricing breakdown matching Quotation (no CGST/SGST)
  addHeading("Pricing breakdown");
  const pricingRows = [
    ...(pi.items || []).map((item) => ({
      cells: [
        item.description,
        String(item.quantity ?? 1),
        pdfCurrency(item.rate),
        pdfCurrency(item.amount),
      ],
    })),
    ...(discount > 0
      ? [{ cells: ["Discount", "", "", `- ${pdfCurrency(discount)}`] }]
      : []),
    {
      cells: ["Total amount", "", "", pdfCurrency(totalAmount)],
    },
    {
      cells: ["Advance paid", "", "", `- ${pdfCurrency(advanceAmount)}`],
    },
    {
      cells: ["Payable", "", "", pdfCurrency(payableAmount)],
      bold: true,
      highlight: true,
    },
  ];
  const keepCount = 3 + (discount > 0 ? 1 : 0);
  addTable(
    [
      { label: "Description", align: "left" },
      { label: "Qty", align: "left" },
      { label: "Rate", align: "right" },
      { label: "Amount", align: "right" },
    ],
    pricingRows,
    [
      contentWidth * 0.48,
      contentWidth * 0.1,
      contentWidth * 0.21,
      contentWidth * 0.21,
    ],
    { keepLastRows: keepCount }
  );

  if (pi.notes) {
    addHeading("Terms and conditions");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(23, 35, 60);
    const lines = doc.splitTextToSize(pdfText(pi.notes), contentWidth);
    ensureSpace(lines.length * 4.5 + 4);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 5;
  }

  if (pi.bankDetails) {
    addHeading("Payment information");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(23, 35, 60);
    const lines = doc.splitTextToSize(pdfText(pi.bankDetails), contentWidth);
    ensureSpace(lines.length * 4.5 + 4);
    doc.text(lines, margin, y);
  }

  doc.save(pdfFilename(pi.piNumber || "proforma-invoice"));
  return true;
}

export function printProformaInvoice(pi, company = {}) {
  const popup = window.open("", "_blank");
  if (!popup) return false;

  const brand = company.brand || pi.company?.brand || "Naavika movers";
  const phone = company.phone || pi.company?.phone || "";
  const contactEmail = company.contactEmail || pi.company?.contactEmail || "";
  const { totalAmount, advanceAmount, discount, payableAmount, inventoryTotal } =
    computePiAmounts(pi);
  const logoUrl = `${window.location.origin}/naavika-movers-logo.jpeg`;

  const inventoryHtml = pi.movingItems?.length
    ? `
      <h2>Inventory</h2>
      <table>
        <thead><tr><th>Item</th><th>Quantity</th><th class="num">Price per item</th><th class="num">Total</th></tr></thead>
        <tbody>
          ${pi.movingItems
            .map(
              (item) => `
              <tr>
                <td>${escapeHtml(item.name)}</td>
                <td>${escapeHtml(item.quantity)}</td>
                <td class="num">${item.unitPrice == null ? "—" : escapeHtml(formatINR(item.unitPrice))}</td>
                <td class="num">${item.totalPrice == null ? "—" : escapeHtml(formatINR(item.totalPrice))}</td>
              </tr>`
            )
            .join("")}
          <tr class="highlight">
            <td colspan="3"><b>Inventory subtotal</b></td>
            <td class="num"><b>${escapeHtml(formatINR(inventoryTotal))}</b></td>
          </tr>
        </tbody>
      </table>`
    : "";

  const rowsHtml = (pi.items || [])
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.description)}</td>
          <td>${escapeHtml(item.quantity)}</td>
          <td class="num">${escapeHtml(formatINR(item.rate))}</td>
          <td class="num">${escapeHtml(formatINR(item.amount))}</td>
        </tr>`
    )
    .join("");

  popup.document.open();
  popup.document.write(`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Proforma Invoice · ${escapeHtml(pi.piNumber || "DRAFT")}</title>
        <style>
          body{font:14px Arial,sans-serif;color:#17233c;margin:36px auto;max-width:900px;padding:0 24px}
          header{display:flex;justify-content:space-between;gap:24px;border-bottom:3px solid #f07c1a;padding-bottom:16px}
          h1{font-size:22px;margin:0 0 6px}h2{font-size:16px;margin:20px 0 8px}.muted{color:#667085;font-size:13px}.meta{text-align:right}
          .banner{background:#fff7ed;border:1px solid #f07c1a;color:#9a3412;padding:9px 12px;border-radius:6px;margin:16px 0;font-weight:bold;font-size:13px}
          .details{display:grid;grid-template-columns:1fr 1fr;gap:12px 28px;margin:18px 0;font-size:13px;line-height:1.55}
          table{width:100%;border-collapse:collapse;margin:10px 0 18px}
          th,td{border:1px solid #d9deea;padding:9px;text-align:left}
          th{background:#14284b;color:#fff}
          .num{text-align:right;white-space:nowrap}
          .highlight td{background:#f5f7fb;border-top:2px solid #14284b}
          .box{margin-top:16px;padding:12px;background:#f5f7fb;border-radius:6px;white-space:pre-wrap;font-size:13px;line-height:1.5}
          .actions{margin-top:24px}.actions button{padding:9px 16px;cursor:pointer}
          @media print{.actions{display:none}body{margin:0;padding:12px}}
        </style>
      </head>
      <body>
        <header>
          <div>
            <img src="${escapeHtml(logoUrl)}" alt="" style="max-height:54px;margin-bottom:6px" />
            <h1>${escapeHtml(brand)}</h1>
            <div class="muted">${escapeHtml([phone, contactEmail].filter(Boolean).join(" · "))}</div>
          </div>
          <div class="meta">
            <h1>PROFORMA INVOICE</h1>
            <div><b>${escapeHtml(pi.piNumber || "DRAFT")}</b></div>
            <div class="muted">Issue: ${escapeHtml(formatDate(pi.issueDate))} · Valid until: ${escapeHtml(formatDate(pi.validUntilDate))}</div>
          </div>
        </header>
        <div class="banner">This is a Proforma Invoice, not a final tax invoice.</div>
        <section class="details">
          <div>
            <b>Customer</b><br />
            ${escapeHtml(pi.customerName || "—")}<br />
            ${pi.customerPhone ? `${escapeHtml(pi.customerPhone)}<br />` : ""}
            ${pi.customerEmail ? `${escapeHtml(pi.customerEmail)}<br />` : ""}
            ${pi.enquiryReference ? `Enquiry: ${escapeHtml(pi.enquiryReference)}<br />` : ""}
            ${pi.quotationId ? `Quotation: ${escapeHtml(pi.quotationId)}<br />` : ""}
            ${pi.bookingReference ? `Booking: ${escapeHtml(pi.bookingReference)}` : ""}
          </div>
          <div>
            <b>Move details</b><br />
            Pickup: ${escapeHtml(pi.pickupAddress || pi.route || "—")}<br />
            Destination: ${escapeHtml(pi.dropAddress || "—")}<br />
            Moving date: ${escapeHtml(formatDate(pi.movingDate))}<br />
            ${pi.houseType || pi.packing ? `${escapeHtml([pi.houseType, pi.packing].filter(Boolean).join(" · "))}<br />` : ""}
            Status: ${escapeHtml(pi.effectiveStatus || pi.status || "Draft")}
          </div>
        </section>
        ${inventoryHtml}
        <h2>Pricing breakdown</h2>
        <table>
          <thead><tr><th>Description</th><th>Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead>
          <tbody>
            ${rowsHtml}
            ${discount > 0 ? `<tr><td colspan="3">Discount</td><td class="num">&minus; ${escapeHtml(formatINR(discount))}</td></tr>` : ""}
            <tr><td colspan="3">Total amount</td><td class="num">${escapeHtml(formatINR(totalAmount))}</td></tr>
            <tr><td colspan="3">Advance paid</td><td class="num">&minus; ${escapeHtml(formatINR(advanceAmount))}</td></tr>
            <tr class="highlight"><td colspan="3"><b>Payable</b></td><td class="num"><b>${escapeHtml(formatINR(payableAmount))}</b></td></tr>
          </tbody>
        </table>
        ${pi.notes ? `<div class="box"><b>Terms and conditions</b><br />${escapeHtml(pi.notes)}</div>` : ""}
        ${pi.bankDetails ? `<div class="box"><b>Payment information</b><br />${escapeHtml(pi.bankDetails)}</div>` : ""}
        <div class="actions"><button type="button" onclick="window.print()">Print</button></div>
        <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250));</script>
      </body>
    </html>`);
  popup.document.close();
  return true;
}
