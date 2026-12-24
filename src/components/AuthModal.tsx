import { useEffect, useState } from 'react';
import { Cloud, Globe, ShieldCheck, X } from 'lucide-react';
import { loadOrCreateCloudProfile, signInWithGoogleCloud } from '../lib/cloudAccountService';
import type { UserProfile } from '../game/types';

interface AuthModalProps {
  guestProfile: UserProfile;
  onClose: () => void;
  onAuthenticated: (profile: UserProfile, uid: string) => void;
  onContinueGuest: () => void;
}

export function AuthModal({
  guestProfile,
  onClose,
  onAuthenticated,
  onContinueGuest,
}: AuthModalProps) {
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

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const user = await signInWithGoogleCloud();
      const loaded = await loadOrCreateCloudProfile(user, guestProfile);
      onAuthenticated(loaded, user.uid);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setError('ورود لغو شد. می‌توانید دوباره تلاش کنید.');
      } else if (msg.includes('popup-blocked')) {
        setError('مرورگر پنجره ورود را مسدود کرد. اجازه باز شدن پنجره را بدهید.');
      } else {
        setError('ارتباط با حساب گوگل برقرار نشد. لطفاً دوباره امتحان کنید.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#18101a]/82 p-2.5 touch-pan-y sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className={`dungeon-plaque flex max-h-full w-full flex-col overflow-y-auto rounded touch-pan-y ${
          isShortViewport ? 'max-w-md gap-2.5 p-3.5' : 'max-w-sm gap-4 p-5 sm:p-6'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-[#52e3a4]" />
            <h2
              id="auth-modal-title"
              className={`font-display tracking-wide text-[#fee761] ${
                isShortViewport ? 'text-lg' : 'text-xl sm:text-2xl'
              }`}
            >
              حساب ابری دژ سایه‌ها
            </h2>
          </div>
          <button
            type="button"
            aria-label="بستن"
            disabled={loading}
            onClick={onClose}
            className="dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761] disabled:opacity-45"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2 rounded border border-[#52607c]/60 bg-[#202438]/75 p-3 text-right text-xs leading-relaxed text-[#c0cbdc]">
          <div className="flex items-center gap-2 font-bold text-[#f8f3e9]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#52e3a4]" />
            <span>ذخیره همیشگی روی سرور ابری</span>
          </div>
          <p>
            با ورود از طریق حساب گوگل، سکه‌ها، قهرمان‌های خریداری‌شده، ارتقاها، گردونه شانس،
            مأموریت‌ها و رکورد شما در همه دستگاه‌ها همگام می‌شود و در{' '}
            <strong className="text-[#fee761]">جدول رده‌بندی جهانی</strong> ثبت می‌گردد.
          </p>
        </div>

        {error && (
          <p className="rounded border border-[#e84537] bg-[#e84537]/15 px-3 py-2 text-center text-xs font-bold text-[#ff9f9b]">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="google-signin-btn"
            disabled={loading}
            onClick={() => void handleGoogleSignIn()}
            className="dungeon-btn-primary font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded py-2.5 text-lg tracking-wide disabled:opacity-60"
          >
            <Globe className="h-5 w-5" />
            {loading ? 'در حال اتصال...' : 'ورود با حساب گوگل'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onContinueGuest}
            className="dungeon-btn-secondary w-full cursor-pointer rounded py-2 text-xs font-bold"
          >
            ادامه به‌عنوان مهمان (ذخیره روی دستگاه)
          </button>
        </div>

        <p className="text-center text-[10.5px] font-medium text-[#8b9bb4]">
          اگر برای اولین بار وارد می‌شوید، پیشرفت مهمان فعلی شما به حساب ابری منتقل می‌شود.
        </p>
      </div>
    </div>
  );
}
