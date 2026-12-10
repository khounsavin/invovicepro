import { Invoice, Quotation, WorkspaceSettings } from '../types';

export function quotationToInvoice(quotation: Quotation, settings: WorkspaceSettings, invoices: Invoice[], now = new Date()): Invoice {
  if (quotation.status !== 'ACCEPTED') throw new Error('Confirm the quotation before converting it.');
  let sequence = settings.nextInvoiceNumber ?? 1001;
  const prefix = settings.invoiceNumberPrefix ?? 'INV-';
  const padding = settings.invoiceNumberPadding ?? 4;
  let id = settings.useAutoIncrementingInvoiceNumbers
    ? `${prefix}${String(sequence).padStart(padding, '0')}`
    : `INV-${crypto.randomUUID()}`;
  while (invoices.some(invoice => invoice.id === id)) {
    id = `${prefix}${String(++sequence).padStart(padding, '0')}`;
  }
  const issueDate = now.toISOString().split('T')[0];
  const due = new Date(now);
  due.setDate(due.getDate() + 30);
  return {
    id, sourceQuotationId: quotation.id, status: 'DRAFT', date: issueDate, issueDate,
    dueDate: due.toISOString().split('T')[0],
    clientName: quotation.clientName, clientEmail: quotation.clientEmail,
    billingAddress: quotation.billingAddress, amount: quotation.amount,
    items: quotation.items.map(item => ({ ...item })),
    notes: settings.defaultInvoiceNotes ?? '', terms: settings.defaultInvoiceTerms ?? '',
    showTax: quotation.showTax !== false, taxRate: quotation.taxRate, taxAmount: quotation.taxAmount, discount: quotation.discount, currency: quotation.currency
  };
}
