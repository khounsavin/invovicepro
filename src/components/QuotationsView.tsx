import React, { useState } from 'react';
import { formatDisplayDate } from '../utils/date';
import {
  BadgeCheck,
  Clock,
  Copy,
  FileCheck2,
  FileText,
  Filter,
  MoreVertical,
  Plus,
  Search,
  Send,
  Trash2,
  XCircle
} from 'lucide-react';
import { Client, Quotation, QuotationStatus, WorkspaceSettings } from '../types';
import { formatCurrency } from '../utils/currency';
import { getClientGradient } from '../utils/avatar';

interface QuotationsViewProps {
  quotations: Quotation[];
  clients: Client[];
  settings: WorkspaceSettings;
  onConvertQuotation: (quotation: Quotation) => void;
  convertedQuotationIds: string[];
  onCreateQuotationClick: () => void;
  onViewQuotation: (quotation: Quotation) => void;
  onDuplicateQuotation: (quotation: Quotation) => void;
  onDeleteQuotation: (id: string) => void;
  onUpdateQuotationStatus: (id: string, status: QuotationStatus) => void;
}

const statusMeta: Record<QuotationStatus, { label: string; classes: string; icon: React.ReactNode }> = {
  DRAFT: {
    label: 'Draft',
    classes: 'bg-surface-container-high text-secondary border-outline-variant',
    icon: <FileText className="w-3.5 h-3.5" />
  },
  SENT: {
    label: 'Sent',
    classes: 'bg-secondary-container text-on-secondary-container border-outline-variant',
    icon: <Send className="w-3.5 h-3.5" />
  },
  ACCEPTED: {
    label: 'Accepted',
    classes: 'bg-tertiary-container/20 text-on-tertiary-container border-tertiary-container/30',
    icon: <BadgeCheck className="w-3.5 h-3.5" />
  },
  DECLINED: {
    label: 'Declined',
    classes: 'bg-error-container text-error border-error/20',
    icon: <XCircle className="w-3.5 h-3.5" />
  },
  EXPIRED: {
    label: 'Expired',
    classes: 'bg-surface-container text-secondary border-outline-variant',
    icon: <Clock className="w-3.5 h-3.5" />
  }
};

export default function QuotationsView({
  quotations,
  clients,
  settings,
  onConvertQuotation,
  convertedQuotationIds,
  onCreateQuotationClick,
  onViewQuotation,
  onDuplicateQuotation,
  onDeleteQuotation,
  onUpdateQuotationStatus
}: QuotationsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | 'ALL'>('ALL');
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
    const menuWidth = 192;
    const menuHeight = 352;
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

  const filteredQuotations = quotations.filter(quotation => {
    const search = searchTerm.toLowerCase();
    const matchesSearch =
      quotation.id.toLowerCase().includes(search) ||
      quotation.clientName.toLowerCase().includes(search) ||
      quotation.clientEmail.toLowerCase().includes(search);
    const matchesStatus = statusFilter === 'ALL' || quotation.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const formatMoney = (value: number) => formatCurrency(value, settings.currency);
  const pipelineValue = quotations
    .filter(quotation => quotation.status === 'SENT' || quotation.status === 'ACCEPTED')
    .reduce((sum, quotation) => sum + quotation.amount, 0);
  const acceptedValue = quotations
    .filter(quotation => quotation.status === 'ACCEPTED')
    .reduce((sum, quotation) => sum + quotation.amount, 0);
  const openCount = quotations.filter(quotation => quotation.status === 'DRAFT' || quotation.status === 'SENT').length;
  const activeQuotation = activeDropdown ? filteredQuotations.find(quotation => quotation.id === activeDropdown) : null;

  return (
    <div className="page-view quotations-view space-y-lg animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md mb-xl">
        <div>
          <h2 className="font-display text-headline-lg font-bold text-primary">Quotations</h2>
          <p className="font-sans text-body-md text-secondary">Create, send, and manage client quotations before invoicing.</p>
        </div>
        <button
          onClick={onCreateQuotationClick}
          className="bg-primary-container text-white px-xl py-3 rounded-xl font-sans font-semibold hover:opacity-90 transition-all flex items-center gap-2 shadow-sm"
        >
          <Plus className="w-4 h-4" /> New Quotation
        </button>
      </div>

      {quotations.length === 0 ? (
        <div className="page-empty-state bg-surface-container-lowest p-2xl rounded-2xl border border-outline-variant border-dashed text-center py-20 space-y-md shadow-sm mx-auto my-12">
          <div className="relative w-20 h-20 mx-auto flex items-center justify-center bg-primary-container/10 rounded-full border border-primary/20">
            <FileCheck2 className="w-9 h-9 text-primary" />
            <div className="absolute -bottom-1 -right-1 bg-primary text-white p-1 rounded-full border-2 border-white shadow-sm">
              <Plus className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-lg font-bold text-primary">Prepare a Client Quotation</h3>
            <p className="text-secondary text-sm max-w-md mx-auto">
              Build a professional price proposal with line items, tax, discounts, and an expiration date before creating an invoice.
            </p>
          </div>
          <button
            onClick={onCreateQuotationClick}
            className="inline-flex items-center gap-2 bg-primary text-white px-lg py-2.5 rounded-xl font-semibold hover:opacity-95 transition-all text-sm shadow-sm"
          >
            <FileCheck2 className="w-4 h-4" /> Create Your First Quotation
          </button>
        </div>
      ) : (
        <>
          <div className="quotation-summary grid grid-cols-1 md:grid-cols-3 gap-md bg-surface-container-lowest p-md rounded-2xl border border-outline-variant shadow-sm mb-lg">
            <div className="p-4 flex items-center gap-md border-r border-outline-variant last:border-0">
              <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-secondary font-sans font-medium">Pipeline Value</p>
                <h4 className="font-display text-lg font-bold text-on-surface tabular-nums leading-tight">{formatMoney(pipelineValue)}</h4>
              </div>
            </div>
            <div className="p-4 flex items-center gap-md border-r border-outline-variant last:border-0">
              <div className="p-2.5 bg-tertiary-container/20 text-on-tertiary-container rounded-xl">
                <BadgeCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-secondary font-sans font-medium">Accepted Value</p>
                <h4 className="font-display text-lg font-bold text-on-tertiary-container tabular-nums leading-tight">{formatMoney(acceptedValue)}</h4>
              </div>
            </div>
            <div className="p-4 flex items-center gap-md last:border-0">
              <div className="p-2.5 bg-secondary-container text-on-secondary-container rounded-xl">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-secondary font-sans font-medium">Open Quotations</p>
                <h4 className="font-display text-lg font-bold text-on-surface tabular-nums leading-tight">{openCount}</h4>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-outline-variant p-md flex flex-col md:flex-row md:items-center gap-md shadow-sm">
            <div className="invoice-search-field relative w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline w-4 h-4" />
              <input
                type="text"
                placeholder="Search by quotation ID, client, or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-md py-2 bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:outline-none text-sm transition-all"
              />
            </div>

            <div className="quotation-filters flex flex-wrap items-center gap-2 w-full md:w-auto md:ml-auto">
              <Filter className="w-4 h-4 text-secondary ml-1" />
              {(['ALL', 'DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as const).map(status => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    statusFilter === status
                      ? 'bg-primary text-white'
                      : 'bg-surface-container text-secondary hover:bg-surface-container-high'
                  }`}
                >
                  {status === 'ALL' ? 'All' : statusMeta[status].label}
                </button>
              ))}
            </div>
          </div>

          <div className="data-table-card bg-white rounded-xl border border-outline-variant overflow-hidden shadow-sm">
            {filteredQuotations.length === 0 ? (
              <div className="p-2xl text-center py-16 space-y-md">
                <div className="w-16 h-16 mx-auto flex items-center justify-center bg-surface-container-high rounded-full border border-outline-variant">
                  <FileText className="w-6 h-6 text-outline" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-sans font-bold text-on-surface text-base">No quotations matched your criteria</h4>
                  <p className="empty-state-copy text-secondary text-xs">
                    Try changing the search term or resetting the active status filter.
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
                <table className="quotation-table w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low text-on-surface-variant font-sans font-semibold text-xs uppercase tracking-wider border-b border-outline-variant">
                      <th className="px-lg py-3.5">Quotation ID</th>
                      <th className="px-lg py-3.5">Client</th>
                      <th className="px-lg py-3.5">Quote Date</th>
                      <th className="px-lg py-3.5">Valid Until</th>
                      <th className="px-lg py-3.5">Amount</th>
                      <th className="px-lg py-3.5">Status</th>
                      <th className="px-lg py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filteredQuotations.map(quotation => {
                      const client = clients.find(c => c.name === quotation.clientName);
                      const clientInitials = client?.initials || quotation.clientName.slice(0, 2).toUpperCase();
                      const avatarGradient = client ? getClientGradient(client) : { classes: 'from-slate-400 to-slate-500', text: 'text-white' };
                      const meta = statusMeta[quotation.status];

                      return (
                        <tr
                          key={quotation.id}
                          onClick={() => onViewQuotation(quotation)}
                          className="hover:bg-surface-container-low/40 transition-colors cursor-pointer group"
                        >
                          <td className="px-lg py-3.5 font-mono text-primary font-bold text-sm"><button className="text-left break-words hover:underline" onClick={(event) => { event.stopPropagation(); onViewQuotation(quotation); }}>{quotation.id}</button></td>
                          <td className="px-lg py-3.5">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${avatarGradient.classes} ${avatarGradient.text} flex items-center justify-center font-bold text-[11px] shadow-sm`}>
                                {clientInitials}
                              </div>
                              <div>
                                <span className="block text-on-surface font-semibold text-sm font-sans">{quotation.clientName}</span>
                                <span className="block text-[11px] text-secondary font-sans">{quotation.clientEmail}</span>
                              </div>
                            </div>
                          </td>
                          <td data-label="Quote date" className="px-lg py-3.5 text-body-sm text-secondary font-sans font-medium">
                            {formatDisplayDate(quotation.quoteDate)}
                          </td>
                          <td data-label="Valid until" className="px-lg py-3.5 text-body-sm text-secondary font-sans font-medium">
                            {formatDisplayDate(quotation.validUntil)}
                          </td>
                          <td className="px-lg py-3.5 font-mono text-on-surface font-bold text-sm">{formatMoney(quotation.amount)}</td>
                          <td className="px-lg py-3.5">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${meta.classes}`}>
                              {meta.icon} {meta.label}
                            </span>
                          </td>
                          <td className="px-lg py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="relative inline-block text-left">
                              <button
                                aria-label={`Actions for ${quotation.id}`}
                                onClick={(e) => toggleDropdown(quotation.id, e)}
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
          {activeQuotation && dropdownPosition && (
            <div
              className="fixed w-48 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-lg z-[60] py-1 font-sans text-left"
              style={{ top: dropdownPosition.top, left: dropdownPosition.left }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onViewQuotation(activeQuotation);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-on-surface hover:bg-surface-container transition-colors"
              >
                <FileText className="w-3.5 h-3.5" /> Edit / View
              </button>
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onDuplicateQuotation(activeQuotation);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-on-surface hover:bg-surface-container transition-colors"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </button>
              {activeQuotation.status === 'ACCEPTED' && (
                <button
                  onClick={() => {
                    setActiveDropdown(null);
                    setDropdownPosition(null);
                    onConvertQuotation(activeQuotation);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs text-primary font-semibold hover:bg-surface-container transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" /> {convertedQuotationIds.includes(activeQuotation.id) ? 'View Invoice' : 'Convert to Invoice'}
                </button>
              )}
              <div className="border-t border-outline-variant my-1"></div>
              {(['DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as QuotationStatus[]).map(status => (
                <button
                  key={status}
                  onClick={() => {
                    setActiveDropdown(null);
                    setDropdownPosition(null);
                    onUpdateQuotationStatus(activeQuotation.id, status);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs text-secondary hover:bg-surface-container transition-colors"
                >
                  {statusMeta[status].icon} Mark {statusMeta[status].label}
                </button>
              ))}
              <div className="border-t border-outline-variant my-1"></div>
              <button
                onClick={() => {
                  setActiveDropdown(null);
                  setDropdownPosition(null);
                  onDeleteQuotation(activeQuotation.id);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs text-error hover:bg-error-container/30 transition-colors font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Quotation
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
