import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Receipt, 
  Users, 
  Package, 
  BarChart3, 
  Settings, 
  Plus, 
  Menu, 
  X, 
  Building2,
  FileCheck2,
  LogOut,
} from 'lucide-react';

// Domain imports
import { Invoice, Client, Product, Quotation, WorkspaceSettings, InvoiceStatus, QuotationStatus } from './types';
import { 
  loadInvoices, 
  saveInvoices, 
  loadQuotations,
  saveQuotations,
  loadClients, 
  saveClients, 
  loadProducts, 
  saveProducts, 
  loadSettings, 
  saveSettings 
} from './initialData';

// Component views
import DashboardView from './components/DashboardView';
import InvoicesView from './components/InvoicesView';
import QuotationsView from './components/QuotationsView';
import ClientsView from './components/ClientsView';
import ProductsView from './components/ProductsView';
import ReportsView from './components/ReportsView';
import SettingsView from './components/SettingsView';
import CreateInvoiceView from './components/CreateInvoiceView';
import CreateQuotationView from './components/CreateQuotationView';
import ConfirmModal from './components/ConfirmModal';
import AuthView from './components/AuthView';
import { getCurrencyLocale, normalizeCurrencyValue } from './utils/currency';
import { changeAdminPassword, hasAdminCredentials, hasAuthenticatedSession, logout } from './utils/auth';


type ViewType = 'Dashboard' | 'Invoices' | 'Quotations' | 'Clients' | 'Products' | 'Reports' | 'Settings' | 'CreateInvoice' | 'CreateQuotation';

export default function App() {
  const [authenticated, setAuthenticated] = useState(hasAuthenticatedSession());
  const [needsSetup] = useState(!hasAdminCredentials());
  const [currentView, setCurrentView] = useState<ViewType>('Dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Core state synced with localStorage
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);

  // Editing state
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null);
  const [isDuplicatingQuotation, setIsDuplicatingQuotation] = useState(false);

  // Custom confirmation modal state
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // Load initial dataset
  useEffect(() => {
    setInvoices(loadInvoices());
    setQuotations(loadQuotations());
    setClients(loadClients());
    setProducts(loadProducts());
    setSettings(loadSettings());
  }, []);

  // Update body class dynamically based on chosen theme
  useEffect(() => {
    if (settings) {
      const activeTheme = settings.theme === 'frosted-dark' ? 'frosted-dark' : 'frosted-light';
      document.body.classList.remove('theme-frosted', 'theme-frosted-light', 'theme-frosted-dark');
      document.body.classList.add(`theme-${activeTheme}`);
    }
  }, [settings?.theme]);

  // Sync state modifications to persistence helpers
  const handleSaveInvoices = (newInvoices: Invoice[]) => {
    setInvoices(newInvoices);
    saveInvoices(newInvoices);
  };

  const handleSaveQuotations = (newQuotations: Quotation[]) => {
    setQuotations(newQuotations);
    saveQuotations(newQuotations);
  };

  const handleSaveClients = (newClients: Client[]) => {
    setClients(newClients);
    saveClients(newClients);
  };

  const handleSaveProducts = (newProducts: Product[]) => {
    setProducts(newProducts);
    saveProducts(newProducts);
  };

  const handleSaveSettings = (newSettings: WorkspaceSettings) => {
    const currency = normalizeCurrencyValue(newSettings.currency);
    const theme: NonNullable<WorkspaceSettings['theme']> = newSettings.theme === 'frosted-dark' ? 'frosted-dark' : 'frosted-light';
    const normalizedSettings = {
      ...newSettings,
      currency,
      currencyLocale: newSettings.currencyLocale || getCurrencyLocale(currency),
      theme
    };

    setSettings(normalizedSettings);
    saveSettings(normalizedSettings);
  };

  // State action handlers
  const handleCreateInvoiceClick = () => {
    setEditingInvoice(null);
    setIsDuplicating(false);
    setCurrentView('CreateInvoice');
  };

  const handleCreateQuotationClick = () => {
    setEditingQuotation(null);
    setIsDuplicatingQuotation(false);
    setCurrentView('CreateQuotation');
  };

  const handleViewInvoice = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setIsDuplicating(false);
    setCurrentView('CreateInvoice');
  };

  const handleDuplicateInvoice = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setIsDuplicating(true);
    setCurrentView('CreateInvoice');
  };

  const handleViewQuotation = (quotation: Quotation) => {
    setEditingQuotation(quotation);
    setIsDuplicatingQuotation(false);
    setCurrentView('CreateQuotation');
  };

  const handleDuplicateQuotation = (quotation: Quotation) => {
    setEditingQuotation(quotation);
    setIsDuplicatingQuotation(true);
    setCurrentView('CreateQuotation');
  };

  const handleDeleteInvoice = (id: string) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Invoice',
      message: `Are you sure you want to delete invoice ${id}? This action is permanent and cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        const deletedInvoice = invoices.find(inv => inv.id === id);
        if (deletedInvoice) reconcileInventory(deletedInvoice, null);
        const updated = invoices.filter(inv => inv.id !== id);
        handleSaveInvoices(updated);
        setConfirmState(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const handleUpdateInvoiceStatus = (id: string, status: InvoiceStatus) => {
    const updated = invoices.map(inv => {
      if (inv.id === id) {
        return { ...inv, status };
      }
      return inv;
    });
    handleSaveInvoices(updated);
  };

  const handleDeleteQuotation = (id: string) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Quotation',
      message: `Are you sure you want to delete quotation ${id}? This action is permanent and cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        const updated = quotations.filter(quotation => quotation.id !== id);
        handleSaveQuotations(updated);
        setConfirmState(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const handleUpdateQuotationStatus = (id: string, status: QuotationStatus) => {
    const updated = quotations.map(quotation => {
      if (quotation.id === id) {
        return { ...quotation, status };
      }
      return quotation;
    });
    handleSaveQuotations(updated);
  };

  const handleAddClient = (clientData: Omit<Client, 'id' | 'initials'>) => {
    const initials = clientData.name
      .split(' ')
      .map(n => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const newClient: Client = {
      ...clientData,
      id: 'c-' + (clients.length + 1) + '-' + Math.floor(Math.random() * 100),
      initials: initials || '??'
    };

    const updated = [...clients, newClient];
    handleSaveClients(updated);
  };

  const handleUpdateClient = (updatedClient: Client) => {
    const updated = clients.map(c => c.id === updatedClient.id ? updatedClient : c);
    handleSaveClients(updated);
  };

  const handleDeleteClient = (id: string) => {
    const client = clients.find(c => c.id === id);
    if (client) {
      setConfirmState({
        isOpen: true,
        title: 'Delete Client',
        message: `Are you sure you want to remove client account "${client.name}" and all associated records? This action is permanent and cannot be undone.`,
        confirmLabel: 'Remove Client',
        onConfirm: () => {
          const updated = clients.filter(c => c.id !== id);
          handleSaveClients(updated);
          setConfirmState(prev => ({ ...prev, isOpen: false }));
        }
      });
    }
  };

  const handleAddProduct = (productData: Omit<Product, 'id'>) => {
    const newProduct: Product = {
      ...productData,
      id: 'p-' + (products.length + 1) + '-' + Math.floor(Math.random() * 100)
    };
    const updated = [...products, newProduct];
    handleSaveProducts(updated);
  };

  const handleUpdateProduct = (updatedProduct: Product) => {
    const updated = products.map(p => p.id === updatedProduct.id ? updatedProduct : p);
    handleSaveProducts(updated);
  };

  const handleDeleteProduct = (id: string) => {
    const product = products.find(p => p.id === id);
    if (product) {
      setConfirmState({
        isOpen: true,
        title: 'Delete Product',
        message: `Are you sure you want to delete "${product.name}"? This action is permanent and cannot be undone.`,
        confirmLabel: 'Delete',
        onConfirm: () => {
          const updated = products.filter(p => p.id !== id);
          handleSaveProducts(updated);
          setConfirmState(prev => ({ ...prev, isOpen: false }));
        }
      });
    }
  };

  const getStockStatus = (quantity: number, threshold: number): Product['status'] => {
    if (quantity <= 0) return 'Out of Stock';
    if (quantity <= threshold) return 'Low Stock';
    return 'In Stock';
  };

  const reconcileInventory = (previousInvoice: Invoice | null, nextInvoice: Invoice | null) => {
    const quantityByProduct = (invoice: Invoice | null) => {
      const quantities = new Map<string, number>();
      invoice?.items.forEach(item => {
        if (!item.productId) return;
        quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.qty);
      });
      return quantities;
    };

    const previous = quantityByProduct(previousInvoice);
    const next = quantityByProduct(nextInvoice);
    const updatedProducts = products.map(product => {
      const restored = previous.get(product.id) || 0;
      const deducted = next.get(product.id) || 0;
      const stockQuantity = Math.max(0, product.stockQuantity + restored - deducted);
      return {
        ...product,
        stockQuantity,
        status: getStockStatus(stockQuantity, product.lowStockThreshold)
      };
    });
    handleSaveProducts(updatedProducts);
  };

  const handleSaveInvoiceFromEditor = (savedInvoice: Invoice) => {
    let updated: Invoice[];
    const previousInvoice = invoices.find(inv => inv.id === savedInvoice.id) || null;
    const exists = !!previousInvoice;
    
    if (exists) {
      updated = invoices.map(inv => inv.id === savedInvoice.id ? savedInvoice : inv);
    } else {
      updated = [savedInvoice, ...invoices];
      // Increment next sequence number if auto-increment is active
      if (settings?.useAutoIncrementingInvoiceNumbers) {
        const currentNext = settings.nextInvoiceNumber ?? 1001;
        handleSaveSettings({
          ...settings,
          nextInvoiceNumber: currentNext + 1
        });
      }
    }

    reconcileInventory(previousInvoice, savedInvoice);
    handleSaveInvoices(updated);
    setCurrentView('Invoices');
  };

  const handleSaveQuotationFromEditor = (savedQuotation: Quotation) => {
    let updated: Quotation[];
    const exists = quotations.some(quotation => quotation.id === savedQuotation.id);

    if (exists) {
      updated = quotations.map(quotation => quotation.id === savedQuotation.id ? savedQuotation : quotation);
    } else {
      updated = [savedQuotation, ...quotations];
      if (settings?.useAutoIncrementingQuotationNumbers) {
        const currentNext = settings.nextQuotationNumber ?? 2102;
        handleSaveSettings({
          ...settings,
          nextQuotationNumber: currentNext + 1
        });
      }
    }

    handleSaveQuotations(updated);
    setEditingQuotation(null);
    setIsDuplicatingQuotation(false);
    setCurrentView('Quotations');
  };

  if (!authenticated) {
    return <AuthView isSetup={needsSetup} onAuthenticated={() => setAuthenticated(true)} />;
  }

  if (!settings) {
    return (
      <div className="min-h-screen bg-surface-container-lowest flex items-center justify-center font-sans">
        <div className="text-center space-y-md">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-secondary font-semibold text-sm">Initializing Invoice Pro Ledger...</p>
        </div>
      </div>
    );
  }

  // Side Navigation Tabs config
  const navItems = [
    { name: 'Dashboard' as ViewType, label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { name: 'Invoices' as ViewType, label: 'Invoices', icon: <Receipt className="w-4 h-4" /> },
    { name: 'Quotations' as ViewType, label: 'Quotations', icon: <FileCheck2 className="w-4 h-4" /> },
    { name: 'Clients' as ViewType, label: 'Clients', icon: <Users className="w-4 h-4" /> },
    { name: 'Products' as ViewType, label: 'Catalog', icon: <Package className="w-4 h-4" /> },
    { name: 'Reports' as ViewType, label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { name: 'Settings' as ViewType, label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];
  const adminDisplayName = settings.adminDisplayName || 'Alex Peterson';
  const adminInitials = adminDisplayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'AD';

  return (
    <div className="min-h-screen bg-surface-container-low flex text-on-surface font-sans antialiased selection:bg-primary/10 selection:text-primary">
      
      {/* 1. Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-surface border-r border-outline-variant shrink-0 sticky top-0 h-screen">
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-outline-variant flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Building2 className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="font-display font-extrabold text-sm text-on-surface">Invoice Pro</span>
            <span className="block text-[10px] font-semibold text-secondary leading-none">Billing workspace</span>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = currentView === item.name;
            return (
              <button
                key={item.name}
                onClick={() => {
                  setCurrentView(item.name);
                  setEditingInvoice(null);
                  setEditingQuotation(null);
                }}
                className={`w-full flex items-center px-3 py-2.5 rounded-lg text-left transition-all text-sm font-semibold ${
                  isActive 
                    ? 'bg-primary text-white' 
                    : 'text-secondary hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <span className={`mr-3 transition-colors ${isActive ? 'text-white' : 'text-outline group-hover:text-secondary'}`}>
                  {item.icon}
                </span>
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Footer info card */}
        <div className="p-4 border-t border-outline-variant flex items-center gap-3 bg-surface-container">
          <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold text-xs shadow-inner">
            {adminInitials}
          </div>
          <div className="min-w-0 flex-1">
            <span className="block font-bold text-xs text-on-surface truncate">{adminDisplayName}</span>
            <span className="block text-[10px] text-secondary truncate">{settings.adminRole || 'Workspace Admin'}</span>
          </div>
          <button onClick={() => { logout(); setAuthenticated(false); }} title="Sign out" className="p-2 rounded-lg text-secondary hover:text-error hover:bg-error/10"><LogOut className="w-4 h-4" /></button>
        </div>
      </aside>

      {/* 2. Main Content View Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Status and Interactive App Bar */}
        <header className="h-16 border-b border-outline-variant bg-surface px-4 md:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-md">
            {/* Mobile menu trigger */}
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 border border-outline-variant rounded-lg lg:hidden hover:bg-surface-container-low"
            >
              <Menu className="w-5 h-5 text-on-surface" />
            </button>

            {/* Selected Workspace Indicator */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg overflow-hidden border border-outline-variant bg-surface-container flex items-center justify-center">
                {settings.logoUrl ? (
                  <img src={settings.logoUrl} className="w-full h-full object-cover" alt="Workspace Logo" referrerPolicy="no-referrer" />
                ) : (
                  <Building2 className="w-4 h-4 text-outline" />
                )}
              </div>
              <div>
                <span className="font-sans font-bold text-sm text-on-surface leading-tight block">{settings.companyName}</span>
                <span className="block text-xs text-secondary font-medium">{settings.timezone}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={() => { logout(); setAuthenticated(false); }} title="Sign out" className="lg:hidden p-2 rounded-lg border border-outline-variant text-secondary hover:text-error hover:bg-error/10">
              <LogOut className="w-4 h-4" />
            </button>
            {/* Quick Theme Select Dropdown */}
            <select
              value={settings.theme || 'frosted-light'}
              onChange={(e) => {
                const newTheme = e.target.value as 'frosted-light' | 'frosted-dark';
                handleSaveSettings({
                  ...settings,
                  theme: newTheme
                });
              }}
              className="hidden sm:block bg-surface border border-outline-variant rounded-lg px-3 py-2 text-xs font-semibold text-secondary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-all"
            >
              <option value="frosted-light">Frost Glass</option>
              <option value="frosted-dark">Aurora Dusk</option>
            </select>

            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tertiary-container border border-tertiary-container/20 text-on-tertiary-container text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-on-tertiary-container"></span> Synced
            </span>

            {currentView !== 'CreateInvoice' && currentView !== 'CreateQuotation' && (
              <button 
                onClick={currentView === 'Quotations' ? handleCreateQuotationClick : handleCreateInvoiceClick}
                className="bg-primary text-white font-sans font-semibold text-sm px-4 py-2.5 rounded-lg hover:opacity-90 transition-all flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> {currentView === 'Quotations' ? 'New Quotation' : 'New Invoice'}
              </button>
            )}
          </div>
        </header>

        {/* 3. Main Dashboard View Router */}
        <main className="flex-1 p-3 md:p-4 lg:p-5 w-full pb-12">
          {currentView === 'Dashboard' && (
            <DashboardView 
              invoices={invoices}
              clients={clients}
              products={products}
              settings={settings}
              onCreateInvoiceClick={handleCreateInvoiceClick}
              onNavigate={(view) => setCurrentView(view as ViewType)}
              onViewInvoice={handleViewInvoice}
              onDeleteInvoice={handleDeleteInvoice}
              onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
            />
          )}

          {currentView === 'Invoices' && (
            <InvoicesView 
              invoices={invoices}
              clients={clients}
              settings={settings}
              onCreateInvoiceClick={handleCreateInvoiceClick}
              onViewInvoice={handleViewInvoice}
              onDeleteInvoice={handleDeleteInvoice}
              onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
              onDuplicateInvoice={handleDuplicateInvoice}
            />
          )}

          {currentView === 'Quotations' && (
            <QuotationsView
              quotations={quotations}
              clients={clients}
              settings={settings}
              onCreateQuotationClick={handleCreateQuotationClick}
              onViewQuotation={handleViewQuotation}
              onDuplicateQuotation={handleDuplicateQuotation}
              onDeleteQuotation={handleDeleteQuotation}
              onUpdateQuotationStatus={handleUpdateQuotationStatus}
            />
          )}

          {currentView === 'Clients' && (
            <ClientsView 
              clients={clients}
              invoices={invoices}
              settings={settings}
              onAddClient={handleAddClient}
              onDeleteClient={handleDeleteClient}
              onUpdateClient={handleUpdateClient}
            />
          )}

          {currentView === 'Products' && (
            <ProductsView 
              products={products}
              settings={settings}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {currentView === 'Reports' && (
            <ReportsView 
              invoices={invoices}
              clients={clients}
              settings={settings}
            />
          )}

          {currentView === 'Settings' && (
            <SettingsView 
              settings={settings!}
              onSaveSettings={handleSaveSettings}
              invoices={invoices}
              clients={clients}
              products={products}
              onSaveInvoices={handleSaveInvoices}
              onSaveClients={handleSaveClients}
              onSaveProducts={handleSaveProducts}
              onChangePassword={changeAdminPassword}
            />
          )}

          {currentView === 'CreateInvoice' && (
            <CreateInvoiceView 
              clients={clients}
              products={products}
              settings={settings}
              invoiceToEdit={editingInvoice}
              isDuplicate={isDuplicating}
              onSaveInvoice={(savedInvoice) => {
                handleSaveInvoiceFromEditor(savedInvoice);
                setEditingInvoice(null);
                setIsDuplicating(false);
              }}
              onCancel={() => {
                setEditingInvoice(null);
                setIsDuplicating(false);
                setCurrentView('Invoices');
              }}
              onAddClient={handleAddClient}
            />
          )}

          {currentView === 'CreateQuotation' && (
            <CreateQuotationView
              clients={clients}
              products={products}
              settings={settings}
              quotationToEdit={editingQuotation}
              isDuplicate={isDuplicatingQuotation}
              onSaveQuotation={handleSaveQuotationFromEditor}
              onCancel={() => {
                setEditingQuotation(null);
                setIsDuplicatingQuotation(false);
                setCurrentView('Quotations');
              }}
            />
          )}
        </main>
      </div>

      {/* 4. Mobile Sliding Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 lg:hidden flex justify-start animate-fade-in">
          <div className="bg-surface-container-lowest w-72 h-full p-6 flex flex-col justify-between border-r border-outline-variant animate-slide-in">
            <div>
              <div className="flex items-center justify-between mb-xl">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center text-white">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <span className="font-display font-extrabold text-sm text-primary">Invoice Pro</span>
                </div>
                <button 
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 border border-outline-variant rounded-lg"
                >
                  <X className="w-4 h-4 text-on-surface" />
                </button>
              </div>

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const isActive = currentView === item.name;
                  return (
                    <button
                      key={item.name}
                      onClick={() => {
                        setCurrentView(item.name);
                        setEditingInvoice(null);
                        setEditingQuotation(null);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center px-4 py-3 rounded-xl text-left font-bold uppercase tracking-wider text-xs ${
                        isActive 
                          ? 'bg-primary/5 text-primary' 
                          : 'text-secondary hover:bg-surface-container-low'
                      }`}
                    >
                      <span className="mr-3">{item.icon}</span>
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-outline-variant">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold text-xs">
                  {adminInitials}
                </div>
                <div>
                  <span className="block font-bold text-xs text-on-surface">{adminDisplayName}</span>
                  <span className="block text-[10px] text-secondary">{settings.adminRole || 'Workspace Admin'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
        isDestructive={true}
      />
    </div>
  );
}
