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

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function safeImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}

function getTotals({
  inventory = [],
  inventoryTotal,
  housingAmount = 0,
  lines = [],
  transportationTotal,
  additionalTotal,
  subtotal,
}) {
  const lineTotal = lines.reduce(
    (sum, line) => sum + (Number(line.amount) || 0),
    0
  );
  const transport = lines
    .filter((line) => /transport/i.test(line.description || ""))
    .reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
  const inventoryAmount =
    inventoryTotal ??
    inventory.reduce((sum, item) => sum + (Number(item.totalPrice) || 0), 0);
  const result = {
    inventory: Number(inventoryAmount) || 0,
    housing: Number(housingAmount) || 0,
    transportation:
      transportationTotal === undefined
        ? transport
        : Number(transportationTotal) || 0,
    additional:
      additionalTotal === undefined
        ? lineTotal - transport
        : Number(additionalTotal) || 0,
  };
  result.subtotal =
    subtotal === undefined
      ? result.inventory +
        result.housing +
        result.transportation +
        result.additional
      : Number(subtotal) || 0;
  return result;
}

function renderRows(rows = []) {
  if (!rows.length) {
    return '<tr><td colspan="2" class="muted">No additional charges</td></tr>';
  }
  return rows
    .map((row) => {
      const rowClass = row.grandTotal ? ' class="grand-total-row"' : "";
      return `
        <tr${rowClass}>
          <td>${escapeHtml(row.description)}</td>
          <td class="amount">${escapeHtml(formatCurrency(row.amount))}</td>
        </tr>`;
    })
    .join("");
}

function getPricingRows({
  lines,
  totals,
  housingDescription,
  breakdownTotal,
  discount,
  showDiscount,
  advanceAmount = 0,
  total,
  grandTotalLabel = "Grand total",
}) {
  return [
    {
      description: "Transportation charges",
      amount: totals.transportation,
    },
    ...lines,
    {
      description: housingDescription || "Housing charge",
      amount: totals.housing,
    },
    {
      description: "Inventory subtotal",
      amount: totals.inventory,
    },
    {
      description: "Total amount",
      amount: breakdownTotal ?? totals.subtotal,
    },
    ...(Number(advanceAmount) > 0
      ? [{ description: "Advance amount", amount: advanceAmount }]
      : []),
    ...(showDiscount ? [{ description: "Discount", amount: discount }] : []),
    {
      description: grandTotalLabel,
      amount: total,
      grandTotal: true,
    },
  ];
}

function pdfText(value) {
  return String(value ?? "—")
    .replace(/₹/g, "INR ")
    .replace(/[–—]/g, "-")
    .replace(/→/g, " to ")
    .replace(/×/g, " x ");
}

function pdfCurrency(value) {
  return `INR ${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)}`;
}

function loadLogoData(urlValue) {
  const url = safeImageUrl(urlValue);
  if (!url) {
    return Promise.reject(
      new Error("The company logo must use a valid HTTP or HTTPS URL.")
    );
  }
  return fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error("The company logo could not be downloaded.");
      }
      return response.blob();
    })
    .then(
      (blob) =>
        new Promise((resolve, reject) => {
          const objectUrl = URL.createObjectURL(blob);
          const image = new Image();
          image.onload = () => {
            try {
              const canvas = document.createElement("canvas");
              canvas.width = image.naturalWidth;
              canvas.height = image.naturalHeight;
              const context = canvas.getContext("2d");
              if (!context) {
                throw new Error("The company logo could not be prepared.");
              }
              context.drawImage(image, 0, 0);
              resolve(canvas.toDataURL("image/png"));
            } catch (error) {
              reject(error);
            } finally {
              URL.revokeObjectURL(objectUrl);
            }
          };
          image.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("The company logo is not a supported image."));
          };
          image.src = objectUrl;
        })
    );
}

function pdfFilename(value) {
  const safeName = String(value || "quotation")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .trim();
  return `${safeName || "quotation"}.pdf`;
}

export async function downloadBusinessDocument(options) {
  const {
    title,
    brand,
    phone,
    contactEmail,
    logoUrl,
    documentId,
    enquiryId,
    date,
    customerName,
    customerEmail,
    customerPhone,
    pickup,
    destination,
    route,
    movingDate,
    houseType,
    packing,
    bookingReference,
    inventory = [],
    lines = [],
    total,
    totalLabel = "Grand total",
    breakdownTotal,
    discount = 0,
    showDiscount = false,
    advanceAmount = 0,
    housingDescription,
    terms,
    paymentInformation,
    customerSummaryOnly = false,
  } = options;
  const totals = getTotals(options);
  const logo = logoUrl ? await loadLogoData(logoUrl) : null;
  const document = new jsPDF({ format: "a4", unit: "mm" });
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (height) => {
    if (y + height > pageHeight - margin) {
      document.addPage();
      y = margin;
    }
  };
  const addText = (value, { size = 10, bold = false, indent = 0 } = {}) => {
    document.setFont("helvetica", bold ? "bold" : "normal");
    document.setFontSize(size);
    const linesToDraw = document.splitTextToSize(
      pdfText(value),
      contentWidth - indent
    );
    const lineHeight = size * 0.45;
    const height = Math.max(lineHeight, linesToDraw.length * lineHeight);
    ensureSpace(height + 2);
    document.text(linesToDraw, margin + indent, y);
    y += height + 2;
  };
  const addHeading = (value) => {
    ensureSpace(10);
    document.setFillColor(245, 247, 251);
    document.rect(margin, y - 5, contentWidth, 9, "F");
    addText(value, { size: 12, bold: true, indent: 2 });
  };
  const addTable = (headers, rows, widths, { keepLastRows = 0 } = {}) => {
    const drawHeader = () => {
      document.setFillColor(20, 40, 75);
      document.rect(margin, y, contentWidth, 8, "F");
      document.setTextColor(255, 255, 255);
      document.setFont("helvetica", "bold");
      document.setFontSize(9);
      let x = margin;
      headers.forEach((header, index) => {
        document.text(pdfText(header), x + 2, y + 5.5);
        x += widths[index];
      });
      y += 8;
      document.setTextColor(23, 35, 60);
    };
    const rowCells = (row) =>
      Array.isArray(row)
        ? row
        : row.cells || [row.description, pdfCurrency(row.amount)];
    const rowHeight = (row) => {
      const cells = rowCells(row);
      document.setFont("helvetica", !Array.isArray(row) && row.bold ? "bold" : "normal");
      document.setFontSize(9);
      const wrapped = cells.map((cell, index) =>
        document.splitTextToSize(pdfText(cell), widths[index] - 4)
      );
      return Math.max(...wrapped.map((cellLines) => cellLines.length), 1) * 4.5 + 4;
    };
    const drawRow = (row) => {
      const cells = rowCells(row);
      document.setFont("helvetica", !Array.isArray(row) && row.bold ? "bold" : "normal");
      document.setFontSize(9);
      const wrapped = cells.map((cell, index) =>
        document.splitTextToSize(pdfText(cell), widths[index] - 4)
      );
      const height = rowHeight(row);
      if (y + height > pageHeight - margin) {
        document.addPage();
        y = margin;
        drawHeader();
      }
      let x = margin;
      wrapped.forEach((cellLines, index) => {
        document.setDrawColor(217, 222, 234);
        document.rect(x, y, widths[index], height);
        document.text(cellLines, x + 2, y + 5);
        x += widths[index];
      });
      y += height;
    };
    ensureSpace(10);
    drawHeader();
    const safeRows = rows.length ? rows : [["No additional charges", ""]];
    const finalRowCount = Math.min(keepLastRows, safeRows.length);
    const mainRows = safeRows.slice(0, safeRows.length - finalRowCount);
    const finalRows = safeRows.slice(safeRows.length - finalRowCount);
    mainRows.forEach(drawRow);
    const finalRowsHeight = finalRows.reduce((sum, row) => sum + rowHeight(row), 0);
    if (finalRows.length && y + finalRowsHeight > pageHeight - margin) {
      document.addPage();
      y = margin;
      drawHeader();
    }
    finalRows.forEach(drawRow);
    y += 4;
  };

  if (logo) {
    document.addImage(logo, "PNG", margin, y, 34, 15);
  }
  document.setFont("helvetica", "bold");
  document.setFontSize(17);
  document.text(pdfText(brand || "Company"), margin + (logo ? 40 : 0), y + 6);
  document.setFont("helvetica", "normal");
  document.setFontSize(9);
  document.text(
    pdfText([phone, contactEmail].filter(Boolean).join(" · ")),
    margin + (logo ? 40 : 0),
    y + 12
  );
  document.setFont("helvetica", "bold");
  document.setFontSize(16);
  document.text(pdfText(title), pageWidth - margin, y + 6, { align: "right" });
  document.setFont("helvetica", "normal");
  document.setFontSize(9);
  document.text(
    pdfText(`${documentId || ""} · ${date || ""}`),
    pageWidth - margin,
    y + 12,
    { align: "right" }
  );
  y += 23;
  document.setDrawColor(240, 124, 26);
  document.setLineWidth(0.8);
  document.line(margin, y, pageWidth - margin, y);
  y += 7;

  addHeading("Customer and move details");
  addText(`Customer: ${customerName || "—"}`, { bold: true });
  addText([customerEmail, customerPhone].filter(Boolean).join(" · "));
  addText(`Enquiry ID: ${enquiryId || "—"}`);
  addText(`Pickup: ${pickup || route || "—"}`);
  addText(`Destination: ${destination || "—"}`);
  addText(`Moving date: ${movingDate || "—"}`);
  if (houseType) addText(`House type: ${houseType}`);
  if (packing) addText(`Packing: ${packing}`);
  if (bookingReference) addText(`Booking ID: ${bookingReference}`);

  if (customerSummaryOnly) {
    if (Number(advanceAmount) > 0) {
      addText(`Advance amount: ${pdfCurrency(advanceAmount)}`, {
        bold: true,
        indent: contentWidth * 0.45,
      });
    }
    if (showDiscount) {
      addText(`Discount: ${pdfCurrency(discount)}`, {
        bold: true,
        indent: contentWidth * 0.45,
      });
    }
    addHeading(totalLabel);
    addText(pdfCurrency(total), { size: 13, bold: true });
  } else if (inventory.length) {
    addHeading("Inventory");
    addTable(
      ["Item", "Quantity", "Price per item", "Total"],
      [
        ...inventory.map((item) => [
          item.name,
          item.quantity,
          item.unitPrice == null ? "—" : pdfCurrency(item.unitPrice),
          item.totalPrice == null ? "—" : pdfCurrency(item.totalPrice),
        ]),
        {
          cells: ["Inventory subtotal", "", "", pdfCurrency(totals.inventory)],
          bold: true,
        },
      ],
      [
        contentWidth * 0.4,
        contentWidth * 0.15,
        contentWidth * 0.22,
        contentWidth * 0.23,
      ],
      { keepLastRows: 1 }
    );
  }

  if (!customerSummaryOnly) {
    addHeading(title === "Quotation" ? "Pricing" : "Pricing details");
    const pricingRows = getPricingRows({
      lines,
      totals,
      housingDescription,
      breakdownTotal,
      discount,
      showDiscount,
      advanceAmount,
      total,
      grandTotalLabel: totalLabel,
    }).map((row) => ({
      ...row,
      bold: row.grandTotal,
    }));
    const finalRowCount =
      2 + (showDiscount ? 1 : 0) + (Number(advanceAmount) > 0 ? 1 : 0);
    addTable(
      ["Description", "Amount"],
      pricingRows,
      [contentWidth * 0.72, contentWidth * 0.28],
      { keepLastRows: finalRowCount }
    );
  }
  if (!customerSummaryOnly) {
    if (terms) {
      addHeading("Terms and conditions");
      addText(terms);
    }
    if (paymentInformation) {
      addHeading("Payment information");
      addText(paymentInformation);
    }
  }

  document.save(pdfFilename(documentId));
  return true;
}

export function printBusinessDocument({
  title,
  brand,
  phone,
  contactEmail,
  logoUrl,
  documentId,
  enquiryId,
  date,
  customerName,
  customerEmail,
  customerPhone,
  pickup,
  destination,
  route,
  movingDate,
  houseType,
  packing,
  bookingReference,
  inventory = [],
  lines = [],
  inventoryTotal,
  breakdownTotal,
  discount = 0,
  showDiscount = false,
  advanceAmount = 0,
  housingDescription,
  housingAmount = 0,
  transportationTotal,
  additionalTotal,
  subtotal,
  total,
  totalLabel = "Grand total",
  terms,
  paymentInformation,
  customerSummaryOnly = false,
}) {
  const popup = window.open("", "_blank");
  if (!popup) return false;

  const totals = getTotals({
    inventory,
    inventoryTotal,
    lines,
    transportationTotal,
    additionalTotal,
    subtotal,
    housingAmount,
  });
  const inventoryTable = inventory.length
    ? `
      <h2>Inventory</h2>
      <table class="inventory-table">
        <thead><tr><th>Item</th><th>Quantity</th><th>Price / item</th><th>Total</th></tr></thead>
        <tbody>${inventory
          .map(
            (item) => `
              <tr>
                <td>${escapeHtml(item.name)}</td>
                <td>${escapeHtml(item.quantity)}</td>
                <td>${item.unitPrice == null ? "—" : escapeHtml(formatCurrency(item.unitPrice))}</td>
                <td>${item.totalPrice == null ? "—" : escapeHtml(formatCurrency(item.totalPrice))}</td>
              </tr>`
          )
          .join("")}
        </tbody>
        <tfoot><tr><td colspan="3"><b>Inventory subtotal</b></td><td><b>${escapeHtml(formatCurrency(totals.inventory))}</b></td></tr></tfoot>
      </table>`
    : "";
  const pricingRows = getPricingRows({
    lines,
    totals,
    housingDescription,
    breakdownTotal,
    discount,
    showDiscount,
    advanceAmount,
    total,
    grandTotalLabel: totalLabel,
  });
  const finalPricingRowCount =
    2 + (showDiscount ? 1 : 0) + (Number(advanceAmount) > 0 ? 1 : 0);
  const pricingBodyRows = pricingRows.slice(
    0,
    pricingRows.length - finalPricingRowCount
  );
  const pricingFinalRows = pricingRows.slice(-finalPricingRowCount);
  const pricingContent = customerSummaryOnly
    ? `<section class="totals">${Number(advanceAmount) > 0 ? `<div><span>Advance amount</span><b>${escapeHtml(formatCurrency(advanceAmount))}</b></div>` : ""}${showDiscount ? `<div><span>Discount</span><b>${escapeHtml(formatCurrency(discount))}</b></div>` : ""}<div class="grand"><span>${escapeHtml(totalLabel)}</span><span>${escapeHtml(formatCurrency(total))}</span></div></section>`
    : `
        ${inventoryTable}
        <h2>${title === "Quotation" ? "Pricing" : "Pricing details"}</h2>
        <table class="pricing-table">
          <thead><tr><th>Description</th><th class="amount">Amount</th></tr></thead>
          <tbody>${renderRows(pricingBodyRows)}</tbody>
          <tfoot>${renderRows(pricingFinalRows)}</tfoot>
        </table>`;
  const safeLogoUrl = safeImageUrl(logoUrl);
  const escapedTitle = escapeHtml(title);
  popup.document.open();
  popup.document.write(`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapedTitle} · ${escapeHtml(documentId)}</title>
        <style>
          body{font:14px Arial,sans-serif;color:#17233c;margin:40px auto;max-width:900px;padding:0 24px}
          header{display:flex;justify-content:space-between;gap:24px;border-bottom:3px solid #f07c1a;padding-bottom:18px}
          h1{font-size:26px;margin:0 0 8px}h2{font-size:17px;margin:26px 0 10px}
          p{line-height:1.55}.muted{color:#667085}.meta{text-align:right}
          .details{display:grid;grid-template-columns:1fr 1fr;gap:12px 28px;margin:22px 0}
          table{width:100%;border-collapse:collapse;margin:12px 0 20px}
          th,td{border:1px solid #d9deea;padding:9px;text-align:left;vertical-align:top}
          th{background:#f5f7fb}.amount{text-align:right;white-space:nowrap}
          .pricing-table tfoot{display:table-row-group;break-inside:avoid;page-break-inside:avoid}
          .pricing-table tfoot tr,.inventory-table tfoot tr{break-inside:avoid;page-break-inside:avoid}
          .pricing-table .grand-total-row td{border-top:2px solid #17233c;font-size:16px;font-weight:bold}
          .totals{margin-left:auto;width:min(400px,100%)}.totals div{display:flex;justify-content:space-between;gap:16px;padding:6px 0}
          .grand{border-top:2px solid #17233c;font-size:17px;font-weight:bold;margin-top:5px;padding-top:10px!important}
          .terms{white-space:pre-wrap}.actions{margin:24px 0}.actions button{padding:10px 16px}
          @media print{body{margin:0 auto;padding:0 12px}.actions{display:none}header{break-inside:avoid}table{break-inside:auto}tr{break-inside:avoid}.pricing-table tfoot{break-inside:avoid;page-break-inside:avoid}}
          @media(max-width:600px){body{margin:20px auto;padding:0 12px}header{display:block}.meta{text-align:left;margin-top:16px}.details{grid-template-columns:1fr}}
        </style>
      </head>
      <body>
        <header>
          <div>${safeLogoUrl ? `<img src="${escapeHtml(safeLogoUrl)}" alt="" style="max-width:180px;max-height:70px;object-fit:contain;margin-bottom:8px">` : ""}
            <h1>${escapeHtml(brand || "Company")}</h1>
            <div class="muted">${escapeHtml(phone || "")}</div>
            <div class="muted">${escapeHtml(contactEmail || "")}</div>
          </div>
          <div class="meta"><h1>${escapedTitle}</h1>
            <div><b>${escapeHtml(documentId)}</b></div>
            <div class="muted">${escapeHtml(date || "")}</div>
          </div>
        </header>
        <section class="details">
          <div><b>Customer</b><br>${escapeHtml(customerName || "—")}<br>${escapeHtml(customerEmail || "")}<br>${escapeHtml(customerPhone || "")}</div>
          <div><b>Move details</b><br>Enquiry: ${escapeHtml(enquiryId || "—")}<br>${escapeHtml(pickup || route || "—")} → ${escapeHtml(destination || "")}<br>Moving date: ${escapeHtml(movingDate || "—")}<br>House type: ${escapeHtml(houseType || "—")}<br>Packing: ${escapeHtml(packing || "—")}<br>${bookingReference ? `Booking: ${escapeHtml(bookingReference)}` : ""}</div>
        </section>
        ${pricingContent}
        ${!customerSummaryOnly && terms ? `<h2>Terms and conditions</h2><p class="terms">${escapeHtml(terms)}</p>` : ""}
        ${!customerSummaryOnly && paymentInformation ? `<h2>Payment information</h2><p class="terms">${escapeHtml(paymentInformation)}</p>` : ""}
        <div class="actions"><button type="button" onclick="window.print()">Print</button></div>
        <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250));</script>
      </body>
    </html>`);
  popup.document.close();
  return true;
}
