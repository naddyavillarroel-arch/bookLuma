import { useState } from "react";
import { Image, View } from "react-native";
import { router } from "expo-router";
import { Btn, Chip, ChipRow, Field, KeyboardForm, Muted, Section } from "../src/components/ui";
import { addBook, BookStatus } from "../src/db/repo";
import { isCameraDenied, deleteLocalFile, pickBookPhoto } from "../src/lib/media";
import { useI18n } from "../src/lib/i18n";
import { GENRES } from "../src/lib/genres";

const STATUSES: BookStatus[] = ["want", "reading", "finished", "abandoned"];

export default function AddBook() {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [pages, setPages] = useState("");
  const [lang, setLang] = useState<"es" | "en">("en");
  const [status, setStatus] = useState<BookStatus>("reading");
  const [genreKey, setGenreKey] = useState<string | null>(null);
  const [customGenre, setCustomGenre] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const takePhoto = async () => {
    setMsg("");
    try {
      const path = await pickBookPhoto("camera");
      if (path) { await deleteLocalFile(photo); setPhoto(path); }
    } catch (e) {
      setMsg(isCameraDenied(e) ? t("book.cameraDenied") : String((e as Error)?.message ?? e));
    }
  };
  const removePhoto = async () => { await deleteLocalFile(photo); setPhoto(null); };

  const save = async () => {
    const genre = genreKey === "other" ? (customGenre.trim() || "other") : genreKey;
    await addBook({ title, author, status, language: lang, genre, coverLocalPath: photo, pageCount: pages ? parseInt(pages, 10) : undefined });
    router.back();
  };

  return (
    <KeyboardForm>
      <Field label={t("book.title")} value={title} onChangeText={setTitle} autoFocus />
      <Field label={t("book.author")} value={author} onChangeText={setAuthor} />
      <Field label={t("book.pages")} keyboardType="number-pad" value={pages} onChangeText={setPages} />

      <Section>{t("book.genre")}</Section>
      <ChipRow>
        {GENRES.map((g) => <Chip key={g} label={t(`genre.${g}` as any)} active={genreKey === g} onPress={() => setGenreKey(genreKey === g ? null : g)} />)}
      </ChipRow>
      {genreKey === "other" ? <Field placeholder={t("book.genreOther")} value={customGenre} onChangeText={setCustomGenre} /> : null}

      <Section>{t("book.language")}</Section>
      <ChipRow>
        <Chip label={t("book.langEn")} active={lang === "en"} onPress={() => setLang("en")} />
        <Chip label={t("book.langEs")} active={lang === "es"} onPress={() => setLang("es")} />
      </ChipRow>

      <Section>{t("book.status")}</Section>
      <ChipRow>
        {STATUSES.map((k) => <Chip key={k} label={t(`status.${k}` as any)} active={status === k} onPress={() => setStatus(k)} />)}
      </ChipRow>

      <Section>{t("book.photo")}</Section>
      {photo ? <Image source={{ uri: photo }} style={{ width: 100, height: 150, borderRadius: 8 }} /> : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Btn kind="sky" label={photo ? t("book.changePhoto") : t("book.takePhoto")} onPress={takePhoto} /></View>
        {photo ? <View style={{ flex: 1 }}><Btn kind="danger" label={t("book.removePhoto")} onPress={removePhoto} /></View> : null}
      </View>
      {msg ? <Muted>{msg}</Muted> : null}

      <Btn label={t("book.save")} onPress={save} disabled={!title.trim()} />
    </KeyboardForm>
  );
}
