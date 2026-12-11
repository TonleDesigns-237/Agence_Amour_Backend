import dotenv from "dotenv";

dotenv.config();

type NodeEnvironment = "development" | "test" | "production";
type SecretName = "JWT_SECRET" | "JWT_REFRESH_SECRET";
type ProductionName = "MONGODB_URI" | "FRONTEND_URL" | "DASHBOARD_URL";

function parseNodeEnvironment(value: string | undefined): NodeEnvironment {
  if (!value) return "development";
  if (value === "development" || value === "test" || value === "production") {
    return value;
  }
  throw new Error(`Invalid NODE_ENV: ${value}`);
}

function readOptional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function readSecret(name: SecretName): string {
  const value = readOptional(name);
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  if (Buffer.byteLength(value, "utf8") < 32) {
    throw new Error(`${name} must contain at least 32 bytes.`);
  }
  return value;
}

function readPort(value: string | undefined): number {
  const port = Number(value ?? "4000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT: ${value ?? ""}`);
  }
  return port;
}

const nodeEnv = parseNodeEnvironment(process.env.NODE_ENV);
const jwtSecret = readSecret("JWT_SECRET");
const jwtRefreshSecret = readSecret("JWT_REFRESH_SECRET");

if (jwtSecret === jwtRefreshSecret) {
  throw new Error("JWT_SECRET and JWT_REFRESH_SECRET must be different.");
}

const productionValues: Record<ProductionName, string | undefined> = {
  MONGODB_URI: readOptional("MONGODB_URI"),
  FRONTEND_URL: readOptional("FRONTEND_URL"),
  DASHBOARD_URL: readOptional("DASHBOARD_URL"),
};

if (nodeEnv === "production") {
  for (const [name, value] of Object.entries(productionValues)) {
    if (!value) {
      throw new Error(`Missing required production environment variable: ${name}`);
    }
  }
}

export const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: readPort(process.env.PORT),
  mongoUri:
    productionValues.MONGODB_URI ??
    "mongodb://127.0.0.1:27017/agence-amour",
  frontendUrl: productionValues.FRONTEND_URL,
  dashboardUrl: productionValues.DASHBOARD_URL,
  jwtSecret,
  jwtRefreshSecret,
});