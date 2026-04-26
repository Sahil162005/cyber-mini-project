import crypto from "crypto";
import { env } from "../config/env";

interface EncryptedPayload {
  iv: string;
  ciphertext: string;
  authTag: string;
}

const algorithm = "aes-256-gcm";
const encryptionKey = Buffer.from(env.notesEncryptionKey, "hex");

if (encryptionKey.length !== 32) {
  throw new Error("NOTES_ENCRYPTION_KEY must decode to 32 bytes");
}

export const encryptText = (plainText: string): EncryptedPayload => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(algorithm, encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString("base64"),
    ciphertext: encrypted.toString("base64"),
    authTag: authTag.toString("base64")
  };
};

export const decryptText = (payload: EncryptedPayload): string => {
  const iv = Buffer.from(payload.iv, "base64");
  const encrypted = Buffer.from(payload.ciphertext, "base64");
  const authTag = Buffer.from(payload.authTag, "base64");
  const decipher = crypto.createDecipheriv(algorithm, encryptionKey, iv);

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
};

export const serializeCipher = (payload: Omit<EncryptedPayload, "iv">): string => {
  return JSON.stringify(payload);
};

export const parseSerializedCipher = (value: string): Omit<EncryptedPayload, "iv"> => {
  const parsed: unknown = JSON.parse(value);
  if (
    typeof parsed === "object" &&
    parsed !== null &&
    "ciphertext" in parsed &&
    "authTag" in parsed &&
    typeof parsed.ciphertext === "string" &&
    typeof parsed.authTag === "string"
  ) {
    return {
      ciphertext: parsed.ciphertext,
      authTag: parsed.authTag
    };
  }

  throw new Error("Invalid encrypted field format");
};
