import dotenv from "dotenv";
import { connectDB, disconnectDatabase } from "../config/db.js";
import Settings from "../models/Settings.js";
import {
  DEFAULT_INVENTORY_ITEMS,
  DEFAULT_RATE_PER_KM,
} from "../../shared/data/mockData.js";

dotenv.config();

await connectDB();
try {
  const settings = await Settings.findOne({ key: "website" });
  if (!settings) {
    throw new Error(
      "Website settings must be configured by an administrator before migrating the inventory catalog."
    );
  }

  const existingByName = new Map(
    settings.inventoryItems.map((item) => [item.name.toLowerCase(), item])
  );
  let addedCount = 0;
  let pricedCount = 0;
  for (const defaultItem of DEFAULT_INVENTORY_ITEMS) {
    const existing = existingByName.get(defaultItem.name.toLowerCase());
    if (!existing) {
      settings.inventoryItems.push(defaultItem);
      addedCount += 1;
    } else {
      if (existing.price === null || existing.price === undefined) {
        existing.price = defaultItem.price;
        pricedCount += 1;
      }
      if (!existing.category) existing.category = defaultItem.category;
    }
  }

  if (
    !Number.isFinite(settings.defaultRatePerKm) ||
    settings.defaultRatePerKm <= 0
  ) {
    settings.defaultRatePerKm = DEFAULT_RATE_PER_KM;
  }
  await settings.save();
  console.log(
    `Added ${addedCount} inventory items and set starter prices on ${pricedCount} unpriced items. Starter amounts come from the prototype estimate, not market-rate guidance; review them in Admin → Settings. Default rate: INR ${settings.defaultRatePerKm}/km.`
  );
} finally {
  await disconnectDatabase();
}
