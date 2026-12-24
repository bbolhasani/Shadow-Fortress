import {
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  HERO_ORDER,
  createDefaultStats,
  createDefaultUserProfile,
  type HeroId,
  type HighScoreEntry,
  type LeaderboardEntry,
  type UserProfile,
} from '../game/types';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from './firebase';

function clampInt(val: unknown, min: number, max: number): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function sanitizeDateKey(val: unknown): string {
  if (typeof val !== 'string') return '';
  const s = val.trim().slice(0, 16);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function sanitizeDisplayName(val: string | null | undefined): string {
  const cleaned = (val ?? '').trim().slice(0, 40);
  return cleaned.length >= 1 ? cleaned : 'جنگجو';
}

function sanitizeHeroId(val: unknown): HeroId {
  if (typeof val === 'string' && (HERO_ORDER as string[]).includes(val)) {
    return val as HeroId;
  }
  return 'knight';
}

export function sanitizeProfilePayload(uid: string, displayName: string, profile: UserProfile) {
  const safeHeroes = Array.from(
    new Set(
      (profile.unlockedHeroes ?? ['knight']).filter((h): h is HeroId =>
        (HERO_ORDER as string[]).includes(h)
      )
    )
  ).slice(0, 8);
  if (safeHeroes.length === 0) safeHeroes.push('knight');

  const safeSelected = safeHeroes.includes(profile.selectedHero)
    ? profile.selectedHero
    : safeHeroes[0];

  const baseStats = { ...createDefaultStats(), ...(profile.stats ?? {}) };
  const safeQuestProgress: Record<string, number> = {};
  for (const [k, v] of Object.entries(profile.questProgress ?? {}).slice(0, 10)) {
    if (k.length >= 1 && k.length <= 32) {
      safeQuestProgress[k] = clampInt(v, 0, 1000000);
    }
  }

  const safeTopScores: HighScoreEntry[] = (profile.topScores ?? [])
    .slice(0, 5)
    .map((entry) => ({
      score: clampInt(entry.score, 0, 100000000),
      rank: (['S', 'A', 'B', 'C', 'D'].includes(entry.rank) ? entry.rank : 'D') as HighScoreEntry['rank'],
      heroId: sanitizeHeroId(entry.heroId),
      floor: clampInt(entry.floor, 1, 9999),
      kills: clampInt(entry.kills, 0, 1000000),
      victory: Boolean(entry.victory),
      dateIso: String(entry.dateIso ?? '').slice(0, 32),
    }));

  return {
    uid,
    displayName: sanitizeDisplayName(displayName),
    walletCoins: clampInt(profile.walletCoins, 0, 10000000),
    unlockedHeroes: safeHeroes,
    selectedHero: safeSelected,
    inventory: {
      potion_red: clampInt(profile.inventory?.potion_red ?? 0, 0, 10),
      potion_blue: clampInt(profile.inventory?.potion_blue ?? 0, 0, 10),
      potion_green: clampInt(profile.inventory?.potion_green ?? 0, 0, 10),
      potion_swift: clampInt(profile.inventory?.potion_swift ?? 0, 0, 10),
    },
    upgrades: {
      max_hp: clampInt(profile.upgrades?.max_hp ?? 0, 0, 3),
      damage: clampInt(profile.upgrades?.damage ?? 0, 0, 3),
      greed: clampInt(profile.upgrades?.greed ?? 0, 0, 3),
      armor: clampInt(profile.upgrades?.armor ?? 0, 0, 2),
      magic_power: clampInt(profile.upgrades?.magic_power ?? 0, 0, 4),
    },
    bestScore: clampInt(profile.bestScore, 0, 100000000),
    totalRuns: clampInt(profile.totalRuns, 0, 1000000),
    totalKills: clampInt(profile.totalKills, 0, 100000000),
    lastWheelDate: sanitizeDateKey(profile.lastWheelDate),
    questsDate: sanitizeDateKey(profile.questsDate),
    questProgress: safeQuestProgress,
    claimedQuests: (profile.claimedQuests ?? []).filter((s) => typeof s === 'string').slice(0, 10),
    claimedAchievements: (profile.claimedAchievements ?? []).filter((s) => typeof s === 'string').slice(0, 20),
    stats: {
      totalChests: clampInt(baseStats.totalChests, 0, 10000000),
      bossesDefeated: clampInt(baseStats.bossesDefeated, 0, 1000000),
      wheelsSpun: clampInt(baseStats.wheelsSpun, 0, 100000),
      maxComboEver: clampInt(baseStats.maxComboEver, 0, 100000),
      perfectFloorsEver: clampInt(baseStats.perfectFloorsEver, 0, 100000),
      dailyRunsCompleted: clampInt(baseStats.dailyRunsCompleted, 0, 100000),
      relicsCollected: clampInt(baseStats.relicsCollected, 0, 1000000),
    },
    topScores: safeTopScores,
  };
}

function docDataToUserProfile(data: Record<string, unknown>, fallbackName: string): UserProfile {
  const base = createDefaultUserProfile(fallbackName);
  return {
    ...base,
    username: sanitizeDisplayName((data.displayName as string) ?? fallbackName),
    walletCoins: clampInt(data.walletCoins, 0, 10000000),
    unlockedHeroes:
      Array.isArray(data.unlockedHeroes) && data.unlockedHeroes.length > 0
        ? (data.unlockedHeroes.filter((h) => (HERO_ORDER as string[]).includes(String(h))) as HeroId[])
        : ['knight'],
    selectedHero: sanitizeHeroId(data.selectedHero),
    inventory: { ...base.inventory, ...((data.inventory as Record<string, number>) ?? {}) },
    upgrades: { ...base.upgrades, ...((data.upgrades as Record<string, number>) ?? {}) },
    bestScore: clampInt(data.bestScore, 0, 100000000),
    totalRuns: clampInt(data.totalRuns, 0, 1000000),
    totalKills: clampInt(data.totalKills, 0, 100000000),
    lastWheelDate: sanitizeDateKey(data.lastWheelDate),
    questsDate: sanitizeDateKey(data.questsDate),
    questProgress: ((data.questProgress as Record<string, number>) ?? {}),
    claimedQuests: Array.isArray(data.claimedQuests) ? (data.claimedQuests as string[]) : [],
    claimedAchievements: Array.isArray(data.claimedAchievements)
      ? (data.claimedAchievements as string[])
      : [],
    stats: { ...createDefaultStats(), ...((data.stats as Partial<UserProfile['stats']>) ?? {}) },
    topScores: Array.isArray(data.topScores) ? (data.topScores as HighScoreEntry[]).slice(0, 5) : [],
  };
}

export async function signInWithGoogleCloud(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateCloudProfile(
  user: User,
  guestSeed?: UserProfile
): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  const fallbackName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0] || 'جنگجو');

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return docDataToUserProfile(snap.data() as Record<string, unknown>, fallbackName);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const starter = guestSeed
    ? { ...guestSeed, username: fallbackName }
    : createDefaultUserProfile(fallbackName);
  const payload = sanitizeProfilePayload(user.uid, fallbackName, starter);

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const created = docDataToUserProfile(payload, fallbackName);
  void syncLeaderboardEntry(user.uid, created).catch(() => undefined);
  return created;
}

export async function saveCloudProfile(uid: string, profile: UserProfile): Promise<void> {
  const ref = doc(db, 'users', uid);
  const path = `users/${uid}`;
  const payload = sanitizeProfilePayload(uid, profile.username, profile);
  const { uid: _ignoredUid, ...mutableFields } = payload;

  try {
    await updateDoc(ref, {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncLeaderboardEntry(uid: string, profile: UserProfile): Promise<void> {
  const ref = doc(db, 'leaderboard', uid);
  const path = `leaderboard/${uid}`;
  const displayName = sanitizeDisplayName(profile.username);
  const bestScore = clampInt(profile.bestScore, 0, 100000000);
  const totalKills = clampInt(profile.totalKills, 0, 100000000);
  const heroId = sanitizeHeroId(profile.selectedHero);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        bestScore,
        heroId,
        totalKills,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existing = snap.data() as Record<string, unknown>;
    const prevScore = clampInt(existing.bestScore, 0, 100000000);
    const prevKills = clampInt(existing.totalKills, 0, 100000000);
    if (bestScore <= prevScore && totalKills <= prevKills) return;

    await updateDoc(ref, {
      displayName,
      bestScore: Math.max(prevScore, bestScore),
      heroId,
      totalKills: Math.max(prevKills, totalKills),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchGlobalLeaderboard(maxRows = 20): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('bestScore', '>=', 0),
      orderBy('bestScore', 'desc'),
      limit(Math.max(1, Math.min(50, maxRows)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        username: sanitizeDisplayName(data.displayName as string),
        bestScore: clampInt(data.bestScore, 0, 100000000),
        heroId: sanitizeHeroId(data.heroId),
        totalKills: clampInt(data.totalKills, 0, 100000000),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
