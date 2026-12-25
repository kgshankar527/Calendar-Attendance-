import { useEffect, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import {
  MONTHS_EN,
  MONTHS_HI,
  WEEKDAYS_EN,
  WEEKDAYS_HI,
  formatCurrencyINR,
  formatDateKey,
  formatDayCount,
  formatMonthLabel,
  getDaysInMonth,
} from '../lib/constants';
import type {
  AttendanceRecord,
  Language,
  MonthlySummary,
  UserProfile,
} from '../types/attendance';

interface PrintPreviewModalProps {
  open: boolean;
  mode: 'month' | 'all_time';
  lang: Language;
  profile: UserProfile;
  activeYear: number;
  activeMonth: number;
  monthRecords: Map<string, AttendanceRecord>;
  summaries: MonthlySummary[];
  onClose: () => void;
  onExportCsv: () => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStandalonePrintableHtml(props: {
  mode: 'month' | 'all_time';
  lang: Language;
  profile: UserProfile;
  activeYear: number;
  activeMonth: number;
  monthRecords: Map<string, AttendanceRecord>;
  summaries: MonthlySummary[];
}): string {
  const { mode, lang, profile, activeYear, activeMonth, monthRecords, summaries } = props;
  const isHi = lang === 'hi';
  const monthNames = isHi ? MONTHS_HI : MONTHS_EN;
  const weekdays = isHi ? WEEKDAYS_HI : WEEKDAYS_EN;
  const title =
    mode === 'month'
      ? `${profile.workTitle} — ${monthNames[activeMonth]} ${activeYear}`
      : `${profile.workTitle} — ${isHi ? 'ऑल टाइम रिपोर्ट' : 'All-Time Report'}`;

  let bodyHtml = '';

  if (mode === 'month') {
    const recordsArr = Array.from(monthRecords.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    let fullDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let holidayDays = 0;
    let totalOt = 0;
    for (const r of recordsArr) {
      if (r.status === 'full_day') fullDays += 1;
      else if (r.status === 'half_day') halfDays += 1;
      else if (r.status === 'absent') absentDays += 1;
      else if (r.status === 'holiday') holidayDays += 1;
      totalOt += Number(r.overtimeHours) || 0;
    }
    const effective = fullDays + halfDays * 0.5;
    const estPay = Math.round(effective * (profile.dailyRate || 0) * 100) / 100;

    const firstWeekday = new Date(activeYear, activeMonth, 1).getDay();
    const totalDays = getDaysInMonth(activeYear, activeMonth);
    const cells: string[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push('<td class="empty"></td>');
    for (let d = 1; d <= totalDays; d++) {
      const dk = formatDateKey(activeYear, activeMonth, d);
      const rec = monthRecords.get(dk);
      const dotColor =
        rec?.status === 'full_day'
          ? '#16a34a'
          : rec?.status === 'half_day'
          ? '#d97706'
          : rec?.status === 'absent'
          ? '#e11d48'
          : rec?.status === 'holiday'
          ? '#6366f1'
          : '';
      const label = rec
        ? rec.status === 'full_day'
          ? 'Present'
          : rec.status === 'half_day'
          ? isHi
            ? 'हाफ'
            : 'Half'
          : rec.status === 'absent'
          ? 'Absent'
          : isHi
          ? 'छुट्टी'
          : 'Off'
        : '';
      const otBadge =
        rec && (rec.overtimeHours || 0) > 0
          ? `<div class="ot"><span class="dot" style="background:#0284c7"></span>${rec.overtimeHours}h</div>`
          : '';
      cells.push(
        `<td><div class="daynum">${d}</div>${
          dotColor
            ? `<div class="st"><span class="dot" style="background:${dotColor}"></span>${escapeHtml(
                label
              )}</div>`
            : ''
        }${otBadge}</td>`
      );
    }
    const rowsHtml: string[] = [];
    for (let i = 0; i < cells.length; i += 7) {
      const slice = cells.slice(i, i + 7);
      while (slice.length < 7) slice.push('<td class="empty"></td>');
      rowsHtml.push(`<tr>${slice.join('')}</tr>`);
    }

    const detailRows = recordsArr
      .map((r) => {
        const stLabel =
          r.status === 'full_day'
            ? 'Present'
            : r.status === 'half_day'
            ? isHi
              ? 'हाफ डे'
              : 'Half Day'
            : r.status === 'absent'
            ? 'Absent'
            : isHi
            ? 'छुट्टी'
            : 'Holiday';
        return `<tr>
          <td>${escapeHtml(r.date)}</td>
          <td>${escapeHtml(stLabel)}</td>
          <td>${r.overtimeHours > 0 ? `${r.overtimeHours}h` : '—'}</td>
          <td>${escapeHtml(r.checkIn || r.checkOut ? `${r.checkIn || '--:--'} - ${r.checkOut || '--:--'}` : '—')}</td>
          <td>${escapeHtml(r.note || '—')}</td>
        </tr>`;
      })
      .join('');

    bodyHtml = `
      <div class="kpis">
        <div><span>Present</span><strong>${fullDays}</strong></div>
        <div><span>All Time</span><strong>${Math.round(totalOt * 100) / 100}h</strong></div>
        <div><span>${isHi ? 'हाफ डे' : 'Half Day'}</span><strong>${halfDays}</strong></div>
        <div><span>Absent</span><strong>${absentDays}</strong></div>
        <div><span>${isHi ? 'छुट्टी' : 'Holiday'}</span><strong>${holidayDays}</strong></div>
        <div><span>${isHi ? 'कुल कार्य दिवस' : 'Effective'}</span><strong>${formatDayCount(effective)}</strong></div>
        ${
          profile.dailyRate > 0
            ? `<div><span>${isHi ? 'अनुमानित वेतन' : 'Est. Pay'}</span><strong>${escapeHtml(
                formatCurrencyINR(estPay)
              )}</strong></div>`
            : ''
        }
      </div>
      <table class="cal">
        <thead><tr>${weekdays.map((w) => `<th>${escapeHtml(w)}</th>`).join('')}</tr></thead>
        <tbody>${rowsHtml.join('')}</tbody>
      </table>
      ${
        recordsArr.length > 0
          ? `<h3>${isHi ? 'दिन-वार विवरण' : 'Daily Details'}</h3>
             <table class="list">
               <thead><tr>
                 <th>${isHi ? 'तारीख' : 'Date'}</th>
                 <th>${isHi ? 'स्थिति' : 'Status'}</th>
                 <th>All Time</th>
                 <th>${isHi ? 'समय' : 'Time'}</th>
                 <th>${isHi ? 'टिप्पणी' : 'Note'}</th>
               </tr></thead>
               <tbody>${detailRows}</tbody>
             </table>`
          : ''
      }
    `;
  } else {
    const sorted = [...summaries].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    let fullDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let holidayDays = 0;
    let totalOt = 0;
    for (const s of sorted) {
      fullDays += s.fullDays;
      halfDays += s.halfDays;
      absentDays += s.absentDays;
      holidayDays += s.holidayDays;
      totalOt += s.overtimeHours || 0;
    }
    const effective = fullDays + halfDays * 0.5;
    const estPay = Math.round(effective * (profile.dailyRate || 0) * 100) / 100;

    const sumRows = sorted
      .map((s) => {
        const eff = s.fullDays + s.halfDays * 0.5;
        const pay = Math.round(eff * (profile.dailyRate || 0) * 100) / 100;
        return `<tr>
          <td>${escapeHtml(formatMonthLabel(s.monthKey, lang))}</td>
          <td class="num">${s.fullDays}</td>
          <td class="num">${s.halfDays}</td>
          <td class="num">${s.absentDays}</td>
          <td class="num">${s.holidayDays}</td>
          <td class="num"><strong>${formatDayCount(eff)}</strong></td>
          <td class="num">${s.overtimeHours > 0 ? `${s.overtimeHours}h` : '—'}</td>
          ${
            profile.dailyRate > 0
              ? `<td class="num">${escapeHtml(formatCurrencyINR(pay))}</td>`
              : ''
          }
        </tr>`;
      })
      .join('');

    bodyHtml = `
      <div class="kpis">
        <div><span>${isHi ? 'कुल कार्य दिवस' : 'Effective Days'}</span><strong>${formatDayCount(effective)}</strong></div>
        <div><span>Present</span><strong>${fullDays}</strong></div>
        <div><span>${isHi ? 'हाफ डे' : 'Half Days'}</span><strong>${halfDays}</strong></div>
        <div><span>Absent</span><strong>${absentDays}</strong></div>
        <div><span>All Time</span><strong>${Math.round(totalOt * 100) / 100}h</strong></div>
        ${
          profile.dailyRate > 0
            ? `<div><span>${isHi ? 'कुल वेतन' : 'Total Pay'}</span><strong>${escapeHtml(
                formatCurrencyINR(estPay)
              )}</strong></div>`
            : ''
        }
      </div>
      <table class="list">
        <thead><tr>
          <th>${isHi ? 'महीना' : 'Month'}</th>
          <th class="num">Present</th>
          <th class="num">${isHi ? 'हाफ' : 'Half'}</th>
          <th class="num">Absent</th>
          <th class="num">${isHi ? 'छुट्टी' : 'Off'}</th>
          <th class="num">${isHi ? 'कुल दिन' : 'Total'}</th>
          <th class="num">All Time</th>
          ${profile.dailyRate > 0 ? `<th class="num">${isHi ? 'वेतन' : 'Pay'}</th>` : ''}
        </tr></thead>
        <tbody>${sumRows}</tbody>
      </table>
    `;
  }

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, -apple-system, "Noto Sans Devanagari", sans-serif; color: #111827; margin: 24px; background: #fff; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111827; padding-bottom: 12px; margin-bottom: 18px; }
  h1 { font-size: 20px; margin: 0; }
  .sub { font-size: 12px; color: #4b5563; margin-top: 4px; }
  h3 { font-size: 14px; margin: 22px 0 8px; }
  .kpis { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
  .kpis > div { border: 1px solid #d1d5db; border-radius: 6px; padding: 8px 12px; min-width: 90px; }
  .kpis span { display: block; font-size: 11px; color: #4b5563; }
  .kpis strong { font-size: 17px; }
  table { width: 100%; border-collapse: collapse; }
  .cal th, .cal td { border: 1px solid #d1d5db; padding: 6px; width: 14.28%; vertical-align: top; }
  .cal th { background: #f3f4f6; font-size: 12px; }
  .cal td { height: 64px; }
  .cal td.empty { background: #f9fafb; }
  .daynum { font-weight: 700; font-size: 13px; margin-bottom: 4px; }
  .st, .ot { font-size: 10px; display: flex; align-items: center; gap: 4px; margin-top: 2px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .list th, .list td { border: 1px solid #d1d5db; padding: 6px 8px; font-size: 12px; text-align: left; }
  .list th { background: #f3f4f6; }
  .num { text-align: right !important; }
  .print-btn { padding: 8px 16px; background: #16a34a; color: #fff; border: 0; border-radius: 6px; font-weight: 600; cursor: pointer; }
  @media print { .no-print { display: none !important; } body { margin: 10px; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>${escapeHtml(title)}</h1>
      <div class="sub">${escapeHtml(profile.displayName || '')}</div>
    </div>
    <button class="print-btn no-print" onclick="window.print()">${
      isHi ? 'प्रिंट / PDF सेव करें' : 'Print / Save PDF'
    }</button>
  </div>
  ${bodyHtml}
</body>
</html>`;
}

export function PrintPreviewModal({
  open,
  mode,
  lang,
  profile,
  activeYear,
  activeMonth,
  monthRecords,
  summaries,
  onClose,
  onExportCsv,
}: PrintPreviewModalProps) {
  const isHi = lang === 'hi';
  const [printHint, setPrintHint] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPrintHint(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const monthNames = isHi ? MONTHS_HI : MONTHS_EN;
  const weekdays = isHi ? WEEKDAYS_HI : WEEKDAYS_EN;

  const handleNativePrint = () => {
    try {
      window.print();
      setPrintHint(
        isHi
          ? 'अगर प्रिंट विंडो नहीं खुली (ब्राउज़र प्रीव्यू की रोक के कारण), तो नीचे "प्रिंट फ़ाइल डाउनलोड करें" बटन दबाकर खोलें और प्रिंट करें।'
          : 'If the print dialog did not appear in this preview frame, click "Download Print File" below, open it, and print.'
      );
    } catch {
      setPrintHint(
        isHi
          ? 'सीधा प्रिंट इस विंडो में ब्लॉक है। कृपया "प्रिंट फ़ाइल डाउनलोड करें" दबाएँ।'
          : 'Direct print is blocked here. Please use "Download Print File".'
      );
    }
  };

  const handleDownloadPrintableHtml = () => {
    const html = buildStandalonePrintableHtml({
      mode,
      lang,
      profile,
      activeYear,
      activeMonth,
      monthRecords,
      summaries,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const filename =
      mode === 'month'
        ? `haaziri-print-${activeYear}-${String(activeMonth + 1).padStart(2, '0')}.html`
        : 'haaziri-print-all-time.html';
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Month preview data
  const monthRecordsArr = Array.from(monthRecords.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  let mFull = 0;
  let mHalf = 0;
  let mAbs = 0;
  let mHol = 0;
  let mOt = 0;
  monthRecordsArr.forEach((r) => {
    if (r.status === 'full_day') mFull += 1;
    else if (r.status === 'half_day') mHalf += 1;
    else if (r.status === 'absent') mAbs += 1;
    else if (r.status === 'holiday') mHol += 1;
    mOt += Number(r.overtimeHours) || 0;
  });
  const mEffective = mFull + mHalf * 0.5;
  const mPay = Math.round(mEffective * (profile.dailyRate || 0) * 100) / 100;

  const firstWeekday = new Date(activeYear, activeMonth, 1).getDay();
  const totalDays = getDaysInMonth(activeYear, activeMonth);
  const calendarCells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) calendarCells.push(null);
  for (let d = 1; d <= totalDays; d++) calendarCells.push(d);
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0f172a]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 print-modal-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-preview-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-white text-[#111827] rounded-2xl shadow-2xl flex flex-col overflow-hidden print-modal-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1f2e4d] text-white flex flex-wrap items-center justify-between gap-3 no-print shrink-0">
          <div>
            <h2 id="print-preview-title" className="text-sm sm:text-base font-semibold">
              {isHi ? 'प्रिंट / PDF प्रीव्यू' : 'Print / PDF Preview'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNativePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#22C55E] text-[#052e16] rounded-lg hover:bg-[#16A34A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isHi ? 'प्रिंट करें' : 'Print Now'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPrintableHtml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#38BDF8] text-[#082f49] rounded-lg hover:bg-[#0EA5E9] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {isHi ? 'प्रिंट फ़ाइल डाउनलोड' : 'Download Print File'}
              </span>
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="px-3 py-2 text-xs font-medium bg-white/10 text-white rounded-lg hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isHi ? 'बंद करें' : 'Close'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {printHint && (
          <div className="px-5 py-2.5 bg-[#FFFBEB] border-b border-[#FDE68A] text-xs text-[#92400E] no-print shrink-0">
            {printHint}
          </div>
        )}

        {/* White Paper Preview Body */}
        <div className="p-5 sm:p-8 overflow-y-auto flex-1 bg-white text-[#111827] print-paper-body">
          <div className="border-b-2 border-[#111827] pb-3 mb-5 flex items-end justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold text-[#111827]">
                {profile.workTitle || (isHi ? 'हाज़िरी रजिस्टर' : 'Attendance Register')}
              </h3>
              <p className="text-xs text-[#4B5563] mt-0.5">
                {profile.displayName} ·{' '}
                {mode === 'month'
                  ? `${monthNames[activeMonth]} ${activeYear}`
                  : isHi
                  ? 'ऑल टाइम रिपोर्ट'
                  : 'All-Time Report'}
              </p>
            </div>
            <div className="text-xs text-[#4B5563] text-right">
              {profile.dailyRate > 0 && (
                <div>
                  {isHi ? 'दर:' : 'Rate:'} {formatCurrencyINR(profile.dailyRate)} / day
                </div>
              )}
            </div>
          </div>

          {mode === 'month' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                <div className="border border-[#D1D5DB] rounded-md p-2.5">
                  <div className="text-[11px] text-[#4B5563]">Present</div>
                  <div className="font-mono text-lg font-bold text-[#15803D]">{mFull}</div>
                </div>
                <div className="border border-[#D1D5DB] rounded-md p-2.5">
                  <div className="text-[11px] text-[#4B5563]">All Time</div>
                  <div className="font-mono text-lg font-bold text-[#0369A1]">
                    {Math.round(mOt * 100) / 100}h
                  </div>
                </div>
                <div className="border border-[#D1D5DB] rounded-md p-2.5">
                  <div className="text-[11px] text-[#4B5563]">
                    {isHi ? 'हाफ डे' : 'Half'}
                  </div>
                  <div className="font-mono text-lg font-bold text-[#B45309]">{mHalf}</div>
                </div>
                <div className="border border-[#D1D5DB] rounded-md p-2.5">
                  <div className="text-[11px] text-[#4B5563]">Absent</div>
                  <div className="font-mono text-lg font-bold text-[#BE123C]">{mAbs}</div>
                </div>
                <div className="border border-[#D1D5DB] rounded-md p-2.5">
                  <div className="text-[11px] text-[#4B5563]">
                    {isHi ? 'कुल दिन' : 'Effective'}
                  </div>
                  <div className="font-mono text-lg font-bold text-[#111827]">
                    {formatDayCount(mEffective)}
                  </div>
                </div>
                <div className="border border-[#D1D5DB] rounded-md p-2.5">
                  <div className="text-[11px] text-[#4B5563]">
                    {profile.dailyRate > 0 ? (isHi ? 'वेतन' : 'Pay') : isHi ? 'छुट्टी' : 'Off'}
                  </div>
                  <div className="font-mono text-lg font-bold text-[#111827]">
                    {profile.dailyRate > 0 ? formatCurrencyINR(mPay) : mHol}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse table-fixed">
                <thead>
                  <tr>
                    {weekdays.map((wd) => (
                      <th
                        key={wd}
                        className="border border-[#D1D5DB] bg-[#F3F4F6] py-1.5 text-xs font-semibold text-[#111827]"
                      >
                        {wd}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: calendarCells.length / 7 }).map((_, rowIdx) => (
                    <tr key={`pr-row-${rowIdx}`}>
                      {calendarCells.slice(rowIdx * 7, rowIdx * 7 + 7).map((day, colIdx) => {
                        if (!day) {
                          return (
                            <td
                              key={`pr-empty-${rowIdx}-${colIdx}`}
                              className="border border-[#D1D5DB] bg-[#F9FAFB] h-14 sm:h-16"
                            />
                          );
                        }
                        const dk = formatDateKey(activeYear, activeMonth, day);
                        const rec = monthRecords.get(dk);
                        const dotBg =
                          rec?.status === 'full_day'
                            ? '#16a34a'
                            : rec?.status === 'half_day'
                            ? '#d97706'
                            : rec?.status === 'absent'
                            ? '#e11d48'
                            : rec?.status === 'holiday'
                            ? '#6366f1'
                            : '';
                        const stText = rec
                          ? rec.status === 'full_day'
                            ? 'Present'
                            : rec.status === 'half_day'
                            ? isHi
                              ? 'हाफ'
                              : 'Half'
                            : rec.status === 'absent'
                            ? 'Absent'
                            : isHi
                            ? 'छुट्टी'
                            : 'Off'
                          : '';
                        return (
                          <td
                            key={dk}
                            className="border border-[#D1D5DB] p-1.5 align-top h-14 sm:h-16"
                          >
                            <div className="font-mono text-xs font-bold text-[#111827]">
                              {day}
                            </div>
                            {rec && (
                              <div className="mt-1 flex items-center gap-1 text-[10px] leading-tight text-[#111827]">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: dotBg }}
                                />
                                <span className="truncate">{stText}</span>
                              </div>
                            )}
                            {rec && (rec.overtimeHours || 0) > 0 && (
                              <div className="mt-0.5 flex items-center gap-1 text-[10px] leading-tight text-[#0369A1] font-mono">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: '#0284c7' }}
                                />
                                <span>{rec.overtimeHours}h</span>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>

              {monthRecordsArr.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-[#111827] mb-2">
                    {isHi ? 'दिन-वार विवरण' : 'Daily Details'}
                  </h4>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F3F4F6]">
                        <th className="border border-[#D1D5DB] px-2.5 py-1.5 text-left">
                          {isHi ? 'तारीख' : 'Date'}
                        </th>
                        <th className="border border-[#D1D5DB] px-2.5 py-1.5 text-left">
                          {isHi ? 'स्थिति' : 'Status'}
                        </th>
                        <th className="border border-[#D1D5DB] px-2.5 py-1.5 text-right">
                          All Time
                        </th>
                        <th className="border border-[#D1D5DB] px-2.5 py-1.5 text-left">
                          {isHi ? 'समय' : 'Time'}
                        </th>
                        <th className="border border-[#D1D5DB] px-2.5 py-1.5 text-left">
                          {isHi ? 'टिप्पणी' : 'Note'}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthRecordsArr.map((r) => (
                        <tr key={r.date}>
                          <td className="border border-[#D1D5DB] px-2.5 py-1 font-mono whitespace-nowrap">
                            {r.date}
                          </td>
                          <td className="border border-[#D1D5DB] px-2.5 py-1 whitespace-nowrap">
                            {r.status === 'full_day'
                              ? 'Present'
                              : r.status === 'half_day'
                              ? isHi
                                ? 'हाफ डे'
                                : 'Half Day'
                              : r.status === 'absent'
                              ? 'Absent'
                              : isHi
                              ? 'छुट्टी'
                              : 'Holiday'}
                          </td>
                          <td className="border border-[#D1D5DB] px-2.5 py-1 text-right font-mono">
                            {r.overtimeHours > 0 ? `${r.overtimeHours}h` : '—'}
                          </td>
                          <td className="border border-[#D1D5DB] px-2.5 py-1 font-mono whitespace-nowrap">
                            {r.checkIn || r.checkOut
                              ? `${r.checkIn || '--:--'} – ${r.checkOut || '--:--'}`
                              : '—'}
                          </td>
                          <td className="border border-[#D1D5DB] px-2.5 py-1">
                            {r.note || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#F3F4F6]">
                  <th className="border border-[#D1D5DB] px-3 py-2 text-left">
                    {isHi ? 'महीना' : 'Month'}
                  </th>
                  <th className="border border-[#D1D5DB] px-2.5 py-2 text-right">Present</th>
                  <th className="border border-[#D1D5DB] px-2.5 py-2 text-right">
                    {isHi ? 'हाफ' : 'Half'}
                  </th>
                  <th className="border border-[#D1D5DB] px-2.5 py-2 text-right">Absent</th>
                  <th className="border border-[#D1D5DB] px-2.5 py-2 text-right">
                    {isHi ? 'छुट्टी' : 'Off'}
                  </th>
                  <th className="border border-[#D1D5DB] px-2.5 py-2 text-right">
                    {isHi ? 'कुल दिन' : 'Total'}
                  </th>
                  <th className="border border-[#D1D5DB] px-2.5 py-2 text-right">All Time</th>
                  {profile.dailyRate > 0 && (
                    <th className="border border-[#D1D5DB] px-2.5 py-2 text-right">
                      {isHi ? 'वेतन' : 'Pay'}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {[...summaries]
                  .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
                  .map((s) => {
                    const eff = s.fullDays + s.halfDays * 0.5;
                    const pay = Math.round(eff * (profile.dailyRate || 0) * 100) / 100;
                    return (
                      <tr key={s.monthKey}>
                        <td className="border border-[#D1D5DB] px-3 py-1.5 font-medium">
                          {formatMonthLabel(s.monthKey, lang)}
                        </td>
                        <td className="border border-[#D1D5DB] px-2.5 py-1.5 text-right font-mono">
                          {s.fullDays}
                        </td>
                        <td className="border border-[#D1D5DB] px-2.5 py-1.5 text-right font-mono">
                          {s.halfDays}
                        </td>
                        <td className="border border-[#D1D5DB] px-2.5 py-1.5 text-right font-mono">
                          {s.absentDays}
                        </td>
                        <td className="border border-[#D1D5DB] px-2.5 py-1.5 text-right font-mono">
                          {s.holidayDays}
                        </td>
                        <td className="border border-[#D1D5DB] px-2.5 py-1.5 text-right font-mono font-bold">
                          {formatDayCount(eff)}
                        </td>
                        <td className="border border-[#D1D5DB] px-2.5 py-1.5 text-right font-mono">
                          {s.overtimeHours > 0 ? `${s.overtimeHours}h` : '—'}
                        </td>
                        {profile.dailyRate > 0 && (
                          <td className="border border-[#D1D5DB] px-2.5 py-1.5 text-right font-mono">
                            {formatCurrencyINR(pay)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
