import { Router } from "express";
import { validate } from "../../middleware/validate";
import { loginRateLimiter, registerRateLimiter } from "../../middleware/rateLimiter";
import { login, logout, refresh, register } from "./auth.controller";
import { loginSchema, logoutSchema, refreshSchema, registerSchema } from "./auth.schema";

export const authRouter = Router();

authRouter.post("/register", registerRateLimiter, validate(registerSchema), register);
authRouter.post("/login", loginRateLimiter, validate(loginSchema), login);
authRouter.post("/refresh", validate(refreshSchema), refresh);
authRouter.post("/logout", validate(logoutSchema), logout);
