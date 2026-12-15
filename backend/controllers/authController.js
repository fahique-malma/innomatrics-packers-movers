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
    path: "/api/auth",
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

export const register = asyncHandler(async (request, response) => {
  const email = request.body.email.toLowerCase();
  const phone = normalizePhone(request.body.phone);
  await ensureUniqueIdentity(email, phone);

  const user = await User.create({
    name: request.body.name,
    email,
    phone,
    password: request.body.password,
    role: "user",
  });

  await createRefreshSession(user, response);

  response.status(201).json({
    success: true,
    data: authData(user),
  });
});

export const login = asyncHandler(async (request, response) => {
  const identifier = request.body.identifier.toLowerCase();
  const isEmail = identifier.includes("@");
  const query = isEmail
    ? { email: identifier }
    : { phone: normalizePhone(identifier) };

  const user = await User.findOne(query).select("+password");
  if (!user || user.role !== "user") {
    throw new ApiError(401, "Invalid credentials.");
  }
  if (user.status !== "active") {
    throw new ApiError(403, "This account is inactive.");
  }
  if (!(await user.comparePassword(request.body.password))) {
    throw new ApiError(401, "Invalid credentials.");
  }

  await createRefreshSession(user, response);

  response.json({
    success: true,
    data: authData(user),
  });
});

export const adminLogin = asyncHandler(async (request, response) => {
  const identifier = request.body.identifier.toLowerCase();
  const isEmail = identifier.includes("@");
  const query = isEmail
    ? { email: identifier }
    : { phone: normalizePhone(identifier) };

  const user = await User.findOne(query).select("+password");
  if (!user || user.role !== "admin") {
    throw new ApiError(401, "Invalid administrator credentials.");
  }
  if (user.status !== "active") {
    throw new ApiError(403, "This administrator account is inactive.");
  }
  if (!(await user.comparePassword(request.body.password))) {
    throw new ApiError(401, "Invalid administrator credentials.");
  }

  await createRefreshSession(user, response);

  response.json({
    success: true,
    data: authData(user),
  });
});

async function refreshSession(request, response, expectedRole) {
  const token =
    request.cookies?.[
      expectedRole ? REFRESH_COOKIE_NAMES[expectedRole] : ""
    ] ||
    request.cookies?.[REFRESH_COOKIE_NAMES.admin] ||
    request.cookies?.[REFRESH_COOKIE_NAMES.user] ||
    request.cookies?.[LEGACY_REFRESH_COOKIE_NAME];
  if (!token) {
    throw new ApiError(401, "A refresh session is required.");
  }

  const payload = verifyRefreshToken(token);
  if (
    !payload.sub ||
    !payload.jti ||
    payload.type !== "refresh" ||
    (expectedRole && payload.role !== expectedRole)
  ) {
    throw new ApiError(401, "Invalid refresh session.");
  }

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
    throw new ApiError(401, "Refresh session has expired or was revoked.");
  }

  const user = await User.findById(payload.sub);
  if (
    !user ||
    user.status !== "active" ||
    user.role !== payload.role ||
    (expectedRole && user.role !== expectedRole)
  ) {
    throw new ApiError(401, "Account is unavailable.");
  }

  await createRefreshSession(user, response);

  response.json({
    success: true,
    data: authData(user),
  });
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
