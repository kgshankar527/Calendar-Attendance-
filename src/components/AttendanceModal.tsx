import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Plus, Trash2, X } from 'lucide-react';
import { SCHEMA_LIMITS, formatDateLong } from '../lib/constants';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Language,
} from '../types/attendance';

interface AttendanceModalProps {
  open: boolean;
  dateKey: string;
  lang: Language;
  existingRecord?: AttendanceRecord;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: {
    status: AttendanceStatus;
    overtimeHours: number;
    checkIn: string;
    checkOut: string;
    note: string;
  }) => Promise<void>;
  onClear: () => Promise<void>;
}

const QUICK_ALL_TIME_HOURS = [1, 2, 3, 4, 5, 6, 8];

export function AttendanceModal({
  open,
  dateKey,
  lang,
  existingRecord,
  busy,
  onClose,
  onSave,
  onClear,
}: AttendanceModalProps) {
  const isHi = lang === 'hi';

  const [status, setStatus] = useState<AttendanceStatus>('full_day');
  const [overtimeHours, setOvertimeHours] = useState<number>(0);
  const [customHoursInput, setCustomHoursInput] = useState<string>('2');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [note, setNote] = useState('');
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existingRecord) {
      setStatus(existingRecord.status);
      const existingOt = Number(existingRecord.overtimeHours) || 0;
      setOvertimeHours(existingOt);
      setCustomHoursInput(existingOt > 0 ? String(existingOt) : '2');
      setCheckIn(existingRecord.checkIn || '');
      setCheckOut(existingRecord.checkOut || '');
      setNote(existingRecord.note || '');
      setShowDetails(
        Boolean(existingRecord.note || existingRecord.checkIn || existingRecord.checkOut)
      );
    } else {
      setStatus('full_day');
      setOvertimeHours(0);
      setCustomHoursInput('2');
      setCheckIn('');
      setCheckOut('');
      setNote('');
      setShowDetails(false);
    }
  }, [open, dateKey, existingRecord]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const clampHours = (val: number) =>
    Math.min(SCHEMA_LIMITS.OVERTIME_MAX, Math.max(0, Math.round(val * 4) / 4));

  const quickCommit = async (
    nextStatus: AttendanceStatus,
    nextOvertimeHours: number
  ) => {
    const safeOt = clampHours(nextOvertimeHours);
    setStatus(nextStatus);
    setOvertimeHours(safeOt);
    await onSave({
      status: nextStatus,
      overtimeHours: safeOt,
      checkIn,
      checkOut,
      note: note.slice(0, SCHEMA_LIMITS.NOTE_MAX),
    });
  };

  const handleSaveCustomAllTime = async () => {
    const parsed = parseFloat(customHoursInput);
    const safeOt = clampHours(Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
    const nextStatus: AttendanceStatus =
      status === 'half_day' ? 'half_day' : 'full_day';
    await quickCommit(nextStatus, safeOt);
  };

  const handleStepCustomHours = (delta: number) => {
    const current = parseFloat(customHoursInput);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.min(SCHEMA_LIMITS.OVERTIME_MAX, Math.max(0.5, base + delta));
    setCustomHoursInput(String(Math.round(next * 4) / 4));
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(customHoursInput);
    const finalOt = overtimeHours > 0 ? clampHours(Number.isFinite(parsed) ? parsed : overtimeHours) : 0;
    await quickCommit(status, finalOt);
  };

  const isPresentOnlySelected =
    Boolean(existingRecord) && status === 'full_day' && overtimeHours === 0;
  const isAllTimeActive = Boolean(existingRecord) && overtimeHours > 0;
  const isHalfDaySelected = Boolean(existingRecord) && status === 'half_day';
  const isAbsentSelected = Boolean(existingRecord) && status === 'absent';
  const isHolidaySelected = Boolean(existingRecord) && status === 'holiday';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0f172a]/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attendance-modal-title"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#1f2e4d] border border-white/15 text-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F299B0] mb-1">
              {isHi ? 'अटेंडेंस दर्ज करें' : 'MARK ATTENDANCE'}
            </div>
            <h2
              id="attendance-modal-title"
              className="text-lg font-semibold text-white"
            >
              {formatDateLong(dateKey, lang)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={isHi ? 'बंद करें' : 'Close'}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleDetailsSubmit} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Primary One-Tap Statuses */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void quickCommit('full_day', 0)}
              className={`px-3.5 py-3 rounded-2xl border flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[48px] disabled:opacity-60 ${
                isPresentOnlySelected
                  ? 'bg-[#22C55E]/22 border-[#22C55E]/75 text-white'
                  : 'bg-white/[0.06] border-white/12 hover:bg-white/[0.12] text-white'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-[#22C55E] shrink-0" />
              <span className="text-sm font-semibold whitespace-nowrap">
                {isHi ? 'Present' : 'Present'}
              </span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void quickCommit('absent', 0)}
              className={`px-3.5 py-3 rounded-2xl border flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[48px] disabled:opacity-60 ${
                isAbsentSelected
                  ? 'bg-[#FB7185]/22 border-[#FB7185]/75 text-white'
                  : 'bg-white/[0.06] border-white/12 hover:bg-white/[0.12] text-white'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-[#FB7185] shrink-0" />
              <span className="text-sm font-semibold whitespace-nowrap">
                {isHi ? 'Absent' : 'Absent'}
              </span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void quickCommit('half_day', overtimeHours)}
              className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] disabled:opacity-60 ${
                isHalfDaySelected
                  ? 'bg-[#FBBF24]/22 border-[#FBBF24]/75 text-white'
                  : 'bg-white/[0.05] border-white/12 hover:bg-white/[0.11] text-white/90'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24] shrink-0" />
              <span className="text-xs font-semibold whitespace-nowrap">
                {isHi ? 'हाफ डे (0.5)' : 'Half Day (0.5)'}
              </span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void quickCommit('holiday', 0)}
              className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] disabled:opacity-60 ${
                isHolidaySelected
                  ? 'bg-[#A78BFA]/22 border-[#A78BFA]/75 text-white'
                  : 'bg-white/[0.05] border-white/12 hover:bg-white/[0.11] text-white/90'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#A78BFA] shrink-0" />
              <span className="text-xs font-semibold whitespace-nowrap">
                {isHi ? 'छुट्टी' : 'Holiday'}
              </span>
            </button>
          </div>

          {/* Dedicated Visible All Time Hour Picker (1h - 16h) */}
          <div className="p-4 rounded-2xl bg-[#38BDF8]/[0.09] border border-[#38BDF8]/30 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                </span>
                <span className="text-sm font-semibold text-white">
                  {isHi ? 'All Time घंटे चुनें' : 'Select All-Time Hours'}
                </span>
              </div>
              {isAllTimeActive && (
                <span className="font-mono text-xs font-semibold text-[#7DD3FC] tabular-nums">
                  {overtimeHours}h
                </span>
              )}
            </div>

            <p className="text-[11px] text-white/70">
              {isHi
                ? 'जितने घंटे भरने हैं उस पर टैप करें — तुरंत सेव हो जाएगा:'
                : 'Tap hours to save Present + All Time right away:'}
            </p>

            {/* Quick 1h, 2h, 3h, 4h, 5h, 6h, 8h Buttons */}
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {QUICK_ALL_TIME_HOURS.map((hr) => {
                const selected = isAllTimeActive && overtimeHours === hr;
                return (
                  <button
                    key={hr}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void quickCommit(
                        status === 'half_day' ? 'half_day' : 'full_day',
                        hr
                      )
                    }
                    className={`h-10 rounded-xl font-mono text-xs font-semibold transition-all cursor-pointer tabular-nums disabled:opacity-60 border ${
                      selected
                        ? 'bg-[#38BDF8] text-[#082f49] border-[#7DD3FC] shadow-sm'
                        : 'bg-white/[0.08] text-white border-white/15 hover:bg-[#38BDF8]/25 hover:border-[#38BDF8]/60'
                    }`}
                  >
                    {hr}h
                  </button>
                );
              })}
            </div>

            {/* Custom Hours Stepper + Input + Save */}
            <div className="flex items-center gap-2 pt-1">
              <div className="flex items-center bg-white/[0.08] border border-white/15 rounded-xl overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepCustomHours(-0.5)}
                  aria-label={isHi ? 'आधा घंटा घटाएँ' : 'Decrease hours'}
                  className="w-9 h-9 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  id="modal-custom-ot"
                  type="number"
                  min={0.5}
                  max={SCHEMA_LIMITS.OVERTIME_MAX}
                  step={0.5}
                  aria-label={isHi ? 'All Time घंटे लिखें' : 'Custom All-Time hours'}
                  value={customHoursInput}
                  onChange={(e) => setCustomHoursInput(e.target.value)}
                  className="w-14 h-9 bg-transparent text-center font-mono text-sm font-semibold text-white tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleStepCustomHours(0.5)}
                  aria-label={isHi ? 'आधा घंटा बढ़ाएँ' : 'Increase hours'}
                  className="w-9 h-9 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveCustomAllTime()}
                className="flex-1 h-9 px-3 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#082f49] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {busy
                  ? '...'
                  : isHi
                  ? `${customHoursInput || '1'} घंटे सेव करें`
                  : `Save ${customHoursInput || '1'} hrs`}
              </button>
            </div>
          </div>

          {/* Optional Note & Check-In / Out */}
          <div className="border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="w-full flex items-center justify-between py-1.5 text-xs font-medium text-white/75 hover:text-white transition-colors cursor-pointer"
            >
              <span>
                {isHi ? 'समय या टिप्पणी जोड़ें (वैकल्पिक)' : 'Add time or note (optional)'}
              </span>
              {showDetails ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showDetails && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="modal-checkin"
                      className="block text-xs text-white/70 mb-1"
                    >
                      {isHi ? 'आने का समय' : 'Check In'}
                    </label>
                    <input
                      id="modal-checkin"
                      type="time"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full h-10 px-2.5 font-mono text-sm text-white bg-white/[0.07] border border-white/15 rounded-xl"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="modal-checkout"
                      className="block text-xs text-white/70 mb-1"
                    >
                      {isHi ? 'जाने का समय' : 'Check Out'}
                    </label>
                    <input
                      id="modal-checkout"
                      type="time"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full h-10 px-2.5 font-mono text-sm text-white bg-white/[0.07] border border-white/15 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="modal-note" className="text-xs text-white/70">
                      {isHi ? 'टिप्पणी' : 'Note'}
                    </label>
                    <span className="font-mono text-[11px] text-white/50 tabular-nums">
                      {note.length}/{SCHEMA_LIMITS.NOTE_MAX}
                    </span>
                  </div>
                  <textarea
                    id="modal-note"
                    rows={2}
                    maxLength={SCHEMA_LIMITS.NOTE_MAX}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      isHi ? 'जैसे: साइट काम, डबल शिफ्ट...' : 'e.g., Site work, extra shift...'
                    }
                    className="w-full px-3 py-2 text-sm text-white bg-white/[0.07] border border-white/15 rounded-xl resize-none placeholder:text-white/40"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-10 text-sm font-semibold bg-[#22C55E] hover:bg-[#16A34A] text-[#052e16] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy
                    ? isHi
                      ? 'सेव हो रहा है...'
                      : 'Saving...'
                    : isHi
                    ? 'विवरण सेव करें'
                    : 'Save Details'}
                </button>
              </div>
            )}
          </div>

          {existingRecord && (
            <div className="pt-0.5 flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={onClear}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FDA4AF] hover:text-white hover:bg-[#FB7185]/20 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isHi ? 'इस दिन की एंट्री हटाएँ' : 'Remove entry'}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
