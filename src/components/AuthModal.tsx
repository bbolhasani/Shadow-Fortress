import { useEffect, useState } from 'react';
import { FolderCheck, LogIn, UserPlus, X } from 'lucide-react';
import { isOfflineStorageMode, loginAccount, registerAccount } from '../game/accountService';
import type { UserProfile } from '../game/types';

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (profile: UserProfile, offline: boolean) => void;
  onContinueGuest: () => void;
}

export function AuthModal({ onClose, onAuthenticated, onContinueGuest }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isShortViewport, setIsShortViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );

  useEffect(() => {
    const onResize = () => setIsShortViewport(window.innerHeight <= 520);
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const offlineStorage = isOfflineStorageMode();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await registerAccount(username, password)
          : await loginAccount(username, password);
      onAuthenticated(res.profile, res.offline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطای غیرمنتظره رخ داد.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#18101a]/80 p-2.5 touch-pan-y sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className={`dungeon-plaque flex max-h-full w-full flex-col overflow-y-auto rounded touch-pan-y ${
          isShortViewport
            ? 'max-w-lg gap-2 p-3'
            : 'max-w-sm gap-3 p-4 sm:gap-4 sm:p-6'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {mode === 'login' ? (
              <LogIn className="h-4 w-4 text-[#feae34] sm:h-5 sm:w-5" />
            ) : (
              <UserPlus className="h-4 w-4 text-[#52e3a4] sm:h-5 sm:w-5" />
            )}
            <h2
              id="auth-modal-title"
              className={`font-display tracking-wide text-[#fee761] ${
                isShortViewport ? 'text-lg' : 'text-xl sm:text-2xl'
              }`}
            >
              {mode === 'login' ? 'ورود به حساب' : 'ساخت حساب جدید'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="بستن"
            onClick={onClose}
            className={`dungeon-hud-plate flex cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761] ${
              isShortViewport ? 'h-7 w-7' : 'h-8 w-8'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`cursor-pointer rounded text-xs font-bold ${
              isShortViewport ? 'py-1.5' : 'py-2'
            } ${mode === 'login' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'}`}
          >
            ورود
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`cursor-pointer rounded text-xs font-bold ${
              isShortViewport ? 'py-1.5' : 'py-2'
            } ${mode === 'register' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'}`}
          >
            ثبت‌نام (+۶۰ سکه)
          </button>
        </div>

        <form onSubmit={handleSubmit} className={`flex flex-col ${isShortViewport ? 'gap-2' : 'gap-2.5 sm:gap-3'}`}>
          <div className={isShortViewport ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-2.5 sm:gap-3'}>
            <label className="flex flex-col gap-1 text-right text-xs font-bold text-[#c0cbdc]">
              نام کاربری
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="مثلاً: آریا یا aria_01"
                autoComplete="username"
                maxLength={24}
                required
                className={`rounded border-2 border-[#3f2631] bg-[#1e2136] px-2.5 text-sm font-medium text-[#f8f3e9] outline-none focus:border-[#fee761] ${
                  isShortViewport ? 'py-1.5' : 'py-2'
                }`}
              />
            </label>

            <label className="flex flex-col gap-1 text-right text-xs font-bold text-[#c0cbdc]">
              رمز عبور
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="حداقل ۴ کاراکتر"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                maxLength={64}
                required
                className={`rounded border-2 border-[#3f2631] bg-[#1e2136] px-2.5 text-sm font-medium text-[#f8f3e9] outline-none focus:border-[#fee761] ${
                  isShortViewport ? 'py-1.5' : 'py-2'
                }`}
              />
            </label>
          </div>

          {error && (
            <p className="rounded border border-[#e84537] bg-[#e84537]/15 px-3 py-1 text-center text-xs font-bold text-[#ff9f9b]">
              {error}
            </p>
          )}

          <div className={isShortViewport ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-2'}>
            <button
              type="submit"
              disabled={loading}
              className={`dungeon-btn-primary font-display w-full cursor-pointer rounded disabled:opacity-60 ${
                isShortViewport ? 'py-1.5 text-base' : 'mt-1 py-2 text-lg sm:py-2.5 sm:text-xl'
              }`}
            >
              {loading
                ? 'در حال بررسی...'
                : mode === 'login'
                ? 'ورود و بارگذاری ذخیره'
                : 'ساخت حساب و شروع'}
            </button>

            <button
              type="button"
              onClick={onContinueGuest}
              className={`dungeon-btn-secondary w-full cursor-pointer rounded text-xs font-bold ${
                isShortViewport ? 'py-1.5' : 'py-2'
              }`}
            >
              ادامه به‌عنوان مهمان
            </button>
          </div>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-center text-[10.5px] font-medium text-[#c0cbdc] sm:text-[11px]">
          <FolderCheck className="h-3.5 w-3.5 shrink-0 text-[#52e3a4]" />
          <span>
            {offlineStorage
              ? 'اطلاعات حساب به‌صورت محلی در دستگاه شما ذخیره می‌شود'
              : 'اطلاعات در پوشه data/users یا حافظه دستگاه ذخیره می‌شود'}
          </span>
        </div>
      </div>
    </div>
  );
}
