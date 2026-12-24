import { ArrowLeft, Check, Heart, Shield, Sparkles, Store, Swords } from 'lucide-react';
import { ITEM_SPRITES } from '../game/tilemap';
import { RELICS, type MerchantOffer } from '../game/types';
import { SpriteIcon } from './SpriteIcon';

interface MerchantModalProps {
  floor: number;
  coins: number;
  offers: MerchantOffer[];
  forcedLandscape?: boolean;
  onBuy: (offerId: string) => void;
  onContinue: () => void;
}

function CoinChip({ amount, dark = false }: { amount: number; dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <circle
          cx="8"
          cy="8"
          r="6.5"
          fill={dark ? '#3f2631' : '#feae34'}
          stroke={dark ? '#fee761' : '#3f2631'}
          strokeWidth="1.6"
        />
        <circle cx="8" cy="8" r="2.6" fill="#fee761" />
      </svg>
      {amount.toLocaleString('fa-IR')}
    </span>
  );
}

function OfferIcon({ offer }: { offer: MerchantOffer }) {
  if (offer.kind === 'relic' && offer.relicId) {
    return <SpriteIcon coord={RELICS[offer.relicId].sprite} size={28} />;
  }
  if (offer.kind === 'potion_red') {
    return <SpriteIcon coord={ITEM_SPRITES.potionRed} size={28} />;
  }
  if (offer.kind === 'heal') {
    return <Heart className="h-6 w-6 text-[#ff706d]" />;
  }
  if (offer.kind === 'shield') {
    return <Shield className="h-6 w-6 text-[#6ab0ff]" />;
  }
  if (offer.kind === 'weapon_upgrade') {
    return <Swords className="h-6 w-6 text-[#feae34]" />;
  }
  return <Sparkles className="h-6 w-6 text-[#b97aff]" />;
}

export function MerchantModal({
  floor,
  coins,
  offers,
  forcedLandscape = false,
  onBuy,
  onContinue,
}: MerchantModalProps) {
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#18101a]/84 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="merchant-modal-title"
    >
      <div
        className={`dungeon-plaque flex max-h-full w-full flex-col overflow-hidden rounded ${
          forcedLandscape ? 'max-w-2xl gap-2 p-3' : 'max-w-lg gap-3 p-4 sm:p-5'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-[#feae34]" />
            <div>
              <h2
                id="merchant-modal-title"
                className="font-display text-xl tracking-wide text-[#fee761] sm:text-2xl"
              >
                تاجر مرموز
              </h2>
              <p className="text-[11px] font-medium text-[#c0cbdc]">
                پس از طبقه {floor.toLocaleString('fa-IR')} · خرید با سکه‌های همین نوبت
              </p>
            </div>
          </div>

          <div className="dungeon-hud-plate flex items-center gap-1 rounded border-[#feae34]/80 px-2.5 py-1 text-xs font-extrabold text-[#fee761] sm:text-sm">
            <CoinChip amount={coins} />
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto touch-pan-y sm:grid-cols-2">
          {offers.map((offer) => {
            const canAfford = !offer.bought && coins >= offer.cost;
            return (
              <div
                key={offer.id}
                className={`dungeon-hud-plate flex items-center justify-between gap-2 rounded p-2.5 sm:flex-col sm:items-stretch sm:p-3 ${
                  offer.kind === 'relic' && !offer.bought ? 'border-[#b97aff]' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border-2 border-[#3f2631] bg-[#202438]">
                    <OfferIcon offer={offer} />
                  </div>
                  <div className="flex min-w-0 flex-col text-right">
                    <span className="truncate text-sm font-extrabold text-[#f8f3e9]">
                      {offer.nameFa}
                    </span>
                    <span className="text-[11px] leading-snug font-medium text-[#c0cbdc]">
                      {offer.descFa}
                    </span>
                  </div>
                </div>

                {offer.bought ? (
                  <span className="flex shrink-0 items-center justify-center gap-1 rounded border border-[#52e3a4]/60 bg-[#52e3a4]/12 px-2.5 py-1.5 text-xs font-extrabold text-[#52e3a4]">
                    <Check className="h-3.5 w-3.5" />
                    خریداری شد
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuy(offer.id)}
                    className="dungeon-btn-primary flex shrink-0 cursor-pointer items-center justify-center rounded px-3 py-1.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <CoinChip amount={offer.cost} dark />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="dungeon-btn-primary font-display flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded py-2.5 text-lg tracking-wide"
        >
          ادامه به طبقه {(floor + 1).toLocaleString('fa-IR')}
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
