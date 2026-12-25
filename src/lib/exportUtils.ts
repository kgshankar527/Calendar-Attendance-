import { STATUS_META, formatMonthLabel } from './constants';
import type { AttendanceRecord, Language, MonthlySummary } from '../types/attendance';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportMonthRecordsCsv(
  monthKey: string,
  records: AttendanceRecord[],
  dailyRate: number,
  lang: Language
): void {
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const headers =
    lang === 'hi'
      ? ['तारीख', 'स्थिति', 'मान (दिन)', 'ओवरटाइम (घंटे)', 'आगमन', 'प्रस्थान', 'वेतन (INR)', 'टिप्पणी']
      : ['Date', 'Status', 'Day Value', 'Overtime (hrs)', 'Check In', 'Check Out', 'Pay (INR)', 'Note'];

  const rows = sorted.map((r) => {
    const meta = STATUS_META[r.status];
    const pay = dailyRate > 0 ? Math.round(meta.weight * dailyRate * 100) / 100 : 0;
    return [
      r.date,
      lang === 'hi' ? meta.labelHi : meta.labelEn,
      meta.weight,
      r.overtimeHours || 0,
      r.checkIn || '',
      r.checkOut || '',
      pay,
      r.note || '',
    ].map(escapeCsvCell);
  });

  const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
  triggerDownload(`haaziri-${monthKey}.csv`, csv);
}

export function exportAllTimeSummaryCsv(
  summaries: MonthlySummary[],
  dailyRate: number,
  lang: Language
): void {
  const sorted = [...summaries].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  const headers =
    lang === 'hi'
      ? ['महीना', 'माह कोड', 'फुल डे', 'हाफ डे', 'गैरहाज़िर', 'छुट्टी', 'कुल कार्य दिवस', 'ओवरटाइम (घंटे)', 'अनुमानित वेतन (INR)']
      : ['Month', 'Month Key', 'Full Days', 'Half Days', 'Absent', 'Holiday', 'Effective Days', 'Overtime (hrs)', 'Estimated Pay (INR)'];

  const rows = sorted.map((s) => {
    const effective = s.fullDays + s.halfDays * 0.5;
    const pay = dailyRate > 0 ? Math.round(effective * dailyRate * 100) / 100 : 0;
    return [
      formatMonthLabel(s.monthKey, lang),
      s.monthKey,
      s.fullDays,
      s.halfDays,
      s.absentDays,
      s.holidayDays,
      effective,
      s.overtimeHours || 0,
      pay,
    ].map(escapeCsvCell);
  });

  const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
  triggerDownload('haaziri-all-time-summary.csv', csv);
}
