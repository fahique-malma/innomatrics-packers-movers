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

function renderRows(rows = []) {
  return rows
    .map(
      (row) => `
        <tr>
          <td>${escapeHtml(row.description)}</td>
          <td class="amount">${escapeHtml(formatCurrency(row.amount))}</td>
        </tr>`
    )
    .join("");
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

export function printBusinessDocument({
  title,
  brand,
  phone,
  contactEmail,
  logoUrl,
  documentId,
  date,
  customerName,
  customerEmail,
  customerPhone,
  pickup,
  destination,
  route,
  movingDate,
  bookingReference,
  inventory = [],
  lines = [],
  subtotal,
  taxRate = 0,
  taxAmount = 0,
  total,
  terms,
  validity,
  paymentInformation,
}) {
  const popup = window.open("", "_blank");
  if (!popup) return false;

  const inventoryTable = inventory.length
    ? `
      <h2>Inventory</h2>
      <table>
        <thead><tr><th>Item</th><th>Category</th><th>Quantity</th><th>Price / item</th><th>Total</th></tr></thead>
        <tbody>${inventory
          .map(
            (item) => `
              <tr>
                <td>${escapeHtml(item.name)}</td>
                <td>${escapeHtml(item.category || "—")}</td>
                <td>${escapeHtml(item.quantity)}</td>
                <td>${item.unitPrice === null || item.unitPrice === undefined ? "—" : escapeHtml(formatCurrency(item.unitPrice))}</td>
                <td>${item.totalPrice === null || item.totalPrice === undefined ? "—" : escapeHtml(formatCurrency(item.totalPrice))}</td>
              </tr>`
          )
          .join("")}</tbody>
      </table>`
    : "";
  const escapedTitle = escapeHtml(title);
  const safeLogoUrl = safeImageUrl(logoUrl);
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
          .totals{margin-left:auto;width:min(360px,100%)}.totals div{display:flex;justify-content:space-between;padding:6px 0}
          .grand{border-top:2px solid #17233c;font-size:17px;font-weight:bold;margin-top:5px;padding-top:10px!important}
          .terms{white-space:pre-wrap}.actions{margin:24px 0}.actions button{padding:10px 16px}
          @media print{body{margin:0 auto;padding:0 12px}.actions{display:none}header{break-inside:avoid}table{break-inside:auto}tr{break-inside:avoid}}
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
          <div><b>Move details</b><br>${escapeHtml(pickup || route || "—")} → ${escapeHtml(destination || "")}<br>Moving date: ${escapeHtml(movingDate || "—")}<br>${bookingReference ? `Booking: ${escapeHtml(bookingReference)}` : ""}</div>
        </section>
        ${inventoryTable}
        <h2>${title === "Quotation" ? "Pricing" : "Charges"}</h2>
        <table><thead><tr><th>Description</th><th class="amount">Amount</th></tr></thead><tbody>${renderRows(lines)}</tbody></table>
        <section class="totals">
          <div><span>Subtotal</span><b>${escapeHtml(formatCurrency(subtotal ?? total))}</b></div>
          <div><span>Tax (${escapeHtml(taxRate)}%)</span><b>${escapeHtml(formatCurrency(taxAmount))}</b></div>
          <div class="grand"><span>Grand total</span><span>${escapeHtml(formatCurrency(total))}</span></div>
        </section>
        ${validity ? `<h2>Quotation validity</h2><p>Valid for ${escapeHtml(validity)} days from the quotation date.</p>` : ""}
        ${terms ? `<h2>Terms and conditions</h2><p class="terms">${escapeHtml(terms)}</p>` : ""}
        ${paymentInformation ? `<h2>Payment information</h2><p class="terms">${escapeHtml(paymentInformation)}</p>` : ""}
        <div class="actions"><button type="button" onclick="window.print()">Print / Save as PDF</button></div>
        <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250));</script>
      </body>
    </html>`);
  popup.document.close();
  return true;
}
