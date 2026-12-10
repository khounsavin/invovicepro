import { cloudConfigured, readCloudField, writeCloudField } from './cloud/storage';
import { Invoice, Client, Product, Quotation, WorkspaceSettings } from './types';
import { getCurrencyLocale, normalizeCurrencyValue } from './utils/currency';

const normalizeTheme = (theme: unknown): WorkspaceSettings['theme'] => {
  return theme === 'frosted-dark' ? 'frosted-dark' : 'frosted-light';
};

declare const __LOCAL_RECOVERED_DATA__: {
  source: string;
  invoices: Invoice[];
  quotations: Quotation[];
  clients: Client[];
  products: Product[];
  legacyArchive: unknown;
} | null;
const recoveredData = __LOCAL_RECOVERED_DATA__;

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

const loadCollection = <T extends { id: string }>(
  key: string,
  fallback: T[]
): T[] => {
  if (cloudConfigured) {
    const name = key.replace('invoice_pro_', '') as 'invoices' | 'quotations' | 'clients' | 'products';
    return readCloudField(name) as unknown as T[];
  }
  if (recoveredData) {
    const importKey = `invoice_pro_import_${recoveredData.source}_${key}`;
    if (!localStorage.getItem(importKey)) {
      const collectionName = key.replace('invoice_pro_', '') as 'clients' | 'products' | 'invoices' | 'quotations';
      const imported = recoveredData[collectionName] as unknown as T[];
      const stored = localStorage.getItem(key);
      const existing = stored ? JSON.parse(stored) : [];
      if (!Array.isArray(existing)) throw new Error(`Invalid stored collection: ${key}`);
      const merged = new Map(existing.map(record => [record.id, record]));
      imported.forEach(record => merged.set(record.id, record));
      localStorage.setItem(key, JSON.stringify([...merged.values()]));
      localStorage.setItem('invoice_pro_legacy_archive', JSON.stringify(recoveredData.legacyArchive));
      localStorage.setItem(importKey, 'true');
    }
  }
  const data = localStorage.getItem(key);
  if (!data) return fallback;

  try {
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return fallback;

    return parsed;
  } catch {
    return fallback;
  }
};

// Local storage helper functions
export function loadInvoices(): Invoice[] {
  return loadCollection('invoice_pro_invoices', INITIAL_INVOICES);
}

export function saveInvoices(invoices: Invoice[]) {
  if (cloudConfigured) { writeCloudField('invoices', invoices); return; }
  localStorage.setItem('invoice_pro_invoices', JSON.stringify(invoices));
}

export function loadQuotations(): Quotation[] {
  return loadCollection('invoice_pro_quotations', INITIAL_QUOTATIONS);
}

export function saveQuotations(quotations: Quotation[]) {
  if (cloudConfigured) { writeCloudField('quotations', quotations); return; }
  localStorage.setItem('invoice_pro_quotations', JSON.stringify(quotations));
}

export function loadClients(): Client[] {
  return loadCollection('invoice_pro_clients', INITIAL_CLIENTS);
}

export function saveClients(clients: Client[]) {
  if (cloudConfigured) { writeCloudField('clients', clients); return; }
  localStorage.setItem('invoice_pro_clients', JSON.stringify(clients));
}

export function loadProducts(): Product[] {
  return loadCollection<Product>('invoice_pro_products', INITIAL_PRODUCTS).map(product => ({
    ...product,
    stockQuantity: Number.isFinite(product.stockQuantity)
      ? product.stockQuantity
      : product.status === 'Out of Stock' ? 0 : product.status === 'Low Stock' ? 5 : 100,
    lowStockThreshold: Number.isFinite(product.lowStockThreshold) ? product.lowStockThreshold : 5
  }));
}

export function saveProducts(products: Product[]) {
  if (cloudConfigured) { writeCloudField('products', products); return; }
  localStorage.setItem('invoice_pro_products', JSON.stringify(products));
}

export function loadSettings(): WorkspaceSettings {
  const data = cloudConfigured ? JSON.stringify(readCloudField('settings')) : localStorage.getItem('invoice_pro_settings');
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
  if (cloudConfigured) { writeCloudField('settings', settings); return; }
  const currency = normalizeCurrencyValue(settings.currency);
  localStorage.setItem('invoice_pro_settings', JSON.stringify({
    ...settings,
    currency,
    currencyLocale: settings.currencyLocale || getCurrencyLocale(currency),
    theme: normalizeTheme(settings.theme)
  }));
}

export function loadLegacyArchive(): unknown {
  return cloudConfigured ? readCloudField('legacyArchive') : JSON.parse(localStorage.getItem('invoice_pro_legacy_archive') || 'null');
}
export function saveLegacyArchive(value: unknown) {
  if (cloudConfigured) writeCloudField('legacyArchive', value);
  else localStorage.setItem('invoice_pro_legacy_archive', JSON.stringify(value));
}
export function loadCategories(): string[] {
  if (cloudConfigured) return readCloudField('categories');
  try { const values = JSON.parse(localStorage.getItem('invoice-pro-product-categories') || '[]'); return Array.isArray(values) ? values.filter(value => typeof value === 'string') : []; } catch { return []; }
}
export function saveCategories(values: string[]) {
  if (cloudConfigured) writeCloudField('categories', values);
  else localStorage.setItem('invoice-pro-product-categories', JSON.stringify(values));
}
