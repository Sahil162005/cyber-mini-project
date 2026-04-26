import { Request, Response } from "express";
import { HttpError } from "../../utils/httpError";
import { loginUser, logoutUser, refreshUserToken, registerUser } from "./auth.service";
import { LoginInput, LogoutInput, RefreshInput, RegisterInput } from "./auth.schema";

const handleError = (error: unknown, res: Response): void => {
  if (error instanceof HttpError) {
    const status = error.statusCode;

    if (status === 401) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (status === 409) {
      res.status(409).json({ error: error.message });
      return;
    }

    res.status(status).json({ error: error.message });
    return;
  }

  console.error("Unexpected error", error);
  res.status(500).json({ error: "Internal server error" });
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const input = req.body as RegisterInput;
    const user = await registerUser(input);
    res.status(201).json({ user });
  } catch (error: unknown) {
    handleError(error, res);
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const input = req.body as LoginInput;
    const tokens = await loginUser(input, req.ip ?? "unknown");
    res.status(200).json(tokens);
  } catch (error: unknown) {
    handleError(error, res);
  }
};

export const refresh = async (req: Request, res: Response): Promise<void> => {
  try {
    const input = req.body as RefreshInput;
    const tokens = await refreshUserToken(input.refreshToken, req.ip ?? "unknown");
    res.status(200).json(tokens);
  } catch (error: unknown) {
    handleError(error, res);
  }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    const input = req.body as LogoutInput;
    await logoutUser(input.refreshToken, req.ip ?? "unknown");
    res.status(200).json({ message: "Logged out" });
  } catch (error: unknown) {
    handleError(error, res);
  }
};
