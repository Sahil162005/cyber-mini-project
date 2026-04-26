import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_PRIVATE_KEY: z.string().min(1, "JWT_PRIVATE_KEY is required"),
  JWT_PUBLIC_KEY: z.string().min(1, "JWT_PUBLIC_KEY is required"),
  NOTES_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "NOTES_ENCRYPTION_KEY must be a 32-byte hex string"),
  ALLOWED_ORIGINS: z.string().min(1, "ALLOWED_ORIGINS is required"),
  PORT: z.coerce.number().int().positive().default(4000)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = JSON.stringify(parsed.error.flatten().fieldErrors, null, 2);
  throw new Error(`Invalid environment variables: ${details}`);
}

const decodePem = (label: string, value: string): string => {
  const decoded = Buffer.from(value, "base64").toString("utf8").trim();
  if (!decoded.includes("-----BEGIN") || !decoded.includes("-----END")) {
    throw new Error(`${label} must be a base64-encoded PEM key`);
  }
  return decoded;
};

const allowedOrigins = parsed.data.ALLOWED_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

if (allowedOrigins.length === 0) {
  throw new Error("ALLOWED_ORIGINS must contain at least one origin");
}

export const env = {
  databaseUrl: parsed.data.DATABASE_URL,
  jwtPrivateKey: decodePem("JWT_PRIVATE_KEY", parsed.data.JWT_PRIVATE_KEY),
  jwtPublicKey: decodePem("JWT_PUBLIC_KEY", parsed.data.JWT_PUBLIC_KEY),
  notesEncryptionKey: parsed.data.NOTES_ENCRYPTION_KEY,
  allowedOrigins,
  port: parsed.data.PORT,
  jwtIssuer: "securevault",
  jwtAudience: "securevault-api"
};
