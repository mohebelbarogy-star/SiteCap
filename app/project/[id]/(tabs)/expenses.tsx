import React, { useCallback, useMemo, useState } from "react";
import { View, FlatList, StyleSheet, Alert, ScrollView } from "react-native";
import { Text, Card, FAB, Portal, Modal, TextInput, Button, IconButton, Chip, useTheme } from "react-native-paper";
import { useFocusEffect, useRouter } from "expo-router";
import { addCategory, deleteCategory, getCategories, getExpenses, updateCategory } from "@/db/queries";
import { useProjectId } from "@/hooks/useProjectId";
import { DEFAULT_CATEGORIES } from "@/constants/categories";
import type { Category } from "@/types";
import { formatCurrency } from "@/utils/calculations";
import { useAppStore } from "@/store/useAppStore";

interface CategoryRow extends Category {
  total: number;
  itemCount: number;
}

export default function ExpensesTab() {
  const projectId = useProjectId();
  const router = useRouter();
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [nameInput, setNameInput] = useState("");
  const refreshTick = useAppStore((s) => s.refreshTick);
  const triggerRefresh = useAppStore((s) => s.triggerRefresh);
  const theme = useTheme();

  const load = useCallback(async () => {
    if (projectId === null) return;
    const cats = await getCategories(projectId);
    const built: CategoryRow[] = [];
    for (const c of cats) {
      const items = await getExpenses(projectId, c.id);
      const total = items.reduce((a, e) => a + e.amount, 0);
      built.push({ ...c, total, itemCount: items.length });
    }
    setRows(built);
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, refreshTick])
  );

  // Suggestions for a new بند: the standard list, minus names already used
  // in this project, so the chips only ever show useful, non-duplicate
  // options. The user can still type any custom name instead.
  const suggestions = useMemo(() => {
    const used = new Set(rows.map((r) => r.name.trim()));
    return DEFAULT_CATEGORIES.filter((name) => !used.has(name));
  }, [rows]);

  const openCreate = () => {
    setEditingCategory(null);
    setNameInput("");
    setModalVisible(true);
  };

  const openEdit = (category: Category) => {
    setEditingCategory(category);
    setNameInput(category.name);
    setModalVisible(true);
  };

  const onSubmit = async () => {
    if (projectId === null) return;
    const trimmed = nameInput.trim();
    if (!trimmed) return;

    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, trimmed);
      } else {
        await addCategory(projectId, trimmed);
      }
      setNameInput("");
      setEditingCategory(null);
      setModalVisible(false);
      triggerRefresh();
      await load();
    } catch (e) {
      Alert.alert("تعذر الحفظ", e instanceof Error ? e.message : String(e));
    }
  };

  const confirmDeleteCategory = (category: CategoryRow) => {
    Alert.alert(
      "حذف البند",
      `هل تريد حذف بند "${category.name}"؟ سيتم حذف كل ${category.itemCount} بيان مسجل بداخله أيضًا. لا يمكن التراجع عن هذا الإجراء.`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: async () => {
            await deleteCategory(category.id);
            triggerRefresh();
            await load();
          },
        },
      ]
    );
  };

  const grandTotal = rows.reduce((a, r) => a + r.total, 0);

  if (projectId === null) return null;

  return (
    <View style={styles.container}>
      <Card style={{ borderRadius: 16, marginBottom: 12 }}>
        <Card.Content style={{ flexDirection: "row-reverse", justifyContent: "space-between" }}>
          <Text variant="bodyMedium">إجمالي كل البنود</Text>
          <Text variant="titleMedium" style={{ fontWeight: "700" }}>
            {formatCurrency(grandTotal)}
          </Text>
        </Card.Content>
      </Card>

      <FlatList
        data={rows}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 100, gap: 10 }}
        renderItem={({ item }) => (
          <Card
            style={styles.card}
            onPress={() => router.push(`/project/${projectId}/category/${item.id}`)}
          >
            <Card.Content style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text variant="titleMedium" style={{ fontWeight: "700" }}>
                  {item.name}
                </Text>
                <Text variant="bodySmall" style={{ opacity: 0.6 }}>
                  {item.itemCount} بند مسجل
                </Text>
              </View>
              <Text variant="titleMedium" style={{ fontWeight: "700" }}>
                {formatCurrency(item.total)}
              </Text>
              <IconButton icon="pencil-outline" onPress={() => openEdit(item)} />
              <IconButton icon="delete-outline" onPress={() => confirmDeleteCategory(item)} />
            </Card.Content>
          </Card>
        )}
      />

      <FAB icon="plus" label="بند جديد" style={styles.fab} onPress={openCreate} />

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
            {editingCategory ? "تعديل اسم البند" : "بند مصروفات جديد"}
          </Text>

          {!editingCategory && suggestions.length > 0 && (
            <>
              <Text variant="bodySmall" style={{ opacity: 0.6, marginBottom: 8, textAlign: "right" }}>
                اختر من البنود الجاهزة أو اكتب بندًا جديدًا بالأسفل
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: "row-reverse", gap: 8 }}>
                  {suggestions.map((name) => (
                    <Chip
                      key={name}
                      selected={nameInput.trim() === name}
                      onPress={() => setNameInput(name)}
                    >
                      {name}
                    </Chip>
                  ))}
                </View>
              </ScrollView>
            </>
          )}

          <TextInput
            label="اسم البند"
            value={nameInput}
            onChangeText={setNameInput}
            mode="outlined"
          />
          <View style={{ flexDirection: "row-reverse", gap: 8, marginTop: 12 }}>
            <Button mode="contained" onPress={onSubmit} style={{ flex: 1 }} disabled={!nameInput.trim()}>
              {editingCategory ? "حفظ" : "إضافة"}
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
  card: { borderRadius: 16 },
  row: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
  fab: { position: "absolute", right: 16, bottom: 24, borderRadius: 16 },
  modal: { margin: 20, padding: 20, borderRadius: 20, maxHeight: "85%" },
});
