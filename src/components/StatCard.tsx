import React from "react";
import { View, StyleSheet } from "react-native";
import { Text, useTheme } from "react-native-paper";

interface StatCardProps {
  label: string;
  value: string;
  accentColor?: string;
}

export function StatCard({ label, value, accentColor }: StatCardProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.elevation.level1,
          borderRightColor: accentColor ?? theme.colors.primary,
        },
      ]}
    >
      <Text variant="bodyMedium" style={{ opacity: 0.7 }}>
        {label}
      </Text>
      <Text variant="titleLarge" style={{ fontWeight: "700", marginTop: 4 }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minWidth: "45%",
    borderRadius: 16,
    padding: 16,
    borderRightWidth: 4,
  },
});
