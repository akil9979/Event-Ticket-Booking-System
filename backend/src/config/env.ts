import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.string().min(1).optional(),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(1).optional(),
  TEST_JWT_SECRET: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().url().optional(),
});

function validateSecureDatabaseUrl(connectionString: string): string {
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get("sslmode");

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("Database URLs must use the PostgreSQL protocol.");
  }

  if (sslMode !== "require" && sslMode !== "verify-full") {
    throw new Error("Database URLs must enable TLS with sslmode=require or sslmode=verify-full.");
  }

  if (url.searchParams.get("uselibpqcompat") === "true") {
    throw new Error("Database URLs must not enable legacy libpq SSL compatibility mode.");
  }

  return connectionString;
}

export function getEnvironment() {
  return environmentSchema.parse(process.env);
}

export function getDatabaseUrl(): string {
  const environment = getEnvironment();
  const connectionString =
    environment.NODE_ENV === "test" ? environment.TEST_DATABASE_URL : environment.DATABASE_URL;

  if (!connectionString) {
    const variableName = environment.NODE_ENV === "test" ? "TEST_DATABASE_URL" : "DATABASE_URL";
    throw new Error(`${variableName} is required when accessing the database.`);
  }

  if (
    environment.NODE_ENV === "test" &&
    environment.DATABASE_URL &&
    connectionString === environment.DATABASE_URL
  ) {
    throw new Error("TEST_DATABASE_URL must be different from DATABASE_URL.");
  }

  try {
    return validateSecureDatabaseUrl(connectionString);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Database URLs")) {
      throw error;
    }

    throw new Error("The selected database URL is not a valid connection string.");
  }
}

export function getJwtSecret(): string {
  const environment = getEnvironment();
  const secret = environment.NODE_ENV === "test" ? environment.TEST_JWT_SECRET : environment.JWT_SECRET;

  if (!secret) {
    const variableName = environment.NODE_ENV === "test" ? "TEST_JWT_SECRET" : "JWT_SECRET";
    throw new Error(`${variableName} is required when signing or verifying JWTs.`);
  }

  return secret;
}

export function getCorsOrigin(): string | undefined {
  const environment = getEnvironment();

  if (environment.NODE_ENV === "production" && !environment.CORS_ORIGIN) {
    throw new Error("CORS_ORIGIN is required in production.");
  }

  return environment.CORS_ORIGIN;
}

export function validateStartupEnvironment() {
  const environment = getEnvironment();
  getJwtSecret();
  getCorsOrigin();
  return environment;
}
