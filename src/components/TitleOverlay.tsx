import { useState } from 'react';
import { RotateCw, Trophy, X } from 'lucide-react';
import { HEROES, type HeroId, type HighScoreEntry } from '../game/types';
import { SpriteIcon } from './SpriteIcon';

interface TitleOverlayProps {
  selectedHero: HeroId;
  bestScore: number;
  topScores: HighScoreEntry[];
  isTouchDevice?: boolean;
  forcedLandscape?: boolean;
  onToggleRotate?: () => void;
  onSelectHero: (id: HeroId) => void;
  onStart: () => void;
}

const HERO_LIST: HeroId[] = ['knight', 'wizard', 'viking'];

const RANK_COLOR: Record<HighScoreEntry['rank'], string> = {
  S: 'text-[#fee761]',
  A: 'text-[#52e3a4]',
  B: 'text-[#6ab0ff]',
  C: 'text-[#f8f3e9]',
  D: 'text-[#c0cbdc]',
};

export function TitleOverlay({
  selectedHero,
  bestScore,
  topScores,
  isTouchDevice = false,
  forcedLandscape = false,
  onToggleRotate,
  onSelectHero,
  onStart,
}: TitleOverlayProps) {
  const [showRecords, setShowRecords] = useState(false);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 md:p-10"
      style={{
        paddingTop: 'max(12px, env(safe-area-inset-top))',
        paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
        paddingLeft: 'max(14px, env(safe-area-inset-left))',
        paddingRight: 'max(14px, env(safe-area-inset-right))',
      }}
    >
      {/* Subtle scrim only at top band so the live dungeon room shines unobstructed */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, rgba(28,18,28,0.68) 0%, rgba(28,18,28,0.12) 42%, rgba(28,18,28,0.18) 68%, rgba(28,18,28,0.78) 100%)',
        }}
      />

      {/* Mobile Rotate Button in top-left corner */}
      {isTouchDevice && onToggleRotate && (
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleRotate();
          }}
          aria-label={forcedLandscape ? 'بازگشت به حالت عمودی' : 'چرخش به حالت افقی'}
          className={`dungeon-hud-plate pointer-events-auto fixed top-3 left-3 z-30 flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-bold ${
            forcedLandscape ? 'border-[#fee761] text-[#fee761]' : 'text-[#f8f3e9]'
          }`}
        >
          <RotateCw className="h-4 w-4" />
          <span>{forcedLandscape ? 'عمودی' : 'چرخش صفحه'}</span>
        </button>
      )}

      {/* Top Hero Emblem & Title Lockup */}
      <div className="flex flex-col items-center gap-2 pt-1 md:pt-5 [@media(max-height:460px)]:gap-1 [@media(max-height:460px)]:pt-0">
        <div className="flex items-center justify-center gap-3">
          {/* Bespoke inline SVG Dungeon Crest Emblem */}
          <svg
            viewBox="0 0 64 64"
            className="h-14 w-14 shrink-0 md:h-16 md:w-16"
            aria-hidden="true"
          >
            <path d="M12 52 L50 14" stroke="#3f2631" strokeWidth="7" strokeLinecap="round" />
            <path d="M12 52 L50 14" stroke="#c0cbdc" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M52 52 L14 14" stroke="#3f2631" strokeWidth="7" strokeLinecap="round" />
            <path d="M52 52 L14 14" stroke="#c0cbdc" strokeWidth="3.5" strokeLinecap="round" />
            <path
              d="M32 9 L50 16 L48 37 Q44 49 32 56 Q20 49 16 37 L14 16 Z"
              fill="#e84537"
              stroke="#3f2631"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M32 14 L44 19 L42.5 35 Q39.5 44 32 49.5 Q24.5 44 21.5 35 L20 19 Z"
              fill="none"
              stroke="#fee761"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon
              points="32,22 39,31 32,40 25,31"
              fill="#feae34"
              stroke="#3f2631"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon points="32,25 36,31 32,33 28,31" fill="#fee761" />
          </svg>

          <h1 className="font-display text-stroke-ink text-5xl tracking-wide text-[#fee761] md:text-7xl [@media(max-height:460px)]:text-4xl">
            دژ سایه‌ها
          </h1>
        </div>

        <div className="pointer-events-auto flex items-center gap-3">
          {bestScore > 0 && (
            <span className="text-stroke-sm text-sm font-semibold tabular-nums text-[#fee761]">
              بهترین رکورد: {bestScore.toLocaleString('fa-IR')}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowRecords(true);
            }}
            className="dungeon-hud-plate flex cursor-pointer items-center gap-1.5 rounded px-3 py-1 text-xs font-bold text-[#f8f3e9] hover:border-[#fee761] hover:text-[#fee761]"
          >
            <Trophy className="h-3.5 w-3.5 text-[#feae34]" />
            تالار رکوردها
          </button>
        </div>
      </div>

      {/* Bottom negative-space action cluster leaving center arena clearly visible */}
      <div className="flex flex-col items-center gap-3 pb-1 md:gap-4 md:pb-3 [@media(max-height:460px)]:gap-2">
        {/* Compact Hero Selector */}
        <div
          className="pointer-events-auto flex items-center gap-2.5 sm:gap-3"
          role="group"
          aria-label="انتخاب قهرمان"
        >
          {HERO_LIST.map((id) => {
            const hero = HEROES[id];
            const active = selectedHero === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                aria-label={`انتخاب ${hero.nameFa} — ${hero.roleFa}`}
                onClick={(e) => {
                  onSelectHero(id);
                  e.currentTarget.blur();
                }}
                className={`flex min-w-[96px] cursor-pointer flex-col items-center gap-1 rounded px-3 py-2 transition-transform focus-visible:outline-2 focus-visible:outline-[#fee761] ${
                  active
                    ? 'dungeon-plaque -translate-y-1 border-[#fee761] bg-[#3a4263]'
                    : 'dungeon-hud-plate opacity-85 hover:-translate-y-0.5 hover:opacity-100'
                }`}
              >
                <SpriteIcon coord={hero.sprite} size={36} />
                <span
                  className={`text-sm font-bold whitespace-nowrap ${
                    active ? 'text-[#fee761]' : 'text-[#f8f3e9]'
                  }`}
                >
                  {hero.nameFa}
                </span>
                <span className="text-[11px] font-medium whitespace-nowrap text-[#c0cbdc]">
                  {hero.roleFa}
                </span>
              </button>
            );
          })}
        </div>

        {/* Primary Start CTA */}
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="dungeon-btn-primary pointer-events-auto font-display cursor-pointer rounded px-10 py-2.5 text-2xl tracking-wide focus-visible:outline-2 focus-visible:outline-[#fee761] sm:px-12 sm:py-3 [@media(max-height:460px)]:py-2 [@media(max-height:460px)]:text-xl"
        >
          شروع بازی
        </button>

        {/* Single flat borderless control-hint line */}
        <p className="text-stroke-sm text-center text-xs font-medium text-[#f8f3e9]/90 md:text-sm [@media(max-height:460px)]:text-[11px]">
          {isTouchDevice
            ? 'دسته چپ حرکت · دکمه‌های راست حمله، جاخالی و معجون'
            : 'WASD یا جهت‌ها حرکت · کلیک چپ یا Space حمله · Shift جاخالی · Q معجون · Esc توقف'}
        </p>

        {/* Studio credit */}
        <p className="text-stroke-sm text-center text-[11px] font-semibold tracking-wide text-[#fee761]/90 md:text-xs">
          طراحی و توسعه <span dir="ltr" className="font-display tracking-wider">B&amp;B STUDIO</span>
        </p>
      </div>

      {/* Top-5 Hall of Fame Modal */}
      {showRecords && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#1f131b]/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="records-modal-title"
        >
          <div className="dungeon-plaque flex w-full max-w-md flex-col gap-4 rounded p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#feae34]" />
                <h2
                  id="records-modal-title"
                  className="font-display text-2xl tracking-wide text-[#fee761]"
                >
                  تالار رکوردها
                </h2>
              </div>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setShowRecords(false)}
                className="dungeon-hud-plate flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {topScores.length === 0 ? (
              <p className="py-6 text-center text-sm font-medium text-[#c0cbdc]">
                هنوز رکوردی ثبت نشده است. اولین بازی را شروع کنید!
              </p>
            ) : (
              <ol className="flex flex-col gap-2">
                {topScores.map((entry, idx) => {
                  const hero = HEROES[entry.heroId] ?? HEROES.knight;
                  return (
                    <li
                      key={`${entry.dateIso}-${entry.score}-${idx}`}
                      className="flex items-center justify-between border-b border-[#3f2631] pb-2 last:border-b-0"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-display w-5 text-center text-lg tabular-nums text-[#c0cbdc]">
                          {(idx + 1).toLocaleString('fa-IR')}
                        </span>
                        <SpriteIcon coord={hero.sprite} size={26} />
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-[#f8f3e9]">
                            {hero.nameFa}
                            {entry.victory ? ' · پیروزی' : ''}
                          </span>
                          <span className="text-[11px] font-medium text-[#c0cbdc]">
                            طبقه {entry.floor.toLocaleString('fa-IR')} · {entry.kills.toLocaleString('fa-IR')} دشمن
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`font-display text-lg ${RANK_COLOR[entry.rank]}`}>
                          {entry.rank}
                        </span>
                        <span className="font-display text-xl tabular-nums text-[#fee761]">
                          {entry.score.toLocaleString('fa-IR')}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowRecords(false)}
              className="dungeon-btn-secondary w-full cursor-pointer rounded py-2 text-sm font-bold"
            >
              بازگشت
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
