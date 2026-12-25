import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Download,
  Printer,
  Search,
} from 'lucide-react';
import {
  STATUS_ORDER,
  formatCurrencyINR,
  formatDateLong,
  formatDayCount,
  formatMonthLabel,
} from '../lib/constants';
import { getDotClassesForStatus } from '../lib/calendarTheme';
import { computeTotalsFromSummaries, fetchMonthRecords } from '../lib/attendanceService';
import { exportAllTimeSummaryCsv } from '../lib/exportUtils';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Language,
  MonthlySummary,
  UserProfile,
} from '../types/attendance';

interface AllTimeViewProps {
  uid: string;
  lang: Language;
  profile: UserProfile;
  summaries: MonthlySummary[];
  loadingSummaries: boolean;
  onJumpToMonth: (year: number, monthIndex0: number, focusDate?: string) => void;
  onOpenPrint: () => void;
}

export function AllTimeView({
  uid,
  lang,
  profile,
  summaries,
  loadingSummaries,
  onJumpToMonth,
  onOpenPrint,
}: AllTimeViewProps) {
  const isHi = lang === 'hi';
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [logMonthKey, setLogMonthKey] = useState<string>('');
  const [logRecords, setLogRecords] = useState<AttendanceRecord[]>([]);
  const [loadingLog, setLoadingLog] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showSummary, setShowSummary] = useState<boolean>(false);

  const years = useMemo(() => {
    const set = new Set<string>();
    summaries.forEach((s) => set.add(s.monthKey.slice(0, 4)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const list =
      selectedYear === 'all'
        ? summaries
        : summaries.filter((s) => s.monthKey.startsWith(`${selectedYear}-`));
    return [...list].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [summaries, selectedYear]);

  const totals = useMemo(() => {
    return computeTotalsFromSummaries(filteredSummaries, profile.dailyRate);
  }, [filteredSummaries, profile.dailyRate]);

  useEffect(() => {
    if (filteredSummaries.length === 0) {
      setLogMonthKey('');
      setLogRecords([]);
      return;
    }
    if (!filteredSummaries.some((s) => s.monthKey === logMonthKey)) {
      setLogMonthKey(filteredSummaries[0].monthKey);
    }
  }, [filteredSummaries, logMonthKey]);

  useEffect(() => {
    if (!logMonthKey) return;
    let active = true;
    setLoadingLog(true);
    fetchMonthRecords(uid, logMonthKey)
      .then((map) => {
        if (!active) return;
        const arr = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
        setLogRecords(arr);
      })
      .finally(() => {
        if (active) setLoadingLog(false);
      });
    return () => {
      active = false;
    };
  }, [uid, logMonthKey]);

  const statusText = (status: AttendanceStatus) => {
    if (status === 'full_day') return isHi ? 'Present' : 'Present';
    if (status === 'half_day') return isHi ? 'हाफ डे' : 'Half Day';
    if (status === 'absent') return isHi ? 'Absent' : 'Absent';
    return isHi ? 'छुट्टी' : 'Holiday';
  };

  const filteredLogRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return logRecords.filter((rec) => {
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (q) {
        const haystack = `${rec.date} ${rec.note} ${statusText(rec.status)}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logRecords, statusFilter, searchTerm, isHi]);

  const handleOpenMonth = (monthKey: string, dateKey?: string) => {
    const [y, m] = monthKey.split('-').map(Number);
    if (y && m) onJumpToMonth(y, m - 1, dateKey);
  };

  if (!loadingSummaries && summaries.length === 0) {
    return (
      <div className="glass-surface rounded-[28px] p-12 text-center">
        <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-[#10B981]/20 border border-[#34D399]/40 flex items-center justify-center text-[#4ADE80]">
          <CalendarDays className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-semibold text-white mb-2">
          {isHi ? 'अभी कोई ऑल टाइम रिकॉर्ड नहीं है' : 'No all-time records yet'}
        </h2>
        <p className="text-sm text-white/70 max-w-md mx-auto mb-6">
          {isHi
            ? 'कैलेंडर में किसी तारीख पर क्लिक करके Present, All Time या Absent दर्ज करें। यहाँ सभी महीनों और सालों का कुल हिसाब दिखाई देगा।'
            : 'Click any date in the calendar to mark Present, All Time, or Absent. Your totals across months and years will appear here.'}
        </p>
        <button
          type="button"
          onClick={() => {
            const now = new Date();
            onJumpToMonth(now.getFullYear(), now.getMonth());
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#052e16] bg-[#22C55E] rounded-xl hover:bg-[#16A34A] transition-colors cursor-pointer"
        >
          {isHi ? 'कैलेंडर खोलें' : 'Open Calendar'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F299B0] mb-1">
            ALL TIME REPORT
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            {isHi ? 'ऑल टाइम अटेंडेंस रिकॉर्ड' : 'All-Time Attendance Record'}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/65">
            <span>
              {selectedYear === 'all'
                ? isHi
                  ? 'सभी साल शामिल'
                  : 'All years combined'
                : `${selectedYear}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-semibold text-white tabular-nums">
                {filteredSummaries.length}
              </strong>{' '}
              {isHi ? 'महीने दर्ज' : 'months logged'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="flex items-center bg-white/[0.08] border border-white/12 p-0.5 rounded-xl overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setSelectedYear('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedYear === 'all'
                  ? 'bg-white text-[#111827]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              {isHi ? 'ऑल टाइम' : 'All Time'}
            </button>
            {years.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1.5 font-mono text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  selectedYear === yr
                    ? 'bg-white text-[#111827]'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              exportAllTimeSummaryCsv(filteredSummaries, profile.dailyRate, lang)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenPrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isHi ? 'प्रिंट' : 'Print'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Summary Totals Section (hidden by default) */}
      <section className="glass-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSummary((prev) => !prev)}
          aria-expanded={showSummary}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-sm font-medium text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <span>{isHi ? 'कुल सारांश (Present, Absent, हाफ डे, वेतन)' : 'Total Summary (Present, Absent, Half Day, Pay)'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-white/70 shrink-0">
            <span>
              {showSummary
                ? isHi
                  ? 'छुपाएँ'
                  : 'Hide'
                : isHi
                ? 'देखें'
                : 'Show'}
            </span>
            {showSummary ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {showSummary && (
          <div className="border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            <div className="px-4 py-4">
              <div className="text-xs text-white/65 mb-1">
                {isHi ? 'कुल कार्य दिवस' : 'Total Effective'}
              </div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                {formatDayCount(totals.effectiveDays)}
              </div>
            </div>
            <div className="px-4 py-4">
              <div className="text-xs text-[#4ADE80] mb-1">
                {isHi ? 'Present (हरा)' : 'Present'}
              </div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                {totals.fullDays}
              </div>
            </div>
            <div className="px-4 py-4">
              <div className="text-xs text-[#FCD34D] mb-1">
                {isHi ? 'हाफ डे' : 'Half Days'}
              </div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                {totals.halfDays}
              </div>
            </div>
            <div className="px-4 py-4">
              <div className="text-xs text-[#FDA4AF] mb-1">
                {isHi ? 'Absent (लाल)' : 'Absent'}
              </div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                {totals.absentDays}
              </div>
            </div>
            <div className="px-4 py-4">
              <div className="text-xs text-[#7DD3FC] mb-1">
                {isHi ? 'All Time घंटे' : 'All-Time Hrs'}
              </div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                {totals.overtimeHours}h
              </div>
            </div>
            <div className="px-4 py-4">
              <div className="text-xs text-white/65 mb-1">
                {profile.dailyRate > 0
                  ? isHi
                    ? 'कुल वेतन'
                    : 'Total Pay'
                  : isHi
                  ? 'छुट्टी'
                  : 'Holidays'}
              </div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums truncate">
                {profile.dailyRate > 0
                  ? formatCurrencyINR(totals.estimatedPay)
                  : totals.holidayDays}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Month-by-Month Ledger Table */}
      <section className="glass-surface rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">
            {isHi ? 'महीने के अनुसार हिसाब' : 'Month-by-Month Breakdown'}
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-white/75">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
              Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24]" />
              {isHi ? 'हाफ डे' : 'Half'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
              Absent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A78BFA]" />
              {isHi ? 'छुट्टी' : 'Off'}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[660px]">
            <thead>
              <tr className="bg-white/[0.04] border-b border-white/10 text-xs font-medium text-white/65">
                <th className="py-3 px-5 text-left">{isHi ? 'महीना' : 'Month'}</th>
                <th className="py-3 px-3 text-left w-40">{isHi ? 'अनुपात' : 'Ratio'}</th>
                <th className="py-3 px-3 text-right">Present</th>
                <th className="py-3 px-3 text-right">{isHi ? 'हाफ' : 'Half'}</th>
                <th className="py-3 px-3 text-right">Absent</th>
                <th className="py-3 px-3 text-right">{isHi ? 'छुट्टी' : 'Off'}</th>
                <th className="py-3 px-3 text-right">{isHi ? 'कुल दिन' : 'Total'}</th>
                <th className="py-3 px-3 text-right">All Time</th>
                {profile.dailyRate > 0 && (
                  <th className="py-3 px-3 text-right">{isHi ? 'वेतन' : 'Pay'}</th>
                )}
                <th className="py-3 px-5 text-right no-print" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {loadingSummaries
                ? Array.from({ length: 3 }).map((_, idx) => (
                    <tr key={`sum-skel-${idx}`} className="h-12 animate-pulse">
                      <td colSpan={profile.dailyRate > 0 ? 10 : 9} className="px-5">
                        <div className="h-4 bg-white/10 rounded w-full" />
                      </td>
                    </tr>
                  ))
                : filteredSummaries.map((s) => {
                    const effective = s.fullDays + s.halfDays * 0.5;
                    const markedSum = Math.max(
                      1,
                      s.fullDays + s.halfDays + s.absentDays + s.holidayDays
                    );
                    const pay = Math.round(effective * (profile.dailyRate || 0) * 100) / 100;

                    return (
                      <tr key={s.monthKey} className="h-12 hover:bg-white/[0.04] transition-colors">
                        <td className="px-5 py-2 font-medium text-white whitespace-nowrap">
                          {formatMonthLabel(s.monthKey, lang)}
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden flex">
                            {s.fullDays > 0 && (
                              <div
                                className="h-full bg-[#22C55E]"
                                style={{ width: `${(s.fullDays / markedSum) * 100}%` }}
                              />
                            )}
                            {s.halfDays > 0 && (
                              <div
                                className="h-full bg-[#FBBF24]"
                                style={{ width: `${(s.halfDays / markedSum) * 100}%` }}
                              />
                            )}
                            {s.absentDays > 0 && (
                              <div
                                className="h-full bg-[#FB7185]"
                                style={{ width: `${(s.absentDays / markedSum) * 100}%` }}
                              />
                            )}
                            {s.holidayDays > 0 && (
                              <div
                                className="h-full bg-[#A78BFA]"
                                style={{ width: `${(s.holidayDays / markedSum) * 100}%` }}
                              />
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#4ADE80]">
                          {s.fullDays}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#FCD34D]">
                          {s.halfDays}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#FDA4AF]">
                          {s.absentDays}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#C4B5FD]">
                          {s.holidayDays}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-white">
                          {formatDayCount(effective)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#7DD3FC]">
                          {s.overtimeHours > 0 ? `${s.overtimeHours}h` : '—'}
                        </td>
                        {profile.dailyRate > 0 && (
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-white">
                            {formatCurrencyINR(pay)}
                          </td>
                        )}
                        <td className="px-5 py-2 text-right no-print">
                          <button
                            type="button"
                            onClick={() => handleOpenMonth(s.monthKey)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#4ADE80] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            <span>{isHi ? 'खोलें' : 'Open'}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Day-by-Day Entries */}
      {filteredSummaries.length > 0 && (
        <section className="glass-surface rounded-3xl overflow-hidden no-print">
          <div className="p-4 sm:px-5 border-b border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-sm font-semibold text-white">
                {isHi ? 'दिन-वार रिकॉर्ड' : 'Daily Entries'}
              </h2>
              <select
                aria-label={isHi ? 'महीना चुनें' : 'Select month'}
                value={logMonthKey}
                onChange={(e) => setLogMonthKey(e.target.value)}
                className="h-9 px-3 text-xs font-medium text-white bg-white/[0.08] border border-white/15 rounded-xl cursor-pointer"
              >
                {filteredSummaries.map((s) => (
                  <option key={s.monthKey} value={s.monthKey} className="bg-[#1f2e4d] text-white">
                    {formatMonthLabel(s.monthKey, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={isHi ? 'खोजें...' : 'Search...'}
                  className="h-9 pl-8 pr-3 text-xs text-white bg-white/[0.08] border border-white/15 rounded-xl w-40 placeholder:text-white/45"
                />
              </div>

              <div className="flex items-center bg-white/[0.08] border border-white/12 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    statusFilter === 'all' ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {isHi ? 'सभी' : 'All'}
                </button>
                {STATUS_ORDER.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === st ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {statusText(st)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[580px]">
              <thead>
                <tr className="bg-white/[0.04] border-b border-white/10 text-xs font-medium text-white/65">
                  <th className="py-2.5 px-5 text-left">{isHi ? 'तारीख' : 'Date'}</th>
                  <th className="py-2.5 px-3 text-left">{isHi ? 'स्थिति' : 'Status'}</th>
                  <th className="py-2.5 px-3 text-right">All Time</th>
                  <th className="py-2.5 px-3 text-left">{isHi ? 'समय' : 'Time'}</th>
                  <th className="py-2.5 px-3 text-left">{isHi ? 'टिप्पणी' : 'Note'}</th>
                  <th className="py-2.5 px-5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {loadingLog ? (
                  <tr className="h-16">
                    <td colSpan={6} className="text-center text-xs text-white/60">
                      {isHi ? 'लोड हो रहा है...' : 'Loading...'}
                    </td>
                  </tr>
                ) : filteredLogRecords.length === 0 ? (
                  <tr className="h-16">
                    <td colSpan={6} className="text-center text-xs text-white/60">
                      {isHi ? 'कोई एंट्री नहीं मिली।' : 'No matching entries found.'}
                    </td>
                  </tr>
                ) : (
                  filteredLogRecords.map((rec) => {
                    const hasOT = (rec.overtimeHours || 0) > 0;
                    return (
                      <tr key={rec.date} className="h-11 hover:bg-white/[0.04] transition-colors">
                        <td className="px-5 py-2 font-mono text-xs text-white whitespace-nowrap tabular-nums">
                          {formatDateLong(rec.date, lang)}
                        </td>
                        <td className="px-3 py-2 text-xs text-white">
                          <span className="inline-flex items-center gap-2 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${getDotClassesForStatus(
                                  rec.status
                                )}`}
                              />
                              {hasOT && (
                                <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                              )}
                            </span>
                            <span>
                              {statusText(rec.status)}
                              {hasOT ? ' + All Time' : ''}
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-[#7DD3FC]">
                          {hasOT ? `${rec.overtimeHours}h` : '—'}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-white/65 whitespace-nowrap tabular-nums">
                          {rec.checkIn || rec.checkOut
                            ? `${rec.checkIn || '--:--'} – ${rec.checkOut || '--:--'}`
                            : '—'}
                        </td>
                        <td className="px-3 py-2 text-xs text-white/65 max-w-[200px] truncate">
                          {rec.note || '—'}
                        </td>
                        <td className="px-5 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenMonth(rec.monthKey, rec.date)}
                            className="text-xs font-medium text-[#4ADE80] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            {isHi ? 'बदलें' : 'Edit'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
