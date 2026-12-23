import { ShoppingBag, Trophy } from 'lucide-react';
import type { HudSnapshot, RunRank } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  walletCoins: number;
  onResume: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onTitle: () => void;
}

const RANK_STYLE: Record<RunRank, { color: string; labelFa: string }> = {
  S: { color: 'text-[#fee761] border-[#fee761]', labelFa: 'افسانه‌ای' },
  A: { color: 'text-[#52e3a4] border-[#52e3a4]', labelFa: 'عالی' },
  B: { color: 'text-[#6ab0ff] border-[#6ab0ff]', labelFa: 'خوب' },
  C: { color: 'text-[#f8f3e9] border-[#8b9bb4]', labelFa: 'قابل قبول' },
  D: { color: 'text-[#c0cbdc] border-[#52607c]', labelFa: 'نیاز به تمرین' },
};

export function StatusModal({
  hud,
  walletCoins,
  onResume,
  onRestart,
  onOpenShop,
  onTitle,
}: StatusModalProps) {
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';

  const heading = isPaused
    ? 'بازی متوقف شد'
    : isVictory
    ? 'پیروزی در دژ سایه‌ها!'
    : 'شکست خوردید';

  const accent = isVictory
    ? 'text-[#fee761]'
    : isPaused
    ? 'text-[#f8f3e9]'
    : 'text-[#ff706d]';

  const rankInfo = RANK_STYLE[hud.rank];
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = hud.elapsedSeconds % 60;
  const timeStr = `${mins.toLocaleString('fa-IR')}:${secs.toString().padStart(2, '0').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])}`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#1f131b]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      <div className="dungeon-plaque flex w-full max-w-md flex-col items-center gap-5 rounded p-7 text-center">
        <div className="flex flex-col items-center gap-1.5">
          {!isPaused && (
            <div className="mb-1 flex items-center gap-3">
              <span
                className={`font-display flex h-12 w-12 items-center justify-center rounded border-3 bg-[#24151c] text-3xl ${rankInfo.color}`}
                aria-label={`رتبه ${hud.rank}`}
              >
                {hud.rank}
              </span>
              <div className="flex flex-col items-start text-right">
                <span className="text-xs font-medium text-[#c0cbdc]">رتبه شما</span>
                <span className={`text-sm font-extrabold ${rankInfo.color.split(' ')[0]}`}>
                  {rankInfo.labelFa}
                </span>
              </div>
            </div>
          )}

          <h2
            id="status-modal-title"
            className={`font-display text-stroke-sm text-4xl tracking-wide ${accent}`}
          >
            {heading}
          </h2>

          {!isPaused && hud.isNewRecord && (
            <div className="mt-1 flex items-center gap-1.5 text-sm font-extrabold text-[#fee761]">
              <Trophy className="h-4 w-4 text-[#feae34]" />
              رکورد جدید ثبت شد!
            </div>
          )}

          {!isPaused && (
            <p className="text-sm font-medium text-[#c0cbdc]">
              {isVictory
                ? 'پادشاه ابدی سایه‌ها مغلوب شد و دژ سایه‌ها آزاد گردید.'
                : `تا طبقه ${hud.floor.toLocaleString('fa-IR')} از ${hud.maxFloors.toLocaleString('fa-IR')} پیش رفتید.`}
            </p>
          )}
        </div>

        {/* Primary 3 tabular-nums metric tiles */}
        <div className="grid w-full grid-cols-3 gap-3 border-y-2 border-[#3f2631] py-4">
          <div className="flex flex-col items-center gap-1">
            <span className="text-xs font-medium text-[#c0cbdc]">امتیاز</span>
            <span className="font-display text-2xl tabular-nums text-[#fee761]">
              {hud.score.toLocaleString('fa-IR')}
            </span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-xs font-medium text-[#c0cbdc]">رکورد</span>
            <span className="font-display text-2xl tabular-nums text-[#f8f3e9]">
              {hud.bestScore.toLocaleString('fa-IR')}
            </span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-xs font-medium text-[#c0cbdc]">
              {isVictory ? 'زمان' : 'دشمنان'}
            </span>
            <span className="font-display text-2xl tabular-nums text-[#f8f3e9]">
              {isVictory ? timeStr : hud.killsTotal.toLocaleString('fa-IR')}
            </span>
          </div>
        </div>

        {/* Earned coins highlight */}
        {!isPaused && (
          <div className="dungeon-hud-plate flex w-full items-center justify-between rounded border-[#feae34]/70 px-4 py-2 text-xs font-bold">
            <span className="text-[#c0cbdc]">سکه این نوبت:</span>
            <span className="font-display text-lg tabular-nums text-[#fee761]">
              +{hud.coins.toLocaleString('fa-IR')}
            </span>
            <span className="text-[#c0cbdc]">موجودی کل:</span>
            <span className="font-display text-lg tabular-nums text-[#52e3a4]">
              {walletCoins.toLocaleString('fa-IR')}
            </span>
          </div>
        )}

        {/* Quiet secondary performance breakdown */}
        {!isPaused && (
          <div className="flex w-full items-center justify-center gap-3 text-xs font-semibold text-[#c0cbdc]">
            <span>
              بهترین زنجیره:{' '}
              <span className="tabular-nums text-[#f8f3e9]">{hud.maxCombo.toLocaleString('fa-IR')}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              جاخالی دقیق:{' '}
              <span className="tabular-nums text-[#6ab0ff]">{hud.perfectDodges.toLocaleString('fa-IR')}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              طبقه بی‌آسیب:{' '}
              <span className="tabular-nums text-[#52e3a4]">{hud.perfectFloors.toLocaleString('fa-IR')}</span>
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex w-full flex-col gap-3">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="dungeon-btn-primary font-display w-full cursor-pointer rounded py-3 text-xl"
            >
              ادامه بازی
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="dungeon-btn-primary font-display w-full cursor-pointer rounded py-3 text-xl"
            >
              {isVictory ? 'بازی دوباره' : 'تلاش مجدد'}
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            {isPaused ? (
              <button
                type="button"
                onClick={onRestart}
                className="dungeon-btn-secondary w-full cursor-pointer rounded py-2.5 text-sm font-bold"
              >
                شروع از اول
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenShop}
                className="dungeon-btn-secondary flex w-full cursor-pointer items-center justify-center gap-1.5 rounded py-2.5 text-sm font-bold text-[#fee761]"
              >
                <ShoppingBag className="h-4 w-4" />
                فروشگاه
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className="dungeon-btn-secondary w-full cursor-pointer rounded py-2.5 text-sm font-bold"
            >
              صفحه اصلی
            </button>
          </div>
        </div>

        <p className="text-[11px] font-semibold text-[#c0cbdc]/75">
          طراحی و توسعه <span dir="ltr" className="font-display tracking-wider text-[#fee761]/85">B&amp;B STUDIO</span>
        </p>
      </div>
    </div>
  );
}
