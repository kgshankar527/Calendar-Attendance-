import type { AttendanceStatus, Language } from '../types/attendance';

// Schema limits mirrored verbatim from firebase-blueprint.json
export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  WORK_TITLE_MAX: 100,
  DAILY_RATE_MIN: 0,
  DAILY_RATE_MAX: 1_000_000,
  OVERTIME_MIN: 0,
  OVERTIME_MAX: 16,
  NOTE_MAX: 240,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  MONTH_PATTERN: /^[0-9]{4}-[0-9]{2}$/,
  TIME_PATTERN: /^([0-1][0-9]|2[0-3]):[0-5][0-9]$|^$/,
} as const;

export const MONTHS_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

export const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const WEEKDAYS_HI = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
export const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface StatusMeta {
  key: AttendanceStatus;
  labelHi: string;
  shortHi: string;
  labelEn: string;
  shortEn: string;
  valueLabel: string;
  weight: number;
  cellBg: string;
  cellBorder: string;
  textColor: string;
  barColor: string;
  buttonActive: string;
}

export const STATUS_META: Record<AttendanceStatus, StatusMeta> = {
  full_day: {
    key: 'full_day',
    labelHi: 'फुल डे',
    shortHi: 'फुल',
    labelEn: 'Full Day',
    shortEn: 'Full',
    valueLabel: '1.0',
    weight: 1,
    cellBg: 'bg-[#ECFDF5]',
    cellBorder: 'border-[#A7F3D0]',
    textColor: 'text-[#065F46]',
    barColor: 'bg-[#0F766E]',
    buttonActive: 'bg-[#0F766E] text-white border-[#0F766E]',
  },
  half_day: {
    key: 'half_day',
    labelHi: 'हाफ डे',
    shortHi: 'हाफ',
    labelEn: 'Half Day',
    shortEn: 'Half',
    valueLabel: '0.5',
    weight: 0.5,
    cellBg: 'bg-[#FFFBEB]',
    cellBorder: 'border-[#FDE68A]',
    textColor: 'text-[#92400E]',
    barColor: 'bg-[#D97706]',
    buttonActive: 'bg-[#B45309] text-white border-[#B45309]',
  },
  absent: {
    key: 'absent',
    labelHi: 'गैरहाज़िर',
    shortHi: 'गैर',
    labelEn: 'Absent',
    shortEn: 'Abs',
    valueLabel: '0',
    weight: 0,
    cellBg: 'bg-[#FFF1F2]',
    cellBorder: 'border-[#FECDD3]',
    textColor: 'text-[#9F1239]',
    barColor: 'bg-[#E11D48]',
    buttonActive: 'bg-[#BE123C] text-white border-[#BE123C]',
  },
  holiday: {
    key: 'holiday',
    labelHi: 'छुट्टी',
    shortHi: 'छुट्टी',
    labelEn: 'Holiday',
    shortEn: 'Off',
    valueLabel: '—',
    weight: 0,
    cellBg: 'bg-[#EEF2FF]',
    cellBorder: 'border-[#C7D2FE]',
    textColor: 'text-[#3730A3]',
    barColor: 'bg-[#6366F1]',
    buttonActive: 'bg-[#4338CA] text-white border-[#4338CA]',
  },
};

export const STATUS_ORDER: AttendanceStatus[] = [
  'full_day',
  'half_day',
  'absent',
  'holiday',
];

export function formatMonthLabel(monthKey: string, lang: Language): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  const monthNames = lang === 'hi' ? MONTHS_HI : MONTHS_EN;
  return `${monthNames[m - 1]} ${y}`;
}

export function formatDateLong(dateKey: string, lang: Language): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  const weekday = (lang === 'hi' ? WEEKDAYS_HI : WEEKDAYS_EN)[dt.getDay()];
  const month = (lang === 'hi' ? MONTHS_HI : MONTHS_EN)[m - 1];
  return `${weekday}, ${d} ${month} ${y}`;
}

export function formatDateKey(year: number, monthIndex0: number, day: number): string {
  const mm = String(monthIndex0 + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function formatMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
}

export function getTodayKey(): string {
  const now = new Date();
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function formatCurrencyINR(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDayCount(n: number): string {
  return n % 1 === 0 ? String(n) : n.toFixed(1);
}

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
