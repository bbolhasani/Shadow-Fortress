import { useEffect, useState } from 'react';
import { ShoppingBag, Trophy } from 'lucide-react';
import type { HudSnapshot, RunRank } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  walletCoins: number;
  forcedLandscape?: boolean;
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
  forcedLandscape = false,
  onResume,
  onRestart,
  onOpenShop,
  onTitle,
}: StatusModalProps) {
  const [isShortViewport, setIsShortViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );

  useEffect(() => {
    const onResize = () => {
      setIsShortViewport(window.innerHeight <= 520);
    };
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const isCompactLandscape = forcedLandscape || isShortViewport;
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

  const headerBlock = (
    <div className="flex flex-col items-center gap-1 sm:gap-1.5">
      {!isPaused && (
        <div className={`flex items-center gap-2.5 ${isCompactLandscape ? 'mb-0' : 'mb-0.5 sm:mb-1'}`}>
          <span
            className={`font-display flex items-center justify-center rounded border-3 bg-[#24151c] ${
              isCompactLandscape
                ? 'h-9 w-9 text-2xl'
                : 'h-10 w-10 text-2xl sm:h-12 sm:w-12 sm:text-3xl'
            } ${rankInfo.color}`}
            aria-label={`رتبه ${hud.rank}`}
          >
            {hud.rank}
          </span>
          <div className="flex flex-col items-start text-right">
            <span className="text-[11px] font-medium text-[#c0cbdc] sm:text-xs">رتبه شما</span>
            <span className={`text-xs font-extrabold sm:text-sm ${rankInfo.color.split(' ')[0]}`}>
              {rankInfo.labelFa}
            </span>
          </div>
        </div>
      )}

      <h2
        id="status-modal-title"
        className={`font-display text-stroke-sm leading-tight tracking-wide ${
          isCompactLandscape
            ? 'text-2xl'
            : 'text-3xl sm:text-4xl'
        } ${accent}`}
      >
        {heading}
      </h2>

      {!isPaused && hud.isNewRecord && (
        <div className="flex items-center gap-1 text-xs font-extrabold text-[#fee761] sm:text-sm">
          <Trophy className="h-3.5 w-3.5 shrink-0 text-[#feae34] sm:h-4 sm:w-4" />
          رکورد جدید ثبت شد!
        </div>
      )}

      {!isPaused && (
        <p className="max-w-xs text-xs font-medium leading-relaxed text-[#c0cbdc] sm:text-sm">
          {isVictory
            ? 'خدایگان دژ سایه‌ها مغلوب شد و دژ سایه‌ها برای همیشه آزاد گردید.'
            : `تا طبقه ${hud.floor.toLocaleString('fa-IR')} از ${hud.maxFloors.toLocaleString('fa-IR')} پیش رفتید.`}
        </p>
      )}
    </div>
  );

  const metricsGrid = (
    <div
      className={`grid w-full grid-cols-3 border-y-2 border-[#3f2631] ${
        isCompactLandscape ? 'gap-2 py-2' : 'gap-2 py-2.5 sm:gap-3 sm:py-4'
      }`}
    >
      <div className="flex flex-col items-center gap-0.5 sm:gap-1">
        <span className="text-[11px] font-medium text-[#c0cbdc] sm:text-xs">امتیاز</span>
        <span
          className={`font-display tabular-nums text-[#fee761] ${
            isCompactLandscape ? 'text-lg' : 'text-xl sm:text-2xl'
          }`}
        >
          {hud.score.toLocaleString('fa-IR')}
        </span>
      </div>
      <div className="flex flex-col items-center gap-0.5 sm:gap-1">
        <span className="text-[11px] font-medium text-[#c0cbdc] sm:text-xs">رکورد</span>
        <span
          className={`font-display tabular-nums text-[#f8f3e9] ${
            isCompactLandscape ? 'text-lg' : 'text-xl sm:text-2xl'
          }`}
        >
          {hud.bestScore.toLocaleString('fa-IR')}
        </span>
      </div>
      <div className="flex flex-col items-center gap-0.5 sm:gap-1">
        <span className="text-[11px] font-medium text-[#c0cbdc] sm:text-xs">
          {isVictory ? 'زمان' : 'دشمنان'}
        </span>
        <span
          className={`font-display tabular-nums text-[#f8f3e9] ${
            isCompactLandscape ? 'text-lg' : 'text-xl sm:text-2xl'
          }`}
        >
          {isVictory ? timeStr : hud.killsTotal.toLocaleString('fa-IR')}
        </span>
      </div>
    </div>
  );

  const coinsBar = !isPaused && (
    <div
      className={`dungeon-hud-plate grid w-full grid-cols-2 items-center gap-2 rounded border-[#feae34]/70 font-bold ${
        isCompactLandscape ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs sm:px-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0 whitespace-nowrap">
        <span className="text-[#c0cbdc]">سکه این نوبت:</span>
        <span
          className={`font-display tabular-nums text-[#fee761] ${
            isCompactLandscape ? 'text-sm' : 'text-base sm:text-lg'
          }`}
        >
          +{hud.coins.toLocaleString('fa-IR')}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0 whitespace-nowrap border-r border-[#3f2631] pr-2">
        <span className="text-[#c0cbdc]">موجودی:</span>
        <span
          className={`font-display tabular-nums text-[#52e3a4] ${
            isCompactLandscape ? 'text-sm' : 'text-base sm:text-lg'
          }`}
        >
          {walletCoins.toLocaleString('fa-IR')}
        </span>
      </div>
    </div>
  );

  const secondaryStats = !isPaused && (
    <div
      className={`flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 font-semibold text-[#c0cbdc] ${
        isCompactLandscape ? 'text-[10.5px]' : 'text-[11px] sm:text-xs'
      }`}
    >
      <span className="whitespace-nowrap">
        بهترین زنجیره:{' '}
        <span className="tabular-nums text-[#f8f3e9]">{hud.maxCombo.toLocaleString('fa-IR')}</span>
      </span>
      <span className="whitespace-nowrap">
        جاخالی دقیق:{' '}
        <span className="tabular-nums text-[#6ab0ff]">{hud.perfectDodges.toLocaleString('fa-IR')}</span>
      </span>
      <span className="whitespace-nowrap">
        طبقه بی‌آسیب:{' '}
        <span className="tabular-nums text-[#52e3a4]">{hud.perfectFloors.toLocaleString('fa-IR')}</span>
      </span>
    </div>
  );

  const actionButtons = (
    <div className={`flex w-full flex-col ${isCompactLandscape ? 'gap-2' : 'gap-2.5 sm:gap-3'}`}>
      {isPaused ? (
        <button
          type="button"
          onClick={onResume}
          className={`dungeon-btn-primary font-display w-full cursor-pointer rounded ${
            isCompactLandscape ? 'py-2 text-lg' : 'py-2.5 text-lg sm:py-3 sm:text-xl'
          }`}
        >
          ادامه بازی
        </button>
      ) : (
        <button
          type="button"
          data-start="true"
          onClick={onRestart}
          className={`dungeon-btn-primary font-display w-full cursor-pointer rounded ${
            isCompactLandscape ? 'py-2 text-lg' : 'py-2.5 text-lg sm:py-3 sm:text-xl'
          }`}
        >
          {isVictory ? 'بازی دوباره' : 'تلاش مجدد'}
        </button>
      )}

      <div className={`grid grid-cols-2 ${isCompactLandscape ? 'gap-2' : 'gap-2.5 sm:gap-3'}`}>
        {isPaused ? (
          <button
            type="button"
            onClick={onRestart}
            className={`dungeon-btn-secondary w-full cursor-pointer rounded font-bold ${
              isCompactLandscape ? 'py-1.5 text-xs' : 'py-2 text-xs sm:py-2.5 sm:text-sm'
            }`}
          >
            شروع از اول
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenShop}
            className={`dungeon-btn-secondary flex w-full cursor-pointer items-center justify-center gap-1.5 rounded font-bold text-[#fee761] ${
              isCompactLandscape ? 'py-1.5 text-xs' : 'py-2 text-xs sm:py-2.5 sm:text-sm'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            فروشگاه
          </button>
        )}
        <button
          type="button"
          onClick={onTitle}
          className={`dungeon-btn-secondary w-full cursor-pointer rounded font-bold ${
            isCompactLandscape ? 'py-1.5 text-xs' : 'py-2 text-xs sm:py-2.5 sm:text-sm'
          }`}
        >
          صفحه اصلی
        </button>
      </div>
    </div>
  );

  const credit = (
    <p className="text-[10px] font-semibold text-[#c0cbdc]/75 sm:text-[11px]">
      طراحی و توسعه{' '}
      <span dir="ltr" className="font-display tracking-wider text-[#fee761]/85">
        B&amp;B STUDIO
      </span>
    </p>
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#1f131b]/75 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] touch-pan-y sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      {isCompactLandscape && !isPaused ? (
        <div className="dungeon-plaque flex max-h-full w-full max-w-[560px] flex-col gap-2 overflow-y-auto rounded p-3.5 text-center touch-pan-y">
          <div className="grid grid-cols-[1fr_1.15fr] items-center gap-3.5">
            <div className="flex flex-col items-center justify-center gap-2">
              {headerBlock}
              {secondaryStats}
            </div>
            <div className="flex flex-col items-center gap-2">
              {metricsGrid}
              {coinsBar}
              {actionButtons}
            </div>
          </div>
          {credit}
        </div>
      ) : (
        <div
          className={`dungeon-plaque flex max-h-full w-full flex-col items-center overflow-y-auto rounded text-center touch-pan-y ${
            isCompactLandscape
              ? 'max-w-sm gap-2.5 p-3.5'
              : 'max-w-[360px] gap-3 p-4 sm:max-w-md sm:gap-4 sm:p-6'
          }`}
        >
          {headerBlock}
          {metricsGrid}
          {coinsBar}
          {secondaryStats}
          {actionButtons}
          {credit}
        </div>
      )}
    </div>
  );
}
