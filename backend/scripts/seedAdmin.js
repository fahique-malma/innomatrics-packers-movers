import dotenv from "dotenv";
import { connectDB, disconnectDatabase } from "../config/db.js";
import User from "../models/User.js";

dotenv.config();

async function seedAdmin() {
  const name = process.env.ADMIN_NAME || "Admin";
  const email = String(process.env.ADMIN_EMAIL || "").toLowerCase();
  const phone = String(process.env.ADMIN_PHONE || "").replace(/\D/g, "");
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !/^[6-9]\d{9}$/.test(phone) || !password) {
    throw new Error(
      "ADMIN_EMAIL, ADMIN_PHONE, and ADMIN_PASSWORD are required."
    );
  }
  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  }

  await connectDB();
  const conflictingUser = await User.findOne({
    $or: [{ email }, { phone }],
    role: { $ne: "admin" },
  });
  if (conflictingUser) {
    throw new Error(
      "The configured admin email or phone belongs to a normal user."
    );
  }

  let admin = await User.findOne({
    role: "admin",
    $or: [{ email }, { phone }],
  });
  if (!admin && (await User.exists({ role: "admin" }))) {
    throw new Error(
      "An administrator already exists; refusing to create another account."
    );
  }

  if (admin) {
    const conflictingAdmin = await User.findOne({
      role: "admin",
      _id: { $ne: admin._id },
      $or: [{ email }, { phone }],
    });
    if (conflictingAdmin) {
      throw new Error(
        "The configured email or phone belongs to another administrator."
      );
    }
  }

  if (admin) {
    admin.name = name;
    admin.email = email;
    admin.phone = phone;
    if (process.env.ADMIN_RESET_PASSWORD === "true") {
      admin.password = password;
    }
    await admin.save();
  } else {
    await User.create({
      name,
      email,
      phone,
      password,
      role: "admin",
      status: "active",
    });
  }

  console.log(
    admin
      ? process.env.ADMIN_RESET_PASSWORD === "true"
        ? "Admin account updated, including its password."
        : "Admin account updated; its existing password was preserved."
      : "Admin account created."
  );
}

seedAdmin()
  .catch((error) => {
    console.error("Admin seed failed.", error.message);
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
