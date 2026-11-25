// Repaso espaciado simple (variante de SM-2). 0 = Otra vez, 1 = Difícil, 2 = Bien, 3 = Fácil
export type Grade = 0 | 1 | 2 | 3;

type Card = { intervalDays: number; ease: number; repetitions: number; lapses: number };

const DAY = 86_400_000;

export function nextReview(card: Card, grade: Grade, now = Date.now()) {
  let { intervalDays, ease, repetitions, lapses } = card;

  if (grade === 0) {
    repetitions = 0;
    lapses += 1;
    intervalDays = 0;
    ease = Math.max(1.3, ease - 0.2);
    return { intervalDays, ease, repetitions, lapses, dueAt: now + 10 * 60_000, status: "learning" as const };
  }

  repetitions += 1;
  if (repetitions === 1) intervalDays = grade === 3 ? 3 : 1;
  else if (repetitions === 2) intervalDays = grade === 3 ? 6 : 3;
  else intervalDays = Math.round(intervalDays * ease * (grade === 1 ? 0.8 : grade === 3 ? 1.3 : 1));

  if (grade === 1) ease = Math.max(1.3, ease - 0.15);
  if (grade === 3) ease += 0.15;

  const status = repetitions >= 5 && intervalDays >= 21 ? ("known" as const) : ("learning" as const);
  return { intervalDays, ease, repetitions, lapses, dueAt: now + intervalDays * DAY, status };
}

/** Tapa la palabra en la oración: "She was _____ by the news" */
export function cloze(sentence: string, term: string) {
  const safe = term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!safe) return sentence;
  return sentence.replace(new RegExp(safe, "ig"), "_____");
}
