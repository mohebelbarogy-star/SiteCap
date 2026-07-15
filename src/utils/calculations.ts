import {
  getCategories,
  getExpenses,
  getFundEntries,
  getOutOfBudgetExpenses,
  getProject,
} from "@/db/queries";
import type { ProjectDashboard, CategoryTotal } from "@/types";

/**
 * Direct port of the workbook's formulas.
 *
 * Source sheet: 'تحليل مصاريف' (Expense Analysis)
 *   D31 (Fund In)          = العهدة! C30                  -> SUM(C2:C29)
 *   D33 (Out of budget)    = H8                            -> مصروفات خارج الميزانية! H21
 *   D32 (Total expenses)   = H33                            -> SUM(H9:H30)  [sum of every category's H46/H16/etc total]
 *   C34 (Supervision %)    = user input
 *   D34 (Supervision fee)  = D32 * C34
 *   D35 (Remaining)        = D31 - D32 - D33 - D34
 *
 * Source sheet: 'لوحة التحكم' (Dashboard)
 *   F7  (Spend ratio)      = (D32 + D33) / D31
 *   E-col (category %)     = category total / SUM(all category totals)
 *
 * Each category sheet (e.g. 'سباكة') sums its own line items, sometimes in
 * two sub-sections (materials 'خامات' + labor 'مصنعيات'), e.g.:
 *   G23 = SUM(materials rows)
 *   G43 = SUM(labor rows)
 *   H46 = G23 + G43
 * In this app that's just: SUM(expenses.amount) WHERE categoryId = X,
 * regardless of how many sections/rows exist — section is kept only as a
 * label for the UI, matching the workbook's own category-total formulas.
 */

export async function computeProjectDashboard(
  projectId: number
): Promise<ProjectDashboard> {
  const project = await getProject(projectId);
  const categories = await getCategories(projectId);
  const expenses = await getExpenses(projectId);
  const fundEntries = await getFundEntries(projectId);
  const outOfBudgetItems = await getOutOfBudgetExpenses(projectId);

  // D31: العهدة! C30 = SUM(C2:C29)
  const totalFundIn = sum(fundEntries.map((f) => f.amount));

  // D33: مصروفات خارج الميزانية! H21 = SUM(G8:G17)
  const totalOutOfBudget = sum(outOfBudgetItems.map((o) => o.amount));

  // Per-category totals: each category sheet's H46 = SUM of all its line items
  const categoryTotals: CategoryTotal[] = categories.map((cat) => {
    const catExpenses = expenses.filter((e) => e.categoryId === cat.id);
    const total = sum(catExpenses.map((e) => e.amount));
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      total,
      percentOfTotal: 0, // filled in below once grand total is known
    };
  });

  // D32: SUM(H9:H30) = sum of every category total
  const totalExpenses = sum(categoryTotals.map((c) => c.total));

  // E-column: category total / grand total of all category rows (mirrors dashboard's $D$34 base)
  const grandTotalForPercent = totalExpenses + totalOutOfBudget;
  for (const c of categoryTotals) {
    c.percentOfTotal =
      grandTotalForPercent > 0 ? c.total / grandTotalForPercent : 0;
  }

  // C34 / D34: supervision fee = total expenses * supervision percent
  const supervisionPercent = project?.supervisionPercent ?? 0;
  const supervisionFee = totalExpenses * supervisionPercent;

  // D35: remaining = fundIn - expenses - outOfBudget - supervisionFee
  const remaining =
    totalFundIn - totalExpenses - totalOutOfBudget - supervisionFee;

  // F7: spend ratio = (expenses + outOfBudget) / fundIn
  const spendRatio =
    totalFundIn > 0 ? (totalExpenses + totalOutOfBudget) / totalFundIn : 0;

  const budget = project?.budget ?? 0;
  const budgetUsedRatio =
    budget > 0 ? (totalExpenses + totalOutOfBudget) / budget : 0;

  return {
    totalFundIn,
    totalExpenses,
    totalOutOfBudget,
    supervisionFee,
    remaining,
    spendRatio,
    budgetUsedRatio,
    categoryTotals: categoryTotals.sort((a, b) => b.total - a.total),
  };
}

function sum(values: number[]): number {
  return values.reduce((acc, v) => acc + (Number.isFinite(v) ? v : 0), 0);
}

export function formatCurrency(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ج.م`;
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
