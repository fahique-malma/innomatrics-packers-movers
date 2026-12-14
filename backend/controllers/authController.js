import TokenBlacklist from "../models/TokenBlacklist.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { normalizePhone } from "../utils/normalizers.js";
import { issueToken } from "../utils/tokens.js";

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

  response.status(201).json({
    success: true,
    data: {
      token: issueToken(user),
      user: responseUser(user),
    },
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

  response.json({
    success: true,
    data: {
      token: issueToken(user),
      user: responseUser(user),
    },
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

  response.json({
    success: true,
    data: {
      token: issueToken(user),
      user: responseUser(user),
    },
  });
});

export const me = asyncHandler(async (request, response) => {
  response.json({
    success: true,
    data: responseUser(request.user),
  });
});

export const logout = asyncHandler(async (request, response) => {
  await TokenBlacklist.create({
    jti: request.auth.jti,
    expiresAt: new Date(request.auth.exp * 1000),
  });

  response.json({
    success: true,
    data: { loggedOut: true },
  });
});
