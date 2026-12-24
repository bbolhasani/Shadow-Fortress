import {
  ACHIEVEMENTS,
  DAILY_QUESTS,
  WHEEL_PRIZES,
  applyRunProgressToProfile,
  applyWheelPrize,
  canSpinWheelToday,
  claimAchievement,
  claimDailyQuest,
  normalizeDailyQuests,
  pickWheelPrizeIndex,
  type WheelPrize,
} from './meta';
import {
  HEROES,
  SHOP_CONSUMABLES,
  SHOP_UPGRADES,
  createDefaultUserProfile,
  type ConsumableId,
  type HeroId,
  type HighScoreEntry,
  type LeaderboardEntry,
  type RunRank,
  type UpgradeId,
  type UserProfile,
} from './types';

// Bearer session token stays strictly in JS memory (never stored in localStorage)
let sessionToken: string | null = null;
let offlineMode = false;

const OFFLINE_USERS_KEY = 'dezh_sayeha_offline_users_v1';

interface OfflineStoredUser {
  usernameNormalized: string;
  passHash: string;
  profile: UserProfile;
}

class BackendUnavailableError extends Error {
  constructor() {
    super('BACKEND_UNAVAILABLE');
    this.name = 'BackendUnavailableError';
  }
}

function isFileProtocol(): boolean {
  return typeof window !== 'undefined' && window.location?.protocol === 'file:';
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

// Simple deterministic local hash ONLY for standalone offline/static-host fallback
function simpleOfflineHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function loadOfflineUsers(): Record<string, OfflineStoredUser> {
  try {
    const storage = getStorage();
    const raw = storage?.getItem(OFFLINE_USERS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, OfflineStoredUser>;
  } catch {
    return {};
  }
}

function saveOfflineUsers(users: Record<string, OfflineStoredUser>): void {
  try {
    const storage = getStorage();
    storage?.setItem(OFFLINE_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
}

function registerOffline(username: string, password: string): { profile: UserProfile; offline: boolean } {
  offlineMode = true;
  const users = loadOfflineUsers();
  const key = username.toLowerCase();
  if (users[key]) throw new Error('این نام کاربری قبلاً ثبت شده است.');
  const profile = createDefaultUserProfile(username);
  users[key] = { usernameNormalized: key, passHash: simpleOfflineHash(password), profile };
  saveOfflineUsers(users);
  sessionToken = `offline:${key}`;
  return { profile, offline: true };
}

function loginOffline(username: string, password: string): { profile: UserProfile; offline: boolean } {
  offlineMode = true;
  const users = loadOfflineUsers();
  const key = username.toLowerCase();
  const found = users[key];
  if (!found || found.passHash !== simpleOfflineHash(password)) {
    throw new Error('نام کاربری یا رمز عبور اشتباه است.');
  }
  sessionToken = `offline:${key}`;
  return { profile: found.profile, offline: true };
}

function selectHeroOffline(heroId: HeroId): UserProfile {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  if (!user.profile.unlockedHeroes.includes(heroId)) throw new Error('این قهرمان هنوز خریداری نشده است.');
  user.profile.selectedHero = heroId;
  saveOfflineUsers(users);
  return { ...user.profile };
}

function buyHeroOffline(heroId: HeroId): UserProfile {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  const def = HEROES[heroId];
  if (!user.profile.unlockedHeroes.includes(heroId)) {
    if (user.profile.walletCoins < def.price) throw new Error('سکه کافی ندارید.');
    user.profile.walletCoins -= def.price;
    user.profile.unlockedHeroes.push(heroId);
  }
  user.profile.selectedHero = heroId;
  saveOfflineUsers(users);
  return { ...user.profile };
}

function buyItemOffline(itemId: ConsumableId): UserProfile {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  const def = SHOP_CONSUMABLES.find((x) => x.id === itemId);
  if (!def) throw new Error('آیتم نامعتبر است.');
  if (user.profile.inventory[itemId] >= def.maxOwned) throw new Error('ظرفیت تکمیل است.');
  if (user.profile.walletCoins < def.price) throw new Error('سکه کافی ندارید.');
  user.profile.walletCoins -= def.price;
  user.profile.inventory[itemId] += 1;
  saveOfflineUsers(users);
  return { ...user.profile };
}

function buyUpgradeOffline(upgradeId: UpgradeId): UserProfile {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  const def = SHOP_UPGRADES.find((x) => x.id === upgradeId);
  if (!def) throw new Error('ارتقا نامعتبر است.');
  const lv = user.profile.upgrades[upgradeId];
  if (lv >= def.maxLevel) throw new Error('در بیشترین سطح است.');
  const price = def.costs[lv];
  if (user.profile.walletCoins < price) throw new Error('سکه کافی ندارید.');
  user.profile.walletCoins -= price;
  user.profile.upgrades[upgradeId] = lv + 1;
  saveOfflineUsers(users);
  return { ...user.profile };
}

function spinWheelOffline(): { prize: WheelPrize; prizeIndex: number; profile: UserProfile } {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  const norm = normalizeDailyQuests(user.profile);
  if (!canSpinWheelToday(norm)) {
    throw new Error('امروز گردونه را چرخانده‌اید. فردا دوباره سر بزنید!');
  }
  const prizeIndex = pickWheelPrizeIndex(Math.random());
  const prize = WHEEL_PRIZES[prizeIndex];
  const updated = applyWheelPrize(norm, prize);
  user.profile = updated;
  saveOfflineUsers(users);
  return { prize, prizeIndex, profile: { ...updated } };
}

function claimQuestOffline(questId: string): UserProfile {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  const norm = normalizeDailyQuests(user.profile);
  const questDef = DAILY_QUESTS.find((q) => q.id === questId);
  if (!questDef) throw new Error('مأموریت نامعتبر است.');
  if (norm.claimedQuests?.includes(questId)) throw new Error('جایزه این مأموریت قبلاً دریافت شده است.');
  if ((norm.questProgress?.[questId] ?? 0) < questDef.goal) {
    throw new Error('این مأموریت هنوز تکمیل نشده است.');
  }
  const updated = claimDailyQuest(norm, questId);
  user.profile = updated;
  saveOfflineUsers(users);
  return { ...updated };
}

function claimAchievementOffline(achievementId: string): UserProfile {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  const norm = normalizeDailyQuests(user.profile);
  const achDef = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!achDef) throw new Error('دستاورد نامعتبر است.');
  if (norm.claimedAchievements?.includes(achievementId)) {
    throw new Error('جایزه این دستاورد قبلاً دریافت شده است.');
  }
  const prog = achDef.getProgress(norm);
  if (prog.current < prog.goal) throw new Error('این دستاورد هنوز تکمیل نشده است.');
  const updated = claimAchievement(norm, achievementId);
  user.profile = updated;
  saveOfflineUsers(users);
  return { ...updated };
}

function syncRunOffline(input: RunSyncInput): UserProfile {
  const key = sessionToken?.replace('offline:', '') ?? '';
  const users = loadOfflineUsers();
  const user = users[key];
  if (!user) throw new Error('ابتدا وارد حساب شوید.');
  user.profile.walletCoins += Math.max(0, Math.round(input.coinsEarned));
  for (const item of input.consumedItems ?? []) {
    if (user.profile.inventory[item] > 0) user.profile.inventory[item] -= 1;
  }
  if (input.finishRun) {
    user.profile.totalRuns += 1;
    user.profile.totalKills += input.kills;
    user.profile.bestScore = Math.max(user.profile.bestScore, Math.round(input.score));
    if (input.score > 0) {
      const entry: HighScoreEntry = {
        score: Math.round(input.score),
        rank: input.rank,
        heroId: input.heroId,
        floor: input.floor,
        kills: input.kills,
        victory: input.victory,
        dateIso: new Date().toISOString().slice(0, 10),
      };
      user.profile.topScores = [...user.profile.topScores, entry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    }
  }
  user.profile = applyRunProgressToProfile(user.profile, {
    kills: input.kills,
    floorsCleared: input.floorsCleared ?? 0,
    chestsOpened: input.chestsOpened ?? 0,
    bossesDefeated: input.bossesDefeated ?? 0,
    relicsCollected: input.relicsCollected ?? 0,
    perfectFloors: input.perfectFloors ?? 0,
    maxCombo: input.maxCombo ?? 0,
    dailyCompleted: Boolean(input.dailyCompleted),
  });
  saveOfflineUsers(users);
  return { ...user.profile };
}

async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new BackendUnavailableError();
  }

  const contentType = res.headers.get('content-type') ?? '';
  const isJson = contentType.toLowerCase().includes('application/json');

  // Static hosts / read-only servers / 5xx gateway errors cleanly trigger local persistence fallback
  if (res.status === 404 || res.status === 405 || res.status === 501 || res.status >= 500 || !isJson) {
    throw new BackendUnavailableError();
  }

  const data = await res.json().catch(() => null);
  if (!data || typeof data !== 'object') {
    throw new BackendUnavailableError();
  }

  if (!res.ok) {
    const errMsg = (data as { error?: unknown }).error;
    if (typeof errMsg === 'string') {
      throw new Error(errMsg);
    }
    throw new BackendUnavailableError();
  }

  return data as T;
}

export function isOfflineStorageMode(): boolean {
  return offlineMode || isFileProtocol();
}

export function hasActiveSession(): boolean {
  return Boolean(sessionToken);
}

export function resetAccountServiceForTests(): void {
  sessionToken = null;
  offlineMode = false;
}

export async function registerAccount(
  username: string,
  password: string
): Promise<{ profile: UserProfile; offline: boolean }> {
  const clean = username.trim();
  if (clean.length < 2 || clean.length > 24) {
    throw new Error('نام کاربری باید بین ۲ تا ۲۴ کاراکتر باشد.');
  }
  if (password.length < 4) {
    throw new Error('رمز عبور باید حداقل ۴ کاراکتر باشد.');
  }

  if (isFileProtocol() || offlineMode) {
    return registerOffline(clean, password);
  }

  try {
    const res = await apiRequest<{ token: string; profile: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: { username: clean, password },
    });
    sessionToken = res.token;
    return { profile: res.profile, offline: false };
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      return registerOffline(clean, password);
    }
    throw err;
  }
}

export async function loginAccount(
  username: string,
  password: string
): Promise<{ profile: UserProfile; offline: boolean }> {
  const clean = username.trim();
  if (!clean || !password) {
    throw new Error('نام کاربری و رمز عبور را وارد کنید.');
  }

  if (isFileProtocol() || offlineMode) {
    return loginOffline(clean, password);
  }

  try {
    const res = await apiRequest<{ token: string; profile: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: { username: clean, password },
    });
    sessionToken = res.token;
    return { profile: res.profile, offline: false };
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      return loginOffline(clean, password);
    }
    throw err;
  }
}

export async function logoutAccount(): Promise<void> {
  if (sessionToken && !offlineMode && !isFileProtocol()) {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
  }
  sessionToken = null;
}

export async function selectHeroOnAccount(heroId: HeroId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    return selectHeroOffline(heroId);
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/profile/select-hero', {
      method: 'POST',
      body: { heroId },
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return selectHeroOffline(heroId);
    }
    throw err;
  }
}

export async function buyHeroOnAccount(heroId: HeroId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    return buyHeroOffline(heroId);
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/shop/buy-hero', {
      method: 'POST',
      body: { heroId },
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return buyHeroOffline(heroId);
    }
    throw err;
  }
}

export async function buyItemOnAccount(itemId: ConsumableId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    return buyItemOffline(itemId);
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/shop/buy-item', {
      method: 'POST',
      body: { itemId },
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return buyItemOffline(itemId);
    }
    throw err;
  }
}

export async function buyUpgradeOnAccount(upgradeId: UpgradeId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    return buyUpgradeOffline(upgradeId);
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/shop/buy-upgrade', {
      method: 'POST',
      body: { upgradeId },
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return buyUpgradeOffline(upgradeId);
    }
    throw err;
  }
}

export interface RunSyncInput {
  coinsEarned: number;
  score: number;
  kills: number;
  floor: number;
  victory: boolean;
  finishRun: boolean;
  heroId: HeroId;
  rank: RunRank;
  consumedItems?: ConsumableId[];
  floorsCleared?: number;
  chestsOpened?: number;
  bossesDefeated?: number;
  relicsCollected?: number;
  perfectFloors?: number;
  maxCombo?: number;
  dailyCompleted?: boolean;
}

export async function refreshProfileOnAccount(): Promise<UserProfile | null> {
  if (!sessionToken) return null;
  if (offlineMode || isFileProtocol()) {
    const key = sessionToken.replace('offline:', '');
    const users = loadOfflineUsers();
    return users[key]?.profile ? { ...users[key].profile } : null;
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/profile');
    return res.profile;
  } catch {
    return null;
  }
}

export async function spinWheelOnAccount(): Promise<{
  prize: WheelPrize;
  prizeIndex: number;
  profile: UserProfile;
}> {
  if (offlineMode || isFileProtocol()) {
    return spinWheelOffline();
  }
  try {
    return await apiRequest<{ prize: WheelPrize; prizeIndex: number; profile: UserProfile }>(
      '/api/rewards/spin-wheel',
      { method: 'POST' }
    );
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return spinWheelOffline();
    }
    throw err;
  }
}

export async function claimQuestOnAccount(questId: string): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    return claimQuestOffline(questId);
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/rewards/claim-quest', {
      method: 'POST',
      body: { questId },
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return claimQuestOffline(questId);
    }
    throw err;
  }
}

export async function claimAchievementOnAccount(achievementId: string): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    return claimAchievementOffline(achievementId);
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/rewards/claim-achievement', {
      method: 'POST',
      body: { achievementId },
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return claimAchievementOffline(achievementId);
    }
    throw err;
  }
}

export async function syncRunOnAccount(input: RunSyncInput): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    return syncRunOffline(input);
  }
  try {
    const res = await apiRequest<{ profile: UserProfile }>('/api/profile/sync-run', {
      method: 'POST',
      body: input,
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return syncRunOffline(input);
    }
    throw err;
  }
}

function getOfflineLeaderboard(): LeaderboardEntry[] {
  const users = loadOfflineUsers();
  return Object.values(users)
    .filter((u) => u.profile.bestScore > 0)
    .map((u) => ({
      username: u.profile.username,
      bestScore: u.profile.bestScore,
      heroId: u.profile.selectedHero,
      totalKills: u.profile.totalKills,
    }))
    .sort((a, b) => b.bestScore - a.bestScore)
    .slice(0, 10);
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (offlineMode || isFileProtocol()) {
    return getOfflineLeaderboard();
  }
  try {
    const res = await apiRequest<{ entries: LeaderboardEntry[] }>('/api/leaderboard');
    return res.entries ?? [];
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineMode = true;
      return getOfflineLeaderboard();
    }
    return [];
  }
}
