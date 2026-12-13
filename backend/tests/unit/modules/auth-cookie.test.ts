import { describe, expect, it } from "vitest";
import {
  AUTH_COOKIE_MAX_AGE_MS,
  AUTH_COOKIE_NAME,
  getAuthCookieClearOptions,
  getAuthCookieOptions,
} from "../../../src/modules/auth/auth-cookie.js";

describe("authentication cookie options", () => {
  it("uses a host-only, secure production cookie with the JWT lifetime", () => {
    expect(getAuthCookieOptions(true)).toEqual({
      httpOnly: true,
      maxAge: AUTH_COOKIE_MAX_AGE_MS,
      path: "/",
      sameSite: "lax",
      secure: true,
    });
  });

  it("uses the same cookie name and lifetime locally without the Secure flag", () => {
    expect(AUTH_COOKIE_NAME).toBe("evently_auth");
    expect(AUTH_COOKIE_MAX_AGE_MS).toBe(24 * 60 * 60 * 1000);
    expect(getAuthCookieOptions(false).secure).toBe(false);
  });

  it("clears the cookie with the same host-only scope without extending its lifetime", () => {
    expect(getAuthCookieClearOptions(true)).toEqual({
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: true,
    });
  });
});
