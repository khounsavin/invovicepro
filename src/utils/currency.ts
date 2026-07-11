export interface CurrencyOption {
  value: string;
  code: string;
  name: string;
  locale: string;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { value: 'USD - US Dollar', code: 'USD', name: 'US Dollar', locale: 'en-US' },
  { value: 'EUR - Euro', code: 'EUR', name: 'Euro', locale: 'de-DE' },
  { value: 'GBP - British Pound', code: 'GBP', name: 'British Pound', locale: 'en-GB' },
  { value: 'JPY - Japanese Yen', code: 'JPY', name: 'Japanese Yen', locale: 'ja-JP' },
  { value: 'CAD - Canadian Dollar', code: 'CAD', name: 'Canadian Dollar', locale: 'en-CA' },
  { value: 'AUD - Australian Dollar', code: 'AUD', name: 'Australian Dollar', locale: 'en-AU' },
  { value: 'KHR - Cambodian Riel', code: 'KHR', name: 'Cambodian Riel', locale: 'km-KH' }
];

const DEFAULT_CURRENCY = CURRENCY_OPTIONS[0];

export function getCurrencyOption(currency?: string): CurrencyOption {
  if (!currency) return DEFAULT_CURRENCY;

  const normalized = currency.toUpperCase();
  if (normalized.startsWith('THB') || normalized.includes('THAI BAHT')) {
    return CURRENCY_OPTIONS.find(option => option.code === 'KHR') || DEFAULT_CURRENCY;
  }

  return (
    CURRENCY_OPTIONS.find(option => option.value === currency) ||
    CURRENCY_OPTIONS.find(option => normalized.startsWith(option.code)) ||
    DEFAULT_CURRENCY
  );
}

export function normalizeCurrencyValue(currency?: string): string {
  return getCurrencyOption(currency).value;
}

export function getCurrencyCode(currency?: string): string {
  return getCurrencyOption(currency).code;
}

export function getCurrencyLocale(currency?: string): string {
  return getCurrencyOption(currency).locale;
}

export function formatCurrency(value: number, currency?: string): string {
  const option = getCurrencyOption(currency);

  return new Intl.NumberFormat(option.locale, {
    style: 'currency',
    currency: option.code
  }).format(value);
}

export function getCurrencySymbol(currency?: string): string {
  const option = getCurrencyOption(currency);
  if (option.code === 'KHR') return '៛';

  const symbol = new Intl.NumberFormat(option.locale, {
    style: 'currency',
    currency: option.code,
    currencyDisplay: 'symbol'
  })
    .formatToParts(0)
    .find(part => part.type === 'currency')?.value;

  return symbol || option.code;
}

export function getCurrencySelectLabel(option: CurrencyOption): string {
  return `${option.code} (${getCurrencySymbol(option.value)})`;
}

export function getCurrencyDescription(option: CurrencyOption): string {
  return `${option.name} - ${formatCurrency(1234.56, option.value)}`;
}
