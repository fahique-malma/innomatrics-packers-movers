import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

function accessSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required.");
  }
  return secret;
}

function refreshSecret() {
  const secret =
    process.env.REFRESH_TOKEN_SECRET ||
    (process.env.NODE_ENV === "test" ? process.env.JWT_SECRET : "");
  if (!secret) {
    throw new Error("REFRESH_TOKEN_SECRET is required.");
  }
  return secret;
}

function validateExpiration(name, secret, expiresIn) {
  try {
    jwt.sign({}, secret, { expiresIn });
  } catch {
    throw new Error(`${name} is invalid.`);
  }
}

export function validateAuthConfiguration() {
  const access = accessSecret();
  const refresh = refreshSecret();
  validateExpiration(
    "JWT_EXPIRES_IN",
    access,
    process.env.JWT_EXPIRES_IN || "15m"
  );
  validateExpiration(
    "REFRESH_TOKEN_EXPIRES_IN",
    refresh,
    process.env.REFRESH_TOKEN_EXPIRES_IN || "7d"
  );
}

export function issueToken(user) {
  return jwt.sign(
    { role: user.role, type: "access" },
    accessSecret(),
    {
      subject: String(user._id),
      jwtid: randomUUID(),
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
      issuer: "innomatrics-packers-movers",
    }
  );
}

export function issueRefreshToken(user) {
  const jti = randomUUID();
  const expiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || "7d";
  const token = jwt.sign(
    { role: user.role, type: "refresh" },
    refreshSecret(),
    {
      subject: String(user._id),
      jwtid: jti,
      expiresIn,
      issuer: "innomatrics-packers-movers",
    }
  );
  const payload = jwt.verify(token, refreshSecret(), {
    issuer: "innomatrics-packers-movers",
  });

  return {
    token,
    jti,
    expiresAt: new Date(payload.exp * 1000),
  };
}

export function verifyToken(token) {
  return jwt.verify(token, accessSecret(), {
    issuer: "innomatrics-packers-movers",
  });
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, refreshSecret(), {
    issuer: "innomatrics-packers-movers",
  });
}
