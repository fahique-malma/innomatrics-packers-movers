import React from "react";

const PricingSettings = ({ draft, onChange }) => {
  const updateItem = (index, field, value) => {
    onChange({
      ...draft,
      inventoryItems: draft.inventoryItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    });
  };

  const updateRoute = (index, field, value) => {
    onChange({
      ...draft,
      distancePricing: draft.distancePricing.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, [field]: value } : rule
      ),
    });
  };

  return (
    <div className="admin-pricing-settings">
      <section className="c w">
        <div className="admin-management-heading">
          <div>
            <h3>Inventory item &amp; appliance pricing</h3>
            <p className="mu">
              Active items are available for new customer enquiries. Saved
              enquiries keep their recorded price snapshots.
            </p>
          </div>
          <button
            type="button"
            className="b s"
            onClick={() =>
              onChange({
                ...draft,
                inventoryItems: [
                  ...draft.inventoryItems,
                  {
                    id: "",
                    name: "",
                    category: "",
                    description: "",
                    price: "",
                    active: true,
                  },
                ],
              })
            }
          >
            Add item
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
                  <input
                    value={item.category}
                    maxLength={80}
                    onChange={(event) =>
                      updateItem(index, "category", event.target.value)
                    }
                  />
                </label>
                <label>
                  Price per item (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.price}
                    onChange={(event) =>
                      updateItem(index, "price", event.target.value)
                    }
                  />
                </label>
                <label className="admin-pricing-description">
                  Description
                  <input
                    value={item.description}
                    maxLength={500}
                    onChange={(event) =>
                      updateItem(index, "description", event.target.value)
                    }
                  />
                </label>
                <label className="admin-pricing-active">
                  <input
                    type="checkbox"
                    checked={Boolean(item.active)}
                    onChange={(event) =>
                      updateItem(index, "active", event.target.checked)
                    }
                  />
                  Active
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
            <h3>Distance pricing management</h3>
            <p className="mu">
              Only exact configured city routes have a known distance. Other
              routes use the default rate and require a verified distance
              before transport can be calculated.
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
                    pricePerKm: "",
                    minimumCharge: 0,
                    additionalCharge: 0,
                  },
                ],
              })
            }
          >
            Add route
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
        {draft.distancePricing.length ? (
          <div className="admin-pricing-list">
            {draft.distancePricing.map((rule, index) => (
              <div className="admin-pricing-row admin-distance-row" key={rule.id || `route-${index}`}>
                <label>
                  Starting location
                  <input
                    value={rule.origin}
                    maxLength={120}
                    onChange={(event) =>
                      updateRoute(index, "origin", event.target.value)
                    }
                  />
                </label>
                <label>
                  Destination
                  <input
                    value={rule.destination}
                    maxLength={120}
                    onChange={(event) =>
                      updateRoute(index, "destination", event.target.value)
                    }
                  />
                </label>
                <label>
                  Distance (km)
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={rule.distanceKm}
                    onChange={(event) =>
                      updateRoute(index, "distanceKm", event.target.value)
                    }
                  />
                </label>
                <label>
                  Rate / km (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rule.pricePerKm}
                    onChange={(event) =>
                      updateRoute(index, "pricePerKm", event.target.value)
                    }
                  />
                </label>
                <label>
                  Minimum (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rule.minimumCharge}
                    onChange={(event) =>
                      updateRoute(index, "minimumCharge", event.target.value)
                    }
                  />
                </label>
                <label>
                  Additional (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rule.additionalCharge}
                    onChange={(event) =>
                      updateRoute(index, "additionalCharge", event.target.value)
                    }
                  />
                </label>
                <button
                  type="button"
                  className="b l s"
                  aria-label={`Delete ${rule.origin || "route"} to ${rule.destination || "route"} pricing`}
                  onClick={() =>
                    onChange({
                      ...draft,
                      distancePricing: draft.distancePricing.filter(
                        (_, ruleIndex) => ruleIndex !== index
                      ),
                    })
                  }
                >
                  Delete route
                </button>
              </div>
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
