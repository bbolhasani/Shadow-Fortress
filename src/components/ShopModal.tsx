import { useEffect, useState } from 'react';
import { Check, Lock, ShoppingBag, X } from 'lucide-react';
import {
  HERO_ORDER,
  HEROES,
  SHOP_CONSUMABLES,
  SHOP_UPGRADES,
  type ConsumableId,
  type HeroId,
  type UpgradeId,
  type UserProfile,
} from '../game/types';
import { SpriteIcon } from './SpriteIcon';

interface ShopModalProps {
  profile: UserProfile;
  isGuest: boolean;
  forcedLandscape?: boolean;
  onClose: () => void;
  onOpenAuth: () => void;
  onBuyHero: (heroId: HeroId) => Promise<void>;
  onSelectHero: (heroId: HeroId) => Promise<void>;
  onBuyItem: (itemId: ConsumableId) => Promise<void>;
  onBuyUpgrade: (upgradeId: UpgradeId) => Promise<void>;
}

function CoinBadge({ amount, onGold = false }: { amount: number; onGold?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <circle
          cx="8"
          cy="8"
          r="6.5"
          fill={onGold ? '#3f2631' : '#feae34'}
          stroke={onGold ? '#fee761' : '#3f2631'}
          strokeWidth="1.6"
        />
        <circle cx="8" cy="8" r="2.6" fill="#fee761" />
      </svg>
      {amount.toLocaleString('fa-IR')}
    </span>
  );
}

export function ShopModal({
  profile,
  isGuest,
  forcedLandscape = false,
  onClose,
  onOpenAuth,
  onBuyHero,
  onSelectHero,
  onBuyItem,
  onBuyUpgrade,
}: ShopModalProps) {
  const [tab, setTab] = useState<'heroes' | 'items' | 'upgrades'>('heroes');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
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

  const isCompactLandscape = forcedLandscape || isShortViewport;

  const runAction = async (id: string, fn: () => Promise<void>, okMsg: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ text: okMsg, ok: true });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'خرید انجام نشد.',
        ok: false,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#18101a]/82 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
    >
      <div
        className={`dungeon-plaque flex max-h-full w-full flex-col overflow-hidden rounded ${
          isCompactLandscape
            ? 'max-w-3xl gap-1.5 p-2.5'
            : 'max-w-2xl gap-2.5 p-3 sm:gap-3 sm:p-5'
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <ShoppingBag className={`shrink-0 text-[#feae34] ${isCompactLandscape ? 'h-4 w-4' : 'h-4 w-4 sm:h-5 sm:w-5'}`} />
            <h2
              id="shop-modal-title"
              className={`font-display truncate tracking-wide text-[#fee761] ${
                isCompactLandscape ? 'text-lg' : 'text-xl sm:text-2xl'
              }`}
            >
              فروشگاه دژ
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div
              className={`dungeon-hud-plate flex items-center gap-1 rounded border-[#feae34]/80 font-extrabold text-[#fee761] ${
                isCompactLandscape ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs sm:px-3 sm:text-sm'
              }`}
            >
              <CoinBadge amount={profile.walletCoins} />
              <span className="hidden text-[11px] text-[#c0cbdc] sm:inline">سکه</span>
            </div>
            <button
              type="button"
              aria-label="بستن"
              onClick={onClose}
              className={`dungeon-hud-plate flex cursor-pointer items-center justify-center rounded text-[#f8f3e9] hover:border-[#fee761] ${
                isCompactLandscape ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Guest warning */}
        {isGuest && (
          <div
            className={`flex shrink-0 items-center justify-between gap-2 rounded border border-[#feae34]/60 bg-[#feae34]/12 font-bold text-[#fee761] ${
              isCompactLandscape ? 'px-2.5 py-1 text-[10.5px]' : 'flex-wrap px-2.5 py-1.5 text-[11px] sm:px-3 sm:text-xs'
            }`}
          >
            <span className="min-w-0">برای ذخیره دائمی خریدها و سکه‌ها وارد حساب شوید.</span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="shrink-0 cursor-pointer rounded bg-[#feae34] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#3f2631] sm:py-1 sm:text-[11px]"
            >
              ورود / ثبت‌نام
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className={`grid shrink-0 grid-cols-3 ${isCompactLandscape ? 'gap-1.5' : 'gap-1.5 sm:gap-2'}`}>
          <button
            type="button"
            onClick={() => {
              setTab('heroes');
              setFeedback(null);
            }}
            className={`cursor-pointer rounded px-1 font-extrabold leading-tight ${
              isCompactLandscape ? 'py-1.5 text-[11px]' : 'py-1.5 text-[11px] sm:py-2 sm:text-sm'
            } ${tab === 'heroes' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'}`}
          >
            قهرمان‌ها ({profile.unlockedHeroes.length.toLocaleString('fa-IR')}/{HERO_ORDER.length.toLocaleString('fa-IR')})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('items');
              setFeedback(null);
            }}
            className={`cursor-pointer rounded px-1 font-extrabold leading-tight ${
              isCompactLandscape ? 'py-1.5 text-[11px]' : 'py-1.5 text-[11px] sm:py-2 sm:text-sm'
            } ${tab === 'items' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'}`}
          >
            معجون و آیتم
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('upgrades');
              setFeedback(null);
            }}
            className={`cursor-pointer rounded px-1 font-extrabold leading-tight ${
              isCompactLandscape ? 'py-1.5 text-[11px]' : 'py-1.5 text-[11px] sm:py-2 sm:text-sm'
            } ${tab === 'upgrades' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'}`}
          >
            ارتقاهای دائمی
          </button>
        </div>

        {/* Feedback banner */}
        {feedback && (
          <p
            className={`shrink-0 rounded px-2.5 py-1 text-center font-bold ${
              isCompactLandscape ? 'text-[11px]' : 'text-xs'
            } ${
              feedback.ok
                ? 'border border-[#52e3a4] bg-[#52e3a4]/15 text-[#52e3a4]'
                : 'border border-[#e84537] bg-[#e84537]/15 text-[#ff9f9b]'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* Scrollable Content */}
        <div
          className={`grid min-h-0 flex-1 overflow-y-auto pl-0.5 touch-pan-y ${
            isCompactLandscape
              ? 'grid-cols-2 gap-1.5'
              : 'grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5'
          }`}
        >
          {tab === 'heroes' &&
            HERO_ORDER.map((id) => {
              const hero = HEROES[id];
              const owned = profile.unlockedHeroes.includes(id);
              const selected = profile.selectedHero === id;
              const canAfford = profile.walletCoins >= hero.price;

              return (
                <div
                  key={id}
                  className={`dungeon-hud-plate flex items-center justify-between gap-2 rounded ${
                    isCompactLandscape ? 'p-2' : 'p-2.5'
                  } ${selected ? 'border-[#fee761] bg-[#363e5e]' : ''}`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className={`relative flex shrink-0 items-center justify-center rounded border-2 border-[#3f2631] bg-[#202438] ${
                        isCompactLandscape ? 'h-10 w-10' : 'h-11 w-11 sm:h-12 sm:w-12'
                      }`}
                    >
                      <SpriteIcon
                        coord={hero.sprite}
                        size={isCompactLandscape ? 28 : 34}
                        className={owned ? '' : 'opacity-65'}
                      />
                      {!owned && (
                        <Lock className="absolute -bottom-1 -left-1 h-3.5 w-3.5 rounded-full bg-[#3f2631] p-0.5 text-[#fee761] sm:h-4 sm:w-4" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col text-right">
                      <span className={`truncate font-extrabold text-[#f8f3e9] ${isCompactLandscape ? 'text-xs' : 'text-sm'}`}>
                        {hero.nameFa}
                      </span>
                      <span className={`leading-snug font-medium text-[#c0cbdc] ${isCompactLandscape ? 'text-[10px]' : 'text-[11px]'}`}>
                        {hero.perkFa}
                      </span>
                      <span className={`font-semibold text-[#8b9bb4] ${isCompactLandscape ? 'text-[9.5px]' : 'text-[10px]'}`}>
                        جان: {hero.maxHp.toLocaleString('fa-IR')} · سرعت: {hero.speed.toLocaleString('fa-IR')}
                      </span>
                    </div>
                  </div>

                  {owned ? (
                    <button
                      type="button"
                      disabled={selected || busyId === id}
                      onClick={() =>
                        runAction(id, () => onSelectHero(id), `${hero.nameFa} انتخاب شد!`)
                      }
                      className={`shrink-0 whitespace-nowrap rounded font-extrabold ${
                        isCompactLandscape ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs sm:px-3'
                      } ${
                        selected
                          ? 'flex items-center gap-1 border border-[#52e3a4] bg-[#52e3a4]/15 text-[#52e3a4]'
                          : 'dungeon-btn-secondary cursor-pointer'
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                          فعال
                        </>
                      ) : (
                        'انتخاب'
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford || busyId === id}
                      onClick={() =>
                        runAction(id, () => onBuyHero(id), `${hero.nameFa} خریداری و انتخاب شد!`)
                      }
                      className={`dungeon-btn-primary shrink-0 cursor-pointer rounded font-extrabold disabled:cursor-not-allowed disabled:opacity-45 ${
                        isCompactLandscape ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs sm:px-3'
                      }`}
                    >
                      <CoinBadge amount={hero.price} onGold />
                    </button>
                  )}
                </div>
              );
            })}

          {tab === 'items' &&
            SHOP_CONSUMABLES.map((item) => {
              const owned = profile.inventory[item.id] ?? 0;
              const isFull = owned >= item.maxOwned;
              const canAfford = profile.walletCoins >= item.price;

              return (
                <div
                  key={item.id}
                  className={`dungeon-hud-plate flex items-center justify-between gap-2 rounded ${
                    isCompactLandscape ? 'p-2' : 'p-2.5 sm:p-3'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className={`flex shrink-0 items-center justify-center rounded border-2 border-[#3f2631] bg-[#202438] ${
                        isCompactLandscape ? 'h-10 w-10' : 'h-11 w-11 sm:h-12 sm:w-12'
                      }`}
                    >
                      <SpriteIcon coord={item.sprite} size={isCompactLandscape ? 26 : 30} />
                    </div>
                    <div className="flex min-w-0 flex-col text-right">
                      <span className={`truncate font-extrabold text-[#f8f3e9] ${isCompactLandscape ? 'text-xs' : 'text-sm'}`}>
                        {item.nameFa}
                      </span>
                      <span className={`leading-snug font-medium text-[#c0cbdc] ${isCompactLandscape ? 'text-[10px]' : 'text-[11px]'}`}>
                        {item.descFa}
                      </span>
                      <span className={`font-bold text-[#fee761] ${isCompactLandscape ? 'text-[9.5px]' : 'text-[10px]'}`}>
                        موجودی: {owned.toLocaleString('fa-IR')} / {item.maxOwned.toLocaleString('fa-IR')}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isFull || !canAfford || busyId === item.id}
                    onClick={() =>
                      runAction(item.id, () => onBuyItem(item.id), `${item.nameFa} به کوله‌پشتی اضافه شد!`)
                    }
                    className={`dungeon-btn-primary shrink-0 cursor-pointer rounded font-extrabold disabled:cursor-not-allowed disabled:opacity-45 ${
                      isCompactLandscape ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs sm:px-3'
                    }`}
                  >
                    {isFull ? 'پر' : <CoinBadge amount={item.price} onGold />}
                  </button>
                </div>
              );
            })}

          {tab === 'upgrades' &&
            SHOP_UPGRADES.map((upg) => {
              const level = profile.upgrades[upg.id] ?? 0;
              const maxed = level >= upg.maxLevel;
              const nextCost = maxed ? 0 : upg.costs[level];
              const canAfford = !maxed && profile.walletCoins >= nextCost;

              return (
                <div
                  key={upg.id}
                  className={`dungeon-hud-plate flex items-center justify-between gap-2 rounded ${
                    isCompactLandscape ? 'p-2' : 'p-2.5 sm:p-3'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className={`flex shrink-0 items-center justify-center rounded border-2 border-[#3f2631] bg-[#202438] ${
                        isCompactLandscape ? 'h-10 w-10' : 'h-11 w-11 sm:h-12 sm:w-12'
                      }`}
                    >
                      <SpriteIcon coord={upg.sprite} size={isCompactLandscape ? 26 : 30} />
                    </div>
                    <div className="flex min-w-0 flex-col text-right">
                      <span className={`truncate font-extrabold text-[#f8f3e9] ${isCompactLandscape ? 'text-xs' : 'text-sm'}`}>
                        {upg.nameFa}
                      </span>
                      <span className={`leading-snug font-medium text-[#c0cbdc] ${isCompactLandscape ? 'text-[10px]' : 'text-[11px]'}`}>
                        {upg.descFa}
                      </span>
                      <span className={`font-bold text-[#52e3a4] ${isCompactLandscape ? 'text-[9.5px]' : 'text-[10px]'}`}>
                        سطح: {level.toLocaleString('fa-IR')} / {upg.maxLevel.toLocaleString('fa-IR')}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={maxed || !canAfford || busyId === upg.id}
                    onClick={() =>
                      runAction(upg.id, () => onBuyUpgrade(upg.id), `${upg.nameFa} ارتقا یافت!`)
                    }
                    className={`dungeon-btn-primary shrink-0 cursor-pointer rounded font-extrabold disabled:cursor-not-allowed disabled:opacity-45 ${
                      isCompactLandscape ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1.5 text-xs sm:px-3'
                    }`}
                  >
                    {maxed ? 'حداکثر' : <CoinBadge amount={nextCost} onGold />}
                  </button>
                </div>
              );
            })}
        </div>

        {!isCompactLandscape && (
          <button
            type="button"
            onClick={onClose}
            className="dungeon-btn-secondary w-full shrink-0 cursor-pointer rounded py-2 text-sm font-bold"
          >
            بازگشت
          </button>
        )}
      </div>
    </div>
  );
}
