import type { FinanceCategory } from "@/db/schema/finance";

export const EXPENSE_CATEGORY_LABELS: Record<FinanceCategory, string> = {
  FOOD: "Food & Dining",
  GROCERIES: "Groceries",
  TRANSPORT: "Transport",
  SHOPPING: "Shopping",
  ENTERTAINMENT: "Entertainment",
  SUBSCRIPTIONS: "Subscriptions",
  EDUCATION: "Education",
  HEALTHCARE: "Healthcare",
  UTILITIES: "Utilities",
  SALARY: "Salary",
  FREELANCE: "Freelance",
  INVESTMENT: "Investment",
  MISC: "Misc",
};

/**
 * INR currency formatting and integer paise conversion helpers.
 * All monetary amounts are persisted as exact integer paise (1 INR = 100 paise).
 */
export function formatINRFromPaise(paise: number): string {
  const rupees = paise / 100;
  const hasFraction = Math.abs(paise % 100) !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === "string" ? Number.parseFloat(rupees) : rupees;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function paiseToRupeesInput(paise: number): string {
  const rupees = paise / 100;
  return paise % 100 === 0 ? String(Math.round(rupees)) : rupees.toFixed(2);
}
