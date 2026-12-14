import mongoose from "mongoose";

function sanitizeMongoError(error) {
  return String(error?.message || "Unknown MongoDB connection error.")
    .replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, "mongodb://***@")
    .replace(/(password|user)(=|:)\s*[^\s&,]+/gi, "$1$2***");
}

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error("MONGODB_URI is required.");
  }

  const isAtlas = uri.startsWith("mongodb+srv://");
  console.log(
    isAtlas ? "Connecting to MongoDB Atlas..." : "Connecting to MongoDB..."
  );

  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(uri);
    console.log("MongoDB connected successfully.");
    console.log(`Database: ${mongoose.connection.name || "unknown"}`);
    return mongoose.connection;
  } catch (error) {
    const connectionError = new Error(
      `MongoDB connection failed: ${sanitizeMongoError(error)}`
    );
    connectionError.name = error?.name || "MongoConnectionError";
    connectionError.code = error?.code;
    throw connectionError;
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
