import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  HEROES,
  SHOP_CONSUMABLES,
  SHOP_UPGRADES,
  createDefaultUserProfile,
} from './src/game/types.ts';
import type {
  ConsumableId,
  HeroId,
  HighScoreEntry,
  LeaderboardEntry,
  RunRank,
  UpgradeId,
  UserProfile,
} from './src/game/types.ts';

interface StoredUserRecord {
  id: string;
  usernameNormalized: string;
  salt: string;
  passwordHash: string;
  profile: UserProfile;
}

interface SessionRecord {
  userId: string;
  createdAt: number;
  expiresAt: number;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const USERS_DIR = path.resolve(DATA_DIR, 'users');
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

try {
  fs.mkdirSync(USERS_DIR, { recursive: true });
} catch {
  // May be read-only on static/ephemeral hosts; handled on write
}

// In-memory session map (tokens never written to plaintext disk)
const sessions = new Map<string, SessionRecord>();

function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 24) return null;
  if (/[\x00-\x1f\x7f<>\\/]/.test(trimmed)) return null;
  return trimmed;
}

function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 4 || raw.length > 64) return null;
  return raw;
}

function userIdFromUsername(username: string): string {
  return crypto.createHash('sha256').update(username.toLowerCase()).digest('hex').slice(0, 24);
}

function userFilePath(userId: string): string {
  if (!/^[a-f0-9]{24}$/.test(userId)) {
    throw new Error('Invalid user id');
  }
  const resolved = path.resolve(USERS_DIR, `${userId}.json`);
  if (!resolved.startsWith(USERS_DIR + path.sep)) {
    throw new Error('Path traversal blocked');
  }
  return resolved;
}

function readUserRecord(userId: string): StoredUserRecord | null {
  try {
    const file = userFilePath(userId);
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf-8');
    const parsed = JSON.parse(raw) as StoredUserRecord;
    if (!parsed || !parsed.profile || !parsed.passwordHash || !parsed.salt) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeUserRecord(record: StoredUserRecord): void {
  fs.mkdirSync(USERS_DIR, { recursive: true });
  const file = userFilePath(record.id);
  const tmp = path.resolve(USERS_DIR, `${record.id}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmp.startsWith(USERS_DIR + path.sep)) {
    throw new Error('Path traversal blocked');
  }
  record.profile.updatedAt = new Date().toISOString();
  fs.writeFileSync(tmp, JSON.stringify(record, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, {
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  return token;
}

function getAuthenticatedUser(req: express.Request): { token: string; record: StoredUserRecord } | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  const record = readUserRecord(session.userId);
  if (!record) {
    sessions.delete(token);
    return null;
  }
  return { token, record };
}

function clampInt(raw: unknown, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeProfile(profile: UserProfile): UserProfile {
  const fallback = createDefaultUserProfile(profile.username);
  const validUnlocked: HeroId[] = Array.isArray(profile.unlockedHeroes)
    ? profile.unlockedHeroes.filter((id): id is HeroId => id in HEROES)
    : ['knight'];
  if (!validUnlocked.includes('knight')) validUnlocked.unshift('knight');

  const selectedHero: HeroId = validUnlocked.includes(profile.selectedHero)
    ? profile.selectedHero
    : 'knight';

  return {
    username: profile.username,
    walletCoins: Math.max(0, Math.round(profile.walletCoins ?? 0)),
    unlockedHeroes: Array.from(new Set(validUnlocked)) as HeroId[],
    selectedHero,
    inventory: {
      potion_red: clampInt(profile.inventory?.potion_red ?? 0, 0, 5),
      potion_blue: clampInt(profile.inventory?.potion_blue ?? 0, 0, 3),
      potion_green: clampInt(profile.inventory?.potion_green ?? 0, 0, 3),
      potion_swift: clampInt(profile.inventory?.potion_swift ?? 0, 0, 3),
    },
    upgrades: {
      max_hp: clampInt(profile.upgrades?.max_hp ?? 0, 0, 3),
      damage: clampInt(profile.upgrades?.damage ?? 0, 0, 3),
      greed: clampInt(profile.upgrades?.greed ?? 0, 0, 3),
      armor: clampInt(profile.upgrades?.armor ?? 0, 0, 2),
      magic_power: clampInt(profile.upgrades?.magic_power ?? 0, 0, 4),
    },
    bestScore: Math.max(0, Math.round(profile.bestScore ?? 0)),
    topScores: Array.isArray(profile.topScores) ? profile.topScores.slice(0, 5) : [],
    totalRuns: Math.max(0, Math.round(profile.totalRuns ?? 0)),
    totalKills: Math.max(0, Math.round(profile.totalKills ?? 0)),
    createdAt: profile.createdAt || fallback.createdAt,
    updatedAt: profile.updatedAt || fallback.updatedAt,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/register', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = validatePassword(req.body?.password);
    if (!username) {
      res.status(400).json({ error: 'نام کاربری باید بین ۲ تا ۲۴ کاراکتر معتبر باشد.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۴ کاراکتر باشد.' });
      return;
    }

    const userId = userIdFromUsername(username);
    if (readUserRecord(userId)) {
      res.status(409).json({ error: 'این نام کاربری قبلاً ثبت شده است.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    const profile = createDefaultUserProfile(username);
    const record: StoredUserRecord = {
      id: userId,
      usernameNormalized: username.toLowerCase(),
      salt,
      passwordHash,
      profile,
    };
    try {
      writeUserRecord(record);
    } catch {
      res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
      return;
    }

    const token = createSession(userId);
    res.status(201).json({ token, profile: sanitizeProfile(record.profile) });
  });

  app.post('/api/auth/login', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = validatePassword(req.body?.password);
    if (!username || !password) {
      res.status(400).json({ error: 'نام کاربری و رمز عبور را کامل وارد کنید.' });
      return;
    }

    const userId = userIdFromUsername(username);
    const record = readUserRecord(userId);
    if (!record || !verifyPassword(password, record.salt, record.passwordHash)) {
      res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است.' });
      return;
    }

    const token = createSession(userId);
    res.json({ token, profile: sanitizeProfile(record.profile) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
      sessions.delete(auth.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.get('/api/profile', (req, res) => {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
      return;
    }
    res.json({ profile: sanitizeProfile(auth.record.profile) });
  });

  app.post('/api/profile/select-hero', (req, res) => {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
      return;
    }
    const heroId = req.body?.heroId as HeroId;
    const profile = sanitizeProfile(auth.record.profile);
    if (!heroId || !(heroId in HEROES) || !profile.unlockedHeroes.includes(heroId)) {
      res.status(400).json({ error: 'این قهرمان هنوز خریداری نشده است.' });
      return;
    }
    profile.selectedHero = heroId;
    auth.record.profile = profile;
    try {
      writeUserRecord(auth.record);
    } catch {
      res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
      return;
    }
    res.json({ profile });
  });

  app.post('/api/shop/buy-hero', (req, res) => {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
      return;
    }
    const heroId = req.body?.heroId as HeroId;
    if (!heroId || !(heroId in HEROES)) {
      res.status(400).json({ error: 'قهرمان نامعتبر است.' });
      return;
    }
    const heroDef = HEROES[heroId];
    const profile = sanitizeProfile(auth.record.profile);
    if (profile.unlockedHeroes.includes(heroId)) {
      profile.selectedHero = heroId;
      auth.record.profile = profile;
      try {
        writeUserRecord(auth.record);
      } catch {
        res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
        return;
      }
      res.json({ profile });
      return;
    }
    if (profile.walletCoins < heroDef.price) {
      res.status(400).json({ error: 'سکه کافی ندارید.' });
      return;
    }
    profile.walletCoins -= heroDef.price;
    profile.unlockedHeroes.push(heroId);
    profile.selectedHero = heroId;
    auth.record.profile = profile;
    try {
      writeUserRecord(auth.record);
    } catch {
      res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
      return;
    }
    res.json({ profile });
  });

  app.post('/api/shop/buy-item', (req, res) => {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
      return;
    }
    const itemId = req.body?.itemId as ConsumableId;
    const def = SHOP_CONSUMABLES.find((x) => x.id === itemId);
    if (!def) {
      res.status(400).json({ error: 'آیتم نامعتبر است.' });
      return;
    }
    const profile = sanitizeProfile(auth.record.profile);
    const current = profile.inventory[itemId] ?? 0;
    if (current >= def.maxOwned) {
      res.status(400).json({ error: 'ظرفیت این آیتم تکمیل است.' });
      return;
    }
    if (profile.walletCoins < def.price) {
      res.status(400).json({ error: 'سکه کافی ندارید.' });
      return;
    }
    profile.walletCoins -= def.price;
    profile.inventory[itemId] = current + 1;
    auth.record.profile = profile;
    try {
      writeUserRecord(auth.record);
    } catch {
      res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
      return;
    }
    res.json({ profile });
  });

  app.post('/api/shop/buy-upgrade', (req, res) => {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
      return;
    }
    const upgradeId = req.body?.upgradeId as UpgradeId;
    const def = SHOP_UPGRADES.find((x) => x.id === upgradeId);
    if (!def) {
      res.status(400).json({ error: 'ارتقا نامعتبر است.' });
      return;
    }
    const profile = sanitizeProfile(auth.record.profile);
    const currentLv = profile.upgrades[upgradeId] ?? 0;
    if (currentLv >= def.maxLevel) {
      res.status(400).json({ error: 'این ارتقا در بیشترین سطح است.' });
      return;
    }
    const price = def.costs[currentLv];
    if (profile.walletCoins < price) {
      res.status(400).json({ error: 'سکه کافی ندارید.' });
      return;
    }
    profile.walletCoins -= price;
    profile.upgrades[upgradeId] = currentLv + 1;
    auth.record.profile = profile;
    try {
      writeUserRecord(auth.record);
    } catch {
      res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
      return;
    }
    res.json({ profile });
  });

  app.post('/api/profile/sync-run', (req, res) => {
    const auth = getAuthenticatedUser(req);
    if (!auth) {
      res.status(401).json({ error: 'ابتدا وارد حساب کاربری شوید.' });
      return;
    }
    const body = req.body ?? {};
    const coinsEarned = clampInt(body.coinsEarned ?? 0, 0, 5000);
    const score = clampInt(body.score ?? 0, 0, 500000);
    const kills = clampInt(body.kills ?? 0, 0, 500);
    const floor = clampInt(body.floor ?? 1, 1, 30);
    const victory = Boolean(body.victory);
    const finishRun = Boolean(body.finishRun);
    const rawHero = body.heroId as HeroId;
    const heroId: HeroId = rawHero && rawHero in HEROES ? rawHero : 'knight';
    const validRanks: RunRank[] = ['S', 'A', 'B', 'C', 'D'];
    const rank: RunRank = validRanks.includes(body.rank) ? body.rank : 'D';
    const consumedItems: ConsumableId[] = Array.isArray(body.consumedItems)
      ? body.consumedItems.filter(
          (id: unknown): id is ConsumableId =>
            typeof id === 'string' && SHOP_CONSUMABLES.some((c) => c.id === id)
        )
      : [];

    const profile = sanitizeProfile(auth.record.profile);
    profile.walletCoins += coinsEarned;

    for (const item of consumedItems) {
      if ((profile.inventory[item] ?? 0) > 0) {
        profile.inventory[item] -= 1;
      }
    }

    if (finishRun) {
      profile.totalRuns += 1;
      profile.totalKills += kills;
      if (score > profile.bestScore) {
        profile.bestScore = score;
      }
      if (score > 0) {
        const entry: HighScoreEntry = {
          score,
          rank,
          heroId,
          floor,
          kills,
          victory,
          dateIso: new Date().toISOString().slice(0, 10),
        };
        profile.topScores = [...profile.topScores, entry]
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
      }
    }

    auth.record.profile = profile;
    try {
      writeUserRecord(auth.record);
    } catch {
      res.status(503).json({ error: 'STORAGE_UNAVAILABLE' });
      return;
    }
    res.json({ profile });
  });

  app.get('/api/leaderboard', (_req, res) => {
    try {
      const files = fs.readdirSync(USERS_DIR).filter((f) => f.endsWith('.json'));
      const entries: LeaderboardEntry[] = [];
      for (const file of files) {
        const resolved = path.resolve(USERS_DIR, file);
        if (!resolved.startsWith(USERS_DIR + path.sep)) continue;
        try {
          const parsed = JSON.parse(fs.readFileSync(resolved, 'utf-8')) as StoredUserRecord;
          if (parsed?.profile && parsed.profile.bestScore > 0) {
            entries.push({
              username: parsed.profile.username,
              bestScore: parsed.profile.bestScore,
              heroId: parsed.profile.selectedHero in HEROES ? parsed.profile.selectedHero : 'knight',
              totalKills: parsed.profile.totalKills ?? 0,
            });
          }
        } catch {
          // skip unreadable record
        }
      }
      entries.sort((a, b) => b.bestScore - a.bestScore);
      res.json({ entries: entries.slice(0, 10) });
    } catch {
      res.json({ entries: [] });
    }
  });

  // Mount Vite middleware in development or serve built dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT} (user data: ${USERS_DIR})`);
  });
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});
