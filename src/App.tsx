import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Download } from 'lucide-react';
import { AuthLanding } from './components/AuthLanding';
import { CalendarView } from './components/CalendarView';
import { AllTimeView } from './components/AllTimeView';
import { SettingsView } from './components/SettingsView';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import {
  clearAttendanceDay,
  ensureUserProfile,
  fetchAllMonthlySummaries,
  fetchMonthRecords,
  saveAttendanceDay,
  syncMonthSummaryFromRecords,
  updateUserProfile,
} from './lib/attendanceService';
import { formatMonthKey, getTodayKey } from './lib/constants';
import { exportAllTimeSummaryCsv, exportMonthRecordsCsv } from './lib/exportUtils';
import { auth, googleProvider, isQuotaExceededError } from './lib/firebase';
import type {
  ActiveTab,
  AttendanceRecord,
  AttendanceStatus,
  Language,
  MonthlySummary,
  UserProfile,
} from './types/attendance';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [lang, setLang] = useState<Language>('hi');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');

  const today = useMemo(() => new Date(), []);
  const [activeYear, setActiveYear] = useState(today.getFullYear());
  const [activeMonth, setActiveMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(() => getTodayKey());

  const [monthRecords, setMonthRecords] = useState<Map<string, AttendanceRecord>>(
    () => new Map()
  );
  const [summaries, setSummaries] = useState<MonthlySummary[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [loadingSummaries, setLoadingSummaries] = useState(false);
  const [savingDate, setSavingDate] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<null | 'month' | 'all_time'>(null);
  const [appNotice, setAppNotice] = useState<{ type: 'error' | 'info'; message: string } | null>(
    null
  );

  const activeMonthKey = useMemo(
    () => formatMonthKey(activeYear, activeMonth),
    [activeYear, activeMonth]
  );

  const showError = useCallback(
    (err: unknown) => {
      if (isQuotaExceededError(err)) {
        setAppNotice({
          type: 'error',
          message:
            lang === 'hi'
              ? 'आज का डेटाबेस कोटा पूरा हो गया है। यह कल रीसेट हो जाएगा।'
              : 'Daily database quota exceeded. It resets at midnight Pacific.',
        });
        return;
      }
      setAppNotice({
        type: 'error',
        message:
          lang === 'hi'
            ? 'डेटा सेव या लोड करते समय समस्या आई। कृपया पुनः प्रयास करें।'
            : 'Unable to sync attendance data. Please try again.',
      });
    },
    [lang]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setMonthRecords(new Map());
        setSummaries([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;

    setLoadingSummaries(true);
    Promise.all([
      ensureUserProfile(user.uid, user.displayName || 'मेरा खाता'),
      fetchAllMonthlySummaries(user.uid),
    ])
      .then(([loadedProfile, loadedSummaries]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setLang(loadedProfile.language === 'en' ? 'en' : 'hi');
        setSummaries(loadedSummaries);
      })
      .catch((err) => {
        if (!active) return;
        showError(err);
      })
      .finally(() => {
        if (active) setLoadingSummaries(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user, showError]);

  useEffect(() => {
    if (!authReady || !user || !profile) return;
    let active = true;

    setLoadingMonth(true);
    fetchMonthRecords(user.uid, activeMonthKey)
      .then((recordsMap) => {
        if (!active) return;
        setMonthRecords(recordsMap);
        const existingSum = summaries.find((s) => s.monthKey === activeMonthKey);
        void syncMonthSummaryFromRecords(
          user.uid,
          activeMonthKey,
          recordsMap,
          existingSum
        )
          .then((synced) => {
            if (!active) return;
            setSummaries((prev) => {
              const without = prev.filter((s) => s.monthKey !== activeMonthKey);
              if (!synced) return without;
              const next = [...without, synced];
              next.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
              return next;
            });
          })
          .catch(() => {
            // Non-blocking background sync
          });
      })
      .catch((err) => {
        if (!active) return;
        showError(err);
      })
      .finally(() => {
        if (active) setLoadingMonth(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user, profile?.userId, activeMonthKey, showError]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') return;
      setAuthError(
        lang === 'hi'
          ? 'लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।'
          : 'Sign-in could not be completed. Please try again.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('calendar');
    setAppNotice(null);
  };

  const applyLocalSummaryUpdate = useCallback(
    (monthKey: string, nextSummary: Omit<MonthlySummary, 'updatedAt'>, deleted: boolean) => {
      setSummaries((prev) => {
        const without = prev.filter((s) => s.monthKey !== monthKey);
        if (deleted) return without;
        const next = [...without, nextSummary];
        next.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
        return next;
      });
    },
    []
  );

  const handleMarkDay = useCallback(
    async (
      dateKey: string,
      payload: {
        status: AttendanceStatus;
        overtimeHours?: number;
        checkIn?: string;
        checkOut?: string;
        note?: string;
      }
    ) => {
      if (!user) return;
      const monthKey = dateKey.slice(0, 7);
      const summaryExists = summaries.some((s) => s.monthKey === monthKey);
      setSavingDate(dateKey);
      setAppNotice(null);
      try {
        const result = await saveAttendanceDay(
          user.uid,
          { date: dateKey, ...payload },
          monthRecords,
          summaryExists
        );
        setMonthRecords((prev) => {
          const next = new Map(prev);
          next.set(dateKey, result.record);
          return next;
        });
        applyLocalSummaryUpdate(monthKey, result.summary, result.deletedSummary);
      } catch (err) {
        showError(err);
      } finally {
        setSavingDate(null);
      }
    },
    [user, summaries, monthRecords, applyLocalSummaryUpdate, showError]
  );

  const handleClearDay = useCallback(
    async (dateKey: string) => {
      if (!user) return;
      const monthKey = dateKey.slice(0, 7);
      const summaryExists = summaries.some((s) => s.monthKey === monthKey);
      setSavingDate(dateKey);
      setAppNotice(null);
      try {
        const result = await clearAttendanceDay(
          user.uid,
          dateKey,
          monthRecords,
          summaryExists
        );
        setMonthRecords((prev) => {
          const next = new Map(prev);
          next.delete(dateKey);
          return next;
        });
        applyLocalSummaryUpdate(monthKey, result.summary, result.deletedSummary);
      } catch (err) {
        showError(err);
      } finally {
        setSavingDate(null);
      }
    },
    [user, summaries, monthRecords, applyLocalSummaryUpdate, showError]
  );

  const handleSaveSettings = async (updates: {
    displayName: string;
    workTitle: string;
    dailyRate: number;
    weeklyOffDay: number;
    language: Language;
  }) => {
    if (!user || !profile) return;
    setAppNotice(null);
    try {
      await updateUserProfile(user.uid, updates);
      setProfile({ ...profile, ...updates });
      setLang(updates.language);
    } catch (err) {
      showError(err);
      throw err;
    }
  };

  const handleChangeMonth = (year: number, monthIndex0: number, focusDate?: string) => {
    setActiveYear(year);
    setActiveMonth(monthIndex0);
    if (focusDate) {
      setSelectedDate(focusDate);
    } else {
      const todayStr = getTodayKey();
      const targetPrefix = formatMonthKey(year, monthIndex0);
      if (todayStr.startsWith(targetPrefix)) {
        setSelectedDate(todayStr);
      } else {
        setSelectedDate(`${targetPrefix}-01`);
      }
    }
    setActiveTab('calendar');
  };

  const handleJumpToday = () => {
    const now = new Date();
    setActiveYear(now.getFullYear());
    setActiveMonth(now.getMonth());
    setSelectedDate(getTodayKey());
  };

  const handleExportCsv = () => {
    if (!profile) return;
    if (activeTab === 'all_time') {
      exportAllTimeSummaryCsv(summaries, profile.dailyRate, lang);
    } else {
      exportMonthRecordsCsv(
        activeMonthKey,
        Array.from(monthRecords.values()),
        profile.dailyRate,
        lang
      );
    }
  };

  const isHi = lang === 'hi';

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-sm text-white/75">लोड हो रहा है...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthLanding
        lang={lang}
        onToggleLang={setLang}
        onSignIn={handleSignIn}
        authError={authError}
      />
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-sm text-white/75">
          {isHi ? 'आपका अटेंडेंस रजिस्टर तैयार हो रहा है...' : 'Loading your attendance register...'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="w-full border-b border-white/10 bg-[#1a2640]/55 backdrop-blur-md sticky top-0 z-30 no-print">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            हाज़िरी
          </button>

          <nav
            aria-label={isHi ? 'मुख्य नेविगेशन' : 'Primary navigation'}
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium overflow-x-auto"
          >
            {(
              [
                { id: 'calendar', label: isHi ? 'कैलेंडर' : 'Calendar' },
                { id: 'all_time', label: isHi ? 'ऑल टाइम' : 'All Time' },
                { id: 'settings', label: isHi ? 'सेटिंग्स' : 'Settings' },
              ] as Array<{ id: ActiveTab; label: string }>
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative h-16 flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-white font-semibold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#22C55E]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#052e16] bg-[#22C55E] rounded-xl hover:bg-[#16A34A] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isHi ? 'CSV डाउनलोड' : 'Export CSV'}
              </span>
              <span className="sm:hidden">CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {appNotice && (
          <div
            role={appNotice.type === 'error' ? 'alert' : 'status'}
            className={`mb-6 px-4 py-3 rounded-2xl border text-sm flex items-center justify-between gap-4 no-print ${
              appNotice.type === 'error'
                ? 'bg-[#FB7185]/15 border-[#FB7185]/40 text-[#FDA4AF]'
                : 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#86EFAC]'
            }`}
          >
            <span>{appNotice.message}</span>
            <button
              type="button"
              onClick={() => setAppNotice(null)}
              className="text-xs font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isHi ? 'बंद करें' : 'Dismiss'}
            </button>
          </div>
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            lang={lang}
            profile={profile}
            activeYear={activeYear}
            activeMonth={activeMonth}
            monthRecords={monthRecords}
            loadingMonth={loadingMonth}
            savingDate={savingDate}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onChangeMonth={(y, m) => handleChangeMonth(y, m)}
            onJumpToday={handleJumpToday}
            onMarkDay={handleMarkDay}
            onClearDay={handleClearDay}
            onOpenAllTime={() => setActiveTab('all_time')}
            onOpenPrint={() => setPrintMode('month')}
          />
        )}

        {activeTab === 'all_time' && (
          <AllTimeView
            uid={user.uid}
            lang={lang}
            profile={profile}
            summaries={summaries}
            loadingSummaries={loadingSummaries}
            onJumpToMonth={handleChangeMonth}
            onOpenPrint={() => setPrintMode('all_time')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            lang={lang}
            userEmail={user.email}
            profile={profile}
            onSave={handleSaveSettings}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <PrintPreviewModal
        open={printMode !== null}
        mode={printMode || 'month'}
        lang={lang}
        profile={profile}
        activeYear={activeYear}
        activeMonth={activeMonth}
        monthRecords={monthRecords}
        summaries={summaries}
        onClose={() => setPrintMode(null)}
        onExportCsv={handleExportCsv}
      />
    </div>
  );
}
