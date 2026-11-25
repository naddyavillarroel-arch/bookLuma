import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { and, desc, eq, isNull, lte, sql } from "drizzle-orm";
import { db } from "../../src/db/client";
import { books, notes, userBooks, vocabEntries } from "../../src/db/schema";
import { Btn, Card, Muted, Section, colors } from "../../src/components/ui";
import { useI18n } from "../../src/lib/i18n";

export default function Home() {
  const { t, tx } = useI18n();
  const [selected, setSelected] = useState<string | null>(null);

  const { data: reading } = useLiveQuery(
    db.select({ id: userBooks.id, title: books.title, authors: books.authors, page: userBooks.currentPage, cover: books.coverLocalPath })
      .from(userBooks).innerJoin(books, eq(userBooks.bookId, books.id))
      .where(and(eq(userBooks.status, "reading"), isNull(userBooks.deletedAt))),
  );
  const { data: allNotes } = useLiveQuery(
    db.select({ id: notes.id, content: notes.content, type: notes.type, page: notes.page, title: books.title })
      .from(notes).leftJoin(userBooks, eq(notes.userBookId, userBooks.id)).leftJoin(books, eq(userBooks.bookId, books.id))
      .where(isNull(notes.deletedAt)).orderBy(desc(notes.createdAt)),
  );
  const { data: pending } = useLiveQuery(
    db.select({ n: sql<number>`count(*)` }).from(vocabEntries)
      .where(and(isNull(vocabEntries.deletedAt), eq(vocabEntries.lookupStatus, "pending"))),
  );
  const { data: due } = useLiveQuery(
    db.select({ n: sql<number>`count(*)` }).from(vocabEntries)
      .where(and(isNull(vocabEntries.deletedAt), eq(vocabEntries.lookupStatus, "done"), lte(vocabEntries.dueAt, Date.now()))),
  );

  // "Nota del día": una distinta cada día, estable durante el día
  const noteOfDay = useMemo(() => {
    if (!allNotes.length) return null;
    return allNotes[Math.floor(Date.now() / 86_400_000) % allNotes.length];
  }, [allNotes.length]);

  const pendingN = pending[0]?.n ?? 0;
  const dueN = due[0]?.n ?? 0;
  const current = reading.find((b) => b.id === selected) ?? null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
      <Muted style={{ fontSize: 15 }}>{t("home.sub")}</Muted>

      <Section>{t("home.reading")}</Section>
      {reading.length === 0 ? (
        <Card onPress={() => router.push("/add-book")}><Muted>{t("home.noReading")}</Muted></Card>
      ) : (
        <>
          {reading.map((b) => {
            const active = b.id === selected;
            return (
              <Card key={b.id} onPress={() => setSelected(active ? null : b.id)}
                style={{ flexDirection: "row", gap: 12, alignItems: "center",
                  borderColor: active ? colors.accent : colors.border, borderWidth: active ? 2 : 1,
                  backgroundColor: active ? colors.accentSoft : colors.card }}>
                {b.cover ? <Image source={{ uri: b.cover }} style={{ width: 44, height: 66, borderRadius: 6 }} /> : null}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontWeight: "700", fontSize: 16, color: colors.ink }}>{b.title}</Text>
                  <Muted>{b.authors?.join(", ") ?? t("common.unknownAuthor")}{b.page ? ` · ${t("common.page", { n: b.page })}` : ""}</Muted>
                </View>
              </Card>
            );
          })}

          {current ? (
            <View style={{ gap: 10 }}>
              <Muted>{t("home.annotatingIn")}: {current.title}</Muted>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}><Btn kind="sky" label={t("home.addNote")} onPress={() => router.push({ pathname: "/add-note", params: { bookId: current.id } })} /></View>
                <View style={{ flex: 1 }}><Btn kind="wine" label={t("home.addWord")} onPress={() => router.push({ pathname: "/add-vocab", params: { bookId: current.id } })} /></View>
              </View>
              <Btn kind="ghost" label={t("home.openBook")} onPress={() => router.push({ pathname: "/book-detail", params: { id: current.id } })} />
            </View>
          ) : <Muted>{t("home.pickBook")}</Muted>}
        </>
      )}

      <Section color={colors.wineInk}>{t("home.vocabTitle")}</Section>
      <Card onPress={() => router.push("/(tabs)/vocab")} style={{ backgroundColor: colors.wineSoft, borderColor: colors.wine }}>
        <Text style={{ color: colors.wineInk, fontWeight: "600", fontSize: 15 }}>{t("home.vocabLine", { p: pendingN, d: dueN })}</Text>
        {dueN > 0 && <Btn size="sm" kind="wine" label={t("home.reviewNow", { n: dueN })} onPress={() => router.push("/review")} />}
      </Card>

      <Section color={colors.skyInk}>{t("home.noteOfDay")}</Section>
      <Card style={{ backgroundColor: colors.skySoft, borderColor: colors.sky }}>
        {noteOfDay ? (
          <>
            <Text style={{ fontSize: 16, lineHeight: 24, color: colors.ink }}>“{noteOfDay.content}”</Text>
            <Text style={{ color: colors.skyInk, fontSize: 13 }}>
              {tx("type", noteOfDay.type)}{noteOfDay.title ? ` · ${noteOfDay.title}` : ""}{noteOfDay.page ? ` · ${t("common.page", { n: noteOfDay.page })}` : ""}
            </Text>
            <Pressable onPress={() => router.push({ pathname: "/share-card", params: { noteId: noteOfDay.id } })}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 6, backgroundColor: colors.skyStrong, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 }}>
              <Ionicons name="share-social" size={16} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>{t("notes.share")}</Text>
            </Pressable>
          </>
        ) : <Text style={{ color: colors.skyInk }}>{t("home.noteOfDayEmpty")}</Text>}
      </Card>
    </ScrollView>
  );
}
