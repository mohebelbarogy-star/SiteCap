import React from "react";
import { Stack } from "expo-router";

// This is now a thin Stack that hosts the tabbed dashboard group (tabs)
// and the category detail screen as a full-screen push — separate from
// the tab bar, so opening a بند to add a new expense (materials, labor,
// dates, etc.) no longer leaves the tab bar and a duplicate header behind.
export default function ProjectLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="category/[categoryId]" options={{ presentation: "card" }} />
    </Stack>
  );
}
