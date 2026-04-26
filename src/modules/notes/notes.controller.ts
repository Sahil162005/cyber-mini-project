import { Request, Response } from "express";
import { HttpError } from "../../utils/httpError";
import {
  createNoteForUser,
  deleteNoteForUser,
  getNoteForUser,
  listNotesForUser,
  updateNoteForUser
} from "./notes.service";
import { CreateNoteInput, UpdateNoteInput } from "./notes.schema";

const getUserId = (req: Request): string => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new HttpError(401, "Unauthorized");
  }

  return userId;
};

const getNoteId = (req: Request): string => {
  const noteId = req.params.id;
  if (!noteId) {
    throw new HttpError(400, "Bad request");
  }

  return noteId;
};

const handleError = (error: unknown, res: Response): void => {
  if (error instanceof HttpError) {
    if (error.statusCode === 401) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (error.statusCode === 403) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    if (error.statusCode === 404) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  console.error("Unexpected error", error);
  res.status(500).json({ error: "Internal server error" });
};

export const listNotes = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const notes = await listNotesForUser(userId);
    res.status(200).json({ notes });
  } catch (error: unknown) {
    handleError(error, res);
  }
};

export const createNote = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const input = req.body as CreateNoteInput;
    const note = await createNoteForUser(userId, input);
    res.status(201).json({ note });
  } catch (error: unknown) {
    handleError(error, res);
  }
};

export const getNote = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const note = await getNoteForUser(getNoteId(req), userId);
    res.status(200).json({ note });
  } catch (error: unknown) {
    handleError(error, res);
  }
};

export const updateNote = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const input = req.body as UpdateNoteInput;
    const note = await updateNoteForUser(getNoteId(req), userId, input);
    res.status(200).json({ note });
  } catch (error: unknown) {
    handleError(error, res);
  }
};

export const deleteNote = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    await deleteNoteForUser(getNoteId(req), userId);
    res.status(200).json({ message: "Note deleted" });
  } catch (error: unknown) {
    handleError(error, res);
  }
};
