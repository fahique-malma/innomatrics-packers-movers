import User from "../models/User.js";
import TokenBlacklist from "../models/TokenBlacklist.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { verifyToken } from "../utils/tokens.js";

function readBearerToken(request) {
  const header = request.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication required.");
  }
  return header.slice(7).trim();
}

async function authenticateRequest(request) {
  const token = readBearerToken(request);
  const payload = verifyToken(token);
  if (!payload.sub || !payload.jti || payload.type !== "access") {
    throw new ApiError(401, "Invalid authentication token.");
  }

  const revoked = await TokenBlacklist.exists({ jti: payload.jti });
  if (revoked) {
    throw new ApiError(401, "Authentication token has been revoked.");
  }

  const user = await User.findById(payload.sub);
  if (!user || user.status !== "active") {
    throw new ApiError(401, "Account is unavailable.");
  }

  request.user = user;
  request.auth = payload;
}

export const authenticate = asyncHandler(async (request, _response, next) => {
  await authenticateRequest(request);
  next();
});

export const optionalAuthenticate = asyncHandler(
  async (request, _response, next) => {
    if (!request.headers.authorization) {
      next();
      return;
    }
    await authenticateRequest(request);
    next();
  }
);
