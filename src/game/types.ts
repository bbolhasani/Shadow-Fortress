export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
export type GameMode = 'campaign' | 'endless' | 'daily';

export type HeroId =
  | 'knight'
  | 'scout'
  | 'viking'
  | 'wizard'
  | 'archer'
  | 'barbarian'
  | 'sorceress'
  | 'paladin';

export type ConsumableId = 'potion_red' | 'potion_blue' | 'potion_green' | 'potion_swift';
export type UpgradeId = 'max_hp' | 'damage' | 'greed' | 'armor' | 'magic_power';
export type RelicId =
  | 'fire_blade'
  | 'chain_lightning'
  | 'vampiric'
  | 'swift_boots'
  | 'gold_magnet'
  | 'iron_skin';

export interface SpriteCoord {
  col: number;
  row: number;
}

export interface HeroDef {
  id: HeroId;
  nameFa: string;
  roleFa: string;
  perkFa: string;
  skillNameFa: string;
  skillDescFa: string;
  skillCooldown: number;
  sprite: SpriteCoord;
  baseWeapon: WeaponId;
  maxHp: number;
  speed: number; // world px/s (1 tile = 16 world px)
  attackCooldown: number;
  dashCooldown: number;
  dashDistance: number;
  accentColor: string;
  price: number;
  coinMultiplier?: number;
  bonusShield?: number;
  bonusPotions?: number;
  isMagic?: boolean;
}

export interface ShopConsumableDef {
  id: ConsumableId;
  nameFa: string;
  descFa: string;
  price: number;
  maxOwned: number;
  sprite: SpriteCoord;
  accentColor: string;
}

export interface ShopUpgradeDef {
  id: UpgradeId;
  nameFa: string;
  descFa: string;
  maxLevel: number;
  costs: number[];
  sprite: SpriteCoord;
  accentColor: string;
}

export interface ProfileLifetimeStats {
  totalChests: number;
  bossesDefeated: number;
  wheelsSpun: number;
  maxComboEver: number;
  perfectFloorsEver: number;
  dailyRunsCompleted: number;
  relicsCollected: number;
}

export interface UserProfile {
  username: string;
  walletCoins: number;
  unlockedHeroes: HeroId[];
  selectedHero: HeroId;
  inventory: Record<ConsumableId, number>;
  upgrades: Record<UpgradeId, number>;
  bestScore: number;
  topScores: HighScoreEntry[];
  totalRuns: number;
  totalKills: number;
  lastWheelDate?: string;
  questsDate?: string;
  questProgress?: Record<string, number>;
  claimedQuests?: string[];
  unlockedAchievements?: string[];
  claimedAchievements?: string[];
  stats?: ProfileLifetimeStats;
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardEntry {
  username: string;
  bestScore: number;
  heroId: HeroId;
  totalKills: number;
}

export interface RunLoadout {
  heroId: HeroId;
  gameMode: GameMode;
  maxHp: number;
  shield: number;
  potions: number;
  speedMult: number;
  damageMult: number;
  magicDamageMult: number;
  magicCooldownMult: number;
  coinMult: number;
  weapon: WeaponId;
  consumedItems: ConsumableId[];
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
  | 'explosive_barrel'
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

export interface SpikeTrapEntity {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  period: number;
  phaseOffset: number;
  state: 'idle' | 'warn' | 'active';
}

export interface ChestEntity {
  id: number;
  x: number;
  y: number;
  opened: boolean;
  isMimic: boolean;
  shiverPhase: number;
  reward: 'coin_bundle' | 'potion_red' | 'potion_blue' | 'weapon_upgrade' | 'relic';
  relicId?: RelicId;
}

export interface PickupEntity {
  id: number;
  kind: 'coin' | 'heart' | 'potion_red' | 'potion_blue' | 'weapon' | 'relic';
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  life: number;
  value: number;
  weaponId?: WeaponId;
  relicId?: RelicId;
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

export type FloorStyle = 'sand' | 'crypt' | 'mine' | 'citadel' | 'abyss';

export interface FloorData {
  floorNumber: number;
  width: number;
  height: number;
  tiles: TileKind[];
  props: PropEntity[];
  traps: SpikeTrapEntity[];
  chests: ChestEntity[];
  enemySpawns: { kind: EnemyKind; x: number; y: number }[];
  playerSpawn: { x: number; y: number };
  exitDoorTile: { tx: number; ty: number }; // left half of double door
  exitDoorWorld: { x: number; y: number };
  torchPositions: { x: number; y: number; color: string }[];
  isBossFloor: boolean;
  themeNameFa: string;
  floorStyle: FloorStyle;
  layoutNameFa: string;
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

export interface MerchantOffer {
  id: string;
  kind: 'heal' | 'shield' | 'potion_red' | 'weapon_upgrade' | 'relic';
  nameFa: string;
  descFa: string;
  cost: number;
  relicId?: RelicId;
  bought: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  gameMode: GameMode;
  dailyModifierLabel: string | null;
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
  skillNameFa: string;
  skillReadyRatio: number; // 0..1
  relics: RelicId[];
  merchantOpen: boolean;
  merchantOffers: MerchantOffer[];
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
export const MAX_FLOORS = 30;

export const HERO_ORDER: HeroId[] = [
  'knight',
  'scout',
  'viking',
  'wizard',
  'archer',
  'barbarian',
  'sorceress',
  'paladin',
];

export const DEFAULT_WALLET_STARTER = 60;

export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    id: 'knight',
    nameFa: 'شوالیه',
    roleFa: 'شمشیرزن متعادل',
    perkFa: 'رایگان · شروع متعادل',
    skillNameFa: 'موج سپر',
    skillDescFa: 'ضربه موجی به اطراف + دفع دشمنان',
    skillCooldown: 7.5,
    sprite: { col: 0, row: 8 },
    baseWeapon: 'sword',
    maxHp: 5,
    speed: 96,
    attackCooldown: 0.30,
    dashCooldown: 1.05,
    dashDistance: 52,
    accentColor: '#6ab0ff',
    price: 0,
  },
  scout: {
    id: 'scout',
    nameFa: 'تکاور',
    roleFa: 'سریع و چابک',
    perkFa: 'سرعت بالا و جاخالی سریع',
    skillNameFa: 'تیغ‌های سایه',
    skillDescFa: 'پرتاب ۳ خنجر سریع و نافذ',
    skillCooldown: 6.0,
    sprite: { col: 2, row: 8 },
    baseWeapon: 'dagger',
    maxHp: 4,
    speed: 114,
    attackCooldown: 0.22,
    dashCooldown: 0.78,
    dashDistance: 58,
    accentColor: '#52e3a4',
    price: 350,
  },
  viking: {
    id: 'viking',
    nameFa: 'وایکینگ',
    roleFa: 'تبرزن قدرتمند',
    perkFa: 'ضربه سنگین و جان بیشتر',
    skillNameFa: 'گردباد تبر',
    skillDescFa: 'چرخش ۳۶۰ درجه با آسیب سنگین',
    skillCooldown: 8.5,
    sprite: { col: 3, row: 7 },
    baseWeapon: 'battle_axe',
    maxHp: 6,
    speed: 88,
    attackCooldown: 0.40,
    dashCooldown: 1.25,
    dashDistance: 46,
    accentColor: '#feae34',
    price: 650,
  },
  wizard: {
    id: 'wizard',
    nameFa: 'جادوگر',
    roleFa: 'جادوگر نوپا',
    perkFa: 'ضعیف در ابتدا · نیازمند ارتقای تسلط جادو',
    skillNameFa: 'حلقه آتش',
    skillDescFa: 'شلیک ۶ گلوله آتشین در تمام جهات',
    skillCooldown: 9.5,
    sprite: { col: 0, row: 7 },
    baseWeapon: 'wizard_staff',
    maxHp: 3,
    speed: 88,
    attackCooldown: 0.56,
    dashCooldown: 1.15,
    dashDistance: 50,
    accentColor: '#b97aff',
    price: 2600,
    isMagic: true,
  },
  archer: {
    id: 'archer',
    nameFa: 'نگهبان سبز',
    roleFa: 'شکارچی گنج',
    perkFa: '۳۰٪ سکه بیشتر در هر مرحله',
    skillNameFa: 'باران تیر',
    skillDescFa: 'شلیک بادبزنی ۵ تیر زرین',
    skillCooldown: 7.0,
    sprite: { col: 4, row: 9 },
    baseWeapon: 'sword',
    maxHp: 5,
    speed: 106,
    attackCooldown: 0.26,
    dashCooldown: 0.88,
    dashDistance: 56,
    accentColor: '#3ee09c',
    price: 1550,
    coinMultiplier: 1.3,
  },
  barbarian: {
    id: 'barbarian',
    nameFa: 'بربر خشمگین',
    roleFa: 'مبارز بی‌باک',
    perkFa: 'تبر سریع‌تر و پرش بلندتر',
    skillNameFa: 'خشم خونین',
    skillDescFa: 'پرش سریع به جلو و کوبش زمین',
    skillCooldown: 8.0,
    sprite: { col: 4, row: 7 },
    baseWeapon: 'battle_axe',
    maxHp: 6,
    speed: 98,
    attackCooldown: 0.33,
    dashCooldown: 1.0,
    dashDistance: 62,
    accentColor: '#ff706d',
    price: 2200,
  },
  sorceress: {
    id: 'sorceress',
    nameFa: 'ساحره یخین',
    roleFa: 'جادوگر یخ (ضعیف اولیه)',
    perkFa: 'شکننده در ابتدا · اوج قدرت با ارتقای جادو',
    skillNameFa: 'طوفان یخ',
    skillDescFa: 'موج یخی و پرتاب گلوله‌های سرد',
    skillCooldown: 10.0,
    sprite: { col: 3, row: 8 },
    baseWeapon: 'frost_staff',
    maxHp: 3,
    speed: 90,
    attackCooldown: 0.50,
    dashCooldown: 1.05,
    dashDistance: 52,
    accentColor: '#48f0d8',
    price: 5500,
    isMagic: true,
  },
  paladin: {
    id: 'paladin',
    nameFa: 'سردار دژ',
    roleFa: 'نگهبان رویین‌تن',
    perkFa: 'شمشیر پهن، ۷ جان و ۱ سپر اضافه',
    skillNameFa: 'سپر مقدس',
    skillDescFa: 'افزودن ۱ سپر + دفع دشمنان نزدیک',
    skillCooldown: 13.0,
    sprite: { col: 1, row: 8 },
    baseWeapon: 'broadsword',
    maxHp: 7,
    speed: 92,
    attackCooldown: 0.31,
    dashCooldown: 1.05,
    dashDistance: 50,
    accentColor: '#fee761',
    price: 4200,
    bonusShield: 1,
  },
};

export const SHOP_CONSUMABLES: ShopConsumableDef[] = [
  {
    id: 'potion_red',
    nameFa: 'معجون جان',
    descFa: '+۱ معجون قرمز در شروع بازی (+۲ جان)',
    price: 35,
    maxOwned: 5,
    sprite: { col: 7, row: 9 },
    accentColor: '#ff706d',
  },
  {
    id: 'potion_blue',
    nameFa: 'معجون سپر',
    descFa: '+۱ سپر آبی اضافه در شروع بازی بعدی',
    price: 50,
    maxOwned: 3,
    sprite: { col: 8, row: 9 },
    accentColor: '#6ab0ff',
  },
  {
    id: 'potion_green',
    nameFa: 'اکسیر قدرت',
    descFa: '+۳۵٪ قدرت حمله در طول بازی بعدی',
    price: 70,
    maxOwned: 3,
    sprite: { col: 6, row: 9 },
    accentColor: '#52e3a4',
  },
  {
    id: 'potion_swift',
    nameFa: 'معجون سرعت',
    descFa: '+۱۸٪ سرعت حرکت در طول بازی بعدی',
    price: 60,
    maxOwned: 3,
    sprite: { col: 5, row: 9 },
    accentColor: '#c0cbdc',
  },
];

export const SHOP_UPGRADES: ShopUpgradeDef[] = [
  {
    id: 'max_hp',
    nameFa: 'قلب آهنین',
    descFa: '+۱ جان بیشینه دائمی در همه بازی‌ها',
    maxLevel: 3,
    costs: [100, 220, 380],
    sprite: { col: 7, row: 10 },
    accentColor: '#ff706d',
  },
  {
    id: 'damage',
    nameFa: 'تیغه پولادین',
    descFa: '+۱۵٪ قدرت حمله دائمی',
    maxLevel: 3,
    costs: [120, 250, 420],
    sprite: { col: 10, row: 8 },
    accentColor: '#feae34',
  },
  {
    id: 'greed',
    nameFa: 'کیمیاگری سکه',
    descFa: '+۲۵٪ سکه بیشتر از دشمنان و صندوق‌ها',
    maxLevel: 3,
    costs: [90, 190, 320],
    sprite: { col: 8, row: 10 },
    accentColor: '#fee761',
  },
  {
    id: 'armor',
    nameFa: 'زره سلطنتی',
    descFa: '+۱ سپر آغازین دائمی',
    maxLevel: 2,
    costs: [140, 290],
    sprite: { col: 6, row: 8 },
    accentColor: '#6ab0ff',
  },
  {
    id: 'magic_power',
    nameFa: 'تسلط جادو',
    descFa: '+۲۲٪ آسیب و ۹٪ سرعت شلیک بیشتر (ویژه جادوگرها)',
    maxLevel: 4,
    costs: [280, 560, 980, 1600],
    sprite: { col: 9, row: 10 },
    accentColor: '#b97aff',
  },
];

export interface RelicDef {
  id: RelicId;
  nameFa: string;
  descFa: string;
  color: string;
  sprite: SpriteCoord;
}

export const RELIC_ORDER: RelicId[] = [
  'fire_blade',
  'chain_lightning',
  'vampiric',
  'swift_boots',
  'gold_magnet',
  'iron_skin',
];

export const RELICS: Record<RelicId, RelicDef> = {
  fire_blade: {
    id: 'fire_blade',
    nameFa: 'طلسم آتش',
    descFa: '+۲۵٪ آسیب همه حملات',
    color: '#feae34',
    sprite: { col: 11, row: 8 },
  },
  chain_lightning: {
    id: 'chain_lightning',
    nameFa: 'رعد زنجیره‌ای',
    descFa: 'ضربات به دشمن نزدیک جهش می‌کنند',
    color: '#6ab0ff',
    sprite: { col: 10, row: 10 },
  },
  vampiric: {
    id: 'vampiric',
    nameFa: 'نشان خون',
    descFa: 'هر ۱۰ شکار = +۱ جان',
    color: '#ff706d',
    sprite: { col: 7, row: 9 },
  },
  swift_boots: {
    id: 'swift_boots',
    nameFa: 'چکمه باد',
    descFa: '+۱۸٪ سرعت حرکت و جاخالی سریع‌تر',
    color: '#52e3a4',
    sprite: { col: 5, row: 9 },
  },
  gold_magnet: {
    id: 'gold_magnet',
    nameFa: 'آهنربای زر',
    descFa: '+۴۰٪ سکه بیشتر در این نوبت',
    color: '#fee761',
    sprite: { col: 8, row: 10 },
  },
  iron_skin: {
    id: 'iron_skin',
    nameFa: 'پوست آهنین',
    descFa: '+۱ سپر در شروع هر طبقه جدید',
    color: '#c0cbdc',
    sprite: { col: 6, row: 8 },
  },
};

export function createDefaultStats(): ProfileLifetimeStats {
  return {
    totalChests: 0,
    bossesDefeated: 0,
    wheelsSpun: 0,
    maxComboEver: 0,
    perfectFloorsEver: 0,
    dailyRunsCompleted: 0,
    relicsCollected: 0,
  };
}

export function createDefaultUserProfile(username: string): UserProfile {
  const now = new Date().toISOString();
  return {
    username,
    walletCoins: DEFAULT_WALLET_STARTER,
    unlockedHeroes: ['knight'],
    selectedHero: 'knight',
    inventory: {
      potion_red: 0,
      potion_blue: 0,
      potion_green: 0,
      potion_swift: 0,
    },
    upgrades: {
      max_hp: 0,
      damage: 0,
      greed: 0,
      armor: 0,
      magic_power: 0,
    },
    bestScore: 0,
    topScores: [],
    totalRuns: 0,
    totalKills: 0,
    lastWheelDate: '',
    questsDate: '',
    questProgress: {},
    claimedQuests: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    stats: createDefaultStats(),
    createdAt: now,
    updatedAt: now,
  };
}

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
    damage: 10,
    range: 170,
    arcRad: 0.3,
    knockback: 65,
    cooldown: 0.56,
    projectileSpeed: 195,
    projectileColor: '#c77dff',
    tier: 1,
  },
  frost_staff: {
    id: 'frost_staff',
    nameFa: 'عصای یخین',
    sprite: { col: 10, row: 10 },
    kind: 'ranged',
    damage: 14,
    range: 195,
    arcRad: 0.3,
    knockback: 85,
    cooldown: 0.50,
    projectileSpeed: 220,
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
