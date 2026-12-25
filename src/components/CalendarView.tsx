import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import {
  MONTHS_EN,
  MONTHS_HI,
  WEEKDAYS_EN,
  WEEKDAYS_HI,
  formatDateKey,
  formatDateLong,
  getDaysInMonth,
  getTodayKey,
} from '../lib/constants';
import { formatShortDayMonth, getDotClassesForStatus } from '../lib/calendarTheme';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Language,
  UserProfile,
} from '../types/attendance';
import { AttendanceModal } from './AttendanceModal';

interface CalendarViewProps {
  lang: Language;
  profile: UserProfile;
  activeYear: number;
  activeMonth: number; // 0-indexed
  monthRecords: Map<string, AttendanceRecord>;
  loadingMonth: boolean;
  savingDate: string | null;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onChangeMonth: (year: number, monthIndex0: number) => void;
  onJumpToday: () => void;
  onMarkDay: (
    dateKey: string,
    payload: {
      status: AttendanceStatus;
      overtimeHours?: number;
      checkIn?: string;
      checkOut?: string;
      note?: string;
    }
  ) => Promise<void>;
  onClearDay: (dateKey: string) => Promise<void>;
  onOpenAllTime: () => void;
  onOpenPrint: () => void;
}

export function CalendarView({
  lang,
  profile,
  activeYear,
  activeMonth,
  monthRecords,
  loadingMonth,
  savingDate,
  selectedDate,
  onSelectDate,
  onChangeMonth,
  onJumpToday,
  onMarkDay,
  onClearDay,
  onOpenAllTime,
  onOpenPrint,
}: CalendarViewProps) {
  const isHi = lang === 'hi';
  const [modalOpen, setModalOpen] = useState(false);

  const todayKey = useMemo(() => getTodayKey(), []);
  const monthNames = isHi ? MONTHS_HI : MONTHS_EN;
  const weekdays = isHi ? WEEKDAYS_HI : WEEKDAYS_EN;

  const calendarCells = useMemo(() => {
    const firstDayWeekday = new Date(activeYear, activeMonth, 1).getDay();
    const totalDays = getDaysInMonth(activeYear, activeMonth);
    const cells: Array<{
      key: string;
      day: number | null;
      dateKey: string | null;
      weekday: number;
    }> = [];

    for (let i = 0; i < firstDayWeekday; i++) {
      cells.push({ key: `pad-start-${i}`, day: null, dateKey: null, weekday: i });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateKey = formatDateKey(activeYear, activeMonth, d);
      const weekday = (firstDayWeekday + d - 1) % 7;
      cells.push({ key: dateKey, day: d, dateKey, weekday });
    }
    return cells;
  }, [activeYear, activeMonth]);

  const handlePrevMonth = () => {
    if (activeMonth === 0) onChangeMonth(activeYear - 1, 11);
    else onChangeMonth(activeYear, activeMonth - 1);
  };

  const handleNextMonth = () => {
    if (activeMonth === 11) onChangeMonth(activeYear + 1, 0);
    else onChangeMonth(activeYear, activeMonth + 1);
  };

  const handleDateClick = (dateKey: string) => {
    onSelectDate(dateKey);
    setModalOpen(true);
  };

  const handleTodayClick = () => {
    onJumpToday();
    setModalOpen(true);
  };

  const handleSaveFromModal = async (payload: {
    status: AttendanceStatus;
    overtimeHours: number;
    checkIn: string;
    checkOut: string;
    note: string;
  }) => {
    await onMarkDay(selectedDate, payload);
    setModalOpen(false);
  };

  const handleClearFromModal = async () => {
    await onClearDay(selectedDate);
    setModalOpen(false);
  };

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    const min = Math.min(cur - 5, activeYear - 1);
    const max = Math.max(cur + 2, activeYear + 1);
    const arr: number[] = [];
    for (let y = max; y >= min; y--) arr.push(y);
    return arr;
  }, [activeYear]);

  const activeRecord = monthRecords.get(selectedDate);

  return (
    <div className="max-w-2xl mx-auto space-y-4 sm:space-y-5">
      {/* Main Clean Calendar Card */}
      <section className="glass-surface rounded-[24px] sm:rounded-[28px] p-4 sm:p-7 shadow-2xl shadow-black/25">
        {/* Card Header: Green Icon + Pink Kicker + Month Year + Today Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 sm:pb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-[#10B981] flex items-center justify-center text-white shrink-0 shadow-lg shadow-[#10B981]/25">
              <CalendarDays className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] sm:text-xs font-semibold tracking-[0.14em] uppercase text-[#F299B0] leading-tight mb-0.5">
                ATTENDANCE CALENDAR
              </div>
              <div className="flex items-center gap-1">
                <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight truncate">
                  {monthNames[activeMonth]} {activeYear}
                </h1>
                <div className="flex items-center no-print shrink-0">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label={isHi ? 'पिछला महीना' : 'Previous month'}
                    className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white/75 hover:text-white transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label={isHi ? 'अगला महीना' : 'Next month'}
                    className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white/75 hover:text-white transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTodayClick}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#10B981]/18 border border-[#34D399]/60 text-xs sm:text-sm font-medium text-white hover:bg-[#10B981]/28 transition-colors whitespace-nowrap shrink-0 cursor-pointer no-print"
          >
            <span className="w-2 h-2 rounded-full bg-[#4ADE80] shrink-0" aria-hidden="true" />
            <span>
              {isHi ? 'आज' : 'Today'}: {formatShortDayMonth(todayKey, lang)}
            </span>
          </button>
        </div>

        {/* Hairline Divider */}
        <div className="h-px bg-white/12 mb-4" />

        {/* Weekday Row */}
        <div className="grid grid-cols-7 mb-1.5 sm:mb-2">
          {weekdays.map((wd, idx) => (
            <div
              key={wd}
              className={`py-1.5 text-center text-[11px] sm:text-sm font-medium ${
                idx === 0 || idx === profile.weeklyOffDay
                  ? 'text-[#F299B0]'
                  : 'text-white/75'
              }`}
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Open Minimalist Date Grid */}
        <div
          className="grid grid-cols-7 gap-y-1.5 sm:gap-y-2.5"
          role="grid"
          aria-label={`${monthNames[activeMonth]} ${activeYear}`}
        >
          {loadingMonth
            ? Array.from({ length: 35 }).map((_, idx) => (
                <div
                  key={`skel-${idx}`}
                  className="h-14 sm:h-16 flex flex-col items-center justify-center animate-pulse"
                >
                  <div className="w-6 h-5 bg-white/10 rounded" />
                </div>
              ))
            : calendarCells.map((cell) => {
                if (!cell.dateKey || cell.day === null) {
                  return <div key={cell.key} className="h-14 sm:h-16" aria-hidden="true" />;
                }

                const record = monthRecords.get(cell.dateKey);
                const isToday = cell.dateKey === todayKey;
                const isSunday = cell.weekday === 0 || cell.weekday === profile.weeklyOffDay;
                const hasAllTime = Boolean(record && (record.overtimeHours || 0) > 0);
                const statusDotColor = record ? getDotClassesForStatus(record.status) : null;
                const isSavingThis = savingDate === cell.dateKey;

                const statusLabel = record
                  ? record.status === 'full_day'
                    ? 'Present'
                    : record.status === 'half_day'
                    ? isHi
                      ? 'हाफ डे'
                      : 'Half Day'
                    : record.status === 'absent'
                    ? 'Absent'
                    : isHi
                    ? 'छुट्टी'
                    : 'Holiday'
                  : '';

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => handleDateClick(cell.dateKey!)}
                    disabled={isSavingThis}
                    aria-label={`${formatDateLong(cell.dateKey, lang)}${
                      statusLabel ? ` — ${statusLabel}` : ''
                    }${hasAllTime ? ` + ${record!.overtimeHours}h All Time` : ''}`}
                    className={`group h-14 sm:h-[68px] flex flex-col items-center justify-start pt-1 rounded-2xl transition-colors cursor-pointer hover:bg-white/[0.07] ${
                      isSavingThis ? 'opacity-60' : ''
                    }`}
                  >
                    <span
                      className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-base sm:text-xl font-medium tabular-nums transition-transform group-hover:scale-105 ${
                        isToday
                          ? 'bg-[#22C55E] text-white ring-2 ring-white shadow-lg shadow-[#22C55E]/35 font-semibold'
                          : isSunday
                          ? 'text-[#F299B0]'
                          : 'text-white'
                      }`}
                    >
                      {cell.day}
                    </span>

                    <span className="mt-1 h-3 flex items-center justify-center gap-1">
                      {statusDotColor && (
                        <span
                          className={`w-2 h-2 rounded-full ${statusDotColor} shrink-0`}
                          aria-hidden="true"
                        />
                      )}
                      {hasAllTime && (
                        <span className="inline-flex items-center gap-0.5 shrink-0">
                          <span
                            className="w-2 h-2 rounded-full bg-[#38BDF8] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="font-mono text-[9px] leading-none text-[#7DD3FC] tabular-nums">
                            {record!.overtimeHours}h
                          </span>
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
        </div>

        {/* Clean Dot Legend */}
        <div className="mt-5 pt-4 border-t border-white/12 flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-2 text-[11px] sm:text-xs text-white/80">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
              <span>Present</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#38BDF8]" aria-hidden="true" />
              <span>All Time</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FB7185]" aria-hidden="true" />
              <span>Absent</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FBBF24]" aria-hidden="true" />
              <span>{isHi ? 'हाफ डे' : 'Half'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#A78BFA]" aria-hidden="true" />
              <span>{isHi ? 'छुट्टी' : 'Off'}</span>
            </span>
          </div>
        </div>
      </section>

      {/* Compact Navigation & Print Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs no-print">
        <div className="flex items-center gap-2">
          <select
            aria-label={isHi ? 'महीना चुनें' : 'Select month'}
            value={activeMonth}
            onChange={(e) => onChangeMonth(activeYear, Number(e.target.value))}
            className="h-9 px-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-white text-xs font-medium cursor-pointer"
          >
            {monthNames.map((m, idx) => (
              <option key={m} value={idx} className="bg-[#1f2e4d] text-white">
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label={isHi ? 'साल चुनें' : 'Select year'}
            value={activeYear}
            onChange={(e) => onChangeMonth(Number(e.target.value), activeMonth)}
            className="h-9 px-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-white font-mono text-xs font-medium cursor-pointer tabular-nums"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y} className="bg-[#1f2e4d] text-white">
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenAllTime}
            className="h-9 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            {isHi ? 'ऑल टाइम रिपोर्ट' : 'All-Time Report'}
          </button>
          <button
            type="button"
            onClick={onOpenPrint}
            aria-label={isHi ? 'प्रिंट करें' : 'Print'}
            className="h-9 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isHi ? 'प्रिंट' : 'Print'}</span>
          </button>
        </div>
      </div>

      {/* Attendance Marking Popup Modal on Date Click */}
      <AttendanceModal
        open={modalOpen}
        dateKey={selectedDate}
        lang={lang}
        existingRecord={activeRecord}
        busy={savingDate === selectedDate}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveFromModal}
        onClear={handleClearFromModal}
      />
    </div>
  );
}
