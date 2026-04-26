import { Request, Response } from "express";
import rateLimit, { RateLimitRequestHandler, ValueDeterminingMiddleware } from "express-rate-limit";
import { THREAT_REASONS } from "./threatLogger";

interface LimiterConfig {
  windowMs: number;
  max: number;
  keyGenerator?: ValueDeterminingMiddleware<string>;
}

const createLimiter = (config: LimiterConfig): RateLimitRequestHandler => {
  return rateLimit({
    windowMs: config.windowMs,
    max: config.max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: config.keyGenerator,
    handler: async (req: Request, res: Response) => {
      try {
        await req.logThreat(`${THREAT_REASONS.RATE_LIMIT_HIT}:${req.baseUrl}${req.path}`);
      } catch (error: unknown) {
        console.error("Threat logging failed", error);
      }

      res.status(429).json({ error: "Too many requests" });
    }
  });
};

export const loginRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5
});

export const registerRateLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10
});

export const notesRateLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: (req: Request): string => {
    return req.user?.userId ?? req.ip ?? "unknown";
  }
});
