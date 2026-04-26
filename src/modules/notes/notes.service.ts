import { Note } from "@prisma/client";
import { prisma } from "../../prisma/client";
import { HttpError } from "../../utils/httpError";
import { decryptText, encryptText, parseSerializedCipher, serializeCipher } from "../../utils/crypto";
import { CreateNoteInput, UpdateNoteInput } from "./notes.schema";

interface IvBundle {
  titleIv: string;
  contentIv: string;
}

interface DecryptedNote {
  id: string;
  title: string;
  content: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

const parseIvBundle = (rawIv: string): IvBundle => {
  const parsed: unknown = JSON.parse(rawIv);

  if (
    typeof parsed === "object" &&
    parsed !== null &&
    "titleIv" in parsed &&
    "contentIv" in parsed &&
    typeof parsed.titleIv === "string" &&
    typeof parsed.contentIv === "string"
  ) {
    return {
      titleIv: parsed.titleIv,
      contentIv: parsed.contentIv
    };
  }

  throw new Error("Invalid IV format");
};

const encryptNoteFields = (title: string, content: string): { title: string; content: string; iv: string } => {
  const titleEncrypted = encryptText(title);
  const contentEncrypted = encryptText(content);

  return {
    title: serializeCipher({
      ciphertext: titleEncrypted.ciphertext,
      authTag: titleEncrypted.authTag
    }),
    content: serializeCipher({
      ciphertext: contentEncrypted.ciphertext,
      authTag: contentEncrypted.authTag
    }),
    iv: JSON.stringify({
      titleIv: titleEncrypted.iv,
      contentIv: contentEncrypted.iv
    })
  };
};

const decryptNote = (note: Note): DecryptedNote => {
  const ivBundle = parseIvBundle(note.iv);
  const titleCipher = parseSerializedCipher(note.title);
  const contentCipher = parseSerializedCipher(note.content);

  return {
    id: note.id,
    title: decryptText({
      iv: ivBundle.titleIv,
      ciphertext: titleCipher.ciphertext,
      authTag: titleCipher.authTag
    }),
    content: decryptText({
      iv: ivBundle.contentIv,
      ciphertext: contentCipher.ciphertext,
      authTag: contentCipher.authTag
    }),
    userId: note.userId,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };
};

const assertNoteOwnership = async (noteId: string, userId: string): Promise<Note> => {
  const note = await prisma.note.findUnique({ where: { id: noteId } });

  if (!note) {
    throw new HttpError(404, "Note not found");
  }

  if (note.userId !== userId) {
    throw new HttpError(403, "Forbidden");
  }

  return note;
};

export const listNotesForUser = async (userId: string): Promise<DecryptedNote[]> => {
  const notes = await prisma.note.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" }
  });

  return notes.map((note) => decryptNote(note));
};

export const createNoteForUser = async (userId: string, input: CreateNoteInput): Promise<DecryptedNote> => {
  const encrypted = encryptNoteFields(input.title, input.content);

  const created = await prisma.note.create({
    data: {
      title: encrypted.title,
      content: encrypted.content,
      iv: encrypted.iv,
      userId
    }
  });

  return decryptNote(created);
};

export const getNoteForUser = async (noteId: string, userId: string): Promise<DecryptedNote> => {
  const note = await assertNoteOwnership(noteId, userId);
  return decryptNote(note);
};

export const updateNoteForUser = async (
  noteId: string,
  userId: string,
  input: UpdateNoteInput
): Promise<DecryptedNote> => {
  const existing = await assertNoteOwnership(noteId, userId);
  const decryptedExisting = decryptNote(existing);

  const nextTitle = input.title ?? decryptedExisting.title;
  const nextContent = input.content ?? decryptedExisting.content;
  const encrypted = encryptNoteFields(nextTitle, nextContent);

  const updated = await prisma.note.update({
    where: { id: noteId },
    data: {
      title: encrypted.title,
      content: encrypted.content,
      iv: encrypted.iv
    }
  });

  return decryptNote(updated);
};

export const deleteNoteForUser = async (noteId: string, userId: string): Promise<void> => {
  await assertNoteOwnership(noteId, userId);
  await prisma.note.delete({ where: { id: noteId } });
};
