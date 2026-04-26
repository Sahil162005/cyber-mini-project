import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../utils/jwt";
import { HttpError } from "../utils/httpError";
import { THREAT_REASONS } from "./threatLogger";

const getBearerToken = (authorizationHeader: string | undefined): string | null => {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(" ");
  if (scheme !== "Bearer" || !token) {
    return null;
  }

  return token;
};

export const requireAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const token = getBearerToken(req.header("authorization"));

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      userId: payload.sub,
      email: payload.email
    };
    next();
  } catch (error: unknown) {
    try {
      await req.logThreat(THREAT_REASONS.JWT_VALIDATION_FAILURE);
    } catch (logError: unknown) {
      console.error("Threat logging failed", logError);
    }

    if (error instanceof HttpError && error.statusCode === 401) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    res.status(500).json({ error: "Internal server error" });
  }
};
