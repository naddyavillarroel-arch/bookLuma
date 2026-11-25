import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "../../src/db/client";
import { notes, settings, userBooks, vocabEntries } from "../../src/db/schema";
import { Btn, Card, Chip, ChipWrap, Muted, Section, Title, colors } from "../../src/components/ui";
import { useI18n } from "../../src/lib/i18n";
import { backupErrorCode, createBackup, pickBackupFile, restoreBackup, summarize } from "../../src/lib/backup";

function Stat({ value, label, tint, ink }: { value: number; label: string; tint?: string; ink?: string }) {
  return (
    <Card style={{ flex: 1, alignItems: "center", backgroundColor: tint ?? colors.card }}>
      <Text style={{ fontSize: 28, fontWeight: "700", color: ink ?? colors.accent }}>{value}</Text>
      <Muted style={{ textAlign: "center" }}>{label}</Muted>
    </Card>
  );
}

const CardTitle = ({ children }: { children: string }) => (
  <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink, marginBottom: 2 }}>{children}</Text>
);

export default function Profile() {
  const { t, lang, setLang } = useI18n();
  const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
  const [busy, setBusy] = useState<"" | "create" | "restore">("");
  const [msg, setMsg] = useState("");

  const { data: finished } = useLiveQuery(db.select({ n: sql<number>`count(*)` }).from(userBooks)
    .where(and(isNull(userBooks.deletedAt), eq(userBooks.status, "finished"), gte(userBooks.finishedAt, yearStart))));
  const { data: noteCount } = useLiveQuery(db.select({ n: sql<number>`count(*)` }).from(notes).where(isNull(notes.deletedAt)));
  const { data: words } = useLiveQuery(db.select({ n: sql<number>`count(*)` }).from(vocabEntries).where(isNull(vocabEntries.deletedAt)));
  const { data: known } = useLiveQuery(db.select({ n: sql<number>`count(*)` }).from(vocabEntries)
    .where(and(isNull(vocabEntries.deletedAt), eq(vocabEntries.status, "known"))));
  const { data: last } = useLiveQuery(db.select().from(settings).where(eq(settings.key, "lastBackupAt")));

  const lastTs = last[0]?.value ? Number(last[0].value) : null;
  const lastText = lastTs
    ? t("backup.last", { date: new Date(lastTs).toLocaleDateString(lang === "es" ? "es" : "en", { day: "numeric", month: "long", year: "numeric" }) })
    : t("backup.never");

  const errorMessage = (e: unknown) => {
    const code = backupErrorCode(e);
    if (code === "invalid") return t("backup.invalid");
    if (code === "tooNew") return t("backup.tooNew");
    if (code === "noShare") return t("backup.noShare");
    return t("backup.error", { e: String((e as Error)?.message ?? e) });
  };

  const create = async () => {
    setMsg(""); setBusy("create");
    try {
      const r = await createBackup(t("backup.shareTitle"));
      setMsg(t("backup.created", r));
    } catch (e) { setMsg(errorMessage(e)); }
    finally { setBusy(""); }
  };

  const restore = async () => {
    setMsg("");
    try {
      const file = await pickBackupFile();
      if (!file) return;
      const sum = summarize(file);
      Alert.alert(
        t("backup.confirmTitle"),
        t("backup.confirmMsg", { books: sum.books, notes: sum.notes, words: sum.words, photos: sum.photos ? t("backup.photosPart", { n: sum.photos }) : "" }),
        [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t("backup.restoreAction"),
            onPress: async () => {
              setBusy("restore");
              try {
                const r = await restoreBackup(file);
                setMsg(t("backup.done", { a: r.added, u: r.updated }));
              } catch (e) { setMsg(errorMessage(e)); }
              finally { setBusy(""); }
            },
          },
        ],
      );
    } catch (e) { setMsg(errorMessage(e)); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
      <Title>{t("profile.title")}</Title>

      <Section>{t("profile.thisYear")}</Section>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Stat value={finished[0]?.n ?? 0} label={t("profile.finished")} />
        <Stat value={noteCount[0]?.n ?? 0} label={t("profile.notes")} tint={colors.skySoft} ink={colors.skyInk} />
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Stat value={words[0]?.n ?? 0} label={t("profile.words")} tint={colors.wineSoft} ink={colors.wineInk} />
        <Stat value={known[0]?.n ?? 0} label={t("profile.known")} tint={colors.wineSoft} ink={colors.wineInk} />
      </View>

      <Section>{t("profile.settings")}</Section>

      <Card>
        <CardTitle>{t("profile.language")}</CardTitle>
        <ChipWrap>
          <Chip label={t("lang.es")} active={lang === "es"} onPress={() => setLang("es")} />
          <Chip label={t("lang.en")} active={lang === "en"} onPress={() => setLang("en")} />
        </ChipWrap>
      </Card>

      <Card>
        <CardTitle>{t("profile.account")}</CardTitle>
        <Text style={{ color: colors.ink, fontWeight: "600" }}>{t("profile.personalMode")}</Text>
        <Muted>{t("profile.personalModeText")}</Muted>
      </Card>

      <Card style={{ gap: 10 }}>
        <CardTitle>{t("backup.title")}</CardTitle>
        <Muted>{t("backup.help")}</Muted>
        <Muted style={{ fontWeight: "600" }}>{lastText}</Muted>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Btn label={t("backup.create")} onPress={create} disabled={busy !== ""} /></View>
          <View style={{ flex: 1 }}><Btn kind="ghost" label={t("backup.restore")} onPress={restore} disabled={busy !== ""} /></View>
        </View>
        {busy ? (
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <ActivityIndicator color={colors.accent} />
            <Muted>{busy === "create" ? t("backup.working") : t("backup.restoring")}</Muted>
          </View>
        ) : null}
        {msg ? <Muted style={{ color: colors.ink }}>{msg}</Muted> : null}
      </Card>
    </ScrollView>
  );
}
