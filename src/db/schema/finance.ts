import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { goals } from "./goals";

export const TRANSACTION_TYPES = ["INCOME", "EXPENSE"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const FINANCE_CATEGORIES = [
  "FOOD",
  "GROCERIES",
  "TRANSPORT",
  "SHOPPING",
  "ENTERTAINMENT",
  "SUBSCRIPTIONS",
  "EDUCATION",
  "HEALTHCARE",
  "UTILITIES",
  "SALARY",
  "FREELANCE",
  "INVESTMENT",
  "MISC",
] as const;
export type FinanceCategory = (typeof FINANCE_CATEGORIES)[number];

export const EXPENSE_CATEGORIES = [
  "FOOD",
  "GROCERIES",
  "TRANSPORT",
  "SHOPPING",
  "ENTERTAINMENT",
  "SUBSCRIPTIONS",
  "EDUCATION",
  "HEALTHCARE",
  "UTILITIES",
  "MISC",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const BUDGET_CATEGORIES = ["OVERALL", ...EXPENSE_CATEGORIES] as const;
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const TRANSACTION_SOURCES = [
  "MANUAL",
  "SUBSCRIPTION",
  "GROCERY",
] as const;
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number];

export const BILLING_CYCLES = ["MONTHLY", "QUARTERLY", "YEARLY"] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const transactions = pgTable(
  "transactions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type", { enum: TRANSACTION_TYPES }).notNull(),
    amountPaise: integer("amount_paise").notNull(),
    category: text("category", { enum: FINANCE_CATEGORIES })
      .default("MISC")
      .notNull(),
    title: text("title").notNull(),
    notes: text("notes"),
    transactionDate: text("transaction_date").notNull(), // YYYY-MM-DD in IST
    sourceModule: text("source_module", { enum: TRANSACTION_SOURCES })
      .default("MANUAL")
      .notNull(),
    sourceId: text("source_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("transactions_user_date_idx").on(table.userId, table.transactionDate),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    monthKey: text("month_key").notNull(), // YYYY-MM in IST
    category: text("category", { enum: BUDGET_CATEGORIES }).notNull(),
    limitPaise: integer("limit_paise").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("budgets_user_month_cat_uidx").on(
      table.userId,
      table.monthKey,
      table.category,
    ),
  ],
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    category: text("category", { enum: FINANCE_CATEGORIES })
      .default("SUBSCRIPTIONS")
      .notNull(),
    billingCycle: text("billing_cycle", { enum: BILLING_CYCLES })
      .default("MONTHLY")
      .notNull(),
    nextBillingDate: text("next_billing_date").notNull(), // YYYY-MM-DD in IST
    isActive: boolean("is_active").default(true).notNull(),
    autoLogExpense: boolean("auto_log_expense").default(true).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("subscriptions_user_active_date_idx").on(
      table.userId,
      table.isActive,
      table.nextBillingDate,
    ),
  ],
);

export const savingsGoals = pgTable(
  "savings_goals",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    goalId: text("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    targetPaise: integer("target_paise").notNull(),
    savedPaise: integer("saved_paise").default(0).notNull(),
    targetDate: text("target_date"), // YYYY-MM-DD in IST
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("savings_goals_user_goal_idx").on(table.userId, table.goalId)],
);

export type TransactionRecord = typeof transactions.$inferSelect;
export type BudgetRecord = typeof budgets.$inferSelect;
export type SubscriptionRecord = typeof subscriptions.$inferSelect;
export type SavingsGoalRecord = typeof savingsGoals.$inferSelect;
