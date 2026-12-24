import {
  RELIC_ORDER,
  RELICS,
  createDefaultStats,
  type ConsumableId,
  type MerchantOffer,
  type RelicId,
  type UserProfile,
} from './types';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ==================== DAILY CHALLENGE ====================
export type DailyModifierId = 'fast_enemies' | 'double_damage' | 'extra_traps' | 'golden_run';

export interface DailyChallengeInfo {
  dateKey: string;
  seed: number;
  modifier: DailyModifierId;
  titleFa: string;
  descFa: string;
  coinMultiplier: number;
}

const DAILY_MODIFIERS: Record<DailyModifierId, { titleFa: string; descFa: string }> = {
  fast_enemies: {
    titleFa: 'شتاب سایه‌ها',
    descFa: 'دشمنان ۲۵٪ سریع‌ترند · سکه ۲ برابر',
  },
  double_damage: {
    titleFa: 'تیغ مرگبار',
    descFa: 'آسیب همه حملات بیشتر · سکه ۲ برابر',
  },
  extra_traps: {
    titleFa: 'تالار تله‌ها',
    descFa: 'تله‌های نیزه‌ای و بشکه‌های انفجاری بیشتر · سکه ۲ برابر',
  },
  golden_run: {
    titleFa: 'باران طلا',
    descFa: 'گنج فراوان‌تر و دشمنان سرسخت‌تر · سکه ۲ برابر',
  },
};

export function hashDateSeed(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0) || 12345;
}

export function getDailyChallengeInfo(date = new Date()): DailyChallengeInfo {
  const dateKey = getTodayKey(date);
  const seed = hashDateSeed(dateKey);
  const order: DailyModifierId[] = ['fast_enemies', 'double_damage', 'extra_traps', 'golden_run'];
  const modifier = order[seed % order.length];
  return {
    dateKey,
    seed,
    modifier,
    titleFa: DAILY_MODIFIERS[modifier].titleFa,
    descFa: DAILY_MODIFIERS[modifier].descFa,
    coinMultiplier: 2,
  };
}

// ==================== DAILY LUCKY WHEEL ====================
export interface WheelPrize {
  id: string;
  labelFa: string;
  kind: 'coins' | 'potion';
  amount: number;
  potionId?: ConsumableId;
  color: string;
  textColor: string;
  weight: number;
}

export const WHEEL_PRIZES: WheelPrize[] = [
  { id: 'c40', labelFa: '۴۰ سکه', kind: 'coins', amount: 40, color: '#3b4568', textColor: '#fee761', weight: 22 },
  { id: 'pot_red', labelFa: 'معجون جان', kind: 'potion', amount: 1, potionId: 'potion_red', color: '#7a2f3a', textColor: '#ffd4d2', weight: 18 },
  { id: 'c85', labelFa: '۸۵ سکه', kind: 'coins', amount: 85, color: '#5d4a26', textColor: '#fee761', weight: 18 },
  { id: 'pot_blue', labelFa: 'معجون سپر', kind: 'potion', amount: 1, potionId: 'potion_blue', color: '#2b4f78', textColor: '#d5e9ff', weight: 12 },
  { id: 'c150', labelFa: '۱۵۰ سکه', kind: 'coins', amount: 150, color: '#6b3f20', textColor: '#fee761', weight: 12 },
  { id: 'pot_green', labelFa: 'اکسیر قدرت', kind: 'potion', amount: 1, potionId: 'potion_green', color: '#265c4d', textColor: '#b7ffe0', weight: 8 },
  { id: 'c280', labelFa: '۲۸۰ سکه', kind: 'coins', amount: 280, color: '#69346e', textColor: '#fee761', weight: 6 },
  { id: 'jackpot', labelFa: '۶۰۰ سکه!', kind: 'coins', amount: 600, color: '#d48a1e', textColor: '#3f2631', weight: 4 },
];

export function canSpinWheelToday(profile: UserProfile, date = new Date()): boolean {
  return profile.lastWheelDate !== getTodayKey(date);
}

export function pickWheelPrizeIndex(rngValue: number): number {
  const total = WHEEL_PRIZES.reduce((acc, p) => acc + p.weight, 0);
  let target = Math.max(0, Math.min(0.999999, rngValue)) * total;
  for (let i = 0; i < WHEEL_PRIZES.length; i++) {
    target -= WHEEL_PRIZES[i].weight;
    if (target <= 0) return i;
  }
  return 0;
}

export function applyWheelPrize(
  profile: UserProfile,
  prize: WheelPrize,
  date = new Date()
): UserProfile {
  const nextStats = { ...createDefaultStats(), ...(profile.stats ?? {}) };
  nextStats.wheelsSpun += 1;

  const nextInv = { ...profile.inventory };
  let nextCoins = profile.walletCoins;
  if (prize.kind === 'coins') {
    nextCoins += prize.amount;
  } else if (prize.kind === 'potion' && prize.potionId) {
    nextInv[prize.potionId] = Math.min(5, (nextInv[prize.potionId] ?? 0) + prize.amount);
  }

  return {
    ...profile,
    walletCoins: nextCoins,
    inventory: nextInv,
    lastWheelDate: getTodayKey(date),
    stats: nextStats,
    updatedAt: new Date().toISOString(),
  };
}

// ==================== MERCHANT OFFERS ====================
export function generateMerchantOffers(
  floorNumber: number,
  ownedRelics: RelicId[],
  rngValue = Math.random
): MerchantOffer[] {
  const remainingRelics = RELIC_ORDER.filter((id) => !ownedRelics.includes(id));
  const pickedRelic =
    remainingRelics.length > 0
      ? remainingRelics[Math.floor(rngValue() * remainingRelics.length)]
      : null;

  const offers: MerchantOffer[] = [
    {
      id: `heal-${floorNumber}`,
      kind: 'heal',
      nameFa: 'شفای فوری',
      descFa: 'بازیابی ۲ جان در همین نوبت',
      cost: 22 + Math.floor(floorNumber * 2),
      bought: false,
    },
    {
      id: `shield-${floorNumber}`,
      kind: 'shield',
      nameFa: 'سپر پولادین',
      descFa: '+۱ سپر آبی اضافه',
      cost: 30 + Math.floor(floorNumber * 2.5),
      bought: false,
    },
    {
      id: `upg-${floorNumber}`,
      kind: 'weapon_upgrade',
      nameFa: 'ارتقای سلاح',
      descFa: 'سلاح فعلی یک رده قوی‌تر می‌شود',
      cost: 55 + Math.floor(floorNumber * 4),
      bought: false,
    },
  ];

  if (pickedRelic) {
    const def = RELICS[pickedRelic];
    offers.push({
      id: `relic-${floorNumber}-${pickedRelic}`,
      kind: 'relic',
      nameFa: def.nameFa,
      descFa: def.descFa,
      cost: 48 + Math.floor(floorNumber * 3),
      relicId: pickedRelic,
      bought: false,
    });
  } else {
    offers.push({
      id: `pot-${floorNumber}`,
      kind: 'potion_red',
      nameFa: 'معجون جان',
      descFa: '+۱ معجون قرمز برای نبرد بعدی',
      cost: 28 + Math.floor(floorNumber * 2),
      bought: false,
    });
  }

  return offers;
}

// ==================== DAILY QUESTS & ACHIEVEMENTS ====================
export interface QuestDef {
  id: string;
  titleFa: string;
  goal: number;
  rewardCoins: number;
}

export const DAILY_QUESTS: QuestDef[] = [
  { id: 'q_kills_25', titleFa: 'شکست دادن ۲۵ دشمن', goal: 25, rewardCoins: 90 },
  { id: 'q_floors_3', titleFa: 'پاک‌سازی ۳ طبقه', goal: 3, rewardCoins: 110 },
  { id: 'q_chests_4', titleFa: 'باز کردن ۴ صندوقچه', goal: 4, rewardCoins: 80 },
];

export interface AchievementDef {
  id: string;
  titleFa: string;
  descFa: string;
  rewardCoins: number;
  getProgress: (profile: UserProfile) => { current: number; goal: number };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_boss',
    titleFa: 'قاتل باس',
    descFa: 'اولین باس دژ را شکست بده',
    rewardCoins: 180,
    getProgress: (p) => ({ current: Math.min(1, p.stats?.bossesDefeated ?? 0), goal: 1 }),
  },
  {
    id: 'ach_flawless',
    titleFa: 'بی‌گزند',
    descFa: 'یک طبقه را بدون آسیب رد کن',
    rewardCoins: 150,
    getProgress: (p) => ({ current: Math.min(1, p.stats?.perfectFloorsEver ?? 0), goal: 1 }),
  },
  {
    id: 'ach_combo_15',
    titleFa: 'استاد زنجیره',
    descFa: 'به زنجیره ضربه ۱۵ برسی',
    rewardCoins: 200,
    getProgress: (p) => ({ current: Math.min(15, p.stats?.maxComboEver ?? 0), goal: 15 }),
  },
  {
    id: 'ach_kills_100',
    titleFa: 'شکارچی کهنه‌کار',
    descFa: '۱۰۰ دشمن را نابود کن',
    rewardCoins: 260,
    getProgress: (p) => ({ current: Math.min(100, p.totalKills ?? 0), goal: 100 }),
  },
  {
    id: 'ach_wheel',
    titleFa: 'خوش‌شانس',
    descFa: 'گردونه شانس روزانه را بچرخان',
    rewardCoins: 100,
    getProgress: (p) => ({ current: Math.min(1, p.stats?.wheelsSpun ?? 0), goal: 1 }),
  },
  {
    id: 'ach_relics',
    titleFa: 'گردآورنده طلسم',
    descFa: '۳ طلسم در طول بازی‌ها پیدا کن',
    rewardCoins: 220,
    getProgress: (p) => ({ current: Math.min(3, p.stats?.relicsCollected ?? 0), goal: 3 }),
  },
  {
    id: 'ach_daily',
    titleFa: 'قهرمان روزانه',
    descFa: 'یک دست چالش روزانه را تمام کن',
    rewardCoins: 240,
    getProgress: (p) => ({ current: Math.min(1, p.stats?.dailyRunsCompleted ?? 0), goal: 1 }),
  },
];

export function normalizeDailyQuests(profile: UserProfile, date = new Date()): UserProfile {
  const today = getTodayKey(date);
  if (profile.questsDate === today) return profile;
  return {
    ...profile,
    questsDate: today,
    questProgress: {},
    claimedQuests: [],
    stats: { ...createDefaultStats(), ...(profile.stats ?? {}) },
  };
}

export function getClaimableRewardsCount(profile: UserProfile, date = new Date()): number {
  const norm = normalizeDailyQuests(profile, date);
  let count = 0;
  for (const q of DAILY_QUESTS) {
    const val = norm.questProgress?.[q.id] ?? 0;
    const claimed = norm.claimedQuests?.includes(q.id) ?? false;
    if (!claimed && val >= q.goal) count++;
  }
  for (const a of ACHIEVEMENTS) {
    const prog = a.getProgress(norm);
    const claimed = norm.claimedAchievements?.includes(a.id) ?? false;
    if (!claimed && prog.current >= prog.goal) count++;
  }
  return count;
}

export function applyRunProgressToProfile(
  profile: UserProfile,
  delta: {
    kills?: number;
    floorsCleared?: number;
    chestsOpened?: number;
    bossesDefeated?: number;
    relicsCollected?: number;
    perfectFloors?: number;
    maxCombo?: number;
    dailyCompleted?: boolean;
  },
  date = new Date()
): UserProfile {
  const norm = normalizeDailyQuests(profile, date);
  const nextProg = { ...(norm.questProgress ?? {}) };
  if (delta.kills) nextProg.q_kills_25 = (nextProg.q_kills_25 ?? 0) + delta.kills;
  if (delta.floorsCleared) nextProg.q_floors_3 = (nextProg.q_floors_3 ?? 0) + delta.floorsCleared;
  if (delta.chestsOpened) nextProg.q_chests_4 = (nextProg.q_chests_4 ?? 0) + delta.chestsOpened;

  const stats = { ...createDefaultStats(), ...(norm.stats ?? {}) };
  stats.totalChests += delta.chestsOpened ?? 0;
  stats.bossesDefeated += delta.bossesDefeated ?? 0;
  stats.relicsCollected += delta.relicsCollected ?? 0;
  stats.perfectFloorsEver = Math.max(stats.perfectFloorsEver, delta.perfectFloors ?? 0);
  stats.maxComboEver = Math.max(stats.maxComboEver, delta.maxCombo ?? 0);
  if (delta.dailyCompleted) stats.dailyRunsCompleted += 1;

  return {
    ...norm,
    questProgress: nextProg,
    stats,
    updatedAt: new Date().toISOString(),
  };
}

export function claimDailyQuest(profile: UserProfile, questId: string, date = new Date()): UserProfile {
  const norm = normalizeDailyQuests(profile, date);
  const q = DAILY_QUESTS.find((x) => x.id === questId);
  if (!q) return norm;
  if (norm.claimedQuests?.includes(questId)) return norm;
  if ((norm.questProgress?.[questId] ?? 0) < q.goal) return norm;
  return {
    ...norm,
    walletCoins: norm.walletCoins + q.rewardCoins,
    claimedQuests: [...(norm.claimedQuests ?? []), questId],
    updatedAt: new Date().toISOString(),
  };
}

export function claimAchievement(profile: UserProfile, achId: string): UserProfile {
  const a = ACHIEVEMENTS.find((x) => x.id === achId);
  if (!a) return profile;
  if (profile.claimedAchievements?.includes(achId)) return profile;
  const prog = a.getProgress(profile);
  if (prog.current < prog.goal) return profile;
  return {
    ...profile,
    walletCoins: profile.walletCoins + a.rewardCoins,
    claimedAchievements: [...(profile.claimedAchievements ?? []), achId],
    updatedAt: new Date().toISOString(),
  };
}
