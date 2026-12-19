import { supabase } from "@/helper/supabaseClient";
import type {
  FinancialSummaryDAO,
  FinanceReportDAO,
  FinanceReportMode,
  FinancePdfReportDAO,
} from "@/modules/Finance/DAO/finance.dao";
import type { TransactionDTO as Transaction, ExpenseDTO as Expense } from "@/modules/Cashier/DTO/cashier.dto";

export async function fetchFinanceReport(
  mode: FinanceReportMode,
  startDate: string,
  endDate: string
): Promise<FinanceReportDAO> {
  const { data, error } = await supabase.rpc("get_finance_report", {
    p_mode: mode,
    p_start_date: startDate,
    p_end_date: endDate,
  });

  if (error) throw error;
  return data as FinanceReportDAO;
}

export async function fetchFinancePdfReport(
  startDate: string,
  endDate: string,
  productLimit = 50
): Promise<FinancePdfReportDAO> {
  const { data, error } = await supabase.rpc("get_finance_pdf_report", {
    p_start_date: startDate,
    p_end_date: endDate,
    p_product_limit: productLimit,
  });

  if (error) throw error;
  return data as FinancePdfReportDAO;
}

export async function fetchFinancialOverview(): Promise<FinancialSummaryDAO> {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayLocalStr = now.toLocaleDateString("en-CA");

  const [resTrx, resExp] = await Promise.all([
    supabase
      .from("transactions")
      .select("*")
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("expenses")
      .select(`*, user:users(id, name, email)`)
      .order("created_at", { ascending: false }),
  ]);

  if (resTrx.error) throw resTrx.error;
  if (resExp.error) throw resExp.error;

  const transactions = (resTrx.data as Transaction[]) || [];
  const expenses = (resExp.data as Expense[]) || [];

  const parseAmount = (val: unknown): number => {
    if (typeof val === "number") return isNaN(val) ? 0 : val;
    if (!val) return 0;
    const cleaned = String(val).replace(/\D/g, "");
    return parseInt(cleaned, 10) || 0;
  };

  const totalIncome = transactions.reduce((sum, t) => sum + parseAmount(t.total_amount), 0);
  const totalExpense = expenses.reduce((sum, e) => sum + parseAmount(e.amount), 0);
  const netProfit = totalIncome - totalExpense;

  const todayExpense = expenses
    .filter((e) => {
      if (!e.created_at) return false;
      const d = new Date(e.created_at);
      if (isNaN(d.getTime())) return false;
      return d.toLocaleDateString("en-CA") === todayLocalStr;
    })
    .reduce((sum, e) => sum + parseAmount(e.amount), 0);

  const monthExpense = expenses
    .filter((e) => {
      if (!e.created_at) return false;
      const d = new Date(e.created_at);
      if (isNaN(d.getTime())) return false;
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    })
    .reduce((sum, e) => sum + parseAmount(e.amount), 0);

  return {
    totalIncome,
    totalExpense,
    netProfit,
    todayExpense,
    monthExpense,
    transactions,
    expenses,
  };
}

export async function deleteExpenseService(id: number): Promise<{ success: boolean }> {
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) throw error;
  return { success: true };
}
