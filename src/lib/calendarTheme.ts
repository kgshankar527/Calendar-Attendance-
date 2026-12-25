import { SCHEMA_LIMITS, STATUS_META, formatMonthLabel } from './constants';
import type { AttendanceStatus, Language } from '../types/attendance';

export { SCHEMA_LIMITS, STATUS_META, formatMonthLabel };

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

export function formatShortDayMonth(dateKey: string, lang: Language): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const shortEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const months = lang === 'hi' ? MONTHS_HI : shortEn;
  return `${d} ${months[m - 1]}`;
}

export function getDotClassesForStatus(status: AttendanceStatus): string {
  if (status === 'full_day') return 'bg-[#22C55E]';
  if (status === 'half_day') return 'bg-[#FBBF24]';
  if (status === 'absent') return 'bg-[#FB7185]';
  return 'bg-[#A78BFA]';
}
