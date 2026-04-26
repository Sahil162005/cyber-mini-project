import { Request, Response } from "express";
import { prisma } from "../../prisma/client";
import { THREAT_REASONS } from "../../middleware/threatLogger";

const handleInternalError = (res: Response, error: unknown): void => {
  console.error("Unexpected error", error);
  res.status(500).json({ error: "Internal server error" });
};

export const listThreats = async (_req: Request, res: Response): Promise<void> => {
  try {
    const threats = await prisma.threatLog.findMany({
      orderBy: { timestamp: "desc" },
      take: 100
    });

    res.status(200).json({ threats });
  } catch (error: unknown) {
    handleInternalError(res, error);
  }
};

export const getStats = async (_req: Request, res: Response): Promise<void> => {
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [totalUsers, totalNotes, loginFailures24h, rateLimitHits24h] = await Promise.all([
      prisma.user.count(),
      prisma.note.count(),
      prisma.threatLog.count({
        where: {
          reason: THREAT_REASONS.LOGIN_FAILED_THRESHOLD,
          timestamp: { gte: since }
        }
      }),
      prisma.threatLog.count({
        where: {
          reason: { startsWith: THREAT_REASONS.RATE_LIMIT_HIT },
          timestamp: { gte: since }
        }
      })
    ]);

    res.status(200).json({
      totalUsers,
      totalNotes,
      loginFailures24h,
      rateLimitHits24h
    });
  } catch (error: unknown) {
    handleInternalError(res, error);
  }
};
