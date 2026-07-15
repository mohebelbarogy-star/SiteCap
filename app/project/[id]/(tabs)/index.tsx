import React, { useCallback, useState } from "react";
import { ScrollView, View, StyleSheet, RefreshControl } from "react-native";
import { Text, Card, ProgressBar, useTheme } from "react-native-paper";
import { useFocusEffect } from "expo-router";
import { computeProjectDashboard, formatCurrency, formatPercent } from "@/utils/calculations";
import { getProject } from "@/db/queries";
import { useProjectId } from "@/hooks/useProjectId";
import type { Project, ProjectDashboard } from "@/types";
import { StatCard } from "@/components/StatCard";
import { CategoryBarChart } from "@/components/CategoryBarChart";
import { useAppStore } from "@/store/useAppStore";

export default function DashboardTab() {
  const projectId = useProjectId();
  const [project, setProject] = useState<Project | null>(null);
  const [dashboard, setDashboard] = useState<ProjectDashboard | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const refreshTick = useAppStore((s) => s.refreshTick);
  const theme = useTheme();

  const load = useCallback(async () => {
    if (projectId === null) return;
    const [p, d] = await Promise.all([
      getProject(projectId),
      computeProjectDashboard(projectId),
    ]);
    setProject(p);
    setDashboard(d);
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, refreshTick])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (projectId === null || !dashboard || !project) {
    return null;
  }

  const spendRatio = Math.min(Math.max(dashboard.spendRatio, 0), 1);
  const isOverBudget = dashboard.remaining < 0;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <Card style={{ borderRadius: 16, marginBottom: 14 }}>
        <Card.Content>
          <View style={{ flexDirection: "row-reverse", justifyContent: "space-between" }}>
            <Text variant="bodyMedium" style={{ opacity: 0.7 }}>
              نسبة الصرف من العهدة
            </Text>
            <Text variant="bodyMedium" style={{ fontWeight: "700" }}>
              {formatPercent(dashboard.spendRatio)}
            </Text>
          </View>
          <ProgressBar
            progress={spendRatio}
            style={{ height: 10, borderRadius: 6, marginTop: 8 }}
            color={isOverBudget ? "#DC2626" : theme.colors.primary}
          />
        </Card.Content>
      </Card>

      <View style={styles.grid}>
        <StatCard label="إجمالي العهدة (الوارد)" value={formatCurrency(dashboard.totalFundIn)} />
        <StatCard
          label="إجمالي المصروفات"
          value={formatCurrency(dashboard.totalExpenses)}
          accentColor="#B45309"
        />
        <StatCard
          label="مصروفات خارج الميزانية"
          value={formatCurrency(dashboard.totalOutOfBudget)}
          accentColor="#B91C1C"
        />
        <StatCard
          label="نسبة الإشراف"
          value={formatCurrency(dashboard.supervisionFee)}
          accentColor="#6D28D9"
        />
        <StatCard
          label="الرصيد المتبقي"
          value={formatCurrency(dashboard.remaining)}
          accentColor={isOverBudget ? "#DC2626" : "#15803D"}
        />
        <StatCard
          label="ميزانية المشروع"
          value={formatCurrency(project.budget)}
          accentColor="#0369A1"
        />
      </View>

      <Card style={{ borderRadius: 16, marginTop: 14 }}>
        <Card.Content>
          <Text variant="titleMedium" style={{ fontWeight: "700", marginBottom: 12 }}>
            توزيع المصروفات حسب البند
          </Text>
          <CategoryBarChart data={dashboard.categoryTotals} />
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  grid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 10 },
});
