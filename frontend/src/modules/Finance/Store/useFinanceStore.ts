import { create } from "zustand";
import type { ExpenseDTO as Expense } from "@/modules/Cashier/DTO/cashier.dto";
import type { FinanceReportMode } from "@/modules/Finance/DAO/finance.dao";

function getDefaultMonthRange(): { startDate: string; endDate: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastDay = new Date(y, m + 1, 0).getDate();
  return {
    startDate: `${y}-${pad(m + 1)}-01`,
    endDate: `${y}-${pad(m + 1)}-${pad(lastDay)}`,
  };
}

interface FinanceState {
  activeTab: "overview" | "expenses";
  setActiveTab: (tab: "overview" | "expenses") => void;
  reportMode: FinanceReportMode;
  setReportMode: (mode: FinanceReportMode) => void;
  startDate: string;
  endDate: string;
  setDateRange: (startDate: string, endDate: string) => void;
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
  selectedExpense: Expense | null;
  setSelectedExpense: (exp: Expense | null) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  currentPage: number;
  setCurrentPage: (p: number) => void;
}

const defaultRange = getDefaultMonthRange();

export const useFinanceStore = create<FinanceState>((set) => ({
  activeTab: "overview",
  setActiveTab: (tab) => set({ activeTab: tab }),
  reportMode: "daily",
  setReportMode: (mode) => set({ reportMode: mode }),
  startDate: defaultRange.startDate,
  endDate: defaultRange.endDate,
  setDateRange: (startDate, endDate) => set({ startDate, endDate }),
  isModalOpen: false,
  setIsModalOpen: (open) => set({ isModalOpen: open }),
  selectedExpense: null,
  setSelectedExpense: (exp) => set({ selectedExpense: exp }),
  selectedCategory: "all",
  setSelectedCategory: (cat) => set({ selectedCategory: cat }),
  searchQuery: "",
  setSearchQuery: (q) => set({ searchQuery: q }),
  currentPage: 1,
  setCurrentPage: (p) => set({ currentPage: p }),
}));
