const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Formats an ISO date (yyyy-mm-dd) as dd-mmm-yyyy without timezone conversion. */
export const formatDisplayDate = (value?: string | null, fallback = '') => {
  if (!value) return fallback;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return fallback || value;
  const [, year, month, day] = match;
  const monthName = MONTH_NAMES[Number(month) - 1];
  return monthName ? `${day}-${monthName}-${year}` : fallback || value;
};

/** Calendar date in the user's local timezone. */
export const getLocalDate = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
