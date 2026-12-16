import React, { useState } from "react";
import { INVENTORY_CATEGORIES } from "@shared/data/mockData";

const INVENTORY_CATEGORY_OPTIONS = Object.keys(INVENTORY_CATEGORIES);

function getRoutePrice(rule) {
  return (
    Math.max(
      Number(rule.minimumCharge || 0),
      Number(rule.distanceKm || 0) * Number(rule.pricePerKm || 0)
    ) +
    Number(rule.additionalCharge || 0)
  );
}

function RoutePricingRow({ rule, index, onChange, onDelete }) {
  const [editing, setEditing] = useState(!rule.id);
  const [draft, setDraft] = useState({
    ...rule,
    routePrice: rule.routePrice ?? getRoutePrice(rule),
  });
  const [error, setError] = useState("");

  const update = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const save = () => {
    if (!draft.origin.trim() || !draft.destination.trim()) {
      setError("Enter both route locations.");
      return;
    }
    if (
      !(Number(draft.distanceKm) > 0) ||
      !(Number(draft.routePrice) > 0) ||
      Number(draft.routePrice) <
        Number(draft.minimumCharge || 0) +
          Number(draft.additionalCharge || 0)
    ) {
      setError("Enter a positive distance and route price.");
      return;
    }
    onChange(index, draft);
    setEditing(false);
  };

  const cancel = () => {
    if (!rule.id) {
      onDelete(index);
      return;
    }
    setDraft({ ...rule, routePrice: rule.routePrice ?? getRoutePrice(rule) });
    setError("");
    setEditing(false);
  };

  if (!editing) {
    return (
      <div className="admin-route-summary">
        <div>
          <strong>
            {rule.origin} → {rule.destination}
          </strong>
          <span>
            {rule.distanceKm} km · ₹
            {Number(rule.routePrice ?? getRoutePrice(rule)).toLocaleString(
              "en-IN"
            )}
          </span>
        </div>
        <div className="admin-route-actions">
          <button
            type="button"
            className="b l s"
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
          <button
            type="button"
            className="b l s"
            onClick={() => onDelete(index)}
          >
            Delete
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-pricing-row admin-distance-row">
      <label>
        Starting location
        <input
          value={draft.origin}
          maxLength={120}
          onChange={(event) => update("origin", event.target.value)}
        />
      </label>
      <label>
        Destination
        <input
          value={draft.destination}
          maxLength={120}
          onChange={(event) => update("destination", event.target.value)}
        />
      </label>
      <label>
        Distance (km)
        <input
          type="number"
          min="0.1"
          step="0.1"
          value={draft.distanceKm}
          onChange={(event) => update("distanceKm", event.target.value)}
        />
      </label>
      <label>
        Route price (₹)
        <input
          type="number"
          min="0.01"
          step="0.01"
          value={draft.routePrice}
          onChange={(event) => update("routePrice", event.target.value)}
        />
      </label>
      {error && (
        <p className="er admin-route-error" role="alert">
          {error}
        </p>
      )}
      <div className="admin-route-actions">
        <button type="button" className="b s" onClick={save}>
          Save route
        </button>
        <button type="button" className="b l s" onClick={cancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

const PricingSettings = ({ draft, onChange }) => {
  const updateItem = (index, field, value) => {
    onChange({
      ...draft,
      inventoryItems: draft.inventoryItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    });
  };

  return (
    <div className="admin-pricing-settings">
      <section className="c w">
        <div className="admin-management-heading">
          <div>
            <h3>Inventory items</h3>
            <p className="mu">
                Starter prices use the prototype estimate amounts. Update these
                to your current prices; saved quotations keep their price
                snapshots.
            </p>
          </div>
          <button
            type="button"
            className="b s"
            onClick={() =>
              onChange({
                ...draft,
                inventoryItems: [
                  {
                    id: "",
                    name: "",
                    category: "Other",
                    description: "",
                    price: "",
                    active: true,
                  },
                  ...draft.inventoryItems,
                ],
              })
            }
          >
            Add Item
          </button>
        </div>
        {draft.inventoryItems.length ? (
          <div className="admin-pricing-list">
            {draft.inventoryItems.map((item, index) => (
              <div className="admin-pricing-row" key={item.id || `item-${index}`}>
                <label>
                  Item name
                  <input
                    value={item.name}
                    maxLength={80}
                    onChange={(event) =>
                      updateItem(index, "name", event.target.value)
                    }
                  />
                </label>
                <label>
                  Category
                  <select
                    value={
                      INVENTORY_CATEGORY_OPTIONS.includes(item.category)
                        ? item.category
                        : "Other"
                    }
                    onChange={(event) =>
                      updateItem(index, "category", event.target.value)
                    }
                  >
                    {INVENTORY_CATEGORY_OPTIONS.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Price (₹)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.price}
                    onChange={(event) =>
                      updateItem(index, "price", event.target.value)
                    }
                  />
                </label>
                <button
                  type="button"
                  className="b l s"
                  aria-label={`Delete ${item.name || "inventory item"}`}
                  onClick={() =>
                    onChange({
                      ...draft,
                      inventoryItems: draft.inventoryItems.filter(
                        (_, itemIndex) => itemIndex !== index
                      ),
                    })
                  }
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mu">No inventory items have been configured.</p>
        )}
      </section>

      <section className="c w">
        <div className="admin-management-heading">
          <div>
            <h3>Route Pricing</h3>
            <p className="mu">
                Configure exact routes with a fixed route price. Unlisted routes
                use the default rate per kilometre after an admin verifies the
                distance.
            </p>
          </div>
          <button
            type="button"
            className="b s"
            onClick={() =>
              onChange({
                ...draft,
                distancePricing: [
                  ...draft.distancePricing,
                  {
                    id: "",
                    origin: "",
                    destination: "",
                    distanceKm: "",
                    routePrice: "",
                    minimumCharge: 0,
                    additionalCharge: 0,
                  },
                ],
              })
            }
          >
            Add Route
          </button>
        </div>
        <label htmlFor="default-rate-per-km">
          Default rate per kilometre (₹)
        </label>
        <input
          id="default-rate-per-km"
          type="number"
          min="0"
          step="0.01"
          value={draft.defaultRatePerKm}
          onChange={(event) =>
            onChange({ ...draft, defaultRatePerKm: event.target.value })
          }
        />
        <label htmlFor="settings-tax-rate">Quotation tax rate (%)</label>
        <input
          id="settings-tax-rate"
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={draft.taxRate}
          onChange={(event) =>
            onChange({ ...draft, taxRate: event.target.value })
          }
        />
        <p className="mu">
          Tax defaults to 0%. Configure the applicable rate for new quotations.
        </p>
        {draft.distancePricing.length ? (
          <div className="admin-pricing-list">
              {draft.distancePricing.map((rule, index) => (
                <RoutePricingRow
                  key={rule.id || `route-${index}`}
                  rule={rule}
                  index={index}
                  onChange={(routeIndex, updatedRule) =>
                    onChange({
                      ...draft,
                      distancePricing: draft.distancePricing.map(
                        (currentRule, currentIndex) =>
                          currentIndex === routeIndex ? updatedRule : currentRule
                      ),
                    })
                  }
                  onDelete={(routeIndex) =>
                    onChange({
                      ...draft,
                      distancePricing: draft.distancePricing.filter(
                        (_, currentIndex) => currentIndex !== routeIndex
                      ),
                    })
                  }
                />
              ))}
          </div>
        ) : (
          <p className="mu">No route-specific pricing has been configured.</p>
        )}
      </section>
    </div>
  );
};

export default PricingSettings;
