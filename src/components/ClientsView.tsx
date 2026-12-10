import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Mail, 
  MapPin, 
  Phone, 
  Trash2, 
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Edit2,
  Shuffle,
  Check,
  Sparkles,
  Users,
  UserPlus,
  Inbox
} from 'lucide-react';
import { Client, Invoice, WorkspaceSettings } from '../types';
import { formatCurrency } from '../utils/currency';
import { PRESET_GRADIENTS, getClientGradient } from '../utils/avatar';

interface ClientsViewProps {
  clients: Client[];
  invoices: Invoice[];
  settings: WorkspaceSettings;
  onAddClient: (client: Omit<Client, 'id' | 'initials'>) => void;
  onDeleteClient: (id: string) => void;
  onUpdateClient?: (client: Client) => void;
}

export default function ClientsView({
  clients,
  invoices,
  settings,
  onAddClient,
  onDeleteClient,
  onUpdateClient
}: ClientsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientAddress, setNewClientAddress] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [selectedGradient, setSelectedGradient] = useState<string>('sunset');

  const showFormSidebar = showAddForm || !!editingClient;

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getClientMetrics = (clientName: string) => {
    const clientInvoices = invoices.filter(i => i.clientName === clientName);
    const totalInvoices = clientInvoices.length;
    const paidSum = clientInvoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.amount, 0);
    const unpaidSum = clientInvoices.filter(i => i.status === 'PENDING' || i.status === 'OVERDUE').reduce((sum, i) => sum + i.amount, 0);
    
    return {
      totalInvoices,
      paidSum,
      unpaidSum
    };
  };

  const getInitials = (name: string) => {
    return name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(n => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '??';
  };

  const handleStartAdd = () => {
    setEditingClient(null);
    setNewClientName('');
    setNewClientEmail('');
    setNewClientAddress('');
    setNewClientPhone('');
    // Select a random gradient initially for fun!
    const randomPreset = PRESET_GRADIENTS[Math.floor(Math.random() * PRESET_GRADIENTS.length)];
    setSelectedGradient(randomPreset.id);
    setShowAddForm(true);
  };

  const handleStartEdit = (client: Client) => {
    setEditingClient(client);
    setNewClientName(client.name);
    setNewClientEmail(client.email);
    setNewClientAddress(client.address);
    setNewClientPhone(client.phone || '');
    
    const currentGradient = getClientGradient(client);
    setSelectedGradient(currentGradient.id);
    setShowAddForm(false);
  };

  const handleCloseSidebar = () => {
    setShowAddForm(false);
    setEditingClient(null);
  };

  const handleGenerateRandomGradient = () => {
    const remainingPresets = PRESET_GRADIENTS.filter(g => g.id !== selectedGradient);
    const randomPreset = remainingPresets[Math.floor(Math.random() * remainingPresets.length)];
    if (randomPreset) {
      setSelectedGradient(randomPreset.id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName || !newClientEmail || !newClientAddress) return;

    if (editingClient) {
      if (onUpdateClient) {
        onUpdateClient({
          ...editingClient,
          name: newClientName,
          email: newClientEmail,
          address: newClientAddress,
          phone: newClientPhone || undefined,
          initials: getInitials(newClientName),
          gradient: selectedGradient
        });
      }
    } else {
      onAddClient({
        name: newClientName,
        email: newClientEmail,
        address: newClientAddress,
        phone: newClientPhone || undefined,
        gradient: selectedGradient
      });
    }

    // Reset and Close
    handleCloseSidebar();
  };

  const formatMoney = (val: number) => formatCurrency(val, settings.currency);

  const currentGradientObj = PRESET_GRADIENTS.find(g => g.id === selectedGradient) || PRESET_GRADIENTS[0];
  const previewInitials = getInitials(newClientName);

  return (
    <div className="page-view space-y-lg animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md mb-xl">
        <div>
          <h2 className="font-display text-headline-lg font-bold text-primary">Clients</h2>
          <p className="font-sans text-body-md text-secondary">Manage contacts, billing history, and unpaid balances.</p>
        </div>
        <button 
          onClick={handleStartAdd}
          className="bg-primary-container text-white px-xl py-3 rounded-xl font-sans font-semibold hover:opacity-90 transition-all flex items-center gap-2 shadow-sm hover:translate-y-[-1px]"
          id="btn-add-client"
        >
          <Plus className="w-4 h-4" /> Add Client
        </button>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-12 gap-lg items-start">
        {/* Left Side: Clients list */}
        <div className={`col-span-12 ${showFormSidebar ? 'lg:col-span-8' : 'col-span-12'} space-y-md`}>
          {clients.length === 0 ? (
            <div className="page-empty-state bg-surface-container-lowest p-2xl rounded-2xl border border-outline-variant border-dashed text-center py-16 space-y-md shadow-sm">
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center bg-primary-container/10 rounded-full border border-primary/20">
                <Users className="w-9 h-9 text-primary" />
                <div className="absolute -bottom-1 -right-1 bg-primary text-white p-1 rounded-full border-2 border-white shadow-sm">
                  <Plus className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-lg font-bold text-primary">Build Your Client Directory</h3>
                <p className="text-secondary text-sm max-w-md mx-auto">
                  Register client accounts to quickly auto-populate billing templates, trace invoice histories, and track unpaid balances.
                </p>
              </div>
              <button
                onClick={handleStartAdd}
                className="inline-flex items-center gap-2 bg-primary text-white px-lg py-2.5 rounded-xl font-semibold hover:opacity-95 hover:translate-y-[-1px] transition-all text-sm shadow-sm"
              >
                <UserPlus className="w-4 h-4" /> Add Your First Client
              </button>
            </div>
          ) : (
            <>
              {/* Search Box */}
              <div className="bg-white rounded-xl border border-outline-variant p-md flex items-center gap-md shadow-sm">
                <div className="relative w-full">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline w-4 h-4" />
                  <input 
                    type="text" 
                    placeholder="Search clients by name, email, address..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-md py-2 bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:outline-none text-sm transition-all"
                  />
                </div>
              </div>

              {filteredClients.length === 0 ? (
                <div className="bg-surface-container-lowest p-xl rounded-2xl border border-outline-variant text-center py-16 space-y-md shadow-sm">
                  <div className="w-16 h-16 mx-auto flex items-center justify-center bg-surface-container-high rounded-full border border-outline-variant">
                    <Inbox className="w-6 h-6 text-outline" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-sans font-bold text-on-surface text-base">No clients matched your search</h4>
                    <p className="empty-state-copy text-secondary text-xs">
                      Try adjusting your search query or clear the filter to find registered client accounts.
                    </p>
                  </div>
                  <button
                    onClick={() => setSearchTerm('')}
                    className="text-primary font-semibold hover:underline text-sm font-sans"
                  >
                    Clear Search Query
                  </button>
                </div>
              ) : (
                /* Client Cards Grid */
                <div className={`grid grid-cols-1 md:grid-cols-2 gap-md ${showFormSidebar ? '2xl:grid-cols-3' : 'lg:grid-cols-3'}`}>
                  {filteredClients.map(c => {
                    const metrics = getClientMetrics(c.name);
                    const avatarGradient = getClientGradient(c);
                    return (
                      <div 
                        key={c.id} 
                        className="bg-surface-container-lowest p-md rounded-xl border border-outline-variant shadow-sm hover:shadow-md transition-all duration-200 relative group flex flex-col justify-between h-full"
                      >
                        <div>
                          {/* Header: Avatar, Name, Actions */}
                          <div className="flex items-start justify-between mb-sm">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-10 h-10 shrink-0 rounded-full bg-gradient-to-br ${avatarGradient.classes} ${avatarGradient.text} flex items-center justify-center font-bold text-xs shadow-md border border-white/20 transform group-hover:scale-105 transition-all duration-300`}>
                                {c.initials}
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-sans font-bold text-on-surface text-sm leading-snug truncate">{c.name}</h4>
                                <span className="text-[11px] text-secondary font-sans font-semibold uppercase tracking-wider">Client Account</span>
                              </div>
                            </div>
                            
                            {/* Action buttons (hidden on init, shows on hover/focus) */}
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-all duration-250">
                              <button 
                                onClick={() => handleStartEdit(c)}
                                className="p-1.5 text-outline hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                title="Edit Client"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => onDeleteClient(c.id)}
                                className="p-1.5 text-outline hover:text-error hover:bg-error-container/20 rounded-lg transition-all"
                                title="Delete Client"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Body: Email, Address, Phone */}
                          <div className="space-y-2 my-sm border-t border-b border-outline-variant/50 py-sm font-sans text-xs text-on-surface-variant">
                            <div className="flex items-center gap-2">
                              <Mail className="w-3.5 h-3.5 text-outline" />
                              <span className="truncate">{c.email}</span>
                            </div>
                            <div className="flex items-start gap-2">
                              <MapPin className="w-3.5 h-3.5 text-outline mt-0.5 shrink-0" />
                              <span className="line-clamp-2">{c.address}</span>
                            </div>
                            {c.phone && (
                              <div className="flex items-center gap-2">
                                <Phone className="w-3.5 h-3.5 text-outline" />
                                <span>{c.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Footer: Financial metrics */}
                        <div className="grid grid-cols-3 gap-1 bg-surface-container-low p-2 rounded-lg text-center font-sans">
                          <div>
                            <div className="flex items-center justify-center gap-0.5 text-[10px] text-secondary font-semibold">
                              <Receipt className="w-3 h-3 text-secondary" /> Invoices
                            </div>
                            <span className="font-mono text-xs font-bold text-on-surface">{metrics.totalInvoices}</span>
                          </div>
                          <div>
                            <div className="flex items-center justify-center gap-0.5 text-[10px] text-on-tertiary-container font-semibold">
                              <CheckCircle2 className="w-3 h-3 text-on-tertiary-container" /> Settled
                            </div>
                            <span className="font-mono text-[11px] font-bold text-on-tertiary-container truncate block">
                              {formatMoney(metrics.paidSum)}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center justify-center gap-0.5 text-[10px] text-error font-semibold">
                              <AlertTriangle className="w-3 h-3 text-error" /> Unpaid
                            </div>
                            <span className="font-mono text-[11px] font-bold text-error truncate block">
                              {formatMoney(metrics.unpaidSum)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Side: Interactive Sliding Panel/Sidebar (Add or Edit) */}
        {showFormSidebar && (
          <div className="col-span-12 lg:col-span-4 bg-surface-container-lowest p-2xl rounded-2xl border border-outline-variant shadow-lg animate-slide-in sticky top-24 font-sans">
            <div className="flex items-center justify-between mb-lg">
              <h3 className="text-lg font-bold text-primary">
                {editingClient ? 'Edit Client Account' : 'Add New Client'}
              </h3>
              <button 
                onClick={handleCloseSidebar}
                className="text-secondary hover:text-primary font-semibold text-sm"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-md">
              {/* Real-time Dynamic Avatar Preview and Controls */}
              <div className="bg-surface-container-low p-md rounded-xl border border-outline-variant/60 space-y-md">
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-full bg-gradient-to-br ${currentGradientObj.classes} ${currentGradientObj.text} flex items-center justify-center font-bold text-lg shadow-md border border-white/20 transition-all duration-500`}>
                    {previewInitials}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-on-surface uppercase tracking-wider block">Avatar Design</span>
                    <span className="text-[11px] text-secondary font-mono block">{currentGradientObj.name}</span>
                    <button
                      type="button"
                      onClick={handleGenerateRandomGradient}
                      className="mt-1 flex items-center gap-1 text-[10px] text-primary hover:underline font-bold"
                    >
                      <Shuffle className="w-3 h-3" /> Roll Random Avatar
                    </button>
                  </div>
                </div>

                {/* Grid of Preset options to assign */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-secondary uppercase tracking-widest">Assign Preset Gradient</label>
                  <div className="grid grid-cols-4 gap-2">
                    {PRESET_GRADIENTS.map((p) => {
                      const isSelected = selectedGradient === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedGradient(p.id)}
                          title={p.name}
                          className={`h-9 rounded-lg bg-gradient-to-br ${p.classes} relative flex items-center justify-center border-2 transition-all duration-250 ${
                            isSelected ? 'border-primary ring-2 ring-primary/20 scale-105 shadow-sm' : 'border-transparent hover:scale-102'
                          }`}
                        >
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-white drop-shadow-md" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">Company / Client Name *</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Acme Studio"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  className="w-full border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">Contact Email *</label>
                <input 
                  type="email" 
                  required
                  placeholder="e.g. accounts@skyline.com"
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                  className="w-full border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">Billing Address *</label>
                <textarea 
                  required
                  placeholder="e.g. 789 Horizon Blvd, Suite 400, Chicago, IL"
                  value={newClientAddress}
                  onChange={(e) => setNewClientAddress(e.target.value)}
                  rows={3}
                  className="w-full border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">Contact Phone</label>
                <input 
                  type="text" 
                  placeholder="e.g. +1 (312) 555-0143"
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(e.target.value)}
                  className="w-full border border-outline-variant rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                />
              </div>

              <button 
                type="submit"
                className="w-full bg-primary-container text-white py-3 rounded-lg font-semibold hover:opacity-90 transition-all text-sm shadow-md mt-lg flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                {editingClient ? 'Save Changes' : 'Register Client Account'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
