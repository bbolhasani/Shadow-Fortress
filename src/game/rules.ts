import { isSolidTile } from './levelGen';
import {
  HEROES,
  WORLD_TILE,
  type ConsumableId,
  type FloorData,
  type HeroId,
  type HighScoreEntry,
  type RunLoadout,
  type RunRank,
  type UserProfile,
  type WeaponId,
} from './types';

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function normalizeVec(x: number, y: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

export function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function isPointInArc(
  originX: number,
  originY: number,
  aimAngle: number,
  arcRad: number,
  range: number,
  targetX: number,
  targetY: number,
  targetRadius: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > range + targetRadius) return false;
  if (dist < targetRadius + 2) return true; // point-blank overlap always connects
  const angleToTarget = Math.atan2(dy, dx);
  const diff = Math.abs(normalizeAngle(angleToTarget - aimAngle));
  return diff <= arcRad * 0.5 + Math.asin(Math.min(1, targetRadius / dist));
}

export function resolveTileCollision(
  floor: FloorData,
  x: number,
  y: number,
  radius: number
): { x: number; y: number; hitWall: boolean } {
  let rx = x;
  let ry = y;
  let hitWall = false;

  const minTx = Math.max(0, Math.floor((rx - radius) / WORLD_TILE) - 1);
  const maxTx = Math.min(floor.width - 1, Math.floor((rx + radius) / WORLD_TILE) + 1);
  const minTy = Math.max(0, Math.floor((ry - radius) / WORLD_TILE) - 1);
  const maxTy = Math.min(floor.height - 1, Math.floor((ry + radius) / WORLD_TILE) + 1);

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const tile = floor.tiles[ty * floor.width + tx];
      if (!isSolidTile(tile)) continue;

      const boxLeft = tx * WORLD_TILE;
      const boxTop = ty * WORLD_TILE;
      const boxRight = boxLeft + WORLD_TILE;
      const boxBottom = boxTop + WORLD_TILE;

      const closestX = Math.max(boxLeft, Math.min(rx, boxRight));
      const closestY = Math.max(boxTop, Math.min(ry, boxBottom));
      const dx = rx - closestX;
      const dy = ry - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        hitWall = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          ry += (dy / dist) * push;
        } else {
          // Center inside tile — push out shortest axis
          const dl = rx - boxLeft;
          const dr = boxRight - rx;
          const dt = ry - boxTop;
          const db = boxBottom - ry;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) rx = boxLeft - radius;
          else if (m === dr) rx = boxRight + radius;
          else if (m === dt) ry = boxTop - radius;
          else ry = boxBottom + radius;
        }
      }
    }
  }

  return { x: rx, y: ry, hitWall };
}

export function resolveCircleSeparation(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): { pushX: number; pushY: number; collided: boolean } {
  const dx = ax - bx;
  const dy = ay - by;
  const distSq = dx * dx + dy * dy;
  const minDist = ar + br;
  if (distSq >= minDist * minDist) return { pushX: 0, pushY: 0, collided: false };
  const dist = Math.sqrt(distSq);
  if (dist < 0.0001) return { pushX: minDist, pushY: 0, collided: true };
  const overlap = minDist - dist;
  return {
    pushX: (dx / dist) * overlap,
    pushY: (dy / dist) * overlap,
    collided: true,
  };
}

export function calculateAttackDamage(
  baseDamage: number,
  comboCount: number,
  rngValue: number
): { damage: number; isCrit: boolean } {
  const isCrit = rngValue > 0.82;
  const comboMult = 1 + Math.min(comboCount, 12) * 0.03;
  const raw = baseDamage * comboMult * (isCrit ? 1.5 : 1);
  return {
    damage: Math.max(1, Math.round(raw)),
    isCrit,
  };
}

export function applyPlayerDamage(
  hp: number,
  shield: number,
  amount: number
): { nextHp: number; nextShield: number; hpLost: number; defeated: boolean } {
  if (amount <= 0) {
    return { nextHp: hp, nextShield: shield, hpLost: 0, defeated: hp <= 0 };
  }
  let remaining = amount;
  let nextShield = shield;
  if (nextShield > 0) {
    const absorbed = Math.min(nextShield, remaining);
    nextShield -= absorbed;
    remaining -= absorbed;
  }
  const nextHp = Math.max(0, hp - remaining);
  const hpLost = hp - nextHp;
  return {
    nextHp,
    nextShield,
    hpLost,
    defeated: nextHp <= 0,
  };
}

export function getNextWeaponUpgrade(heroId: HeroId, currentWeapon: WeaponId): WeaponId {
  if (heroId === 'knight' || heroId === 'paladin' || heroId === 'archer' || heroId === 'scout') {
    if (currentWeapon === 'dagger') return 'sword';
    if (currentWeapon === 'sword') return 'broadsword';
    return 'flame_sword';
  }
  if (heroId === 'viking' || heroId === 'barbarian') {
    if (currentWeapon === 'dagger') return 'battle_axe';
    return 'great_axe';
  }
  // wizard & sorceress
  if (currentWeapon === 'wizard_staff') return 'frost_staff';
  return 'frost_staff';
}

export function shouldUnlockExitDoor(aliveEnemies: number): boolean {
  return aliveEnemies <= 0;
}

export function countActiveAttackTokens(enemies: { hasToken: boolean; state: string }[]): number {
  let count = 0;
  for (const e of enemies) {
    if (e.hasToken && e.state !== 'ko') count++;
  }
  return count;
}

export function getMaxConcurrentAttackTokens(floorNumber: number): number {
  return Math.min(4, 2 + Math.floor((floorNumber - 1) / 2));
}

export function getComboMultiplier(comboCount: number): number {
  if (comboCount <= 1) return 1;
  return Math.min(3, Number((1 + Math.min(comboCount - 1, 20) * 0.1).toFixed(1)));
}

export function calculateScoreGain(baseScore: number, comboCount: number, floorNumber: number): number {
  const comboMult = getComboMultiplier(comboCount);
  const floorBonus = 1 + (floorNumber - 1) * 0.15;
  return Math.round(baseScore * comboMult * floorBonus);
}

export interface FloorClearBonusResult {
  baseClear: number;
  noDamageBonus: number;
  speedBonus: number;
  treasureBonus: number;
  total: number;
}

export function calculateFloorClearBonuses(params: {
  floorNumber: number;
  floorElapsedSeconds: number;
  floorDamageTaken: number;
  openedChests: number;
  totalChests: number;
}): FloorClearBonusResult {
  const baseClear = 150 * params.floorNumber;
  const noDamageBonus = params.floorDamageTaken === 0 ? 300 * params.floorNumber : 0;
  const parSeconds = 40 + params.floorNumber * 12;
  const savedSeconds = Math.max(0, parSeconds - params.floorElapsedSeconds);
  const speedBonus = Math.round(savedSeconds * 8);
  const treasureBonus =
    params.totalChests > 0 && params.openedChests >= params.totalChests ? 150 : 0;

  return {
    baseClear,
    noDamageBonus,
    speedBonus,
    treasureBonus,
    total: baseClear + noDamageBonus + speedBonus + treasureBonus,
  };
}

export function calculateRunRank(params: {
  score: number;
  victory: boolean;
  floorsCleared: number;
  maxFloors: number;
  damageTaken: number;
}): RunRank {
  if (params.victory && (params.score >= 35000 || params.damageTaken <= 8)) return 'S';
  if (params.victory || params.score >= 18000) return 'A';
  if (params.floorsCleared >= Math.max(8, Math.floor(params.maxFloors * 0.45)) || params.score >= 8000) return 'B';
  if (params.floorsCleared >= 3 || params.score >= 1800) return 'C';
  return 'D';
}

export function recordHighScore(
  existing: HighScoreEntry[],
  entry: HighScoreEntry,
  maxEntries = 5
): { list: HighScoreEntry[]; isNewRecord: boolean } {
  const prevBest = existing.length > 0 ? Math.max(...existing.map((x) => x.score)) : 0;
  const isNewRecord = entry.score > prevBest && entry.score > 0;
  if (entry.score <= 0) {
    return { list: existing.slice(0, maxEntries), isNewRecord: false };
  }
  const merged = [...existing, entry].sort((a, b) => b.score - a.score);
  return {
    list: merged.slice(0, maxEntries),
    isNewRecord,
  };
}

export function getInitialHeroStats(heroId: HeroId): {
  maxHp: number;
  weapon: WeaponId;
  speed: number;
} {
  const def = HEROES[heroId];
  return {
    maxHp: def.maxHp,
    weapon: def.baseWeapon,
    speed: def.speed,
  };
}

export function computeRunLoadout(
  heroId: HeroId,
  profile?: UserProfile | null,
  gameMode: 'campaign' | 'endless' | 'daily' = 'campaign'
): RunLoadout {
  const def = HEROES[heroId] ?? HEROES.knight;
  const consumedItems: ConsumableId[] = [];
  const upg = profile?.upgrades ?? { max_hp: 0, damage: 0, greed: 0, armor: 0, magic_power: 0 };
  const inv = profile?.inventory ?? {
    potion_red: 0,
    potion_blue: 0,
    potion_green: 0,
    potion_swift: 0,
  };

  let shield = 1 + (def.bonusShield ?? 0) + (upg.armor ?? 0);
  let potions = 1 + (def.bonusPotions ?? 0);
  let damageMult = 1 + (upg.damage ?? 0) * 0.15;
  let speedMult = 1;
  const magicLv = upg.magic_power ?? 0;
  const magicDamageMult = 1 + magicLv * 0.22;
  const magicCooldownMult = Math.max(0.58, 1 - magicLv * 0.09);
  const modeCoinMult = gameMode === 'daily' ? 2 : 1;
  const coinMult = (def.coinMultiplier ?? 1) * (1 + (upg.greed ?? 0) * 0.25) * modeCoinMult;

  if (inv.potion_red > 0) {
    const useRed = Math.min(inv.potion_red, 2);
    potions += useRed;
    for (let i = 0; i < useRed; i++) consumedItems.push('potion_red');
  }
  if (inv.potion_blue > 0) {
    shield += 1;
    consumedItems.push('potion_blue');
  }
  if (inv.potion_green > 0) {
    damageMult *= 1.35;
    consumedItems.push('potion_green');
  }
  if (inv.potion_swift > 0) {
    speedMult *= 1.18;
    consumedItems.push('potion_swift');
  }

  return {
    heroId: def.id,
    gameMode,
    maxHp: def.maxHp + (upg.max_hp ?? 0),
    shield,
    potions: Math.min(5, potions),
    speedMult,
    damageMult,
    magicDamageMult,
    magicCooldownMult,
    coinMult,
    weapon: def.baseWeapon,
    consumedItems,
  };
}

