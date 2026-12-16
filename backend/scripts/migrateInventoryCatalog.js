import dotenv from "dotenv";
import { connectDB, disconnectDatabase } from "../config/db.js";
import Settings from "../models/Settings.js";
import { INVENTORY_CATEGORIES } from "../../shared/data/mockData.js";

dotenv.config();

await connectDB();
try {
  const settings = await Settings.findOne({ key: "website" });
  if (!settings) {
    throw new Error(
      "Website settings must be configured by an administrator before migrating the inventory catalog."
    );
  }

  const knownNames = new Set(
    settings.inventoryItems.map((item) => item.name.toLowerCase())
  );
  let migratedCount = 0;
  for (const [category, names] of Object.entries(INVENTORY_CATEGORIES)) {
    for (const name of names) {
      if (knownNames.has(name.toLowerCase())) continue;
      settings.inventoryItems.push({
        name,
        category,
        description: "",
        price: null,
        active: true,
      });
      knownNames.add(name.toLowerCase());
      migratedCount += 1;
    }
  }

  await settings.save();
  console.log(
    `Migrated ${migratedCount} legacy inventory items without assigning prices. Set each price in Admin → Settings before making items available to customers.`
  );
} finally {
  await disconnectDatabase();
}
