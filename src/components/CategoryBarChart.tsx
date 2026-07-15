import React from "react";
import { View, StyleSheet } from "react-native";
import { Text, useTheme } from "react-native-paper";
import type { CategoryTotal } from "@/types";
import { formatCurrency } from "@/utils/calculations";

interface Props {
  data: CategoryTotal[];
  maxRows?: number;
}

export function CategoryBarChart({ data, maxRows = 8 }: Props) {
  const theme = useTheme();
  const rows = data.filter((d) => d.total > 0).slice(0, maxRows);
  const max = Math.max(...rows.map((r) => r.total), 1);

  if (rows.length === 0) {
    return (
      <Text style={{ opacity: 0.6, textAlign: "center", marginVertical: 12 }}>
        لا توجد مصروفات مسجلة بعد
      </Text>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      {rows.map((row) => (
        <View key={row.categoryId}>
          <View style={styles.labelRow}>
            <Text variant="bodyMedium">{row.categoryName}</Text>
            <Text variant="bodySmall" style={{ opacity: 0.7 }}>
              {formatCurrency(row.total)}
            </Text>
          </View>
          <View
            style={[styles.track, { backgroundColor: theme.colors.surfaceVariant }]}
          >
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max((row.total / max) * 100, 3)}%`,
                  backgroundColor: theme.colors.primary,
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  track: {
    height: 10,
    borderRadius: 6,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 6,
  },
});
