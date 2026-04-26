import jwt, { JwtPayload, SignOptions, TokenExpiredError } from "jsonwebtoken";
import { env } from "../config/env";
import { HttpError } from "./httpError";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: "refresh";
}

const baseSignOptions: SignOptions = {
  algorithm: "RS256",
  issuer: env.jwtIssuer,
  audience: env.jwtAudience
};

const assertPayload = (decoded: string | JwtPayload, expectedType: "access" | "refresh"): JwtPayload => {
  if (typeof decoded === "string") {
    throw new HttpError(401, "Invalid token payload");
  }

  if (decoded.type !== expectedType) {
    throw new HttpError(401, "Invalid token type");
  }

  return decoded;
};

export const signAccessToken = (userId: string, email: string): string => {
  return jwt.sign({ email, type: "access" }, env.jwtPrivateKey, {
    ...baseSignOptions,
    subject: userId,
    expiresIn: "15m"
  });
};

export const signRefreshToken = (userId: string, jti: string): string => {
  return jwt.sign({ jti, type: "refresh" }, env.jwtPrivateKey, {
    ...baseSignOptions,
    subject: userId,
    expiresIn: "7d"
  });
};

const verifyToken = (token: string, expectedType: "access" | "refresh"): JwtPayload => {
  try {
    const decoded = jwt.verify(token, env.jwtPublicKey, {
      algorithms: ["RS256"],
      issuer: env.jwtIssuer,
      audience: env.jwtAudience
    });

    return assertPayload(decoded, expectedType);
  } catch (error: unknown) {
    if (error instanceof TokenExpiredError) {
      throw new HttpError(401, "Token expired");
    }
    throw new HttpError(401, "Invalid token");
  }
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const decoded = verifyToken(token, "access");
  const subject = decoded.sub;
  const email = decoded.email;

  if (typeof subject !== "string" || typeof email !== "string") {
    throw new HttpError(401, "Invalid access token claims");
  }

  return {
    sub: subject,
    email,
    type: "access"
  };
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  const decoded = verifyToken(token, "refresh");
  const subject = decoded.sub;
  const jti = decoded.jti;

  if (typeof subject !== "string" || typeof jti !== "string") {
    throw new HttpError(401, "Invalid refresh token claims");
  }

  return {
    sub: subject,
    jti,
    type: "refresh"
  };
};
