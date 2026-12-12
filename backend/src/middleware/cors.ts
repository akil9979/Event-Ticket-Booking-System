import type { RequestHandler } from "express";

const allowedMethods = "GET, HEAD, OPTIONS, POST, PUT, PATCH, DELETE";
const allowedHeaders = "Authorization, Content-Type";

export function createCorsMiddleware(allowedOrigin: string | undefined): RequestHandler {
  return (request, response, next) => {
    if (!allowedOrigin || request.headers.origin !== allowedOrigin) {
      next();
      return;
    }

    response.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    response.setHeader("Access-Control-Allow-Methods", allowedMethods);
    response.setHeader("Access-Control-Allow-Headers", allowedHeaders);
    response.vary("Origin");

    if (request.method === "OPTIONS") {
      response.status(204).end();
      return;
    }

    next();
  };
}
