import { useState } from "react";
import { Alert, FlatList, Pressable, Text, View } from "react-native";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { and, desc, eq, isNull, like, or } from "drizzle-orm";
import { router } from "expo-router";
import { db } from "../../src/db/client";
import { books, notes, userBooks } from "../../src/db/schema";
import { Btn, Card, Empty, Field, Muted, Tile, Title, colors } from "../../src/components/ui";
import { Ionicons } from "@expo/vector-icons";
import { deleteNote, toggleFavorite, NoteType } from "../../src/db/repo";
import { useI18n } from "../../src/lib/i18n";

const TYPES: NoteType[] = ["quote", "idea", "reflection", "fact"];
const TYPE_ICON: Record<NoteType, keyof typeof Ionicons.glyphMap> = {
  quote: "chatbox-ellipses-outline", idea: "bulb-outline", reflection: "leaf-outline", fact: "school-outline",
};

const cell = { flexBasis: "31%" as const, flexGrow: 1, flexShrink: 0 };

export default function Notes() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  // Un solo filtro activo a la vez: al elegir otro, el anterior se desmarca
  const [filter, setFilter] = useState<"all" | "favorites" | NoteType>("all");

  const term = `%${q.trim()}%`;
  const { data } = useLiveQuery(
    db.select({
      id: notes.id, content: notes.content, comment: notes.comment, type: notes.type,
      page: notes.page, fav: notes.isFavorite, title: books.title,
    })
      .from(notes).leftJoin(userBooks, eq(notes.userBookId, userBooks.id)).leftJoin(books, eq(userBooks.bookId, books.id))
      .where(and(
        isNull(notes.deletedAt),
        filter === "favorites" ? eq(notes.isFavorite, true) : undefined,
        filter !== "all" && filter !== "favorites" ? eq(notes.type, filter) : undefined,
        q.trim() ? or(like(notes.content, term), like(notes.comment, term)) : undefined,
      ))
      .orderBy(desc(notes.createdAt)),
    [q, filter],
  );

  const confirmDelete = (id: string) =>
    Alert.alert(t("notes.deleteTitle"), t("common.confirmDelete"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: () => deleteNote(id) },
    ]);

  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <Title>{t("notes.title")}</Title>
      <Field placeholder={t("notes.search")} value={q} onChangeText={setQ} />
      {/* Filtros: cuadrícula de 3 columnas; el seleccionado se pinta de celeste */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Tile style={cell} color={colors.skyStrong} icon="apps-outline" label={t("common.allF")} active={filter === "all"} onPress={() => setFilter("all")} />
        <Tile style={cell} color={colors.skyStrong} icon="star-outline" label={t("notes.favShort")} active={filter === "favorites"} onPress={() => setFilter("favorites")} />
        {TYPES.map((k) => (
          <Tile key={k} style={cell} color={colors.skyStrong} icon={TYPE_ICON[k]} label={t(`type.${k}` as any)} active={filter === k} onPress={() => setFilter(k)} />
        ))}
      </View>
      <FlatList
        data={data} keyExtractor={(n) => n.id} contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
        ListEmptyComponent={<Empty text={t("notes.empty")} />}
        renderItem={({ item }) => (
          <Card>
            <Text style={{ fontSize: 16, lineHeight: 23, color: colors.ink }}>{item.content}</Text>
            {item.comment ? <Text style={{ color: colors.muted, fontStyle: "italic" }}>💭 {item.comment}</Text> : null}
            <Muted>{t(`type.${item.type}` as any)}{item.title ? ` · ${item.title}` : ""}{item.page ? ` · ${t("common.page", { n: item.page })}` : ""}</Muted>
            <View style={{ flexDirection: "row", gap: 20, marginTop: 4, alignItems: "center" }}>
              <Pressable onPress={() => router.push({ pathname: "/share-card", params: { noteId: item.id } })}
                style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Ionicons name="share-social-outline" size={17} color={colors.skyStrong} />
                <Text style={{ color: colors.skyStrong, fontWeight: "700" }}>{t("notes.share")}</Text>
              </Pressable>
              <Pressable onPress={() => toggleFavorite(item.id, item.fav)}>
                <Text style={{ color: colors.accent, fontWeight: "600" }}>{item.fav ? t("notes.fav") : t("notes.mark")}</Text>
              </Pressable>
              <Pressable onPress={() => confirmDelete(item.id)}><Text style={{ color: colors.danger }}>{t("common.delete")}</Text></Pressable>
            </View>
          </Card>
        )}
      />
      <Btn label={t("notes.new")} onPress={() => router.push("/add-note")} />
    </View>
  );
}
