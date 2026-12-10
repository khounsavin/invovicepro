import React, { useState } from 'react';
import { formatDisplayDate } from '../utils/date';
import { 
  Search, 
  Plus, 
  Filter, 
  Eye, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Trash2, 
  MoreVertical,
  Calendar,
  DollarSign,
  FileText,
  Receipt,
  Copy
} from 'lucide-react';
import { Invoice, InvoiceStatus, Client, WorkspaceSettings } from '../types';
import { formatCurrency } from '../utils/currency';
import { getClientGradient } from '../utils/avatar';

interface InvoicesViewProps {
  invoices: Invoice[];
  clients: Client[];
  settings: WorkspaceSettings;
  onCreateInvoiceClick: () => void;
  onViewInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (id: string) => void;
  onUpdateInvoiceStatus: (id: string, status: InvoiceStatus) => void;
  onDuplicateInvoice?: (invoice: Invoice) => void;
}

export default function InvoicesView({
  invoices,
  clients,
  settings,
  onCreateInvoiceClick,
  onViewInvoice,
  onDeleteInvoice,
  onUpdateInvoiceStatus,
  onDuplicateInvoice
}: InvoicesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | 'ALL'>('ALL');
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number } | null>(null);

  const toggleDropdown = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeDropdown === id) {
      setActiveDropdown(null);
      setDropdownPosition(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 252;
    const margin = 8;
    const left = Math.min(
      Math.max(margin, rect.right - menuWidth),
      window.innerWidth - menuWidth - margin
    );
    const belowTop = rect.bottom + 6;
    const top = belowTop + menuHeight > window.innerHeight - margin
      ? Math.max(margin, rect.top - menuHeight - 6)
      : belowTop;

    setActiveDropdown(id);
    setDropdownPosition({ top, left });
  };

  React.useEffect(() => {
    const close = () => {
      setActiveDropdown(null);
      setDropdownPosition(null);
    };

    document.addEventListener('click', close);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);

    return () => {
      document.removeEventListener('click', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, []);

  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = 
      inv.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.clientEmail.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const formatMoney = (val: number) => formatCurrency(val, settings.currency);

  // Metrics for filtered/current list
  const totalAmount = filteredInvoices.reduce((sum, inv) => sum + inv.amount, 0);
  const totalPaid = filteredInvoices.filter(i => i.status === 'PAID').reduce((sum, inv) => sum + inv.amount, 0);
  const totalOutstanding = filteredInvoices.filter(i => i.status === 'PENDING' || i.status === 'OVERDUE').reduce((sum, inv) => sum + inv.amount, 0);
  const activeInvoice = activeDropdown ? filteredInvoices.find(inv => inv.id === activeDropdown) : null;

  return (
    <div className="page-view space-y-lg animate-fade-in">
      {/* Top Banner and Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md mb-xl">
        <div>
          <h2 className="font-display text-headline-lg font-bold text-primary">Invoices</h2>
          <p className="font-sans text-body-md text-secondary">View, filter, and manage your billing transactions.</p>
        </div>
        {invoices.length > 0 && (
          <button 
            onClick={onCreateInvoiceClick}
            className="bg-primary-container text-white px-xl py-3 rounded-xl font-sans font-semibold hover:opacity-90 transition-all flex items-center gap-2 shadow-sm hover:translate-y-[-1px]"
          >
            <Plus className="w-4 h-4" /> Create Invoice
          </button>
        )}
      </div>

      {invoices.length === 0 ? (
        <div className="page-empty-state bg-surface-container-lowest p-2xl rounded-2xl border border-outline-variant border-dashed text-center py-20 space-y-md shadow-sm mx-auto my-12">
          <div className="relative w-20 h-20 mx-auto flex items-center justify-center bg-primary-container/10 rounded-full border border-primary/20">
            <Receipt className="w-9 h-9 text-primary" />
            <div className="absolute -bottom-1 -right-1 bg-primary text-white p-1 rounded-full border-2 border-white shadow-sm">
              <Plus className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-lg font-bold text-primary">Streamline Your Client Billing</h3>
            <p className="text-secondary text-sm max-w-md mx-auto">
              Create professional, itemized invoices with automated tax calculations, custom discounts, and active payment status tracking.
            </p>
          </div>
          <button
            onClick={onCreateInvoiceClick}
            className="inline-flex items-center gap-2 bg-primary text-white px-lg py-2.5 rounded-xl font-semibold hover:opacity-95 hover:translate-y-[-1px] transition-all text-sm shadow-sm"
          >
            <Plus className="w-4 h-4" /> Create Your First Invoice
          </button>
        </div>
      ) : (
        <>
          {/* Invoice Overview Metrics bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-md bg-surface-container-lowest p-md rounded-2xl border border-outline-variant shadow-sm mb-lg">
            <div className="p-4 flex items-center gap-md border-r border-outline-variant last:border-0">
              <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-secondary font-sans font-medium">Filtered Total</p>
                <h4 className="font-display text-lg font-bold text-on-surface tabular-nums leading-tight break-words">{formatMoney(totalAmount)}</h4>
              </div>
            </div>
            <div className="p-4 flex items-center gap-md border-r border-outline-variant last:border-0">
              <div className="p-2.5 bg-tertiary-container/20 text-on-tertiary-container rounded-xl">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-secondary font-sans font-medium">Settled (Paid)</p>
                <h4 className="font-display text-lg font-bold text-on-tertiary-container tabular-nums leading-tight break-words">{formatMoney(totalPaid)}</h4>
              </div>
            </div>
            <div className="p-4 flex items-center gap-md last:border-0">
              <div className="p-2.5 bg-error-container/20 text-error rounded-xl">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-secondary font-sans font-medium">Outstanding Balance</p>
                <h4 className="font-display text-lg font-bold text-error tabular-nums leading-tight break-words">{formatMoney(totalOutstanding)}</h4>
              </div>
            </div>
          </div>

          {/* Filter and Search Bar */}
          <div className="bg-white rounded-xl border border-outline-variant p-md flex flex-col md:flex-row md:items-center gap-md shadow-sm">
            <div className="invoice-search-field relative w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline w-4 h-4" />
              <input 
                type="text" 
                placeholder="Search by ID, client name, or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-md py-2 bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:outline-none text-sm transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto md:ml-auto">
              <Filter className="w-4 h-4 text-secondary ml-1" />
              <button 
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${statusFilter === 'ALL' ? 'bg-primary text-white' : 'bg-surface-container text-secondary hover:bg-surface-container-high'}`}
              >
                All
              </button>
              <button 
                onClick={() => setStatusFilter('PAID')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${statusFilter === 'PAID' ? 'bg-tertiary-container/20 text-on-tertiary-container border border-tertiary-container/30' : 'bg-surface-container text-secondary hover:bg-surface-container-high'}`}
              >
                Paid
              </button>
              <button 
                onClick={() => setStatusFilter('PENDING')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${statusFilter === 'PENDING' ? 'bg-secondary-container text-on-secondary-container border border-outline-variant' : 'bg-surface-container text-secondary hover:bg-surface-container-high'}`}
              >
                Pending
              </button>
              <button 
                onClick={() => setStatusFilter('OVERDUE')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${statusFilter === 'OVERDUE' ? 'bg-error-container text-error border border-error/20' : 'bg-surface-container text-secondary hover:bg-surface-container-high'}`}
              >
                Overdue
              </button>
              <button 
                onClick={() => setStatusFilter('DRAFT')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${statusFilter === 'DRAFT' ? 'bg-surface-container-high text-on-surface' : 'bg-surface-container text-secondary hover:bg-surface-container-high'}`}
              >
                Draft
              </button>
            </div>
          </div>

          {/* Invoices Table Card */}
          <div className="data-table-card bg-white rounded-xl border border-outline-variant overflow-hidden shadow-sm">
            {filteredInvoices.length === 0 ? (
              <div className="p-2xl text-center py-16 space-y-md">
                <div className="w-16 h-16 mx-auto flex items-center justify-center bg-surface-container-high rounded-full border border-outline-variant">
                  <FileText className="w-6 h-6 text-outline" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-sans font-bold text-on-surface text-base">No invoices matched your criteria</h4>
                  <p className="empty-state-copy text-secondary text-xs">
                    No invoices match your active filters or search terms. Try modifying your search or resetting all filters.
                  </p>
                </div>
                <button 
                  onClick={() => { setSearchTerm(''); setStatusFilter('ALL'); }}
                  className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline text-sm font-sans"
                >
                  Reset Active Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low text-on-surface-variant font-sans font-semibold text-xs uppercase tracking-wider border-b border-outline-variant">
                  <th className="px-lg py-3.5">Invoice ID</th>
                  <th className="px-lg py-3.5">Client</th>
                  <th className="px-lg py-3.5">Issue Date</th>
                  <th className="px-lg py-3.5">Due Date</th>
                  <th className="px-lg py-3.5">Amount</th>
                  <th className="px-lg py-3.5">Status</th>
                  <th className="px-lg py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                 {filteredInvoices.map((inv) => {
                  const client = clients.find(c => c.name === inv.clientName);
                  const clientInitials = client?.initials || '??';
                  const avatarGradient = client ? getClientGradient(client) : { classes: 'from-slate-400 to-slate-500', text: 'text-white' };
                  return (
                    <tr 
                      key={inv.id}
                      onClick={() => onViewInvoice(inv)}
                      className="hover:bg-surface-container-low/40 transition-colors cursor-pointer group"
                    >
                      <td className="px-lg py-3.5 font-mono text-primary font-bold text-sm">
                        {inv.id}
                      </td>
                      <td className="px-lg py-3.5">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${avatarGradient.classes} ${avatarGradient.text} flex items-center justify-center font-bold text-[11px] shadow-sm`}>
                            {clientInitials}
                          </div>
                          <div>
                            <span className="block text-on-surface font-semibold text-sm font-sans">{inv.clientName}</span>
                            <span className="block text-[11px] text-secondary font-sans">{inv.clientEmail}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-lg py-3.5 text-body-sm text-secondary font-sans font-medium">
                        {formatDisplayDate(inv.issueDate)}
                      </td>
                      <td className="px-lg py-3.5 text-body-sm text-secondary font-sans font-medium">
                        {formatDisplayDate(inv.dueDate)}
                      </td>
                      <td className="px-lg py-3.5">
                        <div className="font-mono text-on-surface font-bold text-sm">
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
                      <td className="px-lg py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="relative inline-block text-left">
                          <button 
                            onClick={(e) => toggleDropdown(inv.id, e)}
                            className="p-1.5 text-outline hover:text-primary hover:bg-surface-container rounded-lg transition-all"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
          {activeInvoice && dropdownPosition && (
            <div
              className="fixed w-44 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-lg z-[60] py-1 font-sans text-left"
              style={{ top: dropdownPosition.top, left: dropdownPosition.left }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onViewInvoice(activeInvoice);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-on-surface hover:bg-surface-container transition-colors"
              >
                <Eye className="w-3.5 h-3.5" /> Edit / View
              </button>
              {onDuplicateInvoice && (
                <button
                  onClick={() => {
                    setActiveDropdown(null);
                    setDropdownPosition(null);
                    onDuplicateInvoice(activeInvoice);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs text-on-surface hover:bg-surface-container transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" /> Duplicate Invoice
                </button>
              )}
              <div className="border-t border-outline-variant my-1"></div>
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onUpdateInvoiceStatus(activeInvoice.id, 'PAID');
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-on-tertiary-container hover:bg-tertiary-container/10 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-on-tertiary-container" /> Mark as Paid
              </button>
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onUpdateInvoiceStatus(activeInvoice.id, 'PENDING');
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-secondary hover:bg-surface-container transition-colors"
              >
                <Clock className="w-3.5 h-3.5" /> Mark as Pending
              </button>
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onUpdateInvoiceStatus(activeInvoice.id, 'OVERDUE');
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-error hover:bg-error-container/20 transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-error" /> Mark as Overdue
              </button>
              <div className="border-t border-outline-variant my-1"></div>
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onDeleteInvoice(activeInvoice.id);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-error hover:bg-error-container/30 transition-colors font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Invoice
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
