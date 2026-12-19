import type { TransactionDTO as Transaction, ExpenseDTO as Expense } from "@/modules/Cashier/DTO/cashier.dto";

export type DetailedExpenseDAO = Expense;

export type FinanceReportMode = "daily" | "monthly";

export interface FinancePeriodRow {
  period_key: string;
  tx_count: number;
  income: number;
  hpp: number;
  gross_profit: number;
  expense: number;
  net_profit: number;
}

export interface PaymentBreakdownItem {
  payment_method: string;
  tx_count: number;
  total_amount: number;
}

export interface ExpenseBreakdownItem {
  category: string;
  expense_count: number;
  total_amount: number;
}

export interface FinanceReportSummary {
  tx_count: number;
  total_income: number;
  total_hpp: number;
  gross_profit: number;
  total_expense: number;
  net_profit: number;
  hpp_items_total: number;
  hpp_items_covered: number;
}

export interface FinanceReportDAO {
  mode: FinanceReportMode;
  start_date: string;
  end_date: string;
  summary: FinanceReportSummary;
  rows: FinancePeriodRow[];
  payment_breakdown: PaymentBreakdownItem[];
  expense_breakdown: ExpenseBreakdownItem[];
}

export interface TopProductSoldItem {
  product_name: string;
  total_qty: number;
  total_revenue: number;
  total_hpp: number;
  gross_profit: number;
}

export interface FinancePdfReportDAO {
  start_date: string;
  end_date: string;
  summary: FinanceReportSummary;
  daily_rows: FinancePeriodRow[];
  monthly_rows: FinancePeriodRow[];
  payment_breakdown: PaymentBreakdownItem[];
  expense_breakdown: ExpenseBreakdownItem[];
  top_products: TopProductSoldItem[];
}

export interface PdfExportColumns {
  tx_count: boolean;
  income: boolean;
  hpp: boolean;
  gross_profit: boolean;
  expense: boolean;
  net_profit: boolean;
}

export interface PdfExportSections {
  profit_loss: boolean;
  payment_reconciliation: boolean;
  chart: boolean;
  monthly_summary: boolean;
  daily_detail: boolean;
  top_products: boolean;
}

export interface PdfExportOptions {
  columns: PdfExportColumns;
  sections: PdfExportSections;
}

export const DEFAULT_PDF_EXPORT_OPTIONS: PdfExportOptions = {
  columns: {
    tx_count: true,
    income: true,
    hpp: true,
    gross_profit: true,
    expense: true,
    net_profit: true,
  },
  sections: {
    profit_loss: true,
    payment_reconciliation: true,
    chart: true,
    monthly_summary: true,
    daily_detail: true,
    top_products: true,
  },
};

export interface FinancialSummaryDAO {
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  todayExpense: number;
  monthExpense: number;
  transactions: Transaction[];
  expenses: Expense[];
}
