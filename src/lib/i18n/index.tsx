import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { eq } from "drizzle-orm";
import { db } from "../../db/client";
import { settings } from "../../db/schema";
import { es, Key } from "./es";
import { en } from "./en";

export type Lang = "es" | "en";
export type { Key };
type Params = Record<string, string | number>;

const dicts: Record<Lang, Record<Key, string>> = { es, en };

function detectLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith("es") ? "es" : "en";
  } catch {
    return "es";
  }
}

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, params?: Params) => string;
  /** Traduce claves dinámicas como `status.${valor}`; si no existe, devuelve el texto tal cual (útil para géneros escritos a mano) */
  tx: (prefix: string, value: string) => string;
};
const I18nContext = createContext<Ctx>(null as unknown as Ctx);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang | null>(null);

  useEffect(() => {
    db.select().from(settings).where(eq(settings.key, "language")).limit(1)
      .then(([row]) => setLangState(row?.value === "en" || row?.value === "es" ? row.value : detectLang()))
      .catch(() => setLangState(detectLang()));
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    db.insert(settings).values({ key: "language", value: l })
      .onConflictDoUpdate({ target: settings.key, set: { value: l } }).catch(() => {});
  }, []);

  const value = useMemo<Ctx | null>(() => {
    if (!lang) return null;
    const dict = dicts[lang];
    const t = (key: Key, params?: Params) => {
      let s = dict[key] ?? key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
      return s;
    };
    const tx = (prefix: string, value: string) => {
      const k = `${prefix}.${value}` as Key;
      return dict[k] ?? value;
    };
    return { lang, setLang, t, tx };
  }, [lang, setLang]);

  if (!value) return null;
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
