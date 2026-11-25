import { useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Btn, Field, KeyboardForm, Muted, Section, colors } from "../src/components/ui";
import { BookPicker } from "../src/components/BookPicker";
import { addVocabQuick } from "../src/db/repo";
import { useI18n } from "../src/lib/i18n";

// Captura rápida: solo la palabra. Se completa después.
export default function AddVocab() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ bookId?: string }>();
  const [bookId, setBookId] = useState<string | null>(params.bookId ?? null);
  const [term, setTerm] = useState("");
  const [sentence, setSentence] = useState("");
  const [saved, setSaved] = useState(0);

  const saveAndNext = async () => {
    await addVocabQuick(term, bookId, sentence);
    setTerm(""); setSentence(""); setSaved((n) => n + 1);
  };

  return (
    <KeyboardForm>
      <Muted>{t("addv.hint")}</Muted>
      <Field label={t("addv.term")} placeholder="e.g. reluctantly" value={term} onChangeText={setTerm}
        autoFocus autoCapitalize="none" autoCorrect={false} />
      <Field label={t("addv.sentence")} placeholder={t("addv.sentencePh")} value={sentence} onChangeText={setSentence} multiline />
      <Section>{t("addv.book")}</Section>
      <BookPicker value={bookId} onChange={setBookId} />
      <Btn kind="wine" label={t("addv.saveNext")} onPress={saveAndNext} disabled={!term.trim()} />
      <Btn label={t("addv.done")} kind="ghost" onPress={async () => { if (term.trim()) await addVocabQuick(term, bookId, sentence); router.back(); }} />
      {saved > 0 && <Text style={{ color: colors.wineInk, textAlign: "center", fontWeight: "600" }}>{t("addv.saved", { n: saved })}</Text>}
    </KeyboardForm>
  );
}
