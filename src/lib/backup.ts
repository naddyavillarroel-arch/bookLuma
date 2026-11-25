// Respaldo y restauración. Un solo archivo .json con los datos y las fotos de los libros (en base64).
// - Crear: lee todo lo que NO está borrado, arma el archivo y abre el menú de compartir del teléfono.
// - Restaurar: COMBINA con lo que ya hay (nunca borra). Si un registro existe en ambos lados, gana el más reciente.
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import { eq, isNull } from "drizzle-orm";
import { db } from "../db/client";
import { books, noteTags, notes, tags, userBooks, vocabEntries, vocabTags } from "../db/schema";
import { setSetting } from "../db/repo";
import { uuidv7 } from "./id";
import brand from "../../brand.json";

const FORMAT = "lectura-backup";
const VERSION = 1;

type Rows = Record<string, any>[];

export type BackupFile = {
  format: typeof FORMAT;
  version: number;
  exportedAt: number;
  tables: {
    books: Rows; userBooks: Rows; tags: Rows; notes: Rows; noteTags: Rows; vocabEntries: Rows; vocabTags: Rows;
  };
  photos: Record<string, string>; // id del libro -> foto en base64
};

export type BackupSummary = { books: number; notes: number; words: number; photos: number };

export class BackupError extends Error {
  code: "invalid" | "tooNew" | "noShare";
  constructor(code: "invalid" | "tooNew" | "noShare") { super(code); this.name = "BackupError"; this.code = code; }
}
export const backupErrorCode = (e: unknown) => ((e as Error)?.name === "BackupError" ? (e as BackupError).code : null);

export function summarize(b: BackupFile): BackupSummary {
  return {
    books: b.tables.books?.length ?? 0, notes: b.tables.notes?.length ?? 0,
    words: b.tables.vocabEntries?.length ?? 0, photos: Object.keys(b.photos ?? {}).length,
  };
}

const slug = () => brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const stamp = () => new Date().toISOString().slice(0, 10);

/* ---------------- Crear ---------------- */

export async function createBackup(shareTitle: string): Promise<BackupSummary> {
  if (!(await Sharing.isAvailableAsync())) throw new BackupError("noShare");

  const [bookRows, userBookRows, tagRows, noteRows, noteTagRows, vocabRows, vocabTagRows] = await Promise.all([
    db.select().from(books).where(isNull(books.deletedAt)),
    db.select().from(userBooks).where(isNull(userBooks.deletedAt)),
    db.select().from(tags).where(isNull(tags.deletedAt)),
    db.select().from(notes).where(isNull(notes.deletedAt)),
    db.select().from(noteTags).where(isNull(noteTags.deletedAt)),
    db.select().from(vocabEntries).where(isNull(vocabEntries.deletedAt)),
    db.select().from(vocabTags).where(isNull(vocabTags.deletedAt)),
  ]);

  const photos: Record<string, string> = {};
  for (const b of bookRows) {
    if (!b.coverLocalPath) continue;
    try {
      const info = await FileSystem.getInfoAsync(b.coverLocalPath);
      if (info.exists) photos[b.id] = await FileSystem.readAsStringAsync(b.coverLocalPath, { encoding: FileSystem.EncodingType.Base64 });
    } catch { /* si una foto no se puede leer, el resto del respaldo sigue */ }
  }

  const backup: BackupFile = {
    format: FORMAT, version: VERSION, exportedAt: Date.now(),
    tables: {
      books: bookRows.map((b) => ({ ...b, coverLocalPath: null })), // la ruta es local; la foto va en `photos`
      userBooks: userBookRows, tags: tagRows, notes: noteRows, noteTags: noteTagRows,
      vocabEntries: vocabRows, vocabTags: vocabTagRows,
    },
    photos,
  };

  const uri = `${FileSystem.cacheDirectory}${slug()}-backup-${stamp()}.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(backup));
  await Sharing.shareAsync(uri, { mimeType: "application/json", dialogTitle: shareTitle, UTI: "public.json" });
  await setSetting("lastBackupAt", String(Date.now()));
  return summarize(backup);
}

/* ---------------- Restaurar ---------------- */

/** Abre el selector de archivos y valida el respaldo. Devuelve null si la persona canceló. */
export async function pickBackupFile(): Promise<BackupFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;

  let data: any;
  try {
    data = JSON.parse(await FileSystem.readAsStringAsync(res.assets[0].uri));
  } catch {
    throw new BackupError("invalid");
  }
  if (data?.format !== FORMAT || typeof data.tables !== "object" || data.tables === null) throw new BackupError("invalid");
  if (typeof data.version === "number" && data.version > VERSION) throw new BackupError("tooNew");
  return data as BackupFile;
}

export async function restoreBackup(data: BackupFile): Promise<{ added: number; updated: number }> {
  const t = data.tables;
  const dir = `${FileSystem.documentDirectory}covers/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});

  // 1) Fotos primero (fuera de la transacción para mantenerla corta)
  const photoPaths = new Map<string, string>();
  const written: string[] = [];
  for (const [bookId, b64] of Object.entries(data.photos ?? {})) {
    try {
      const dest = `${dir}${uuidv7()}.jpg`;
      await FileSystem.writeAsStringAsync(dest, b64, { encoding: FileSystem.EncodingType.Base64 });
      photoPaths.set(bookId, dest);
      written.push(dest);
    } catch { /* se ignora esa foto */ }
  }

  let added = 0, updated = 0;
  try {
    await db.transaction(async (tx) => {
      // Registros con id: se agregan los nuevos y se actualizan solo los que en el respaldo son más recientes
      const merge = async (table: any, rows: Rows | undefined, prep?: (r: any) => any) => {
        const existing: any[] = await tx.select({ id: table.id, updatedAt: table.updatedAt }).from(table);
        const known = new Map<string, number>(existing.map((r) => [r.id, r.updatedAt]));
        for (const raw of rows ?? []) {
          const row = { ...(prep ? prep(raw) : raw), dirty: true };
          const current = known.get(row.id);
          if (current === undefined) { await tx.insert(table).values(row); added++; }
          else if (row.updatedAt > current) { await tx.update(table).set(row).where(eq(table.id, row.id)); updated++; }
        }
      };
      // Tablas de unión (clave compuesta): solo se agregan los pares que no existen
      const mergePairs = async (table: any, rows: Rows | undefined, a: string, b: string, remapB?: Map<string, string>) => {
        const existing: any[] = await tx.select({ a: table[a], b: table[b] }).from(table);
        const seen = new Set(existing.map((r) => `${r.a}|${r.b}`));
        for (const raw of rows ?? []) {
          const row = { ...raw, [b]: remapB?.get(raw[b]) ?? raw[b], dirty: true };
          const key = `${row[a]}|${row[b]}`;
          if (seen.has(key)) continue;
          await tx.insert(table).values(row); seen.add(key); added++;
        }
      };

      await merge(books, t.books, (r) => {
        const { coverLocalPath: _ignored, ...rest } = r;
        return photoPaths.has(r.id) ? { ...rest, coverLocalPath: photoPaths.get(r.id) } : rest; // sin foto: no se pisa la local
      });
      await merge(userBooks, t.userBooks);

      // Etiquetas: el nombre es único; si ya existe con otro id, se reutiliza la local
      const localTags: any[] = await tx.select().from(tags);
      const byName = new Map(localTags.map((r) => [String(r.name).toLowerCase(), r.id as string]));
      const tagRemap = new Map<string, string>();
      const tagRows: Rows = [];
      for (const r of t.tags ?? []) {
        const localId = byName.get(String(r.name).toLowerCase());
        if (localId && localId !== r.id) tagRemap.set(r.id, localId);
        else tagRows.push(r);
      }
      await merge(tags, tagRows);

      await merge(notes, t.notes);
      await mergePairs(noteTags, t.noteTags, "noteId", "tagId", tagRemap);
      await merge(vocabEntries, t.vocabEntries);
      await mergePairs(vocabTags, t.vocabTags, "vocabId", "tagId", tagRemap);
    });
  } catch (e) {
    for (const p of written) await FileSystem.deleteAsync(p, { idempotent: true }).catch(() => {});
    throw e;
  }

  // Borra las fotos copiadas que al final no quedaron asignadas a ningún libro
  const used = new Set((await db.select({ p: books.coverLocalPath }).from(books)).map((r) => r.p));
  for (const p of written) if (!used.has(p)) await FileSystem.deleteAsync(p, { idempotent: true }).catch(() => {});

  return { added, updated };
}
