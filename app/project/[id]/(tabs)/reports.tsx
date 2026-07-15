import React, { useCallback, useState } from "react";
import { ScrollView, View, StyleSheet, Share } from "react-native";
import { Text, Card, Button, Divider } from "react-native-paper";
import { useFocusEffect } from "expo-router";
import { computeProjectDashboard, formatCurrency, formatPercent } from "@/utils/calculations";
import { getProject } from "@/db/queries";
import { useProjectId } from "@/hooks/useProjectId";
import type { Project, ProjectDashboard } from "@/types";
import { useAppStore } from "@/store/useAppStore";

export default function ReportsTab() {
  const projectId = useProjectId();
  const [project, setProject] = useState<Project | null>(null);
  const [dashboard, setDashboard] = useState<ProjectDashboard | null>(null);
  const refreshTick = useAppStore((s) => s.refreshTick);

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

  if (projectId === null || !project || !dashboard) return null;

  const reportText = buildReportText(project, dashboard);

  const onShare = async () => {
    await Share.share({ message: reportText });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Card style={{ borderRadius: 16 }}>
        <Card.Content>
          <Text variant="titleLarge" style={{ fontWeight: "700", marginBottom: 4 }}>
            ملخص المشروع
          </Text>
          <Text variant="bodyMedium" style={{ opacity: 0.6, marginBottom: 12 }}>
            {project.name} · {project.clientName}
          </Text>
          <Divider style={{ marginBottom: 12 }} />

          <ReportRow label="العهدة الواردة" value={formatCurrency(dashboard.totalFundIn)} />
          <ReportRow label="إجمالي المصروفات" value={formatCurrency(dashboard.totalExpenses)} />
          <ReportRow label="مصروفات خارج الميزانية" value={formatCurrency(dashboard.totalOutOfBudget)} />
          <ReportRow label="نسبة الإشراف" value={formatCurrency(dashboard.supervisionFee)} />
          <ReportRow label="الرصيد المتبقي" value={formatCurrency(dashboard.remaining)} bold />
          <ReportRow label="نسبة الصرف من العهدة" value={formatPercent(dashboard.spendRatio)} />

          <Divider style={{ marginVertical: 12 }} />
          <Text variant="titleMedium" style={{ fontWeight: "700", marginBottom: 8 }}>
            توزيع المصروفات حسب البند
          </Text>
          {dashboard.categoryTotals
            .filter((c) => c.total > 0)
            .map((c) => (
              <ReportRow
                key={c.categoryId}
                label={c.categoryName}
                value={`${formatCurrency(c.total)} (${formatPercent(c.percentOfTotal)})`}
              />
            ))}

          <Button mode="contained" style={{ marginTop: 20 }} onPress={onShare} icon="share-variant">
            مشاركة التقرير
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

function ReportRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: "row-reverse", justifyContent: "space-between", marginBottom: 6 }}>
      <Text variant="bodyMedium" style={{ fontWeight: bold ? "700" : "400" }}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={{ fontWeight: bold ? "700" : "500" }}>
        {value}
      </Text>
    </View>
  );
}

function buildReportText(project: Project, d: ProjectDashboard): string {
  const lines = [
    `تقرير مشروع: ${project.name}`,
    `العميل: ${project.clientName}`,
    "----------------------------",
    `العهدة الواردة: ${formatCurrency(d.totalFundIn)}`,
    `إجمالي المصروفات: ${formatCurrency(d.totalExpenses)}`,
    `مصروفات خارج الميزانية: ${formatCurrency(d.totalOutOfBudget)}`,
    `نسبة الإشراف: ${formatCurrency(d.supervisionFee)}`,
    `الرصيد المتبقي: ${formatCurrency(d.remaining)}`,
    `نسبة الصرف: ${formatPercent(d.spendRatio)}`,
    "----------------------------",
    ...d.categoryTotals
      .filter((c) => c.total > 0)
      .map((c) => `${c.categoryName}: ${formatCurrency(c.total)} (${formatPercent(c.percentOfTotal)})`),
  ];
  return lines.join("\n");
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
});
