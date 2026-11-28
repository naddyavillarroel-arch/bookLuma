import { forwardRef } from "react";
import { Image, Platform, StyleSheet, Text, View } from "react-native";
import brand from "../../brand.json";
import { clampQuote, fitQuote, footerHeight, QuoteFit } from "../lib/cardText";

export type CardTemplate = "wine" | "cream" | "slate" | "sky" | "photo";
export type CardFormat = "square" | "portrait" | "story";

/** La tarjeta se dibuja siempre en un lienzo de 360 de ancho; en pantalla se reduce y al compartir se exporta a ~1080 px. */
export const CARD_W = 360;
export const FORMATS: Record<CardFormat, { h: number }> = {
  square: { h: 360 },    // 1:1
  portrait: { h: 450 },  // 4:5
  story: { h: 640 },     // 9:16
};

export const TEMPLATES: Record<CardTemplate, { bg: string; text: string; accent: string; sub: string }> = {
  wine:  { bg: "#8D1B23", text: "#FFF8EF", accent: "#F3B9BE", sub: "#F0D6D8" },
  cream: { bg: "#FAF3E8", text: "#3A3F45", accent: "#8D1B23", sub: "#6C727A" },
  slate: { bg: "#2F343A", text: "#F4F1EA", accent: "#7CC4E8", sub: "#B9BFC6" },
  sky:   { bg: "#DCEFF9", text: "#16475F", accent: "#2E86B8", sub: "#3C6D86" },
  photo: { bg: "#2F343A", text: "#FFFFFF", accent: "#FFFFFF", sub: "#EDEDED" },
};
export const TEMPLATE_LIST: CardTemplate[] = ["wine", "cream", "slate", "sky", "photo"];

const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" });
const PAD_X = 36, PAD_TOP = 40, PAD_BOTTOM = 26, MARK_H = 50, DIVIDER_H = 28;

export type QuoteCardProps = {
  text: string;
  comment?: string | null;
  bookTitle?: string | null;
  author?: string | null;
  pageText?: string | null;      // ya traducido, ej. "p. 12"
  template: CardTemplate;
  format: CardFormat;
  showBook: boolean;
  showComment: boolean;
  showMark: boolean;
  photoUri?: string | null;
};

/** Calcula el tamaño de letra de la cita; se exporta para que la pantalla avise si la cita no cabe. */
export function computeFit(p: QuoteCardProps): { quote: string; fit: QuoteFit } {
  const H = FORMATS[p.format].h;
  const contentW = CARD_W - PAD_X * 2;
  const hasBook = p.showBook && !!p.bookTitle;
  const comment = p.showComment && p.comment?.trim() ? p.comment.trim() : "";
  const footerH = footerHeight({
    hasBook, hasAuthorOrPage: hasBook && !!(p.author || p.pageText), comment, showMark: p.showMark,
    width: contentW, compact: p.format === "square", title: p.bookTitle ?? "",
  });
  const availH = H - PAD_TOP - PAD_BOTTOM - footerH - MARK_H - DIVIDER_H;
  const quote = clampQuote(p.text);
  return { quote, fit: fitQuote(quote, contentW, availH) };
}

export const QuoteCard = forwardRef<View, QuoteCardProps>(function QuoteCard(props, ref) {
  const { template, format, photoUri, bookTitle, author, pageText, comment } = props;
  const tpl = TEMPLATES[template];
  const H = FORMATS[format].h;
  const { quote, fit } = computeFit(props);
  const hasBook = props.showBook && !!bookTitle;
  const cmt = props.showComment && comment?.trim() ? comment.trim() : "";
  const meta = [author, pageText].filter(Boolean).join("  ·  ");

  return (
    <View ref={ref} collapsable={false} style={{ width: CARD_W, height: H, backgroundColor: tpl.bg, overflow: "hidden" }}>
      {template === "photo" && photoUri ? (
        <>
          <Image source={{ uri: photoUri }} resizeMode="cover" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)" }]} />
        </>
      ) : null}

      {/* marco fino */}
      <View pointerEvents="none" style={{ position: "absolute", top: 14, left: 14, right: 14, bottom: 14, borderWidth: 1, borderColor: tpl.accent, opacity: 0.35, borderRadius: 6 }} />

      <View style={{ flex: 1, paddingHorizontal: PAD_X, paddingTop: PAD_TOP, paddingBottom: PAD_BOTTOM }}>
        {/* cita */}
        <View style={{ flex: 1, justifyContent: "center", alignItems: "stretch" }}>
          <Text style={{ fontFamily: SERIF, fontSize: 64, lineHeight: 64, height: MARK_H, color: tpl.accent, includeFontPadding: false, textAlign: "center" }}>“</Text>
          <Text
            numberOfLines={fit.maxLines}
            style={{ fontFamily: SERIF, fontSize: fit.size, lineHeight: fit.lineHeight, color: tpl.text, textAlign: "center" }}>
            {quote}
          </Text>
          <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: tpl.accent, marginTop: 16, alignSelf: "center" }} />
        </View>

        {/* libro, comentario y marca.
            Los textos ocupan todo el ancho (alignItems "stretch") y se centran con textAlign: si el contenedor se ajustara al
            texto, Android puede calcular el ancho unos píxeles corto y recortar la última palabra ("The Enemy" → "The"). */}
        <View style={{ alignItems: "stretch" }}>
          {hasBook ? (
            <View style={{ alignItems: "stretch", marginTop: 10 }}>
              <Text numberOfLines={2} style={{ color: tpl.text, fontSize: 14, lineHeight: 18, fontWeight: "700", textAlign: "center", letterSpacing: 0.3 }}>{bookTitle}</Text>
              {meta ? <Text numberOfLines={1} style={{ color: tpl.sub, fontSize: 12, lineHeight: 16, textAlign: "center" }}>{meta}</Text> : null}
            </View>
          ) : null}

          {cmt ? (
            <Text numberOfLines={format === "square" ? 2 : 4}
              style={{ color: tpl.sub, fontFamily: SERIF, fontStyle: "italic", fontSize: 13, lineHeight: 18, textAlign: "center", marginTop: 14 }}>
              {cmt}
            </Text>
          ) : null}

          {props.showMark ? (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 14, opacity: 0.8 }}>
              <Image source={require("../../assets/images/logo.png")} style={{ width: 14, height: 14, borderRadius: 3 }} />
              <Text style={{ color: tpl.sub, fontSize: 11, fontWeight: "700", letterSpacing: 1.4 }}>{brand.name.toUpperCase()}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
});
