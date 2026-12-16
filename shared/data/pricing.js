function amountOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function normalizedName(value) {
  return String(value || "").trim().toLowerCase();
}

export function findInventoryCatalogItem(item, catalog = []) {
  const itemId = String(item?.itemId || item?._id || "").trim();
  const itemName = normalizedName(item?.name);
  return catalog.find((candidate) => {
    const candidateId = String(candidate?.id || candidate?._id || "").trim();
    return (
      (itemId && candidateId && itemId === candidateId) ||
      (itemName && itemName === normalizedName(candidate?.name))
    );
  });
}

export function resolveInventoryUnitPrice(
  item,
  catalog = [],
  { snapshotOnly = false } = {}
) {
  const savedUnitPrice = amountOrNull(item?.unitPrice);
  const quantity = Number(item?.quantity);
  const savedTotal = amountOrNull(item?.totalPrice);
  const inferredSnapshotPrice =
    savedTotal !== null && Number.isFinite(quantity) && quantity > 0
      ? Math.round((savedTotal / quantity) * 100) / 100
      : null;
  const snapshotPrice = savedUnitPrice ?? inferredSnapshotPrice;
  if (snapshotOnly) return snapshotPrice;
  const configuredPrice = amountOrNull(
    findInventoryCatalogItem(item, catalog)?.price
  );
  return configuredPrice ?? snapshotPrice;
}

export function calculateInventoryItemTotal(item) {
  const quantity = Number(item?.quantity);
  if (!Number.isFinite(quantity) || quantity < 0) return null;
  if (quantity === 0) return 0;

  const unitPrice = amountOrNull(item?.unitPrice);
  if (unitPrice !== null) {
    return Math.round(unitPrice * quantity * 100) / 100;
  }

  const savedTotal = amountOrNull(item?.totalPrice);
  return savedTotal !== null && savedTotal > 0 ? savedTotal : null;
}

export function calculateInventorySubtotal(items = []) {
  let total = 0;
  for (const item of items) {
    const itemTotal = calculateInventoryItemTotal(item);
    if (itemTotal === null) return null;
    total += itemTotal;
  }
  return Math.round(total * 100) / 100;
}

export function resolveInventorySubtotal(items = [], savedTotal) {
  const savedAmount = amountOrNull(savedTotal);
  if (savedAmount !== null && savedAmount > 0) return savedAmount;
  return calculateInventorySubtotal(items);
}
