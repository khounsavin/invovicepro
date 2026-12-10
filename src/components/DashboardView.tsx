import React, { useState } from 'react';
import { formatDisplayDate } from '../utils/date';
import { 
  TrendingUp, 
  Receipt, 
  Clock, 
  AlertTriangle, 
  MoreVertical,
  Plus, 
  UserPlus, 
  Share2, 
  Eye, 
  CheckCircle2, 
  FileSpreadsheet,
  Trash2
} from 'lucide-react';
import { Invoice, Client, Product, WorkspaceSettings } from '../types';
import { formatCurrency } from '../utils/currency';
import { getClientGradient } from '../utils/avatar';

interface DashboardViewProps {
  invoices: Invoice[];
  clients: Client[];
  products: Product[];
  settings: WorkspaceSettings;
  onCreateInvoiceClick: () => void;
  onNavigate: (view: string) => void;
  onViewInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (id: string) => void;
  onUpdateInvoiceStatus: (id: string, status: 'PAID' | 'PENDING' | 'OVERDUE') => void;
}

type TimeRange = '30days' | '6months' | 'custom';

const toDateInputValue = (date: Date) => date.toISOString().split('T')[0];

const getInvoiceDateValue = (invoice: Invoice) => invoice.issueDate || invoice.date;

const parseDateValue = (dateValue: string) => new Date(`${dateValue}T00:00:00`);

const getLatestInvoiceDate = (invoices: Invoice[]) => {
  const timestamps = invoices
    .map((invoice) => parseDateValue(getInvoiceDateValue(invoice)).getTime())
    .filter(Number.isFinite);

  return timestamps.length > 0 ? new Date(Math.max(...timestamps)) : new Date();
};

const getRangeStartDate = (endDate: Date, range: Exclude<TimeRange, 'custom'>) => {
  const startDate = new Date(endDate);
  if (range === '30days') {
    startDate.setDate(startDate.getDate() - 29);
  } else {
    startDate.setMonth(startDate.getMonth() - 6);
  }
  return startDate;
};

export default function DashboardView({
  invoices,
  clients,
  products,
  settings,
  onCreateInvoiceClick,
  onNavigate,
  onViewInvoice,
  onDeleteInvoice,
  onUpdateInvoiceStatus
}: DashboardViewProps) {
  const latestInvoiceDate = getLatestInvoiceDate(invoices);
  const initialCustomStart = getRangeStartDate(latestInvoiceDate, '30days');

  const [timeRange, setTimeRange] = useState<TimeRange>('30days');
  const [showCustomRange, setShowCustomRange] = useState(false);
  const [customStart, setCustomStart] = useState(toDateInputValue(initialCustomStart));
  const [customEnd, setCustomEnd] = useState(toDateInputValue(latestInvoiceDate));
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const presetStart = timeRange === 'custom' ? customStart : toDateInputValue(getRangeStartDate(latestInvoiceDate, timeRange));
  const presetEnd = timeRange === 'custom' ? customEnd : toDateInputValue(latestInvoiceDate);
  const activeStart = presetStart <= presetEnd ? presetStart : presetEnd;
  const activeEnd = presetStart <= presetEnd ? presetEnd : presetStart;
  const dashboardInvoices = invoices.filter((invoice) => {
    const invoiceDate = getInvoiceDateValue(invoice);
    return invoiceDate >= activeStart && invoiceDate <= activeEnd;
  });
  const recentInvoices = [...dashboardInvoices].sort((a, b) => getInvoiceDateValue(b).localeCompare(getInvoiceDateValue(a)));

  const totalRevenue = dashboardInvoices.filter(inv => inv.status === 'PAID').reduce((sum, inv) => sum + inv.amount, 0);
  const pendingPayments = dashboardInvoices.filter(inv => inv.status === 'PENDING').reduce((sum, inv) => sum + inv.amount, 0);
  const overdueInvoicesAmount = dashboardInvoices.filter(inv => inv.status === 'OVERDUE').reduce((sum, inv) => sum + inv.amount, 0);
  const outstandingInvoices = pendingPayments + overdueInvoicesAmount;

  // Counts of invoices in various states
  const paidCount = dashboardInvoices.filter(inv => inv.status === 'PAID').length;
  const pendingCount = dashboardInvoices.filter(inv => inv.status === 'PENDING').length;
  const overdueCount = dashboardInvoices.filter(inv => inv.status === 'OVERDUE').length;
  const totalCount = paidCount + pendingCount + overdueCount;

  const collectionRate = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

  // Invoice Status breakdown (Draft, Sent, Paid)
  const draftInvoicesCount = dashboardInvoices.filter(inv => inv.status === 'DRAFT').length;
  const sentInvoicesCount = dashboardInvoices.filter(inv => inv.status === 'PENDING' || inv.status === 'OVERDUE').length;
  const paidInvoicesCount = dashboardInvoices.filter(inv => inv.status === 'PAID').length;
  const totalInvoicesCount = draftInvoicesCount + sentInvoicesCount + paidInvoicesCount;

  const draftPercentDisplay = totalInvoicesCount > 0 ? Math.round((draftInvoicesCount / totalInvoicesCount) * 100) : 0;
  const sentPercentDisplay = totalInvoicesCount > 0 ? Math.round((sentInvoicesCount / totalInvoicesCount) * 100) : 0;
  const paidPercentDisplay = totalInvoicesCount > 0 ? Math.round((paidInvoicesCount / totalInvoicesCount) * 100) : 0;

  const circumference = 2 * Math.PI * 40; // ~251.327
  const draftPercent = totalInvoicesCount > 0 ? (draftInvoicesCount / totalInvoicesCount) : 0;
  const sentPercent = totalInvoicesCount > 0 ? (sentInvoicesCount / totalInvoicesCount) : 0;
  const paidPercent = totalInvoicesCount > 0 ? (paidInvoicesCount / totalInvoicesCount) : 0;

  const draftDashArray = `${draftPercent * circumference} ${circumference}`;
  const draftDashOffset = 0;

  const sentDashArray = `${sentPercent * circumference} ${circumference}`;
  const sentDashOffset = -(draftPercent * circumference);

  const paidDashArray = `${paidPercent * circumference} ${circumference}`;
  const paidDashOffset = -((draftPercent + sentPercent) * circumference);

  const formatMoney = (val: number) => formatCurrency(val, settings.currency);
  const monthlyRevenue = Object.entries(
    dashboardInvoices.reduce<Record<string, { label: string; value: number }>>((acc, invoice) => {
      const date = parseDateValue(getInvoiceDateValue(invoice));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const label = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
      acc[key] = acc[key] || { label, value: 0 };
      if (invoice.status === 'PAID') acc[key].value += invoice.amount;
      return acc;
    }, {})
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value)
    .slice(-6);
  const maxMonthlyRevenue = Math.max(...monthlyRevenue.map(month => month.value), 0);

  const toggleDropdown = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveDropdown(activeDropdown === id ? null : id);
  };

  // Close dropdown on click outside
  React.useEffect(() => {
    const handleOutsideClick = () => setActiveDropdown(null);
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const handlePresetClick = (range: Exclude<TimeRange, 'custom'>) => {
    setTimeRange(range);
    setShowCustomRange(false);
  };

  const handleCustomClick = () => {
    setTimeRange('custom');
    setShowCustomRange(true);
  };

  const activeRangeLabel = `${formatDisplayDate(activeStart)} - ${formatDisplayDate(activeEnd)}`;
  const overdueFollowUp = recentInvoices.find(invoice => invoice.status === 'OVERDUE');

  return (
    <div className="page-view space-y-lg animate-fade-in">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-xl gap-md">
        <div>
          <h2 className="font-display text-headline-lg font-bold text-on-surface">Financial overview</h2>
          <p className="font-sans text-body-md text-secondary">A clear view of your business. Every invoice, every payment.</p>
        </div>
        <div className="w-full md:w-auto md:min-w-[28rem] bg-surface-container-lowest border border-outline-variant rounded-xl p-1 shadow-sm">
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => handlePresetClick('30days')}
              className={`px-md py-2 font-sans font-semibold rounded-lg transition-all text-sm whitespace-nowrap ${timeRange === '30days' ? 'bg-surface-container text-primary shadow-sm' : 'text-secondary hover:text-primary'}`}
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => handlePresetClick('6months')}
              className={`px-md py-2 font-sans font-semibold rounded-lg transition-all text-sm whitespace-nowrap ${timeRange === '6months' ? 'bg-surface-container text-primary shadow-sm' : 'text-secondary hover:text-primary'}`}
            >
              Last 6 Months
            </button>
            <button
              type="button"
              onClick={handleCustomClick}
              className={`px-md py-2 font-sans font-semibold rounded-lg transition-all text-sm whitespace-nowrap ${timeRange === 'custom' ? 'bg-surface-container text-primary shadow-sm' : 'text-secondary hover:text-primary'}`}
            >
              Custom
            </button>
          </div>

          {showCustomRange ? (
            <div className="mt-1 border-t border-outline-variant/70 p-sm animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] sm:items-end gap-sm">
                <label className="block">
                  <span className="block text-[10px] font-bold text-secondary uppercase mb-1">From</span>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => {
                      setCustomStart(e.target.value);
                      setTimeRange('custom');
                    }}
                    className="w-full px-2.5 py-2 rounded-lg border border-outline-variant text-xs font-mono"
                  />
                </label>
                <span className="hidden sm:block text-xs font-semibold text-secondary pb-2">to</span>
                <label className="block">
                  <span className="block text-[10px] font-bold text-secondary uppercase mb-1">To</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => {
                      setCustomEnd(e.target.value);
                      setTimeRange('custom');
                    }}
                    className="w-full px-2.5 py-2 rounded-lg border border-outline-variant text-xs font-mono"
                  />
                </label>
              </div>
              <div className="mt-sm text-[11px] font-semibold text-secondary">
                Showing {activeRangeLabel}
              </div>
            </div>
          ) : (
            <div className="px-sm py-1.5 text-[11px] font-semibold text-secondary text-right">
              Showing {activeRangeLabel}
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards Bento Grid */}
      <div className="metric-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
        {/* Card 1: Total Revenue */}
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-md">
            <div className="p-3 bg-primary/10 text-primary rounded-xl">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
          <p className="font-sans text-body-sm text-secondary mb-1">Total Revenue</p>
          <h3 className="font-display text-2xl font-bold text-on-surface tabular-nums leading-tight break-words">
            {formatMoney(totalRevenue)}
          </h3>
        </div>

        {/* Card 2: Outstanding Invoices */}
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-md">
            <div className="p-3 bg-secondary-container text-on-secondary-container rounded-xl">
              <Receipt className="w-6 h-6" />
            </div>
            <span className="text-secondary font-semibold text-xs bg-surface-container-low px-2 py-1 rounded-md border border-outline-variant">
              {dashboardInvoices.filter(i => i.status === 'PENDING' || i.status === 'OVERDUE').length} Active
            </span>
          </div>
          <p className="font-sans text-body-sm text-secondary mb-1">Outstanding Invoices</p>
          <h3 className="font-display text-2xl font-bold text-on-surface tabular-nums leading-tight break-words">
            {formatMoney(outstandingInvoices)}
          </h3>
        </div>

        {/* Card 3: Pending Payments */}
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-md">
            <div className="p-3 bg-secondary-container text-on-secondary-container rounded-xl">
              <Clock className="w-6 h-6" />
            </div>
          </div>
          <p className="font-sans text-body-sm text-secondary mb-1">Pending Payments</p>
          <h3 className="font-display text-2xl font-bold text-on-surface tabular-nums leading-tight break-words">
            {formatMoney(pendingPayments)}
          </h3>
        </div>

        {/* Card 4: Overdue Invoices */}
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-error-container bg-error-container/10 shadow-sm hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-md">
            <div className="p-3 bg-error-container text-error rounded-xl">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <span className="text-error font-bold text-[10px] bg-error-container/40 px-2 py-1 rounded uppercase tracking-wider">
              Action Required
            </span>
          </div>
          <p className="font-sans text-body-sm text-secondary mb-1">Overdue Invoices ({overdueCount})</p>
          <h3 className="font-display text-2xl font-bold text-error tabular-nums leading-tight break-words">
            {formatMoney(overdueInvoicesAmount)}
          </h3>
        </div>
      </div>

      {/* Charts Section */}
      <div className="dashboard-charts grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
        {/* Large Revenue Chart */}
        <div className="md:col-span-2 lg:col-span-2 bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
          <div className="flex items-center justify-between mb-xl">
            <div>
              <h4 className="font-sans font-semibold text-on-surface">Revenue by Month</h4>
              <p className="font-sans text-body-sm text-secondary">Paid invoice totals for the selected range</p>
            </div>
            <div className="flex items-center gap-md">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-primary"></span>
                <span className="text-xs text-secondary font-medium font-sans">Revenue</span>
              </div>
            </div>
          </div>

          {monthlyRevenue.length === 0 || maxMonthlyRevenue === 0 ? (
            <div className="h-64 w-full flex items-center justify-center rounded-xl border border-dashed border-outline-variant bg-surface-container-low/40 text-center p-lg">
              <div>
                <p className="font-sans font-bold text-on-surface text-sm">No revenue data yet</p>
                <p className="empty-state-copy text-xs text-secondary mt-1">Paid invoices will populate this chart automatically.</p>
              </div>
            </div>
          ) : (
            <div className="relative h-64 w-full flex items-end gap-md pt-lg">
              <div className="absolute inset-0 flex flex-col justify-between text-[10px] font-mono text-outline opacity-50 pointer-events-none">
                <div className="border-t border-outline-variant w-full pt-1">{formatMoney(maxMonthlyRevenue)}</div>
                <div className="border-t border-outline-variant w-full pt-1">{formatMoney(maxMonthlyRevenue / 2)}</div>
                <div className="w-full">0</div>
              </div>
              {monthlyRevenue.map(month => (
                <div key={month.label} className="flex-1 h-full flex flex-col justify-end group z-10">
                  <div
                    className="w-full bg-primary/35 rounded-t-lg hover:bg-primary transition-all duration-300"
                    style={{ height: `${Math.max(4, (month.value / maxMonthlyRevenue) * 100)}%` }}
                    title={formatMoney(month.value)}
                  ></div>
                  <div className="text-center font-mono text-[10px] text-secondary mt-2">{month.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Collection Rate Donut Chart */}
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm flex flex-col justify-between">
          <h4 className="font-sans font-semibold text-on-surface mb-md">Collection Rate</h4>
          
          <div className="relative flex-1 flex items-center justify-center my-md">
            {/* SVG Circular Chart representation */}
            <div className="w-44 h-44 flex items-center justify-center relative">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {/* Background Circle */}
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="var(--color-surface-container, #eceef0)"
                  strokeWidth="8"
                  fill="transparent"
                />
                {/* Foreground Circle representing Collection Rate */}
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="var(--color-primary, #00288e)"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={`${2 * Math.PI * 40}`}
                  strokeDashoffset={`${2 * Math.PI * 40 * (1 - collectionRate / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-display text-headline-md block text-on-surface font-bold">{collectionRate}%</span>
                <span className="text-xs text-secondary font-sans">Collected</span>
              </div>
            </div>
          </div>

          <div className="space-y-sm mt-md border-t border-outline-variant pt-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-primary"></span>
                <span className="text-body-sm text-secondary font-sans">Paid</span>
              </div>
              <span className="font-mono text-on-surface font-semibold">{paidCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary"></span>
                <span className="text-body-sm text-secondary font-sans">Pending</span>
              </div>
              <span className="font-mono text-on-surface font-semibold">{pendingCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-error"></span>
                <span className="text-body-sm text-secondary font-sans">Overdue</span>
              </div>
              <span className="font-mono text-on-surface font-semibold">{overdueCount}</span>
            </div>
          </div>
        </div>

        {/* Invoice Breakdown Donut Chart */}
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm flex flex-col justify-between">
          <h4 className="font-sans font-semibold text-on-surface mb-md">Invoice Breakdown</h4>
          
          <div className="relative flex-1 flex items-center justify-center my-md">
            <div className="w-44 h-44 flex items-center justify-center relative">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {/* Background base circle */}
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="var(--color-surface-container, #eceef0)"
                  strokeWidth="8"
                  fill="transparent"
                />
                
                {totalInvoicesCount > 0 && (
                  <>
                    {/* Draft Segment */}
                    {draftInvoicesCount > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="var(--color-secondary, #64748b)"
                        strokeWidth="8"
                        fill="transparent"
                        strokeDasharray={draftDashArray}
                        strokeDashoffset={draftDashOffset}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    )}
                    
                    {/* Sent Segment */}
                    {sentInvoicesCount > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="var(--color-primary, #4f46e5)"
                        strokeWidth="8"
                        fill="transparent"
                        strokeDasharray={sentDashArray}
                        strokeDashoffset={sentDashOffset}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    )}
                    
                    {/* Paid Segment */}
                    {paidInvoicesCount > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="var(--color-on-tertiary-container, #059669)"
                        strokeWidth="8"
                        fill="transparent"
                        strokeDasharray={paidDashArray}
                        strokeDashoffset={paidDashOffset}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    )}
                  </>
                )}
              </svg>
              <div className="absolute text-center">
                <span className="font-display text-headline-md block text-on-surface font-bold">{totalInvoicesCount}</span>
                <span className="text-xs text-secondary font-sans">Total Invoices</span>
              </div>
            </div>
          </div>

          <div className="space-y-sm mt-md border-t border-outline-variant pt-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--color-secondary, #64748b)' }}></span>
                <span className="text-body-sm text-secondary font-sans">Draft</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-secondary font-mono">({draftPercentDisplay}%)</span>
                <span className="font-mono text-on-surface font-semibold">{draftInvoicesCount}</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--color-primary, #4f46e5)' }}></span>
                <span className="text-body-sm text-secondary font-sans">Sent</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-secondary font-mono">({sentPercentDisplay}%)</span>
                <span className="font-mono text-on-surface font-semibold">{sentInvoicesCount}</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--color-on-tertiary-container, #059669)' }}></span>
                <span className="text-body-sm text-secondary font-sans">Paid</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-secondary font-mono">({paidPercentDisplay}%)</span>
                <span className="font-mono text-on-surface font-semibold">{paidInvoicesCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Invoices & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-lg items-start">
        {/* Recent Invoices Card */}
        <div className="lg:col-span-3 bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="px-lg py-md border-b border-outline-variant flex items-center justify-between bg-surface-container-low/20">
            <h4 className="font-sans font-semibold text-on-surface">Recent Invoices</h4>
            <button 
              onClick={() => onNavigate('Invoices')}
              className="text-primary text-body-sm font-semibold hover:underline flex items-center gap-1 transition-all"
            >
              View All
            </button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-lg py-3 font-sans font-semibold text-secondary uppercase text-[10px] tracking-wider">Invoice ID</th>
                  <th className="px-lg py-3 font-sans font-semibold text-secondary uppercase text-[10px] tracking-wider">Client</th>
                  <th className="px-lg py-3 font-sans font-semibold text-secondary uppercase text-[10px] tracking-wider">Amount</th>
                  <th className="px-lg py-3 font-sans font-semibold text-secondary uppercase text-[10px] tracking-wider">Status</th>
                  <th className="px-lg py-3 font-sans font-semibold text-secondary uppercase text-[10px] tracking-wider">Date</th>
                  <th className="px-lg py-3 font-sans font-semibold text-secondary uppercase text-[10px] tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {recentInvoices.slice(0, 5).map((inv) => {
                  const client = clients.find(c => c.name === inv.clientName);
                  const clientInitials = client?.initials || '??';
                  const avatarGradient = client ? getClientGradient(client) : { classes: 'from-slate-400 to-slate-500', text: 'text-white' };
                  return (
                    <tr 
                      key={inv.id}
                      onClick={() => onViewInvoice(inv)}
                      className="hover:bg-surface-container-low/50 transition-colors cursor-pointer group"
                    >
                      <td className="px-lg py-3.5 font-mono text-primary font-bold text-sm">
                        {inv.id}
                      </td>
                      <td className="px-lg py-3.5">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${avatarGradient.classes} ${avatarGradient.text} flex items-center justify-center font-bold text-[11px] shadow-sm`}>
                            {clientInitials}
                          </div>
                          <span className="text-on-surface font-semibold text-sm font-sans">{inv.clientName}</span>
                        </div>
                      </td>
                      <td className="px-lg py-3.5">
                        <div className="font-mono text-on-surface font-semibold text-sm">
                          {formatMoney(inv.amount)}
                        </div>
                        {inv.taxAmount > 0 && (
                          <div className="text-[10px] text-secondary font-sans mt-0.5">
                            Inc. {inv.taxRate}% tax ({formatMoney(inv.taxAmount)})
                          </div>
                        )}
                      </td>
                      <td className="px-lg py-3.5">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          inv.status === 'PAID' ? 'bg-tertiary-container/20 text-on-tertiary-container border-tertiary-container/30' :
                          inv.status === 'PENDING' ? 'bg-secondary-container text-on-secondary-container border-outline-variant' :
                          inv.status === 'OVERDUE' ? 'bg-error-container text-error border-error/20' :
                          'bg-surface-container-high text-secondary border-outline-variant'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-lg py-3.5 text-body-sm text-secondary font-sans font-medium">
                        {formatDisplayDate(getInvoiceDateValue(inv))}
                      </td>
                      <td className="px-lg py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="relative inline-block">
                          <button 
                            onClick={(e) => toggleDropdown(inv.id, e)}
                            className="p-1.5 text-outline hover:text-primary hover:bg-surface-container rounded-lg transition-all"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          
                          {activeDropdown === inv.id && (
                            <div className="absolute right-0 mt-1 w-44 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-lg z-50 py-1 font-sans text-left">
                              <button 
                                onClick={() => onViewInvoice(inv)}
                                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-on-surface hover:bg-surface-container transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" /> View / Edit Invoice
                              </button>
                              <div className="border-t border-outline-variant my-1"></div>
                              <button 
                                onClick={() => onUpdateInvoiceStatus(inv.id, 'PAID')}
                                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-on-tertiary-container hover:bg-tertiary-container/10 transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-on-tertiary-container" /> Mark as Paid
                              </button>
                              <button 
                                onClick={() => onUpdateInvoiceStatus(inv.id, 'PENDING')}
                                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-secondary hover:bg-surface-container transition-colors"
                              >
                                <Clock className="w-3.5 h-3.5" /> Mark as Pending
                              </button>
                              <button 
                                onClick={() => onUpdateInvoiceStatus(inv.id, 'OVERDUE')}
                                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-error hover:bg-error-container/20 transition-colors"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 text-error" /> Mark as Overdue
                              </button>
                              <div className="border-t border-outline-variant my-1"></div>
                              <button 
                                onClick={() => onDeleteInvoice(inv.id)}
                                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-error hover:bg-error-container/30 transition-colors font-semibold"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete Invoice
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {recentInvoices.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-lg py-10 text-center">
                      <div className="space-y-1">
                        <p className="font-sans font-bold text-on-surface text-sm">No invoices in this date range</p>
                        <p className="empty-state-copy text-xs text-secondary">Choose a wider range or select custom dates to include more invoice activity.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Actions & Tasks Column */}
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm space-y-md flex flex-col justify-between">
          <div>
            <h4 className="font-sans font-semibold text-on-surface mb-md">Quick Actions</h4>
            
            <div className="space-y-3">
              <button 
                onClick={onCreateInvoiceClick}
                className="w-full flex items-center gap-3 p-3 bg-primary-container text-white rounded-xl hover:opacity-90 transition-all shadow-md hover:translate-y-[-2px] group"
              >
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-white shadow-sm">
                  <Plus className="w-5 h-5" />
                </div>
                <div className="text-left font-sans">
                  <span className="block font-bold text-sm leading-tight">New Invoice</span>
                  <span className="block text-[10px] opacity-80 mt-0.5">Start billing a client</span>
                </div>
              </button>

              <button 
                onClick={() => onNavigate('Clients')}
                className="w-full flex items-center gap-3 p-3 bg-surface border border-outline-variant text-on-surface rounded-xl hover:bg-surface-container transition-all group hover:translate-y-[-2px]"
              >
                <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary group-hover:bg-primary-container/10 shadow-sm transition-colors">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div className="text-left font-sans">
                  <span className="block font-bold text-sm leading-tight">Add Client</span>
                  <span className="block text-[10px] text-secondary mt-0.5">Update client records</span>
                </div>
              </button>

              <button 
                onClick={() => onNavigate('Reports')}
                className="w-full flex items-center gap-3 p-3 bg-surface border border-outline-variant text-on-surface rounded-xl hover:bg-surface-container transition-all group hover:translate-y-[-2px]"
              >
                <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary group-hover:bg-primary-container/10 shadow-sm transition-colors">
                  <Share2 className="w-5 h-5" />
                </div>
                <div className="text-left font-sans">
                  <span className="block font-bold text-sm leading-tight">Export Reports</span>
                  <span className="block text-[10px] text-secondary mt-0.5">CSV, PDF, or Excel templates</span>
                </div>
              </button>
            </div>
          </div>

          <div className="pt-md border-t border-outline-variant mt-md">
            <div className="bg-surface-container/50 rounded-xl p-md border border-outline-variant/30">
              <p className="text-[10px] text-secondary font-bold uppercase tracking-wider mb-sm font-sans">Upcoming Tasks</p>
              
              <div className="space-y-3">
                {overdueFollowUp ? (
                  <div className="flex gap-2.5">
                    <span className="w-2 h-2 mt-1 rounded-full bg-error shrink-0"></span>
                    <div className="font-sans">
                      <p className="text-xs font-bold text-on-surface">Follow up with {overdueFollowUp.clientName}</p>
                      <p className="text-[10px] text-secondary">Overdue invoice {overdueFollowUp.id}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2.5">
                    <span className="w-2 h-2 mt-1 rounded-full bg-secondary shrink-0"></span>
                    <div className="font-sans">
                      <p className="text-xs font-bold text-on-surface">No urgent tasks</p>
                      <p className="text-[10px] text-secondary">Create invoices or add clients to build your task list.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
