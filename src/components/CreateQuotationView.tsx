import NotesText from './NotesText';
import React, { useEffect, useState } from 'react';
import { formatDisplayDate } from '../utils/date';
import {
  ArrowLeft,
  FileCheck2,
  FileDown,
  Percent,
  Plus,
  Printer,
  Send,
  Trash2
} from 'lucide-react';
import { Client, LineItem, Product, Quotation, QuotationStatus, WorkspaceSettings } from '../types';
import {
  CURRENCY_OPTIONS,
  formatCurrency,
  getCurrencyCode,
  getCurrencySelectLabel,
  getCurrencySymbol,
  normalizeCurrencyValue
} from '../utils/currency';
import { createPdfBlob, downloadPdf, getTelegramConfigError, sendPdfToTelegram } from '../utils/telegram';

interface CreateQuotationViewProps {
  clients: Client[];
  products: Product[];
  settings: WorkspaceSettings;
  quotationToEdit?: Quotation | null;
  isDuplicate?: boolean;
  onSaveQuotation: (quotation: Quotation) => void;
  onConvertQuotation: (quotation: Quotation) => void;
  onCancel: () => void;
}

const getTodayValue = () => new Date().toISOString().split('T')[0];

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().split('T')[0];
};

const getGeneratedQuotationNumber = (settings: WorkspaceSettings) => {
  if (settings.useAutoIncrementingQuotationNumbers) {
    const prefix = settings.quotationNumberPrefix ?? 'QUO-';
    const sequence = settings.nextQuotationNumber ?? 2102;
    const padding = settings.quotationNumberPadding ?? 4;
    return `${prefix}${String(sequence).padStart(padding, '0')}`;
  }

  return `QUO-${Math.floor(Math.random() * 9000) + 1000}`;
};

const getStatusClasses = (status: QuotationStatus) => {
  if (status === 'ACCEPTED') return 'bg-tertiary-container/20 text-on-tertiary-container border-tertiary-container/30';
  if (status === 'DECLINED') return 'bg-error-container text-error border-error/20';
  if (status === 'SENT') return 'bg-secondary-container text-on-secondary-container border-outline-variant';
  if (status === 'EXPIRED') return 'bg-surface-container text-secondary border-outline-variant';
  return 'bg-surface-container-high text-secondary border-outline-variant';
};

export default function CreateQuotationView({
  clients,
  products,
  settings,
  quotationToEdit,
  isDuplicate = false,
  onSaveQuotation,
  onConvertQuotation,
  onCancel
}: CreateQuotationViewProps) {
  const isEditing = !!quotationToEdit && !isDuplicate;

  const [quotationNumber, setQuotationNumber] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [currency, setCurrency] = useState(normalizeCurrencyValue(settings.currency));
  const [quoteDate, setQuoteDate] = useState(getTodayValue());
  const [validUntil, setValidUntil] = useState(addDays(new Date(), 7));
  const [status, setStatus] = useState<QuotationStatus>('DRAFT');
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [notes, setNotes] = useState(settings.defaultQuotationNotes || 'We appreciate the opportunity to provide this quotation.');
  const [terms, setTerms] = useState(settings.defaultQuotationTerms || 'Quotation is valid until the listed expiration date. Scope changes may require a revised quotation.');
  const [showTax, setShowTax] = useState(false);
  const [taxRate, setTaxRate] = useState(settings.defaultTaxRate);
  const [discount, setDiscount] = useState(0);
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState('');
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);

  useEffect(() => {
    if (quotationToEdit) {
      const client = clients.find(c => c.name === quotationToEdit.clientName);
      setQuotationNumber(isDuplicate ? getGeneratedQuotationNumber(settings) : quotationToEdit.id);
      setSelectedClientId(client?.id || '');
      setClientName(quotationToEdit.clientName);
      setClientEmail(quotationToEdit.clientEmail);
      setBillingAddress(quotationToEdit.billingAddress);
      setCurrency(normalizeCurrencyValue(quotationToEdit.currency));
      setQuoteDate(isDuplicate ? getTodayValue() : quotationToEdit.quoteDate);
      setValidUntil(isDuplicate ? addDays(new Date(), 7) : quotationToEdit.validUntil);
      setStatus(isDuplicate ? 'DRAFT' : quotationToEdit.status);
      setLineItems(quotationToEdit.items);
      setNotes(quotationToEdit.notes);
      setTerms(quotationToEdit.terms);
      setShowTax(quotationToEdit.showTax !== false);
      setTaxRate(quotationToEdit.taxRate);
      setDiscount(quotationToEdit.discount);
      setShowDiscountInput(quotationToEdit.discount > 0);
      setPreviewMode(!isDuplicate);
      return;
    }

    setQuotationNumber(getGeneratedQuotationNumber(settings));
    setCurrency(normalizeCurrencyValue(settings.currency));
    setShowTax(false);
    setTaxRate(settings.defaultTaxRate);
    setNotes(settings.defaultQuotationNotes || 'We appreciate the opportunity to provide this quotation.');
    setTerms(settings.defaultQuotationTerms || 'Quotation is valid until the listed expiration date. Scope changes may require a revised quotation.');
    setQuoteDate(getTodayValue());
    setValidUntil(addDays(new Date(), 7));
    setLineItems([
      {
        id: 'qli-start-1',
        description: '',
        qty: 1,
        rate: 0,
        amount: 0
      }
    ]);
  }, [quotationToEdit, isDuplicate, clients, settings]);

  const handleClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    const client = clients.find(c => c.id === clientId);
    if (!client) return;

    setClientName(client.name);
    setClientEmail(client.email);
    setBillingAddress(client.address);
  };

  const handleAddLineItem = () => {
    setLineItems(prev => [
      ...prev,
      {
        id: `qli-${Date.now()}`,
        description: '',
        qty: 1,
        rate: 0,
        amount: 0
      }
    ]);
  };

  const getProductLineDescription = (product: Product) => (
    product.description ? `${product.name}\n${product.description}` : product.name
  );

  const handleSelectProduct = (lineItemId: string, productId: string) => {
    if (!productId) {
      setLineItems(prev => prev.map(item => (
        item.id === lineItemId ? { ...item, productId: undefined } : item
      )));
      return;
    }

    const product = products.find(p => p.id === productId);
    if (!product) return;

    setLineItems(prev => prev.map(item => {
      if (item.id !== lineItemId) return item;
      const rate = product.unitPrice;
      return {
        ...item,
        productId: product.id,
        description: getProductLineDescription(product),
        rate,
        amount: item.qty * rate
      };
    }));
  };

  const handleUpdateLineItem = (id: string, field: keyof LineItem, value: string | number) => {
    setLineItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const next = {
        ...item,
        [field]: value,
        ...((field === 'description' || field === 'rate') ? { productId: undefined } : {})
      };
      if (field === 'qty' || field === 'rate') {
        const qty = field === 'qty' ? Number(value) || 0 : item.qty;
        const rate = field === 'rate' ? Number(value) || 0 : item.rate;
        next.amount = qty * rate;
      }
      return next;
    }));
  };

  const handleDeleteLineItem = (id: string) => {
    if (lineItems.length <= 1) return;
    setLineItems(prev => prev.filter(item => item.id !== id));
  };

  const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const totalAmount = Math.max(0, subtotal + taxAmount - discount);
  const currencyCode = getCurrencyCode(currency);
  const currencySymbol = getCurrencySymbol(currency);
  const formatMoney = (value: number) => formatCurrency(value, currency);

  const handleSaveAction = (nextStatus: QuotationStatus, convert = false) => {
    const save = convert ? onConvertQuotation : onSaveQuotation;
    save({
      id: quotationNumber,
      clientName: clientName || 'Unassigned Client',
      clientEmail: clientEmail || 'client@example.com',
      billingAddress,
      amount: totalAmount,
      status: nextStatus,
      quoteDate,
      validUntil,
      items: lineItems,
      notes,
      terms,
      showTax,
      taxRate,
      taxAmount,
      discount,
      currency
    });
  };

  const handlePrint = () => window.print();
  const getPdfFilename = () => `Quotation_${quotationNumber || 'Draft'}.pdf`;

  const handleExportPDF = async () => {
    try {
      setTelegramStatus('');
      await downloadPdf({
        elementId: 'quotation-print-area',
        filename: getPdfFilename()
      });
    } catch (err: any) {
      setTelegramStatus(err?.message || 'Could not export the PDF.');
    }
  };

  const handleSendTelegramPDF = async () => {
    const configError = getTelegramConfigError(settings);
    if (configError) {
      setTelegramStatus(configError);
      return;
    }

    setIsSendingTelegram(true);
    setTelegramStatus('Preparing PDF...');

    try {
      const filename = getPdfFilename();
      const pdfBlob = await createPdfBlob({
        elementId: 'quotation-print-area',
        filename
      });
      setTelegramStatus('Sending to Telegram...');
      await sendPdfToTelegram({
        settings,
        pdfBlob,
        filename,
        caption: `Quotation ${quotationNumber} - ${clientName || 'Client'} - ${formatMoney(totalAmount)}`
      });
      setTelegramStatus('Sent to Telegram.');
    } catch (err: any) {
      setTelegramStatus(err?.message || 'Could not send the PDF to Telegram.');
    } finally {
      setIsSendingTelegram(false);
    }
  };

  return (
    <div className="page-view document-editor space-y-lg animate-fade-in font-sans">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md mb-2xl print:hidden">
        <div className="flex items-center gap-md">
          <button
            onClick={onCancel}
            className="p-2 border border-outline-variant rounded-xl hover:bg-surface-container transition-all"
            title="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-secondary" />
          </button>
          <div>
            <h2 className="font-display text-headline-lg font-bold text-primary tracking-tight">
              {isDuplicate ? 'Duplicate Quotation' : isEditing ? `Edit Quotation ${quotationNumber}` : 'Create New Quotation'}
            </h2>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold border ${getStatusClasses(status)}`}>
                <FileCheck2 className="w-3.5 h-3.5" /> {status}
              </span>
              <span className="text-secondary italic">Client proposal workspace</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-secondary cursor-pointer">
            <input type="checkbox" checked={showTax} onChange={event => setShowTax(event.target.checked)} className="h-4 w-4 accent-primary" />
            Show tax
          </label>
          <button
            onClick={() => handleSaveAction('ACCEPTED', status === 'ACCEPTED')}
            className="px-5 py-2.5 bg-tertiary-container/20 text-on-tertiary-container border border-tertiary-container/30 rounded-lg font-semibold hover:opacity-90 transition-all text-sm"
          >
            {status === 'ACCEPTED' ? 'Convert to Invoice' : 'Confirm Quotation'}
          </button>
          <button
            onClick={() => {
              setStatus('DRAFT');
              handleSaveAction('DRAFT');
            }}
            className="px-5 py-2.5 bg-surface text-secondary border border-outline-variant rounded-lg font-semibold hover:bg-surface-container-low hover:text-on-surface transition-all text-sm"
          >
            Save Draft
          </button>
          <button
            onClick={() => setPreviewMode(prev => !prev)}
            className={`px-5 py-2.5 rounded-lg font-semibold transition-all text-sm flex items-center gap-2 border ${
              previewMode
                ? 'bg-primary text-white border-primary shadow-sm'
                : 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/15'
            }`}
          >
            <FileCheck2 className="w-4 h-4" /> {previewMode ? 'Edit Mode' : 'Preview'}
          </button>
          {previewMode && (
            <>
              <button
                onClick={handlePrint}
                className="px-5 py-2.5 bg-surface text-secondary border border-outline-variant rounded-lg font-semibold hover:bg-surface-container-low hover:text-on-surface transition-all text-sm flex items-center gap-2 shadow-sm"
              >
                <Printer className="w-4 h-4" /> Print
              </button>
              <button
                onClick={handleExportPDF}
                className="px-5 py-2.5 bg-surface text-secondary border border-outline-variant rounded-lg font-semibold hover:bg-surface-container-low hover:text-on-surface transition-all text-sm flex items-center gap-2"
              >
                <FileDown className="w-4 h-4" /> Export PDF
              </button>
              <button
                onClick={handleSendTelegramPDF}
                disabled={isSendingTelegram}
                className="px-5 py-2.5 bg-primary/10 text-primary border border-primary/25 rounded-lg font-semibold hover:bg-primary/15 transition-all text-sm flex items-center gap-2 disabled:opacity-60"
              >
                <Send className="w-4 h-4" /> {isSendingTelegram ? 'Sending...' : 'Telegram PDF'}
              </button>
            </>
          )}
          <button
            onClick={() => {
              setStatus('SENT');
              handleSaveAction('SENT');
            }}
            className="px-6 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-lg font-semibold shadow-sm transition-all text-sm flex items-center gap-2"
          >
            <Send className="w-4 h-4" /> {isEditing ? 'Save & Send' : 'Send Quotation'}
          </button>
        </div>
      </div>

      {telegramStatus && (
        <div className="print:hidden rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-secondary">
          {telegramStatus}
        </div>
      )}

      <div className="bg-surface-container-low rounded-2xl border border-outline-variant p-lg flex flex-col md:flex-row md:items-center justify-between gap-md print:hidden shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-secondary uppercase tracking-wider select-none">Quotation Status:</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as QuotationStatus)}
            className={`rounded-xl px-4 py-2 text-xs font-bold uppercase focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer transition-all border ${getStatusClasses(status)}`}
          >
            <option value="DRAFT">Draft</option>
            <option value="SENT">Sent</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="DECLINED">Declined</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>
        <div className="text-xs text-secondary font-semibold">
          Valid through <span className="text-on-surface">{validUntil || 'not set'}</span>
        </div>
      </div>

      {previewMode ? (
        <div id="quotation-print-area" className={`invoice-print-card ${lineItems.length > 5 ? 'invoice-print-card--compact' : ''} bg-white rounded-xl border border-outline-variant shadow-md p-12 max-w-4xl mx-auto space-y-xl animate-fade-in`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-lg border-b border-outline-variant pb-lg items-start">
            <div className="flex w-fit flex-col items-center gap-2 text-center">
              <div className="w-20 h-20 flex items-center justify-center">
                {settings.logoUrl ? (
                  <img
                    src={settings.logoUrl}
                    alt={`${settings.companyName} logo`}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="font-display text-xl font-extrabold text-primary">
                    {(settings.companyName || 'CO').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <p className="text-sm font-extrabold leading-snug whitespace-nowrap text-center text-primary">
                {settings.companyName}
              </p>
            </div>

            <div className="text-left md:text-center">
              <h1 className="font-display text-4xl font-extrabold text-primary tracking-tight">Quotation</h1>
            </div>

            <div className="text-left md:text-right space-y-1">
              <p className="font-mono font-bold text-primary">{quotationNumber}</p>
              <p className="text-xs text-secondary">
                Quote Date: <span className="font-semibold text-on-surface">{formatDisplayDate(quoteDate)}</span>
              </p>
              <p className="text-xs text-secondary">
                Valid Until: <span className="font-semibold text-on-surface">{formatDisplayDate(validUntil)}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-lg">
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-secondary uppercase">Prepared For</h3>
              <p className="font-bold text-on-surface">{clientName || 'Unassigned Client'}</p>
              <p className="text-sm text-secondary">{clientEmail || 'client@example.com'}</p>
              <p className="text-sm text-secondary whitespace-pre-wrap">{billingAddress || 'Billing address not provided'}</p>
            </div>
          </div>

          <div className="w-full overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="document-items-header">
                  <th className="px-md py-3">Item</th>
                  <th className="px-md py-3 text-center">Qty</th>
                  <th className="px-md py-3 text-right">Rate</th>
                  <th className="px-md py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map(item => {
                  const [title, ...details] = item.description.split('\n');
                  return (
                    <tr key={item.id}>
                      <td className="px-md py-3">
                        <p className="font-semibold text-on-surface">{title || 'Line Item'}</p>
                        {details.length > 0 && <p className="text-xs text-secondary mt-1 whitespace-pre-wrap">{details.join('\n')}</p>}
                      </td>
                      <td className="px-md py-3 text-center font-mono text-sm">{item.qty}</td>
                      <td className="px-md py-3 text-right font-mono text-sm">{formatMoney(item.rate)}</td>
                      <td className="px-md py-3 text-right font-mono font-semibold text-sm">{formatMoney(item.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bottom Totals & Notes */}
          <div className="document-after-items grid grid-cols-1 md:grid-cols-2 gap-lg pt-lg border-t border-outline-variant">
            <div className="space-y-md">
              <div>
                <span className="block text-xs font-bold text-on-surface uppercase tracking-wider mb-2">Notes</span>
                <NotesText text={notes} className="text-xs text-secondary" />
              </div>
              <div>
                <span className="block text-xs font-bold text-on-surface uppercase tracking-wider mb-2">Terms & Conditions</span>
                <p className="text-xs text-secondary/80 leading-relaxed italic">{terms}</p>
              </div>
            </div>

            <div className="invoice-totals-card bg-surface-container-low p-6 rounded-xl border border-outline-variant space-y-3 font-sans">
              <div className="flex justify-between items-center text-on-surface text-sm">
                <span>Subtotal</span>
                <span className="font-mono font-medium">{formatMoney(subtotal)}</span>
              </div>
              {showTax && (<div className="flex justify-between items-center text-on-surface text-sm">
                <span>Tax ({taxRate}%)</span>
                <span className="font-mono font-medium">{formatMoney(taxAmount)}</span>
              </div>)}
              <div className={`flex justify-between items-center text-sm ${discount > 0 ? 'text-error' : 'text-on-surface'}`}>
                <span>Discount</span>
                <span className="font-mono font-medium">{discount > 0 ? '-' : ''}{formatMoney(discount)}</span>
              </div>
              <div className="border-t border-outline-variant pt-3 flex justify-between items-end">
                <div>
                  <span className="font-bold text-primary block text-sm">Total Amount</span>
                  <span className="invoice-currency-code text-[10px] text-secondary tracking-widest font-bold">{currencyCode}</span>
                </div>
                <span className="text-2xl font-bold font-display text-primary-container">{formatMoney(totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="invoice-payment-footer grid grid-cols-1 md:grid-cols-2 gap-xl pt-2xl mt-8">
            <div aria-hidden="true" />
            <div className="flex justify-end items-end pt-xl md:pt-0">
              <div className="w-full md:w-72 space-y-1">
                {settings.signatureUrl && (
                  <img
                    src={settings.signatureUrl}
                    alt="Authorized signature"
                    className="h-12 max-w-full object-contain mx-auto"
                  />
                )}
                <p className="text-center text-xs font-bold text-on-surface tracking-wider">Authorized Signature</p>
                <p className="text-center text-xs font-semibold text-on-surface">{formatDisplayDate(quoteDate)}</p>
              </div>
            </div>
          </div>

        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-outline-variant shadow-sm p-xl space-y-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2xl">
            <section className="space-y-md">
              <label className="font-sans font-bold text-xs text-primary uppercase tracking-wider block">Client Details</label>
              <div className="space-y-3">
                <select
                  value={selectedClientId}
                  onChange={(e) => handleClientChange(e.target.value)}
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none cursor-pointer"
                >
                  <option value="">Select saved client or enter manually</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>{client.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Client or company name"
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                />
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                />
                <textarea
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  placeholder="Billing address"
                  rows={3}
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none resize-none"
                />
              </div>
            </section>

            <section className="space-y-md">
              <label className="font-sans font-bold text-xs text-primary uppercase tracking-wider block">Quotation Details</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Quotation Number</span>
                  <input
                    type="text"
                    readOnly
                    value={quotationNumber}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-3 text-sm font-semibold font-mono text-outline cursor-not-allowed outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Currency</span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none cursor-pointer"
                  >
                    {CURRENCY_OPTIONS.map(option => (
                      <option key={option.code} value={option.value}>
                        {getCurrencySelectLabel(option)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Quote Date</span>
                  <input
                    type="date"
                    value={quoteDate}
                    onChange={(e) => {
                      const date = e.target.value;
                      setQuoteDate(date);
                      if (date && !isEditing) setValidUntil(addDays(new Date(`${date}T00:00:00Z`), 7));
                    }}
                    className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Valid Until</span>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>
            </section>
          </div>

          <section className="font-sans">
            <label className="font-sans font-bold text-xs text-primary uppercase tracking-wider block mb-3">Line Items</label>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant">
                    <th className="px-md py-2.5 font-bold text-xs text-secondary uppercase w-1/2">Item & Description</th>
                    <th className="px-md py-2.5 font-bold text-xs text-secondary uppercase text-center w-16">Qty</th>
                    <th className="px-md py-2.5 font-bold text-xs text-secondary uppercase w-32">Rate</th>
                    <th className="px-md py-2.5 font-bold text-xs text-secondary uppercase text-right w-28">Amount</th>
                    <th className="px-md py-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map(item => (
                    <tr key={item.id} className="border-b border-outline-variant/60 group hover:bg-surface-container-low/20 transition-all text-sm">
                      <td className="p-3 align-top">
                        <select
                          value={item.productId || ''}
                          onChange={(e) => handleSelectProduct(item.id, e.target.value)}
                          className="mb-2 w-full bg-surface border border-outline-variant rounded-lg px-2.5 py-2 text-xs font-semibold text-secondary focus:ring-2 focus:ring-primary focus:outline-none cursor-pointer"
                        >
                          <option value="">Custom item</option>
                          {products.map(product => (
                            <option key={product.id} value={product.id}>
                              {product.name} ({formatMoney(product.unitPrice)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Item / Service Name"
                          value={item.description.split('\n')[0] || ''}
                          onChange={(e) => {
                            const descLines = item.description.split('\n');
                            descLines[0] = e.target.value;
                            handleUpdateLineItem(item.id, 'description', descLines.join('\n'));
                          }}
                          className="w-full bg-transparent border-none focus:ring-0 p-0 font-semibold text-on-surface mb-1 text-sm outline-none"
                        />
                        <textarea
                          placeholder="Description parameters..."
                          value={item.description.split('\n').slice(1).join('\n') || ''}
                          onChange={(e) => {
                            const descLines = item.description.split('\n');
                            handleUpdateLineItem(item.id, 'description', [descLines[0] || 'Line Item', e.target.value].join('\n'));
                          }}
                          rows={1}
                          className="w-full bg-transparent border-none focus:ring-0 p-0 text-xs text-secondary resize-none outline-none"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <input
                          type="number"
                          min="1"
                          value={item.qty}
                          onChange={(e) => handleUpdateLineItem(item.id, 'qty', Number(e.target.value) || 0)}
                          className="w-16 bg-surface border border-outline-variant rounded-lg p-2 font-mono text-center text-sm focus:ring-1 focus:ring-primary focus:outline-none"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary text-xs">{currencySymbol}</span>
                          <input
                            type="number"
                            step="0.01"
                            value={item.rate}
                            onChange={(e) => handleUpdateLineItem(item.id, 'rate', Number(e.target.value) || 0)}
                            className="w-full bg-surface border border-outline-variant rounded-lg py-2 pl-6 pr-2 font-mono text-right text-sm focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      </td>
                      <td className="p-3 align-top text-right font-semibold font-mono text-on-surface text-sm">
                        {formatMoney(item.amount)}
                      </td>
                      <td className="p-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteLineItem(item.id)}
                          className="p-1.5 text-secondary hover:text-error hover:bg-error-container/20 rounded-lg transition-all"
                          title="Delete line"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={handleAddLineItem}
              className="mt-4 flex items-center gap-1.5 px-4 py-2 text-primary border border-dashed border-primary rounded-lg font-bold hover:bg-primary/5 transition-all text-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Line Item
            </button>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2xl font-sans pt-lg border-t border-outline-variant/50">
            <div className="space-y-lg">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-primary uppercase tracking-wider">Notes to Client</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-primary uppercase tracking-wider">Terms & Conditions</label>
                <textarea
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  rows={2}
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-xs italic focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant space-y-4">
              <div className="flex justify-between items-center text-secondary text-sm">
                <span>Subtotal</span>
                <span className="font-mono font-medium">{formatMoney(subtotal)}</span>
              </div>
              <div className="flex justify-between items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-secondary">Tax Percentage</span>
                  <div className="flex items-center border border-outline-variant rounded bg-white overflow-hidden text-xs">
                    <input
                      type="number"
                      value={taxRate}
                      onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                      className="w-10 text-center py-1 border-none outline-none focus:ring-0 text-xs"
                    />
                    <span className="px-1.5 py-1 text-secondary border-l border-outline-variant bg-surface-container font-semibold">
                      <Percent className="w-3 h-3" />
                    </span>
                  </div>
                </div>
                <span className="text-secondary font-mono text-sm">{formatMoney(taxAmount)}</span>
              </div>
              <div className="flex justify-between items-center text-secondary text-sm">
                <span>Discount Deduction</span>
                {showDiscountInput ? (
                  <div className="flex items-center border border-outline-variant rounded bg-white overflow-hidden text-xs">
                    <span className="px-1.5 py-1 text-secondary border-r border-outline-variant bg-surface-container font-semibold">{currencySymbol}</span>
                    <input
                      type="number"
                      value={discount}
                      onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                      className="w-16 text-center py-1 border-none outline-none focus:ring-0 text-xs font-mono"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowDiscountInput(true)}
                    className="text-primary font-bold text-xs hover:underline"
                  >
                    + Add Discount
                  </button>
                )}
              </div>
              <div className="border-t border-outline-variant pt-4 flex justify-between items-end">
                <div>
                  <span className="text-primary font-bold block text-sm">Total Amount</span>
                  <span className="text-[10px] text-secondary uppercase tracking-widest font-bold">{currencyCode}</span>
                </div>
                <span className="text-3xl font-bold font-display text-primary-container tabular-nums">{formatMoney(totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
