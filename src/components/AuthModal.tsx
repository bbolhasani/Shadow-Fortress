import { useState } from 'react';
import { FolderCheck, LogIn, UserPlus, X } from 'lucide-react';
import { loginAccount, registerAccount } from '../game/accountService';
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
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#18101a]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="dungeon-plaque flex w-full max-w-sm flex-col gap-4 rounded p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'login' ? (
              <LogIn className="h-5 w-5 text-[#feae34]" />
            ) : (
              <UserPlus className="h-5 w-5 text-[#52e3a4]" />
            )}
            <h2 id="auth-modal-title" className="font-display text-2xl tracking-wide text-[#fee761]">
              {mode === 'login' ? 'ورود به حساب' : 'ساخت حساب جدید'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="بستن"
            onClick={onClose}
            className="dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761]"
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
            className={`cursor-pointer rounded py-2 text-xs font-bold ${
              mode === 'login' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
            }`}
          >
            ورود
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`cursor-pointer rounded py-2 text-xs font-bold ${
              mode === 'register' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
            }`}
          >
            ثبت‌نام (+۶۰ سکه)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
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
              className="rounded border-2 border-[#3f2631] bg-[#1e2136] px-3 py-2 text-sm font-medium text-[#f8f3e9] outline-none focus:border-[#fee761]"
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
              className="rounded border-2 border-[#3f2631] bg-[#1e2136] px-3 py-2 text-sm font-medium text-[#f8f3e9] outline-none focus:border-[#fee761]"
            />
          </label>

          {error && (
            <p className="rounded border border-[#e84537] bg-[#e84537]/15 px-3 py-1.5 text-center text-xs font-bold text-[#ff9f9b]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="dungeon-btn-primary font-display mt-1 w-full cursor-pointer rounded py-2.5 text-xl disabled:opacity-60"
          >
            {loading
              ? 'در حال بررسی...'
              : mode === 'login'
              ? 'ورود و بارگذاری ذخیره'
              : 'ساخت حساب و شروع'}
          </button>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#c0cbdc]">
          <FolderCheck className="h-3.5 w-3.5 shrink-0 text-[#52e3a4]" />
          <span>اطلاعات شما در پوشه data/users برنامه ذخیره می‌شود</span>
        </div>

        <button
          type="button"
          onClick={onContinueGuest}
          className="dungeon-btn-secondary w-full cursor-pointer rounded py-2 text-xs font-bold"
        >
          ادامه به‌عنوان مهمان (بدون ذخیره آنلاین)
        </button>
      </div>
    </div>
  );
}
