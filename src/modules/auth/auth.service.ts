import bcrypt from "bcrypt";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "../../prisma/client";
import { HttpError } from "../../utils/httpError";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/jwt";
import { LoginInput, RegisterInput } from "./auth.schema";
import { THREAT_REASONS, writeThreatLog } from "../../middleware/threatLogger";

const SALT_ROUNDS = 12;
const refreshTokenTtlMs = 7 * 24 * 60 * 60 * 1000;
const loginFailures = new Map<string, number>();

const refreshExpiryDate = (): Date => new Date(Date.now() + refreshTokenTtlMs);

const issueTokenPair = async (userId: string, email: string) => {
  const accessToken = signAccessToken(userId, email);
  const jti = randomUUID();
  const refreshToken = signRefreshToken(userId, jti);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId,
      expiresAt: refreshExpiryDate(),
      revoked: false
    }
  });

  return {
    accessToken,
    refreshToken
  };
};

const handleFailedLogin = async (email: string, ip: string): Promise<void> => {
  const currentFailures = (loginFailures.get(email) ?? 0) + 1;
  loginFailures.set(email, currentFailures);

  if (currentFailures >= 3) {
    await writeThreatLog({
      ip,
      route: "/auth/login",
      method: "POST",
      reason: THREAT_REASONS.LOGIN_FAILED_THRESHOLD
    });
  }
};

export const registerUser = async (input: RegisterInput): Promise<{ id: string; email: string }> => {
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash
      },
      select: {
        id: true,
        email: true
      }
    });

    return user;
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new HttpError(409, "Email already exists");
    }

    throw error;
  }
};

export const loginUser = async (
  input: LoginInput,
  ip: string
): Promise<{ accessToken: string; refreshToken: string }> => {
  const normalizedEmail = input.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  if (!user) {
    await handleFailedLogin(normalizedEmail, ip);
    throw new HttpError(401, "Invalid credentials");
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);

  if (!isMatch) {
    await handleFailedLogin(normalizedEmail, ip);
    throw new HttpError(401, "Invalid credentials");
  }

  loginFailures.delete(normalizedEmail);

  return issueTokenPair(user.id, user.email);
};

export const refreshUserToken = async (
  token: string,
  ip: string
): Promise<{ accessToken: string; refreshToken: string }> => {
  let payload: { sub: string; jti: string; type: "refresh" };

  try {
    payload = verifyRefreshToken(token);
  } catch (error: unknown) {
    await writeThreatLog({
      ip,
      route: "/auth/refresh",
      method: "POST",
      reason: THREAT_REASONS.JWT_VALIDATION_FAILURE
    });
    throw error;
  }

  const existing = await prisma.refreshToken.findUnique({
    where: { token },
    include: { user: true }
  });

  if (!existing || existing.revoked || existing.userId !== payload.sub || existing.expiresAt < new Date()) {
    throw new HttpError(401, "Invalid refresh token");
  }

  const newJti = randomUUID();
  const newRefreshToken = signRefreshToken(existing.userId, newJti);
  const newAccessToken = signAccessToken(existing.userId, existing.user.email);

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revoked: true }
    }),
    prisma.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: existing.userId,
        expiresAt: refreshExpiryDate(),
        revoked: false
      }
    })
  ]);

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken
  };
};

export const logoutUser = async (token: string, ip: string): Promise<void> => {
  try {
    verifyRefreshToken(token);
  } catch (error: unknown) {
    await writeThreatLog({
      ip,
      route: "/auth/logout",
      method: "POST",
      reason: THREAT_REASONS.JWT_VALIDATION_FAILURE
    });
    throw error;
  }

  await prisma.refreshToken.updateMany({
    where: { token, revoked: false },
    data: { revoked: true }
  });
};
