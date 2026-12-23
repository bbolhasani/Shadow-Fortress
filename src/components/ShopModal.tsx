import { useState } from 'react';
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
  onClose: () => void;
  onOpenAuth: () => void;
  onBuyHero: (heroId: HeroId) => Promise<void>;
  onSelectHero: (heroId: HeroId) => Promise<void>;
  onBuyItem: (itemId: ConsumableId) => Promise<void>;
  onBuyUpgrade: (upgradeId: UpgradeId) => Promise<void>;
}

function CoinBadge({ amount, onGold = false }: { amount: number; onGold?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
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
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#18101a]/82 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
    >
      <div className="dungeon-plaque flex max-h-[90dvh] w-full max-w-2xl flex-col gap-3 rounded p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#feae34]" />
            <h2 id="shop-modal-title" className="font-display text-2xl tracking-wide text-[#fee761]">
              فروشگاه دژ
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="dungeon-hud-plate flex items-center gap-1.5 rounded border-[#feae34]/80 px-3 py-1 text-sm font-extrabold text-[#fee761]">
              <CoinBadge amount={profile.walletCoins} />
              <span className="text-[11px] text-[#c0cbdc]">سکه</span>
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
        </div>

        {/* Guest warning */}
        {isGuest && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#feae34]/60 bg-[#feae34]/12 px-3 py-1.5 text-xs font-bold text-[#fee761]">
            <span>برای ذخیره دائمی خریدها و سکه‌ها وارد حساب شوید.</span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="cursor-pointer rounded bg-[#feae34] px-2.5 py-1 text-[11px] font-extrabold text-[#3f2631]"
            >
              ورود / ثبت‌نام
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('heroes');
              setFeedback(null);
            }}
            className={`cursor-pointer rounded py-2 text-xs font-extrabold sm:text-sm ${
              tab === 'heroes' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
            }`}
          >
            قهرمان‌ها ({profile.unlockedHeroes.length.toLocaleString('fa-IR')}/{HERO_ORDER.length.toLocaleString('fa-IR')})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('items');
              setFeedback(null);
            }}
            className={`cursor-pointer rounded py-2 text-xs font-extrabold sm:text-sm ${
              tab === 'items' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
            }`}
          >
            معجون و آیتم
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('upgrades');
              setFeedback(null);
            }}
            className={`cursor-pointer rounded py-2 text-xs font-extrabold sm:text-sm ${
              tab === 'upgrades' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
            }`}
          >
            ارتقاهای دائمی
          </button>
        </div>

        {/* Feedback banner */}
        {feedback && (
          <p
            className={`rounded px-3 py-1 text-center text-xs font-bold ${
              feedback.ok
                ? 'border border-[#52e3a4] bg-[#52e3a4]/15 text-[#52e3a4]'
                : 'border border-[#e84537] bg-[#e84537]/15 text-[#ff9f9b]'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* Scrollable Content */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto pl-1 sm:grid-cols-2">
          {tab === 'heroes' &&
            HERO_ORDER.map((id) => {
              const hero = HEROES[id];
              const owned = profile.unlockedHeroes.includes(id);
              const selected = profile.selectedHero === id;
              const canAfford = profile.walletCoins >= hero.price;

              return (
                <div
                  key={id}
                  className={`dungeon-hud-plate flex items-center justify-between gap-2.5 rounded p-2.5 ${
                    selected ? 'border-[#fee761] bg-[#363e5e]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded border-2 border-[#3f2631] bg-[#202438]">
                      <SpriteIcon coord={hero.sprite} size={36} className={owned ? '' : 'opacity-65'} />
                      {!owned && (
                        <Lock className="absolute -bottom-1 -left-1 h-4 w-4 rounded-full bg-[#3f2631] p-0.5 text-[#fee761]" />
                      )}
                    </div>
                    <div className="flex flex-col text-right">
                      <span className="text-sm font-extrabold text-[#f8f3e9]">{hero.nameFa}</span>
                      <span className="text-[11px] font-medium text-[#c0cbdc]">{hero.perkFa}</span>
                      <span className="text-[10px] font-semibold text-[#8b9bb4]">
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
                      className={`shrink-0 rounded px-3 py-1.5 text-xs font-extrabold ${
                        selected
                          ? 'flex items-center gap-1 border border-[#52e3a4] bg-[#52e3a4]/15 text-[#52e3a4]'
                          : 'dungeon-btn-secondary cursor-pointer'
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          انتخاب‌شده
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
                      className="dungeon-btn-primary shrink-0 cursor-pointer rounded px-3 py-1.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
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
                <div key={item.id} className="dungeon-hud-plate flex items-center justify-between gap-2.5 rounded p-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border-2 border-[#3f2631] bg-[#202438]">
                      <SpriteIcon coord={item.sprite} size={32} />
                    </div>
                    <div className="flex flex-col text-right">
                      <span className="text-sm font-extrabold text-[#f8f3e9]">{item.nameFa}</span>
                      <span className="text-[11px] font-medium text-[#c0cbdc]">{item.descFa}</span>
                      <span className="text-[10px] font-bold text-[#fee761]">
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
                    className="dungeon-btn-primary shrink-0 cursor-pointer rounded px-3 py-1.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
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
                <div key={upg.id} className="dungeon-hud-plate flex items-center justify-between gap-2.5 rounded p-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border-2 border-[#3f2631] bg-[#202438]">
                      <SpriteIcon coord={upg.sprite} size={32} />
                    </div>
                    <div className="flex flex-col text-right">
                      <span className="text-sm font-extrabold text-[#f8f3e9]">{upg.nameFa}</span>
                      <span className="text-[11px] font-medium text-[#c0cbdc]">{upg.descFa}</span>
                      <span className="text-[10px] font-bold text-[#52e3a4]">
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
                    className="dungeon-btn-primary shrink-0 cursor-pointer rounded px-3 py-1.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {maxed ? 'حداکثر' : <CoinBadge amount={nextCost} onGold />}
                  </button>
                </div>
              );
            })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="dungeon-btn-secondary w-full cursor-pointer rounded py-2 text-sm font-bold"
        >
          بازگشت
        </button>
      </div>
    </div>
  );
}
