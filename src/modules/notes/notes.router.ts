import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { notesRateLimiter } from "../../middleware/rateLimiter";
import { validate } from "../../middleware/validate";
import { createNote, deleteNote, getNote, listNotes, updateNote } from "./notes.controller";
import { createNoteSchema, emptyBodySchema, updateNoteSchema } from "./notes.schema";

export const notesRouter = Router();

notesRouter.use(requireAuth);
notesRouter.use(notesRateLimiter);

notesRouter.get("/", validate(emptyBodySchema), listNotes);
notesRouter.post("/", validate(createNoteSchema), createNote);
notesRouter.get("/:id", validate(emptyBodySchema), getNote);
notesRouter.patch("/:id", validate(updateNoteSchema), updateNote);
notesRouter.delete("/:id", validate(emptyBodySchema), deleteNote);
