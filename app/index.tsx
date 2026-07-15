import React, { useCallback, useMemo, useState } from "react";
import { View, FlatList, StyleSheet, RefreshControl, Alert } from "react-native";
import {
  Text,
  Card,
  FAB,
  Searchbar,
  Portal,
  Modal,
  TextInput,
  Button,
  IconButton,
  useTheme,
} from "react-native-paper";
import { useFocusEffect, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { createProject, deleteProject, getProjects, updateProject } from "@/db/queries";
import type { Project } from "@/types";
import { useAppStore } from "@/store/useAppStore";

interface NewProjectForm {
  name: string;
  clientName: string;
  startDate: string;
  endDate: string;
  budget: string;
  supervisionPercent: string;
}

const emptyForm = (): NewProjectForm => ({
  name: "",
  clientName: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  budget: "",
  supervisionPercent: "0",
});

export default function HomeScreen() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const refreshTick = useAppStore((s) => s.refreshTick);
  const triggerRefresh = useAppStore((s) => s.triggerRefresh);
  const theme = useTheme();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewProjectForm>({
    defaultValues: emptyForm(),
  });

  const loadProjects = useCallback(async () => {
    const rows = await getProjects();
    setProjects(rows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProjects();
    }, [loadProjects, refreshTick])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProjects();
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    if (!query.trim()) return projects;
    const q = query.trim().toLowerCase();
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q)
    );
  }, [projects, query]);

  const stats = useMemo(() => {
    return {
      count: projects.length,
      totalBudget: projects.reduce((a, p) => a + p.budget, 0),
    };
  }, [projects]);

  const openCreate = () => {
    setEditingProject(null);
    reset(emptyForm());
    setModalVisible(true);
  };

  const openEdit = (project: Project) => {
    setEditingProject(project);
    reset({
      name: project.name,
      clientName: project.clientName,
      startDate: project.startDate,
      endDate: project.endDate,
      budget: String(project.budget),
      supervisionPercent: String(project.supervisionPercent * 100),
    });
    setModalVisible(true);
  };

  const onSubmit = async (data: NewProjectForm) => {
    try {
      if (editingProject) {
        await updateProject(editingProject.id, {
          name: data.name.trim(),
          clientName: data.clientName.trim(),
          startDate: data.startDate,
          endDate: data.endDate,
          budget: parseFloat(data.budget) || 0,
          supervisionPercent: (parseFloat(data.supervisionPercent) || 0) / 100,
        });
      } else {
        await createProject({
          name: data.name.trim(),
          clientName: data.clientName.trim(),
          startDate: data.startDate,
          endDate: data.endDate,
          budget: parseFloat(data.budget) || 0,
          supervisionPercent: (parseFloat(data.supervisionPercent) || 0) / 100,
        });
      }
      reset(emptyForm());
      setEditingProject(null);
      setModalVisible(false);
      triggerRefresh();
      await loadProjects();
    } catch (e) {
      Alert.alert("تعذر الحفظ", e instanceof Error ? e.message : String(e));
    }
  };

  const confirmDelete = (project: Project) => {
    Alert.alert(
      "حذف المشروع",
      `هل تريد حذف مشروع "${project.name}"؟ سيتم حذف كل البنود والمصروفات ودفعات العهدة المرتبطة به. لا يمكن التراجع عن هذا الإجراء.`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: async () => {
            await deleteProject(project.id);
            triggerRefresh();
            await loadProjects();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Searchbar
        placeholder="بحث عن مشروع..."
        value={query}
        onChangeText={setQuery}
        style={styles.search}
      />

      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="bodySmall" style={{ opacity: 0.7 }}>
              عدد المشاريع
            </Text>
            <Text variant="headlineSmall" style={{ fontWeight: "700" }}>
              {stats.count}
            </Text>
          </Card.Content>
        </Card>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="bodySmall" style={{ opacity: 0.7 }}>
              إجمالي الميزانيات
            </Text>
            <Text variant="headlineSmall" style={{ fontWeight: "700" }}>
              {stats.totalBudget.toLocaleString("en-US")}
            </Text>
          </Card.Content>
        </Card>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 100, gap: 10 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <Text style={{ textAlign: "center", marginTop: 40, opacity: 0.6 }}>
            لا توجد مشاريع بعد. اضغط + لإضافة مشروع جديد.
          </Text>
        }
        renderItem={({ item }) => (
          <Card
            onPress={() => router.push(`/project/${item.id}`)}
            style={styles.projectCard}
          >
            <Card.Content style={{ flexDirection: "row-reverse", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Text variant="titleMedium" style={{ fontWeight: "700" }}>
                  {item.name}
                </Text>
                <Text variant="bodyMedium" style={{ opacity: 0.7 }}>
                  {item.clientName}
                </Text>
                <Text variant="bodySmall" style={{ opacity: 0.6, marginTop: 4 }}>
                  الميزانية: {item.budget.toLocaleString("en-US")} ج.م
                </Text>
              </View>
              <IconButton icon="pencil-outline" onPress={() => openEdit(item)} />
              <IconButton icon="delete-outline" onPress={() => confirmDelete(item)} />
            </Card.Content>
          </Card>
        )}
      />

      <FAB
        icon="plus"
        label="مشروع جديد"
        style={styles.fab}
        onPress={openCreate}
      />

      <Portal>
        <Modal
          visible={modalVisible}
          onDismiss={() => setModalVisible(false)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: theme.colors.elevation.level3 },
          ]}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center" }}>
            <Text variant="titleLarge" style={{ flex: 1 }}>
              {editingProject ? "تعديل المشروع" : "مشروع جديد"}
            </Text>
            <IconButton icon="close" onPress={() => setModalVisible(false)} />
          </View>

          <Controller
            control={control}
            name="name"
            rules={{ required: true }}
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="اسم المشروع"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                style={styles.input}
                error={!!errors.name}
              />
            )}
          />
          <Controller
            control={control}
            name="clientName"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="اسم العميل"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                style={styles.input}
              />
            )}
          />
          <Controller
            control={control}
            name="startDate"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="تاريخ البدء (YYYY-MM-DD)"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                style={styles.input}
              />
            )}
          />
          <Controller
            control={control}
            name="endDate"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="تاريخ الانتهاء (YYYY-MM-DD)"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                style={styles.input}
              />
            )}
          />
          <Controller
            control={control}
            name="budget"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="ميزانية المشروع"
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
            name="supervisionPercent"
            render={({ field: { onChange, value } }) => (
              <TextInput
                label="نسبة الإشراف (%)"
                value={value}
                onChangeText={onChange}
                mode="outlined"
                keyboardType="numeric"
                style={styles.input}
              />
            )}
          />

          <View style={{ flexDirection: "row-reverse", gap: 8, marginTop: 12 }}>
            <Button mode="contained" onPress={handleSubmit(onSubmit)} style={{ flex: 1 }}>
              {editingProject ? "حفظ التعديلات" : "إنشاء المشروع"}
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
  search: { marginBottom: 12 },
  statsRow: { flexDirection: "row-reverse", gap: 10, marginBottom: 14 },
  statCard: { flex: 1, borderRadius: 16 },
  projectCard: { borderRadius: 16 },
  fab: { position: "absolute", right: 16, bottom: 24, borderRadius: 16 },
  modal: {
    margin: 20,
    padding: 20,
    borderRadius: 20,
    maxHeight: "85%",
  },
  input: { marginTop: 10 },
});
