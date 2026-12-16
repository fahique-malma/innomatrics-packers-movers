import React, { useEffect, useMemo, useState } from "react";
import { useUserApp } from "../../context/useUserApp";

const Inventory = () => {
  const [openCategory, setOpenCategory] = useState(null);
  const {
    quote,
    updateInventoryQty,
    clearInventory,
    inventoryCatalog,
    inventoryCatalogLoading,
    inventoryCatalogError,
    refreshInventoryCatalog,
  } = useUserApp();
  const categories = useMemo(
    () =>
      (inventoryCatalog || []).reduce((groups, item) => {
        groups[item.category] = [...(groups[item.category] || []), item];
        return groups;
      }, {}),
    [inventoryCatalog]
  );
  const categoryNames = Object.keys(categories);

  const activeCategory =
    openCategory && categoryNames.includes(openCategory)
      ? openCategory
      : openCategory === ""
        ? ""
        : categoryNames[0] || "";

  useEffect(() => {
    let active = true;
    const refresh = () => {
      refreshInventoryCatalog().catch((error) => {
        if (active) {
          console.error("Unable to refresh the inventory catalogue.", error);
        }
      });
    };
    refresh();
    const interval = window.setInterval(refresh, 60000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [refreshInventoryCatalog]);

  const totalCount = Object.values(quote.inv || {}).reduce((a, b) => a + b, 0);
  const inventoryTotal = inventoryCatalog.reduce(
    (sum, item) =>
      sum + (Number(item.price) || 0) * (Number(quote.inv[item.name]) || 0),
    0
  );
  const formatINR = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount);

  return (
    <div>
      <p className="mu">
        Open a category and use + and − for each item. Skip what you do not
        have.
      </p>

      <div className="ih">
        <b>
          {totalCount} items selected · Estimated inventory total{" "}
          {formatINR(inventoryTotal)}
        </b>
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

      {inventoryCatalogLoading ? (
        <p className="mu" role="status">Loading available inventory items...</p>
      ) : inventoryCatalogError ? (
        <p className="er" role="alert">{inventoryCatalogError}</p>
      ) : categoryNames.length ? (
        categoryNames.map((category) => {
          const isOpen = activeCategory === category;
          const categoryCount = categories[category].reduce(
            (sum, item) => sum + (quote.inv[item.name] || 0),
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
                categories[category].map((item) => {
                  const qty = quote.inv[item.name] || 0;
                  return (
                    <div className="it" key={item._id || item.name}>
                      <span>
                        {item.name}
                        <span className="mu">
                          {" · "}
                          {new Intl.NumberFormat("en-IN", {
                            style: "currency",
                            currency: "INR",
                            maximumFractionDigits: 2,
                          }).format(Number(item.price) || 0)}{" "}
                          per item
                        </span>
                      </span>
                      <span className="q">
                        <button
                          type="button"
                          aria-label={`Remove one ${item.name}`}
                          onClick={() => updateInventoryQty(item.name, -1)}
                        >
                          −
                        </button>
                        <span>{qty}</span>
                        <button
                          type="button"
                          aria-label={`Add one ${item.name}`}
                          onClick={() => updateInventoryQty(item.name, 1)}
                        >
                          +
                        </button>
                      </span>
                    </div>
                  );
                })}
            </div>
          );
        })
      ) : (
        <p className="mu">
          Inventory items are not configured yet. Please contact the moving
          team to continue.
        </p>
      )}
    </div>
  );
};

export default Inventory;
