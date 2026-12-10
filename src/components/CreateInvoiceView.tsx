import NotesText from './NotesText';
import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  Eye, 
  Send, 
  ArrowLeft, 
  Calendar, 
  FileText, 
  Check, 
  Percent, 
  PlusCircle, 
  Coins,
  Printer,
  FileDown,
  Mail
} from 'lucide-react';
import { Invoice, Client, LineItem, InvoiceStatus, Product, WorkspaceSettings } from '../types';
import {
  CURRENCY_OPTIONS,
  formatCurrency,
  getCurrencyCode,
  getCurrencySelectLabel,
  getCurrencySymbol,
  normalizeCurrencyValue
} from '../utils/currency';
import { createPdfBlob, downloadPdf, getTelegramConfigError, sendPdfToTelegram } from '../utils/telegram';
import { formatDisplayDate, getLocalDate } from '../utils/date';

interface CreateInvoiceViewProps {
  clients: Client[];
  products: Product[];
  settings: WorkspaceSettings;
  invoiceToEdit?: Invoice | null;
  isDuplicate?: boolean;
  onSaveInvoice: (invoice: Invoice) => void;
  onCancel: () => void;
  onAddClient: (client: Omit<Client, 'id' | 'initials'>) => void;
}

export default function CreateInvoiceView({
  clients,
  products,
  settings,
  invoiceToEdit,
  isDuplicate = false,
  onSaveInvoice,
  onCancel,
  onAddClient
}: CreateInvoiceViewProps) {
  // If editing an invoice, load its parameters, otherwise set defaults
  const isEditing = !!invoiceToEdit && !isDuplicate;
  
  const [selectedClientId, setSelectedClientId] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [currency, setCurrency] = useState(normalizeCurrencyValue(settings.currency));
  const [issueDate, setIssueDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [notes, setNotes] = useState(settings.defaultInvoiceNotes || 'Thank you for your business!');
  const [terms, setTerms] = useState(settings.defaultInvoiceTerms || 'Payment is due within 30 days. Late payments may be subject to a 1.5% monthly interest fee.');
  const [showTax, setShowTax] = useState(false);
  const [taxRate, setTaxRate] = useState(settings.defaultTaxRate);
  const [discount, setDiscount] = useState(0);
  const [showDiscountInput, setShowDiscountInput] = useState(false);

  // Client add nested form
  const [showQuickAddClient, setShowQuickAddClient] = useState(false);
  const [quickClientName, setQuickClientName] = useState('');
  const [quickClientEmail, setQuickClientEmail] = useState('');
  const [quickClientAddress, setQuickClientAddress] = useState('');

  // Mode: Editor vs Preview
  const [previewMode, setPreviewMode] = useState(!!invoiceToEdit);

  // Status & Notification settings
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('DRAFT');
  const [notifyClient, setNotifyClient] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailRecipient, setEmailRecipient] = useState('');
  const [emailSuccessToast, setEmailSuccessToast] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState('');
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);

  const getPdfFilename = () => {
    const safeNumber = (invoiceNumber || 'Draft')
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
      .replace(/[. ]+$/g, '') || 'Draft';
    return `Invoice_${safeNumber}.pdf`;
  };

  const handleExportPDF = async () => {
    try {
      setTelegramStatus('');
      await downloadPdf({
        elementId: 'invoice-print-area',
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
        elementId: 'invoice-print-area',
        filename
      });
      setTelegramStatus('Sending to Telegram...');
      await sendPdfToTelegram({
        settings,
        pdfBlob,
        filename,
        caption: `Invoice ${invoiceNumber} - ${clients.find(c => c.id === selectedClientId)?.name || 'Client'} - ${formatInvoiceMoney(totalAmountDue)}`
      });
      setTelegramStatus('Sent to Telegram.');
    } catch (err: any) {
      setTelegramStatus(err?.message || 'Could not send the PDF to Telegram.');
    } finally {
      setIsSendingTelegram(false);
    }
  };

  useEffect(() => {
    if (invoiceToEdit) {
      const client = clients.find(c => c.name === invoiceToEdit.clientName);
      setSelectedClientId(client?.id || '');
      setBillingAddress(invoiceToEdit.billingAddress);
      setContactEmail(invoiceToEdit.clientEmail);
      
      if (isDuplicate) {
        let nextNum = 'INV-' + (Math.floor(Math.random() * 900) + 9100);
        if (settings.useAutoIncrementingInvoiceNumbers) {
          const prefix = settings.invoiceNumberPrefix ?? 'INV-';
          const sequence = settings.nextInvoiceNumber ?? 1001;
          const padding = settings.invoiceNumberPadding ?? 4;
          nextNum = `${prefix}${String(sequence).padStart(padding, '0')}`;
        }
        setInvoiceNumber(nextNum);
        
        const todayStr = new Date().toISOString().split('T')[0];
        setIssueDate(todayStr);
        
        const thirtyDaysLater = new Date();
        thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
        setDueDate(thirtyDaysLater.toISOString().split('T')[0]);
        setInvoiceStatus('DRAFT');
      } else {
        setInvoiceNumber(invoiceToEdit.id);
        setIssueDate(invoiceToEdit.issueDate);
        setDueDate(invoiceToEdit.dueDate);
        setInvoiceStatus(invoiceToEdit.status);
      }
      
      setCurrency(normalizeCurrencyValue(invoiceToEdit.currency));
      setLineItems(invoiceToEdit.items);
      setNotes(invoiceToEdit.notes);
      setTerms(invoiceToEdit.terms);
      setShowTax(invoiceToEdit.showTax !== false);
      setTaxRate(invoiceToEdit.taxRate);
      setDiscount(invoiceToEdit.discount);
      if (invoiceToEdit.discount > 0) setShowDiscountInput(true);
    } else {
      // Default initial configurations
      let nextNum = 'INV-' + (Math.floor(Math.random() * 900) + 9100);
      if (settings.useAutoIncrementingInvoiceNumbers) {
        const prefix = settings.invoiceNumberPrefix ?? 'INV-';
        const sequence = settings.nextInvoiceNumber ?? 1001;
        const padding = settings.invoiceNumberPadding ?? 4;
        nextNum = `${prefix}${String(sequence).padStart(padding, '0')}`;
      }
      setInvoiceNumber(nextNum);
      setCurrency(normalizeCurrencyValue(settings.currency));
      setShowTax(false);
    setTaxRate(settings.defaultTaxRate);
      setNotes(settings.defaultInvoiceNotes || 'Thank you for your business!');
      setTerms(settings.defaultInvoiceTerms || 'Payment is due within 30 days. Late payments may be subject to a 1.5% monthly interest fee.');
      setInvoiceStatus('DRAFT');
      
      const todayStr = new Date().toISOString().split('T')[0];
      setIssueDate(todayStr);
      
      const thirtyDaysLater = new Date();
      thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
      setDueDate(thirtyDaysLater.toISOString().split('T')[0]);

      setLineItems([
        {
          id: 'li-start-1',
          description: '',
          qty: 1,
          rate: 0.00,
          amount: 0.00
        }
      ]);
    }
  }, [invoiceToEdit, isEditing, isDuplicate, clients, settings]);

  // Handle client selection changed
  const handleClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    const client = clients.find(c => c.id === clientId);
    if (client) {
      setBillingAddress(client.address);
      setContactEmail(client.email);
    }
  };

  // Add blank line item
  const handleAddLineItem = () => {
    const newItem: LineItem = {
      id: 'li-' + Date.now(),
      description: '',
      qty: 1,
      rate: 0.00,
      amount: 0.00
    };
    setLineItems([...lineItems, newItem]);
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

  const handleUpdateLineItem = (id: string, field: keyof LineItem, value: any) => {
    const updated = lineItems.map(item => {
      if (item.id === id) {
        const updatedItem = {
          ...item,
          [field]: value,
          ...((field === 'description' || field === 'rate') ? { productId: undefined } : {})
        };
        if (field === 'qty' || field === 'rate') {
          const q = field === 'qty' ? parseInt(value) || 0 : item.qty;
          const r = field === 'rate' ? parseFloat(value) || 0 : item.rate;
          updatedItem.amount = q * r;
        }
        return updatedItem;
      }
      return item;
    });
    setLineItems(updated);
  };

  const handleDeleteLineItem = (id: string) => {
    if (lineItems.length <= 1) return; // Must have at least 1 item
    setLineItems(lineItems.filter(item => item.id !== id));
  };

  const handleQuickAddClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickClientName || !quickClientEmail || !quickClientAddress) return;

    onAddClient({
      name: quickClientName,
      email: quickClientEmail,
      address: quickClientAddress
    });

    setQuickClientName('');
    setQuickClientEmail('');
    setQuickClientAddress('');
    setShowQuickAddClient(false);
  };

  // Calculations
  const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const totalAmountDue = Math.max(0, subtotal + taxAmount - discount);
  const currencyCode = getCurrencyCode(currency);
  const currencySymbol = getCurrencySymbol(currency);
  const formatInvoiceMoney = (value: number) => formatCurrency(value, currency);

  const generateEmailTemplate = (status: InvoiceStatus) => {
    const selectedClient = clients.find(c => c.id === selectedClientId);
    const clientName = selectedClient ? selectedClient.name : 'Valued Client';
    const amountStr = `${formatInvoiceMoney(totalAmountDue)} ${currencyCode}`;
    
    let subject = '';
    let body = '';
    const company = settings.companyName || 'Our Company';

    const itemsSummary = lineItems.map(item => `- ${item.description} (x${item.qty}) - ${formatInvoiceMoney(item.amount)} ${currencyCode}`).join('\n');

    if (status === 'PAID') {
      subject = `Payment Confirmation: Invoice ${invoiceNumber} settled`;
      body = `Dear ${clientName},

Thank you for your payment! We have successfully received and processed your payment for Invoice ${invoiceNumber}.

Transaction Summary:
- Invoice Reference: ${invoiceNumber}
- Total Amount: ${amountStr}
- Date of Issue: ${formatDisplayDate(issueDate)}
- Status: PAID & SETTLED

Billed Items:
${itemsSummary}

Your account ledger has been updated, and this serves as your official payment receipt. 

If you have any questions, please do not hesitate to reach out. We appreciate your prompt settlement and valued partnership!

Best regards,

${company}
Support & Billing Department`;
    } else if (status === 'OVERDUE') {
      subject = `URGENT REMINDER: Invoice ${invoiceNumber} is Overdue`;
      body = `Dear ${clientName},

This is an urgent reminder that Invoice ${invoiceNumber} is now past its payment due date.

Outstanding Balance Summary:
- Invoice Reference: ${invoiceNumber}
- Amount Overdue: ${amountStr}
- Original Due Date: ${formatDisplayDate(dueDate)}
- Status: OVERDUE

Billed Items:
${itemsSummary}

We kindly ask you to review the payment details on the invoice and settle the outstanding balance as soon as possible to avoid late payment charges.

If payment has already been sent, please disregard this notice and send us the transaction details so we can update your ledger.

Thank you for your prompt attention to this matter.

Best regards,

${company}
Accounts Receivable Division`;
    } else { // PENDING / DRAFT or any other
      subject = `New Invoice ${invoiceNumber} issued from ${company}`;
      body = `Dear ${clientName},

Please find our new invoice ${invoiceNumber} issued to your account for services rendered.

Invoice Summary:
- Invoice Reference: ${invoiceNumber}
- Total Amount Due: ${amountStr}
- Date of Issue: ${formatDisplayDate(issueDate)}
- Due Date: ${formatDisplayDate(dueDate)}
- Status: PENDING PAYMENT

Billed Items:
${itemsSummary}

Please review the invoice details and complete the payment by the due date (${formatDisplayDate(dueDate)}).

Thank you for your valued business and we look forward to working with you again!

Best regards,

${company}
Billing & Accounts Dept`;
    }

    setEmailSubject(subject);
    setEmailBody(body);
    setEmailRecipient(contactEmail || selectedClient?.email || 'client@example.com');
  };

  const handleSaveAction = (status: InvoiceStatus) => {
    const selectedClient = clients.find(c => c.id === selectedClientId);
    
    // Check if client notification checkbox is active, intercept with customizable pre-filled email modal
    if (notifyClient && !showEmailModal) {
      generateEmailTemplate(status);
      setShowEmailModal(true);
      return;
    }

    onSaveInvoice({
      id: invoiceNumber,
      clientName: selectedClient ? selectedClient.name : 'Unknown Client',
      clientEmail: contactEmail || 'client@example.com',
      billingAddress: billingAddress || '',
      amount: totalAmountDue,
      status: status,
      date: issueDate,
      dueDate: dueDate,
      issueDate: issueDate,
      items: lineItems,
      notes: notes,
      terms: terms,
      showTax,
      taxRate: taxRate,
      taxAmount: taxAmount,
      discount: discount,
      currency: currency
    });
  };

  const handleConfirmSendEmail = () => {
    setEmailSuccessToast(true);
    setTimeout(() => {
      setEmailSuccessToast(false);
      setShowEmailModal(false);
      
      const selectedClient = clients.find(c => c.id === selectedClientId);
      onSaveInvoice({
        id: invoiceNumber,
        clientName: selectedClient ? selectedClient.name : 'Unknown Client',
        clientEmail: emailRecipient || contactEmail || 'client@example.com',
        billingAddress: billingAddress || '',
        amount: totalAmountDue,
        status: invoiceStatus,
        date: issueDate,
        dueDate: dueDate,
        issueDate: issueDate,
        items: lineItems,
        notes: notes,
        terms: terms,
        showTax,
      taxRate: taxRate,
        taxAmount: taxAmount,
        discount: discount,
        currency: currency
      });
    }, 1800);
  };

  return (
    <div className="page-view document-editor space-y-lg animate-fade-in font-sans">
      {/* Top action header bar */}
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
              {isDuplicate ? `Duplicate Invoice` : isEditing ? `Edit Invoice ${invoiceNumber}` : 'Create New Invoice'}
            </h2>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold ${
                invoiceStatus === 'PAID' ? 'bg-tertiary-container/20 text-on-tertiary-container border border-tertiary-container/30' :
                invoiceStatus === 'PENDING' ? 'bg-secondary-container text-on-secondary-container border border-outline-variant' :
                invoiceStatus === 'OVERDUE' ? 'bg-error-container text-error border border-error/20' :
                'bg-surface-container-high text-secondary border-outline-variant'
              }`}>
                <FileText className="w-3.5 h-3.5" /> {invoiceStatus}
              </span>
              <span className="text-secondary italic">Standard billing sheet active</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-secondary cursor-pointer">
            <input type="checkbox" checked={showTax} onChange={event => setShowTax(event.target.checked)} className="h-4 w-4 accent-primary" />
            Show tax
          </label>
          <button 
            onClick={() => {
              setInvoiceStatus('DRAFT');
              handleSaveAction('DRAFT');
            }}
            className="px-5 py-2.5 bg-surface text-secondary border border-outline-variant rounded-lg font-semibold hover:bg-surface-container-low hover:text-on-surface transition-all text-sm"
          >
            Save as Draft
          </button>
          <button 
            onClick={() => setPreviewMode(!previewMode)}
            className={`px-5 py-2.5 rounded-lg font-semibold transition-all text-sm flex items-center gap-2 border ${
              previewMode
                ? 'bg-primary text-white border-primary shadow-sm'
                : 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/15'
            }`}
          >
            <Eye className="w-4 h-4" /> {previewMode ? 'Edit Mode' : 'Preview'}
          </button>
          {previewMode && (
            <>
              <button 
                onClick={() => window.print()}
                className="px-5 py-2.5 bg-surface text-secondary border border-outline-variant rounded-lg font-semibold hover:bg-surface-container-low hover:text-on-surface transition-all text-sm flex items-center gap-2 shadow-sm"
                title="Print Invoice"
              >
                <Printer className="w-4 h-4" /> Print
              </button>
              <button 
                onClick={handleExportPDF}
                className="px-5 py-2.5 bg-surface text-secondary border border-outline-variant rounded-lg font-semibold hover:bg-surface-container-low hover:text-on-surface transition-all text-sm flex items-center gap-2"
                title="Export as PDF"
              >
                <FileDown className="w-4 h-4" /> Export PDF
              </button>
              <button
                onClick={handleSendTelegramPDF}
                disabled={isSendingTelegram}
                className="px-5 py-2.5 bg-primary/10 text-primary border border-primary/25 rounded-lg font-semibold hover:bg-primary/15 transition-all text-sm flex items-center gap-2 disabled:opacity-60"
                title="Send PDF to Telegram"
              >
                <Send className="w-4 h-4" /> {isSendingTelegram ? 'Sending...' : 'Telegram PDF'}
              </button>
            </>
          )}
          <button 
            onClick={() => handleSaveAction(invoiceStatus)}
            className="px-6 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-lg font-semibold shadow-sm transition-all text-sm flex items-center gap-2"
          >
            <Send className="w-4 h-4" /> {isEditing ? 'Save changes' : 'Send Invoice'}
          </button>
        </div>
      </div>
      {telegramStatus && (
        <div className="print:hidden rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-secondary">
          {telegramStatus}
        </div>
      )}

      {/* Invoice Status & Notification Control Bar (Visible in Editor/Preview, hidden in Print) */}
      <div className="bg-surface-container-low rounded-2xl border border-outline-variant p-lg flex flex-col md:flex-row md:items-center justify-between gap-md print:hidden shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-lg">
          {/* Status Change Selector */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-secondary uppercase tracking-wider select-none">Invoice Status:</span>
            <div className="relative">
              <select
                value={invoiceStatus}
                onChange={(e) => {
                  const newStatus = e.target.value as InvoiceStatus;
                  if (newStatus === 'PAID' && invoiceStatus !== 'PAID') {
                    const paidDate = getLocalDate();
                    setIssueDate(paidDate);
                    setDueDate(paidDate);
                  }
                  setInvoiceStatus(newStatus);
                  if (notifyClient) {
                    generateEmailTemplate(newStatus);
                  }
                }}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 cursor-pointer transition-all border ${
                  invoiceStatus === 'PAID' ? 'bg-tertiary-container/20 text-on-tertiary-container border-tertiary-container/30' :
                  invoiceStatus === 'PENDING' ? 'bg-secondary-container text-on-secondary-container border-outline-variant' :
                  invoiceStatus === 'OVERDUE' ? 'bg-error-container text-error border-error/20' :
                  'bg-surface-container-high text-secondary border-outline-variant'
                }`}
              >
                <option value="DRAFT">Draft</option>
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="OVERDUE">Overdue</option>
              </select>
            </div>
          </div>

          {/* Notify Client Checkbox */}
          <label className="flex items-center gap-3 cursor-pointer select-none py-1 group">
            <div className="relative flex items-center justify-center">
              <input
                type="checkbox"
                checked={notifyClient}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setNotifyClient(checked);
                  if (checked) {
                    generateEmailTemplate(invoiceStatus);
                  }
                }}
                className="w-5 h-5 text-primary border-outline-variant rounded-lg focus:ring-primary focus:ring-offset-1 accent-primary cursor-pointer transition-all"
              />
            </div>
            <div>
              <span className="text-xs font-bold text-on-surface group-hover:text-primary transition-colors">Notify Client via Email</span>
              <p className="text-[10px] text-secondary">Send pre-filled email summary upon saving status changes.</p>
            </div>
          </label>
        </div>

        {/* Email Preview trigger */}
        {notifyClient && (
          <button
            type="button"
            onClick={() => {
              generateEmailTemplate(invoiceStatus);
              setShowEmailModal(true);
            }}
            className="px-4 py-2 bg-primary/10 hover:bg-primary/15 text-primary rounded-xl font-sans text-xs font-bold transition-all flex items-center gap-1.5 border border-primary/20 animate-fade-in self-start md:self-auto"
          >
            <Mail className="w-3.5 h-3.5" /> Customize Email Summary
          </button>
        )}
      </div>

      {previewMode ? (
        /* Preview Panel */
        <div id="invoice-print-area" className={`invoice-print-card ${lineItems.length > 5 ? 'invoice-print-card--compact' : ''} bg-white rounded-xl border border-outline-variant shadow-md p-12 max-w-4xl mx-auto space-y-xl animate-fade-in`}>
          <div className="flex justify-between items-start border-b border-outline-variant/60 pb-lg">
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="w-20 h-20 flex items-center justify-center overflow-hidden">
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
              <h1 className="text-sm font-bold font-display text-primary whitespace-nowrap">{settings.companyName}</h1>
            </div>
            <div className="text-right">
              <h2 className="text-2xl font-bold font-display text-primary mb-1">INVOICE</h2>
              <span className="invoice-reference text-lg font-bold font-mono text-secondary block">{invoiceNumber}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-lg">
            <div>
              <span className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">Billed To</span>
              <h4 className="text-base font-bold text-on-surface">{clients.find(c => c.id === selectedClientId)?.name || 'Unspecified Client'}</h4>
              <p className="text-xs text-secondary mt-1.5 leading-relaxed whitespace-pre-line">{billingAddress}</p>
              <p className="text-xs text-primary font-semibold mt-1.5">{contactEmail}</p>
            </div>

            <div className="text-right space-y-1">
              <div>
                <span className="text-xs text-outline font-bold uppercase tracking-wider">Date of Issue:</span>
                <span className="text-xs text-on-surface font-semibold ml-2">{formatDisplayDate(issueDate)}</span>
              </div>
              <div>
                <span className="text-xs text-outline font-bold uppercase tracking-wider">Due Date:</span>
                <span className="text-xs text-on-surface font-semibold ml-2">{formatDisplayDate(dueDate)}</span>
              </div>
              <div>
                <span className="text-xs text-outline font-bold uppercase tracking-wider">BALANCE DUE:</span>
                <span className="text-xs text-on-surface font-semibold ml-2">
                  {formatInvoiceMoney(invoiceStatus === 'PAID' ? 0 : totalAmountDue)}
                </span>
                {invoiceStatus === 'PAID' && (
                  <div className="mt-2 flex justify-end">
                    <span className="invoice-status-badge invoice-status-badge--paid">
                      <FileText className="w-3.5 h-3.5" />
                      PAID
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Line items list (Preview) */}
          <table className="w-full text-left border-collapse my-lg font-sans">
            <thead>
              <tr className="document-items-header bg-surface-container-low text-secondary font-bold text-xs uppercase tracking-wider border-b border-outline-variant">
                <th className="px-md py-3 w-1/2">Item & Description</th>
                <th className="px-md py-3 text-center">Qty</th>
                <th className="px-md py-3 text-right">Rate</th>
                <th className="px-md py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {lineItems.map((item, idx) => (
                <tr key={idx} className="text-sm">
                  <td className="px-md py-4">
                    <span className="font-bold text-on-surface block">{item.description.split('\n')[0] || 'Line Item'}</span>
                    <span className="text-xs text-secondary mt-1 block leading-relaxed">{item.description.split('\n').slice(1).join('\n') || ''}</span>
                  </td>
                  <td className="px-md py-4 text-center font-mono text-secondary">{item.qty}</td>
                  <td className="px-md py-4 text-right font-mono text-secondary">{formatInvoiceMoney(item.rate)}</td>
                  <td className="px-md py-4 text-right font-mono font-bold text-on-surface">{formatInvoiceMoney(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom Totals & Notes */}
          <div className="document-after-items grid grid-cols-1 md:grid-cols-2 gap-lg pt-lg border-t border-outline-variant">
            <div className="space-y-md">
              <div>
                <span className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">Notes</span>
                <NotesText text={notes} className="text-xs text-secondary" />
              </div>
              <div>
                <span className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">Terms & Conditions</span>
                <p className="text-xs text-secondary/80 leading-relaxed italic">{terms}</p>
              </div>
            </div>

            <div className="invoice-totals-card bg-surface-container-low p-6 rounded-xl border border-outline-variant space-y-3 font-sans">
              <div className="flex justify-between items-center text-secondary text-sm">
                <span>Subtotal</span>
                <span className="font-mono font-medium">{formatInvoiceMoney(subtotal)}</span>
              </div>
              {showTax && (<div className="flex justify-between items-center text-secondary text-sm">
                <span>Tax ({taxRate}%)</span>
                <span className="font-mono font-medium">{formatInvoiceMoney(taxAmount)}</span>
              </div>)}
              <div className={`flex justify-between items-center text-sm ${discount > 0 ? 'text-error' : 'text-on-surface'}`}>
                <span>Discount</span>
                <span className="font-mono font-medium">{discount > 0 ? '-' : ''}{formatInvoiceMoney(discount)}</span>
              </div>
              <div className="border-t border-outline-variant pt-3 flex justify-between items-end">
                <div>
                  <span className="font-bold text-primary block text-sm">Total Amount Due</span>
                  <span className="invoice-currency-code text-[10px] text-secondary tracking-widest font-bold">{currencyCode}</span>
                </div>
                <span className="text-2xl font-bold font-display text-primary-container">{formatInvoiceMoney(totalAmountDue)}</span>
              </div>
            </div>
          </div>

          <div className="invoice-payment-footer grid grid-cols-1 md:grid-cols-2 gap-xl pt-2xl mt-8">
            <div className="flex flex-col items-start gap-2 text-left">
              {settings.paymentQrUrl && (
                <img
                  src={settings.paymentQrUrl}
                  alt="Payment QR code"
                  className={`${lineItems.length > 5 ? 'h-20' : 'h-32'} max-w-full object-contain payment-qr-image`}
                />
              )}
              {settings.paymentLink && (
                <p className="max-w-full break-all text-xs text-secondary">
                  Link Pay: {settings.paymentLink}
                </p>
              )}
            </div>
            <div className="flex flex-col justify-start gap-2 pt-8 text-center">
              {settings.signatureUrl && (
                <img
                  src={settings.signatureUrl}
                  alt="Authorized signature"
                  className="h-12 max-w-full object-contain mx-auto"
                />
              )}
              <div className="w-4/5 mx-auto border-t border-outline"></div>
              <p className="text-center text-xs font-bold text-on-surface tracking-wider">Authorized Signature</p>
              <p className="text-center text-xs font-semibold text-on-surface">{formatDisplayDate(issueDate)}</p>
            </div>
          </div>
        </div>
      ) : (
        /* Editor Panel */
        <div className="bg-white rounded-xl border border-outline-variant shadow-sm overflow-hidden p-2xl">
          {/* Row 1: Client and Invoice Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2xl mb-2xl">
            {/* Client Info Card */}
            <section className="space-y-md relative">
              <div className="flex items-center justify-between">
                <label className="font-sans font-bold text-xs text-primary uppercase tracking-wider">Client Information</label>
                <button 
                  onClick={() => setShowQuickAddClient(!showQuickAddClient)}
                  className="text-primary-container text-xs font-bold hover:underline flex items-center gap-1"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> Add New Client
                </button>
              </div>

              {showQuickAddClient ? (
                /* Inline quick client form */
                <form onSubmit={handleQuickAddClientSubmit} className="p-4 bg-surface border border-outline-variant rounded-lg space-y-3 animate-slide-in">
                  <h4 className="text-xs font-bold text-primary mb-1">Quick Add Client</h4>
                  <input 
                    type="text" 
                    required
                    placeholder="Company Name"
                    value={quickClientName}
                    onChange={(e) => setQuickClientName(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none bg-white"
                  />
                  <input 
                    type="email" 
                    required
                    placeholder="Contact Email"
                    value={quickClientEmail}
                    onChange={(e) => setQuickClientEmail(e.target.value)}
                    className="w-full border border-outline-variant rounded-lg p-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none bg-white"
                  />
                  <textarea 
                    required
                    placeholder="Billing Address"
                    value={quickClientAddress}
                    onChange={(e) => setQuickClientAddress(e.target.value)}
                    rows={2}
                    className="w-full border border-outline-variant rounded-lg p-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none bg-white resize-none"
                  />
                  <div className="flex gap-2 justify-end">
                    <button 
                      type="button" 
                      onClick={() => setShowQuickAddClient(false)}
                      className="px-2.5 py-1 text-xs border border-outline-variant rounded-md hover:bg-surface-container"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      className="px-3 py-1 text-xs bg-primary text-white rounded-md hover:opacity-90"
                    >
                      Save Client
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3 animate-fade-in">
                  <select 
                    value={selectedClientId}
                    onChange={(e) => handleClientChange(e.target.value)}
                    className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none bg-white cursor-pointer"
                  >
                    <option value="" disabled>Select an existing client</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>

                  <div className="grid grid-cols-1 gap-2.5">
                    <textarea 
                      placeholder="Billing Address"
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                      rows={3}
                      className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none resize-none"
                    />
                    <input 
                      type="email" 
                      placeholder="Contact Email (client@example.com)"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Invoice parameters */}
            <section className="space-y-md">
              <label className="font-sans font-bold text-xs text-primary uppercase tracking-wider block">Invoice Details</label>
              
              <div className="grid grid-cols-2 gap-md font-sans">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Invoice Number</span>
                  <input 
                    type="text" 
                    readOnly 
                    value={invoiceNumber}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-3 text-sm font-semibold font-mono text-outline cursor-not-allowed outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Currency</span>
                  <select 
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none bg-white cursor-pointer"
                  >
                    {CURRENCY_OPTIONS.map(option => (
                      <option key={option.code} value={option.value}>
                        {getCurrencySelectLabel(option)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Issue Date</span>
                  <input 
                    type="date" 
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-secondary">Due Date</span>
                  <input 
                    type="date" 
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Row 2: Line Items */}
          <section className="mb-2xl font-sans">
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
                <tbody id="lineItems">
                  {lineItems.map((item, idx) => (
                    <tr key={item.id} className="border-b border-outline-variant/60 group hover:bg-surface-container-low/20 transition-all text-sm">
                      <td className="p-3 align-top">
                        <select
                          value={item.productId || ''}
                          onChange={(e) => handleSelectProduct(item.id, e.target.value)}
                          className="mb-2 w-full bg-surface border border-outline-variant rounded-lg px-2.5 py-2 text-xs font-semibold text-secondary focus:ring-2 focus:ring-primary focus:outline-none cursor-pointer"
                        >
                          <option value="">Custom item</option>
                          {products.map(product => (
                            <option key={product.id} value={product.id} disabled={product.trackInventory !== false && product.stockQuantity <= 0 && item.productId !== product.id}>
                              {product.name} ({formatInvoiceMoney(product.unitPrice)}) — {product.stockQuantity} in stock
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
                          onChange={(e) => handleUpdateLineItem(item.id, 'qty', parseInt(e.target.value) || 0)}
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
                            onChange={(e) => handleUpdateLineItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                            className="w-full bg-surface border border-outline-variant rounded-lg py-2 pl-6 pr-2 font-mono text-right text-sm focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      </td>

                      <td className="p-3 align-top text-right font-semibold font-mono text-on-surface text-sm">
                        {formatInvoiceMoney(item.amount)}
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

          {/* Row 3: Totals & Summary block */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2xl font-sans pt-lg border-t border-outline-variant/50">
            {/* Notes Section */}
            <div className="space-y-lg">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-primary uppercase tracking-wider">Notes</label>
                <textarea 
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Thank you for your business!"
                  rows={3}
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-primary uppercase tracking-wider">Terms & Conditions</label>
                <textarea 
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  placeholder="Payment parameters..."
                  rows={2}
                  className="w-full bg-surface border border-outline-variant rounded-lg p-3 text-xs italic focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Calculations summaries Box */}
            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant space-y-4">
              <div className="flex justify-between items-center text-secondary text-sm">
                <span>Subtotal</span>
                <span className="font-mono font-medium">{formatInvoiceMoney(subtotal)}</span>
              </div>

              <div className="flex justify-between items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-secondary">Tax Percentage</span>
                  <div className="flex items-center border border-outline-variant rounded bg-white overflow-hidden text-xs">
                    <input 
                      type="number" 
                      value={taxRate}
                      onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                      className="w-10 text-center py-1 border-none outline-none focus:ring-0 text-xs"
                    />
                    <span className="px-1.5 py-1 text-secondary border-l border-outline-variant bg-surface-container font-semibold">%</span>
                  </div>
                </div>
                <span className="text-secondary font-mono text-sm">{formatInvoiceMoney(taxAmount)}</span>
              </div>

              <div className="flex justify-between items-center text-secondary text-sm">
                <span>Discount Deduction</span>
                {showDiscountInput ? (
                  <div className="flex items-center border border-outline-variant rounded bg-white overflow-hidden text-xs">
                    <span className="px-1.5 py-1 text-secondary border-r border-outline-variant bg-surface-container font-semibold">{currencySymbol}</span>
                    <input 
                      type="number" 
                      value={discount}
                      onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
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
                  <span className="text-primary font-bold block text-sm">Total Amount Due</span>
                  <span className="text-[10px] text-secondary uppercase tracking-widest font-bold">{currencyCode}</span>
                </div>
                <span className="text-3xl font-bold font-display text-primary-container tabular-nums">{formatInvoiceMoney(totalAmountDue)}</span>
              </div>

              {/* Progress Indicator */}
              <div className="pt-md border-t border-outline-variant/40">
                <div className="w-full bg-surface-variant rounded-full h-1.5 relative overflow-hidden">
                  <div className="absolute inset-0 bg-on-tertiary-container w-[70%]"></div>
                </div>
                <p className="text-[10px] text-secondary mt-2 text-center">Invoice value represents ~70% of the project's allocated budget limit.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pre-filled Email Notification Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="email-modal-panel bg-white rounded-3xl border border-outline-variant shadow-2xl overflow-hidden flex flex-col animate-slide-in text-left">
            {/* Header */}
            <div className="bg-primary/5 px-6 py-5 border-b border-outline-variant flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-primary/10 rounded-2xl text-primary">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-primary font-display">Client Email Summary</h3>
                  <p className="text-xs text-secondary mt-0.5 font-sans">Review and customize the pre-filled notification email</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="p-1.5 border border-outline-variant rounded-xl hover:bg-surface-container transition-all"
              >
                <span className="sr-only">Close</span>
                <svg className="w-4 h-4 text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Email form body */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {/* Recipient */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider font-sans">Recipient Email (To)</label>
                <input
                  type="email"
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full bg-surface border border-outline-variant rounded-xl p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none font-medium font-sans text-primary"
                />
              </div>

              {/* Subject */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider font-sans">Subject Line</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Invoice notification"
                  className="w-full bg-surface border border-outline-variant rounded-xl p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none font-semibold font-sans text-primary"
                />
              </div>

              {/* Body */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider font-sans">Message Content</label>
                  <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded font-sans">Pre-filled template</span>
                </div>
                <textarea
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  rows={10}
                  className="w-full bg-surface border border-outline-variant rounded-xl p-3.5 text-xs focus:ring-2 focus:ring-primary focus:outline-none leading-relaxed font-mono whitespace-pre-wrap resize-y min-h-[180px] text-primary"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="bg-surface-container-low px-6 py-4 border-t border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-md">
              <div className="flex items-center gap-1.5 text-xs text-secondary font-sans">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                <span>Active status: <strong className="text-primary">{invoiceStatus}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmailModal(false)}
                  className="px-4 py-2 text-xs font-bold text-secondary hover:underline font-sans"
                >
                  Cancel & Edit Invoice
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSendEmail}
                  disabled={emailSuccessToast}
                  className="px-5 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-lg font-semibold text-xs transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 font-sans cursor-pointer"
                >
                  {emailSuccessToast ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" /> Send Summary & Save Invoice
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Email Dispatched Toast Alert */}
      {emailSuccessToast && (
        <div className="fixed bottom-6 right-6 bg-primary text-white px-5 py-4 rounded-2xl shadow-2xl flex items-center gap-3 border border-primary/20 z-50 animate-bounce">
          <div className="p-1.5 bg-white/20 rounded-lg">
            <Check className="w-4 h-4 text-white" />
          </div>
          <div className="text-left font-sans">
            <h4 className="text-xs font-bold">Client Notification Sent!</h4>
            <p className="text-[10px] text-white/80 mt-0.5">Pre-filled billing summary was successfully emailed to {emailRecipient}</p>
          </div>
        </div>
      )}
    </div>
  );
}
