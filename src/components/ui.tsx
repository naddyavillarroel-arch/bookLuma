import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from "react-native";

export const colors = {
  bg: "#FAF7F2", card: "#FFFFFF",
  ink: "#3A3F45",            // gris plomo oscuro (texto)
  muted: "#6C727A",          // plomo medio (texto secundario)
  border: "#E6DFDA",
  // Color principal de la app
  accent: "#8D1B23", accentSoft: "#F5E3E4",
  wine: "#8D1B23", wineSoft: "#F5E3E4", wineInk: "#6E1219",
  // Celeste (notas)
  sky: "#7CC4E8", skySoft: "#E4F3FB", skyInk: "#17607F", skyStrong: "#2E86B8",
  danger: "#C62828",
};

export function Card({ children, style, onPress }: { children: ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const Comp: any = onPress ? Pressable : View;
  return <Comp onPress={onPress} style={[s.card, style]}>{children}</Comp>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={s.title}>{children}</Text>;
}

export function Section({ children, color }: { children: ReactNode; color?: string }) {
  return <Text style={[s.section, color ? { color } : null]}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: any }) {
  return <Text style={[s.muted, style]}>{children}</Text>;
}

export function Btn({ label, onPress, kind = "primary", disabled, size = "md" }: {
  label: string; onPress: () => void; kind?: "primary" | "ghost" | "danger" | "sky" | "wine" | "ink";
  disabled?: boolean; size?: "md" | "sm";
}) {
  const bg = { primary: colors.accent, ghost: colors.accentSoft, danger: "#FFFFFF", sky: colors.skySoft, wine: colors.wine, ink: colors.ink }[kind];
  const fg = { primary: "#fff", ghost: colors.accent, danger: colors.danger, sky: colors.skyInk, wine: "#fff", ink: "#fff" }[kind];
  const small = size === "sm";
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.btn, { backgroundColor: bg },
        small && { paddingVertical: 8, paddingHorizontal: 16, alignSelf: "flex-start", borderRadius: 10 },
        kind === "danger" && { borderWidth: 1.5, borderColor: colors.danger },
        pressed && { opacity: 0.85 }, disabled && { opacity: 0.4 }]}>
      <Text style={[s.btnText, { color: fg }, small && { fontSize: 13 }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]}>
      <Text style={[s.chipText, active && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
      {children}
    </ScrollView>
  );
}

export function Field({ label, onFocus, ...props }: TextInputProps & { label?: string }) {
  const ref = useRef<View>(null);
  const form = useContext(FormContext);
  return (
    <View ref={ref} collapsable={false} style={{ gap: 6 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.muted} {...props}
        onFocus={(e) => { form?.onFieldFocus(ref.current); onFocus?.(e); }}
        style={[s.input, props.multiline && { minHeight: 110, textAlignVertical: "top" }, props.style]} />
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return <Text style={s.empty}>{text}</Text>;
}

type FormCtx = { onFieldFocus: (node: View | null) => void };
const FormContext = createContext<FormCtx | null>(null);

/**
 * Formulario con scroll que se aparta del teclado.
 * 1) Reserva el espacio que tapa el teclado (se mide, así funciona con o sin edge-to-edge).
 * 2) Al enfocar un campo, lo desplaza cerca de la parte superior del área visible, siempre por encima del teclado.
 *    Para poder desplazar hasta los últimos campos, mientras el teclado está abierto se agrega espacio al final.
 */
export function KeyboardForm({ children }: { children: ReactNode }) {
  const outer = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const inner = useRef<View>(null);
  const focused = useRef<View | null>(null);
  const [pad, setPad] = useState(0);
  const [kb, setKb] = useState(false);
  const [viewportH, setViewportH] = useState(0);

  const reveal = useCallback(() => {
    const node = focused.current, container = inner.current, sv = scroll.current;
    if (!node || !container || !sv) return;
    node.measureLayout(container, (_x, y) => sv.scrollTo({ y: Math.max(0, y), animated: true }), () => {});
  }, []);

  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => {
      setKb(true);
      outer.current?.measureInWindow((_x, y, _w, h) => setPad(Math.max(0, Math.round(y + h - e.endCoordinates.screenY))));
      setTimeout(reveal, 150);
    });
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => { setPad(0); setKb(false); });
    return () => { show.remove(); hide.remove(); };
  }, [reveal]);

  const ctx = useRef<FormCtx>({
    onFieldFocus: (node) => { focused.current = node; setKb(true); setTimeout(reveal, 350); },
  }).current;

  return (
    <FormContext.Provider value={ctx}>
      <View ref={outer} style={{ flex: 1, paddingBottom: pad }} collapsable={false}>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          onLayout={(e) => setViewportH(e.nativeEvent.layout.height)}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <View ref={inner} collapsable={false} style={{ gap: 12 }}>{children}</View>
          <View style={{ height: kb ? viewportH : 0 }} />
        </ScrollView>
      </View>
    </FormContext.Provider>
  );
}

/** Chips que saltan de línea (en lugar de una fila que se desplaza), para filtros ordenados. */
export function ChipWrap({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
}

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Botón de selección rectangular (no redondo) con icono y texto, para filtros.
 * `color` es el color con el que se pinta cuando está seleccionado.
 */
export function Tile({ label, icon, active, onPress, color = colors.wine, count, style }: {
  label: string; icon?: IconName; active?: boolean; onPress: () => void; color?: string; count?: number; style?: ViewStyle;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [s.tile, active ? { backgroundColor: color, borderColor: color } : null, pressed && { opacity: 0.85 }, style]}>
      {count !== undefined ? <Text style={[s.tileCount, active && { color: "#fff" }]}>{count}</Text> : null}
      {icon ? <Ionicons name={icon} size={20} color={active ? "#fff" : color} /> : null}
      <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}
        style={[s.tileText, active && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

/** Botón grande de acción con icono (para las acciones principales de una pantalla). */
export function ActionButton({ label, icon, onPress, color = colors.wine, disabled, badge }: {
  label: string; icon: IconName; onPress: () => void; color?: string; disabled?: boolean; badge?: number;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.action, { backgroundColor: disabled ? "#C9CDD1" : color }, !disabled && s.actionShadow, pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] }]}>
      <Ionicons name={icon} size={22} color="#fff" />
      <Text style={s.actionText}>{label}</Text>
      {badge ? <View style={s.actionBadge}><Text style={s.actionBadgeText}>{badge}</Text></View> : null}
    </Pressable>
  );
}

/** Etiqueta pequeña de color (estado de un libro, etc.). */
export function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 10 }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: 0, minWidth: 0, minHeight: 58, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card,
    alignItems: "center", justifyContent: "center", gap: 3, paddingVertical: 8, paddingHorizontal: 6 },
  tileText: { color: colors.ink, fontSize: 12, fontWeight: "700", textAlign: "center" },
  tileCount: { color: colors.ink, fontSize: 20, fontWeight: "800", lineHeight: 24 },
  action: { flex: 1, minHeight: 54, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  actionShadow: { elevation: 4, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  actionText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  actionBadge: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  actionBadgeText: { color: colors.wine, fontSize: 13, fontWeight: "800" },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 6 },
  title: { fontSize: 26, fontWeight: "700", color: colors.ink },
  section: { fontSize: 13, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8, marginTop: 8 },
  muted: { color: colors.muted, fontSize: 13 },
  btn: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 18, alignItems: "center" },
  btnText: { fontWeight: "700", fontSize: 15 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  label: { fontSize: 13, fontWeight: "600", color: colors.ink },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 16, color: colors.ink },
  empty: { textAlign: "center", color: colors.muted, marginTop: 40, lineHeight: 20 },
});
