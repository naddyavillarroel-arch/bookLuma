// Todas las escrituras pasan por aquí para marcar updated_at y dirty (preparado para sincronizar).
import { and, eq, isNull } from "drizzle-orm";
import { db } from "./client";
import { books, notes, settings, userBooks, vocabEntries } from "./schema";
import { uuidv7 } from "../lib/id";
import { nextReview, Grade } from "../lib/srs";

export type BookStatus = "want" | "reading" | "finished" | "abandoned";
export type NoteType = "quote" | "idea" | "reflection" | "fact";
export type TermType = "word" | "phrase" | "idiom" | "phrasal_verb";

const base = () => {
  const t = Date.now();
  return { createdAt: t, updatedAt: t, dirty: true };
};
const touch = () => ({ updatedAt: Date.now(), dirty: true });

/* ---------- Libros ---------- */

export async function addBook(input: {
  title: string; author?: string; status: BookStatus; language?: string; pageCount?: number;
  genre?: string | null; coverLocalPath?: string | null;
}) {
  const bookId = uuidv7();
  const userBookId = uuidv7();
  const now = Date.now();
  await db.transaction(async (tx) => {
    await tx.insert(books).values({
      id: bookId, title: input.title.trim(),
      authors: input.author?.trim() ? [input.author.trim()] : null,
      language: input.language ?? null, pageCount: input.pageCount ?? null,
      genre: input.genre?.trim() || null, coverLocalPath: input.coverLocalPath ?? null, ...base(),
    });
    await tx.insert(userBooks).values({
      id: userBookId, bookId, status: input.status,
      startedAt: input.status === "reading" ? now : null,
      finishedAt: input.status === "finished" ? now : null, ...base(),
    });
  });
  return userBookId;
}

export async function setBookStatus(userBookId: string, status: BookStatus) {
  const now = Date.now();
  await db.update(userBooks).set({
    status, ...touch(),
    ...(status === "reading" ? { startedAt: now } : {}),
    ...(status === "finished" ? { finishedAt: now } : {}),
  }).where(eq(userBooks.id, userBookId));
}

export async function setBookCover(bookId: string, coverLocalPath: string | null) {
  await db.update(books).set({ coverLocalPath, ...touch() }).where(eq(books.id, bookId));
}

/** Edita el título y el autor del libro. El autor se guarda como lista: "Ana, Luis" → ["Ana", "Luis"]. */
export async function updateBook(bookId: string, input: { title: string; author?: string }) {
  const author = input.author?.trim();
  await db.update(books).set({
    title: input.title.trim(),
    authors: author ? author.split(/\s*,\s*/).filter(Boolean) : null,
    ...touch(),
  }).where(eq(books.id, bookId));
}

export async function setBookRating(userBookId: string, rating: number | null) {
  await db.update(userBooks).set({ rating, ...touch() }).where(eq(userBooks.id, userBookId));
}

/* ---------- Notas ---------- */

export async function addNote(input: {
  content: string; type: NoteType; userBookId?: string | null; comment?: string; page?: number | null;
}) {
  const id = uuidv7();
  await db.insert(notes).values({
    id, content: input.content.trim(), type: input.type,
    userBookId: input.userBookId ?? null, comment: input.comment?.trim() || null,
    page: input.page ?? null, ...base(),
  });
  return id;
}

export async function toggleFavorite(id: string, current: boolean) {
  await db.update(notes).set({ isFavorite: !current, ...touch() }).where(eq(notes.id, id));
}

export async function deleteNote(id: string) {
  await db.update(notes).set({ deletedAt: Date.now(), ...touch() }).where(eq(notes.id, id));
}

/* ---------- Vocabulario ---------- */

/** Captura rápida: solo la palabra. Queda "pendiente de completar". */
export async function addVocabQuick(term: string, userBookId?: string | null, contextSentence?: string) {
  const id = uuidv7();
  await db.insert(vocabEntries).values({
    id, term: term.trim(), userBookId: userBookId ?? null,
    contextSentence: contextSentence?.trim() || null,
    lookupStatus: "pending", status: "new", dueAt: Date.now(), ...base(),
  });
  return id;
}

export async function completeVocab(id: string, data: {
  term: string; termType: TermType; meaningEs?: string; definitionEn?: string; partOfSpeech?: string;
  pronunciation?: string; contextSentence?: string; myExample?: string; page?: number | null;
}) {
  const done = !!(data.meaningEs?.trim() || data.definitionEn?.trim());
  await db.update(vocabEntries).set({
    term: data.term.trim(), termType: data.termType,
    meaningEs: data.meaningEs?.trim() || null, definitionEn: data.definitionEn?.trim() || null,
    partOfSpeech: data.partOfSpeech?.trim() || null, pronunciation: data.pronunciation?.trim() || null,
    contextSentence: data.contextSentence?.trim() || null, myExample: data.myExample?.trim() || null,
    page: data.page ?? null, lookupStatus: done ? "done" : "pending", ...touch(),
  }).where(eq(vocabEntries.id, id));
}

export async function deleteVocab(id: string) {
  await db.update(vocabEntries).set({ deletedAt: Date.now(), ...touch() }).where(eq(vocabEntries.id, id));
}

export async function reviewVocab(id: string, grade: Grade) {
  const [v] = await db.select().from(vocabEntries)
    .where(and(eq(vocabEntries.id, id), isNull(vocabEntries.deletedAt))).limit(1);
  if (!v) return null;
  const r = nextReview(v, grade);
  await db.update(vocabEntries).set({ ...r, lastReviewedAt: Date.now(), ...touch() }).where(eq(vocabEntries.id, id));
  return { becameKnown: r.status === "known" && v.status !== "known" };
}

/** Cambio manual de estado. "Dominada" la saca del repaso diario por 30 días; volver a "learning" la repasa hoy. */
export async function setVocabStatus(id: string, status: "new" | "learning" | "known") {
  const day = 86_400_000;
  const patch = status === "known"
    ? { status, intervalDays: 30, dueAt: Date.now() + 30 * day }
    : { status, dueAt: Date.now() };
  await db.update(vocabEntries).set({ ...patch, ...touch() }).where(eq(vocabEntries.id, id));
}

export async function setSetting(key: string, value: string) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
