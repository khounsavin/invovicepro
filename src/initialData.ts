import { Invoice, Client, Product, Quotation, WorkspaceSettings } from './types';
import { getCurrencyLocale, normalizeCurrencyValue } from './utils/currency';

const normalizeTheme = (theme: unknown): WorkspaceSettings['theme'] => {
  return theme === 'frosted-dark' ? 'frosted-dark' : 'frosted-light';
};

const DEMO_CLIENT_IDS = new Set(['c-1', 'c-2', 'c-3', 'c-4', 'c-5', 'c-6']);
const DEMO_PRODUCT_IDS = new Set(['p-1', 'p-2', 'p-3', 'p-4', 'p-5', 'p-6']);
const DEMO_INVOICE_IDS = new Set(['INV-9402', 'INV-9398', 'INV-9395', 'INV-9391', 'INV-9388']);
const DEMO_QUOTATION_IDS = new Set(['QUO-2101']);

export const INITIAL_CLIENTS: Client[] = [];
export const INITIAL_PRODUCTS: Product[] = [];
export const INITIAL_INVOICES: Invoice[] = [];
export const INITIAL_QUOTATIONS: Quotation[] = [];

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  companyName: 'Your Company',
  timezone: '(GMT-05:00) Eastern Time',
  currency: 'USD - US Dollar',
  currencyLocale: 'en-US',
  defaultTaxRate: 15.00,
  lateFeePercentage: 2.50,
  paymentTerms: 'Net 30 (Due in 30 days)',
  twoFactorEnabled: false,
  theme: 'frosted-light',
  useAutoIncrementingInvoiceNumbers: true,
  invoiceNumberPrefix: 'INV-',
  nextInvoiceNumber: 1001,
  invoiceNumberPadding: 4,
  useAutoIncrementingQuotationNumbers: true,
  quotationNumberPrefix: 'QUO-',
  nextQuotationNumber: 1001,
  quotationNumberPadding: 4,
  telegramBotToken: '',
  telegramChatId: '',
  defaultInvoiceNotes: 'Thank you for your business!',
  defaultInvoiceTerms: 'Payment is due within 30 days. Late payments may be subject to a 1.5% monthly interest fee.',
  defaultQuotationNotes: 'We appreciate the opportunity to provide this quotation.',
  defaultQuotationTerms: 'Quotation is valid until the listed expiration date. Scope changes may require a revised quotation.',
  adminUsername: 'admin',
  adminDisplayName: 'Alex Peterson',
  adminRole: 'Workspace Admin'
};

const removeDemoRecords = <T extends { id: string }>(records: T[], demoIds: Set<string>) => {
  return records.filter(record => !demoIds.has(record.id));
};

const loadCollection = <T extends { id: string }>(
  key: string,
  fallback: T[],
  demoIds: Set<string>
): T[] => {
  const data = localStorage.getItem(key);
  if (!data) return fallback;

  try {
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return fallback;

    const cleaned = removeDemoRecords(parsed, demoIds);
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(key, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return fallback;
  }
};

// Local storage helper functions
export function loadInvoices(): Invoice[] {
  return loadCollection('invoice_pro_invoices', INITIAL_INVOICES, DEMO_INVOICE_IDS);
}

export function saveInvoices(invoices: Invoice[]) {
  localStorage.setItem('invoice_pro_invoices', JSON.stringify(invoices));
}

export function loadQuotations(): Quotation[] {
  return loadCollection('invoice_pro_quotations', INITIAL_QUOTATIONS, DEMO_QUOTATION_IDS);
}

export function saveQuotations(quotations: Quotation[]) {
  localStorage.setItem('invoice_pro_quotations', JSON.stringify(quotations));
}

export function loadClients(): Client[] {
  return loadCollection('invoice_pro_clients', INITIAL_CLIENTS, DEMO_CLIENT_IDS);
}

export function saveClients(clients: Client[]) {
  localStorage.setItem('invoice_pro_clients', JSON.stringify(clients));
}

export function loadProducts(): Product[] {
  return loadCollection<Product>('invoice_pro_products', INITIAL_PRODUCTS, DEMO_PRODUCT_IDS).map(product => ({
    ...product,
    stockQuantity: Number.isFinite(product.stockQuantity)
      ? product.stockQuantity
      : product.status === 'Out of Stock' ? 0 : product.status === 'Low Stock' ? 5 : 100,
    lowStockThreshold: Number.isFinite(product.lowStockThreshold) ? product.lowStockThreshold : 5
  }));
}

export function saveProducts(products: Product[]) {
  localStorage.setItem('invoice_pro_products', JSON.stringify(products));
}

export function loadSettings(): WorkspaceSettings {
  const data = localStorage.getItem('invoice_pro_settings');
  if (data) {
    try {
      const parsed = JSON.parse(data);
      const currency = normalizeCurrencyValue(parsed.currency || DEFAULT_SETTINGS.currency);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        currency,
        currencyLocale: parsed.currencyLocale || getCurrencyLocale(currency),
        theme: normalizeTheme(parsed.theme)
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }
  return DEFAULT_SETTINGS;
}

export function saveSettings(settings: WorkspaceSettings) {
  const currency = normalizeCurrencyValue(settings.currency);
  localStorage.setItem('invoice_pro_settings', JSON.stringify({
    ...settings,
    currency,
    currencyLocale: settings.currencyLocale || getCurrencyLocale(currency),
    theme: normalizeTheme(settings.theme)
  }));
}
