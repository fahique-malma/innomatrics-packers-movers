import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import RefreshToken from "../models/RefreshToken.js";
import TokenBlacklist from "../models/TokenBlacklist.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { normalizePhone } from "../utils/normalizers.js";
import {
  issueRefreshToken,
  issueToken,
  verifyRefreshToken,
} from "../utils/tokens.js";

const REFRESH_COOKIE_NAMES = {
  admin: "admin_refresh_token",
  user: "user_refresh_token",
};
const LEGACY_REFRESH_COOKIE_NAME = "refresh_token";
const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString("hex"), 12);

function refreshCookieOptions() {
  const production = process.env.NODE_ENV === "production";
  const secure =
    process.env.COOKIE_SECURE === "true" ||
    (production && process.env.COOKIE_SECURE !== "false");
  const sameSite =
    process.env.COOKIE_SAME_SITE ||
    (production ? "none" : "lax");

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/api",
    ...(process.env.COOKIE_DOMAIN
      ? { domain: process.env.COOKIE_DOMAIN }
      : {}),
  };
}

function setRefreshCookie(response, token, expiresAt, role) {
  response.cookie(REFRESH_COOKIE_NAMES[role], token, {
    ...refreshCookieOptions(),
    maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
  });
}

function clearRefreshCookie(response, role) {
  if (role) {
    response.clearCookie(REFRESH_COOKIE_NAMES[role], refreshCookieOptions());
    return;
  }
  Object.values(REFRESH_COOKIE_NAMES).forEach((name) =>
    response.clearCookie(name, refreshCookieOptions())
  );
  response.clearCookie(LEGACY_REFRESH_COOKIE_NAME, refreshCookieOptions());
}

function clearInvalidRefreshCookies(response, role) {
  clearRefreshCookie(response, role);
  if (role) {
    response.clearCookie(LEGACY_REFRESH_COOKIE_NAME, refreshCookieOptions());
  }
}

function logAuthFailure(operation, stage, error) {
  const knownConfigurationErrors = new Set([
    "JWT_SECRET is required.",
    "REFRESH_TOKEN_SECRET is required.",
    "JWT_EXPIRES_IN is invalid.",
    "REFRESH_TOKEN_EXPIRES_IN is invalid.",
  ]);
  console.error("Authentication operation failed.", {
    operation,
    stage,
    errorName: error?.name || "Error",
    ...(typeof error?.code === "number" ? { errorCode: error.code } : {}),
    ...(knownConfigurationErrors.has(error?.message)
      ? { configurationError: error.message }
      : {}),
  });
}

async function createRefreshSession(user, response) {
  const session = issueRefreshToken(user);
  await RefreshToken.create({
    jti: session.jti,
    user: user._id,
    expiresAt: session.expiresAt,
  });
  setRefreshCookie(response, session.token, session.expiresAt, user.role);
}

function authData(user) {
  const token = issueToken(user);
  return {
    token,
    accessToken: token,
    user: responseUser(user),
  };
}

function responseUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function ensureUniqueIdentity(email, phone) {
  const existing = await User.findOne({
    $or: [{ email }, { phone }],
  });
  if (existing) {
    throw new ApiError(409, "An account with that email or phone already exists.");
  }
}

async function passwordMatchesRole(user, password, role) {
  if (!user || user.role !== role) {
    await bcrypt.compare(password, await dummyPasswordHash);
    return false;
  }
  return user.comparePassword(password);
}

export const register = asyncHandler(async (request, response) => {
  let stage = "identity_check";
  try {
    const email = request.body.email.toLowerCase();
    const phone = normalizePhone(request.body.phone);
    await ensureUniqueIdentity(email, phone);

    stage = "create_user";
    const user = await User.create({
      name: request.body.name,
      email,
      phone,
      password: request.body.password,
      role: "user",
    });
    const data = authData(user);

    stage = "create_refresh_session";
    await createRefreshSession(user, response);

    response.status(201).json({
      success: true,
      data,
    });
  } catch (error) {
    if (!(error instanceof ApiError) && error?.code !== 11000) {
      logAuthFailure("customer_register", stage, error);
    }
    throw error;
  }
});

export const login = asyncHandler(async (request, response) => {
  let stage = "lookup_user";
  try {
    const identifier = request.body.identifier.toLowerCase();
    const isEmail = identifier.includes("@");
    const query = isEmail
      ? { email: identifier }
      : { phone: normalizePhone(identifier) };

    const user = await User.findOne(query).select("+password");
    const passwordMatches = await passwordMatchesRole(
      user,
      request.body.password,
      "user"
    );
    if (!passwordMatches || user.status !== "active") {
      throw new ApiError(
        401,
        "Invalid login details. If you don't have an account, please sign up."
      );
    }
    stage = "verify_password";
    const data = authData(user);

    stage = "create_refresh_session";
    await createRefreshSession(user, response);

    response.json({
      success: true,
      data,
    });
  } catch (error) {
    if (!(error instanceof ApiError) && error?.code !== 11000) {
      logAuthFailure("customer_login", stage, error);
    }
    throw error;
  }
});

export const adminLogin = asyncHandler(async (request, response) => {
  let stage = "lookup_admin";
  try {
    const identifier = request.body.identifier.toLowerCase();
    const isEmail = identifier.includes("@");
    const query = isEmail
      ? { email: identifier }
      : { phone: normalizePhone(identifier) };

    const user = await User.findOne(query).select("+password");
    const passwordMatches = await passwordMatchesRole(
      user,
      request.body.password,
      "admin"
    );
    if (!passwordMatches || user.status !== "active") {
      throw new ApiError(401, "Invalid administrator credentials.");
    }
    stage = "verify_password";
    const data = authData(user);

    stage = "create_refresh_session";
    await createRefreshSession(user, response);

    response.json({
      success: true,
      data,
    });
  } catch (error) {
    if (!(error instanceof ApiError) && error?.code !== 11000) {
      logAuthFailure("admin_login", stage, error);
    }
    throw error;
  }
});

export const changeAdminPassword = asyncHandler(async (request, response) => {
  const admin = await User.findOne({
    _id: request.user._id,
    role: "admin",
  }).select("+password");
  if (!admin) {
    throw new ApiError(404, "Administrator not found.");
  }
  if (!(await admin.comparePassword(request.body.currentPassword))) {
    throw new ApiError(401, "Current password is incorrect.");
  }
  if (await admin.comparePassword(request.body.newPassword)) {
    throw new ApiError(400, "Choose a new password different from the current password.");
  }

  const revokedAt = new Date();
  await RefreshToken.updateMany(
    { user: admin._id, revokedAt: null },
    { $set: { revokedAt } }
  );
  await TokenBlacklist.create({
    jti: request.auth.jti,
    expiresAt: new Date(request.auth.exp * 1000),
  });
  admin.password = request.body.newPassword;
  await admin.save();

  clearRefreshCookie(response, "admin");
  response.clearCookie(LEGACY_REFRESH_COOKIE_NAME, refreshCookieOptions());
  response.json({
    success: true,
    data: { passwordChanged: true },
  });
});

async function refreshSession(request, response, expectedRole) {
  let stage = "read_refresh_cookie";
  try {
    const token = expectedRole
      ? request.cookies?.[REFRESH_COOKIE_NAMES[expectedRole]] ||
        request.cookies?.[LEGACY_REFRESH_COOKIE_NAME]
      : request.cookies?.[REFRESH_COOKIE_NAMES.admin] ||
        request.cookies?.[REFRESH_COOKIE_NAMES.user] ||
        request.cookies?.[LEGACY_REFRESH_COOKIE_NAME];
    if (!token) {
      throw new ApiError(401, "A refresh session is required.");
    }

    stage = "verify_refresh_token";
    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch (error) {
      clearInvalidRefreshCookies(response, expectedRole);
      if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError"
      ) {
        throw new ApiError(401, "Invalid refresh session.");
      }
      throw error;
    }
    if (
      !payload.sub ||
      !payload.jti ||
      payload.type !== "refresh" ||
      (expectedRole && payload.role !== expectedRole)
    ) {
      clearInvalidRefreshCookies(response, expectedRole);
      throw new ApiError(401, "Invalid refresh session.");
    }

    stage = "rotate_refresh_session";
    const session = await RefreshToken.findOneAndUpdate(
      {
        jti: payload.jti,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { revokedAt: new Date() } },
      { returnDocument: "before" }
    );
    if (!session) {
      clearInvalidRefreshCookies(response, expectedRole);
      throw new ApiError(401, "Refresh session has expired or was revoked.");
    }

    const user = await User.findById(payload.sub);
    if (
      !user ||
      user.status !== "active" ||
      user.role !== payload.role ||
      (expectedRole && user.role !== expectedRole)
    ) {
      clearInvalidRefreshCookies(response, expectedRole);
      throw new ApiError(401, "Account is unavailable.");
    }
    const data = authData(user);
    await createRefreshSession(user, response);

    response.json({
      success: true,
      data,
    });
  } catch (error) {
    if (!(error instanceof ApiError) && error?.code !== 11000) {
      logAuthFailure(
        expectedRole ? `${expectedRole}_refresh` : "refresh",
        stage,
        error
      );
    }
    throw error;
  }
}

export const refresh = asyncHandler((request, response) =>
  refreshSession(request, response)
);

export const refreshAdmin = asyncHandler((request, response) =>
  refreshSession(request, response, "admin")
);

export const refreshUser = asyncHandler((request, response) =>
  refreshSession(request, response, "user")
);

export const me = asyncHandler(async (request, response) => {
  response.json({
    success: true,
    data: responseUser(request.user),
  });
});

async function endSession(request, response, expectedRole) {
  if (expectedRole && request.user && request.user.role !== expectedRole) {
    throw new ApiError(403, "This session belongs to another account type.");
  }
  if (request.auth && (!expectedRole || request.auth.role === expectedRole)) {
    await TokenBlacklist.create({
      jti: request.auth.jti,
      expiresAt: new Date(request.auth.exp * 1000),
    });
  }

  const cookieNames = expectedRole
    ? [REFRESH_COOKIE_NAMES[expectedRole], LEGACY_REFRESH_COOKIE_NAME]
    : [
        REFRESH_COOKIE_NAMES.admin,
        REFRESH_COOKIE_NAMES.user,
        LEGACY_REFRESH_COOKIE_NAME,
      ];
  for (const cookieName of cookieNames) {
    const refreshToken = request.cookies?.[cookieName];
    if (!refreshToken) continue;
    try {
      const payload = verifyRefreshToken(refreshToken);
      if (payload.jti && (!expectedRole || payload.role === expectedRole)) {
        await RefreshToken.updateOne(
          { jti: payload.jti },
          { $set: { revokedAt: new Date() } }
        );
      }
    } catch (error) {
      if (
        error.name !== "JsonWebTokenError" &&
        error.name !== "TokenExpiredError"
      ) {
        throw error;
      }
    }
  }

  if (expectedRole) {
    clearRefreshCookie(response, expectedRole);
    response.clearCookie(LEGACY_REFRESH_COOKIE_NAME, refreshCookieOptions());
  } else {
    clearRefreshCookie(response);
  }

  response.json({
    success: true,
    data: { loggedOut: true },
  });
}

export const logout = asyncHandler((request, response) =>
  endSession(request, response)
);

export const logoutAdmin = asyncHandler((request, response) =>
  endSession(request, response, "admin")
);

export const logoutUser = asyncHandler((request, response) =>
  endSession(request, response, "user")
);
