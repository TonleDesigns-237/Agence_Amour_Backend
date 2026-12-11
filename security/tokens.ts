import jwt from "jsonwebtoken";
import { env } from "../config/env";

export type ClearanceLevel = 1 | 2 | 3;

export interface AccessTokenClaims {
  id: string;
  clearanceLevel: ClearanceLevel;
  permissions: string[];
}

interface RefreshTokenClaims {
  id: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isClearanceLevel(value: unknown): value is ClearanceLevel {
  return value === 1 || value === 2 || value === 3;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isAccessTokenClaims(value: unknown): value is AccessTokenClaims {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    isClearanceLevel(value.clearanceLevel) &&
    isStringArray(value.permissions)
  );
}

function isRefreshTokenClaims(value: unknown): value is RefreshTokenClaims {
  return isRecord(value) && typeof value.id === "string" && value.id.length > 0;
}

export function signAccessToken(claims: AccessTokenClaims): string {
  return jwt.sign(claims, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: "15m",
  });
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  const decoded = jwt.verify(token, env.jwtSecret, {
    algorithms: ["HS256"],
  });

  if (!isAccessTokenClaims(decoded)) {
    throw new Error("Invalid access token claims.");
  }

  return {
    id: decoded.id,
    clearanceLevel: decoded.clearanceLevel,
    permissions: [...decoded.permissions],
  };
}

export function signRefreshToken(id: string): string {
  return jwt.sign({ id }, env.jwtRefreshSecret, {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}

export function verifyRefreshToken(token: string): RefreshTokenClaims {
  const decoded = jwt.verify(token, env.jwtRefreshSecret, {
    algorithms: ["HS256"],
  });

  if (!isRefreshTokenClaims(decoded)) {
    throw new Error("Invalid refresh token claims.");
  }

  return { id: decoded.id };
}