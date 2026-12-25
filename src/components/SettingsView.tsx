import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { SCHEMA_LIMITS, WEEKDAYS_EN, WEEKDAYS_HI } from '../lib/constants';
import type { Language, UserProfile } from '../types/attendance';

interface SettingsViewProps {
  lang: Language;
  userEmail: string | null;
  profile: UserProfile;
  onSave: (updates: {
    displayName: string;
    workTitle: string;
    dailyRate: number;
    weeklyOffDay: number;
    language: Language;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  lang,
  userEmail,
  profile,
  onSave,
  onSignOut,
}: SettingsViewProps) {
  const isHi = lang === 'hi';
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [workTitle, setWorkTitle] = useState(profile.workTitle);
  const [dailyRate, setDailyRate] = useState(String(profile.dailyRate || 0));
  const [weeklyOffDay, setWeeklyOffDay] = useState(profile.weeklyOffDay);
  const [language, setLanguage] = useState<Language>(profile.language);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setWorkTitle(profile.workTitle);
    setDailyRate(String(profile.dailyRate || 0));
    setWeeklyOffDay(profile.weeklyOffDay);
    setLanguage(profile.language);
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const rateNum = Math.min(
        SCHEMA_LIMITS.DAILY_RATE_MAX,
        Math.max(SCHEMA_LIMITS.DAILY_RATE_MIN, Number(dailyRate) || 0)
      );
      await onSave({
        displayName,
        workTitle,
        dailyRate: rateNum,
        weeklyOffDay,
        language,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const weekdays = isHi ? WEEKDAYS_HI : WEEKDAYS_EN;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F299B0] mb-1">
          SETTINGS
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          {isHi ? 'रजिस्टर सेटिंग्स' : 'Register Settings'}
        </h1>
        <p className="mt-1 text-sm text-white/65">
          {isHi
            ? 'दैनिक वेतन दर, साप्ताहिक छुट्टी और भाषा बदलें।'
            : 'Configure daily rate, weekly off day, and display language.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-surface rounded-3xl divide-y divide-white/10 overflow-hidden"
      >
        <div className="p-6 space-y-4">
          <div>
            <label
              htmlFor="settings-work-title"
              className="block text-xs font-medium text-white/80 mb-1.5"
            >
              {isHi ? 'रजिस्टर / कार्य का नाम' : 'Register / Workplace Name'}
            </label>
            <input
              id="settings-work-title"
              type="text"
              maxLength={SCHEMA_LIMITS.WORK_TITLE_MAX}
              value={workTitle}
              onChange={(e) => {
                setWorkTitle(e.target.value);
                setSavedNotice(false);
              }}
              className="w-full h-11 px-3.5 text-sm text-white bg-white/[0.07] border border-white/15 rounded-xl placeholder:text-white/40"
            />
          </div>

          <div>
            <label
              htmlFor="settings-display-name"
              className="block text-xs font-medium text-white/80 mb-1.5"
            >
              {isHi ? 'आपका नाम' : 'Your Name'}
            </label>
            <input
              id="settings-display-name"
              type="text"
              maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setSavedNotice(false);
              }}
              className="w-full h-11 px-3.5 text-sm text-white bg-white/[0.07] border border-white/15 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-daily-rate"
                className="block text-xs font-medium text-white/80 mb-1.5"
              >
                {isHi ? 'दैनिक वेतन (₹ प्रति Present)' : 'Daily Rate (₹ per Present)'}
              </label>
              <input
                id="settings-daily-rate"
                type="number"
                min={0}
                max={SCHEMA_LIMITS.DAILY_RATE_MAX}
                step="any"
                value={dailyRate}
                onChange={(e) => {
                  setDailyRate(e.target.value);
                  setSavedNotice(false);
                }}
                className="w-full h-11 px-3.5 font-mono text-sm text-white bg-white/[0.07] border border-white/15 rounded-xl tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="settings-weekly-off"
                className="block text-xs font-medium text-white/80 mb-1.5"
              >
                {isHi ? 'साप्ताहिक छुट्टी' : 'Weekly Off Day'}
              </label>
              <select
                id="settings-weekly-off"
                value={weeklyOffDay}
                onChange={(e) => {
                  setWeeklyOffDay(Number(e.target.value));
                  setSavedNotice(false);
                }}
                className="w-full h-11 px-3.5 text-sm text-white bg-white/[0.07] border border-white/15 rounded-xl cursor-pointer"
              >
                <option value={-1} className="bg-[#1f2e4d] text-white">
                  {isHi ? 'कोई नहीं' : 'None'}
                </option>
                {weekdays.map((day, idx) => (
                  <option key={day} value={idx} className="bg-[#1f2e4d] text-white">
                    {day}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-white/80 mb-2">
              {isHi ? 'भाषा (Language)' : 'Language'}
            </span>
            <div className="inline-flex bg-white/[0.08] border border-white/12 p-0.5 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setLanguage('hi');
                  setSavedNotice(false);
                }}
                className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  language === 'hi' ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white'
                }`}
              >
                हिन्दी
              </button>
              <button
                type="button"
                onClick={() => {
                  setLanguage('en');
                  setSavedNotice(false);
                }}
                className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  language === 'en' ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-white/[0.04] flex flex-wrap items-center justify-between gap-3">
          <div>
            {savedNotice && (
              <span className="text-xs font-medium text-[#4ADE80]">
                {isHi ? 'सेटिंग्स सफलतापूर्वक सेव हुईं।' : 'Settings saved.'}
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold text-[#052e16] bg-[#22C55E] rounded-xl hover:bg-[#16A34A] disabled:opacity-60 transition-colors cursor-pointer min-h-[42px]"
          >
            {saving
              ? isHi
                ? 'सेव हो रहा है...'
                : 'Saving...'
              : isHi
              ? 'बदलाव सेव करें'
              : 'Save Settings'}
          </button>
        </div>
      </form>

      <section className="glass-surface rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-white/60 mb-0.5">
            {isHi ? 'जुड़ा हुआ Google खाता' : 'Signed-in Google account'}
          </div>
          <div className="text-sm font-medium text-white">
            {userEmail || profile.displayName}
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#FDA4AF] bg-[#FB7185]/12 border border-[#FB7185]/40 rounded-xl hover:bg-[#FB7185]/22 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isHi ? 'लॉग आउट' : 'Sign Out'}</span>
        </button>
      </section>
    </div>
  );
}
