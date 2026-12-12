import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCorsOrigin } from "../../../src/config/env.js";
import { createCorsMiddleware } from "../../../src/middleware/cors.js";

function createApp() {
  const app = express();
  app.use(createCorsMiddleware("https://evently.example.vercel.app"));
  app.get("/api/health", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  return app;
}

describe("production CORS middleware", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows the configured frontend origin and handles its preflight request", async () => {
    const app = createApp();

    const response = await request(app)
      .options("/api/bookings")
      .set("Origin", "https://evently.example.vercel.app")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization, content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe("https://evently.example.vercel.app");
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
    expect(response.headers["access-control-allow-headers"]).toContain("Authorization");
    expect(response.headers.vary).toContain("Origin");
  });

  it("does not grant cross-origin access to an unconfigured origin", async () => {
    const app = createApp();

    const response = await request(app).get("/api/health").set("Origin", "https://untrusted.example");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("requires an explicit origin in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const originalOrigin = process.env.CORS_ORIGIN;
    delete process.env.CORS_ORIGIN;

    try {
      expect(getCorsOrigin).toThrow("CORS_ORIGIN is required in production.");
    } finally {
      if (originalOrigin === undefined) {
        delete process.env.CORS_ORIGIN;
      } else {
        process.env.CORS_ORIGIN = originalOrigin;
      }
    }
  });
});
