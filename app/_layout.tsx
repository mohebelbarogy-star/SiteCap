import React, { useEffect, useState } from "react";
import { I18nManager, View, ActivityIndicator } from "react-native";
import { Stack } from "expo-router";
import { PaperProvider } from "react-native-paper";
import { useColorScheme } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { initDb } from "@/db/schema";
import { useAppStore } from "@/store/useAppStore";
import { SiteCapLightTheme, SiteCapDarkTheme, brand } from "@/theme";

// Force RTL layout for Arabic content. This requires an app reload the very
// first time it's toggled, which Expo handles automatically on native.
if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const dbReady = useAppStore((s) => s.dbReady);
  const setDbReady = useAppStore((s) => s.setDbReady);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initDb()
      .then(() => setDbReady(true))
      .catch((e) => setError(String(e)));
  }, []);

  const theme = scheme === "dark" ? SiteCapDarkTheme : SiteCapLightTheme;

  if (!dbReady) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator size="large" color={brand.maroon} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <Stack
          screenOptions={{
            headerShown: true,
            headerStyle: { backgroundColor: theme.colors.elevation.level2 },
            headerTintColor: theme.colors.onSurface,
          }}
        >
          <Stack.Screen name="index" options={{ title: "SiteCap · المشاريع" }} />
          <Stack.Screen
            name="project/[id]"
            options={{ headerShown: false }}
          />
        </Stack>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
