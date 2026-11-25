import type { Key } from "./i18n/es";

/** Texto relativo para "Próximo repaso": en 20 min / en 3 h / mañana / en 5 días */
export function whenText(ts: number, t: (k: Key, p?: Record<string, string | number>) => string, now = Date.now()) {
  const diff = Math.max(0, ts - now);
  const min = Math.round(diff / 60_000);
  if (min < 60) return t("when.minutes", { n: Math.max(1, min) });
  const h = Math.round(diff / 3_600_000);
  if (h < 24) return t("when.hours", { n: h });
  const days = Math.round(diff / 86_400_000);
  return days <= 1 ? t("when.tomorrow") : t("when.days", { n: days });
}
