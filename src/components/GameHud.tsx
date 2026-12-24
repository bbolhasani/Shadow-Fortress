import { useEffect, useRef } from 'react';
import { Volume2, VolumeX, Pause, RotateCcw, RotateCw, Zap } from 'lucide-react';
import { ITEM_SPRITES } from '../game/tilemap';
import { RELICS, WEAPONS, type HudSnapshot } from '../game/types';
import { SpriteIcon } from './SpriteIcon';

interface GameHudProps {
  hud: HudSnapshot;
  isTouchDevice?: boolean;
  forcedLandscape?: boolean;
  onToggleRotate?: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onUsePotion: () => void;
  onUseSkill: () => void;
}

function HeartIcon({ state }: { state: 'full' | 'empty' }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 sm:h-6 sm:w-6" aria-hidden="true">
      <path
        d="M12 21s-7.5-4.7-9.6-9.2C.9 8.5 2.7 4.8 6.4 4.3c2-.3 3.9.7 5.6 2.5 1.7-1.8 3.6-2.8 5.6-2.5 3.7.5 5.5 4.2 4 7.5C19.5 16.3 12 21 12 21z"
        fill={state === 'full' ? '#e84537' : '#2c2230'}
        stroke="#3f2631"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {state === 'full' && (
        <>
          <path d="M6.8 8.3c.6-1 1.7-1.5 2.8-1.4" stroke="#ff9f9b" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M12 18.2s5.2-3.3 7-6.8" stroke="#b92a22" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.65" />
        </>
      )}
    </svg>
  );
}

function ShieldPip() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true">
      <path
        d="M12 2.5L20 6v6.2c0 4.8-3.4 8-8 9.3-4.6-1.3-8-4.5-8-9.3V6l8-3.5z"
        fill="#6ab0ff"
        stroke="#3f2631"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M12 5.2L17 7.4v4.4" stroke="#d5e9ff" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function GameHud({
  hud,
  isTouchDevice = false,
  forcedLandscape = false,
  onToggleRotate,
  onToggleMute,
  onTogglePause,
  onRestart,
  onUsePotion,
  onUseSkill,
}: GameHudProps) {
  const ghostBarRef = useRef<HTMLDivElement>(null);
  const bossPct = hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (ghostBarRef.current) {
        ghostBarRef.current.style.width = `${bossPct}%`;
      }
    }, 180);
    return () => window.clearTimeout(t);
  }, [bossPct]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-3 md:p-4"
      style={{
        paddingTop: 'max(8px, env(safe-area-inset-top))',
        paddingLeft: 'max(10px, env(safe-area-inset-left))',
        paddingRight: 'max(10px, env(safe-area-inset-right))',
        paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Row: Vitality Cluster (Right in RTL) · Boss Bar (Center) · Score & Controls (Left in RTL) */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Right (Start in RTL): Vitality, Shield, Weapon, Potion */}
        <div className="flex flex-col items-start gap-1.5 sm:gap-2">
          <div className="dungeon-hud-plate flex items-center gap-1.5 rounded px-2 py-1 sm:gap-2 sm:px-3 sm:py-1.5">
            <div className="flex items-center gap-0.5" aria-label={`جان: ${hud.hp} از ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, i) => (
                <HeartIcon key={i} state={i < hud.hp ? 'full' : 'empty'} />
              ))}
            </div>
            {hud.shield > 0 && (
              <div className="flex items-center gap-0.5 border-r-2 border-[#3f2631] pr-1.5 sm:pr-2" aria-label={`سپر: ${hud.shield}`}>
                {Array.from({ length: hud.shield }).map((_, i) => (
                  <ShieldPip key={i} />
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Active Weapon Plate */}
            <div className="dungeon-hud-plate flex items-center gap-1 rounded px-2 py-1 sm:gap-1.5 sm:px-2.5">
              <SpriteIcon coord={WEAPONS[hud.weaponId].sprite} size={18} />
              <span className="text-[11px] font-bold whitespace-nowrap text-[#f8f3e9] sm:text-xs">
                {hud.weaponNameFa}
              </span>
            </div>

            {/* Interactive Red Potion [Q] Slot */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onUsePotion();
              }}
              aria-label={`استفاده از معجون جان (${hud.potions} عدد)`}
              className={`dungeon-hud-plate pointer-events-auto flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 transition-transform active:scale-95 sm:px-2 ${
                hud.potions > 0 && hud.hp < hud.maxHp
                  ? 'border-[#ff706d] opacity-100'
                  : 'opacity-85'
              }`}
            >
              <SpriteIcon coord={ITEM_SPRITES.potionRed} size={18} />
              <span className="text-[11px] font-bold tabular-nums text-[#fee761] sm:text-xs">
                {hud.potions.toLocaleString('fa-IR')}
              </span>
              {!isTouchDevice && (
                <span className="text-[10px] font-semibold text-[#c0cbdc]">Q</span>
              )}
            </button>

            {/* Active Hero Skill [F] Slot */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-skill-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onUseSkill();
              }}
              aria-label={`مهارت ویژه: ${hud.skillNameFa}`}
              className={`dungeon-hud-plate pointer-events-auto relative flex cursor-pointer items-center gap-1 overflow-hidden rounded px-2 py-1 transition-transform active:scale-95 ${
                hud.skillReadyRatio >= 0.99
                  ? 'border-[#b97aff] text-[#fee761] opacity-100'
                  : 'text-[#c0cbdc] opacity-75'
              }`}
            >
              {hud.skillReadyRatio < 0.99 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 bg-[#b97aff]/28"
                  style={{ width: `${Math.round(hud.skillReadyRatio * 100)}%` }}
                />
              )}
              <Zap className={`relative h-3.5 w-3.5 shrink-0 ${hud.skillReadyRatio >= 0.99 ? 'text-[#fee761]' : 'text-[#b97aff]'}`} />
              <span className="relative hidden text-[11px] font-bold whitespace-nowrap sm:inline">
                {hud.skillNameFa}
              </span>
              {!isTouchDevice && (
                <span className="relative text-[10px] font-extrabold text-[#c0cbdc]">F</span>
              )}
            </button>
          </div>

          {/* Collected Relics Strip */}
          {hud.relics.length > 0 && (
            <div className="flex flex-wrap items-center gap-1" aria-label="طلسم‌های فعال">
              {hud.relics.map((rid) => {
                const def = RELICS[rid];
                return (
                  <div
                    key={rid}
                    title={`${def.nameFa}: ${def.descFa}`}
                    className="dungeon-hud-plate pointer-events-auto flex items-center gap-1 rounded px-1.5 py-0.5"
                    style={{ borderColor: def.color }}
                  >
                    <SpriteIcon coord={def.sprite} size={15} />
                    <span className="hidden text-[10px] font-bold text-[#f8f3e9] md:inline">
                      {def.nameFa}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Center Top: Boss Health Bar (only when boss is alive) */}
        {hud.bossNameFa && (
          <div className="dungeon-hud-plate hidden w-full max-w-sm flex-col gap-1 rounded px-3 py-2 md:flex">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#c77dff]">{hud.bossNameFa}</span>
              <span className="tabular-nums text-[#f8f3e9]">
                {hud.bossHp.toLocaleString('fa-IR')} / {hud.bossMaxHp.toLocaleString('fa-IR')}
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-sm border-2 border-[#3f2631] bg-[#24151c]">
              <div
                ref={ghostBarRef}
                className="absolute inset-y-0 right-0 bg-[#fee761]/80 transition-all duration-300"
                style={{ width: `${bossPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-[#e84537]"
                style={{ width: `${bossPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Left (End in RTL): Floor, Score, Coins & Utility Buttons */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            {isTouchDevice && onToggleRotate && (
              <button
                type="button"
                tabIndex={-1}
                aria-label={forcedLandscape ? 'بازگشت به حالت عمودی' : 'چرخش به حالت افقی'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleRotate();
                }}
                className={`dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded sm:h-9 sm:w-9 ${
                  forcedLandscape
                    ? 'border-[#fee761] text-[#fee761]'
                    : 'text-[#f8f3e9] hover:border-[#fee761]'
                }`}
              >
                <RotateCw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'فعال کردن صدا' : 'قطع صدا'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761] sm:h-9 sm:w-9"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="توقف بازی"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761] sm:h-9 sm:w-9"
            >
              <Pause className="h-4 w-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="شروع دوباره"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761] sm:h-9 sm:w-9"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="dungeon-hud-plate flex items-center gap-2 rounded px-2 py-1 text-xs font-bold sm:gap-3 sm:px-3 sm:text-sm">
            <span className="whitespace-nowrap text-[#c0cbdc]">
              <span className="hidden sm:inline">طبقه </span>
              <span className="tabular-nums text-[#f8f3e9]">
                {hud.gameMode === 'endless'
                  ? `${hud.floor.toLocaleString('fa-IR')} ∞`
                  : `${hud.floor.toLocaleString('fa-IR')}/${hud.maxFloors.toLocaleString('fa-IR')}`}
              </span>
            </span>
            <span aria-hidden="true" className="text-[#52607c]">|</span>
            <span className="flex items-center gap-1 tabular-nums text-[#fee761]" aria-label={`سکه: ${hud.coins}`}>
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" fill="#feae34" stroke="#3f2631" strokeWidth="1.6" />
                <circle cx="6.5" cy="6.5" r="2" fill="#fee761" />
              </svg>
              {hud.coins.toLocaleString('fa-IR')}
            </span>
            <span aria-hidden="true" className="text-[#52607c]">|</span>
            <span className="tabular-nums text-[#f8f3e9]" data-testid="hud-score">
              {hud.score.toLocaleString('fa-IR')}
            </span>
          </div>

          {/* Best score & new record cue */}
          {(hud.bestScore > 0 || hud.isNewRecord) && (
            <div className="flex items-center gap-2 text-[11px] font-bold">
              {hud.isNewRecord ? (
                <span className="text-stroke-sm text-[#fee761]">رکورد جدید!</span>
              ) : (
                <span className="text-stroke-sm tabular-nums text-[#c0cbdc]">
                  رکورد: {hud.bestScore.toLocaleString('fa-IR')}
                </span>
              )}
            </div>
          )}

          {hud.gameMode === 'daily' && hud.dailyModifierLabel && (
            <span className="text-stroke-sm text-[11px] font-extrabold text-[#52e3a4]">
              چالش: {hud.dailyModifierLabel}
            </span>
          )}

          {/* Live combo multiplier bar */}
          {hud.comboCount >= 2 && (
            <div className="dungeon-hud-plate flex items-center gap-2 rounded px-2.5 py-1">
              <span className="font-display text-sm tabular-nums text-[#fee761]">
                ×{hud.comboMultiplier.toLocaleString('fa-IR')}
              </span>
              <span className="h-1.5 w-14 overflow-hidden rounded-xs border border-[#3f2631] bg-[#24151c]">
                <span
                  className="block h-full bg-[#feae34]"
                  style={{ width: `${Math.round(hud.comboRatio * 100)}%` }}
                />
              </span>
              <span className="text-[11px] font-bold tabular-nums text-[#f8f3e9]">
                {hud.comboCount.toLocaleString('fa-IR')}
              </span>
            </div>
          )}

          {hud.lastBonusLabel && (
            <span className="text-stroke-sm text-xs font-extrabold text-[#52e3a4]">
              {hud.lastBonusLabel}
            </span>
          )}
        </div>
      </div>

      {/* Transient banner anchored near upper safe zone so center combat stays unobstructed */}
      {hud.bannerMessage && (
        <div className="pointer-events-none fixed inset-x-0 top-16 flex justify-center sm:top-4">
          <div className="dungeon-plaque rounded px-4 py-1.5 sm:px-5 sm:py-2">
            <p className="font-display text-lg tracking-wide text-[#fee761] sm:text-xl">
              {hud.bannerMessage}
            </p>
          </div>
        </div>
      )}

      {/* Bottom Status Chip on desktop (moved to top on touch devices to keep thumbs unobstructed) */}
      {isTouchDevice ? (
        !hud.bannerMessage && (
          <div
            className="pointer-events-none fixed inset-x-0 flex justify-center"
            style={{ top: 'max(72px, calc(env(safe-area-inset-top) + 64px))' }}
          >
            <div className="dungeon-hud-plate flex items-center gap-2 rounded px-3 py-1 text-[11px] font-bold">
              {hud.doorOpen ? (
                <span className="whitespace-nowrap text-[#fee761]">
                  دروازه باز است — شمال بروید
                </span>
              ) : (
                <span className="whitespace-nowrap text-[#f8f3e9]">
                  دشمن:{' '}
                  <span className="tabular-nums text-[#ff706d]">
                    {hud.enemiesRemaining.toLocaleString('fa-IR')}
                  </span>
                </span>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="flex items-end justify-center pb-1">
          <div className="dungeon-hud-plate flex items-center gap-3 rounded px-4 py-1.5 text-xs font-bold md:text-sm">
            {hud.doorOpen ? (
              <span className="whitespace-nowrap text-[#fee761]">
                دروازه باز است — به شمال بروید
              </span>
            ) : (
              <span className="whitespace-nowrap text-[#f8f3e9]">
                دشمنان باقی‌مانده:{' '}
                <span className="tabular-nums text-[#ff706d]">
                  {hud.enemiesRemaining.toLocaleString('fa-IR')}
                </span>
              </span>
            )}
            <span aria-hidden="true" className="text-[#52607c]">·</span>
            <span className="flex items-center gap-1.5 whitespace-nowrap text-[#c0cbdc]">
              جاخالی
              <span className="inline-block h-2 w-10 overflow-hidden rounded-xs border border-[#3f2631] bg-[#24151c]">
                <span
                  className="block h-full bg-[#6ab0ff]"
                  style={{ width: `${Math.round(hud.dashReadyRatio * 100)}%` }}
                />
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
