import { useState } from "react";
import { FlatList, Text, View } from "react-native";
import { router } from "expo-router";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { and, desc, eq, gt, isNull, like, lte, or, sql } from "drizzle-orm";
import { db } from "../../src/db/client";
import { vocabEntries } from "../../src/db/schema";
import { ActionButton, Card, Empty, Field, Muted, Tile, Title, colors } from "../../src/components/ui";
import { useI18n } from "../../src/lib/i18n";
import { whenText } from "../../src/lib/time";

type Filter = "pending" | "learning" | "known" | "all";

export default function Vocab() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("pending");

  const term = `%${q.trim()}%`;
  const { data } = useLiveQuery(
    db.select().from(vocabEntries)
      .where(and(
        isNull(vocabEntries.deletedAt),
        filter === "pending" ? eq(vocabEntries.lookupStatus, "pending") : undefined,
        filter === "learning" ? and(eq(vocabEntries.lookupStatus, "done"), or(eq(vocabEntries.status, "new"), eq(vocabEntries.status, "learning"))) : undefined,
        filter === "known" ? eq(vocabEntries.status, "known") : undefined,
        q.trim() ? or(like(vocabEntries.term, term), like(vocabEntries.meaningEs, term), like(vocabEntries.contextSentence, term)) : undefined,
      ))
      .orderBy(desc(vocabEntries.createdAt)),
    [q, filter],
  );
  const { data: due } = useLiveQuery(
    db.select({ n: sql<number>`count(*)` }).from(vocabEntries)
      .where(and(isNull(vocabEntries.deletedAt), eq(vocabEntries.lookupStatus, "done"), lte(vocabEntries.dueAt, Date.now()))),
  );
  const { data: pending } = useLiveQuery(
    db.select({ n: sql<number>`count(*)` }).from(vocabEntries)
      .where(and(isNull(vocabEntries.deletedAt), eq(vocabEntries.lookupStatus, "pending"))),
  );
  const { data: next } = useLiveQuery(
    db.select({ at: sql<number | null>`min(${vocabEntries.dueAt})` }).from(vocabEntries)
      .where(and(isNull(vocabEntries.deletedAt), eq(vocabEntries.lookupStatus, "done"), gt(vocabEntries.dueAt, Date.now()))),
  );
  const { data: counts } = useLiveQuery(
    db.select({
      pending: sql<number>`coalesce(sum(case when ${vocabEntries.lookupStatus} = 'pending' then 1 else 0 end), 0)`,
      learning: sql<number>`coalesce(sum(case when ${vocabEntries.lookupStatus} = 'done' and ${vocabEntries.status} in ('new','learning') then 1 else 0 end), 0)`,
      known: sql<number>`coalesce(sum(case when ${vocabEntries.status} = 'known' then 1 else 0 end), 0)`,
      total: sql<number>`count(*)`,
    }).from(vocabEntries).where(isNull(vocabEntries.deletedAt)),
  );
  const c = counts[0] ?? { pending: 0, learning: 0, known: 0, total: 0 };
  const dueN = due[0]?.n ?? 0;
  const pendingN = pending[0]?.n ?? 0;
  const nextAt = next[0]?.at ?? null;

  // Explica por qué "Repasar" está activo o apagado
  const hint = dueN > 0 ? t("vocab.hintDue", { n: dueN })
    : nextAt ? t("vocab.hintNext", { when: whenText(nextAt, t) })
    : pendingN > 0 ? t("vocab.hintPending", { n: pendingN })
    : t("vocab.hintNone");
  const filters: Filter[] = ["pending", "learning", "known", "all"];

  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <Title>{t("vocab.title")}</Title>
      <Field placeholder={t("vocab.search")} value={q} onChangeText={setQ} />
      {/* Filtros con contador */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {filters.map((f) => (
          <Tile key={f} count={c[f === "all" ? "total" : f]} label={t(`vocab.f.${f}` as any)}
            active={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>
      <FlatList
        data={data} keyExtractor={(v) => v.id} contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
        ListEmptyComponent={<Empty text={filter === "pending" ? t("vocab.emptyPending") : t("vocab.emptyOther")} />}
        renderItem={({ item }) => (
          <Card onPress={() => router.push({ pathname: "/vocab-detail", params: { id: item.id } })}
            style={{ backgroundColor: item.status === "known" ? colors.skySoft : colors.card }}>
            <Text style={{ fontWeight: "700", fontSize: 17, color: colors.ink }}>{item.term}</Text>
            {item.meaningEs ? <Text style={{ color: colors.ink }}>{item.meaningEs}</Text> : <Muted>{t("vocab.tapToComplete")}</Muted>}
            <Muted>{t(`tt.${item.termType}` as any)} · {t(`vstatus.${item.status}` as any)}</Muted>
          </Card>
        )}
      />
      <Muted style={{ textAlign: "center" }}>{hint}</Muted>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <ActionButton icon="add-circle-outline" label={t("vocab.addShort")} color={colors.ink} onPress={() => router.push("/add-vocab")} />
        <ActionButton icon="flash" label={t("vocab.reviewShort")} badge={dueN} color={colors.wine} disabled={dueN === 0} onPress={() => router.push("/review")} />
      </View>
    </View>
  );
}
