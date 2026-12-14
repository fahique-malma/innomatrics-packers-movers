import React, { useState } from "react";
import { useUserApp } from "../../context/useUserApp";
import { INVENTORY_CATEGORIES } from "@shared/data/mockData";

const Inventory = () => {
  const [openCategory, setOpenCategory] = useState("Living room");
  const { quote, updateInventoryQty, clearInventory } = useUserApp();

  const totalCount = Object.values(quote.inv || {}).reduce((a, b) => a + b, 0);

  return (
    <div>
      <p className="mu">
        Open a category and use + and − for each item. Skip what you do not
        have.
      </p>

      <div className="ih">
        <b>{totalCount} items selected</b>
        {totalCount > 0 && (
          <button
            type="button"
            className="b l s"
            onClick={clearInventory}
          >
            Clear all
          </button>
        )}
      </div>

      {Object.keys(INVENTORY_CATEGORIES).map((category) => {
        const isOpen = openCategory === category;
        const categoryCount = INVENTORY_CATEGORIES[category].reduce(
          (sum, item) => sum + (quote.inv[item] || 0),
          0
        );

        return (
          <div className="ac" key={category}>
            <button
              type="button"
              className="ah"
              onClick={() => setOpenCategory(isOpen ? "" : category)}
            >
              <span>{category}</span>
              <span>
                {categoryCount > 0 && (
                  <>
                    <span className="tag">{categoryCount}</span>{" "}
                  </>
                )}
                {isOpen ? "▴" : "▾"}
              </span>
            </button>

            {isOpen &&
              INVENTORY_CATEGORIES[category].map((item) => {
                const qty = quote.inv[item] || 0;
                return (
                  <div className="it" key={item}>
                    <span>{item}</span>
                    <span className="q">
                      <button
                        type="button"
                        aria-label={`Remove one ${item}`}
                        onClick={() => updateInventoryQty(item, -1)}
                      >
                        −
                      </button>
                      <span>{qty}</span>
                      <button
                        type="button"
                        aria-label={`Add one ${item}`}
                        onClick={() => updateInventoryQty(item, 1)}
                      >
                        +
                      </button>
                    </span>
                  </div>
                );
              })}
          </div>
        );
      })}
    </div>
  );
};

export default Inventory;
