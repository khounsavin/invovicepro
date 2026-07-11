import React, { useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileJson,
  KeyRound,
  Lock,
  Palette,
  ReceiptText,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Upload
} from 'lucide-react';
import { WorkspaceSettings, Invoice, Client, Product } from '../types';
import {
  CURRENCY_OPTIONS,
  getCurrencyDescription,
  getCurrencyLocale,
  getCurrencyOption,
  getCurrencySelectLabel,
  normalizeCurrencyValue
} from '../utils/currency';
import ConfirmModal from './ConfirmModal';
import { createTotpSecret, disableTotp, enableTotp, getTotpUri, isTotpEnabled, verifyTotpCode } from '../utils/totp';
import { getAdminUsername, updateAdminUsername } from '../utils/auth';

interface SettingsViewProps {
  settings: WorkspaceSettings;
  onSaveSettings: (settings: WorkspaceSettings) => void;
  invoices: Invoice[];
  clients: Client[];
  products: Product[];
  onSaveInvoices: (invoices: Invoice[]) => void;
  onSaveClients: (clients: Client[]) => void;
  onSaveProducts: (products: Product[]) => void;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
}

type SettingsSectionId = 'identity' | 'billing' | 'numbering' | 'security' | 'backups' | 'danger';
type AppTheme = NonNullable<WorkspaceSettings['theme']>;

const normalizeTheme = (theme: unknown): AppTheme => {
  return theme === 'frosted-dark' ? 'frosted-dark' : 'frosted-light';
};

const fieldClass =
  'w-full rounded-lg border border-outline-variant bg-surface focus:ring-2 focus:ring-primary focus:outline-none font-sans text-sm py-2.5 px-3 transition-all';

const selectClass = `${fieldClass} cursor-pointer`;
const MAX_LOGO_SIZE = 1024 * 1024 * 2;
const MAX_LOGO_DIMENSION = 512;

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-[11px] font-bold text-secondary uppercase mb-1.5">
      {children}
    </label>
  );
}

function SettingCard({
  id,
  icon,
  title,
  description,
  children,
  tone = 'default'
}: {
  id: SettingsSectionId;
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  tone?: 'default' | 'danger';
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-24 rounded-2xl border p-lg shadow-sm ${
        tone === 'danger'
          ? 'bg-error-container/15 border-error/20'
          : 'bg-surface-container-lowest border-outline-variant'
      }`}
    >
      <div className="flex flex-col gap-md sm:flex-row sm:items-start sm:justify-between mb-lg">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              tone === 'danger'
                ? 'bg-error-container text-error'
                : 'bg-primary/10 text-primary'
            }`}
          >
            {icon}
          </div>
          <div>
            <h3 className={`font-display text-lg font-bold ${tone === 'danger' ? 'text-on-error-container' : 'text-on-surface'}`}>
              {title}
            </h3>
            <p className={`text-sm ${tone === 'danger' ? 'text-on-error-container' : 'text-secondary'}`}>
              {description}
            </p>
          </div>
        </div>
      </div>
      {children}
    </section>
  );
}

function ToggleControl({
  checked,
  onChange,
  title,
  description,
  icon
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-md sm:flex-row sm:items-center sm:justify-between p-md bg-surface-container-low rounded-lg border border-outline-variant/70">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-surface border border-outline-variant flex items-center justify-center text-primary">
          {icon}
        </div>
        <div>
          <h4 className="font-sans font-bold text-on-surface text-sm">{title}</h4>
          <p className="font-sans text-xs text-secondary mt-0.5">{description}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onChange}
        aria-pressed={checked}
        className={`w-12 h-7 rounded-full p-1 transition-all duration-200 outline-none flex items-center shrink-0 ${
          checked ? 'bg-primary justify-end' : 'bg-surface-container-highest justify-start'
        }`}
      >
        <span className="w-5 h-5 bg-white rounded-full shadow-sm" />
      </button>
    </div>
  );
}

export default function SettingsView({
  settings,
  onSaveSettings,
  invoices,
  clients,
  products,
  onSaveInvoices,
  onSaveClients,
  onSaveProducts,
  onChangePassword
}: SettingsViewProps) {
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('identity');
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const signatureInputRef = useRef<HTMLInputElement | null>(null);
  const paymentQrInputRef = useRef<HTMLInputElement | null>(null);

  const [companyName, setCompanyName] = useState(settings.companyName);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [currency, setCurrency] = useState(normalizeCurrencyValue(settings.currency));
  const [defaultTaxRate, setDefaultTaxRate] = useState(settings.defaultTaxRate.toString());
  const [lateFeePercentage, setLateFeePercentage] = useState(settings.lateFeePercentage.toString());
  const [paymentTerms, setPaymentTerms] = useState(settings.paymentTerms);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(settings.twoFactorEnabled);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [signatureUrl, setSignatureUrl] = useState(settings.signatureUrl);
  const [paymentQrUrl, setPaymentQrUrl] = useState(settings.paymentQrUrl);
  const [paymentLink, setPaymentLink] = useState(settings.paymentLink || 'https://link.payway.com.kh/ABAPAYZV427340Y');
  const [logoPreviewError, setLogoPreviewError] = useState(false);
  const [theme, setTheme] = useState<AppTheme>(normalizeTheme(settings.theme));
  const selectedCurrency = getCurrencyOption(currency);

  const [useAutoIncrement, setUseAutoIncrement] = useState(settings.useAutoIncrementingInvoiceNumbers ?? true);
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoiceNumberPrefix ?? 'INV-');
  const [nextInvoiceNum, setNextInvoiceNum] = useState((settings.nextInvoiceNumber ?? 1001).toString());
  const [invoicePadding, setInvoicePadding] = useState((settings.invoiceNumberPadding ?? 4).toString());
  const [useQuotationAutoIncrement, setUseQuotationAutoIncrement] = useState(settings.useAutoIncrementingQuotationNumbers ?? true);
  const [quotationPrefix, setQuotationPrefix] = useState(settings.quotationNumberPrefix ?? 'QUO-');
  const [nextQuotationNum, setNextQuotationNum] = useState((settings.nextQuotationNumber ?? 1001).toString());
  const [quotationPadding, setQuotationPadding] = useState((settings.quotationNumberPadding ?? 4).toString());
  const [telegramBotToken, setTelegramBotToken] = useState(settings.telegramBotToken || '');
  const [telegramChatId, setTelegramChatId] = useState(settings.telegramChatId || '');
  const [defaultInvoiceNotes, setDefaultInvoiceNotes] = useState(settings.defaultInvoiceNotes || 'Thank you for your business!');
  const [defaultInvoiceTerms, setDefaultInvoiceTerms] = useState(settings.defaultInvoiceTerms || 'Payment is due within 30 days. Late payments may be subject to a 1.5% monthly interest fee.');
  const [defaultQuotationNotes, setDefaultQuotationNotes] = useState(settings.defaultQuotationNotes || 'We appreciate the opportunity to provide this quotation.');
  const [defaultQuotationTerms, setDefaultQuotationTerms] = useState(settings.defaultQuotationTerms || 'Quotation is valid until the listed expiration date. Scope changes may require a revised quotation.');
  const [adminUsername, setAdminUsername] = useState(getAdminUsername());
  const [adminDisplayName, setAdminDisplayName] = useState(settings.adminDisplayName || 'Alex Peterson');
  const [adminRole, setAdminRole] = useState(settings.adminRole || 'Workspace Admin');

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [totpEnabled, setTotpEnabled] = useState(isTotpEnabled());
  const [totpSetupSecret, setTotpSetupSecret] = useState('');
  const [totpQrUrl, setTotpQrUrl] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [totpError, setTotpError] = useState('');

  const [importError, setImportError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [signatureError, setSignatureError] = useState<string | null>(null);
  const [paymentQrError, setPaymentQrError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const [pendingImportData, setPendingImportData] = useState<any | null>(null);
  const [showImportConfirm, setShowImportConfirm] = useState(false);

  const nextInvoicePreview = `${invoicePrefix}${String(parseInt(nextInvoiceNum) || 1).padStart(parseInt(invoicePadding) || 1, '0')}`;
  const nextQuotationPreview = `${quotationPrefix}${String(parseInt(nextQuotationNum) || 1).padStart(parseInt(quotationPadding) || 1, '0')}`;

  const handleExportData = () => {
    const backupData = {
      version: 1,
      timestamp: new Date().toISOString(),
      invoices,
      clients,
      products,
      settings: {
        ...settings,
        companyName,
        timezone,
        currency,
        currencyLocale: getCurrencyLocale(currency),
        defaultTaxRate: parseFloat(defaultTaxRate) || 0,
        lateFeePercentage: parseFloat(lateFeePercentage) || 0,
        paymentTerms,
        twoFactorEnabled,
        logoUrl,
        signatureUrl,
        paymentQrUrl,
        paymentLink,
        theme,
        useAutoIncrementingInvoiceNumbers: useAutoIncrement,
        invoiceNumberPrefix: invoicePrefix,
        nextInvoiceNumber: parseInt(nextInvoiceNum) || 1,
        invoiceNumberPadding: parseInt(invoicePadding) || 1,
        useAutoIncrementingQuotationNumbers: useQuotationAutoIncrement,
        quotationNumberPrefix: quotationPrefix,
        nextQuotationNumber: parseInt(nextQuotationNum) || 1,
        quotationNumberPadding: parseInt(quotationPadding) || 1,
        telegramBotToken,
        telegramChatId,
        defaultInvoiceNotes,
        defaultInvoiceTerms,
        defaultQuotationNotes,
        defaultQuotationTerms,
        adminUsername,
        adminDisplayName,
        adminRole
      }
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `billing_ledger_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);

        if (!json || typeof json !== 'object') {
          setImportError('Invalid backup file format. Must be a valid JSON object.');
          return;
        }

        const hasKeys = 'settings' in json || 'invoices' in json || 'clients' in json || 'products' in json;
        if (!hasKeys) {
          setImportError('File does not contain valid ledger backup data.');
          return;
        }

        setPendingImportData(json);
        setImportError(null);
        setShowImportConfirm(true);
      } catch (err) {
        setImportError('Failed to parse backup file. Please ensure it is a valid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!pendingImportData) return;

    const data = pendingImportData;

    if (Array.isArray(data.invoices)) {
      onSaveInvoices(data.invoices);
    }
    if (Array.isArray(data.clients)) {
      onSaveClients(data.clients);
    }
    if (Array.isArray(data.products)) {
      onSaveProducts(data.products);
    }
    if (data.settings && typeof data.settings === 'object') {
      const s = data.settings;
      onSaveSettings(s);

      if (s.companyName !== undefined) setCompanyName(s.companyName);
      if (s.timezone !== undefined) setTimezone(s.timezone);
      if (s.currency !== undefined) setCurrency(normalizeCurrencyValue(s.currency));
      if (s.defaultTaxRate !== undefined) setDefaultTaxRate(s.defaultTaxRate.toString());
      if (s.lateFeePercentage !== undefined) setLateFeePercentage(s.lateFeePercentage.toString());
      if (s.paymentTerms !== undefined) setPaymentTerms(s.paymentTerms);
      if (s.twoFactorEnabled !== undefined) setTwoFactorEnabled(s.twoFactorEnabled);
      if (s.logoUrl !== undefined) {
        setLogoUrl(s.logoUrl);
        setLogoPreviewError(false);
      }
      if (s.signatureUrl !== undefined) setSignatureUrl(s.signatureUrl);
      if (s.paymentQrUrl !== undefined) setPaymentQrUrl(s.paymentQrUrl);
      if (s.paymentLink !== undefined) setPaymentLink(s.paymentLink);
      if (s.theme !== undefined) setTheme(normalizeTheme(s.theme));
      if (s.useAutoIncrementingInvoiceNumbers !== undefined) setUseAutoIncrement(s.useAutoIncrementingInvoiceNumbers);
      if (s.invoiceNumberPrefix !== undefined) setInvoicePrefix(s.invoiceNumberPrefix);
      if (s.nextInvoiceNumber !== undefined) setNextInvoiceNum(s.nextInvoiceNumber.toString());
      if (s.invoiceNumberPadding !== undefined) setInvoicePadding(s.invoiceNumberPadding.toString());
      if (s.useAutoIncrementingQuotationNumbers !== undefined) setUseQuotationAutoIncrement(s.useAutoIncrementingQuotationNumbers);
      if (s.quotationNumberPrefix !== undefined) setQuotationPrefix(s.quotationNumberPrefix);
      if (s.nextQuotationNumber !== undefined) setNextQuotationNum(s.nextQuotationNumber.toString());
      if (s.quotationNumberPadding !== undefined) setQuotationPadding(s.quotationNumberPadding.toString());
      if (s.telegramBotToken !== undefined) setTelegramBotToken(s.telegramBotToken);
      if (s.telegramChatId !== undefined) setTelegramChatId(s.telegramChatId);
      if (s.defaultInvoiceNotes !== undefined) setDefaultInvoiceNotes(s.defaultInvoiceNotes);
      if (s.defaultInvoiceTerms !== undefined) setDefaultInvoiceTerms(s.defaultInvoiceTerms);
      if (s.defaultQuotationNotes !== undefined) setDefaultQuotationNotes(s.defaultQuotationNotes);
      if (s.defaultQuotationTerms !== undefined) setDefaultQuotationTerms(s.defaultQuotationTerms);
      if (s.adminUsername !== undefined) setAdminUsername(s.adminUsername);
      if (s.adminDisplayName !== undefined) setAdminDisplayName(s.adminDisplayName);
      if (s.adminRole !== undefined) setAdminRole(s.adminRole);
    }

    setImportSuccess(true);
    setShowImportConfirm(false);
    setPendingImportData(null);

    setTimeout(() => {
      setImportSuccess(false);
    }, 4000);
  };

  const handleLogoUploadClick = () => {
    logoInputRef.current?.click();
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLogoError('Please choose an image file.');
      return;
    }

    if (file.size > MAX_LOGO_SIZE) {
      setLogoError('Logo file is too large. Please choose an image under 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setLogoError('Could not read the selected logo file.');
    reader.onload = () => {
      const dataUrl = String(reader.result || '');

      if (file.type === 'image/svg+xml') {
        setLogoUrl(dataUrl);
        setLogoPreviewError(false);
        setLogoError(null);
        return;
      }

      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, MAX_LOGO_DIMENSION / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d');
        if (!context) {
          setLogoUrl(dataUrl);
          setLogoPreviewError(false);
          setLogoError(null);
          return;
        }

        context.drawImage(image, 0, 0, width, height);
        setLogoUrl(canvas.toDataURL('image/png'));
        setLogoPreviewError(false);
        setLogoError(null);
      };
      image.onerror = () => setLogoError('Could not preview the selected image.');
      image.src = dataUrl;
    };

    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogoUrl('');
    setLogoPreviewError(false);
    setLogoError(null);
  };

  const handleSignatureFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSignatureError('Please choose an image file.');
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      setSignatureError('Signature file is too large. Please choose an image under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setSignatureError('Could not read the selected signature file.');
    reader.onload = () => {
      setSignatureUrl(String(reader.result || ''));
      setSignatureError(null);
    };
    reader.readAsDataURL(file);
  };

  const handlePaymentQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPaymentQrError('Please choose an image file.');
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      setPaymentQrError('QR image is too large. Please choose an image under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setPaymentQrError('Could not read the selected QR image.');
    reader.onload = () => {
      setPaymentQrUrl(String(reader.result || ''));
      setPaymentQrError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('The new password must contain at least 8 characters.');
      return;
    }

    if (!(await onChangePassword(currentPassword, newPassword))) {
      setPasswordError('Current password is incorrect.');
      return;
    }

    setPasswordError('');
    setPasswordSuccess(true);
    setNewPassword('');
    setCurrentPassword('');
    setConfirmPassword('');
    setTimeout(() => setPasswordSuccess(false), 3000);
  };

  const handleStartTotpSetup = async () => {
    const secret = createTotpSecret();
    setTotpSetupSecret(secret);
    setTotpQrUrl(await QRCode.toDataURL(getTotpUri(secret), { width: 220, margin: 1 }));
    setTotpCode('');
    setTotpError('');
  };

  const handleConfirmTotp = async () => {
    if (!(await verifyTotpCode(totpCode, totpSetupSecret))) {
      setTotpError('Invalid code. Check your phone time and try again.');
      return;
    }
    enableTotp(totpSetupSecret);
    setTotpEnabled(true);
    setTwoFactorEnabled(true);
    setTotpSetupSecret('');
    setTotpQrUrl('');
    setTotpCode('');
    setTotpError('');
  };

  const handleDisableTotp = async () => {
    if (!(await verifyTotpCode(totpCode))) {
      setTotpError('Enter a valid Google Authenticator code to disable two-factor authentication.');
      return;
    }
    disableTotp();
    setTotpEnabled(false);
    setTwoFactorEnabled(false);
    setTotpCode('');
    setTotpError('');
  };

  const handleSaveAll = () => {
    updateAdminUsername(adminUsername || 'admin');
    onSaveSettings({
      companyName,
      timezone,
      currency,
      currencyLocale: getCurrencyLocale(currency),
      defaultTaxRate: parseFloat(defaultTaxRate) || 0,
      lateFeePercentage: parseFloat(lateFeePercentage) || 0,
      paymentTerms,
      twoFactorEnabled,
      logoUrl,
      signatureUrl,
      paymentQrUrl,
      paymentLink,
      theme,
      useAutoIncrementingInvoiceNumbers: useAutoIncrement,
      invoiceNumberPrefix: invoicePrefix,
      nextInvoiceNumber: parseInt(nextInvoiceNum) || 1,
      invoiceNumberPadding: parseInt(invoicePadding) || 1,
      useAutoIncrementingQuotationNumbers: useQuotationAutoIncrement,
      quotationNumberPrefix: quotationPrefix,
      nextQuotationNumber: parseInt(nextQuotationNum) || 1,
      quotationNumberPadding: parseInt(quotationPadding) || 1,
      telegramBotToken,
      telegramChatId,
      defaultInvoiceNotes,
      defaultInvoiceTerms,
      defaultQuotationNotes,
      defaultQuotationTerms,
      adminUsername: adminUsername.trim() || 'admin',
      adminDisplayName: adminDisplayName.trim() || 'Administrator',
      adminRole: adminRole.trim() || 'Workspace Admin'
    });

    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleSectionClick = (id: SettingsSectionId) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleConfirmDeleteWorkspace = () => {
    setShowDeleteConfirm(false);
    alert('Simulation: Workspace deletion request sent to administrative console.');
  };

  const sectionLinks: Array<{ id: SettingsSectionId; label: string; meta: string; icon: React.ReactNode }> = [
    { id: 'identity', label: 'Identity', meta: companyName || 'Workspace', icon: <Building2 className="w-4 h-4" /> },
    { id: 'billing', label: 'Billing Defaults', meta: `${defaultTaxRate || 0}% tax`, icon: <CreditCard className="w-4 h-4" /> },
    { id: 'numbering', label: 'Document Numbering', meta: `${nextInvoicePreview} / ${nextQuotationPreview}`, icon: <ReceiptText className="w-4 h-4" /> },
    { id: 'security', label: 'Security', meta: twoFactorEnabled ? '2FA enabled' : '2FA disabled', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'backups', label: 'Backups', meta: `${invoices.length + clients.length + products.length} records`, icon: <Database className="w-4 h-4" /> },
    { id: 'danger', label: 'Danger Zone', meta: 'Permanent actions', icon: <AlertTriangle className="w-4 h-4" /> }
  ];

  return (
    <div className="space-y-lg animate-fade-in font-sans">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-lg">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-secondary mb-md">
            <Settings className="w-3.5 h-3.5 text-primary" />
            Workspace controls
          </div>
          <h2 className="font-display text-headline-lg font-bold text-on-surface">Settings</h2>
          <p className="font-sans text-body-md text-secondary">
            Tune the billing workspace, invoice defaults, access controls, and data backups.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-sm">
          {saveSuccess && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-tertiary-container/30 text-on-tertiary-container text-xs font-bold border border-tertiary-container/40">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveAll}
            className="inline-flex items-center justify-center gap-2 bg-primary text-white font-sans font-semibold text-sm px-lg py-2.5 rounded-lg shadow-sm hover:opacity-95 transition-all"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-lg">
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
          <span className="text-xs text-secondary font-bold uppercase block mb-1">Primary Currency</span>
          <strong className="text-xl font-display text-on-surface">{selectedCurrency.code}</strong>
          <p className="text-xs text-secondary mt-1">{selectedCurrency.name}</p>
        </div>
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
          <span className="text-xs text-secondary font-bold uppercase block mb-1">Next Documents</span>
          <strong className="text-xl font-display text-on-surface font-mono">{nextInvoicePreview}</strong>
          <p className="text-xs text-secondary mt-1 font-mono">{nextQuotationPreview}</p>
        </div>
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
          <span className="text-xs text-secondary font-bold uppercase block mb-1">Ledger Defaults</span>
          <strong className="text-xl font-display text-on-surface">{defaultTaxRate || 0}%</strong>
          <p className="text-xs text-secondary mt-1">Default tax rate</p>
        </div>
        <div className="bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
          <span className="text-xs text-secondary font-bold uppercase block mb-1">Security</span>
          <strong className={`text-xl font-display ${twoFactorEnabled ? 'text-on-tertiary-container' : 'text-on-surface'}`}>
            {twoFactorEnabled ? 'Protected' : 'Standard'}
          </strong>
          <p className="text-xs text-secondary mt-1">Administrator access mode</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
        <aside className="lg:col-span-3 lg:sticky lg:top-20 space-y-lg">
          <nav className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-sm p-sm">
            {sectionLinks.map((section) => {
              const isActive = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => handleSectionClick(section.id)}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition-all ${
                    isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-primary'}>{section.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold truncate">{section.label}</span>
                    <span className={`block text-[11px] truncate ${isActive ? 'text-white/80' : 'text-secondary'}`}>
                      {section.meta}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-sm p-lg">
            <div className="flex items-center gap-3 mb-md">
              <div className="w-11 h-11 rounded-lg overflow-hidden border border-outline-variant bg-surface-container flex items-center justify-center">
                {logoUrl && !logoPreviewError ? (
                  <img
                    className="w-full h-full object-contain p-1"
                    src={logoUrl}
                    alt="Workspace logo"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoPreviewError(true)}
                  />
                ) : (
                  <Building2 className="w-5 h-5 text-outline" />
                )}
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-on-surface truncate">{companyName || 'Untitled Workspace'}</h4>
                <p className="text-xs text-secondary truncate">{timezone}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-sm text-xs">
              <div className="rounded-lg bg-surface-container-low border border-outline-variant/70 p-sm">
                <span className="block text-secondary font-semibold">Clients</span>
                <strong className="font-mono text-on-surface">{clients.length}</strong>
              </div>
              <div className="rounded-lg bg-surface-container-low border border-outline-variant/70 p-sm">
                <span className="block text-secondary font-semibold">Invoices</span>
                <strong className="font-mono text-on-surface">{invoices.length}</strong>
              </div>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9 space-y-lg">
          <SettingCard
            id="identity"
            icon={<Building2 className="w-5 h-5" />}
            title="Workspace Identity"
            description="Brand the ledger and choose the account context used across invoices."
          >
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-lg">
              <div className="xl:col-span-2">
                <button
                  type="button"
                  onClick={handleLogoUploadClick}
                  className="w-full h-48 rounded-lg bg-surface-container-low border border-dashed border-outline-variant flex flex-col items-center justify-center gap-3 overflow-hidden relative group"
                  title="Click to update logo"
                >
                  {logoUrl && !logoPreviewError ? (
                    <div className="logo-preview-surface w-full h-full p-4 flex items-center justify-center">
                      <img
                        className="max-w-full max-h-full object-contain"
                        src={logoUrl}
                        alt="Workspace logo preview"
                        referrerPolicy="no-referrer"
                        onError={() => setLogoPreviewError(true)}
                      />
                    </div>
                  ) : logoUrl ? (
                    <div className="p-lg text-center">
                      <Building2 className="w-8 h-8 text-outline mx-auto mb-2" />
                      <span className="block text-sm font-bold text-on-surface">Logo preview unavailable</span>
                      <span className="block text-xs text-secondary mt-1">Click to choose another image</span>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-7 h-7 text-primary" />
                      <span className="text-sm font-bold text-on-surface">Upload Logo</span>
                      <span className="text-xs text-secondary">400x400 PNG or SVG</span>
                    </>
                  )}
                  {logoUrl && !logoPreviewError && (
                    <span className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-xs font-bold px-3 py-2 text-center opacity-0 group-hover:opacity-100 transition-opacity">
                      Replace logo
                    </span>
                  )}
                </button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                {logoError && (
                  <p className="mt-sm text-error font-sans font-semibold text-xs">
                    {logoError}
                  </p>
                )}
                {logoUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="mt-sm text-error font-sans font-semibold text-xs hover:underline"
                  >
                    Remove logo
                  </button>
                )}
              </div>

              <div className="xl:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-md content-start">
                <div className="md:col-span-2">
                  <FieldLabel>Company Name</FieldLabel>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className={fieldClass}
                  />
                </div>
                <div>
                  <FieldLabel>Timezone</FieldLabel>
                  <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={selectClass}>
                    <option>(GMT-05:00) Eastern Time</option>
                    <option>(GMT+00:00) UTC</option>
                    <option>(GMT+01:00) Central European Time</option>
                    <option>(GMT+07:00) Indochina Time - Phnom Penh</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>Primary Currency</FieldLabel>
                  <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={selectClass}>
                    {CURRENCY_OPTIONS.map((option) => (
                      <option key={option.code} value={option.value}>
                        {getCurrencySelectLabel(option)}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-[11px] text-secondary font-medium">
                    {getCurrencyDescription(selectedCurrency)}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <FieldLabel>Application Theme</FieldLabel>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                    {[
                      { value: 'frosted-light', label: 'Frost Glass' },
                      { value: 'frosted-dark', label: 'Aurora Dusk' }
                    ].map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setTheme(item.value as AppTheme)}
                        className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold transition-all ${
                          theme === item.value
                            ? 'bg-primary text-white border-primary shadow-sm'
                            : 'bg-surface border-outline-variant text-secondary hover:text-primary'
                        }`}
                      >
                        <Palette className="w-3.5 h-3.5" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-lg pt-lg border-t border-outline-variant">
              <FieldLabel>Authorized Signature</FieldLabel>
              <button
                type="button"
                onClick={() => signatureInputRef.current?.click()}
                className="mt-2 w-full sm:w-96 h-32 rounded-lg bg-surface-container-low border border-dashed border-outline-variant flex flex-col items-center justify-center gap-2 overflow-hidden relative group"
                title="Click to upload signature"
              >
                {signatureUrl ? (
                  <>
                    <img src={signatureUrl} alt="Authorized signature preview" className="max-w-full max-h-full object-contain p-3" />
                    <span className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-xs font-bold px-3 py-2 text-center opacity-0 group-hover:opacity-100 transition-opacity">
                      Replace signature
                    </span>
                  </>
                ) : (
                  <>
                    <Upload className="w-6 h-6 text-primary" />
                    <span className="text-sm font-bold text-on-surface">Upload Signature</span>
                    <span className="text-xs text-secondary">PNG with transparent background recommended</span>
                  </>
                )}
              </button>
              <input
                ref={signatureInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleSignatureFileChange}
                className="hidden"
              />
              {signatureError && <p className="mt-sm text-error font-semibold text-xs">{signatureError}</p>}
              {signatureUrl && (
                <button
                  type="button"
                  onClick={() => { setSignatureUrl(''); setSignatureError(null); }}
                  className="mt-sm block text-error font-semibold text-xs hover:underline"
                >
                  Remove signature
                </button>
              )}

              <div className="mt-lg pt-lg border-t border-outline-variant">
                <FieldLabel>Invoice Payment QR Code</FieldLabel>
                <button
                  type="button"
                  onClick={() => paymentQrInputRef.current?.click()}
                  className="mt-2 w-full sm:w-72 h-48 rounded-lg bg-surface-container-low border border-dashed border-outline-variant flex flex-col items-center justify-center gap-2 overflow-hidden relative group"
                >
                  {paymentQrUrl ? (
                    <>
                      <img src={paymentQrUrl} alt="Payment QR preview" className="max-w-full max-h-full object-contain p-2" />
                      <span className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-xs font-bold px-3 py-2 text-center opacity-0 group-hover:opacity-100 transition-opacity">Replace QR image</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-primary" />
                      <span className="text-sm font-bold text-on-surface">Upload Payment QR</span>
                      <span className="text-xs text-secondary">PNG recommended</span>
                    </>
                  )}
                </button>
                <input
                  ref={paymentQrInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePaymentQrFileChange}
                  className="hidden"
                />
                {paymentQrError && <p className="mt-sm text-error font-semibold text-xs">{paymentQrError}</p>}
                {paymentQrUrl && (
                  <button type="button" onClick={() => { setPaymentQrUrl(''); setPaymentQrError(null); }} className="mt-sm block text-error font-semibold text-xs hover:underline">
                    Remove QR image
                  </button>
                )}
                <div className="mt-md" style={{ width: 'min(100%, 640px)' }}>
                  <label className="block whitespace-nowrap text-[11px] font-bold text-secondary uppercase mb-1.5">Payment Link</label>
                  <input
                    type="url"
                    value={paymentLink}
                    onChange={(e) => setPaymentLink(e.target.value)}
                    placeholder="https://link.payway.com.kh/..."
                    className={fieldClass}
                    style={{ width: 'clamp(280px, 60vw, 640px)', maxWidth: '100%' }}
                  />
                </div>
              </div>
            </div>
          </SettingCard>

          <SettingCard
            id="billing"
            icon={<CreditCard className="w-5 h-5" />}
            title="Billing Defaults"
            description="Set baseline tax, fees, and payment timing for new invoices."
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
              <div>
                <FieldLabel>Default Tax Rate (%)</FieldLabel>
                <input
                  type="number"
                  step="0.01"
                  value={defaultTaxRate}
                  onChange={(e) => setDefaultTaxRate(e.target.value)}
                  className={fieldClass}
                />
              </div>
              <div>
                <FieldLabel>Late Fee (%)</FieldLabel>
                <input
                  type="number"
                  step="0.01"
                  value={lateFeePercentage}
                  onChange={(e) => setLateFeePercentage(e.target.value)}
                  className={fieldClass}
                />
              </div>
              <div>
                <FieldLabel>Payment Terms</FieldLabel>
                <select value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} className={selectClass}>
                  <option>Net 30 (Due in 30 days)</option>
                  <option>Net 15 (Due in 15 days)</option>
                  <option>Due on Receipt</option>
                  <option>Custom</option>
                </select>
              </div>
            </div>

            <div className="mt-lg">
              <h4 className="font-sans font-bold text-on-surface text-sm">Default Notes & Terms</h4>
              <p className="font-sans text-xs text-secondary mt-1 mb-md">Set the content automatically added to new invoices and quotations.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                <div>
                  <FieldLabel>Invoice — Notes to Client</FieldLabel>
                  <textarea rows={3} value={defaultInvoiceNotes} onChange={(e) => setDefaultInvoiceNotes(e.target.value)} className={fieldClass} />
                </div>
                <div>
                  <FieldLabel>Invoice — Terms & Conditions</FieldLabel>
                  <textarea rows={3} value={defaultInvoiceTerms} onChange={(e) => setDefaultInvoiceTerms(e.target.value)} className={fieldClass} />
                </div>
                <div>
                  <FieldLabel>Quotation — Notes</FieldLabel>
                  <textarea rows={3} value={defaultQuotationNotes} onChange={(e) => setDefaultQuotationNotes(e.target.value)} className={fieldClass} />
                </div>
                <div>
                  <FieldLabel>Quotation — Terms</FieldLabel>
                  <textarea rows={3} value={defaultQuotationTerms} onChange={(e) => setDefaultQuotationTerms(e.target.value)} className={fieldClass} />
                </div>
              </div>
            </div>

            <div className="mt-lg p-md rounded-xl border border-outline-variant bg-surface-container-low">
              <div className="flex items-center gap-2 mb-md">
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-sans font-bold text-on-surface text-sm">Telegram PDF Delivery</h4>
                  <p className="font-sans text-xs text-secondary">Used by preview screens to send invoice and quotation PDFs.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                <div>
                  <FieldLabel>Bot Token</FieldLabel>
                  <input
                    type="password"
                    value={telegramBotToken}
                    onChange={(e) => setTelegramBotToken(e.target.value)}
                    placeholder="123456789:AA..."
                    className={fieldClass}
                  />
                </div>
                <div>
                  <FieldLabel>Chat ID</FieldLabel>
                  <input
                    type="text"
                    value={telegramChatId}
                    onChange={(e) => setTelegramChatId(e.target.value)}
                    placeholder="-1001234567890"
                    className={fieldClass}
                  />
                </div>
              </div>
            </div>
          </SettingCard>

          <SettingCard
            id="numbering"
            icon={<ReceiptText className="w-5 h-5" />}
            title="Document Numbering"
            description="Control invoice and quotation identifiers before they appear on client-facing records."
          >
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-lg">
              <div className="space-y-md p-md rounded-xl border border-outline-variant bg-surface-container-low">
                <ToggleControl
                  checked={useAutoIncrement}
                  onChange={() => setUseAutoIncrement(!useAutoIncrement)}
                  title="Auto-increment invoice numbers"
                  description="Generate the next sequential invoice ID when creating new invoices."
                  icon={<RefreshCw className="w-4 h-4" />}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
                  <div>
                    <FieldLabel>Invoice Prefix</FieldLabel>
                    <input
                      type="text"
                      value={invoicePrefix}
                      onChange={(e) => setInvoicePrefix(e.target.value)}
                      placeholder="INV-"
                      disabled={!useAutoIncrement}
                      className={`${fieldClass} disabled:opacity-60`}
                    />
                  </div>
                  <div>
                    <FieldLabel>Next Number</FieldLabel>
                    <input
                      type="number"
                      min="1"
                      value={nextInvoiceNum}
                      onChange={(e) => setNextInvoiceNum(e.target.value)}
                      disabled={!useAutoIncrement}
                      className={`${fieldClass} font-mono disabled:opacity-60`}
                    />
                  </div>
                  <div>
                    <FieldLabel>Digit Padding</FieldLabel>
                    <select
                      value={invoicePadding}
                      onChange={(e) => setInvoicePadding(e.target.value)}
                      disabled={!useAutoIncrement}
                      className={`${selectClass} disabled:opacity-60`}
                    >
                      <option value="1">No Padding</option>
                      <option value="2">2 Digits</option>
                      <option value="3">3 Digits</option>
                      <option value="4">4 Digits</option>
                      <option value="5">5 Digits</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-sm p-md rounded-lg bg-primary/5 border border-primary/20">
                  <span className="text-xs font-bold text-secondary uppercase">Next generated invoice</span>
                  <span className="font-mono text-primary font-bold px-3 py-1 rounded-lg bg-surface border border-outline-variant">
                    {nextInvoicePreview}
                  </span>
                </div>
              </div>

              <div className="space-y-md p-md rounded-xl border border-outline-variant bg-surface-container-low">
                <ToggleControl
                  checked={useQuotationAutoIncrement}
                  onChange={() => setUseQuotationAutoIncrement(!useQuotationAutoIncrement)}
                  title="Auto-increment quotation numbers"
                  description="Generate the next sequential quotation ID when creating new quotations."
                  icon={<RefreshCw className="w-4 h-4" />}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
                  <div>
                    <FieldLabel>Quotation Prefix</FieldLabel>
                    <input
                      type="text"
                      value={quotationPrefix}
                      onChange={(e) => setQuotationPrefix(e.target.value)}
                      placeholder="QUO-"
                      disabled={!useQuotationAutoIncrement}
                      className={`${fieldClass} disabled:opacity-60`}
                    />
                  </div>
                  <div>
                    <FieldLabel>Next Number</FieldLabel>
                    <input
                      type="number"
                      min="1"
                      value={nextQuotationNum}
                      onChange={(e) => setNextQuotationNum(e.target.value)}
                      disabled={!useQuotationAutoIncrement}
                      className={`${fieldClass} font-mono disabled:opacity-60`}
                    />
                  </div>
                  <div>
                    <FieldLabel>Digit Padding</FieldLabel>
                    <select
                      value={quotationPadding}
                      onChange={(e) => setQuotationPadding(e.target.value)}
                      disabled={!useQuotationAutoIncrement}
                      className={`${selectClass} disabled:opacity-60`}
                    >
                      <option value="1">No Padding</option>
                      <option value="2">2 Digits</option>
                      <option value="3">3 Digits</option>
                      <option value="4">4 Digits</option>
                      <option value="5">5 Digits</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-sm p-md rounded-lg bg-primary/5 border border-primary/20">
                  <span className="text-xs font-bold text-secondary uppercase">Next generated quotation</span>
                  <span className="font-mono text-primary font-bold px-3 py-1 rounded-lg bg-surface border border-outline-variant">
                    {nextQuotationPreview}
                  </span>
                </div>
              </div>
            </div>
          </SettingCard>

          <SettingCard
            id="security"
            icon={<ShieldCheck className="w-5 h-5" />}
            title="Security"
            description="Manage administrator authentication and account hardening."
          >
            <div className="space-y-lg">
              <div className="p-md rounded-lg bg-surface-container-low border border-outline-variant/70">
                <div className="flex items-center gap-2 mb-md"><Building2 className="w-4 h-4 text-primary" /><h4 className="font-sans font-bold text-on-surface text-sm">Administrator Profile</h4></div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
                  <div><FieldLabel>Login Username</FieldLabel><input value={adminUsername} onChange={e => setAdminUsername(e.target.value.replace(/\s/g, ''))} className={fieldClass} autoComplete="username" /></div>
                  <div><FieldLabel>Display Name</FieldLabel><input value={adminDisplayName} onChange={e => setAdminDisplayName(e.target.value)} className={fieldClass} placeholder="Alex Peterson" /></div>
                  <div><FieldLabel>Role</FieldLabel><input value={adminRole} onChange={e => setAdminRole(e.target.value)} className={fieldClass} placeholder="Workspace Admin" /></div>
                </div>
                <p className="text-[11px] text-secondary mt-2">Save settings to apply the username and profile changes.</p>
              </div>

              <div className="p-md rounded-lg bg-surface-container-low border border-outline-variant/70 space-y-md">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Lock className="w-4 h-4" /></div>
                    <div>
                      <h4 className="font-sans font-bold text-on-surface text-sm">Google Authenticator</h4>
                      <p className="font-sans text-xs text-secondary">Require a time-based six-digit code after the administrator password.</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${totpEnabled ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container text-secondary'}`}>{totpEnabled ? 'ENABLED' : 'DISABLED'}</span>
                </div>

                {!totpEnabled && !totpSetupSecret && (
                  <button type="button" onClick={handleStartTotpSetup} className="text-primary font-bold text-xs border border-primary px-4 py-2 rounded-lg hover:bg-primary/5">Set Up Google Authenticator</button>
                )}

                {!totpEnabled && totpSetupSecret && (
                  <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-lg items-start pt-sm">
                    <img src={totpQrUrl} alt="Google Authenticator setup QR code" className="w-[220px] h-[220px] rounded-lg border border-outline-variant" />
                    <div className="space-y-md">
                      <div><FieldLabel>1. Scan this QR code</FieldLabel><p className="text-xs text-secondary">Open Google Authenticator, tap +, then choose “Scan a QR code”.</p></div>
                      <div><FieldLabel>Manual setup key</FieldLabel><code className="block break-all rounded-lg bg-surface px-3 py-2 text-xs text-on-surface border border-outline-variant">{totpSetupSecret}</code></div>
                      <div><FieldLabel>2. Enter the six-digit code</FieldLabel><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={totpCode} onChange={e => setTotpCode(e.target.value.replace(/\D/g, ''))} className={fieldClass} placeholder="000000" /></div>
                      {totpError && <p className="text-xs font-bold text-error">{totpError}</p>}
                      <div className="flex gap-2"><button type="button" onClick={handleConfirmTotp} className="bg-primary text-on-primary font-bold text-xs px-4 py-2 rounded-lg">Verify & Enable</button><button type="button" onClick={() => { setTotpSetupSecret(''); setTotpQrUrl(''); setTotpError(''); }} className="text-secondary font-bold text-xs px-4 py-2">Cancel</button></div>
                    </div>
                  </div>
                )}

                {totpEnabled && (
                  <div className="flex flex-col md:flex-row gap-3 md:items-end">
                    <div className="flex-1"><FieldLabel>Authenticator code required to disable</FieldLabel><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={totpCode} onChange={e => setTotpCode(e.target.value.replace(/\D/g, ''))} className={fieldClass} placeholder="000000" /></div>
                    <button type="button" onClick={handleDisableTotp} className="text-error font-bold text-xs border border-error px-4 py-2.5 rounded-lg hover:bg-error/5">Disable 2FA</button>
                  </div>
                )}
                {totpEnabled && totpError && <p className="text-xs font-bold text-error">{totpError}</p>}
              </div>

              <form onSubmit={handleUpdatePassword} className="p-md rounded-lg bg-surface-container-low border border-outline-variant/70 space-y-md">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-primary" />
                  <h4 className="font-sans font-bold text-on-surface text-sm">Change Administrator Password</h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
                  <div>
                    <FieldLabel>Current Password</FieldLabel>
                    <input
                      type="password"
                      autoComplete="current-password"
                      placeholder="********"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <FieldLabel>New Password</FieldLabel>
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="********"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <FieldLabel>Confirm Password</FieldLabel>
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="********"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={fieldClass}
                    />
                  </div>
                </div>
                {passwordError && <p className="text-xs font-bold text-error">{passwordError}</p>}
                {passwordSuccess && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-on-tertiary-container">
                    <Check className="w-3.5 h-3.5" />
                    Password updated
                  </p>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 text-primary font-bold text-xs border border-primary px-4 py-2 rounded-lg hover:bg-primary/5 transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Update Password
                </button>
              </form>
            </div>
          </SettingCard>

          <SettingCard
            id="backups"
            icon={<Database className="w-5 h-5" />}
            title="Data Portability"
            description="Export or restore the full workspace state from a JSON backup."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
              <div className="p-lg bg-surface-container-low rounded-lg border border-outline-variant/70 flex flex-col justify-between gap-md">
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary">
                      <Download className="w-4 h-4" />
                    </div>
                    <h4 className="font-sans font-bold text-on-surface text-sm">Export Backup</h4>
                  </div>
                  <p className="font-sans text-xs text-secondary leading-relaxed">
                    Download invoices, clients, products, and workspace configuration as a portable JSON file.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportData}
                  className="w-full px-lg py-2.5 bg-primary text-white font-sans text-xs font-semibold rounded-lg hover:opacity-95 shadow-sm transition-all flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download JSON
                </button>
              </div>

              <div className="p-lg bg-surface-container-low rounded-lg border border-outline-variant/70 flex flex-col justify-between gap-md">
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="p-2 bg-tertiary-container/20 text-on-tertiary-container rounded-lg">
                      <FileJson className="w-4 h-4" />
                    </div>
                    <h4 className="font-sans font-bold text-on-surface text-sm">Restore Backup</h4>
                  </div>
                  <p className="font-sans text-xs text-secondary leading-relaxed">
                    Replace current ledger records with a previously exported backup file.
                  </p>
                </div>
                <label className="relative cursor-pointer w-full px-lg py-2.5 bg-surface border border-outline-variant hover:bg-surface-container rounded-lg font-sans text-xs font-semibold transition-all flex items-center justify-center gap-2 select-none text-secondary hover:text-primary">
                  <FileJson className="w-3.5 h-3.5" />
                  Upload Backup
                  <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
                </label>
              </div>
            </div>

            {importError && (
              <div className="mt-lg p-md bg-error-container/10 border border-error/20 text-error rounded-lg flex items-start gap-2.5 text-xs animate-fade-in">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            {importSuccess && (
              <div className="mt-lg p-md bg-tertiary-container/15 border border-tertiary-container/30 text-on-tertiary-container rounded-lg flex items-start gap-2.5 text-xs animate-fade-in">
                <Check className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>Application state restored from backup.</span>
              </div>
            )}
          </SettingCard>

          <SettingCard
            id="danger"
            icon={<AlertTriangle className="w-5 h-5" />}
            title="Danger Zone"
            description="Permanently delete this workspace and all associated data."
            tone="danger"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-md">
              <p className="font-sans text-body-sm text-on-error-container leading-relaxed md:flex-1 md:min-w-[22rem] max-w-3xl">
                This action cannot be undone and removes invoices, client accounts, products, and saved preferences.
              </p>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 bg-error text-white font-sans font-bold text-xs px-lg py-2.5 rounded-lg hover:opacity-90 transition-opacity shadow-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Workspace
              </button>
            </div>
          </SettingCard>
        </div>
      </div>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Delete Workspace"
        message="CRITICAL: Are you sure you want to delete this workspace? This deletes all transaction histories, billing records, client accounts, and configuration profiles permanently. This action cannot be undone."
        confirmLabel="Delete Workspace"
        cancelLabel="Cancel"
        onConfirm={handleConfirmDeleteWorkspace}
        onCancel={() => setShowDeleteConfirm(false)}
        isDestructive={true}
      />

      <ConfirmModal
        isOpen={showImportConfirm}
        title="Restore Ledger Backup"
        message="Are you sure you want to restore from this backup file? This will overwrite your current invoices, clients registry, products list, and workspace configurations with the backup records. This action cannot be undone."
        confirmLabel="Overwrite & Restore"
        cancelLabel="Cancel"
        onConfirm={handleConfirmImport}
        onCancel={() => {
          setShowImportConfirm(false);
          setPendingImportData(null);
        }}
        isDestructive={true}
      />
    </div>
  );
}
