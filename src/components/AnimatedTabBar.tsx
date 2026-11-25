import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { colors } from "./ui";

const PILL_W = 64;

/**
 * Barra inferior con efecto:
 * - un indicador (pastilla) se desliza con resorte hasta la opción seleccionada;
 * - el icono de la opción seleccionada "salta" y se agranda;
 * - la etiqueta activa se resalta en el color principal.
 * Usa solo la API Animated de React Native (sin librerías extra).
 */
export function AnimatedTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const tabW = width / count;

  const slide = useRef(new Animated.Value(0)).current;
  const scales = useRef(state.routes.map((_, i) => new Animated.Value(i === state.index ? 1.18 : 1))).current;
  const lifts = useRef(state.routes.map((_, i) => new Animated.Value(i === state.index ? -2 : 0))).current;
  const placed = useRef(false);

  useEffect(() => {
    if (!tabW) return;
    if (!placed.current) { slide.setValue(state.index * tabW); placed.current = true; }
    else Animated.spring(slide, { toValue: state.index * tabW, friction: 7, tension: 110, useNativeDriver: true }).start();

    state.routes.forEach((_, i) => {
      const on = i === state.index;
      if (on) scales[i].setValue(0.7); // pequeño rebote al entrar
      Animated.spring(scales[i], { toValue: on ? 1.18 : 1, friction: 4, tension: 150, useNativeDriver: true }).start();
      Animated.spring(lifts[i], { toValue: on ? -2 : 0, friction: 6, tension: 120, useNativeDriver: true }).start();
    });
  }, [state.index, tabW]);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: "row", backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border,
        paddingBottom: Math.max(insets.bottom, 6), paddingTop: 6, elevation: 10, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: -2 } }}
    >
      {width > 0 && (
        <Animated.View pointerEvents="none" style={{
          position: "absolute", top: 8, left: (tabW - PILL_W) / 2, width: PILL_W, height: 34, borderRadius: 12,
          backgroundColor: colors.wineSoft, transform: [{ translateX: slide }],
        }} />
      )}

      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const color = focused ? colors.wine : colors.muted;
        const label = (typeof options.tabBarLabel === "string" ? options.tabBarLabel : options.title) ?? route.name;

        const onPress = () => {
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        };

        return (
          <Pressable key={route.key} onPress={onPress} onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
            accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label}
            style={{ flex: 1, alignItems: "center", gap: 2 }}>
            <Animated.View style={{ height: 34, justifyContent: "center", transform: [{ scale: scales[index] }, { translateY: lifts[index] }] }}>
              {options.tabBarIcon?.({ focused, color, size: 24 })}
            </Animated.View>
            <Text numberOfLines={1} style={{ fontSize: 11, color, fontWeight: focused ? "800" : "600" }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
