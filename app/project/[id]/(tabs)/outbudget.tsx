import React, { useCallback, useState } from "react";
import { View, FlatList, StyleSheet, Alert } from "react-native";
import { Text, Card, FAB, Portal, Modal, TextInput, Button, IconButton, useTheme } from "react-native-paper";
import { useFocusEffect } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import {
  addOutOfBudgetExpense,
  deleteOutOfBudgetExpense,
  getOutOfBudgetExpenses,
  updateOutOfBudgetExpense,
} from "@/db/queries";
import { useProjectId } from "@/hooks/useProjectId";
import type { OutOfBudgetExpense } from "@/types";
import { formatCurrency } from "@/utils/calculations";
import { useAppStore } from "@/store/useAppStore";

interface FormData {
  description: string;
  amount: string;
  date: string;
  notes: string;
}

const emptyForm = (): FormData => ({
  description: "",
  amount: "",
  date: new Date().toISOString().slice(0, 10),
  notes: "",
});

export default function OutOfBudgetTab() {
  const projectId = useProjectId();
  const [entries, setEntries] = useState<OutOfBudgetExpense[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const triggerRefresh = useAppStore((s) => s.triggerRefresh);
  const refreshTick = useAppStore((s) => s.refreshTick);
  const theme = useTheme();

  const { control, handleSubmit, reset } = useForm<FormData>({
    defaultValues: emptyForm(),
  });

  const load = useCallback(async () => {
    if (projectId === null) return;
    setEntries(await getOutOfBudgetExpenses(projectId));
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, refreshTick])
  );

  const openCreate = () => {
    setEditingId(null);
    reset(emptyForm());
    setModalVisible(true);
  };

  const openEdit = (entry: OutOfBudgetExpense) => {
    setEditingId(entry.id);
    reset({
      description: entry.description,
      amount: String(entry.amount),
      date: entry.date,
      notes: entry.notes ?? "",
    });
    setModalVisible(true);
  };

  const onSubmit = async (data: FormData) => {
    if (projectId === null) return;

    try {
      if (editingId !== null) {
        await updateOutOfBudgetExpense(editingId, {
          description: data.description.trim() || "مصروف",
          amount: parseFloat(data.amount) || 0,
          date: data.date,
          notes: data.notes,
        });
      } else {
        await addOutOfBudgetExpense({
          projectId,
          description: data.description.trim() || "مصروف",
          amount: parseFloat(data.amount) || 0,
          date: data.date,
          notes: data.notes,
        });
      }
      reset(emptyForm());
      setEditingId(null);
      setModalVisible(false);
      triggerRefresh();
      await load();
    } catch (e) {
      Alert.alert("تعذر الحفظ", e instanceof Error ? e.message : String(e));
    }
  };

  const confirmDelete = (entry: OutOfBudgetExpense) => {
    Alert.alert(
      "حذف المصروف",
      `هل تريد حذف "${entry.description}"؟ لا يمكن التراجع عن هذا الإجراء.`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: async () => {
            await deleteOutOfBudgetExpense(entry.id);
            triggerRefresh();
            await load();
          },
        },
      ]
    );
  };

  const total = entries.reduce((a, e) => a + e.amount, 0);

  if (projectId === null) return null;

  return (
    <View style={styles.container}>
      <Card style={{ borderRadius: 16, marginBottom: 12 }}>
        <Card.Content style={{ flexDirection: "row-reverse", justifyContent: "space-between" }}>
          <Text variant="bodyMedium">إجمالي المصروفات خارج الميزانية</Text>
          <Text variant="titleMedium" style={{ fontWeight: "700" }}>
            {formatCurrency(total)}
          </Text>
        </Card.Content>
      </Card>
      <Text
        variant="bodySmall"
        style={{ opacity: 0.6, marginBottom: 12, textAlign: "right" }}
      >
        هذه المصروفات لا تُحسب عليها نسبة الإشراف — بتضاف كعناصر مباشرة على طول.
      </Text>

      <FlatList
        data={entries}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 100, gap: 8 }}
        ListEmptyComponent={
          <Text style={{ textAlign: "center", marginTop: 30, opacity: 0.6 }}>
            لا توجد مصروفات خارج الميزانية بعد
          </Text>
        }
        renderItem={({ item }) => (
          <Card style={{ borderRadius: 14 }} onPress={() => openEdit(item)}>
            <Card.Content style={{ flexDirection: "row-reverse", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyMedium" style={{ fontWeight: "600" }}>
                  {item.description}
                </Text>
                <Text variant="bodySmall" style={{ opacity: 0.6 }}>
                  {item.date}
                </Text>
                {!!item.notes && (
                  <Text variant="bodySmall" style={{ opacity: 0.5 }}>
                    {item.notes}
                  </Text>
                )}
              </View>
              <Text variant="bodyMedium" style={{ fontWeight: "700" }}>
                {formatCurrency(item.amount)}
              </Text>
              <IconButton icon="pencil-outline" onPress={() => openEdit(item)} />
              <IconButton icon="delete-outline" onPress={() => confirmDelete(item)} />
            </Card.Content>
          </Card>
        )}
      />

      <FAB icon="plus" label="مصروف جديد" style={styles.fab} onPress={openCreate} />

      <Portal>
        <Modal
          visible={modalVisible}
          onDismiss={() => setModalVisible(false)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: theme.colors.elevation.level3 },
          ]}
        >
          <Text variant="titleLarge" style={{ marginBottom: 12 }}>
            {editingId !== null ? "تعديل مصروف خارج الميزانية" : "مصروف خارج الميزانية"}
          </Text>
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, value } }) => (
              <TextInput label="البيان" value={value} onChangeText={onChange} mode="outlined" style={styles.input} />
            )}
          />
          <Controller
            control={control}
            name="amount"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="المبلغ"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                keyboardType="numeric"
                style={styles.input}
              />
            )}
          />
          <Controller
            control={control}
            name="date"
            render={({ field: { onChange, value } }) => (
              <TextInput label="التاريخ (YYYY-MM-DD)" value={value} onChangeText={onChange} mode="outlined" style={styles.input} />
            )}
          />
          <Controller
            control={control}
            name="notes"
            render={({ field: { onChange, value } }) => (
              <TextInput label="ملاحظات" value={value} onChangeText={onChange} mode="outlined" style={styles.input} />
            )}
          />
          <View style={{ flexDirection: "row-reverse", gap: 8, marginTop: 12 }}>
            <Button mode="contained" onPress={handleSubmit(onSubmit)} style={{ flex: 1 }}>
              حفظ
            </Button>
            <Button mode="outlined" onPress={() => setModalVisible(false)} style={{ flex: 1 }}>
              إلغاء
            </Button>
          </View>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  fab: { position: "absolute", right: 16, bottom: 24, borderRadius: 16 },
  modal: { margin: 20, padding: 20, borderRadius: 20 },
  input: { marginTop: 8 },
});
