import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Text, View } from "react-native";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { db } from "../src/db/client";
import migrations from "../drizzle/migrations";
import { colors } from "../src/components/ui";
import { I18nProvider, useI18n } from "../src/lib/i18n";

function RootStack() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.ink, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="add-note" options={{ presentation: "modal", title: t("screen.newNote") }} />
      <Stack.Screen name="add-vocab" options={{ presentation: "modal", title: t("screen.newWord") }} />
      <Stack.Screen name="add-book" options={{ presentation: "modal", title: t("screen.newBook") }} />
      <Stack.Screen name="vocab-detail" options={{ title: t("screen.word") }} />
      <Stack.Screen name="book-detail" options={{ title: t("screen.book") }} />
      <Stack.Screen name="review" options={{ title: t("review.title") }} />
      <Stack.Screen name="share-card" options={{ title: t("share.title") }} />
    </Stack>
  );
}

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
        <Text style={{ color: colors.danger }}>Database error: {error.message}</Text>
      </View>
    );
  }
  if (!success) {
    return <View style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator color={colors.accent} /></View>;
  }

  return (
    <I18nProvider>
      <StatusBar style="dark" />
      <RootStack />
    </I18nProvider>
  );
}
