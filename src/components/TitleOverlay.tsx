import { useEffect, useState } from 'react';
import { Gift, Globe, Infinity as InfinityIcon, Lock, LogOut, RotateCw, ScrollText, ShoppingBag, Sparkles, Trophy, User, X } from 'lucide-react';
import type { DailyChallengeInfo } from '../game/meta';
import { fetchGlobalLeaderboard } from '../lib/cloudAccountService';
import {
  HERO_ORDER,
  HEROES,
  type GameMode,
  type HeroId,
  type HighScoreEntry,
  type LeaderboardEntry,
  type UserProfile,
} from '../game/types';
import { SpriteIcon } from './SpriteIcon';

interface TitleOverlayProps {
  profile: UserProfile;
  isGuest: boolean;
  selectedHero: HeroId;
  gameMode: GameMode;
  dailyInfo: DailyChallengeInfo;
  wheelReady: boolean;
  claimableRewardsCount: number;
  bestScore: number;
  topScores: HighScoreEntry[];
  isTouchDevice?: boolean;
  forcedLandscape?: boolean;
  onToggleRotate?: () => void;
  onChangeMode: (mode: GameMode) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenShop: () => void;
  onOpenWheel: () => void;
  onOpenQuests: () => void;
  onSelectHero: (id: HeroId) => void;
  onStart: () => void;
}

const RANK_COLOR: Record<HighScoreEntry['rank'], string> = {
  S: 'text-[#fee761]',
  A: 'text-[#52e3a4]',
  B: 'text-[#6ab0ff]',
  C: 'text-[#f8f3e9]',
  D: 'text-[#c0cbdc]',
};

function CoinDot() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="#feae34" stroke="#3f2631" strokeWidth="1.6" />
      <circle cx="6.5" cy="6.5" r="2" fill="#fee761" />
    </svg>
  );
}

export function TitleOverlay({
  profile,
  isGuest,
  selectedHero,
  gameMode,
  dailyInfo,
  wheelReady,
  claimableRewardsCount,
  bestScore,
  topScores,
  isTouchDevice = false,
  forcedLandscape = false,
  onToggleRotate,
  onChangeMode,
  onOpenAuth,
  onLogout,
  onOpenShop,
  onOpenWheel,
  onOpenQuests,
  onSelectHero,
  onStart,
}: TitleOverlayProps) {
  const [showRecords, setShowRecords] = useState(false);
  const [recordsTab, setRecordsTab] = useState<'local' | 'global'>('global');
  const [globalBoard, setGlobalBoard] = useState<LeaderboardEntry[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);

  useEffect(() => {
    if (!showRecords || recordsTab !== 'global') return;
    let active = true;
    setBoardLoading(true);
    setBoardError(null);
    void fetchGlobalLeaderboard(20)
      .then((rows) => {
        if (!active) return;
        setGlobalBoard(rows);
      })
      .catch(() => {
        if (!active) return;
        setBoardError('دریافت رده‌بندی جهانی ممکن نشد.');
      })
      .finally(() => {
        if (active) setBoardLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showRecords, recordsTab]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 md:p-8"
      style={{
        paddingTop: 'max(12px, env(safe-area-inset-top))',
        paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
        paddingLeft: 'max(12px, env(safe-area-inset-left))',
        paddingRight: 'max(12px, env(safe-area-inset-right))',
      }}
    >
      {/* Subtle scrim so the live dungeon room shines unobstructed */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, rgba(28,18,28,0.72) 0%, rgba(28,18,28,0.12) 42%, rgba(28,18,28,0.22) 64%, rgba(28,18,28,0.84) 100%)',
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
          <span>{forcedLandscape ? 'عمودی' : 'چرخش'}</span>
        </button>
      )}

      {/* Top Hero Emblem & Account/Wallet/Shop Bar */}
      <div className="flex flex-col items-center gap-2 pt-1 md:pt-3 [@media(max-height:460px)]:gap-1 [@media(max-height:460px)]:pt-0">
        <div className="flex items-center justify-center gap-3">
          {/* Bespoke inline SVG Dungeon Crest Emblem */}
          <svg
            viewBox="0 0 64 64"
            className="h-12 w-12 shrink-0 sm:h-14 sm:w-14 md:h-16 md:w-16 [@media(max-height:460px)]:h-10 [@media(max-height:460px)]:w-10"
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

          <h1 className="font-display text-stroke-ink text-4xl tracking-wide text-[#fee761] sm:text-5xl md:text-6xl [@media(max-height:460px)]:text-3xl">
            دژ سایه‌ها
          </h1>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          {/* Wallet Coins Chip */}
          <div
            className="dungeon-hud-plate flex items-center gap-1.5 rounded border-[#feae34]/80 px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#fee761]"
            aria-label={`موجودی سکه: ${profile.walletCoins}`}
          >
            <CoinDot />
            {profile.walletCoins.toLocaleString('fa-IR')}
          </div>

          {/* Shop Button */}
          <button
            type="button"
            data-testid="open-shop-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="dungeon-btn-primary flex cursor-pointer items-center gap-1.5 rounded px-3 py-1 text-xs font-extrabold"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            فروشگاه
          </button>

          {/* Daily Lucky Wheel Button */}
          <button
            type="button"
            data-testid="open-wheel-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenWheel();
            }}
            className={`dungeon-hud-plate relative flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold hover:border-[#fee761] ${
              wheelReady ? 'border-[#feae34] text-[#fee761]' : 'text-[#f8f3e9]'
            }`}
          >
            <Gift className="h-3.5 w-3.5 text-[#feae34]" />
            گردونه شانس
            {wheelReady && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -left-1 h-2.5 w-2.5 animate-pulse rounded-full border border-[#3f2631] bg-[#52e3a4]"
              />
            )}
          </button>

          {/* Daily Quests & Achievements Button */}
          <button
            type="button"
            data-testid="open-quests-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenQuests();
            }}
            className="dungeon-hud-plate relative flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold text-[#f8f3e9] hover:border-[#fee761] hover:text-[#fee761]"
          >
            <ScrollText className="h-3.5 w-3.5 text-[#b97aff]" />
            مأموریت‌ها
            {claimableRewardsCount > 0 && (
              <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-[#3f2631] bg-[#e84537] px-1 text-[10px] font-black text-white">
                {claimableRewardsCount.toLocaleString('fa-IR')}
              </span>
            )}
          </button>

          {/* Login / Profile Chip */}
          {isGuest ? (
            <button
              type="button"
              data-testid="open-auth-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAuth();
              }}
              className="dungeon-hud-plate flex cursor-pointer items-center gap-1.5 rounded px-3 py-1 text-xs font-bold text-[#52e3a4] hover:border-[#52e3a4]"
            >
              <User className="h-3.5 w-3.5" />
              ورود / ثبت‌نام
            </button>
          ) : (
            <div className="dungeon-hud-plate flex items-center gap-2 rounded border-[#52e3a4]/70 px-2.5 py-1 text-xs font-bold text-[#f8f3e9]">
              <User className="h-3.5 w-3.5 text-[#52e3a4]" />
              <span className="max-w-[96px] truncate">{profile.username}</span>
              <button
                type="button"
                aria-label="خروج از حساب"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onLogout();
                }}
                className="cursor-pointer text-[#ff706d] hover:text-[#ff9f9b]"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Records Button */}
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowRecords(true);
            }}
            className="dungeon-hud-plate flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold text-[#f8f3e9] hover:border-[#fee761] hover:text-[#fee761]"
          >
            <Trophy className="h-3.5 w-3.5 text-[#feae34]" />
            رکوردها
          </button>
        </div>

        {bestScore > 0 && (
          <span className="text-stroke-sm text-xs font-semibold tabular-nums text-[#fee761]">
            بهترین رکورد: {bestScore.toLocaleString('fa-IR')}
          </span>
        )}
      </div>

      {/* Bottom negative-space action cluster leaving center arena clearly visible */}
      <div className="flex flex-col items-center gap-2.5 pb-1 md:gap-3 [@media(max-height:460px)]:gap-1.5">
        {/* Scrollable 8-Hero Selector Strip */}
        <div
          className="pointer-events-auto flex max-w-full items-stretch gap-2 overflow-x-auto px-2 py-1"
          role="group"
          aria-label="انتخاب قهرمان"
        >
          {HERO_ORDER.map((id) => {
            const hero = HEROES[id];
            const unlocked = profile.unlockedHeroes.includes(id);
            const active = selectedHero === id && unlocked;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                aria-label={
                  unlocked
                    ? `انتخاب ${hero.nameFa} — ${hero.roleFa}`
                    : `${hero.nameFa} قفل است — قیمت ${hero.price} سکه`
                }
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (unlocked) {
                    onSelectHero(id);
                  } else {
                    onOpenShop();
                  }
                }}
                className={`relative flex min-w-[84px] shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded px-2 py-1.5 transition-transform focus-visible:outline-2 focus-visible:outline-[#fee761] sm:min-w-[92px] sm:px-2.5 sm:py-2 [@media(max-height:460px)]:min-w-[78px] [@media(max-height:460px)]:py-1 ${
                  active
                    ? 'dungeon-plaque -translate-y-1 border-[#fee761] bg-[#3a4263]'
                    : unlocked
                    ? 'dungeon-hud-plate opacity-90 hover:-translate-y-0.5 hover:opacity-100'
                    : 'dungeon-hud-plate opacity-75 hover:border-[#feae34] hover:opacity-100'
                }`}
              >
                <div className="relative">
                  <SpriteIcon
                    coord={hero.sprite}
                    size={32}
                    className={unlocked ? '' : 'grayscale-[40%] opacity-75'}
                  />
                  {!unlocked && (
                    <Lock className="absolute -bottom-1 -left-1 h-4 w-4 rounded-full bg-[#3f2631] p-0.5 text-[#fee761]" />
                  )}
                </div>
                <span
                  className={`text-xs font-bold whitespace-nowrap ${
                    active ? 'text-[#fee761]' : 'text-[#f8f3e9]'
                  }`}
                >
                  {hero.nameFa}
                </span>
                {unlocked ? (
                  <span className="text-[10px] font-medium whitespace-nowrap text-[#c0cbdc]">
                    {hero.roleFa}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tabular-nums text-[#fee761]">
                    <CoinDot />
                    {hero.price.toLocaleString('fa-IR')}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Game Mode Selector */}
        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <div
            className="dungeon-hud-plate flex items-center gap-1 rounded p-1"
            role="group"
            aria-label="حالت بازی"
          >
            <button
              type="button"
              data-testid="mode-campaign"
              aria-pressed={gameMode === 'campaign'}
              onClick={(e) => {
                e.currentTarget.blur();
                onChangeMode('campaign');
              }}
              className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-extrabold transition-colors sm:px-3 sm:text-xs ${
                gameMode === 'campaign'
                  ? 'bg-[#feae34] text-[#3f2631]'
                  : 'text-[#c0cbdc] hover:text-[#f8f3e9]'
              }`}
            >
              کمپین (۳۰ طبقه)
            </button>
            <button
              type="button"
              data-testid="mode-endless"
              aria-pressed={gameMode === 'endless'}
              onClick={(e) => {
                e.currentTarget.blur();
                onChangeMode('endless');
              }}
              className={`flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-[11px] font-extrabold transition-colors sm:px-3 sm:text-xs ${
                gameMode === 'endless'
                  ? 'bg-[#b97aff] text-[#1f131b]'
                  : 'text-[#c0cbdc] hover:text-[#f8f3e9]'
              }`}
            >
              <InfinityIcon className="h-3.5 w-3.5" />
              بی‌پایان
            </button>
            <button
              type="button"
              data-testid="mode-daily"
              aria-pressed={gameMode === 'daily'}
              onClick={(e) => {
                e.currentTarget.blur();
                onChangeMode('daily');
              }}
              className={`flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-[11px] font-extrabold transition-colors sm:px-3 sm:text-xs ${
                gameMode === 'daily'
                  ? 'bg-[#52e3a4] text-[#1f131b]'
                  : 'text-[#c0cbdc] hover:text-[#f8f3e9]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              چالش روزانه
            </button>
          </div>
          {gameMode === 'daily' && (
            <span className="text-stroke-sm text-[11px] font-bold text-[#52e3a4]">
              {dailyInfo.titleFa}: {dailyInfo.descFa}
            </span>
          )}
        </div>

        {/* Primary Start CTA */}
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="dungeon-btn-primary pointer-events-auto font-display cursor-pointer rounded px-10 py-2.5 text-2xl tracking-wide focus-visible:outline-2 focus-visible:outline-[#fee761] sm:px-12 sm:py-3 [@media(max-height:460px)]:py-1.5 [@media(max-height:460px)]:text-xl"
        >
          شروع بازی
        </button>

        {/* Single flat borderless control-hint line */}
        <p className="text-stroke-sm text-center text-[11px] font-medium text-[#f8f3e9]/90 sm:text-xs [@media(max-height:460px)]:text-[10px]">
          {isTouchDevice
            ? 'دسته چپ حرکت · دکمه‌های راست حمله، جاخالی، مهارت و معجون'
            : 'WASD یا جهت‌ها حرکت · کلیک چپ/Space حمله · Shift جاخالی · F مهارت ویژه · Q معجون · Esc توقف'}
        </p>

        {/* Studio credit */}
        <p className="text-stroke-sm text-center text-[11px] font-semibold tracking-wide text-[#fee761]/90">
          طراحی و توسعه <span dir="ltr" className="font-display tracking-wider">B&amp;B STUDIO</span>
        </p>
      </div>

      {/* Hall of Fame & Global Leaderboard Modal */}
      {showRecords && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#1f131b]/75 p-3 touch-pan-y sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="records-modal-title"
        >
          <div className="dungeon-plaque flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto rounded p-4 touch-pan-y sm:gap-4 sm:p-6">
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

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="records-tab-global"
                onClick={() => setRecordsTab('global')}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded py-1.5 text-xs font-extrabold ${
                  recordsTab === 'global' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                رده‌بندی جهانی
              </button>
              <button
                type="button"
                data-testid="records-tab-local"
                onClick={() => setRecordsTab('local')}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded py-1.5 text-xs font-extrabold ${
                  recordsTab === 'local' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                رکوردهای من
              </button>
            </div>

            {recordsTab === 'global' ? (
              boardLoading ? (
                <p className="py-6 text-center text-sm font-medium text-[#c0cbdc]">
                  در حال دریافت رده‌بندی...
                </p>
              ) : boardError ? (
                <p className="py-6 text-center text-xs font-bold text-[#ff9f9b]">
                  {boardError}
                </p>
              ) : globalBoard.length === 0 ? (
                <p className="py-6 text-center text-sm font-medium text-[#c0cbdc]">
                  هنوز بازیکنی در جدول جهانی ثبت نشده است. با ورود به حساب گوگل اولین نفر باشید!
                </p>
              ) : (
                <ol className="flex max-h-72 flex-col gap-2 overflow-y-auto pl-0.5 touch-pan-y">
                  {globalBoard.map((entry, idx) => {
                    const hero = HEROES[entry.heroId] ?? HEROES.knight;
                    return (
                      <li
                        key={`${entry.username}-${idx}`}
                        className="flex items-center justify-between border-b border-[#3f2631] pb-2 last:border-b-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`font-display w-5 shrink-0 text-center text-lg tabular-nums ${
                              idx === 0
                                ? 'text-[#fee761]'
                                : idx === 1
                                ? 'text-[#d5e9ff]'
                                : idx === 2
                                ? 'text-[#feae34]'
                                : 'text-[#c0cbdc]'
                            }`}
                          >
                            {(idx + 1).toLocaleString('fa-IR')}
                          </span>
                          <SpriteIcon coord={hero.sprite} size={26} />
                          <div className="flex min-w-0 flex-col">
                            <span className="truncate text-sm font-bold text-[#f8f3e9]">
                              {entry.username}
                            </span>
                            <span className="text-[11px] font-medium text-[#c0cbdc]">
                              {hero.nameFa} · {entry.totalKills.toLocaleString('fa-IR')} شکار
                            </span>
                          </div>
                        </div>

                        <span className="font-display shrink-0 text-xl tabular-nums text-[#fee761]">
                          {entry.bestScore.toLocaleString('fa-IR')}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )
            ) : topScores.length === 0 ? (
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
