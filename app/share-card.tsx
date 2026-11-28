import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, Switch, Text, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { eq } from "drizzle-orm";
import { db } from "../src/db/client";
import { books, notes, settings, userBooks } from "../src/db/schema";
import { setSetting } from "../src/db/repo";
import { Btn, Field, KeyboardForm, Muted, Section, Tile, colors } from "../src/components/ui";
import {
  CARD_W, CardFormat, CardTemplate, computeFit, FORMATS, QuoteCard, QuoteCardProps, TEMPLATE_LIST, TEMPLATES,
} from "../src/components/QuoteCard";
import { MAX_QUOTE_CHARS } from "../src/lib/cardText";
import { isCameraDenied, pickCardPhoto, PhotoSource } from "../src/lib/media";
import { useI18n } from "../src/lib/i18n";

type Prefs = { template: CardTemplate; format: CardFormat; showBook: boolean; showComment: boolean; showMark: boolean };
const DEFAULTS: Prefs = { template: "wine", format: "square", showBook: true, showComment: false, showMark: true };
const PREFS_KEY = "shareCardPrefs";

const FORMAT_ICON: Record<CardFormat, keyof typeof Ionicons.glyphMap> = {
  square: "square-outline", portrait: "tablet-portrait-outline", story: "phone-portrait-outline",
};

type NoteInfo = { content: string; comment: string | null; page: number | null; title: string | null; authors: string[] | null };

export default function ShareCard() {
  const { t } = useI18n();
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const cardRef = useRef<View>(null);

  const [note, setNote] = useState<NoteInfo | null | undefined>(undefined); // undefined = cargando
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");            // título del libro que se muestra en la tarjeta (editable)
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    db.select({ content: notes.content, comment: notes.comment, page: notes.page, title: books.title, authors: books.authors })
      .from(notes).leftJoin(userBooks, eq(notes.userBookId, userBooks.id)).leftJoin(books, eq(userBooks.bookId, books.id))
      .where(eq(notes.id, noteId)).limit(1)
      .then(([n]) => { setNote(n ?? null); setText(n?.content ?? ""); setTitle(n?.title ?? ""); });
    db.select().from(settings).where(eq(settings.key, PREFS_KEY)).limit(1)
      .then(([row]) => {
        let saved: Partial<Prefs> = {};
        try { saved = row?.value ? JSON.parse(row.value) : {}; } catch { /* preferencias dañadas: se usan las de fábrica */ }
        const merged = { ...DEFAULTS, ...saved };
        if (merged.template === "photo") merged.template = "wine"; // la foto no se recuerda entre usos
        setPrefs(merged);
      });
  }, [noteId]);

  if (note === undefined || !prefs) return null;
  if (note === null) return <View style={{ flex: 1, padding: 24 }}><Muted>{t("share.noNote")}</Muted></View>;

  const update = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    setSetting(PREFS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const hasBook = !!title.trim();
  const hasComment = !!note.comment?.trim();
  const props: QuoteCardProps = {
    text, comment: note.comment, bookTitle: title.trim() || null, author: note.authors?.join(", ") ?? null,
    pageText: note.page ? t("common.page", { n: note.page }) : null,
    template: prefs.template, format: prefs.format, showBook: prefs.showBook && hasBook,
    showComment: prefs.showComment && hasComment, showMark: prefs.showMark, photoUri: photo,
  };
  const truncated = computeFit(props).fit.truncated;
  const needsPhoto = prefs.template === "photo" && !photo;

  // Vista previa: la tarjeta se dibuja a 360 de ancho y se reduce para que quepa en pantalla
  const f = FORMATS[prefs.format];
  const scale = Math.min(1, (screenW - 32) / CARD_W, (screenH * 0.5) / f.h);

  const choosePhoto = async (source: PhotoSource) => {
    setMsg("");
    try {
      const uri = await pickCardPhoto(source);
      if (uri) setPhoto(uri);
    } catch (e) {
      setMsg(isCameraDenied(e) ? t("note.cameraDenied") : t("share.error", { e: String((e as Error)?.message ?? e) }));
    }
  };

  const share = async () => {
    setMsg(""); setBusy(true);
    let uri: string | null = null;
    try {
      if (!(await Sharing.isAvailableAsync())) { setMsg(t("backup.noShare")); return; }
      // ~1080 px de ancho; la imagen es temporal: se crea, se envía y se borra
      uri = await captureRef(cardRef, { format: "png", quality: 1, result: "tmpfile", width: 1080, height: Math.round((1080 * f.h) / CARD_W) });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: t("share.dialog") });
    } catch (e) {
      setMsg(t("share.error", { e: String((e as Error)?.message ?? e) }));
    } finally {
      if (uri) FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      setBusy(false);
    }
  };

  return (
    <KeyboardForm>
      {/* Vista previa */}
      <View style={{ alignSelf: "center", width: CARD_W * scale, height: f.h * scale, borderRadius: 8, overflow: "hidden",
        elevation: 6, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, backgroundColor: "#fff" }}>
        <View style={{ position: "absolute", top: 0, left: 0, width: CARD_W, height: f.h, transform: [{ scale }], transformOrigin: "top left" }}>
          <QuoteCard ref={cardRef} {...props} />
        </View>
      </View>
      {needsPhoto ? <Muted style={{ textAlign: "center" }}>{t("share.needPhoto")}</Muted> : null}
      {truncated ? <Muted style={{ textAlign: "center", color: colors.wine, fontWeight: "600" }}>{t("share.long")}</Muted> : null}

      {/* Estilo */}
      <Section>{t("share.style")}</Section>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {TEMPLATE_LIST.map((k) => {
          const on = prefs.template === k;
          return (
            <Pressable key={k} onPress={() => update({ template: k })} style={{ alignItems: "center", gap: 6, width: 62 }}>
              <View style={{ width: 56, height: 56, borderRadius: 10, backgroundColor: TEMPLATES[k].bg, borderWidth: on ? 3 : 1.5,
                borderColor: on ? colors.ink : colors.border, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {k === "photo"
                  ? (photo ? <Image source={{ uri: photo }} style={{ width: 56, height: 56 }} /> : <Ionicons name="camera" size={24} color="#fff" />)
                  : <Text style={{ color: TEMPLATES[k].text, fontSize: 22, fontWeight: "700" }}>Aa</Text>}
              </View>
              <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: on ? "800" : "600", color: on ? colors.ink : colors.muted }}>{t(`share.t.${k}` as any)}</Text>
            </Pressable>
          );
        })}
      </View>
      {prefs.template === "photo" ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Btn kind="sky" label={t("share.takePhoto")} onPress={() => choosePhoto("camera")} /></View>
          <View style={{ flex: 1 }}><Btn kind="ghost" label={t("share.pickPhoto")} onPress={() => choosePhoto("gallery")} /></View>
        </View>
      ) : null}

      {/* Formato */}
      <Section>{t("share.format")}</Section>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {(Object.keys(FORMATS) as CardFormat[]).map((k) => (
          <Tile key={k} icon={FORMAT_ICON[k]} label={t(`share.f.${k}` as any)} active={prefs.format === k} onPress={() => update({ format: k })} />
        ))}
      </View>

      {/* Qué mostrar */}
      <Section>{t("share.show")}</Section>
      {hasBook ? <SwitchRow label={t("share.showBook")} value={prefs.showBook} onChange={(v) => update({ showBook: v })} /> : null}
      {hasComment ? <SwitchRow label={t("share.showComment")} value={prefs.showComment} onChange={(v) => update({ showComment: v })} /> : null}
      <SwitchRow label={t("share.showMark")} value={prefs.showMark} onChange={(v) => update({ showMark: v })} />

      {/* Título editable (solo cambia la tarjeta, no el libro) */}
      <Field label={t("book.title")} value={title} onChangeText={setTitle} maxLength={120} />

      {/* Texto editable (no cambia la nota) */}
      <Field label={t("share.text")} value={text} onChangeText={setText} multiline maxLength={MAX_QUOTE_CHARS + 200} />
      <Muted>{t("share.textHint")}  ({t("share.chars", { n: text.length, max: MAX_QUOTE_CHARS })})</Muted>

      <Btn label={busy ? t("share.preparing") : t("share.button")} onPress={share} disabled={busy || needsPhoto || !text.trim()} />
      {busy ? <ActivityIndicator color={colors.wine} /> : null}
      {msg ? <Muted style={{ color: colors.ink }}>{msg}</Muted> : null}
      <Muted style={{ textAlign: "center" }}>{t("share.notSaved")}</Muted>
    </KeyboardForm>
  );
}

function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, borderRadius: 10,
      borderWidth: 1.5, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 14 }}>
      <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 15 }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.wine, false: "#C9CDD1" }} thumbColor="#fff" />
    </View>
  );
}
