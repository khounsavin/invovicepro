export type InvoiceStatus = 'PAID' | 'PENDING' | 'OVERDUE' | 'DRAFT';
export type QuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';

export interface LineItem {
  id: string;
  productId?: string;
  description: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface Invoice {
  sourceQuotationId?: string;
  id: string;
  clientName: string;
  clientEmail: string;
  billingAddress: string;
  amount: number;
  status: InvoiceStatus;
  date: string; // Issue Date formatted
  dueDate: string;
  issueDate: string;
  items: LineItem[];
  notes: string;
  terms: string;
  showTax?: boolean;
  taxRate: number;
  taxAmount: number;
  discount: number;
  currency: string;
}

export interface Quotation {
  id: string;
  clientName: string;
  clientEmail: string;
  billingAddress: string;
  amount: number;
  status: QuotationStatus;
  quoteDate: string;
  validUntil: string;
  items: LineItem[];
  notes: string;
  terms: string;
  showTax?: boolean;
  taxRate: number;
  taxAmount: number;
  discount: number;
  currency: string;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  address: string;
  initials: string;
  phone?: string;
  gradient?: string;
}

export type ProductStatus = 'Active' | 'In Stock' | 'Out of Stock' | 'Low Stock';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unitPrice: number;
  trackInventory?: boolean;
  stockQuantity: number;
  lowStockThreshold: number;
  status: ProductStatus;
  description?: string;
  icon?: string;
  imageUrl?: string;
}

export interface WorkspaceSettings {
  companyName: string;
  timezone: string;
  currency: string;
  currencyLocale?: string;
  defaultTaxRate: number;
  lateFeePercentage: number;
  paymentTerms: string;
  twoFactorEnabled: boolean;
  logoUrl?: string;
  signatureUrl?: string;
  paymentQrUrl?: string;
  paymentLink?: string;
  theme?: 'frosted-light' | 'frosted-dark';
  useAutoIncrementingInvoiceNumbers?: boolean;
  invoiceNumberPrefix?: string;
  nextInvoiceNumber?: number;
  invoiceNumberPadding?: number;
  useAutoIncrementingQuotationNumbers?: boolean;
  quotationNumberPrefix?: string;
  nextQuotationNumber?: number;
  quotationNumberPadding?: number;
  telegramBotToken?: string;
  telegramChatId?: string;
  defaultInvoiceNotes?: string;
  defaultInvoiceTerms?: string;
  defaultQuotationNotes?: string;
  defaultQuotationTerms?: string;
  adminUsername?: string;
  adminDisplayName?: string;
  adminRole?: string;
}
