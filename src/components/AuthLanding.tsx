import { useState } from 'react';
import { CalendarDays, Download, History } from 'lucide-react';
import type { Language } from '../types/attendance';

interface AuthLandingProps {
  lang: Language;
  onToggleLang: (next: Language) => void;
  onSignIn: () => Promise<void>;
  authError: string | null;
}

export function AuthLanding({
  lang,
  onToggleLang,
  onSignIn,
  authError,
}: AuthLandingProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const isHi = lang === 'hi';

  return (
    <div className="min-h-screen flex flex-col">
      <header className="w-full border-b border-white/10 bg-[#1a2640]/50 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            हाज़िरी
          </span>

          <div className="flex items-center bg-white/[0.08] border border-white/12 p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => onToggleLang('hi')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isHi ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white'
              }`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !isHi ? 'bg-white text-[#111827]' : 'text-white/70 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-12 lg:py-20 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F299B0] mb-3">
              ATTENDANCE CALENDAR
            </div>
            <h1 className="text-[clamp(2rem,3.8vw,3.1rem)] font-bold text-white leading-[1.16] tracking-tight text-balance mb-5">
              {isHi
                ? 'कैलेंडर में तारीख दबाएँ और तुरंत अटेंडेंस दर्ज करें'
                : 'Tap any calendar date to mark attendance instantly'}
            </h1>
            <p className="text-base text-white/75 leading-relaxed max-w-xl mb-8">
              {isHi
                ? 'Present के लिए हरा डॉट, All Time के लिए नीला डॉट, Absent के लिए लाल डॉट और हाफ डे — हर महीने व पूरे समय का साफ हिसाब और CSV रिपोर्ट।'
                : 'Green dot for Present, blue dot for All Time, red dot for Absent, plus Half Day tracking, monthly summaries, and CSV export.'}
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleClick}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold bg-[#22C55E] text-[#052e16] rounded-xl hover:bg-[#16A34A] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[46px] shadow-lg shadow-[#22C55E]/25"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.28-.96 2.36-2.05 3.09v2.56h3.32c1.94-1.79 3.06-4.43 3.06-7.53 0-.29-.03-.58-.06-.85z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.17 21c2.77 0 5.1-.92 6.8-2.49l-3.32-2.56c-.92.62-2.1.99-3.48.99-2.67 0-4.94-1.8-5.75-4.23H3v2.65C4.71 18.74 8.17 21 12.17 21z"
                  />
                  <path
                    fill="currentColor"
                    d="M6.42 12.71a5.4 5.4 0 0 1 0-3.42V6.64H3a8.99 8.99 0 0 0 0 8.72l3.42-2.65z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.17 7.06c1.51 0 2.86.52 3.92 1.54l2.94-2.94C17.26 3.99 14.94 3 12.17 3 8.17 3 4.71 5.26 3 8.64l3.42 2.65c.81-2.43 3.08-4.23 5.75-4.23z"
                  />
                </svg>
                {signingIn
                  ? isHi
                    ? 'लॉगिन हो रहा है...'
                    : 'Signing in...'
                  : isHi
                  ? 'Google से शुरू करें'
                  : 'Continue with Google'}
              </button>
              <span className="text-xs text-white/60">
                {isHi
                  ? 'आपका डेटा सुरक्षित रूप से सेव रहता है'
                  : 'Your attendance syncs privately to your account'}
              </span>
            </div>

            {authError && (
              <p
                role="alert"
                className="mt-4 text-sm text-[#FDA4AF] bg-[#FB7185]/15 border border-[#FB7185]/40 rounded-xl px-4 py-2.5 max-w-lg"
              >
                {authError}
              </p>
            )}
          </div>

          {/* Right Dot Legend Glass Card */}
          <div className="lg:col-span-5 glass-surface rounded-[28px] p-6 sm:p-7">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F299B0] mb-4">
              {isHi ? 'डॉट संकेत' : 'DOT INDICATORS'}
            </div>
            <div className="divide-y divide-white/10">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#22C55E] shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {isHi ? 'Present (उपस्थित)' : 'Present'}
                    </div>
                    <div className="text-xs text-white/60">
                      {isHi ? 'हरा डॉट · फुल डे' : 'Green dot · Full Day'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm text-[#4ADE80] tabular-nums">1.0</span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 shrink-0">
                    <span className="w-3 h-3 rounded-full bg-[#22C55E]" />
                    <span className="w-3 h-3 rounded-full bg-[#38BDF8]" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {isHi ? 'Present + All Time' : 'Present + All Time'}
                    </div>
                    <div className="text-xs text-white/60">
                      {isHi ? 'हरा + नीला डॉट साथ में' : 'Green + Blue dots together'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-xs text-[#7DD3FC] tabular-nums">OT</span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#FB7185] shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {isHi ? 'Absent (अनुपस्थित)' : 'Absent'}
                    </div>
                    <div className="text-xs text-white/60">
                      {isHi ? 'लाल डॉट · गैरहाज़िर' : 'Red dot · Absent'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm text-[#FDA4AF] tabular-nums">0.0</span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#FBBF24] shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {isHi ? 'Half Day (हाफ डे)' : 'Half Day'}
                    </div>
                    <div className="text-xs text-white/60">
                      {isHi ? 'पीला डॉट · आधा दिन' : 'Amber dot · Half shift'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm text-[#FCD34D] tabular-nums">0.5</span>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-xs text-white/70">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
                <span>{isHi ? 'कैलेंडर' : 'Calendar'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />
                <span>{isHi ? 'ऑल टाइम' : 'All Time'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-[#F299B0] shrink-0" />
                <span>CSV</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
