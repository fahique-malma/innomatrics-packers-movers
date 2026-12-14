import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

export function issueToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required.");
  }

  return jwt.sign(
    { role: user.role },
    secret,
    {
      subject: String(user._id),
      jwtid: randomUUID(),
      expiresIn: "7d",
      issuer: "innomatrics-packers-movers",
    }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, {
    issuer: "innomatrics-packers-movers",
  });
}
