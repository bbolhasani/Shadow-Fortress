import { useEffect, useState } from 'react';
import { Award, Check, ScrollText, X } from 'lucide-react';
import { ACHIEVEMENTS, DAILY_QUESTS, normalizeDailyQuests } from '../game/meta';
import type { UserProfile } from '../game/types';

interface QuestsModalProps {
  profile: UserProfile;
  forcedLandscape?: boolean;
  onClose: () => void;
  onClaimQuest: (questId: string) => Promise<void>;
  onClaimAchievement: (achId: string) => Promise<void>;
}

function CoinPill({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" fill="#3f2631" stroke="#fee761" strokeWidth="1.6" />
        <circle cx="8" cy="8" r="2.6" fill="#fee761" />
      </svg>
      +{amount.toLocaleString('fa-IR')}
    </span>
  );
}

export function QuestsModal({
  profile,
  forcedLandscape = false,
  onClose,
  onClaimQuest,
  onClaimAchievement,
}: QuestsModalProps) {
  const [tab, setTab] = useState<'quests' | 'achievements'>('quests');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isShortViewport, setIsShortViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );

  const handleClaim = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setErrorMsg(null);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'دریافت جایزه انجام نشد.');
    } finally {
      setBusyId(null);
    }
  };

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

  const norm = normalizeDailyQuests(profile);
  const isCompact = forcedLandscape || isShortViewport;

  const readyQuests = DAILY_QUESTS.filter(
    (q) => !(norm.claimedQuests ?? []).includes(q.id) && (norm.questProgress?.[q.id] ?? 0) >= q.goal
  ).length;
  const readyAchs = ACHIEVEMENTS.filter((a) => {
    const p = a.getProgress(norm);
    return !(norm.claimedAchievements ?? []).includes(a.id) && p.current >= p.goal;
  }).length;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#18101a]/82 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quests-modal-title"
    >
      <div
        className={`dungeon-plaque flex max-h-full w-full flex-col overflow-hidden rounded ${
          isCompact ? 'max-w-2xl gap-2 p-3' : 'max-w-lg gap-3 p-4 sm:p-5'
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-[#feae34]" />
            <h2
              id="quests-modal-title"
              className={`font-display tracking-wide text-[#fee761] ${isCompact ? 'text-xl' : 'text-2xl'}`}
            >
              مأموریت‌ها و دستاوردها
            </h2>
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

        {/* Tabs */}
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="tab-daily-quests"
            onClick={() => setTab('quests')}
            className={`relative flex cursor-pointer items-center justify-center gap-1.5 rounded py-2 text-xs font-extrabold sm:text-sm ${
              tab === 'quests' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
            }`}
          >
            <ScrollText className="h-4 w-4" />
            مأموریت روزانه
            {readyQuests > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e84537] px-1 text-[10px] font-black text-white">
                {readyQuests.toLocaleString('fa-IR')}
              </span>
            )}
          </button>
          <button
            type="button"
            data-testid="tab-achievements"
            onClick={() => setTab('achievements')}
            className={`relative flex cursor-pointer items-center justify-center gap-1.5 rounded py-2 text-xs font-extrabold sm:text-sm ${
              tab === 'achievements' ? 'dungeon-btn-primary' : 'dungeon-hud-plate text-[#c0cbdc]'
            }`}
          >
            <Award className="h-4 w-4" />
            دستاوردها
            {readyAchs > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e84537] px-1 text-[10px] font-black text-white">
                {readyAchs.toLocaleString('fa-IR')}
              </span>
            )}
          </button>
        </div>

        {/* Error Feedback */}
        {errorMsg && (
          <p className="shrink-0 rounded border border-[#e84537] bg-[#e84537]/16 px-3 py-1.5 text-center text-xs font-bold text-[#ffb1ac]">
            {errorMsg}
          </p>
        )}

        {/* Scrollable List */}
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pl-0.5 touch-pan-y">
          {tab === 'quests' &&
            DAILY_QUESTS.map((q) => {
              const current = Math.min(q.goal, norm.questProgress?.[q.id] ?? 0);
              const pct = Math.round((current / q.goal) * 100);
              const claimed = (norm.claimedQuests ?? []).includes(q.id);
              const ready = !claimed && current >= q.goal;

              return (
                <div
                  key={q.id}
                  className={`dungeon-hud-plate flex items-center justify-between gap-3 rounded p-3 ${
                    ready ? 'border-[#fee761] bg-[#363e5e]' : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="text-sm font-extrabold text-[#f8f3e9]">{q.titleFa}</span>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-sm border border-[#3f2631] bg-[#202438]">
                        <div
                          className={`h-full transition-all ${ready || claimed ? 'bg-[#52e3a4]' : 'bg-[#feae34]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[#c0cbdc]">
                        {current.toLocaleString('fa-IR')} از {q.goal.toLocaleString('fa-IR')}
                      </span>
                    </div>
                  </div>

                  {claimed ? (
                    <span className="flex shrink-0 items-center gap-1 rounded border border-[#52e3a4]/60 bg-[#52e3a4]/12 px-2.5 py-1.5 text-xs font-extrabold text-[#52e3a4]">
                      <Check className="h-3.5 w-3.5" />
                      دریافت شد
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready || busyId !== null}
                      onClick={() => void handleClaim(q.id, () => onClaimQuest(q.id))}
                      className="dungeon-btn-primary shrink-0 cursor-pointer rounded px-3 py-1.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <CoinPill amount={q.rewardCoins} />
                    </button>
                  )}
                </div>
              );
            })}

          {tab === 'achievements' &&
            ACHIEVEMENTS.map((a) => {
              const prog = a.getProgress(norm);
              const pct = Math.round((prog.current / prog.goal) * 100);
              const claimed = (norm.claimedAchievements ?? []).includes(a.id);
              const ready = !claimed && prog.current >= prog.goal;

              return (
                <div
                  key={a.id}
                  className={`dungeon-hud-plate flex items-center justify-between gap-3 rounded p-3 ${
                    ready ? 'border-[#fee761] bg-[#363e5e]' : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm font-extrabold text-[#f8f3e9]">{a.titleFa}</span>
                    <span className="text-[11px] font-medium text-[#c0cbdc]">{a.descFa}</span>
                    <div className="mt-0.5 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-sm border border-[#3f2631] bg-[#202438]">
                        <div
                          className={`h-full transition-all ${ready || claimed ? 'bg-[#52e3a4]' : 'bg-[#b97aff]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[#c0cbdc]">
                        {prog.current.toLocaleString('fa-IR')} از {prog.goal.toLocaleString('fa-IR')}
                      </span>
                    </div>
                  </div>

                  {claimed ? (
                    <span className="flex shrink-0 items-center gap-1 rounded border border-[#52e3a4]/60 bg-[#52e3a4]/12 px-2.5 py-1.5 text-xs font-extrabold text-[#52e3a4]">
                      <Check className="h-3.5 w-3.5" />
                      دریافت شد
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready || busyId !== null}
                      data-testid={`claim-ach-${a.id}`}
                      onClick={() => void handleClaim(a.id, () => onClaimAchievement(a.id))}
                      className="dungeon-btn-primary shrink-0 cursor-pointer rounded px-3 py-1.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <CoinPill amount={a.rewardCoins} />
                    </button>
                  )}
                </div>
              );
            })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="dungeon-btn-secondary w-full shrink-0 cursor-pointer rounded py-2 text-sm font-bold"
        >
          بازگشت
        </button>
      </div>
    </div>
  );
}
