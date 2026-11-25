import { Image, Text, View } from "react-native";
import brand from "../../brand.json";
import { colors } from "./ui";

/** Logo + nombre de la app para la cabecera. El nombre se cambia en brand.json */
export function Brand() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Image source={require("../../assets/images/logo.png")} style={{ width: 28, height: 28, borderRadius: 7 }} />
      <Text style={{ fontSize: 20, fontWeight: "800", color: colors.accent, letterSpacing: 0.3 }}>{brand.name}</Text>
    </View>
  );
}
