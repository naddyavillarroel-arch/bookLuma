// Cálculo de tamaños para la tarjeta de cita (en unidades del diseño, tarjeta de 360 de ancho).
// El tamaño de letra baja a medida que la cita es más larga, hasta un mínimo legible.

export const MAX_QUOTE_CHARS = 600;
const MAX_FONT = 34;
const MIN_FONT = 13;
const LINE = 1.38;       // interlineado
const CHAR_W = 0.54;     // ancho medio de un carácter, en "em" (serifa de Android, más ancha que Times)
const WRAP_SLACK = 1.12; // margen por saltos de línea entre palabras

export function clampQuote(text: string) {
  const t = text.trim().replace(/[ \t]+/g, " ");
  return t.length > MAX_QUOTE_CHARS ? t.slice(0, MAX_QUOTE_CHARS - 1).trimEnd() + "…" : t;
}

function linesFor(text: string, size: number, width: number) {
  const perLine = Math.max(8, Math.floor(width / (size * CHAR_W)));
  return text.split("\n").reduce((sum, para) => sum + Math.max(1, Math.ceil((para.length / perLine) * WRAP_SLACK)), 0);
}

export type QuoteFit = { size: number; lineHeight: number; maxLines: number; truncated: boolean };

const maxLinesIn = (availH: number, lineHeight: number) => Math.max(2, Math.floor(availH / lineHeight));

/** Elige el mayor tamaño de letra con el que la cita cabe en `availH`; si ni al mínimo cabe, recorta con "…". */
export function fitQuote(text: string, width: number, availH: number): QuoteFit {
  for (let size = MAX_FONT; size >= MIN_FONT; size--) {
    if (linesFor(text, size, width) * size * LINE <= availH) {
      // maxLines actúa de seguro: si en el teléfono el texto ocupa más líneas de lo estimado, se corta con "…" en vez de pisar el pie
      const lineHeight = Math.round(size * LINE);
      return { size, lineHeight, maxLines: maxLinesIn(availH, lineHeight), truncated: false };
    }
  }
  const lineHeight = Math.round(MIN_FONT * LINE);
  return { size: MIN_FONT, lineHeight, maxLines: maxLinesIn(availH, lineHeight), truncated: true };
}

/** Altura estimada del pie de la tarjeta (libro, comentario y marca). */
export function footerHeight(o: {
  hasBook: boolean; hasAuthorOrPage: boolean; comment: string; showMark: boolean; width: number; compact: boolean; title?: string;
}) {
  let h = 0;
  if (o.hasBook) {
    const titleLines = Math.min(2, Math.max(1, Math.ceil(((o.title?.length ?? 0) * 14 * 0.56) / o.width)));
    h += titleLines * 18 + (o.hasAuthorOrPage ? 16 : 0) + 10;
  }
  if (o.comment) {
    const perLine = Math.floor(o.width / (13 * 0.5));
    const lines = Math.min(o.compact ? 2 : 4, Math.max(1, Math.ceil((o.comment.length / perLine) * 1.1)));
    h += lines * 18 + 14;
  }
  if (o.showMark) h += 28;
  return h;
}
