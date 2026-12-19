"use client";

import {
  ChevronRight,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Search,
  Pencil,
  Trash2,
  CalendarDays,
  User,
  TrendingDown,
  ChevronLeft,
  ChevronRight as ChevronRightIcon,
  PieChart,
  Download,
  FileText,
  CreditCard,
  BarChart3,
  Plus,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import Sidebar from "@/components/Sidebar";
import type { ExpenseDTO as Expense } from "@/modules/Cashier/DTO/cashier.dto";
import type {
  FinanceReportDAO,
  FinanceReportMode,
  PdfExportOptions,
} from "../DAO/finance.dao";
import { ExpenseModal } from "@/modules/Cashier/Component/ExpenseModal";

interface FinanceViewProps {
  activeTab: "overview" | "expenses";
  setActiveTab: (tab: "overview" | "expenses") => void;
  reportMode: FinanceReportMode;
  setReportMode: (mode: FinanceReportMode) => void;
  startDate: string;
  endDate: string;
  setDateRange: (start: string, end: string) => void;
  applyPreset: (preset: "this_month" | "last_month" | "last_30" | "all_history") => void;
  handleExportCsv: () => void;
  handleOpenPdfModal: () => void;
  handleExportPdf: () => void;
  isExportingPdf: boolean;
  isPdfModalOpen: boolean;
  setIsPdfModalOpen: (open: boolean) => void;
  pdfOptions: PdfExportOptions;
  setPdfOptions: (opts: PdfExportOptions) => void;
  reportData?: FinanceReportDAO;
  isReportLoading: boolean;
  expenses: Expense[];
  paginatedExpenses: Expense[];
  isLoading: boolean;
  todayExpense: number;
  monthExpense: number;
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
  totalPages: number;
  totalItems: number;
  fetchData: () => void;
  handleOpenAdd: () => void;
  handleOpenEdit: (exp: Expense) => void;
  handleDelete: (exp: Expense) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  Operasional: "bg-blue-50 text-blue-700 border-blue-200",
  "Suplai / Restock": "bg-amber-50 text-amber-700 border-amber-200",
  Suplai: "bg-amber-50 text-amber-700 border-amber-200",
  Gaji: "bg-purple-50 text-purple-700 border-purple-200",
  Sewa: "bg-pink-50 text-pink-700 border-pink-200",
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Tunai (Cash)",
  qris: "QRIS",
  transfer: "Transfer Bank",
  kasbon: "Kasbon / Hutang",
  split: "Split Payment",
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function formatPeriodLabel(key: string, mode: FinanceReportMode): string {
  const parts = key.split("-");
  if (mode === "monthly" && parts.length >= 2) {
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${MONTH_NAMES[mIdx] || parts[1]} ${parts[0]}`;
  }
  if (parts.length === 3) {
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parts[2]} ${MONTH_NAMES[mIdx] || parts[1]} ${parts[0]}`;
  }
  return key;
}

function formatShortChartLabel(key: string, mode: FinanceReportMode): string {
  const parts = key.split("-");
  if (mode === "monthly" && parts.length >= 2) {
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${MONTH_NAMES[mIdx] || parts[1]} '${parts[0].slice(2)}`;
  }
  if (parts.length === 3) {
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parts[2]} ${MONTH_NAMES[mIdx] || parts[1]}`;
  }
  return key;
}

function formatCompactRp(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${abs}`;
}

export function FinanceView({
  activeTab,
  setActiveTab,
  reportMode,
  setReportMode,
  startDate,
  endDate,
  setDateRange,
  applyPreset,
  handleExportCsv,
  handleOpenPdfModal,
  handleExportPdf,
  isExportingPdf,
  isPdfModalOpen,
  setIsPdfModalOpen,
  pdfOptions,
  setPdfOptions,
  reportData,
  isReportLoading,
  expenses,
  paginatedExpenses,
  isLoading,
  todayExpense,
  monthExpense,
  isModalOpen,
  setIsModalOpen,
  selectedExpense,
  setSelectedExpense,
  selectedCategory,
  setSelectedCategory,
  searchQuery,
  setSearchQuery,
  currentPage,
  setCurrentPage,
  totalPages,
  totalItems,
  fetchData,
  handleOpenAdd,
  handleOpenEdit,
  handleDelete,
}: FinanceViewProps) {
  const summary = reportData?.summary ?? {
    tx_count: 0,
    total_income: 0,
    total_hpp: 0,
    gross_profit: 0,
    total_expense: 0,
    net_profit: 0,
    hpp_items_total: 0,
    hpp_items_covered: 0,
  };
  const rows = reportData?.rows ?? [];
  const paymentBreakdown = reportData?.payment_breakdown ?? [];
  const expenseBreakdown = reportData?.expense_breakdown ?? [];

  const marginPct =
    summary.total_income > 0 ? ((summary.net_profit / summary.total_income) * 100).toFixed(1) : "0.0";
  const hppCoveragePct =
    summary.hpp_items_total > 0
      ? ((summary.hpp_items_covered / summary.hpp_items_total) * 100).toFixed(1)
      : "0.0";

  const chartData = rows.map((r) => ({
    label: formatShortChartLabel(r.period_key, reportMode),
    Pemasukan: r.income,
    HPP: r.hpp,
    Pengeluaran: r.expense,
    "Laba Bersih": r.net_profit,
  }));

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 font-sans text-slate-900">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 sm:h-18 bg-white border-b-2 border-slate-200 flex items-center justify-between px-6 sm:px-8 shrink-0 shadow-sm relative z-30">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700 shadow-xs">
              <Wallet className="h-6 w-6 stroke-[2.5]" />
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <ChevronRight className="h-4 w-4 stroke-[2.5]" />
              <span className="text-base sm:text-lg font-black text-slate-900">Keuangan & Laporan Laba Rugi</span>
            </div>
          </div>

          <div className="flex bg-slate-100 p-1.5 rounded-xl gap-1">
            <button
              onClick={() => setActiveTab("overview")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-black transition-all cursor-pointer ${
                activeTab === "overview"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <PieChart className="h-4 w-4 stroke-[2.5]" />
              Laporan Keuangan
            </button>
            <button
              onClick={() => setActiveTab("expenses")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-black transition-all cursor-pointer ${
                activeTab === "expenses"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Wallet className="h-4 w-4 stroke-[2.5]" />
              Detail Pengeluaran ({expenses.length})
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-slate-50/50">
          {activeTab === "overview" ? (
            <div className="space-y-6">
              {/* Title + Action Buttons */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    Laporan Keuangan & Arus Kas
                  </h2>
                  <p className="text-slate-600 text-sm sm:text-base font-bold mt-1">
                    Rincian pemasukan, pengeluaran, dan laba bersih per hari atau per bulan.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={handleOpenPdfModal}
                    disabled={isExportingPdf || !startDate || !endDate}
                    className="flex items-center gap-2 bg-slate-900 text-white text-xs sm:text-sm font-black px-4 py-2.5 rounded-xl hover:bg-slate-800 transition-all shadow-md cursor-pointer disabled:opacity-40"
                  >
                    <FileText className="h-4 w-4 stroke-[2.5]" />
                    {isExportingPdf ? "Menyiapkan PDF..." : "Export PDF"}
                  </button>
                  <button
                    onClick={handleExportCsv}
                    disabled={!reportData || rows.length === 0}
                    className="flex items-center gap-2 bg-white border-2 border-slate-200 text-slate-800 text-xs sm:text-sm font-black px-4 py-2.5 rounded-xl hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-40"
                  >
                    <Download className="h-4 w-4 stroke-[2.5]" />
                    Export CSV
                  </button>
                  <button
                    onClick={handleOpenAdd}
                    className="flex items-center gap-2 bg-red-600 text-white text-xs sm:text-sm font-black px-4 py-2.5 rounded-xl hover:bg-red-700 transition-all shadow-md shadow-red-600/20 cursor-pointer"
                  >
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                    Catat Pengeluaran
                  </button>
                </div>
              </div>

              {/* Filter Bar: Mode Per Hari / Per Bulan + Rentang Tanggal + Presets */}
              <div className="bg-white p-5 rounded-2xl border-2 border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  {/* Mode Switcher */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-500">Tampilan:</span>
                    <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                      <button
                        onClick={() => setReportMode("daily")}
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer ${
                          reportMode === "daily"
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-slate-700 hover:text-slate-900"
                        }`}
                      >
                        Per Hari
                      </button>
                      <button
                        onClick={() => setReportMode("monthly")}
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer ${
                          reportMode === "monthly"
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-slate-700 hover:text-slate-900"
                        }`}
                      >
                        Per Bulan
                      </button>
                    </div>
                  </div>

                  {/* Date Range Inputs */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-black text-slate-500 uppercase">Dari</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setDateRange(e.target.value, endDate)}
                        className="h-10 rounded-xl border-2 border-slate-200 px-3 text-sm font-bold text-slate-900 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-black text-slate-500 uppercase">Sampai</label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setDateRange(startDate, e.target.value)}
                        className="h-10 rounded-xl border-2 border-slate-200 px-3 text-sm font-bold text-slate-900 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-400 mr-1">Cepat:</span>
                  <button
                    onClick={() => applyPreset("this_month")}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-black text-slate-700 transition-colors cursor-pointer"
                  >
                    Bulan Ini (Tgl 1–Akhir)
                  </button>
                  <button
                    onClick={() => applyPreset("last_month")}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-black text-slate-700 transition-colors cursor-pointer"
                  >
                    Bulan Lalu
                  </button>
                  <button
                    onClick={() => applyPreset("last_30")}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-black text-slate-700 transition-colors cursor-pointer"
                  >
                    30 Hari Terakhir
                  </button>
                  <button
                    onClick={() => applyPreset("all_history")}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-black text-slate-700 transition-colors cursor-pointer"
                  >
                    Semua Bulan (Jun–Des 2026)
                  </button>
                </div>
              </div>

              {/* 4 Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm">
                  <div className="flex items-center gap-2 text-emerald-600 mb-2">
                    <ArrowUpRight className="h-5 w-5 stroke-[2.5]" />
                    <span className="text-xs font-black uppercase tracking-wider">Total Pemasukan</span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-emerald-600">
                    Rp {summary.total_income.toLocaleString("id-ID")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 font-bold">
                    {summary.tx_count.toLocaleString("id-ID")} transaksi selesai
                  </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm">
                  <div className="flex items-center gap-2 text-amber-600 mb-2">
                    <BarChart3 className="h-5 w-5 stroke-[2.5]" />
                    <span className="text-xs font-black uppercase tracking-wider">Total HPP (Modal)</span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-amber-600">
                    Rp {summary.total_hpp.toLocaleString("id-ID")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 font-bold">
                    Riil: {hppCoveragePct}% ({summary.hpp_items_covered.toLocaleString("id-ID")}/{summary.hpp_items_total.toLocaleString("id-ID")} item) • Sisanya estimasi
                  </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm">
                  <div className="flex items-center gap-2 text-red-500 mb-2">
                    <ArrowDownRight className="h-5 w-5 stroke-[2.5]" />
                    <span className="text-xs font-black uppercase tracking-wider">Total Pengeluaran</span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-red-500">
                    Rp {summary.total_expense.toLocaleString("id-ID")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 font-bold">
                    {expenseBreakdown.reduce((a, b) => a + b.expense_count, 0)} catatan biaya
                  </p>
                </div>

                <div
                  className={`p-6 rounded-2xl border-2 shadow-sm ${
                    summary.net_profit >= 0
                      ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                      : "bg-red-50 border-red-400 text-red-700"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="h-5 w-5 stroke-[2.5]" />
                    <span className="text-xs font-black uppercase tracking-wider">Laba Bersih</span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black">
                    Rp {summary.net_profit.toLocaleString("id-ID")}
                  </h3>
                  <p className="text-xs opacity-80 mt-2 font-bold">
                    Laba Kotor: Rp {summary.gross_profit.toLocaleString("id-ID")} ({marginPct}%)
                  </p>
                </div>
              </div>

              {summary.hpp_items_total > 0 && summary.hpp_items_covered < summary.hpp_items_total && (
                <div className="bg-amber-50 border-2 border-amber-300 text-amber-900 rounded-2xl px-5 py-3.5 text-xs sm:text-sm font-bold">
                  Info HPP: {summary.hpp_items_covered.toLocaleString("id-ID")} dari{" "}
                  {summary.hpp_items_total.toLocaleString("id-ID")} item terjual ({hppCoveragePct}%) memakai
                  Harga Modal riil (`best_price`). Sisanya memakai estimasi bertingkat (Telur 1,5%, Grosir/Dus 3,5%, Menengah 7%, Eceran 10%).
                </div>
              )}

              {/* Chart: Tren Pemasukan vs Pengeluaran vs Laba Bersih */}
              <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      Grafik Keuangan {reportMode === "daily" ? "Harian" : "Bulanan"}
                    </h3>
                    <p className="text-xs font-bold text-slate-500">
                      Perbandingan Pemasukan, Pengeluaran, dan Laba Bersih
                    </p>
                  </div>
                </div>
                {isReportLoading ? (
                  <div className="h-72 flex items-center justify-center text-sm font-black text-slate-400">
                    Memuat grafik...
                  </div>
                ) : chartData.length === 0 ? (
                  <div className="h-72 flex items-center justify-center text-sm font-black text-slate-400">
                    Tidak ada data pada rentang tanggal ini.
                  </div>
                ) : (
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fontWeight: 700, fill: "#475569" }}
                          interval="preserveStartEnd"
                        />
                        <YAxis
                          tickFormatter={formatCompactRp}
                          tick={{ fontSize: 11, fontWeight: 700, fill: "#475569" }}
                          width={58}
                        />
                        <Tooltip
                          formatter={(value: unknown) =>
                            `Rp ${Number(value || 0).toLocaleString("id-ID")}`
                          }
                          contentStyle={{
                            borderRadius: "12px",
                            border: "2px solid #e2e8f0",
                            fontWeight: 700,
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px", fontWeight: 800 }} />
                        <Bar dataKey="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="HPP" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Pengeluaran" fill="#ef4444" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Laba Bersih" fill="#2563eb" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Rincian Tabel Per Hari / Per Bulan + TOTAL */}
              <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b-2 border-slate-100 flex items-center justify-between">
                  <h3 className="text-lg font-black text-slate-900">
                    Rincian {reportMode === "daily" ? "Per Hari" : "Per Bulan"} ({startDate} s/d {endDate})
                  </h3>
                  <span className="text-xs font-black text-slate-500 uppercase">
                    {rows.length} {reportMode === "daily" ? "Hari" : "Bulan"}
                  </span>
                </div>

                {isReportLoading ? (
                  <div className="py-16 text-center text-sm font-black text-slate-400">
                    Menghitung rincian laporan...
                  </div>
                ) : rows.length === 0 ? (
                  <div className="py-16 text-center text-sm font-black text-slate-400">
                    Tidak ada data pada rentang tanggal yang dipilih.
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[480px]">
                    <table className="w-full text-left border-collapse min-w-[860px]">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-slate-100 border-b-2 border-slate-200 text-slate-800 uppercase tracking-wider text-xs font-black">
                          <th className="py-3.5 px-6">{reportMode === "daily" ? "Tanggal" : "Bulan"}</th>
                          <th className="py-3.5 px-4 text-right">Transaksi</th>
                          <th className="py-3.5 px-4 text-right">Pemasukan (Omzet)</th>
                          <th className="py-3.5 px-4 text-right">HPP</th>
                          <th className="py-3.5 px-4 text-right">Laba Kotor</th>
                          <th className="py-3.5 px-4 text-right">Pengeluaran</th>
                          <th className="py-3.5 px-6 text-right">Laba Bersih</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {rows.map((r) => (
                          <tr key={r.period_key} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3.5 px-6 font-black text-slate-900">
                              {formatPeriodLabel(r.period_key, reportMode)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-slate-600">
                              {r.tx_count.toLocaleString("id-ID")}
                            </td>
                            <td className="py-3.5 px-4 text-right font-black text-emerald-600">
                              Rp {r.income.toLocaleString("id-ID")}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-amber-600">
                              Rp {r.hpp.toLocaleString("id-ID")}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-slate-800">
                              Rp {r.gross_profit.toLocaleString("id-ID")}
                            </td>
                            <td className="py-3.5 px-4 text-right font-black text-red-500">
                              Rp {r.expense.toLocaleString("id-ID")}
                            </td>
                            <td
                              className={`py-3.5 px-6 text-right font-black ${
                                r.net_profit >= 0 ? "text-blue-700" : "text-red-600"
                              }`}
                            >
                              Rp {r.net_profit.toLocaleString("id-ID")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="sticky bottom-0 z-10">
                        <tr className="bg-slate-900 text-white font-black text-sm border-t-2 border-slate-300">
                          <td className="py-4 px-6 uppercase tracking-wider">TOTAL PERIODE</td>
                          <td className="py-4 px-4 text-right">
                            {summary.tx_count.toLocaleString("id-ID")}
                          </td>
                          <td className="py-4 px-4 text-right text-emerald-300">
                            Rp {summary.total_income.toLocaleString("id-ID")}
                          </td>
                          <td className="py-4 px-4 text-right text-amber-300">
                            Rp {summary.total_hpp.toLocaleString("id-ID")}
                          </td>
                          <td className="py-4 px-4 text-right text-slate-100">
                            Rp {summary.gross_profit.toLocaleString("id-ID")}
                          </td>
                          <td className="py-4 px-4 text-right text-red-300">
                            Rp {summary.total_expense.toLocaleString("id-ID")}
                          </td>
                          <td className="py-4 px-6 text-right text-blue-300">
                            Rp {summary.net_profit.toLocaleString("id-ID")}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>

              {/* Breakdown Metode Pembayaran & Kategori Pengeluaran */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-blue-600 stroke-[2.5]" />
                    <h3 className="text-lg font-black text-slate-900">Rekonsiliasi Metode Pembayaran</h3>
                  </div>
                  {paymentBreakdown.length === 0 ? (
                    <p className="text-sm font-bold text-slate-400 py-6 text-center">Belum ada transaksi.</p>
                  ) : (
                    <div className="space-y-3">
                      {paymentBreakdown.map((p) => {
                        const pct =
                          summary.total_income > 0
                            ? Math.round((p.total_amount / summary.total_income) * 100)
                            : 0;
                        return (
                          <div key={p.payment_method} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-black text-slate-800">
                                {PAYMENT_LABELS[p.payment_method] || p.payment_method.toUpperCase()}
                                <span className="text-xs font-bold text-slate-500 ml-2">
                                  ({p.tx_count.toLocaleString("id-ID")} trx)
                                </span>
                              </span>
                              <span className="font-black text-slate-900">
                                Rp {p.total_amount.toLocaleString("id-ID")} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full"
                                style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-red-500 stroke-[2.5]" />
                    <h3 className="text-lg font-black text-slate-900">Pengeluaran per Kategori</h3>
                  </div>
                  {expenseBreakdown.length === 0 ? (
                    <p className="text-sm font-bold text-slate-400 py-6 text-center">
                      Belum ada pengeluaran pada periode ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {expenseBreakdown.map((e) => {
                        const pct =
                          summary.total_expense > 0
                            ? Math.round((e.total_amount / summary.total_expense) * 100)
                            : 0;
                        return (
                          <div key={e.category} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-black text-slate-800">
                                {e.category}
                                <span className="text-xs font-bold text-slate-500 ml-2">
                                  ({e.expense_count} pos)
                                </span>
                              </span>
                              <span className="font-black text-red-600">
                                Rp {e.total_amount.toLocaleString("id-ID")} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-red-500 rounded-full"
                                style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* TAB 2: DETAIL & KELOLA PENGELUARAN */
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    Manajemen Pengeluaran Toko
                  </h2>
                  <p className="text-slate-600 text-sm sm:text-base font-bold mt-1">
                    Catat dan audit seluruh biaya operasional & belanja stok toko.
                  </p>
                </div>
                <button
                  onClick={handleOpenAdd}
                  className="bg-red-600 text-white text-xs sm:text-sm font-black px-4 py-2.5 rounded-xl uppercase tracking-wider hover:bg-red-700 transition-all shadow-md shadow-red-600/20 cursor-pointer"
                >
                  + Catat Pengeluaran
                </button>
              </div>

              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="p-6 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-xs sm:text-sm font-black uppercase text-slate-500 tracking-wider">
                      Pengeluaran Hari Ini
                    </span>
                    <h3 className="text-3xl font-black text-slate-900 mt-1">
                      Rp {todayExpense.toLocaleString("id-ID")}
                    </h3>
                  </div>
                  <div className="h-14 w-14 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-red-500">
                    <TrendingDown className="h-7 w-7 stroke-[2.5]" />
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-xs sm:text-sm font-black uppercase text-slate-500 tracking-wider">
                      Pengeluaran Bulan Ini
                    </span>
                    <h3 className="text-3xl font-black text-slate-900 mt-1">
                      Rp {monthExpense.toLocaleString("id-ID")}
                    </h3>
                  </div>
                  <div className="h-14 w-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                    <Wallet className="h-7 w-7 stroke-[2.5]" />
                  </div>
                </div>
              </div>

              {/* Search & Category Filter Bar */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border-2 border-slate-200 shadow-sm">
                <div className="flex flex-wrap gap-2">
                  {["all", "Operasional", "Suplai", "Gaji", "Sewa"].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => {
                        setSelectedCategory(cat);
                        setCurrentPage(1);
                      }}
                      className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                        selectedCategory === cat
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {cat === "all" ? "Semua Kategori" : cat}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5 stroke-[2.5]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Cari pengeluaran..."
                    className="h-12 w-full rounded-xl border-2 border-slate-200 pl-12 pr-4 text-sm sm:text-base font-bold outline-none focus:border-blue-600 bg-slate-50 focus:bg-white transition-all text-slate-900"
                  />
                </div>
              </div>

              {/* Table Expenses */}
              <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm overflow-hidden">
                {isLoading ? (
                  <div className="py-20 text-center text-slate-400 font-black text-sm">Memuat data pengeluaran...</div>
                ) : paginatedExpenses.length === 0 ? (
                  <div className="py-20 text-center text-slate-400 font-black text-sm">Tidak ada data pengeluaran ditemukan.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[800px]">
                      <thead>
                        <tr className="bg-slate-100 border-b-2 border-slate-200 text-slate-800 uppercase tracking-wider text-xs sm:text-sm font-black">
                          <th className="py-4 px-6">Nama Pengeluaran</th>
                          <th className="py-4 px-6">Kategori</th>
                          <th className="py-4 px-6">Dicatat Oleh</th>
                          <th className="py-4 px-6">Waktu & Tanggal</th>
                          <th className="py-4 px-6 text-right">Nominal Biaya</th>
                          <th className="py-4 px-6 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedExpenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-4 px-6 font-black text-slate-900 text-base">{exp.name}</td>
                            <td className="py-4 px-6">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-black border ${
                                  CATEGORY_COLORS[exp.category] || "bg-slate-100 text-slate-700 border-slate-200"
                                }`}
                              >
                                {exp.category}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-slate-700 font-bold text-sm sm:text-base">
                              <span className="flex items-center gap-1.5 font-bold">
                                <User className="h-4 w-4 text-slate-400 stroke-[2.5]" /> {exp.user?.name || "Kasir Toko"}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-slate-600 font-mono text-xs sm:text-sm font-bold">
                              <span className="flex items-center gap-1.5">
                                <CalendarDays className="h-4 w-4 text-slate-400 stroke-[2.5]" />
                                {exp.created_at
                                  ? new Date(exp.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
                                  : "Hari ini (Tanpa Tanggal)"}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-right font-black text-red-600 text-base sm:text-lg">
                              -Rp {exp.amount.toLocaleString("id-ID")}
                            </td>
                            <td className="py-4 px-6 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleOpenEdit(exp)}
                                  className="p-2 text-slate-500 hover:text-blue-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
                                  title="Edit Pengeluaran"
                                >
                                  <Pencil className="h-4.5 w-4.5 stroke-[2.5]" />
                                </button>
                                <button
                                  onClick={() => handleDelete(exp)}
                                  className="p-2 text-slate-500 hover:text-red-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
                                  title="Hapus Pengeluaran"
                                >
                                  <Trash2 className="h-4.5 w-4.5 stroke-[2.5]" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Halaman {currentPage} dari {totalPages} • Total {totalItems} catatan
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage(currentPage - 1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage(currentPage + 1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        <ChevronRightIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      <ExpenseModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedExpense(null);
        }}
        onSuccess={fetchData}
        expenseData={selectedExpense || undefined}
      />

      {isPdfModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900">Pengaturan Export PDF</h3>
                <p className="text-xs font-bold text-slate-500">
                  Pilih kolom dan bagian yang ingin dicetak ({startDate} s/d {endDate})
                </p>
              </div>
              <button
                onClick={() => setIsPdfModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
              {/* Quick Presets */}
              <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Preset Cepat
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPdfOptions({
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
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-black text-slate-700 cursor-pointer"
                  >
                    Semua Lengkap
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPdfOptions({
                        columns: {
                          tx_count: true,
                          income: true,
                          hpp: false,
                          gross_profit: false,
                          expense: false,
                          net_profit: false,
                        },
                        sections: {
                          profit_loss: false,
                          payment_reconciliation: true,
                          chart: true,
                          monthly_summary: true,
                          daily_detail: true,
                          top_products: true,
                        },
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-xs font-black text-emerald-700 border border-emerald-200 cursor-pointer"
                  >
                    Hanya Pemasukan
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPdfOptions({
                        columns: {
                          tx_count: true,
                          income: true,
                          hpp: false,
                          gross_profit: false,
                          expense: true,
                          net_profit: true,
                        },
                        sections: {
                          profit_loss: true,
                          payment_reconciliation: true,
                          chart: true,
                          monthly_summary: true,
                          daily_detail: true,
                          top_products: false,
                        },
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-xs font-black text-blue-700 border border-blue-200 cursor-pointer"
                  >
                    Arus Kas (Masuk & Keluar)
                  </button>
                </div>
              </div>

              {/* Column Toggles */}
              <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Kolom Angka
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      ["tx_count", "Jumlah Transaksi"],
                      ["income", "Pemasukan (Omzet)"],
                      ["hpp", "HPP (Modal)"],
                      ["gross_profit", "Laba Kotor"],
                      ["expense", "Pengeluaran"],
                      ["net_profit", "Laba Bersih"],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm font-bold text-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={pdfOptions.columns[key]}
                        onChange={(e) =>
                          setPdfOptions({
                            ...pdfOptions,
                            columns: { ...pdfOptions.columns, [key]: e.target.checked },
                          })
                        }
                        className="h-4 w-4 accent-blue-600 rounded"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              {/* Section Toggles */}
              <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Bagian Laporan
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      ["profit_loss", "Laporan Laba Rugi"],
                      ["payment_reconciliation", "Rekonsiliasi Pembayaran"],
                      ["chart", "Grafik Tren Keuangan"],
                      ["monthly_summary", "Rekap Total Per Bulan"],
                      ["daily_detail", "Rincian Setiap Tanggal"],
                      ["top_products", "Produk Terjual (Top 50)"],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm font-bold text-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={pdfOptions.sections[key]}
                        onChange={(e) =>
                          setPdfOptions({
                            ...pdfOptions,
                            sections: { ...pdfOptions.sections, [key]: e.target.checked },
                          })
                        }
                        className="h-4 w-4 accent-blue-600 rounded"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsPdfModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-black text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-black hover:bg-slate-800 cursor-pointer disabled:opacity-40"
              >
                <FileText className="h-4 w-4 stroke-[2.5]" />
                {isExportingPdf ? "Menyiapkan..." : "Cetak / Simpan PDF"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
