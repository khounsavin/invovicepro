export type ViewType = 'Dashboard' | 'Invoices' | 'Quotations' | 'Clients' | 'Products' | 'Reports' | 'Settings' | 'CreateInvoice' | 'CreateQuotation' | 'NotFound';
export type PageRoute = { view: ViewType; id?: string; duplicate?: boolean };
const paths: Partial<Record<ViewType, string>> = {
  Dashboard: '/dashboard', Invoices: '/invoices', Quotations: '/quotations', Clients: '/clients',
  Products: '/catalog', Reports: '/reports', Settings: '/settings',
  CreateInvoice: '/invoices/new', CreateQuotation: '/quotations/new'
};
export function pagePath(view: ViewType): string { return paths[view] ?? '/dashboard'; }
export function documentPath(kind: 'invoices' | 'quotations', id: string, duplicate = false): string {
  return `/${kind}/${encodeURIComponent(id)}${duplicate ? '/duplicate' : ''}`;
}
export function readRoute(path: string): PageRoute {
  const normalized = path.replace(/\/+$/, '') || '/';
  if (normalized === '/') return { view: 'Dashboard' };
  const match = Object.entries(paths).find(([, value]) => value === normalized);
  if (match) return { view: match[0] as ViewType };
  const document = normalized.match(/^\/(invoices|quotations)\/([^/]+)(\/duplicate)?$/);
  if (document) {
    try {
      return { view: document[1] === 'invoices' ? 'CreateInvoice' : 'CreateQuotation', id: decodeURIComponent(document[2]), duplicate: !!document[3] };
    } catch { /* Malformed encoded IDs are unknown pages. */ }
  }
  return { view: 'NotFound' };
}
