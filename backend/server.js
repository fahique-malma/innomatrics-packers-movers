import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import mongoose from "mongoose";
import { connectDB, disconnectDatabase } from "./config/db.js";
import {
  errorHandler,
  notFound,
} from "./middleware/errorMiddleware.js";
import { validateAuthConfiguration } from "./utils/tokens.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import adminAuthRoutes from "./routes/adminAuthRoutes.js";
import contentRoutes from "./routes/contentRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import ApiError from "./utils/ApiError.js";

dotenv.config();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

function parseOrigins(...values) {
  return values
    .flatMap((value) => String(value || "").split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}

const configuredOrigins = parseOrigins(
  process.env.CLIENT_URL,
  process.env.ADMIN_URL
);
const allowedOrigins = new Set(configuredOrigins);

if (process.env.NODE_ENV !== "production") {
  configuredOrigins.forEach((origin) => {
    try {
      const url = new URL(origin);
      if (url.hostname === "localhost") {
        url.hostname = "127.0.0.1";
        allowedOrigins.add(url.origin);
      } else if (url.hostname === "127.0.0.1") {
        url.hostname = "localhost";
        allowedOrigins.add(url.origin);
      }
    } catch (error) {
      if (!(error instanceof TypeError)) {
        throw error;
      }
    }
  });
}

app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      let developmentOrigin = false;
      if (process.env.NODE_ENV !== "production" && origin) {
        try {
          const url = new URL(origin);
          developmentOrigin =
            (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
            ["http:"].includes(url.protocol);
        } catch {
          developmentOrigin = false;
        }
      }
      if (!origin || allowedOrigins.has(origin) || developmentOrigin) {
        callback(null, true);
        return;
      }
      callback(new ApiError(403, "Origin is not allowed by CORS."));
    },
  })
);
app.use(helmet());
app.use(cookieParser());
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

const trackingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

app.get("/api/health", (_request, response) => {
  const databaseState = mongoose.connection.readyState;
  const databaseLabels = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  const databaseConnected = databaseState === 1;
  response.status(databaseState === 1 ? 200 : 503).json({
    success: databaseConnected,
    data: {
      status: databaseConnected ? "ok" : "database_unavailable",
      server: {
        status: "ok",
      },
      database: databaseLabels[databaseState] || "unknown",
      mongodb: {
        status: databaseConnected ? "connected" : "unavailable",
        state: databaseLabels[databaseState] || "unknown",
      },
    },
  });
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/admin/auth", authLimiter, adminAuthRoutes);
app.use("/api/user", userRoutes);
app.use("/api/content/track", trackingLimiter);
app.use("/api/content/enquiries", trackingLimiter);
app.use("/api/content", contentRoutes);
app.use("/api/admin", adminLimiter, adminRoutes);

app.use(notFound);
app.use(errorHandler);

export async function startServer() {
  validateAuthConfiguration();
  await connectDB();
  const port = Number(process.env.PORT) || 5000;
  return app.listen(port, () => {
    console.log(`Backend listening on port ${port}.`);
  });
}

export async function stopServer(server) {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
  await disconnectDatabase();
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  startServer().catch((error) => {
    console.error("Unable to start backend.", error.message);
    process.exitCode = 1;
  });
}

export default app;
