// schema.sqlite.ts — App móvil (expo-sqlite + drizzle-orm/expo-sqlite)
// Solo capa PERSONAL: funciona 100% offline y sin cuenta.
// Fechas: milisegundos desde epoch (integer). IDs: UUID v7 generados en el cliente.

import { sqliteTable, text, integer, real, primaryKey, index, uniqueIndex } from "drizzle-orm/sqlite-core";

// Campos de sincronización repetidos en cada tabla sincronizable
const sync = {
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  deletedAt: integer("deleted_at"),                 // borrado lógico
  serverUpdatedAt: integer("server_updated_at"),    // lo asigna el servidor (cursor)
  dirty: integer("dirty", { mode: "boolean" }).notNull().default(true), // pendiente de subir
};

/* ---------- Libros ---------- */

export const books = sqliteTable("books", {
  id: text("id").primaryKey(),
  isbn13: text("isbn13"),
  externalId: text("external_id"),                  // Google Books / Open Library
  title: text("title").notNull(),
  authors: text("authors", { mode: "json" }).$type<string[]>(),
  coverUrl: text("cover_url"),
  coverLocalPath: text("cover_local_path"),         // foto tomada con la cámara; solo en este dispositivo, no se sincroniza
  genre: text("genre"),                             // clave de género (ej. "fantasy") o texto libre
  language: text("language"),                       // 'es', 'en'...
  pageCount: integer("page_count"),
  createdBy: text("created_by"),                    // null si viene de una API
  ...sync,
}, (t) => [index("books_isbn_idx").on(t.isbn13)]);

export const userBooks = sqliteTable("user_books", {
  id: text("id").primaryKey(),
  bookId: text("book_id").notNull().references(() => books.id),
  status: text("status", { enum: ["want", "reading", "finished", "abandoned"] }).notNull().default("want"),
  rating: real("rating"),                           // 0.5 – 5
  startedAt: integer("started_at"),
  finishedAt: integer("finished_at"),
  currentPage: integer("current_page"),
  lentTo: text("lent_to"),                          // idea futura: libros prestados
  lentAt: integer("lent_at"),
  ...sync,
}, (t) => [
  uniqueIndex("user_books_book_uq").on(t.bookId),
  index("user_books_status_idx").on(t.status),
]);

/* ---------- Notas ---------- */

export const notes = sqliteTable("notes", {
  id: text("id").primaryKey(),
  userBookId: text("user_book_id").references(() => userBooks.id),
  type: text("type", { enum: ["quote", "idea", "reflection", "fact"] }).notNull().default("quote"),
  content: text("content").notNull(),               // texto (OCR editado o escrito)
  comment: text("comment"),                         // tu comentario personal
  page: integer("page"),
  chapter: text("chapter"),
  isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
  ...sync,
}, (t) => [
  index("notes_book_idx").on(t.userBookId),
  index("notes_type_idx").on(t.type),
  index("notes_updated_idx").on(t.updatedAt),
]);

export const tags = sqliteTable("tags", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ...sync,
}, (t) => [uniqueIndex("tags_name_uq").on(t.name)]);

// Etiquetas aplicables a notas y a vocabulario
export const noteTags = sqliteTable("note_tags", {
  noteId: text("note_id").notNull().references(() => notes.id),
  tagId: text("tag_id").notNull().references(() => tags.id),
  ...sync,
}, (t) => [primaryKey({ columns: [t.noteId, t.tagId] })]);

/* ---------- Vocabulario (lectura en otro idioma) ---------- */

export const vocabEntries = sqliteTable("vocab_entries", {
  id: text("id").primaryKey(),
  userBookId: text("user_book_id").references(() => userBooks.id), // opcional
  term: text("term").notNull(),
  termType: text("term_type", { enum: ["word", "phrase", "idiom", "phrasal_verb"] }).notNull().default("word"),
  lookupStatus: text("lookup_status", { enum: ["pending", "done"] }).notNull().default("pending"),
  meaningEs: text("meaning_es"),
  definitionEn: text("definition_en"),
  partOfSpeech: text("part_of_speech"),
  pronunciation: text("pronunciation"),
  contextSentence: text("context_sentence"),        // oración del libro
  myExample: text("my_example"),
  page: integer("page"),
  status: text("status", { enum: ["new", "learning", "known"] }).notNull().default("new"),
  // Repaso espaciado (SM-2; si cambias a FSRS, ajusta estos campos)
  dueAt: integer("due_at"),
  intervalDays: real("interval_days").notNull().default(0),
  ease: real("ease").notNull().default(2.5),
  repetitions: integer("repetitions").notNull().default(0),
  lapses: integer("lapses").notNull().default(0),
  lastReviewedAt: integer("last_reviewed_at"),
  ...sync,
}, (t) => [
  index("vocab_due_idx").on(t.dueAt),
  index("vocab_status_idx").on(t.status),
  index("vocab_lookup_idx").on(t.lookupStatus),
  index("vocab_term_idx").on(t.term),
]);

export const vocabTags = sqliteTable("vocab_tags", {
  vocabId: text("vocab_id").notNull().references(() => vocabEntries.id),
  tagId: text("tag_id").notNull().references(() => tags.id),
  ...sync,
}, (t) => [primaryKey({ columns: [t.vocabId, t.tagId] })]);

/* ---------- Solo en el dispositivo (NO se sincronizan) ---------- */

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value"),
});

export const syncState = sqliteTable("sync_state", {
  table: text("table").primaryKey(),
  cursor: integer("cursor").notNull().default(0),   // último server_updated_at recibido
  lastSyncAt: integer("last_sync_at"),
});

// Foto original opcional (solo local, nunca sube al servidor)
export const localPhotos = sqliteTable("local_photos", {
  noteId: text("note_id").primaryKey().references(() => notes.id),
  path: text("path").notNull(),
});

/* ---------- Búsqueda de texto completo (FTS5) ----------
   Drizzle no modela tablas virtuales: créalas en una migración SQL manual.

   CREATE VIRTUAL TABLE notes_fts USING fts5(
     content, comment, content='notes', content_rowid='rowid', tokenize='unicode61 remove_diacritics 2'
   );
   CREATE TRIGGER notes_ai AFTER INSERT ON notes BEGIN
     INSERT INTO notes_fts(rowid, content, comment) VALUES (new.rowid, new.content, new.comment);
   END;
   CREATE TRIGGER notes_ad AFTER DELETE ON notes BEGIN
     INSERT INTO notes_fts(notes_fts, rowid, content, comment) VALUES ('delete', old.rowid, old.content, old.comment);
   END;
   CREATE TRIGGER notes_au AFTER UPDATE ON notes BEGIN
     INSERT INTO notes_fts(notes_fts, rowid, content, comment) VALUES ('delete', old.rowid, old.content, old.comment);
     INSERT INTO notes_fts(rowid, content, comment) VALUES (new.rowid, new.content, new.comment);
   END;
   (Haz lo mismo para vocab_entries: term, meaning_es, context_sentence.)
*/
