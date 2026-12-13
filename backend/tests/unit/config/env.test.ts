import { afterEach, describe, expect, it, vi } from "vitest";
import { validateStartupEnvironment } from "../../../src/config/env.js";
import { startServer } from "../../../src/server.js";

describe("startup environment validation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("throws when JWT_SECRET is missing in development startup", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("JWT_SECRET", undefined);

    expect(() => validateStartupEnvironment()).toThrow(
      "JWT_SECRET is required when signing or verifying JWTs.",
    );
    expect(() => startServer()).toThrow("JWT_SECRET is required when signing or verifying JWTs.");
  });

  it("throws when TEST_JWT_SECRET is missing in test startup", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("TEST_JWT_SECRET", undefined);

    expect(() => validateStartupEnvironment()).toThrow(
      "TEST_JWT_SECRET is required when signing or verifying JWTs.",
    );
  });

  it("returns validated environment when JWT secret is configured", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("JWT_SECRET", "dev-only-secret-for-unit-test");

    expect(validateStartupEnvironment()).toMatchObject({
      NODE_ENV: "development",
      PORT: expect.any(Number),
    });
  });
});
