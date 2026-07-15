import React, { useCallback, useEffect, useState } from "react";
import { View, FlatList, StyleSheet, Alert } from "react-native";
import {
  Text,
  Card,
  FAB,
  Portal,
  Modal,
  TextInput,
  Button,
  IconButton,
  SegmentedButtons,
  Appbar,
  useTheme,
  ActivityIndicator,
} from "react-native-paper";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { addExpense, deleteExpense, getExpenses, isValidId, updateExpense } from "@/db/queries";
import { useProjectId } from "@/hooks/useProjectId";
import type { Expense, ExpenseSection } from "@/types";
import { formatCurrency } from "@/utils/calculations";
import { useAppStore } from "@/store/useAppStore";

interface ExpenseForm {
  description: string;
  amount: string;
  date: string;
  notes: string;
  section: ExpenseSection;
}

const emptyForm = (): ExpenseForm => ({
  description: "",
  amount: "",
  date: new Date().toISOString().slice(0, 10),
  notes: "",
  section: "عام",
});

export default function CategoryDetailScreen() {
  // useProjectId() guards `id` and redirects to the project list if it's
  // ever missing/invalid — same safety net every other project screen
  // uses, so this detail screen can never be reached without a real
  // project context either.
  const projectId = useProjectId();

  const { categoryId } = useLocalSearchParams<{ categoryId?: string | string[] }>();
  const router = useRouter();
  const rawCategoryId = Array.isArray(categoryId) ? categoryId[0] : categoryId;
  const catId = rawCategoryId !== undefined ? Number(rawCategoryId) : NaN;
  const validCategory = isValidId(catId);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const triggerRefresh = useAppStore((s) => s.triggerRefresh);
  const refreshTick = useAppStore((s) => s.refreshTick);
  const theme = useTheme();

  // A بند (category) with no valid id shouldn't be browsable either —
  // send the user back rather than showing a broken/empty screen that
  // could still let them try to submit an expense with no category.
  useEffect(() => {
    if (projectId !== null && !validCategory) {
      router.back();
    }
  }, [projectId, validCategory, router]);

  const { control, handleSubmit, reset } = useForm<ExpenseForm>({
    defaultValues: emptyForm(),
  });

  const load = useCallback(async () => {
    if (projectId === null || !validCategory) return;
    const rows = await getExpenses(projectId, catId);
    setExpenses(rows);
  }, [projectId, catId, validCategory]);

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

  const openEdit = (expense: Expense) => {
    setEditingId(expense.id);
    reset({
      description: expense.description,
      amount: String(expense.amount),
      date: expense.date,
      notes: expense.notes ?? "",
      section: expense.section,
    });
    setModalVisible(true);
  };

  const onSubmit = async (data: ExpenseForm) => {
    if (projectId === null || !validCategory) return;

    try {
      if (editingId !== null) {
        await updateExpense(editingId, {
          section: data.section,
          description: data.description.trim(),
          amount: parseFloat(data.amount) || 0,
          date: data.date,
          notes: data.notes,
        });
      } else {
        await addExpense({
          projectId,
          categoryId: catId,
          section: data.section,
          description: data.description.trim(),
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

  const confirmDelete = (expense: Expense) => {
    Alert.alert(
      "حذف البيان",
      `هل تريد حذف "${expense.description || "هذا البيان"}"؟ لا يمكن التراجع عن هذا الإجراء.`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: async () => {
            await deleteExpense(expense.id);
            triggerRefresh();
            await load();
          },
        },
      ]
    );
  };

  if (projectId === null || !validCategory) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const total = expenses.reduce((a, e) => a + e.amount, 0);
  const materialsTotal = expenses
    .filter((e) => e.section === "خامات")
    .reduce((a, e) => a + e.amount, 0);
  const laborTotal = expenses
    .filter((e) => e.section === "مصنعيات")
    .reduce((a, e) => a + e.amount, 0);

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header style={{ backgroundColor: theme.colors.elevation.level2 }}>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="تفاصيل البند" />
      </Appbar.Header>

      <View style={styles.container}>
        <Card style={{ borderRadius: 16, marginBottom: 12 }}>
          <Card.Content style={{ gap: 4 }}>
            <Row label="خامات" value={formatCurrency(materialsTotal)} />
            <Row label="مصنعيات" value={formatCurrency(laborTotal)} />
            <Row label="الإجمالي" value={formatCurrency(total)} bold />
          </Card.Content>
        </Card>

        <FlatList
          data={expenses}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingBottom: 100, gap: 8 }}
          ListEmptyComponent={
            <Text style={{ textAlign: "center", marginTop: 30, opacity: 0.6 }}>
              لا توجد بنود مسجلة بعد
            </Text>
          }
          renderItem={({ item }) => (
            <Card style={{ borderRadius: 14 }} onPress={() => openEdit(item)}>
              <Card.Content style={{ flexDirection: "row-reverse", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyMedium" style={{ fontWeight: "600" }}>
                    {item.description || "بدون وصف"}
                  </Text>
                  <Text variant="bodySmall" style={{ opacity: 0.6 }}>
                    {item.section} · {item.date}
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
      </View>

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
            {editingId !== null ? "تعديل البيان" : "مصروف جديد"}
          </Text>

          <Controller
            control={control}
            name="section"
            render={({ field: { onChange, value } }) => (
              <SegmentedButtons
                value={value}
                onValueChange={onChange}
                buttons={[
                  { value: "خامات", label: "خامات" },
                  { value: "مصنعيات", label: "مصنعيات" },
                  { value: "عام", label: "عام" },
                ]}
                style={{ marginBottom: 10 }}
              />
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="البيان / الوصف"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                style={styles.input}
                placeholder="مثال: شراء خامات، حساب مصنعيات"
              />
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
              <TextInput
                label="التاريخ (YYYY-MM-DD)"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                style={styles.input}
              />
            )}
          />
          <Controller
            control={control}
            name="notes"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="ملاحظات"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                style={styles.input}
              />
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

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: "row-reverse", justifyContent: "space-between" }}>
      <Text variant="bodyMedium" style={{ opacity: bold ? 1 : 0.7, fontWeight: bold ? "700" : "400" }}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={{ fontWeight: bold ? "700" : "500" }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  fab: { position: "absolute", right: 16, bottom: 24, borderRadius: 16 },
  modal: { margin: 20, padding: 20, borderRadius: 20, maxHeight: "85%" },
  input: { marginTop: 8 },
});
