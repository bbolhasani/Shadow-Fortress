import { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import {
  WHEEL_PRIZES,
  canSpinWheelToday,
  type WheelPrize,
} from '../game/meta';
import type { UserProfile } from '../game/types';

interface LuckyWheelModalProps {
  profile: UserProfile;
  forcedLandscape?: boolean;
  onClose: () => void;
  onSpinWheel: () => Promise<{ prize: WheelPrize; prizeIndex: number }>;
}

const SEG_COUNT = WHEEL_PRIZES.length;
const SEG_ANGLE = 360 / SEG_COUNT;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function LuckyWheelModal({
  profile,
  forcedLandscape = false,
  onClose,
  onSpinWheel,
}: LuckyWheelModalProps) {
  const [rotation, setRotation] = useState(0);
  const [requesting, setRequesting] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<WheelPrize | null>(null);
  const [spinError, setSpinError] = useState<string | null>(null);
  const [isShortViewport, setIsShortViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const tickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsShortViewport(window.innerHeight <= 520);
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (tickTimerRef.current !== null) window.clearInterval(tickTimerRef.current);
      audioRef.current?.close?.().catch(() => undefined);
    };
  }, []);

  const canSpin = canSpinWheelToday(profile) && !requesting && !spinning && wonPrize === null;
  const isCompact = forcedLandscape || isShortViewport;

  const playTick = () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioRef.current) audioRef.current = new Ctx();
      const ctx = audioRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620 + Math.random() * 140, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // ignore audio failures
    }
  };

  const handleSpin = async () => {
    if (!canSpin) return;
    setSpinError(null);
    setRequesting(true);
    let prize: WheelPrize;
    let prizeIdx: number;
    try {
      const result = await onSpinWheel();
      prize = result.prize;
      prizeIdx = result.prizeIndex;
    } catch (err) {
      setRequesting(false);
      setSpinError(err instanceof Error ? err.message : 'خطا در چرخاندن گردونه.');
      return;
    }
    setRequesting(false);

    // Segment center measured clockwise from top (0 deg)
    const segCenter = prizeIdx * SEG_ANGLE + SEG_ANGLE * 0.5;
    // Rotate wheel clockwise so segCenter lands directly under top pointer (0 deg)
    const jitter = (Math.random() - 0.5) * (SEG_ANGLE * 0.45);
    const extraSpins = 5 + Math.floor(Math.random() * 2);
    const targetMod = (360 - (segCenter + jitter) + 360) % 360;
    const nextRotation = rotation + extraSpins * 360 + targetMod;

    setSpinning(true);
    setRotation(nextRotation);

    let tickCount = 0;
    playTick();
    tickTimerRef.current = window.setInterval(() => {
      tickCount += 1;
      if (tickCount < 14) playTick();
    }, 230);

    timerRef.current = window.setTimeout(() => {
      if (tickTimerRef.current !== null) {
        window.clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      setSpinning(false);
      setWonPrize(prize);
    }, 3650);
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#18101a]/82 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wheel-modal-title"
    >
      <div
        className={`dungeon-plaque flex max-h-full w-full flex-col items-center overflow-y-auto rounded touch-pan-y ${
          isCompact ? 'max-w-lg gap-2 p-3' : 'max-w-md gap-3 p-4 sm:p-5'
        }`}
      >
        {/* Header */}
        <div className="flex w-full shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-[#feae34]" />
            <h2
              id="wheel-modal-title"
              className={`font-display tracking-wide text-[#fee761] ${isCompact ? 'text-xl' : 'text-2xl'}`}
            >
              گردونه شانس روزانه
            </h2>
          </div>
          <button
            type="button"
            aria-label="بستن"
            disabled={spinning}
            onClick={onClose}
            className="dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761] disabled:opacity-45"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Wheel SVG + Pointer */}
        <div
          className={`relative flex shrink-0 items-center justify-center ${
            isCompact ? 'h-48 w-48' : 'h-64 w-64 sm:h-72 sm:w-72'
          }`}
        >
          {/* Top Pointer */}
          <svg
            viewBox="0 0 36 32"
            className="pointer-events-none absolute -top-2 z-20 h-7 w-7 drop-shadow-[0_3px_2px_rgba(0,0,0,0.65)]"
            aria-hidden="true"
          >
            <polygon
              points="18,30 3,4 33,4"
              fill="#fee761"
              stroke="#3f2631"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>

          {/* Outer Brass Rim */}
          <div
            className="relative flex h-full w-full items-center justify-center rounded-full border-4 border-[#feae34] bg-[#24151c] p-1.5"
            style={{
              boxShadow: '0 6px 0 #3f2631, inset 0 0 18px rgba(0,0,0,0.65)',
            }}
          >
            <svg
              viewBox="0 0 260 260"
              className="h-full w-full"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? 'transform 3.6s cubic-bezier(0.14, 0.82, 0.22, 1)'
                  : 'none',
              }}
              aria-label="گردونه جوایز"
            >
              {WHEEL_PRIZES.map((prize, i) => {
                const start = i * SEG_ANGLE;
                const end = start + SEG_ANGLE;
                const mid = start + SEG_ANGLE * 0.5;
                const textPos = polarToCartesian(130, 130, 82, mid);
                return (
                  <g key={prize.id}>
                    <path
                      d={buildWedgePath(130, 130, 124, start, end)}
                      fill={prize.color}
                      stroke="#3f2631"
                      strokeWidth="3"
                    />
                    <g transform={`translate(${textPos.x}, ${textPos.y}) rotate(${mid})`}>
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fill={prize.textColor}
                        fontSize="11.5"
                        fontWeight="800"
                        style={{ fontFamily: 'Vazirmatn, sans-serif' }}
                      >
                        {prize.labelFa}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Center Hub */}
              <circle cx="130" cy="130" r="22" fill="#feae34" stroke="#3f2631" strokeWidth="4" />
              <circle cx="130" cy="130" r="9" fill="#fee761" />
            </svg>
          </div>
        </div>

        {/* Result or Status */}
        {spinError ? (
          <p className="w-full rounded border border-[#e84537] bg-[#e84537]/16 px-3 py-2 text-center text-xs font-bold text-[#ffb1ac]">
            {spinError}
          </p>
        ) : wonPrize ? (
          <div className="flex w-full items-center justify-center gap-2 rounded border-2 border-[#52e3a4] bg-[#52e3a4]/16 px-3 py-2 text-center">
            <Sparkles className="h-5 w-5 shrink-0 text-[#fee761]" />
            <span className="text-sm font-extrabold text-[#f8f3e9]">
              تبریک! جایزه امروز:{' '}
              <span className="text-[#fee761]">{wonPrize.labelFa}</span>
            </span>
          </div>
        ) : spinning ? (
          <p className="text-center text-xs font-bold text-[#fee761]">
            گردونه در حال چرخش است...
          </p>
        ) : !canSpinWheelToday(profile) ? (
          <p className="w-full rounded border border-[#52607c] bg-[#202438]/75 px-3 py-2 text-center text-xs font-bold text-[#c0cbdc]">
            امروز گردونه را چرخانده‌اید. فردا دوباره سر بزنید!
          </p>
        ) : (
          <p className="text-center text-xs font-medium text-[#c0cbdc]">
            هر روز یک چرخش رایگان برای دریافت سکه و معجون!
          </p>
        )}

        {/* Action Button */}
        <div className="flex w-full gap-2">
          {canSpin ? (
            <button
              type="button"
              data-testid="spin-wheel-btn"
              onClick={() => void handleSpin()}
              className="dungeon-btn-primary font-display flex-1 cursor-pointer rounded py-2.5 text-xl tracking-wide"
            >
              بچرخان!
            </button>
          ) : requesting || spinning ? (
            <button
              type="button"
              disabled
              className="dungeon-btn-primary font-display flex-1 rounded py-2.5 text-lg opacity-75"
            >
              در حال چرخش...
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="dungeon-btn-secondary flex-1 cursor-pointer rounded py-2.5 text-sm font-bold"
            >
              بازگشت
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
