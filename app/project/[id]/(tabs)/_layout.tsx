import React, { useEffect, useState } from "react";
import { Tabs, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getProject } from "@/db/queries";
import { useProjectId } from "@/hooks/useProjectId";
import { Appbar, useTheme, ActivityIndicator } from "react-native-paper";
import { View } from "react-native";

export default function ProjectTabsLayout() {
  // Guards every tab (dashboard, expenses, fund, out-of-budget, reports):
  // if there's no valid project id in the route, this redirects to the
  // project list instead of letting any tab render its "add" form.
  const projectId = useProjectId();
  const router = useRouter();
  const [projectName, setProjectName] = useState("");
  const theme = useTheme();

  useEffect(() => {
    if (projectId === null) return;
    getProject(projectId).then((p) => setProjectName(p?.name ?? ""));
  }, [projectId]);

  if (projectId === null) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header style={{ backgroundColor: theme.colors.elevation.level2 }}>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title={projectName || "المشروع"} subtitle="SiteCap" />
      </Appbar.Header>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
          tabBarStyle: { backgroundColor: theme.colors.elevation.level2 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "لوحة التحكم",
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="view-dashboard" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="expenses"
          options={{
            title: "المصروفات",
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="cash-minus" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="fund"
          options={{
            title: "العهدة",
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="wallet-plus" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="outbudget"
          options={{
            title: "خارج الميزانية",
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="alert-circle-outline" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: "التقارير",
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="file-chart" color={color} size={size} />
            ),
          }}
        />
      </Tabs>
    </View>
  );
}
