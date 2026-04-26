import { NextFunction, Request, Response } from "express";
import { ZodTypeAny } from "zod";
import { THREAT_REASONS } from "./threatLogger";

export const validate = <TSchema extends ZodTypeAny>(schema: TSchema) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const body = req.body ?? {};
    const result = schema.safeParse(body);

    if (!result.success) {
      if (req.path.startsWith("/auth") || req.originalUrl.startsWith("/auth")) {
        try {
          await req.logThreat(THREAT_REASONS.ZOD_VALIDATION_FAILURE);
        } catch (error: unknown) {
          console.error("Threat logging failed", error);
        }
      }

      res.status(400).json({ errors: result.error.flatten() });
      return;
    }

    req.body = result.data;
    next();
  };
};
