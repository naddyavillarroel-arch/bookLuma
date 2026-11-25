import { useEffect, useMemo, useState } from "react";
import { FlatList, Image, Keyboard, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { eq, isNull, desc } from "drizzle-orm";
import { db } from "../db/client";
import { books, userBooks } from "../db/schema";
import { useI18n } from "../lib/i18n";
import { colors } from "./ui";

type Row = { id: string; title: string; authors: string[] | null; status: string; cover: string | null };
type Item = { kind: "header"; key: string; label: string } | { kind: "book"; key: string; book: Row };

/**
 * Selector de libro (como un menú desplegable) con buscador.
 * - Muestra siempre el libro elegido y cuántos libros hay, así se ve que hay más opciones.
 * - Al tocarlo abre una lista: "Sin libro" fijo arriba, buscador, y los libros agrupados
 *   ("Leyendo ahora" primero, luego todos). Funciona igual con 3 libros que con 300.
 */
export function BookPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [kb, setKb] = useState(0);

  const { data } = useLiveQuery(
    db.select({ id: userBooks.id, title: books.title, authors: books.authors, status: userBooks.status, cover: books.coverLocalPath })
      .from(userBooks).innerJoin(books, eq(userBooks.bookId, books.id))
      .where(isNull(userBooks.deletedAt)).orderBy(desc(userBooks.updatedAt)),
  );

  // Teclado: la lista sube por encima de él para que se vean los resultados
  useEffect(() => {
    if (!open) return;
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setKb(0));
    return () => { show.remove(); hide.remove(); setKb(0); };
  }, [open]);

  const needle = q.trim().toLowerCase();
  const items = useMemo<Item[]>(() => {
    if (needle) {
      return data
        .filter((b) => b.title.toLowerCase().includes(needle) || (b.authors ?? []).join(" ").toLowerCase().includes(needle))
        .map((b) => ({ kind: "book" as const, key: b.id, book: b }));
    }
    const reading = data.filter((b) => b.status === "reading");
    const rest = data.filter((b) => b.status !== "reading");
    const out: Item[] = [];
    if (reading.length) {
      out.push({ kind: "header", key: "h-reading", label: t("picker.reading") });
      reading.forEach((b) => out.push({ kind: "book", key: b.id, book: b }));
    }
    if (rest.length) {
      out.push({ kind: "header", key: "h-all", label: reading.length ? t("picker.others") : t("picker.total", { n: data.length }) });
      rest.forEach((b) => out.push({ kind: "book", key: b.id, book: b }));
    }
    return out;
  }, [data, needle, t]);

  const selected = value ? data.find((b) => b.id === value) ?? null : null;
  const close = () => { setOpen(false); setQ(""); };
  const pick = (id: string | null) => { onChange(id); close(); };

  return (
    <>
      {/* Campo selector */}
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button"
        style={({ pressed }) => ({
          flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, paddingHorizontal: 12, paddingVertical: 8,
          backgroundColor: colors.card, borderRadius: 10, borderWidth: 1.5, borderColor: selected ? colors.wine : colors.border,
          opacity: pressed ? 0.9 : 1,
        })}>
        {selected?.cover
          ? <Image source={{ uri: selected.cover }} style={{ width: 28, height: 42, borderRadius: 4 }} />
          : <Ionicons name={selected ? "book" : "book-outline"} size={24} color={selected ? colors.wine : colors.muted} />}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontWeight: "700", fontSize: 15, color: selected ? colors.ink : colors.muted }}>
            {selected ? selected.title : t("common.noBook")}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.muted }}>
            {selected ? (selected.authors?.join(", ") ?? t("common.unknownAuthor")) : data.length ? t("picker.tapToChoose", { n: data.length }) : t("picker.noBooks")}
          </Text>
        </View>
        {selected ? (
          <Pressable onPress={() => onChange(null)} hitSlop={10} accessibilityLabel={t("picker.clear")}>
            <Ionicons name="close-circle" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {data.length > 0 ? (
            <View style={{ minWidth: 24, height: 24, borderRadius: 6, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}>
              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "800" }}>{data.length}</Text>
            </View>
          ) : null}
          <Ionicons name="chevron-down" size={20} color={colors.ink} />
        </View>
      </Pressable>

      {/* Lista con buscador */}
      <Modal visible={open} animationType="slide" transparent statusBarTranslucent onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end", paddingBottom: kb }}>
          <Pressable style={{ flex: 1 }} onPress={close} />
          <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "88%", minHeight: 280, padding: 16, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 20, fontWeight: "800", color: colors.ink }}>{t("picker.title")}</Text>
              <Pressable onPress={close} hitSlop={12} accessibilityLabel={t("common.close")}>
                <Ionicons name="close" size={26} color={colors.ink} />
              </Pressable>
            </View>

            {/* Buscador */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.ink, borderRadius: 10, paddingHorizontal: 12 }}>
              <Ionicons name="search" size={20} color={colors.ink} />
              <TextInput value={q} onChangeText={setQ} placeholder={t("picker.search")} placeholderTextColor={colors.muted}
                autoCorrect={false} autoCapitalize="none" returnKeyType="search"
                style={{ flex: 1, paddingVertical: 12, fontSize: 16, color: colors.ink }} />
              {q ? <Pressable onPress={() => setQ("")} hitSlop={10}><Ionicons name="close-circle" size={20} color={colors.muted} /></Pressable> : null}
            </View>

            {/* "Sin libro": siempre visible, incluso al buscar */}
            <Pressable onPress={() => pick(null)} style={rowStyle(value === null)}>
              <Ionicons name="remove-circle-outline" size={22} color={value === null ? colors.wine : colors.muted} />
              <Text style={{ flex: 1, fontWeight: "700", color: colors.ink }}>{t("common.noBook")}</Text>
              {value === null ? <Ionicons name="checkmark-circle" size={22} color={colors.wine} /> : null}
            </Pressable>

            {needle ? <Text style={{ color: colors.muted, fontSize: 12 }}>{t("picker.results", { n: items.length })}</Text> : null}

            <FlatList
              data={items} keyExtractor={(i) => i.key} keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}
              ListEmptyComponent={<Text style={{ textAlign: "center", color: colors.muted, marginTop: 20 }}>{needle ? t("picker.empty") : t("picker.noBooks")}</Text>}
              renderItem={({ item }) => {
                if (item.kind === "header") {
                  return <Text style={{ fontSize: 12, fontWeight: "800", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8, marginTop: 10, marginBottom: 6 }}>{item.label}</Text>;
                }
                const b = item.book;
                const on = value === b.id;
                return (
                  <Pressable onPress={() => pick(b.id)} style={[rowStyle(on), { marginBottom: 8 }]}>
                    {b.cover
                      ? <Image source={{ uri: b.cover }} style={{ width: 30, height: 45, borderRadius: 4 }} />
                      : <Ionicons name="book-outline" size={22} color={on ? colors.wine : colors.muted} />}
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontWeight: "700", color: colors.ink }}>{b.title}</Text>
                      <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>
                        {b.authors?.join(", ") ?? t("common.unknownAuthor")} · {t(`status.${b.status}` as any)}
                      </Text>
                    </View>
                    {on ? <Ionicons name="checkmark-circle" size={22} color={colors.wine} /> : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const rowStyle = (active: boolean) => ({
  flexDirection: "row" as const, alignItems: "center" as const, gap: 10, padding: 12, borderRadius: 10,
  backgroundColor: active ? colors.wineSoft : colors.card, borderWidth: 1.5, borderColor: active ? colors.wine : colors.border,
});
