import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Btn, Chip, ChipRow, Field, KeyboardForm, Muted, Section, colors } from "../src/components/ui";
import { BookPicker } from "../src/components/BookPicker";
import { addNote, NoteType } from "../src/db/repo";
import { isCameraDenied, ocrAvailable, PhotoSource, scanTextFromPhoto } from "../src/lib/media";
import { useI18n } from "../src/lib/i18n";

const TYPES: NoteType[] = ["quote", "idea", "reflection", "fact"];

export default function AddNote() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ bookId?: string }>();
  const [bookId, setBookId] = useState<string | null>(params.bookId ?? null);
  const [type, setType] = useState<NoteType>("quote");
  const [content, setContent] = useState("");
  const [comment, setComment] = useState("");
  const [page, setPage] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  // Escanear → OCR extrae el texto → se guarda solo el texto (la foto no se conserva)
  const scan = async (source: PhotoSource) => {
    setMsg("");
    if (!ocrAvailable) { setMsg(t("note.scanUnsupported")); return; }
    setBusy(true);
    try {
      const text = await scanTextFromPhoto(source);
      if (text === null) return;                       // el usuario canceló
      if (!text.trim()) { setMsg(t("note.scanNone")); return; }
      setContent((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
      setMsg(t("note.scanHint"));
    } catch (e) {
      setMsg(isCameraDenied(e) ? t("note.cameraDenied") : t("note.scanError", { e: String((e as Error)?.message ?? e) }));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    await addNote({ content, type, userBookId: bookId, comment, page: page ? parseInt(page, 10) : null });
    router.back();
  };

  return (
    <KeyboardForm>
      <Section>{t("note.book")}</Section>
      <BookPicker value={bookId} onChange={setBookId} />

      <Section>{t("note.type")}</Section>
      <ChipRow>
        {TYPES.map((k) => <Chip key={k} label={t(`type.${k}` as any)} active={type === k} onPress={() => setType(k)} />)}
      </ChipRow>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Btn kind="sky" label={t("note.scan")} onPress={() => scan("camera")} disabled={busy} /></View>
        <View style={{ flex: 1 }}><Btn kind="ghost" label={t("note.scanGallery")} onPress={() => scan("gallery")} disabled={busy} /></View>
      </View>
      {busy ? <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><ActivityIndicator color={colors.accent} /><Muted>{t("note.scanning")}</Muted></View> : null}
      {msg ? <Muted>{msg}</Muted> : null}

      <Field label={t("note.text")} placeholder={t("note.textPh")} value={content} onChangeText={setContent} multiline />
      <Field label={t("note.comment")} placeholder={t("note.commentPh")} value={comment} onChangeText={setComment} multiline />
      <Field label={t("note.page")} keyboardType="number-pad" value={page} onChangeText={setPage} />
      <Btn label={t("note.save")} onPress={save} disabled={!content.trim()} />
    </KeyboardForm>
  );
}
