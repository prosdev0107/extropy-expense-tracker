import type { APIGatewayProxyEventV2 } from "aws-lambda";
import jwt from "jsonwebtoken";

function getJwtSecret(): string {
  return process.env.JWT_SECRET ?? "dev-secret-change-in-production";
}

export interface JwtPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

export function signToken(payload: Omit<JwtPayload, "iat" | "exp">): string {
  return jwt.sign(
    { userId: payload.userId, email: payload.email },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
    return decoded;
  } catch {
    return null;
  }
}

export function getUserIdFromEvent(event: APIGatewayProxyEventV2): string | null {
  const authHeader = event.headers?.authorization ?? event.headers?.Authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  return payload?.userId ?? null;
}

export function parseBody<T>(event: APIGatewayProxyEventV2): T | null {
  const body = event.body;
  if (!body) return null;
  try {
    return (typeof body === "string" ? JSON.parse(body) : body) as T;
  } catch {
    return null;
  }
}
