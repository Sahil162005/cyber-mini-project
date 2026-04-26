import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emptyBodySchema } from "../notes/notes.schema";
import { getStats, listThreats } from "./dashboard.controller";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get("/threats", validate(emptyBodySchema), listThreats);
dashboardRouter.get("/stats", validate(emptyBodySchema), getStats);
