import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import { and, asc, eq, isNull, lte } from "drizzle-orm";
import { db } from "../src/db/client";
import { vocabEntries } from "../src/db/schema";
import { Btn, Card, Muted, colors } from "../src/components/ui";
import { reviewVocab } from "../src/db/repo";
import { cloze, Grade } from "../src/lib/srs";
import { useI18n } from "../src/lib/i18n";

type Item = typeof vocabEntries.$inferSelect;

export default function Review() {
  const { t } = useI18n();
  const [queue, setQueue] = useState<Item[] | null>(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [banner, setBanner] = useState("");

  useEffect(() => {
    db.select().from(vocabEntries)
      .where(and(isNull(vocabEntries.deletedAt), eq(vocabEntries.lookupStatus, "done"), lte(vocabEntries.dueAt, Date.now())))
      .orderBy(asc(vocabEntries.dueAt)).limit(20).then(setQueue);
  }, []);

  if (!queue) return null;

  if (i >= queue.length) {
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: "center", gap: 16 }}>
        {banner ? <Text style={{ textAlign: "center", color: colors.skyInk, fontWeight: "700" }}>{banner}</Text> : null}
        <Text style={{ fontSize: 28, textAlign: "center" }}>🎉</Text>
        <Text style={{ fontSize: 20, fontWeight: "700", textAlign: "center", color: colors.ink }}>
          {queue.length ? t("review.done", { n: queue.length }) : t("review.none")}
        </Text>
        <Btn label={t("common.back")} onPress={() => router.back()} />
      </View>
    );
  }

  const v = queue[i];
  const prompt = v.contextSentence ? cloze(v.contextSentence, v.term) : v.meaningEs ?? v.definitionEn ?? v.term;

  const grade = async (g: Grade) => {
    const r = await reviewVocab(v.id, g);
    setBanner(r?.becameKnown ? t("review.mastered", { term: v.term }) : "");
    setShown(false);
    setI(i + 1);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Muted>{t("review.of", { i: i + 1, n: queue.length })}</Muted>
      {banner ? <Text style={{ color: colors.skyInk, fontWeight: "700" }}>{banner}</Text> : null}
      <Card style={{ padding: 20, gap: 12, backgroundColor: colors.wineSoft, borderColor: colors.wine }}>
        <Text style={{ fontSize: 18, lineHeight: 27, color: colors.ink }}>{prompt}</Text>
        {shown && (
          <>
            <Text style={{ fontSize: 24, fontWeight: "700", color: colors.accent }}>{v.term}</Text>
            {v.meaningEs ? <Text style={{ color: colors.ink, fontSize: 16 }}>{v.meaningEs}</Text> : null}
            {v.definitionEn ? <Muted>{v.definitionEn}</Muted> : null}
            <Btn label={t("vd.listen")} kind="sky" onPress={() => { Speech.stop(); Speech.speak(v.term, { language: "en-US", rate: 0.9 }); }} />
          </>
        )}
      </Card>

      {!shown ? (
        <Btn label={t("review.show")} onPress={() => setShown(true)} />
      ) : (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}><Btn label={t("review.again")} kind="danger" onPress={() => grade(0)} /></View>
          <View style={{ flex: 1 }}><Btn label={t("review.hard")} kind="ghost" onPress={() => grade(1)} /></View>
          <View style={{ flex: 1 }}><Btn label={t("review.good")} onPress={() => grade(2)} /></View>
          <View style={{ flex: 1 }}><Btn label={t("review.easy")} kind="sky" onPress={() => grade(3)} /></View>
        </View>
      )}
    </ScrollView>
  );
}
