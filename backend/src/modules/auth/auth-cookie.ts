import type { CookieOptions } from "express";

export const AUTH_COOKIE_NAME = "evently_auth";
export const AUTH_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function getAuthCookieOptions(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
    path: "/",
    sameSite: "lax",
    secure: isProduction,
  };
}

export function getAuthCookieClearOptions(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: isProduction,
  };
}

export function extractAuthCookie(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) {
    return null;
  }

  for (const cookie of cookieHeader.split(";")) {
    const [name, ...valueParts] = cookie.trim().split("=");
    if (name === AUTH_COOKIE_NAME && valueParts.length > 0) {
      return valueParts.join("=");
    }
  }

  return null;
}
