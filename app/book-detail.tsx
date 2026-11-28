import { useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../src/db/client";
import { books, notes, userBooks } from "../src/db/schema";
import { Btn, Card, Chip, ChipRow, Field, Muted, Section, Title, colors } from "../src/components/ui";
import { BookStatus, setBookCover, setBookRating, setBookStatus, updateBook } from "../src/db/repo";
import { isCameraDenied, deleteLocalFile, pickBookPhoto } from "../src/lib/media";
import { useI18n } from "../src/lib/i18n";

const STATUSES: BookStatus[] = ["want", "reading", "finished", "abandoned"];

export default function BookDetail() {
  const { t, tx } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState(false);
  const [eTitle, setETitle] = useState("");
  const [eAuthor, setEAuthor] = useState("");

  const { data } = useLiveQuery(
    db.select({
      bookId: books.id, title: books.title, authors: books.authors, genre: books.genre, cover: books.coverLocalPath,
      status: userBooks.status, rating: userBooks.rating,
    }).from(userBooks).innerJoin(books, eq(userBooks.bookId, books.id)).where(eq(userBooks.id, id)),
    [id],
  );
  const { data: bookNotes } = useLiveQuery(
    db.select().from(notes).where(and(eq(notes.userBookId, id), isNull(notes.deletedAt))).orderBy(desc(notes.createdAt)),
    [id],
  );
  const book = data[0];
  if (!book) return null;

  const changePhoto = async () => {
    setMsg("");
    try {
      const path = await pickBookPhoto("camera");
      if (path) { await deleteLocalFile(book.cover); await setBookCover(book.bookId, path); }
    } catch (e) {
      setMsg(isCameraDenied(e) ? t("book.cameraDenied") : String((e as Error)?.message ?? e));
    }
  };
  const startEdit = () => { setETitle(book.title); setEAuthor(book.authors?.join(", ") ?? ""); setEditing(true); };
  const saveEdit = async () => {
    await updateBook(book.bookId, { title: eTitle, author: eAuthor });
    setEditing(false);
  };
  const removePhoto = async () => { await deleteLocalFile(book.cover); await setBookCover(book.bookId, null); };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
      <View style={{ flexDirection: "row", gap: 14 }}>
        {book.cover ? <Image source={{ uri: book.cover }} style={{ width: 100, height: 150, borderRadius: 8 }} /> : null}
        <View style={{ flex: 1, gap: 6 }}>
          {editing ? (
            <>
              <Field label={t("book.title")} value={eTitle} onChangeText={setETitle} autoFocus />
              <Field label={t("book.author")} value={eAuthor} onChangeText={setEAuthor} />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}><Btn kind="ghost" label={t("common.cancel")} onPress={() => setEditing(false)} /></View>
                <View style={{ flex: 1 }}><Btn label={t("common.save")} onPress={saveEdit} disabled={!eTitle.trim()} /></View>
              </View>
            </>
          ) : (
            <>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}><Title>{book.title}</Title></View>
                <Pressable onPress={startEdit} hitSlop={10} accessibilityLabel={t("bookd.edit")}
                  style={{ padding: 7, borderRadius: 8, backgroundColor: colors.wineSoft }}>
                  <Ionicons name="create-outline" size={22} color={colors.wine} />
                </Pressable>
              </View>
              <Muted>{book.authors?.join(", ") ?? t("common.unknownAuthor")}</Muted>
              {book.genre ? <Muted>{tx("genre", book.genre)}</Muted> : null}
            </>
          )}
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Btn kind="ghost" label={book.cover ? t("book.changePhoto") : t("book.takePhoto")} onPress={changePhoto} /></View>
        {book.cover ? <View style={{ flex: 1 }}><Btn kind="danger" label={t("book.removePhoto")} onPress={removePhoto} /></View> : null}
      </View>
      {msg ? <Muted>{msg}</Muted> : null}

      <Section>{t("bookd.status")}</Section>
      <ChipRow>
        {STATUSES.map((k) => <Chip key={k} label={t(`status.${k}` as any)} active={book.status === k} onPress={() => setBookStatus(id, k)} />)}
      </ChipRow>

      <Section>{t("bookd.rating")}</Section>
      <ChipRow>
        {[1, 2, 3, 4, 5].map((n) => (
          <Chip key={n} label={"★".repeat(n)} active={Math.round(book.rating ?? 0) === n}
            onPress={() => setBookRating(id, Math.round(book.rating ?? 0) === n ? null : n)} />
        ))}
      </ChipRow>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Btn kind="sky" label={t("home.addNote")} onPress={() => router.push({ pathname: "/add-note", params: { bookId: id } })} /></View>
        <View style={{ flex: 1 }}><Btn kind="wine" label={t("home.addWord")} onPress={() => router.push({ pathname: "/add-vocab", params: { bookId: id } })} /></View>
      </View>

      <Section>{t("bookd.notes", { n: bookNotes.length })}</Section>
      {bookNotes.map((n) => (
        <Card key={n.id} style={{ backgroundColor: colors.skySoft, borderColor: colors.sky }}>
          <Text style={{ fontSize: 15, lineHeight: 22, color: colors.ink }}>{n.content}</Text>
          <Muted>{t(`type.${n.type}` as any)}{n.page ? ` · ${t("common.page", { n: n.page })}` : ""}</Muted>
        </Card>
      ))}
    </ScrollView>
  );
}
