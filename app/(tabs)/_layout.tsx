import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../src/components/ui";
import { Brand } from "../../src/components/Brand";
import { AnimatedTabBar } from "../../src/components/AnimatedTabBar";
import { useI18n } from "../../src/lib/i18n";

type IconName = keyof typeof Ionicons.glyphMap;
// Icono lleno cuando la pestaña está activa, de contorno cuando no
const icon = (on: IconName, off: IconName) => ({ color, size, focused }: { color: string; size: number; focused: boolean }) =>
  <Ionicons name={focused ? on : off} size={size} color={color} />;

export default function TabsLayout() {
  const { t } = useI18n();
  return (
    <Tabs
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false,
        headerTitleAlign: "left", headerTitle: () => <Brand />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("tab.home"), tabBarIcon: icon("home", "home-outline") }} />
      <Tabs.Screen name="library" options={{ title: t("tab.library"), tabBarIcon: icon("library", "library-outline") }} />
      <Tabs.Screen name="notes" options={{ title: t("tab.notes"), tabBarIcon: icon("bookmark", "bookmark-outline") }} />
      <Tabs.Screen name="vocab" options={{ title: t("tab.vocab"), tabBarIcon: icon("language", "language-outline") }} />
      <Tabs.Screen name="profile" options={{ title: t("tab.profile"), tabBarIcon: icon("person", "person-outline") }} />
    </Tabs>
  );
}
