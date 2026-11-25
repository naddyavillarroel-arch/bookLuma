import { useState } from "react";
import { FlatList, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { and, desc, eq, isNotNull, isNull, like, or } from "drizzle-orm";
import { db } from "../../src/db/client";
import { books, userBooks } from "../../src/db/schema";
import { Badge, Btn, Card, Empty, Muted, Section, Tile, Title, colors } from "../../src/components/ui";
import type { BookStatus } from "../../src/db/repo";
import { useI18n } from "../../src/lib/i18n";

const STATUSES: BookStatus[] = ["want", "reading", "finished", "abandoned"];
const STATUS_ICON: Record<BookStatus, keyof typeof Ionicons.glyphMap> = {
  want: "bookmark-outline", reading: "book-outline", finished: "checkmark-circle-outline", abandoned: "close-circle-outline",
};
const BADGE: Record<BookStatus, { bg: string; fg: string }> = {
  want: { bg: "#ECEEF0", fg: "#4B5158" },
  reading: { bg: colors.wineSoft, fg: colors.wineInk },
  finished: { bg: colors.skySoft, fg: colors.skyInk },
  abandoned: { bg: "#F1F1F1", fg: "#7A7F85" },
};

export default function Library() {
  const { t, tx } = useI18n();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<BookStatus | null>(null);
  const [genre, setGenre] = useState<string | null>(null);
  // Ventana de filtros: se edita un borrador y solo se aplica con "Aplicar"
  const [open, setOpen] = useState(false);
  const [dStatus, setDStatus] = useState<BookStatus | null>(null);
  const [dGenre, setDGenre] = useState<string | null>(null);

  const term = `%${q.trim()}%`;
  const { data } = useLiveQuery(
    db.select({
      id: userBooks.id, title: books.title, authors: books.authors, genre: books.genre,
      status: userBooks.status, rating: userBooks.rating, cover: books.coverLocalPath,
    })
      .from(userBooks).innerJoin(books, eq(userBooks.bookId, books.id))
      .where(and(
        isNull(userBooks.deletedAt),
        status ? eq(userBooks.status, status) : undefined,
        genre ? eq(books.genre, genre) : undefined,
        q.trim() ? or(like(books.title, term), like(books.authors, term)) : undefined,
      ))
      .orderBy(desc(userBooks.updatedAt)),
    [q, status, genre],
  );
  const { data: genres } = useLiveQuery(
    db.selectDistinct({ genre: books.genre }).from(books)
      .innerJoin(userBooks, eq(userBooks.bookId, books.id))
      .where(and(isNull(userBooks.deletedAt), isNotNull(books.genre))),
  );

  const activeCount = (status ? 1 : 0) + (genre ? 1 : 0);
  const openSheet = () => { setDStatus(status); setDGenre(genre); setOpen(true); };
  const apply = () => { setStatus(dStatus); setGenre(dGenre); setOpen(false); };
  const clearAll = () => { setStatus(null); setGenre(null); setDStatus(null); setDGenre(null); };

  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <Title>{t("tab.library")}</Title>

      {/* Buscador rectangular + botón de filtros (gris plomo) */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.ink, borderRadius: 10, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={20} color={colors.ink} />
          <TextInput value={q} onChangeText={setQ} placeholder={t("lib.search")} placeholderTextColor={colors.muted}
            autoCorrect={false} style={{ flex: 1, paddingVertical: 12, fontSize: 16, color: colors.ink }} />
          {q ? <Pressable onPress={() => setQ("")} hitSlop={10}><Ionicons name="close-circle" size={20} color={colors.muted} /></Pressable> : null}
        </View>
        <Pressable onPress={openSheet} accessibilityLabel={t("lib.filters")}
          style={{ width: 50, borderRadius: 10, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="options" size={24} color="#fff" />
          {activeCount > 0 ? (
            <View style={{ position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.wine, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.bg }}>
              <Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>{activeCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Filtros activos */}
      {activeCount > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {status ? <ActiveTag label={t(`status.${status}` as any)} onRemove={() => setStatus(null)} /> : null}
          {genre ? <ActiveTag label={tx("genre", genre)} onRemove={() => setGenre(null)} /> : null}
          <Pressable onPress={clearAll} hitSlop={8}><Text style={{ color: colors.wine, fontWeight: "700" }}>{t("lib.clear")}</Text></Pressable>
        </View>
      )}
      <Muted>{t("lib.results", { n: data.length })}</Muted>

      <FlatList
        data={data} keyExtractor={(b) => b.id} contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
        ListEmptyComponent={<Empty text={activeCount || q.trim() ? t("lib.noResults") : t("lib.empty")} />}
        renderItem={({ item }) => (
          <Card onPress={() => router.push({ pathname: "/book-detail", params: { id: item.id } })}
            style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            {item.cover ? <Image source={{ uri: item.cover }} style={{ width: 44, height: 66, borderRadius: 6 }} /> : null}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontWeight: "700", fontSize: 16, color: colors.ink }}>{item.title}</Text>
              <Muted>{item.authors?.join(", ") ?? t("common.unknownAuthor")}{item.genre ? ` · ${tx("genre", item.genre)}` : ""}</Muted>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <Badge label={t(`status.${item.status}` as any)} bg={BADGE[item.status].bg} fg={BADGE[item.status].fg} />
                {item.rating ? <Text style={{ color: colors.wine }}>{"★".repeat(Math.round(item.rating))}</Text> : null}
              </View>
            </View>
          </Card>
        )}
      />
      <Btn label={t("lib.add")} onPress={() => router.push("/add-book")} />

      {/* Ventana emergente de filtros: bloquea la pantalla de atrás */}
      <Modal visible={open} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} />
          <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "85%", paddingTop: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 6 }}>
              <Text style={{ fontSize: 20, fontWeight: "800", color: colors.ink }}>{t("lib.filters")}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={12} accessibilityLabel={t("common.close")}>
                <Ionicons name="close" size={26} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
              <Section>{t("lib.statusLabel")}</Section>
              <View style={grid}>
                {STATUSES.map((k) => (
                  <Tile key={k} style={cell} icon={STATUS_ICON[k]} label={t(`status.${k}` as any)}
                    active={dStatus === k} onPress={() => setDStatus(dStatus === k ? null : k)} />
                ))}
              </View>

              {genres.some((g) => g.genre) && (
                <>
                  <Section>{t("lib.genreLabel")}</Section>
                  <View style={grid}>
                    {genres.map((g) => g.genre ? (
                      <Tile key={g.genre} style={cell} icon="pricetag-outline" label={tx("genre", g.genre)}
                        active={dGenre === g.genre} onPress={() => setDGenre(dGenre === g.genre ? null : g.genre)} />
                    ) : null)}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={{ flexDirection: "row", gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: colors.border }}>
              <View style={{ flex: 1 }}><Btn kind="ghost" label={t("lib.clear")} onPress={() => { setDStatus(null); setDGenre(null); }} /></View>
              <View style={{ flex: 1 }}><Btn kind="wine" label={t("common.apply")} onPress={apply} /></View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const grid = { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 10 };
const cell = { flexBasis: "47%" as const, flexGrow: 1 };

function ActiveTag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Pressable onPress={onRemove} style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.wineSoft, borderRadius: 8, paddingVertical: 5, paddingHorizontal: 10 }}>
      <Text style={{ color: colors.wineInk, fontWeight: "700", fontSize: 13 }}>{label}</Text>
      <Ionicons name="close" size={14} color={colors.wineInk} />
    </Pressable>
  );
}
