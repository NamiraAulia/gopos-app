"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchFinancialOverview,
  fetchFinanceReport,
  fetchFinancePdfReport,
  deleteExpenseService,
} from "@/service/finance.service";
import { useFinanceStore } from "../Store/useFinanceStore";
import { FinanceView } from "../Component/FinanceView";
import { exportFinanceBookkeepingPdf } from "../Helper/financePdfExport";
import {
  DEFAULT_PDF_EXPORT_OPTIONS,
  type PdfExportOptions,
} from "../DAO/finance.dao";
import type { ExpenseDTO as Expense } from "@/modules/Cashier/DTO/cashier.dto";
import { useAuthStore, useIsAdmin, useIsHydrated } from "@/store/authStore";
import ForbiddenView from "@/components/ForbiddenView";

function toLocalDateStr(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function FinanceContainer() {
  const queryClient = useQueryClient();
  const isAdmin = useIsAdmin();
  const isHydrated = useIsHydrated();
  const userName = useAuthStore((s) => s.user?.username || "Admin");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfOptions, setPdfOptions] = useState<PdfExportOptions>(DEFAULT_PDF_EXPORT_OPTIONS);

  const {
    activeTab,
    setActiveTab,
    reportMode,
    setReportMode,
    startDate,
    endDate,
    setDateRange,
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
  } = useFinanceStore();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["financeOverview"],
    queryFn: fetchFinancialOverview,
    enabled: isHydrated && isAdmin,
  });

  const {
    data: reportData,
    isLoading: isReportLoading,
    refetch: refetchReport,
  } = useQuery({
    queryKey: ["financeReport", reportMode, startDate, endDate],
    queryFn: () => fetchFinanceReport(reportMode, startDate, endDate),
    enabled: isHydrated && isAdmin && Boolean(startDate) && Boolean(endDate),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteExpenseService,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financeOverview"] });
      queryClient.invalidateQueries({ queryKey: ["financeReport"] });
    },
    onError: (err: any) => {
      alert("Gagal menghapus pengeluaran: " + (err.message || "Error"));
    },
  });

  if (isHydrated && !isAdmin) {
    return <ForbiddenView />;
  }

  const expenses = data?.expenses || [];
  const todayExpense = data?.todayExpense || 0;
  const monthExpense = data?.monthExpense || 0;

  const itemsPerPage = 10;
  const filteredExpenses = expenses.filter((e) => {
    if (selectedCategory !== "all" && e.category !== selectedCategory) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        e.name?.toLowerCase().includes(q) ||
        e.category?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.ceil(filteredExpenses.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedExpenses = filteredExpenses.slice(startIndex, startIndex + itemsPerPage);

  const fetchData = () => {
    queryClient.invalidateQueries({ queryKey: ["financeOverview"] });
    queryClient.invalidateQueries({ queryKey: ["financeReport"] });
    refetch();
    refetchReport();
  };

  const handleOpenAdd = () => {
    setSelectedExpense(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (exp: Expense) => {
    setSelectedExpense(exp);
    setIsModalOpen(true);
  };

  const handleDelete = (exp: Expense) => {
    if (confirm(`Apakah Anda yakin ingin menghapus catatan pengeluaran "${exp.name}"?`)) {
      deleteMutation.mutate(exp.id);
    }
  };

  const applyPreset = (preset: "this_month" | "last_month" | "last_30" | "all_history") => {
    const now = new Date();
    if (preset === "this_month") {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setReportMode("daily");
      setDateRange(toLocalDateStr(first), toLocalDateStr(last));
    } else if (preset === "last_month") {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setReportMode("daily");
      setDateRange(toLocalDateStr(first), toLocalDateStr(last));
    } else if (preset === "last_30") {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      setReportMode("daily");
      setDateRange(toLocalDateStr(start), toLocalDateStr(now));
    } else if (preset === "all_history") {
      setReportMode("monthly");
      setDateRange("2026-06-01", toLocalDateStr(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    }
  };

  const handleExportCsv = () => {
    if (!reportData) return;
    const header = [
      "Periode",
      "Jumlah Transaksi",
      "Pemasukan (Rp)",
      "HPP Tercatat (Rp)",
      "Laba Kotor (Rp)",
      "Pengeluaran (Rp)",
      "Laba Bersih (Rp)",
    ];
    const lines = [header.join(",")];
    for (const r of reportData.rows) {
      lines.push([r.period_key, r.tx_count, r.income, r.hpp, r.gross_profit, r.expense, r.net_profit].join(","));
    }
    lines.push([
      "TOTAL",
      reportData.summary.tx_count,
      reportData.summary.total_income,
      reportData.summary.total_hpp,
      reportData.summary.gross_profit,
      reportData.summary.total_expense,
      reportData.summary.net_profit,
    ].join(","));

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-keuangan-${reportMode}-${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenPdfModal = () => {
    if (!startDate || !endDate) return;
    setIsPdfModalOpen(true);
  };

  const handleExportPdf = async () => {
    if (!startDate || !endDate || isExportingPdf) return;
    try {
      setIsExportingPdf(true);
      const pdfReport = await fetchFinancePdfReport(startDate, endDate, 50);
      setIsPdfModalOpen(false);
      exportFinanceBookkeepingPdf(pdfReport, userName, pdfOptions);
    } catch (err: any) {
      alert("Gagal menyiapkan PDF laporan: " + (err.message || "Error"));
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <FinanceView
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      reportMode={reportMode}
      setReportMode={setReportMode}
      startDate={startDate}
      endDate={endDate}
      setDateRange={setDateRange}
      applyPreset={applyPreset}
      handleExportCsv={handleExportCsv}
      handleOpenPdfModal={handleOpenPdfModal}
      handleExportPdf={handleExportPdf}
      isExportingPdf={isExportingPdf}
      isPdfModalOpen={isPdfModalOpen}
      setIsPdfModalOpen={setIsPdfModalOpen}
      pdfOptions={pdfOptions}
      setPdfOptions={setPdfOptions}
      reportData={reportData}
      isReportLoading={isReportLoading}
      expenses={expenses}
      paginatedExpenses={paginatedExpenses}
      isLoading={isLoading}
      todayExpense={todayExpense}
      monthExpense={monthExpense}
      isModalOpen={isModalOpen}
      setIsModalOpen={setIsModalOpen}
      selectedExpense={selectedExpense}
      setSelectedExpense={setSelectedExpense}
      selectedCategory={selectedCategory}
      setSelectedCategory={setSelectedCategory}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      currentPage={currentPage}
      setCurrentPage={setCurrentPage}
      totalPages={totalPages}
      totalItems={filteredExpenses.length}
      fetchData={fetchData}
      handleOpenAdd={handleOpenAdd}
      handleOpenEdit={handleOpenEdit}
      handleDelete={handleDelete}
    />
  );
}
