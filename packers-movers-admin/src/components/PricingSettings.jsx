import React from "react";
import { INVENTORY_CATEGORIES } from "@shared/data/mockData";

const INVENTORY_CATEGORY_OPTIONS = Object.keys(INVENTORY_CATEGORIES);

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
    </div>
  );
};

export default PricingSettings;
