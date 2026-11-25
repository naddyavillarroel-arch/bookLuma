import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { eq } from "drizzle-orm";
import { db } from "../src/db/client";
import { vocabEntries } from "../src/db/schema";
import { Btn, Card, Chip, ChipRow, Field, KeyboardForm, Muted, Section, colors } from "../src/components/ui";
import { completeVocab, deleteVocab, setVocabStatus, TermType } from "../src/db/repo";
import { lookupEnglish, translateToSpanish } from "../src/lib/dictionary";
import { useI18n } from "../src/lib/i18n";

const TERM_TYPES: TermType[] = ["word", "phrase", "idiom", "phrasal_verb"];
const errText = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? String((r.reason as Error)?.message ?? r.reason) : "");

export default function VocabDetail() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loaded, setLoaded] = useState(false);
  const [f, setF] = useState({
    term: "", termType: "word" as TermType, meaningEs: "", definitionEn: "", partOfSpeech: "",
    pronunciation: "", contextSentence: "", myExample: "", page: "",
  });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  // Estado de progreso en vivo (cambia al marcar como dominada o al repasar)
  const { data: live } = useLiveQuery(
    db.select({ status: vocabEntries.status, repetitions: vocabEntries.repetitions, intervalDays: vocabEntries.intervalDays })
      .from(vocabEntries).where(eq(vocabEntries.id, id)),
    [id],
  );
  const progress = live[0];

  useEffect(() => {
    db.select().from(vocabEntries).where(eq(vocabEntries.id, id)).limit(1).then(([v]) => {
      if (!v) return;
      setF({
        term: v.term, termType: v.termType, meaningEs: v.meaningEs ?? "", definitionEn: v.definitionEn ?? "",
        partOfSpeech: v.partOfSpeech ?? "", pronunciation: v.pronunciation ?? "",
        contextSentence: v.contextSentence ?? "", myExample: v.myExample ?? "", page: v.page ? String(v.page) : "",
      });
      setLoaded(true);
    });
  }, [id]);

  const listen = () => {
    const word = f.term.trim();
    if (!word) return;
    setMsg("");
    try {
      Speech.stop();
      setMsg(t("speech.playing"));
      Speech.speak(word, {
        language: "en-US", rate: 0.9,
        onDone: () => setMsg(""), onStopped: () => setMsg(""),
        onError: () => setMsg(t("speech.error")),
      });
    } catch {
      setMsg(t("speech.error"));
    }
  };

  // Definición en inglés + traducción al español. Cada fuente es independiente; solo se rellenan campos vacíos.
  const suggest = async () => {
    const term = f.term.trim();
    if (!term || busy) return;
    setBusy(true);
    setMsg(t("sug.searching"));
    const [en, es] = await Promise.allSettled([lookupEnglish(term), translateToSpanish(term)]);
    setBusy(false);

    if (en.status === "rejected" && es.status === "rejected") {
      setMsg(`${t("sug.offline")} (${errText(en) || errText(es)})`);
      return;
    }
    const enInfo = en.status === "fulfilled" ? en.value : null;
    const esText = es.status === "fulfilled" ? es.value : null;

    setF((p) => ({
      ...p,
      definitionEn: p.definitionEn || enInfo?.definition || "",
      partOfSpeech: p.partOfSpeech || enInfo?.partOfSpeech || "",
      pronunciation: p.pronunciation || enInfo?.phonetic || "",
      meaningEs: p.meaningEs || esText || "",
    }));

    const gotDef = !!enInfo?.definition;
    if (!gotDef && !esText) setMsg(t("sug.none", { term }));
    else if (gotDef && esText) setMsg(t("sug.ok"));
    else setMsg(t("sug.partial", { what: gotDef ? t("sug.def") : t("sug.es") }));
  };

  const save = async () => {
    await completeVocab(id, { ...f, page: f.page ? parseInt(f.page, 10) : null });
    router.back();
  };

  const remove = () =>
    Alert.alert(t("vd.deleteTitle"), t("common.confirmDelete"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: async () => { await deleteVocab(id); router.back(); } },
    ]);

  if (!loaded) return null;
  const isKnown = progress?.status === "known";

  return (
    <KeyboardForm>
      <Field label={t("addv.term")} value={f.term} onChangeText={set("term")} autoCapitalize="none" />
      <ChipRow>
        {TERM_TYPES.map((k) => <Chip key={k} label={t(`tt.${k}` as any)} active={f.termType === k} onPress={() => setF((p) => ({ ...p, termType: k }))} />)}
      </ChipRow>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Btn kind="sky" label={t("vd.listen")} onPress={listen} /></View>
        <View style={{ flex: 1 }}><Btn kind="wine" label={t("vd.suggest")} onPress={suggest} disabled={busy} /></View>
      </View>
      {msg ? <Muted>{msg}</Muted> : null}

      <Field label={t("vd.meaningEs")} value={f.meaningEs} onChangeText={set("meaningEs")} multiline />
      <Field label={t("vd.definitionEn")} value={f.definitionEn} onChangeText={set("definitionEn")} multiline />
      <Field label={t("vd.context")} value={f.contextSentence} onChangeText={set("contextSentence")} multiline />
      <Field label={t("vd.example")} value={f.myExample} onChangeText={set("myExample")} multiline />

      <Section>{t("vd.details")}</Section>
      <Field label={t("vd.pos")} placeholder="noun, verb, adjective…" value={f.partOfSpeech} onChangeText={set("partOfSpeech")} autoCapitalize="none" />
      <Field label={t("vd.pron")} value={f.pronunciation} onChangeText={set("pronunciation")} />
      <Field label={t("vd.page")} keyboardType="number-pad" value={f.page} onChangeText={set("page")} />

      <Section>{t("vd.progress")}</Section>
      <Card style={{ backgroundColor: isKnown ? colors.skySoft : colors.wineSoft, borderColor: isKnown ? colors.sky : colors.wine }}>
        <Muted style={{ color: colors.ink, fontWeight: "700", fontSize: 15 }}>
          {t(`vstatus.${progress?.status ?? "new"}` as any)}
          {progress && progress.repetitions > 0 ? ` · ${progress.repetitions}✓` : ""}
        </Muted>
        <Muted>{t("vd.progressHelp")}</Muted>
        {isKnown
          ? <Btn kind="ghost" label={t("vd.markLearning")} onPress={() => setVocabStatus(id, "learning")} />
          : <Btn kind="sky" label={t("vd.markKnown")} onPress={() => setVocabStatus(id, "known")} />}
        {!f.meaningEs.trim() && !f.definitionEn.trim() ? <Muted>{t("vd.needsMeaning")}</Muted> : null}
      </Card>

      <Btn label={t("common.save")} onPress={save} disabled={!f.term.trim()} />
      <Btn label={t("common.delete")} kind="danger" onPress={remove} />
    </KeyboardForm>
  );
}
