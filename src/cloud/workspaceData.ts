import type { Invoice, Quotation, Client, Product, WorkspaceSettings } from '../types';

export interface WorkspaceData {
  invoices: Invoice[];
  quotations: Quotation[];
  clients: Client[];
  products: Product[];
  settings: Partial<WorkspaceSettings>;
  categories: string[];
  legacyArchive: unknown;
}
export const emptyWorkspace = (): WorkspaceData => ({ invoices: [], quotations: [], clients: [], products: [], settings: {}, categories: [], legacyArchive: null });
export function normalizeWorkspace(value: unknown): WorkspaceData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The workspace data is invalid.');
  const input = value as Record<string, unknown>;
  const result = emptyWorkspace();
  for (const key of ['invoices', 'quotations', 'clients', 'products'] as const) {
    if (input[key] !== undefined && (!Array.isArray(input[key]) || (input[key] as unknown[]).some(row => !row || typeof row !== 'object' || typeof (row as any).id !== 'string'))) {
      throw new Error(`Invalid ${key} data.`);
    }
    (result as any)[key] = input[key] ?? [];
  }
  if (input.settings !== undefined && (!input.settings || typeof input.settings !== 'object' || Array.isArray(input.settings))) throw new Error('Invalid settings data.');
  result.settings = input.settings as Partial<WorkspaceSettings> ?? {};
  result.categories = Array.isArray(input.categories) ? input.categories.filter(value => typeof value === 'string') : [];
  result.legacyArchive = input.legacyArchive ?? null;
  return result;
}
export function readBrowserWorkspace(): WorkspaceData {
  const read = (key: string, fallback: unknown) => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  };
  return normalizeWorkspace({
    invoices: read('invoice_pro_invoices', []), quotations: read('invoice_pro_quotations', []),
    clients: read('invoice_pro_clients', []), products: read('invoice_pro_products', []),
    settings: read('invoice_pro_settings', {}), categories: read('invoice-pro-product-categories', []),
    legacyArchive: read('invoice_pro_legacy_archive', null)
  });
}
export function downloadWorkspace(data: WorkspaceData) {
  const blob = new Blob([JSON.stringify({ version: 3, timestamp: new Date().toISOString(), ...data }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = `invoice-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
