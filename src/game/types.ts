export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type HeroId = 'knight' | 'wizard' | 'viking';

export interface SpriteCoord {
  col: number;
  row: number;
}

export interface HeroDef {
  id: HeroId;
  nameFa: string;
  roleFa: string;
  sprite: SpriteCoord;
  baseWeapon: WeaponId;
  maxHp: number;
  speed: number; // world px/s (1 tile = 16 world px)
  attackCooldown: number;
  dashCooldown: number;
  dashDistance: number;
  accentColor: string;
}

export type WeaponId =
  | 'dagger'
  | 'sword'
  | 'broadsword'
  | 'flame_sword'
  | 'battle_axe'
  | 'great_axe'
  | 'wizard_staff'
  | 'frost_staff';

export interface WeaponDef {
  id: WeaponId;
  nameFa: string;
  sprite: SpriteCoord;
  kind: 'melee' | 'ranged';
  damage: number;
  range: number; // world px
  arcRad: number; // for melee
  knockback: number;
  cooldown: number;
  projectileSpeed?: number;
  projectileColor?: string;
  tier: number;
}

export type EnemyKind =
  | 'slime'
  | 'rat'
  | 'bat'
  | 'ghost'
  | 'cyclops'
  | 'crab'
  | 'mimic'
  | 'boss';

export interface EnemyDef {
  kind: EnemyKind;
  nameFa: string;
  sprite: SpriteCoord;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  scoreValue: number;
  coinDrop: [number, number];
  telegraphTime: number;
  cooldown: number;
  range: number;
  ai: 'leaper' | 'swarmer' | 'dasher' | 'kiter' | 'charger' | 'crab' | 'mimic' | 'boss';
}

export type TileKind =
  | 'void'
  | 'earth'
  | 'wall'
  | 'wall_banner'
  | 'wall_grate'
  | 'wall_fountain_top'
  | 'wall_fountain_mid'
  | 'wall_door_closed_l'
  | 'wall_door_closed_r'
  | 'wall_door_open_l'
  | 'wall_door_open_r'
  | 'floor'
  | 'floor_pebble'
  | 'floor_basin'
  | 'floor_hatch'
  | 'pillar_top'
  | 'pillar_mid'
  | 'rail_h'
  | 'rail_v'
  | 'rail_tl'
  | 'rail_tr'
  | 'rail_bl'
  | 'rail_br'
  | 'pit';

export type PropKind =
  | 'barrel'
  | 'crate'
  | 'table'
  | 'stool'
  | 'gravestone'
  | 'cross'
  | 'minecart'
  | 'fence';

export interface PropEntity {
  id: number;
  kind: PropKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  destructible: boolean;
  solid: boolean;
  hitFlash: number;
}

export interface ChestEntity {
  id: number;
  x: number;
  y: number;
  opened: boolean;
  isMimic: boolean;
  shiverPhase: number;
  reward: 'coin_bundle' | 'potion_red' | 'potion_blue' | 'weapon_upgrade';
}

export interface PickupEntity {
  id: number;
  kind: 'coin' | 'heart' | 'potion_red' | 'potion_blue' | 'weapon';
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  life: number;
  value: number;
  weaponId?: WeaponId;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  facing: number; // -1 left, 1 right
  state: 'idle' | 'chase' | 'telegraph' | 'attack' | 'recover' | 'stunned' | 'ko';
  stateTimer: number;
  cooldownTimer: number;
  hitFlash: number;
  squashX: number;
  squashY: number;
  gaitPhase: number;
  aimX: number;
  aimY: number;
  hasToken: boolean;
  z: number;
  vz: number;
  koTimer: number;
  bossPhase?: number;
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  knockback: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  arcRad: number;
  range: number;
  color: string;
  life: number;
  maxLife: number;
  direction: 1 | -1;
}

export interface FloatingNumber {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

export interface FloorData {
  floorNumber: number;
  width: number;
  height: number;
  tiles: TileKind[];
  props: PropEntity[];
  chests: ChestEntity[];
  enemySpawns: { kind: EnemyKind; x: number; y: number }[];
  playerSpawn: { x: number; y: number };
  exitDoorTile: { tx: number; ty: number }; // left half of double door
  exitDoorWorld: { x: number; y: number };
  torchPositions: { x: number; y: number; color: string }[];
  isBossFloor: boolean;
  themeNameFa: string;
}

export type RunRank = 'S' | 'A' | 'B' | 'C' | 'D';

export interface HighScoreEntry {
  score: number;
  rank: RunRank;
  heroId: HeroId;
  floor: number;
  kills: number;
  victory: boolean;
  dateIso: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  heroId: HeroId;
  hp: number;
  maxHp: number;
  shield: number;
  potions: number;
  coins: number;
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  rank: RunRank;
  floor: number;
  maxFloors: number;
  floorThemeFa: string;
  enemiesRemaining: number;
  doorOpen: boolean;
  weaponId: WeaponId;
  weaponNameFa: string;
  dashReadyRatio: number; // 0..1
  muted: boolean;
  bossNameFa: string | null;
  bossHp: number;
  bossMaxHp: number;
  comboCount: number;
  comboMultiplier: number;
  comboRatio: number; // 0..1
  maxCombo: number;
  elapsedSeconds: number;
  killsTotal: number;
  damageTaken: number;
  perfectFloors: number;
  perfectDodges: number;
  lastBonusLabel: string | null;
  bannerMessage: string | null;
  topScores: HighScoreEntry[];
}

export const WORLD_TILE = 16;
export const MAX_FLOORS = 10;

export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    id: 'knight',
    nameFa: 'شوالیه',
    roleFa: 'شمشیرزن متعادل',
    sprite: { col: 0, row: 8 },
    baseWeapon: 'sword',
    maxHp: 5,
    speed: 96,
    attackCooldown: 0.30,
    dashCooldown: 1.05,
    dashDistance: 52,
    accentColor: '#6ab0ff',
  },
  wizard: {
    id: 'wizard',
    nameFa: 'جادوگر',
    roleFa: 'تیرانداز جادویی',
    sprite: { col: 0, row: 7 },
    baseWeapon: 'wizard_staff',
    maxHp: 4,
    speed: 94,
    attackCooldown: 0.28,
    dashCooldown: 0.90,
    dashDistance: 58,
    accentColor: '#b97aff',
  },
  viking: {
    id: 'viking',
    nameFa: 'وایکینگ',
    roleFa: 'تبرزن قدرتمند',
    sprite: { col: 3, row: 7 },
    baseWeapon: 'battle_axe',
    maxHp: 6,
    speed: 88,
    attackCooldown: 0.40,
    dashCooldown: 1.25,
    dashDistance: 46,
    accentColor: '#feae34',
  },
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  dagger: {
    id: 'dagger',
    nameFa: 'خنجر کوتاه',
    sprite: { col: 7, row: 8 },
    kind: 'melee',
    damage: 14,
    range: 24,
    arcRad: 1.5,
    knockback: 110,
    cooldown: 0.22,
    tier: 1,
  },
  sword: {
    id: 'sword',
    nameFa: 'شمشیر فولادی',
    sprite: { col: 8, row: 8 },
    kind: 'melee',
    damage: 20,
    range: 30,
    arcRad: 1.9,
    knockback: 165,
    cooldown: 0.30,
    tier: 1,
  },
  broadsword: {
    id: 'broadsword',
    nameFa: 'شمشیر پهن',
    sprite: { col: 10, row: 8 },
    kind: 'melee',
    damage: 29,
    range: 35,
    arcRad: 2.15,
    knockback: 210,
    cooldown: 0.32,
    tier: 2,
  },
  flame_sword: {
    id: 'flame_sword',
    nameFa: 'تیغ شعله‌ور',
    sprite: { col: 11, row: 8 },
    kind: 'melee',
    damage: 42,
    range: 38,
    arcRad: 2.4,
    knockback: 245,
    cooldown: 0.29,
    tier: 3,
  },
  battle_axe: {
    id: 'battle_axe',
    nameFa: 'تبر دو تیغه',
    sprite: { col: 10, row: 9 },
    kind: 'melee',
    damage: 32,
    range: 33,
    arcRad: 2.55,
    knockback: 260,
    cooldown: 0.40,
    tier: 1,
  },
  great_axe: {
    id: 'great_axe',
    nameFa: 'تبر بزرگ دژ',
    sprite: { col: 11, row: 9 },
    kind: 'melee',
    damage: 48,
    range: 39,
    arcRad: 2.85,
    knockback: 310,
    cooldown: 0.41,
    tier: 3,
  },
  wizard_staff: {
    id: 'wizard_staff',
    nameFa: 'عصای ارغوانی',
    sprite: { col: 9, row: 10 },
    kind: 'ranged',
    damage: 17,
    range: 190,
    arcRad: 0.3,
    knockback: 95,
    cooldown: 0.28,
    projectileSpeed: 240,
    projectileColor: '#c77dff',
    tier: 1,
  },
  frost_staff: {
    id: 'frost_staff',
    nameFa: 'عصای یخین',
    sprite: { col: 10, row: 10 },
    kind: 'ranged',
    damage: 28,
    range: 220,
    arcRad: 0.3,
    knockback: 135,
    cooldown: 0.25,
    projectileSpeed: 285,
    projectileColor: '#48f0d8',
    tier: 3,
  },
};

export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = {
  slime: {
    kind: 'slime',
    nameFa: 'اسلایم',
    sprite: { col: 0, row: 9 },
    maxHp: 34,
    speed: 44,
    damage: 1,
    radius: 6.2,
    scoreValue: 50,
    coinDrop: [1, 2],
    telegraphTime: 0.42,
    cooldown: 1.05,
    range: 56,
    ai: 'leaper',
  },
  rat: {
    kind: 'rat',
    nameFa: 'موش سیاه‌چال',
    sprite: { col: 4, row: 10 },
    maxHp: 24,
    speed: 74,
    damage: 1,
    radius: 5.5,
    scoreValue: 45,
    coinDrop: [1, 2],
    telegraphTime: 0.25,
    cooldown: 0.75,
    range: 34,
    ai: 'swarmer',
  },
  bat: {
    kind: 'bat',
    nameFa: 'خفاش',
    sprite: { col: 0, row: 10 },
    maxHp: 28,
    speed: 62,
    damage: 1,
    radius: 6,
    scoreValue: 65,
    coinDrop: [1, 3],
    telegraphTime: 0.46,
    cooldown: 1.35,
    range: 84,
    ai: 'dasher',
  },
  ghost: {
    kind: 'ghost',
    nameFa: 'روح سرگردان',
    sprite: { col: 1, row: 10 },
    maxHp: 46,
    speed: 40,
    damage: 1,
    radius: 6.2,
    scoreValue: 90,
    coinDrop: [2, 4],
    telegraphTime: 0.58,
    cooldown: 2.0,
    range: 140,
    ai: 'kiter',
  },
  cyclops: {
    kind: 'cyclops',
    nameFa: 'سیکلوپس',
    sprite: { col: 1, row: 9 },
    maxHp: 85,
    speed: 38,
    damage: 2,
    radius: 7.4,
    scoreValue: 140,
    coinDrop: [3, 5],
    telegraphTime: 0.60,
    cooldown: 2.2,
    range: 120,
    ai: 'charger',
  },
  crab: {
    kind: 'crab',
    nameFa: 'خرچنگ زره‌دار',
    sprite: { col: 2, row: 9 },
    maxHp: 68,
    speed: 52,
    damage: 1,
    radius: 6.8,
    scoreValue: 110,
    coinDrop: [2, 4],
    telegraphTime: 0.36,
    cooldown: 1.2,
    range: 36,
    ai: 'crab',
  },
  mimic: {
    kind: 'mimic',
    nameFa: 'صندوق درنده',
    sprite: { col: 8, row: 7 },
    maxHp: 78,
    speed: 78,
    damage: 2,
    radius: 7.2,
    scoreValue: 180,
    coinDrop: [5, 9],
    telegraphTime: 0.32,
    cooldown: 0.9,
    range: 52,
    ai: 'mimic',
  },
  boss: {
    kind: 'boss',
    nameFa: 'ساحر تاریک دژ',
    sprite: { col: 3, row: 9 },
    maxHp: 460,
    speed: 44,
    damage: 1,
    radius: 10.5,
    scoreValue: 1200,
    coinDrop: [15, 22],
    telegraphTime: 0.72,
    cooldown: 1.85,
    range: 170,
    ai: 'boss',
  },
};
