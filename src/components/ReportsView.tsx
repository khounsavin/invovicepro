import React, { useState } from 'react';
import { formatDisplayDate } from '../utils/date';
import { 
  Download, 
  Percent, 
  FileText, 
  Calendar,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Invoice, Client, WorkspaceSettings } from '../types';
import { formatCurrency } from '../utils/currency';
import { getClientGradient } from '../utils/avatar';
import { normalizeCurrencyValue } from '../utils/currency';
import type { SheetData } from 'write-excel-file/browser';

interface ReportsViewProps {
  invoices: Invoice[];
  clients: Client[];
  settings: WorkspaceSettings;
}

export default function ReportsView({ invoices, clients, settings }: ReportsViewProps) {
  const [preset, setPreset] = useState<string>('ALL');
  const [customStart, setCustomStart] = useState<string>('2023-01-01');
  const [customEnd, setCustomEnd] = useState<string>('2026-12-31');
  const [exportSuccess, setExportSuccess] = useState(false);

  const getActiveDates = () => {
    if (preset === 'CUSTOM') {
      return { start: customStart, end: customEnd };
    }
    const now = new Date();
    const year = now.getFullYear();
    const toLocalDate = (date: Date) => {
      const offset = date.getTimezoneOffset() * 60_000;
      return new Date(date.getTime() - offset).toISOString().split('T')[0];
    };
    switch (preset) {
      case 'THIS_YEAR':
        return { start: `${year}-01-01`, end: `${year}-12-31` };
      case 'LAST_30': {
        const d = new Date(now);
        d.setDate(now.getDate() - 29);
        return { start: toLocalDate(d), end: toLocalDate(now) };
      }
      case 'LAST_90': {
        const d = new Date(now);
        d.setDate(now.getDate() - 89);
        return { start: toLocalDate(d), end: toLocalDate(now) };
      }
      case 'ALL':
      default:
        return {
          start: invoices.length ? invoices.reduce((min, invoice) => invoice.issueDate && invoice.issueDate < min ? invoice.issueDate : min, '9999-12-31') : `${year}-01-01`,
          end: invoices.length ? invoices.reduce((max, invoice) => invoice.issueDate && invoice.issueDate > max ? invoice.issueDate : max, '0001-01-01') : `${year}-12-31`
        };
    }
  };

  const { start: activeStart, end: activeEnd } = getActiveDates();
  const invalidDateRange = activeStart > activeEnd;
  const reportCurrency = normalizeCurrencyValue(settings.currency);

  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomStart(e.target.value);
    setPreset('CUSTOM');
  };

  const handleEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomEnd(e.target.value);
    setPreset('CUSTOM');
  };

  const formatDateFriendly = (dateStr: string) => formatDisplayDate(dateStr, 'N/A');

  const filteredInvoices = invoices.filter(inv => {
    if (!inv.issueDate) return false;
    return !invalidDateRange && normalizeCurrencyValue(inv.currency) === reportCurrency && inv.issueDate >= activeStart && inv.issueDate <= activeEnd;
  });
  const excludedCurrencyCount = invoices.filter(invoice => normalizeCurrencyValue(invoice.currency) !== reportCurrency).length;
  const postedInvoices = filteredInvoices.filter(invoice => invoice.status !== 'DRAFT');

  // Dynamic Metrics based on filtered date range
  const totalInvoiced = postedInvoices.reduce((sum, i) => sum + i.amount, 0);
  const totalPaid = filteredInvoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.amount, 0);
  const totalPending = filteredInvoices.filter(i => i.status === 'PENDING').reduce((sum, i) => sum + i.amount, 0);
  const totalOverdue = filteredInvoices.filter(i => i.status === 'OVERDUE').reduce((sum, i) => sum + i.amount, 0);
  const realizationRate = totalInvoiced > 0 ? Math.round((totalPaid / totalInvoiced) * 100) : 0;

  // Estimated Taxes
  const estimatedTaxLiabilities = filteredInvoices
    .filter(invoice => invoice.status === 'PAID')
    .reduce((sum, invoice) => sum + invoice.taxAmount, 0);

  // Revenue Breakdown by Client
  const paidRevenueByName = filteredInvoices.filter(invoice => invoice.status === 'PAID').reduce((map, invoice) => {
    map.set(invoice.clientName, (map.get(invoice.clientName) || 0) + invoice.amount);
    return map;
  }, new Map<string, number>());
  const clientRevenue = Array.from(paidRevenueByName, ([name, revenue]) => {
    const client = clients.find(candidate => candidate.name === name) || {
      id: `report-${name}`,
      name,
      email: '',
      address: '',
      initials: name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase() || '??'
    };
    return { client, name, initials: client.initials, revenue };
  }).sort((a, b) => b.revenue - a.revenue);

  const formatMoney = (val: number) => formatCurrency(val, settings.currency);

  const exportRows = filteredInvoices.map(invoice => ({
    invoice: invoice.id,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    client: invoice.clientName,
    status: invoice.status,
    currency: normalizeCurrencyValue(invoice.currency),
    subtotal: invoice.amount - invoice.taxAmount + invoice.discount,
    tax: invoice.taxAmount,
    discount: invoice.discount,
    total: invoice.amount
  }));

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExport = async (format: 'CSV' | 'PDF' | 'EXCEL') => {
    if (invalidDateRange) return;
    const baseName = `Invoice_Report_${activeStart}_${activeEnd}`;
    if (format === 'CSV') {
      const headers = ['Invoice', 'Issue Date', 'Due Date', 'Client', 'Status', 'Currency', 'Subtotal', 'Tax', 'Discount', 'Total'];
      const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
      const csv = [headers, ...exportRows.map(row => Object.values(row))].map(row => row.map(escape).join(',')).join('\r\n');
      downloadBlob(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), `${baseName}.csv`);
    } else if (format === 'EXCEL') {
      const { default: writeXlsxFile } = await import('write-excel-file/browser');
      const headerStyle = { fontWeight: 'bold' as const, backgroundColor: '#2563EB', color: '#FFFFFF' };
      const header = ['Invoice', 'Issue Date', 'Due Date', 'Client', 'Status', 'Currency', 'Subtotal', 'Tax', 'Discount', 'Total'].map(value => ({ value, ...headerStyle }));
      const rows = exportRows.map(row => [row.invoice, row.issueDate, row.dueDate, row.client, row.status, row.currency, row.subtotal, row.tax, row.discount, row.total].map(value => ({ value })));
      await writeXlsxFile([header, ...rows] as SheetData, { sheet: 'Invoices' }).toFile(`${baseName}.xlsx`);
    } else {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
      pdf.setFontSize(18);
      pdf.text('Invoice Report', 14, 18);
      pdf.setFontSize(9);
      pdf.text(`${activeStart} to ${activeEnd} | ${reportCurrency}`, 14, 25);
      pdf.text(`Invoiced: ${formatMoney(totalInvoiced)}  Paid: ${formatMoney(totalPaid)}  Outstanding: ${formatMoney(totalPending + totalOverdue)}`, 14, 31);
      let y = 41;
      pdf.setFont('helvetica', 'bold');
      pdf.text('Invoice', 14, y); pdf.text('Date', 45, y); pdf.text('Client', 72, y); pdf.text('Status', 137, y); pdf.text('Total', 190, y, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      exportRows.forEach(row => {
        y += 7;
        if (y > 282) { pdf.addPage(); y = 18; }
        pdf.text(row.invoice.slice(0, 16), 14, y);
        pdf.text(row.issueDate, 45, y);
        pdf.text(row.client.slice(0, 32), 72, y);
        pdf.text(row.status, 137, y);
        pdf.text(formatMoney(row.total), 190, y, { align: 'right' });
      });
      downloadBlob(pdf.output('blob'), `${baseName}.pdf`);
    }
    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  };

  return (
    <div className="page-view space-y-lg animate-fade-in font-sans">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md mb-lg">
        <div>
          <h2 className="font-display text-headline-lg font-bold text-primary">Reports</h2>
          <p className="text-secondary text-body-md font-sans">Analyze revenue, tax estimates, client distribution, and outstanding balances.</p>
        </div>
      </div>

      {/* Interactive Date Range Control Bar */}
      <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm space-y-md mb-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
          {/* Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-secondary uppercase tracking-wider mr-2 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-primary" /> Period Preset:
            </span>
            {[
              { id: 'ALL', label: 'All Time' },
              { id: 'THIS_YEAR', label: `This Year (${new Date().getFullYear()})` },
              { id: 'LAST_30', label: 'Last 30 Days' },
              { id: 'LAST_90', label: 'Last 90 Days' },
              { id: 'CUSTOM', label: 'Custom Range' },
            ].map((p) => {
              const isSelected = preset === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setPreset(p.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                    isSelected
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-surface border-outline-variant text-secondary hover:text-primary hover:border-primary/50'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Custom Date Inputs */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <label className="text-[10px] font-bold text-secondary uppercase tracking-wider">From</label>
              <input
                type="date"
                value={preset === 'CUSTOM' ? customStart : activeStart}
                onChange={handleStartDateChange}
                className="px-2.5 py-1.5 bg-surface border border-outline-variant rounded-lg text-xs font-mono text-on-surface focus:ring-2 focus:ring-primary focus:outline-none focus:border-primary transition-all"
              />
            </div>
            <span className="text-secondary text-xs font-semibold">to</span>
            <div className="flex items-center gap-1.5">
              <label className="text-[10px] font-bold text-secondary uppercase tracking-wider">To</label>
              <input
                type="date"
                value={preset === 'CUSTOM' ? customEnd : activeEnd}
                onChange={handleEndDateChange}
                className="px-2.5 py-1.5 bg-surface border border-outline-variant rounded-lg text-xs font-mono text-on-surface focus:ring-2 focus:ring-primary focus:outline-none focus:border-primary transition-all"
              />
            </div>
          </div>
        </div>

        {/* Detailed informational sub-bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-secondary border-t border-outline-variant/60 pt-md">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>
              Showing financial performance from <strong className="text-on-surface">{formatDateFriendly(activeStart)}</strong> to <strong className="text-on-surface">{formatDateFriendly(activeEnd)}</strong>
            </span>
          </div>
          <span className="font-mono mt-1.5 sm:mt-0 bg-surface-container-low px-2.5 py-0.5 rounded-md border border-outline-variant/60 text-[11px] text-primary font-bold">
            {filteredInvoices.length} {filteredInvoices.length === 1 ? 'invoice' : 'invoices'} found in period
          </span>
        </div>
        {invalidDateRange && (
          <p className="text-xs font-bold text-error">The From date must be earlier than or equal to the To date.</p>
        )}
        {excludedCurrencyCount > 0 && (
          <p className="text-[11px] text-secondary">{excludedCurrencyCount} invoice(s) in other currencies are excluded from {reportCurrency} totals.</p>
        )}
      </div>

      {/* Top Cards Bento */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-lg">
        <div className="bg-white p-lg rounded-2xl border border-outline-variant shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-xs text-secondary font-bold uppercase tracking-wider block mb-1">Gross Billing Value</span>
            <h3 className="text-xl font-bold font-display text-on-surface tabular-nums leading-tight break-words">{formatMoney(totalInvoiced)}</h3>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-secondary font-semibold mt-4">
            <FileText className="w-3.5 h-3.5" /> {filteredInvoices.length} invoice records
          </div>
        </div>

        <div className="bg-white p-lg rounded-2xl border border-outline-variant shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-xs text-secondary font-bold uppercase tracking-wider block mb-1">Settled Cashflow</span>
            <h3 className="text-xl font-bold font-display text-on-tertiary-container tabular-nums leading-tight break-words">{formatMoney(totalPaid)}</h3>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-on-tertiary-container font-semibold mt-4">
            <CheckCircle2 className="w-3.5 h-3.5 text-on-tertiary-container" /> {realizationRate}% realization efficiency
          </div>
        </div>

        <div className="bg-white p-lg rounded-2xl border border-outline-variant shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-xs text-secondary font-bold uppercase tracking-wider block mb-1">Tax Liability Estimate</span>
            <h3 className="text-xl font-bold font-display text-on-surface tabular-nums leading-tight break-words">{formatMoney(estimatedTaxLiabilities)}</h3>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-secondary font-semibold mt-4">
            <Percent className="w-3.5 h-3.5" /> Actual tax recorded on paid invoices
          </div>
        </div>

        <div className="bg-white p-lg rounded-2xl border border-outline-variant shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-xs text-secondary font-bold uppercase tracking-wider block mb-1">Unrealized Outstandings</span>
            <h3 className="text-xl font-bold font-display text-error tabular-nums leading-tight break-words">{formatMoney(totalPending + totalOverdue)}</h3>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-error font-semibold mt-4">
            <AlertCircle className="w-3.5 h-3.5" /> {filteredInvoices.filter(i => i.status === 'OVERDUE').length} overdue accounts
          </div>
        </div>
      </div>

      {/* Main Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
        {/* Contribution Breakdown */}
        <div className="bg-white rounded-2xl border border-outline-variant shadow-sm p-lg lg:col-span-1 flex flex-col justify-between">
          <div>
            <h4 className="font-semibold text-sm text-primary mb-1">Client Revenue Distribution</h4>
            <p className="text-xs text-secondary mb-md">Gross settled payments per registered business account</p>
            
            <div className="space-y-4">
              {clientRevenue.map((c, idx) => {
                const percentage = totalPaid > 0 ? Math.round((c.revenue / totalPaid) * 100) : 0;
                const avatarGradient = getClientGradient(c.client);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between items-center text-xs font-semibold text-on-surface">
                      <div className="flex items-center gap-2">
                        <div className={`w-6 h-6 rounded-full bg-gradient-to-br ${avatarGradient.classes} ${avatarGradient.text} text-[9px] flex items-center justify-center font-bold shadow-sm`}>
                          {c.initials}
                        </div>
                        <span className="truncate max-w-[140px]">{c.name}</span>
                      </div>
                      <span className="tabular-nums font-mono text-secondary">
                        {formatMoney(c.revenue)} <span className="text-[10px] text-outline font-sans ml-1">({percentage}%)</span>
                      </span>
                    </div>
                    <div className="w-full bg-surface-container rounded-full h-1.5 overflow-hidden">
                      <div 
                        className="bg-primary h-1.5 rounded-full transition-all duration-1000"
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-md border-t border-outline-variant mt-md">
            <div className="flex items-center justify-between text-xs font-bold text-on-surface">
              <span>Settled Portfolio Sum</span>
              <span className="font-mono text-primary">{formatMoney(totalPaid)}</span>
            </div>
          </div>
        </div>

        {/* Export and Action Panel */}
        <div className="bg-white rounded-2xl border border-outline-variant shadow-sm p-lg lg:col-span-2 flex flex-col justify-between">
          <div>
            <h4 className="font-semibold text-sm text-primary mb-1">Export Ledger Data</h4>
            <p className="text-xs text-secondary mb-lg">Export your invoice files and payment logs as standardized data templates.</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
              <button 
                onClick={() => handleExport('CSV')}
                disabled={invalidDateRange}
                className="p-lg bg-surface border border-outline-variant rounded-xl text-center hover:bg-surface-container-low transition-all group hover:scale-[1.02]"
              >
                <FileText className="w-8 h-8 text-primary mx-auto mb-3" />
                <span className="block font-bold text-sm text-on-surface">CSV Sheet</span>
                <span className="block text-[10px] text-secondary mt-1">Raw invoice data values</span>
              </button>

              <button 
                onClick={() => handleExport('EXCEL')}
                disabled={invalidDateRange}
                className="p-lg bg-surface border border-outline-variant rounded-xl text-center hover:bg-surface-container-low transition-all group hover:scale-[1.02]"
              >
                <Download className="w-8 h-8 text-primary mx-auto mb-3" />
                <span className="block font-bold text-sm text-on-surface">Excel Ledger</span>
                <span className="block text-[10px] text-secondary mt-1">Structured accounting template</span>
              </button>

              <button 
                onClick={() => handleExport('PDF')}
                disabled={invalidDateRange}
                className="p-lg bg-surface border border-outline-variant rounded-xl text-center hover:bg-surface-container-low transition-all group hover:scale-[1.02]"
              >
                <FileText className="w-8 h-8 text-primary mx-auto mb-3" />
                <span className="block font-bold text-sm text-on-surface">PDF Audits</span>
                <span className="block text-[10px] text-secondary mt-1">Formatted transaction summary</span>
              </button>
            </div>
          </div>

          {/* Success Status banner */}
          <div className="mt-xl">
            {exportSuccess ? (
              <div className="p-3 bg-tertiary-container/20 border border-tertiary-container/30 rounded-xl text-center text-on-tertiary-container text-xs font-semibold animate-bounce">
                Report compiling successful for the period {formatDateFriendly(activeStart)} to {formatDateFriendly(activeEnd)}. Your download is ready.
              </div>
            ) : (
              <div className="p-3 bg-surface rounded-xl border border-outline-variant border-dashed text-center text-xs text-secondary font-medium">
                Select any parameters above to begin building financial report assets.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
