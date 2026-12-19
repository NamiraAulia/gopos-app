import {
  DEFAULT_PDF_EXPORT_OPTIONS,
  type FinancePdfReportDAO,
  type FinancePeriodRow,
  type PdfExportColumns,
  type PdfExportOptions,
} from "../DAO/finance.dao";

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_FULL_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Tunai (Cash)",
  qris: "QRIS",
  transfer: "Transfer Bank",
  kasbon: "Kasbon / Hutang",
  split: "Split Payment",
};

function escHtml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtRp(n: number): string {
  const val = Math.round(Number(n) || 0);
  const abs = Math.abs(val).toLocaleString("id-ID");
  return val < 0 ? `-Rp ${abs}` : `Rp ${abs}`;
}

function fmtCompact(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${abs}`;
}

function fmtDateId(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  const mIdx = parseInt(m, 10) - 1;
  return `${d} ${MONTHS_ID[mIdx] || m} ${y}`;
}

function fmtMonthId(ym: string): string {
  const [y, m] = ym.split("-");
  const mIdx = parseInt(m, 10) - 1;
  return `${MONTHS_FULL_ID[mIdx] || m} ${y}`;
}

interface ChartSeriesDef {
  key: "income" | "hpp" | "expense" | "net_profit";
  label: string;
  color: string;
}

function buildSvgChart(
  rows: FinancePeriodRow[],
  isMonthly: boolean,
  cols: PdfExportColumns
): string {
  if (rows.length === 0) {
    return `<div style="padding:24px;text-align:center;color:#64748b;font-size:12px;">Tidak ada data grafik.</div>`;
  }

  const allSeries: ChartSeriesDef[] = [
    { key: "income", label: "Pemasukan", color: "#10b981" },
    { key: "hpp", label: "HPP (Modal)", color: "#f59e0b" },
    { key: "expense", label: "Pengeluaran", color: "#ef4444" },
    { key: "net_profit", label: "Laba Bersih", color: "#2563eb" },
  ];
  const activeSeries = allSeries.filter((s) => cols[s.key]);
  if (activeSeries.length === 0) {
    return `<div style="padding:20px;text-align:center;color:#64748b;font-size:11px;">Pilih minimal 1 kolom nominal (Pemasukan/HPP/Pengeluaran/Laba Bersih) untuk menampilkan grafik.</div>`;
  }

  const W = 740;
  const H = 220;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 36;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const maxVal = Math.max(
    1,
    ...rows.flatMap((r) => activeSeries.map((s) => Math.max(0, Number(r[s.key]) || 0)))
  );

  const ticks = 4;
  let gridLines = "";
  for (let i = 0; i <= ticks; i++) {
    const val = (maxVal / ticks) * i;
    const y = padT + chartH - (chartH * i) / ticks;
    gridLines += `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" />
      <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#64748b" font-weight="700">${fmtCompact(val)}</text>
    `;
  }

  const groupW = chartW / rows.length;
  const nBars = activeSeries.length;
  const barW = Math.max(2, Math.min(14, (groupW * 0.76) / nBars));
  const gap = nBars > 1 ? Math.max(1, barW * 0.15) : 0;
  const labelStep = rows.length > 16 ? Math.ceil(rows.length / 10) : 1;

  let bars = "";
  rows.forEach((r, idx) => {
    const cx = padL + idx * groupW + groupW / 2;
    const totalBarsW = barW * nBars + gap * (nBars - 1);
    const x0 = cx - totalBarsW / 2;

    activeSeries.forEach((s, sIdx) => {
      const val = Math.max(0, Number(r[s.key]) || 0);
      const h = (val / maxVal) * chartH;
      const x = x0 + sIdx * (barW + gap);
      const y = padT + chartH - h;
      bars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" fill="${s.color}" rx="1.5" />`;
    });

    if (idx % labelStep === 0 || idx === rows.length - 1) {
      const lbl = isMonthly
        ? `${MONTHS_ID[parseInt(r.period_key.split("-")[1], 10) - 1] || r.period_key}`
        : r.period_key.slice(8, 10);
      bars += `<text x="${cx.toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="9" fill="#475569" font-weight="700">${lbl}</text>`;
    }
  });

  const legendHtml = activeSeries
    .map(
      (s) =>
        `<span><span style="display:inline-block;width:10px;height:10px;background:${s.color};border-radius:2px;margin-right:4px;vertical-align:middle;"></span>${s.label}</span>`
    )
    .join("");

  return `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="210" xmlns="http://www.w3.org/2000/svg" style="display:block;">
      ${gridLines}
      <line x1="${padL}" y1="${padT + chartH}" x2="${W - padR}" y2="${padT + chartH}" stroke="#94a3b8" stroke-width="1" />
      ${bars}
    </svg>
    <div style="display:flex;justify-content:center;gap:18px;font-size:10px;font-weight:700;color:#334155;margin-top:4px;">
      ${legendHtml}
    </div>
  `;
}

function buildPeriodHeaderCells(cols: PdfExportColumns): string {
  return [
    cols.tx_count ? `<th class="num">Transaksi</th>` : "",
    cols.income ? `<th class="num">Pemasukan</th>` : "",
    cols.hpp ? `<th class="num">HPP</th>` : "",
    cols.gross_profit ? `<th class="num">Laba Kotor</th>` : "",
    cols.expense ? `<th class="num">Pengeluaran</th>` : "",
    cols.net_profit ? `<th class="num">Laba Bersih</th>` : "",
  ].join("");
}

function buildPeriodValueCells(
  row: { tx_count: number; income: number; hpp: number; gross_profit: number; expense: number; net_profit: number },
  cols: PdfExportColumns,
  plain = false
): string {
  return [
    cols.tx_count ? `<td class="num">${row.tx_count.toLocaleString("id-ID")}</td>` : "",
    cols.income ? `<td class="num ${plain ? "" : "pos"}">${fmtRp(row.income)}</td>` : "",
    cols.hpp ? `<td class="num ${plain ? "" : "warn"}">${fmtRp(row.hpp)}</td>` : "",
    cols.gross_profit ? `<td class="num">${fmtRp(row.gross_profit)}</td>` : "",
    cols.expense ? `<td class="num ${plain ? "" : "neg"}">${fmtRp(row.expense)}</td>` : "",
    cols.net_profit
      ? `<td class="num ${plain ? "" : row.net_profit >= 0 ? "net" : "neg"}">${fmtRp(row.net_profit)}</td>`
      : "",
  ].join("");
}

export function exportFinanceBookkeepingPdf(
  report: FinancePdfReportDAO,
  printedBy: string,
  options: PdfExportOptions = DEFAULT_PDF_EXPORT_OPTIONS
): void {
  const { summary, daily_rows, monthly_rows, payment_breakdown, expense_breakdown, top_products } = report;
  const { columns: cols, sections: secs } = options;

  const hppCovPct =
    summary.hpp_items_total > 0
      ? ((summary.hpp_items_covered / summary.hpp_items_total) * 100).toFixed(1)
      : "0.0";
  const grossMargin =
    summary.total_income > 0 ? ((summary.gross_profit / summary.total_income) * 100).toFixed(1) : "0.0";
  const netMargin =
    summary.total_income > 0 ? ((summary.net_profit / summary.total_income) * 100).toFixed(1) : "0.0";

  const summaryRowAsPeriod = {
    tx_count: summary.tx_count,
    income: summary.total_income,
    hpp: summary.total_hpp,
    gross_profit: summary.gross_profit,
    expense: summary.total_expense,
    net_profit: summary.net_profit,
  };

  let secNum = 0;
  const nextRom = () => ["I", "II", "III", "IV", "V", "VI"][secNum++] || String(secNum);

  // Build top 2-column grid (Profit & Loss + Payment Reconciliation)
  const expenseRowsHtml =
    expense_breakdown.length > 0
      ? expense_breakdown
          .map(
            (e) => `
          <tr>
            <td style="padding-left:18px;">• ${escHtml(e.category)} (${e.expense_count} pos)</td>
            <td class="num neg">(${fmtRp(e.total_amount)})</td>
          </tr>
        `
          )
          .join("")
      : `<tr><td style="padding-left:18px;color:#64748b;">• Tidak ada pengeluaran pada periode ini</td><td class="num">Rp 0</td></tr>`;

  const profitLossHtml = secs.profit_loss
    ? `
    <div class="box">
      <h2 style="margin-top:0;">${nextRom()}. Laporan Laba Rugi</h2>
      <table>
        <tbody>
          ${
            cols.income || cols.tx_count
              ? `<tr>
                  <td><strong>Pendapatan Usaha (Omzet)</strong>${cols.tx_count ? `<br/><span style="color:#64748b;font-size:9px;">${summary.tx_count.toLocaleString("id-ID")} transaksi selesai</span>` : ""}</td>
                  <td class="num pos">${cols.income ? fmtRp(summary.total_income) : `${summary.tx_count.toLocaleString("id-ID")} trx`}</td>
                </tr>`
              : ""
          }
          ${
            cols.hpp
              ? `<tr>
                  <td><strong>Harga Pokok Penjualan (HPP)</strong><br/><span style="color:#64748b;font-size:9px;">Riil ${hppCovPct}% (${summary.hpp_items_covered.toLocaleString("id-ID")}/${summary.hpp_items_total.toLocaleString("id-ID")} item)</span></td>
                  <td class="num warn">(${fmtRp(summary.total_hpp)})</td>
                </tr>`
              : ""
          }
          ${
            cols.gross_profit
              ? `<tr style="background:#f8fafc;">
                  <td><strong>Laba Kotor (Margin ${grossMargin}%)</strong></td>
                  <td class="num"><strong>${fmtRp(summary.gross_profit)}</strong></td>
                </tr>`
              : ""
          }
          ${
            cols.expense
              ? `<tr><td colspan="2"><strong>Beban / Pengeluaran Operasional</strong></td></tr>
                 ${expenseRowsHtml}
                 <tr style="background:#fef2f2;">
                   <td><strong>Total Pengeluaran Operasional</strong></td>
                   <td class="num neg">(${fmtRp(summary.total_expense)})</td>
                 </tr>`
              : ""
          }
          ${
            cols.net_profit
              ? `<tr class="pl-total">
                  <td>LABA BERSIH (Margin ${netMargin}%)</td>
                  <td class="num">${fmtRp(summary.net_profit)}</td>
                </tr>`
              : ""
          }
        </tbody>
      </table>
    </div>`
    : "";

  const paymentRowsHtml = payment_breakdown
    .map((p) => {
      const pct = summary.total_income > 0 ? ((p.total_amount / summary.total_income) * 100).toFixed(1) : "0.0";
      return `
        <tr>
          <td>${escHtml(PAYMENT_LABELS[p.payment_method] || p.payment_method.toUpperCase())}</td>
          <td class="num">${p.tx_count.toLocaleString("id-ID")}</td>
          <td class="num">${fmtRp(p.total_amount)}</td>
          <td class="num">${pct}%</td>
        </tr>
      `;
    })
    .join("");

  const paymentRecHtml = secs.payment_reconciliation
    ? `
    <div class="box">
      <h2 style="margin-top:0;">${nextRom()}. Rekonsiliasi Metode Pembayaran</h2>
      <table>
        <thead>
          <tr>
            <th>Metode</th>
            <th class="num">Trx</th>
            <th class="num">Nominal</th>
            <th class="num">Porsi</th>
          </tr>
        </thead>
        <tbody>
          ${paymentRowsHtml || `<tr><td colspan="4" style="text-align:center;color:#64748b;">Tidak ada transaksi</td></tr>`}
        </tbody>
        <tfoot>
          <tr class="total-row">
            <td>TOTAL</td>
            <td class="num">${summary.tx_count.toLocaleString("id-ID")}</td>
            <td class="num">${fmtRp(summary.total_income)}</td>
            <td class="num">100%</td>
          </tr>
        </tfoot>
      </table>
      ${
        cols.hpp
          ? `<div class="note"><strong>Catatan HPP:</strong> Item dengan harga modal (best_price) memakai HPP riil; sisanya memakai estimasi bertingkat (Telur 1,5%, Grosir/Dus 3,5%, Menengah 7%, Eceran 10%).</div>`
          : ""
      }
    </div>`
    : "";

  const topGridHtml =
    profitLossHtml || paymentRecHtml
      ? `<div class="${profitLossHtml && paymentRecHtml ? "grid-2" : ""}">${profitLossHtml}${paymentRecHtml}</div>`
      : "";

  // Chart
  const useMonthlyChart = daily_rows.length > 35;
  const chartSectionHtml = secs.chart
    ? `
    <div class="box" style="margin-top:14px;">
      <h2 style="margin-top:0;">${nextRom()}. Grafik Tren Keuangan (${useMonthlyChart ? "Per Bulan" : "Per Hari"})</h2>
      ${buildSvgChart(useMonthlyChart ? monthly_rows : daily_rows, useMonthlyChart, cols)}
    </div>`
    : "";

  const periodHeaders = buildPeriodHeaderCells(cols);

  // Monthly summary table
  const monthlySectionHtml = secs.monthly_summary
    ? `
    <h2>${nextRom()}. Rekapitulasi Total Setiap Bulan</h2>
    <table>
      <thead>
        <tr>
          <th>Bulan</th>
          ${periodHeaders}
        </tr>
      </thead>
      <tbody>
        ${monthly_rows
          .map(
            (m) => `
          <tr>
            <td><strong>${fmtMonthId(m.period_key)}</strong></td>
            ${buildPeriodValueCells(m, cols)}
          </tr>`
          )
          .join("")}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td>TOTAL PERIODE</td>
          ${buildPeriodValueCells(summaryRowAsPeriod, cols, true)}
        </tr>
      </tfoot>
    </table>`
    : "";

  // Daily breakdown + monthly subtotals
  let dailySectionHtml = "";
  if (secs.daily_detail) {
    const dailyByMonth = new Map<string, FinancePeriodRow[]>();
    for (const r of daily_rows) {
      const ym = r.period_key.slice(0, 7);
      const list = dailyByMonth.get(ym) || [];
      list.push(r);
      dailyByMonth.set(ym, list);
    }
    const monthlyMap = new Map(monthly_rows.map((m) => [m.period_key, m]));

    let dailyTableBody = "";
    for (const [ym, dRows] of dailyByMonth.entries()) {
      for (const r of dRows) {
        dailyTableBody += `
          <tr>
            <td>${fmtDateId(r.period_key)}</td>
            ${buildPeriodValueCells(r, cols)}
          </tr>`;
      }
      const mSub = monthlyMap.get(ym);
      if (mSub) {
        dailyTableBody += `
          <tr class="subtotal-row">
            <td>Subtotal ${fmtMonthId(ym)}</td>
            ${buildPeriodValueCells(mSub, cols, true)}
          </tr>`;
      }
    }

    dailySectionHtml = `
      <h2>${nextRom()}. Rincian Penjualan & Arus Kas Setiap Tanggal</h2>
      <table>
        <thead>
          <tr>
            <th>Tanggal</th>
            ${periodHeaders}
          </tr>
        </thead>
        <tbody>
          ${dailyTableBody}
        </tbody>
        <tfoot>
          <tr class="total-row">
            <td>GRAND TOTAL</td>
            ${buildPeriodValueCells(summaryRowAsPeriod, cols, true)}
          </tr>
        </tfoot>
      </table>`;
  }

  // Top products sold
  let productsSectionHtml = "";
  if (secs.top_products) {
    const topProdTotals = top_products.reduce(
      (acc, p) => ({
        qty: acc.qty + Number(p.total_qty || 0),
        rev: acc.rev + Number(p.total_revenue || 0),
        hpp: acc.hpp + Number(p.total_hpp || 0),
        gp: acc.gp + Number(p.gross_profit || 0),
      }),
      { qty: 0, rev: 0, hpp: 0, gp: 0 }
    );

    const showRev = cols.income || (!cols.hpp && !cols.gross_profit);
    const prodHeaders = [
      `<th class="num">Qty</th>`,
      showRev ? `<th class="num">Total Omzet</th>` : "",
      cols.hpp ? `<th class="num">HPP</th>` : "",
      cols.gross_profit ? `<th class="num">Laba Kotor</th>` : "",
    ].join("");

    const prodColCount = 2 + 1 + (showRev ? 1 : 0) + (cols.hpp ? 1 : 0) + (cols.gross_profit ? 1 : 0);

    const productRowsHtml = top_products
      .map(
        (p, idx) => `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>${escHtml(p.product_name)}</td>
          <td class="num">${Number(p.total_qty).toLocaleString("id-ID")}</td>
          ${showRev ? `<td class="num pos">${fmtRp(p.total_revenue)}</td>` : ""}
          ${cols.hpp ? `<td class="num warn">${fmtRp(p.total_hpp)}</td>` : ""}
          ${cols.gross_profit ? `<td class="num ${p.gross_profit >= 0 ? "net" : "neg"}">${fmtRp(p.gross_profit)}</td>` : ""}
        </tr>`
      )
      .join("");

    productsSectionHtml = `
      <h2>${nextRom()}. Rekap Produk Terjual (Top ${top_products.length} Berdasarkan Omzet)</h2>
      <table>
        <thead>
          <tr>
            <th class="num" style="width:32px;">No</th>
            <th>Nama Produk</th>
            ${prodHeaders}
          </tr>
        </thead>
        <tbody>
          ${productRowsHtml || `<tr><td colspan="${prodColCount}" style="text-align:center;color:#64748b;">Tidak ada produk terjual pada periode ini.</td></tr>`}
        </tbody>
        <tfoot>
          <tr class="total-row">
            <td colspan="2">TOTAL TOP ${top_products.length} PRODUK</td>
            <td class="num">${topProdTotals.qty.toLocaleString("id-ID")}</td>
            ${showRev ? `<td class="num">${fmtRp(topProdTotals.rev)}</td>` : ""}
            ${cols.hpp ? `<td class="num">${fmtRp(topProdTotals.hpp)}</td>` : ""}
            ${cols.gross_profit ? `<td class="num">${fmtRp(topProdTotals.gp)}</td>` : ""}
          </tr>
        </tfoot>
      </table>`;
  }

  const printedAt = new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Pembukuan ${report.start_date} s/d ${report.end_date}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 10.5px;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      border-bottom: 2.5px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header h1 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: 0.3px; }
    .header p { margin: 2px 0 0; font-size: 11px; color: #475569; font-weight: 600; }
    .meta { text-align: right; font-size: 10px; color: #334155; }
    .meta div { margin-bottom: 2px; }
    h2 {
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #1e293b;
      margin: 16px 0 8px;
      padding-bottom: 4px;
      border-bottom: 1.5px solid #cbd5e1;
    }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      background: #ffffff;
      break-inside: avoid;
    }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    th, td { padding: 5px 7px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th {
      background: #f1f5f9;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      color: #334155;
      border-top: 1px solid #cbd5e1;
      border-bottom: 1.5px solid #94a3b8;
    }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    tr { break-inside: avoid; }
    .num { text-align: right; white-space: nowrap; }
    .pos { color: #059669; font-weight: 700; }
    .warn { color: #d97706; font-weight: 700; }
    .neg { color: #dc2626; font-weight: 700; }
    .net { color: #1d4ed8; font-weight: 700; }
    .subtotal-row td {
      background: #eff6ff;
      font-weight: 800;
      color: #1e3a8a;
      border-top: 1.5px solid #93c5fd;
      border-bottom: 1.5px solid #93c5fd;
    }
    .total-row td {
      background: #0f172a;
      color: #ffffff;
      font-weight: 800;
      border-top: 2px solid #0f172a;
    }
    .pl-total td {
      background: #ecfdf5;
      font-weight: 800;
      color: #065f46;
      border-top: 1.5px solid #10b981;
      border-bottom: 2px solid #10b981;
      font-size: 11px;
    }
    .note {
      margin-top: 8px;
      padding: 7px 10px;
      background: #fffbeb;
      border: 1px solid #fcd34d;
      border-radius: 5px;
      font-size: 9.5px;
      color: #78350f;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>LAPORAN PEMBUKUAN PENJUALAN & KEUANGAN</h1>
      <p>Periode: ${fmtDateId(report.start_date)} s/d ${fmtDateId(report.end_date)}</p>
    </div>
    <div class="meta">
      <div><strong>Dicetak:</strong> ${escHtml(printedAt)}</div>
      <div><strong>Oleh:</strong> ${escHtml(printedBy || "Admin")}</div>
      <div><strong>Mata Uang:</strong> Rupiah (IDR)</div>
    </div>
  </div>

  ${topGridHtml}
  ${chartSectionHtml}
  ${monthlySectionHtml}
  ${dailySectionHtml}
  ${productsSectionHtml}
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  }, 250);
}
