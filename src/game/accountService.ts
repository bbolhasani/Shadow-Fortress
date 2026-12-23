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

function isFileProtocol(): boolean {
  return typeof window !== 'undefined' && window.location.protocol === 'file:';
}

// Simple deterministic local hash ONLY for standalone offline file:// demo fallback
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
    const raw = localStorage.getItem(OFFLINE_USERS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, OfflineStoredUser>;
  } catch {
    return {};
  }
}

function saveOfflineUsers(users: Record<string, OfflineStoredUser>): void {
  try {
    localStorage.setItem(OFFLINE_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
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
  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'خطا در ارتباط با سرور');
  }
  return data as T;
}

export function isOfflineStorageMode(): boolean {
  return offlineMode || isFileProtocol();
}

export function hasActiveSession(): boolean {
  return Boolean(sessionToken);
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
    offlineMode = true;
    const users = loadOfflineUsers();
    const key = clean.toLowerCase();
    if (users[key]) throw new Error('این نام کاربری قبلاً ثبت شده است.');
    const profile = createDefaultUserProfile(clean);
    users[key] = { usernameNormalized: key, passHash: simpleOfflineHash(password), profile };
    saveOfflineUsers(users);
    sessionToken = `offline:${key}`;
    return { profile, offline: true };
  }

  const res = await apiRequest<{ token: string; profile: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: { username: clean, password },
  });
  sessionToken = res.token;
  return { profile: res.profile, offline: false };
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
    offlineMode = true;
    const users = loadOfflineUsers();
    const key = clean.toLowerCase();
    const found = users[key];
    if (!found || found.passHash !== simpleOfflineHash(password)) {
      throw new Error('نام کاربری یا رمز عبور اشتباه است.');
    }
    sessionToken = `offline:${key}`;
    return { profile: found.profile, offline: true };
  }

  const res = await apiRequest<{ token: string; profile: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: { username: clean, password },
  });
  sessionToken = res.token;
  return { profile: res.profile, offline: false };
}

export async function logoutAccount(): Promise<void> {
  if (sessionToken && !offlineMode && !isFileProtocol()) {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
  }
  sessionToken = null;
}

export async function selectHeroOnAccount(heroId: HeroId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
    const key = sessionToken?.replace('offline:', '') ?? '';
    const users = loadOfflineUsers();
    const user = users[key];
    if (!user) throw new Error('ابتدا وارد حساب شوید.');
    if (!user.profile.unlockedHeroes.includes(heroId)) throw new Error('این قهرمان هنوز خریداری نشده است.');
    user.profile.selectedHero = heroId;
    saveOfflineUsers(users);
    return { ...user.profile };
  }
  const res = await apiRequest<{ profile: UserProfile }>('/api/profile/select-hero', {
    method: 'POST',
    body: { heroId },
  });
  return res.profile;
}

export async function buyHeroOnAccount(heroId: HeroId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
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
  const res = await apiRequest<{ profile: UserProfile }>('/api/shop/buy-hero', {
    method: 'POST',
    body: { heroId },
  });
  return res.profile;
}

export async function buyItemOnAccount(itemId: ConsumableId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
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
  const res = await apiRequest<{ profile: UserProfile }>('/api/shop/buy-item', {
    method: 'POST',
    body: { itemId },
  });
  return res.profile;
}

export async function buyUpgradeOnAccount(upgradeId: UpgradeId): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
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
  const res = await apiRequest<{ profile: UserProfile }>('/api/shop/buy-upgrade', {
    method: 'POST',
    body: { upgradeId },
  });
  return res.profile;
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
}

export async function syncRunOnAccount(input: RunSyncInput): Promise<UserProfile> {
  if (offlineMode || isFileProtocol()) {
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
    saveOfflineUsers(users);
    return { ...user.profile };
  }

  const res = await apiRequest<{ profile: UserProfile }>('/api/profile/sync-run', {
    method: 'POST',
    body: input,
  });
  return res.profile;
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (offlineMode || isFileProtocol()) {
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
  try {
    const res = await apiRequest<{ entries: LeaderboardEntry[] }>('/api/leaderboard');
    return res.entries ?? [];
  } catch {
    return [];
  }
}
