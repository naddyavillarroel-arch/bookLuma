// Sugerencias de significado. Siempre son editables: una palabra puede tener varios sentidos.
// - Definición en inglés: Free Dictionary API (dictionaryapi.dev)
// - Traducción al español: MyMemory (api.mymemory.translated.net), sin clave y con límite diario
// Cada fuente es independiente: si una falla, la otra igual se aplica.

async function getJson(url: string, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export type EnglishInfo = { definition?: string; partOfSpeech?: string; phonetic?: string; example?: string };

export async function lookupEnglish(term: string): Promise<EnglishInfo | null> {
  const data = await getJson(`https://api.dictionaryapi.dev/v2/entries/en/${encodeURIComponent(term.trim().toLowerCase())}`);
  if (!Array.isArray(data) || !data.length) return null;
  const entry = data[0];
  const meaning = entry.meanings?.[0];
  const def = meaning?.definitions?.[0];
  const phonetic = entry.phonetic || entry.phonetics?.find((p: any) => p?.text)?.text;
  return { definition: def?.definition, partOfSpeech: meaning?.partOfSpeech, phonetic, example: def?.example };
}

export async function translateToSpanish(term: string): Promise<string | null> {
  const data = await getJson(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(term.trim())}&langpair=en|es`,
  );
  const text: string | undefined = data?.responseData?.translatedText;
  if (!text || data?.responseStatus !== 200) return null;
  // MyMemory devuelve mensajes de error como texto en mayúsculas
  if (/MYMEMORY WARNING|INVALID|QUERY LENGTH/i.test(text)) return null;
  return text.toLowerCase() === term.trim().toLowerCase() ? null : text;
}
