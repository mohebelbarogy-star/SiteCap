// Core data model — mirrors the structure found in the source Excel workbook:
// Project -> Fund-in entries (العهدة) + Expense categories -> Expense items
//         -> Out-of-budget expenses
// Remaining balance = FundIn - Expenses - OutOfBudget - SupervisionFee
// SupervisionFee = Expenses * supervisionPercent

export interface Project {
  id: number;
  name: string;
  clientName: string;
  startDate: string; // ISO date
  endDate: string; // ISO date
  budget: number;
  supervisionPercent: number; // stored as a fraction, e.g. 0.05 = 5%
  createdAt: string;
}

export interface Category {
  id: number;
  projectId: number;
  name: string;
  orderIndex: number;
}

export type ExpenseSection = "خامات" | "مصنعيات" | "عام";

export interface Expense {
  id: number;
  projectId: number;
  categoryId: number;
  section: ExpenseSection;
  description: string;
  amount: number;
  date: string; // ISO date
  notes?: string;
}

export interface FundEntry {
  id: number;
  projectId: number;
  description: string;
  amount: number;
  date: string;
  notes?: string;
}

export interface OutOfBudgetExpense {
  id: number;
  projectId: number;
  description: string;
  amount: number;
  date: string;
  notes?: string;
}

export interface CategoryTotal {
  categoryId: number;
  categoryName: string;
  total: number;
  percentOfTotal: number;
}

export interface ProjectDashboard {
  totalFundIn: number;
  totalExpenses: number;
  totalOutOfBudget: number;
  supervisionFee: number;
  remaining: number;
  spendRatio: number; // (expenses + outOfBudget) / fundIn
  budgetUsedRatio: number; // (expenses + outOfBudget) / budget
  categoryTotals: CategoryTotal[];
}
