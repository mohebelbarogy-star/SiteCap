import { getDb } from "./schema";
import { DEFAULT_CATEGORIES } from "@/constants/categories";
import type {
  Project,
  Category,
  Expense,
  FundEntry,
  OutOfBudgetExpense,
  ExpenseSection,
} from "@/types";

// ---------- Guards ----------
//
// Every write that belongs to a project (expenses, fund entries,
// out-of-budget entries, categories) MUST have a real, positive integer
// projectId. Without this guard, a missing/undefined/NaN id (e.g. a screen
// rendered before its route params were ready) would get coerced by the
// SQLite bridge into NULL and blow up as
// "NOT NULL constraint failed: fund_entries.projectId" deep in a stack
// trace that doesn't say why. Failing fast here, with a clear Arabic
// message the UI can surface, turns that into an obvious, catchable error
// right at the call site instead.

export class MissingProjectContextError extends Error {
  constructor(entity: string) {
    super(
      `لا يمكن إضافة ${entity} بدون فتح مشروع أولاً. من فضلك اختر مشروعًا من الشاشة الرئيسية.`
    );
    this.name = "MissingProjectContextError";
  }
}

export function isValidId(value: unknown): value is number {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n > 0;
}

function assertValidProjectId(projectId: unknown, entity: string): number {
  if (!isValidId(projectId)) {
    throw new MissingProjectContextError(entity);
  }
  return projectId as number;
}

function assertValidId(id: unknown, label: string): number {
  if (!isValidId(id)) {
    throw new Error(`معرّف ${label} غير صالح.`);
  }
  return id as number;
}

// ---------- Projects ----------

export async function createProject(input: {
  name: string;
  clientName: string;
  startDate: string;
  endDate: string;
  budget: number;
  supervisionPercent: number;
}): Promise<number> {
  const name = input.name.trim();
  if (!name) {
    throw new Error("اسم المشروع مطلوب.");
  }
  const db = getDb();
  const result = await db.runAsync(
    `INSERT INTO projects (name, clientName, startDate, endDate, budget, supervisionPercent)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      name,
      input.clientName,
      input.startDate,
      input.endDate,
      input.budget,
      input.supervisionPercent,
    ]
  );
  const projectId = result.lastInsertRowId;

  // Seed default categories, same set the source workbook uses.
  for (let i = 0; i < DEFAULT_CATEGORIES.length; i++) {
    await db.runAsync(
      `INSERT INTO categories (projectId, name, orderIndex) VALUES (?, ?, ?)`,
      [projectId, DEFAULT_CATEGORIES[i], i]
    );
  }

  return projectId;
}

export async function getProjects(): Promise<Project[]> {
  const db = getDb();
  return db.getAllAsync<Project>(
    `SELECT * FROM projects ORDER BY createdAt DESC`
  );
}

export async function getProject(id: number): Promise<Project | null> {
  if (!isValidId(id)) return null;
  const db = getDb();
  const row = await db.getFirstAsync<Project>(
    `SELECT * FROM projects WHERE id = ?`,
    [id]
  );
  return row ?? null;
}

export async function updateProject(
  id: number,
  input: Partial<Omit<Project, "id" | "createdAt">>
): Promise<void> {
  const projectId = assertValidId(id, "المشروع");
  const db = getDb();
  const fields = Object.keys(input);
  if (fields.length === 0) return;
  const setClause = fields.map((f) => `${f} = ?`).join(", ");
  const values = fields.map((f) => (input as any)[f]);
  await db.runAsync(`UPDATE projects SET ${setClause} WHERE id = ?`, [
    ...values,
    projectId,
  ]);
}

export async function deleteProject(id: number): Promise<void> {
  const projectId = assertValidId(id, "المشروع");
  const db = getDb();
  await db.runAsync(`DELETE FROM projects WHERE id = ?`, [projectId]);
}

// ---------- Categories ----------

export async function getCategories(projectId: number): Promise<Category[]> {
  if (!isValidId(projectId)) return [];
  const db = getDb();
  return db.getAllAsync<Category>(
    `SELECT * FROM categories WHERE projectId = ? ORDER BY orderIndex ASC`,
    [projectId]
  );
}

export async function addCategory(
  projectId: number,
  name: string
): Promise<number> {
  const pid = assertValidProjectId(projectId, "بند");
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error("اسم البند مطلوب.");
  }
  const db = getDb();
  const maxRow = await db.getFirstAsync<{ maxOrder: number | null }>(
    `SELECT MAX(orderIndex) as maxOrder FROM categories WHERE projectId = ?`,
    [pid]
  );
  const nextOrder = (maxRow?.maxOrder ?? -1) + 1;
  const result = await db.runAsync(
    `INSERT INTO categories (projectId, name, orderIndex) VALUES (?, ?, ?)`,
    [pid, cleanName, nextOrder]
  );
  return result.lastInsertRowId;
}

export async function updateCategory(id: number, name: string): Promise<void> {
  const categoryId = assertValidId(id, "البند");
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error("اسم البند مطلوب.");
  }
  const db = getDb();
  await db.runAsync(`UPDATE categories SET name = ? WHERE id = ?`, [
    cleanName,
    categoryId,
  ]);
}

export async function deleteCategory(id: number): Promise<void> {
  const categoryId = assertValidId(id, "البند");
  const db = getDb();
  await db.runAsync(`DELETE FROM categories WHERE id = ?`, [categoryId]);
}

// ---------- Expenses ----------

export async function getExpenses(
  projectId: number,
  categoryId?: number
): Promise<Expense[]> {
  if (!isValidId(projectId)) return [];
  const db = getDb();
  if (categoryId) {
    return db.getAllAsync<Expense>(
      `SELECT * FROM expenses WHERE projectId = ? AND categoryId = ? ORDER BY date DESC, id DESC`,
      [projectId, categoryId]
    );
  }
  return db.getAllAsync<Expense>(
    `SELECT * FROM expenses WHERE projectId = ? ORDER BY date DESC, id DESC`,
    [projectId]
  );
}

export async function addExpense(input: {
  projectId: number;
  categoryId: number;
  section: ExpenseSection;
  description: string;
  amount: number;
  date: string;
  notes?: string;
}): Promise<number> {
  const projectId = assertValidProjectId(input.projectId, "مصروف");
  const categoryId = assertValidId(input.categoryId, "البند");
  const db = getDb();
  const result = await db.runAsync(
    `INSERT INTO expenses (projectId, categoryId, section, description, amount, date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      projectId,
      categoryId,
      input.section,
      input.description,
      input.amount,
      input.date,
      input.notes ?? "",
    ]
  );
  return result.lastInsertRowId;
}

export async function updateExpense(
  id: number,
  input: Partial<Omit<Expense, "id" | "projectId">>
): Promise<void> {
  const expenseId = assertValidId(id, "المصروف");
  const db = getDb();
  const fields = Object.keys(input);
  if (fields.length === 0) return;
  const setClause = fields.map((f) => `${f} = ?`).join(", ");
  const values = fields.map((f) => (input as any)[f]);
  await db.runAsync(`UPDATE expenses SET ${setClause} WHERE id = ?`, [
    ...values,
    expenseId,
  ]);
}

export async function deleteExpense(id: number): Promise<void> {
  const expenseId = assertValidId(id, "المصروف");
  const db = getDb();
  await db.runAsync(`DELETE FROM expenses WHERE id = ?`, [expenseId]);
}

// ---------- Fund entries (العهدة — cash received into the project) ----------

export async function getFundEntries(projectId: number): Promise<FundEntry[]> {
  if (!isValidId(projectId)) return [];
  const db = getDb();
  return db.getAllAsync<FundEntry>(
    `SELECT * FROM fund_entries WHERE projectId = ? ORDER BY date DESC, id DESC`,
    [projectId]
  );
}

export async function addFundEntry(input: {
  projectId: number;
  description: string;
  amount: number;
  date: string;
  notes?: string;
}): Promise<number> {
  const projectId = assertValidProjectId(input.projectId, "دفعة عهدة");
  const db = getDb();
  const result = await db.runAsync(
    `INSERT INTO fund_entries (projectId, description, amount, date, notes)
     VALUES (?, ?, ?, ?, ?)`,
    [projectId, input.description, input.amount, input.date, input.notes ?? ""]
  );
  return result.lastInsertRowId;
}

export async function updateFundEntry(
  id: number,
  input: Partial<Omit<FundEntry, "id" | "projectId">>
): Promise<void> {
  const entryId = assertValidId(id, "دفعة العهدة");
  const db = getDb();
  const fields = Object.keys(input);
  if (fields.length === 0) return;
  const setClause = fields.map((f) => `${f} = ?`).join(", ");
  const values = fields.map((f) => (input as any)[f]);
  await db.runAsync(`UPDATE fund_entries SET ${setClause} WHERE id = ?`, [
    ...values,
    entryId,
  ]);
}

export async function deleteFundEntry(id: number): Promise<void> {
  const entryId = assertValidId(id, "دفعة العهدة");
  const db = getDb();
  await db.runAsync(`DELETE FROM fund_entries WHERE id = ?`, [entryId]);
}

// ---------- Out-of-budget expenses (مصروفات خارج الميزانية) ----------

export async function getOutOfBudgetExpenses(
  projectId: number
): Promise<OutOfBudgetExpense[]> {
  if (!isValidId(projectId)) return [];
  const db = getDb();
  return db.getAllAsync<OutOfBudgetExpense>(
    `SELECT * FROM out_of_budget WHERE projectId = ? ORDER BY date DESC, id DESC`,
    [projectId]
  );
}

export async function addOutOfBudgetExpense(input: {
  projectId: number;
  description: string;
  amount: number;
  date: string;
  notes?: string;
}): Promise<number> {
  const projectId = assertValidProjectId(input.projectId, "مصروف خارج الميزانية");
  const db = getDb();
  const result = await db.runAsync(
    `INSERT INTO out_of_budget (projectId, description, amount, date, notes)
     VALUES (?, ?, ?, ?, ?)`,
    [projectId, input.description, input.amount, input.date, input.notes ?? ""]
  );
  return result.lastInsertRowId;
}

export async function updateOutOfBudgetExpense(
  id: number,
  input: Partial<Omit<OutOfBudgetExpense, "id" | "projectId">>
): Promise<void> {
  const entryId = assertValidId(id, "المصروف خارج الميزانية");
  const db = getDb();
  const fields = Object.keys(input);
  if (fields.length === 0) return;
  const setClause = fields.map((f) => `${f} = ?`).join(", ");
  const values = fields.map((f) => (input as any)[f]);
  await db.runAsync(`UPDATE out_of_budget SET ${setClause} WHERE id = ?`, [
    ...values,
    entryId,
  ]);
}

export async function deleteOutOfBudgetExpense(id: number): Promise<void> {
  const entryId = assertValidId(id, "المصروف خارج الميزانية");
  const db = getDb();
  await db.runAsync(`DELETE FROM out_of_budget WHERE id = ?`, [entryId]);
}
