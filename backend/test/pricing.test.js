import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateInventorySubtotal,
  calculateQuotationPricing,
  findInventoryCatalogItem,
  resolveInventorySubtotal,
  resolveInventoryUnitPrice,
} from "../../shared/data/pricing.js";

test("inventory pricing matches configured items by ID or normalized name", () => {
  const catalog = [{ id: "catalog-1", name: "Sofa", price: 2500 }];
  assert.equal(
    findInventoryCatalogItem({ name: " sofa " }, catalog)?.id,
    "catalog-1"
  );
  assert.equal(
    resolveInventoryUnitPrice(
      { itemId: "catalog-1", name: "Legacy sofa", unitPrice: 2000 },
      catalog
    ),
    2500
  );
  assert.equal(
    resolveInventoryUnitPrice(
      { itemId: "catalog-1", name: "Legacy sofa", unitPrice: 2000 },
      catalog,
      { snapshotOnly: true }
    ),
    2000
  );
  assert.equal(
    resolveInventoryUnitPrice({
      name: "Legacy sofa",
      quantity: 2,
      totalPrice: 4000,
    }),
    2000
  );
});

test("inventory totals never treat missing item prices as zero", () => {
  const items = [
    { name: "Sofa", quantity: 2, unitPrice: 2500 },
    { name: "Chair", quantity: 1, unitPrice: 500 },
  ];
  assert.equal(calculateInventorySubtotal(items), 5500);
  assert.equal(calculateInventorySubtotal([{ name: "Sofa", quantity: 2 }]), null);
  assert.equal(
    resolveInventorySubtotal(
      [{ name: "Sofa", quantity: 2, unitPrice: 2500 }],
      0
    ),
    5000
  );
});

test("quotation pricing includes inventory, transport, additional charges, and tax", () => {
  assert.deepEqual(
    calculateQuotationPricing({
      inventory: [
        { name: "Sofa", quantity: 3, unitPrice: 2000 },
        { name: "Chair", quantity: 2, unitPrice: 500 },
      ],
      transportAmount: 1200,
      additionalCharges: [500],
      taxRate: 18,
    }),
    {
      inventoryTotal: 7000,
      transportAmount: 1200,
      additionalTotal: 500,
      subtotal: 8700,
      taxRate: 18,
      taxAmount: 1566,
      total: 10266,
    }
  );
  assert.equal(
    calculateQuotationPricing({
      inventory: [{ name: "Sofa", quantity: 1 }],
      transportAmount: 100,
      taxRate: 0,
    }),
    null
  );
});
