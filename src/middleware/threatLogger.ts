import { NextFunction, Request, Response } from "express";
import { prisma } from "../prisma/client";

export const THREAT_REASONS = {
  LOGIN_FAILED_THRESHOLD: "LOGIN_FAILED_THRESHOLD",
  JWT_VALIDATION_FAILURE: "JWT_VALIDATION_FAILURE",
  RATE_LIMIT_HIT: "RATE_LIMIT_HIT",
  ZOD_VALIDATION_FAILURE: "ZOD_VALIDATION_FAILURE"
} as const;

export type ThreatReason = (typeof THREAT_REASONS)[keyof typeof THREAT_REASONS];

export interface ThreatLogInput {
  ip: string;
  route: string;
  method: string;
  reason: ThreatReason | string;
  userId?: string;
}

export const writeThreatLog = async (input: ThreatLogInput): Promise<void> => {
  await prisma.threatLog.create({
    data: {
      ip: input.ip,
      route: input.route,
      method: input.method,
      reason: input.reason,
      userId: input.userId ?? null
    }
  });
};

export const threatLoggerMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  req.logThreat = async (reason: ThreatReason | string): Promise<void> => {
    await writeThreatLog({
      ip: req.ip ?? "unknown",
      route: req.originalUrl ?? req.path ?? "unknown",
      method: req.method ?? "UNKNOWN",
      reason,
      userId: req.user?.userId
    });
  };

  next();
};

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
      };
      logThreat: (reason: ThreatReason | string) => Promise<void>;
    }
  }
}
