import { SoundEngine } from './audio';
import { generateFloor, isSolidTile } from './levelGen';
import {
  applyPlayerDamage,
  calculateAttackDamage,
  calculateFloorClearBonuses,
  calculateRunRank,
  calculateScoreGain,
  clampDt,
  countActiveAttackTokens,
  getComboMultiplier,
  getInitialHeroStats,
  getMaxConcurrentAttackTokens,
  getNextWeaponUpgrade,
  isPointInArc,
  normalizeVec,
  recordHighScore,
  resolveCircleSeparation,
  resolveTileCollision,
  shouldUnlockExitDoor,
} from './rules';
import {
  DOOR_ARCH_SPRITES,
  drawTileSprite,
  EARTH_VARIANTS,
  FENCE_SPRITES,
  FLOOR_VARIANTS,
  ITEM_SPRITES,
  loadTileSheet,
  MINECART_SPRITES,
  PROP_SPRITES,
  RAIL_SPRITES,
  TILE_SPRITES,
  WALL_RUN_SPRITES,
  type TileSheetAssets,
} from './tilemap';
import { generateMerchantOffers, getDailyChallengeInfo, type DailyChallengeInfo } from './meta';
import {
  ENEMY_DEFS,
  HEROES,
  MAX_FLOORS,
  RELICS,
  WEAPONS,
  WORLD_TILE,
  type ChestEntity,
  type EnemyEntity,
  type EnemyKind,
  type FloatingNumber,
  type FloorData,
  type GameMode,
  type GamePhase,
  type HeroId,
  type HighScoreEntry,
  type ConsumableId,
  type MerchantOffer,
  type RelicId,
  type RunLoadout,
  type RunRank,
  type HudSnapshot,
  type PickupEntity,
  type ProjectileEntity,
  type SlashEffect,
  type WeaponId,
} from './types';

const BEST_SCORE_KEY = 'dezh_sayeha_best_score_v1';
const TOP_SCORES_KEY = 'dezh_sayeha_top_scores_v1';
const PARTICLE_POOL_SIZE = 280;
const COMBO_MAX_DURATION = 3.4;

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface DashGhost {
  x: number;
  y: number;
  facing: number;
  life: number;
  maxLife: number;
}

export class DungeonEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private sheet: TileSheetAssets;
  private sound = new SoundEngine(false);
  private resizeObserver: ResizeObserver | null = null;

  private rafId = 0;
  private lastTime = 0;
  private running = false;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;
  private zoom = 3;

  // Game state machine
  private phase: GamePhase = 'title';
  private gameMode: GameMode = 'campaign';
  private dailyInfo: DailyChallengeInfo | null = null;
  private introActive = false;
  private heroId: HeroId = 'knight';
  private floorNumber = 1;
  private floor!: FloorData;
  private doorOpen = false;
  private floorTransitionTimer = 0;
  private defeatBeatTimer = 0;
  private pendingGameOver = false;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private merchantOpen = false;
  private merchantOffers: MerchantOffer[] = [];
  private lastMerchantFloor = 0;

  // Player state
  private px = 0;
  private py = 0;
  private pvx = 0;
  private pvy = 0;
  private pFacing = 1;
  private pAimAngle = -Math.PI / 2;
  private pHp = 5;
  private pMaxHp = 5;
  private pShield = 0;
  private pPotions = 1;
  private pCoins = 0;
  private pSyncedCoins = 0;
  private pDamageMult = 1;
  private pMagicDamageMult = 1;
  private pMagicCooldownMult = 1;
  private pSpeedMult = 1;
  private pCoinMult = 1;
  private pRelics: RelicId[] = [];
  private pVampiricKills = 0;
  private pChestsOpened = 0;
  private pBossesDefeated = 0;
  private pSkillCooldown = 0;
  private pConsumedItems: ConsumableId[] = [];
  private pWeapon: WeaponId = 'sword';
  private onRunFinished: ((summary: {
    coinsEarned: number;
    score: number;
    kills: number;
    floor: number;
    victory: boolean;
    finishRun: boolean;
    heroId: HeroId;
    rank: RunRank;
    consumedItems: ConsumableId[];
    chestsOpened: number;
    bossesDefeated: number;
    relicsCollected: number;
    perfectFloors: number;
    floorsCleared: number;
    maxCombo: number;
    dailyCompleted: boolean;
  }) => void) | null = null;
  private pHitFlash = 0;
  private pInvuln = 0;
  private pSquashX = 1;
  private pSquashY = 1;
  private pGait = 0;
  private pAttackCooldown = 0;
  private pAttackAnim = 0;
  private pAttackSwingDir: 1 | -1 = 1;
  private pDashCooldown = 0;
  private pDashTimer = 0;
  private pDashDirX = 0;
  private pDashDirY = 0;
  private pAttackBuffer = 0;
  private pDashBuffer = 0;
  private dashGhosts: DashGhost[] = [];

  // Score & progression
  private score = 0;
  private bestScore = 0;
  private prevBestAtRunStart = 0;
  private isNewRecord = false;
  private announcedNewRecord = false;
  private topScores: HighScoreEntry[] = [];
  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private elapsedSeconds = 0;
  private floorElapsedSeconds = 0;
  private floorDamageTaken = 0;
  private floorsCleared = 0;
  private killsTotal = 0;
  private damageTaken = 0;
  private perfectFloors = 0;
  private perfectDodges = 0;
  private dodgeBonusCooldown = 0;
  private lastBonusLabel: string | null = null;
  private lastBonusTimer = 0;
  private slowMoTimer = 0;

  // Entities
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private slashes: SlashEffect[] = [];
  private floaters: FloatingNumber[] = [];
  private nextEntityId = 1;

  // Zero-GC particle ring buffer
  private particles: PooledParticle[] = [];
  private particleCursor = 0;

  // Camera & juice
  private camX = 0;
  private camY = 0;
  private trauma = 0;
  private hitstop = 0;
  private worldTime = 0;
  private hudEmitTimer = 0;
  private lastHudKey = '';

  // Input state
  private keysHeld = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseMoved = false;
  private mouseDown = false;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualAttackHeld = false;
  private touchMode = false;

  // Pre-rendered offscreen subtle ambient noise? Not needed; crisp tiles shine.

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'pixel-canvas block w-full h-full cursor-crosshair';
    this.canvas.setAttribute('data-testid', 'game-canvas');
    this.canvas.tabIndex = 0;
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context');
    this.ctx = ctx;

    // Initialize fixed particle pool (zero GC inside game loop)
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        z: 0,
        vz: 0,
        size: 2,
        color: '#ffffff',
        life: 0,
        maxLife: 0.3,
        gravity: 160,
      });
    }

    try {
      const savedList = localStorage.getItem(TOP_SCORES_KEY);
      if (savedList) {
        const parsed = JSON.parse(savedList);
        if (Array.isArray(parsed)) {
          this.topScores = parsed.filter((x) => x && typeof x.score === 'number').slice(0, 5);
        }
      }
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      if (saved) this.bestScore = Math.max(0, parseInt(saved, 10) || 0);
      if (this.topScores.length > 0) {
        this.bestScore = Math.max(this.bestScore, this.topScores[0].score);
      }
    } catch {
      this.bestScore = 0;
      this.topScores = [];
    }

    this.sheet = loadTileSheet(() => {
      // Force one crisp render immediately after sprite sheet loads
      this.render();
    });

    this.loadFloor(1, true);
    this.syncBodyState();
    this.bindEvents();
    this.handleResize();
    this.emitHud(true);
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  public destroy(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.unbindEvents();
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }

  public setIntroActive(active: boolean): void {
    this.introActive = active;
  }

  public selectHero(id: HeroId): void {
    this.heroId = id;
    if (this.phase === 'title') {
      const stats = getInitialHeroStats(id);
      this.pWeapon = stats.weapon;
      this.pMaxHp = stats.maxHp;
      this.pHp = stats.maxHp;
    }
    this.sound.unlock();
    this.sound.playCoin();
    this.emitHud(true);
  }

  public setOnRunFinished(
    cb: (summary: {
      coinsEarned: number;
      score: number;
      kills: number;
      floor: number;
      victory: boolean;
      finishRun: boolean;
      heroId: HeroId;
      rank: RunRank;
      consumedItems: ConsumableId[];
      chestsOpened: number;
      bossesDefeated: number;
      relicsCollected: number;
      perfectFloors: number;
      floorsCleared: number;
      maxCombo: number;
      dailyCompleted: boolean;
    }) => void
  ): void {
    this.onRunFinished = cb;
  }

  public startGame(loadout?: RunLoadout): void {
    this.sound.unlock();
    this.sound.playDoorUnlock();
    this.keysHeld.clear();
    this.mouseDown = false;

    this.gameMode = loadout?.gameMode ?? 'campaign';
    this.dailyInfo = this.gameMode === 'daily' ? getDailyChallengeInfo() : null;
    this.merchantOpen = false;
    this.merchantOffers = [];
    this.lastMerchantFloor = 0;

    const stats = getInitialHeroStats(this.heroId);
    this.pHp = loadout ? loadout.maxHp : stats.maxHp;
    this.pMaxHp = loadout ? loadout.maxHp : stats.maxHp;
    this.pShield = loadout ? loadout.shield : 1;
    this.pPotions = loadout ? loadout.potions : 1;
    this.pDamageMult = loadout ? loadout.damageMult : 1;
    this.pMagicDamageMult = loadout ? loadout.magicDamageMult : 1;
    this.pMagicCooldownMult = loadout ? loadout.magicCooldownMult : 1;
    this.pSpeedMult = loadout ? loadout.speedMult : 1;
    this.pCoinMult = loadout ? loadout.coinMult : 1;
    this.pRelics = [];
    this.pVampiricKills = 0;
    this.pChestsOpened = 0;
    this.pBossesDefeated = 0;
    this.pSkillCooldown = 0;
    this.pConsumedItems = loadout ? [...loadout.consumedItems] : [];
    this.pCoins = 0;
    this.pSyncedCoins = 0;
    this.pWeapon = loadout ? loadout.weapon : stats.weapon;
    this.pInvuln = 0.5;
    this.pHitFlash = 0;
    this.pDashCooldown = 0;
    this.pDashTimer = 0;
    this.pAttackCooldown = 0;
    this.pAttackBuffer = 0;
    this.pDashBuffer = 0;

    this.score = 0;
    this.prevBestAtRunStart = this.bestScore;
    this.isNewRecord = false;
    this.announcedNewRecord = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.elapsedSeconds = 0;
    this.floorElapsedSeconds = 0;
    this.floorDamageTaken = 0;
    this.floorsCleared = 0;
    this.killsTotal = 0;
    this.damageTaken = 0;
    this.perfectFloors = 0;
    this.perfectDodges = 0;
    this.dodgeBonusCooldown = 0;
    this.lastBonusLabel = null;
    this.lastBonusTimer = 0;
    this.slowMoTimer = 0;
    this.pendingGameOver = false;
    this.defeatBeatTimer = 0;
    this.floorTransitionTimer = 0;

    this.phase = 'playing';
    this.syncBodyState();
    this.loadFloor(1, false);
    this.showBanner(`طبقه ۱ (${this.floor.layoutNameFa}) — ${this.floor.themeNameFa}`, 2.4);

    // Snap camera directly to player spawn
    this.camX = this.px;
    this.camY = this.py;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.focus({ preventScroll: true });
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keysHeld.clear();
      this.mouseDown = false;
      this.syncBodyState();
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.keysHeld.clear();
      this.mouseDown = false;
      this.syncBodyState();
      this.canvas.focus({ preventScroll: true });
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    if (this.phase === 'playing' || this.phase === 'paused') {
      const unsynced = Math.max(0, this.pCoins - this.pSyncedCoins);
      if (unsynced > 0 || this.pConsumedItems.length > 0) {
        this.pSyncedCoins = this.pCoins;
        const consumed = this.pConsumedItems;
        this.pConsumedItems = [];
        this.onRunFinished?.({
          coinsEarned: unsynced,
          score: Math.round(this.score),
          kills: this.killsTotal,
          floor: this.floorNumber,
          victory: false,
          finishRun: false,
          heroId: this.heroId,
          rank: calculateRunRank({
            score: Math.round(this.score),
            victory: false,
            floorsCleared: this.floorsCleared,
            maxFloors: MAX_FLOORS,
            damageTaken: this.damageTaken,
          }),
          consumedItems: consumed,
          chestsOpened: this.pChestsOpened,
          bossesDefeated: this.pBossesDefeated,
          relicsCollected: this.pRelics.length,
          perfectFloors: this.perfectFloors,
          floorsCleared: this.floorsCleared,
          maxCombo: this.maxCombo,
          dailyCompleted: false,
        });
      }
    }
    this.keysHeld.clear();
    this.mouseDown = false;
    this.merchantOpen = false;
    this.phase = 'title';
    this.pendingGameOver = false;
    this.syncBodyState();
    this.loadFloor(1, true);
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.sound.toggleMute();
    this.emitHud(true);
  }

  public usePotion(): void {
    if (this.phase !== 'playing') return;
    if (this.pPotions <= 0 || this.pHp >= this.pMaxHp) return;
    this.pPotions--;
    const heal = Math.min(2, this.pMaxHp - this.pHp);
    this.pHp += heal;
    this.sound.playPotion();
    this.spawnFloater(this.px, this.py - 10, `+${heal} جان`, '#52e3a4', false);
    this.spawnBurst(this.px, this.py, '#ff706d', 12, 48, 80);
    this.emitHud(true);
  }

  public useSpecialSkill(): void {
    if (this.phase !== 'playing' || this.merchantOpen || this.pSkillCooldown > 0) return;
    const heroDef = HEROES[this.heroId];
    this.pSkillCooldown = heroDef.skillCooldown;
    this.sound.playSkill();
    this.trauma = Math.min(1, this.trauma + 0.36);

    const dmgBoost = this.getEffectiveDamageMult(this.pWeapon);
    if (this.heroId === 'knight') {
      this.pShield = Math.min(4, this.pShield + 1);
      this.spawnBurst(this.px, this.py, '#6ab0ff', 22, 95, 60);
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < 78) {
          const kb = normalizeVec(e.x - this.px, e.y - this.py);
          this.damageEnemy(e, Math.round(28 * dmgBoost), kb.x * 280, kb.y * 280, true);
        }
      }
      this.spawnFloater(this.px, this.py - 16, 'موج سپر!', '#6ab0ff', true);
    } else if (this.heroId === 'scout') {
      for (const off of [-0.22, 0, 0.22]) {
        const a = this.pAimAngle + off;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(a) * 10,
          y: this.py + Math.sin(a) * 10,
          vx: Math.cos(a) * 320,
          vy: Math.sin(a) * 320,
          radius: 3.5,
          damage: Math.round(26 * dmgBoost),
          color: '#52e3a4',
          coreColor: '#ffffff',
          life: 0.9,
          maxLife: 0.9,
          knockback: 140,
        });
      }
      this.spawnFloater(this.px, this.py - 16, 'تیغ‌های سایه!', '#52e3a4', true);
    } else if (this.heroId === 'viking' || this.heroId === 'barbarian') {
      this.slashes.push({
        x: this.px,
        y: this.py,
        angle: 0,
        arcRad: Math.PI * 2,
        range: 54,
        color: this.heroId === 'barbarian' ? '#ff706d' : '#feae34',
        life: 0.26,
        maxLife: 0.26,
        direction: 1,
      });
      if (this.heroId === 'barbarian') {
        this.pvx += Math.cos(this.pAimAngle) * 190;
        this.pvy += Math.sin(this.pAimAngle) * 190;
      }
      this.spawnBurst(this.px, this.py, '#feae34', 24, 110, 90);
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        if (Math.hypot(e.x - this.px, e.y - this.py) < 62) {
          const kb = normalizeVec(e.x - this.px, e.y - this.py);
          this.damageEnemy(e, Math.round(46 * dmgBoost), kb.x * 260, kb.y * 260, true);
        }
      }
      this.spawnFloater(this.px, this.py - 16, heroDef.skillNameFa + '!', '#feae34', true);
    } else if (this.heroId === 'archer') {
      for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
        const a = this.pAimAngle + off;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(a) * 10,
          y: this.py + Math.sin(a) * 10,
          vx: Math.cos(a) * 300,
          vy: Math.sin(a) * 300,
          radius: 3.5,
          damage: Math.round(22 * dmgBoost),
          color: '#fee761',
          coreColor: '#ffffff',
          life: 1.0,
          maxLife: 1.0,
          knockback: 120,
        });
      }
      this.spawnFloater(this.px, this.py - 16, 'باران تیر!', '#fee761', true);
    } else if (this.heroId === 'wizard') {
      for (let i = 0; i < 6; i++) {
        const a = this.pAimAngle + (Math.PI * 2 * i) / 6;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(a) * 10,
          y: this.py + Math.sin(a) * 10,
          vx: Math.cos(a) * 230,
          vy: Math.sin(a) * 230,
          radius: 4.5,
          damage: Math.round(20 * dmgBoost),
          color: '#c77dff',
          coreColor: '#fff5ff',
          life: 0.95,
          maxLife: 0.95,
          knockback: 120,
        });
      }
      this.spawnFloater(this.px, this.py - 16, 'حلقه آتش!', '#c77dff', true);
    } else if (this.heroId === 'sorceress') {
      this.spawnBurst(this.px, this.py, '#48f0d8', 26, 110, 60);
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(a) * 10,
          y: this.py + Math.sin(a) * 10,
          vx: Math.cos(a) * 240,
          vy: Math.sin(a) * 240,
          radius: 4,
          damage: Math.round(18 * dmgBoost),
          color: '#48f0d8',
          coreColor: '#ffffff',
          life: 0.9,
          maxLife: 0.9,
          knockback: 130,
        });
      }
      this.spawnFloater(this.px, this.py - 16, 'طوفان یخ!', '#48f0d8', true);
    } else if (this.heroId === 'paladin') {
      this.pShield = Math.min(5, this.pShield + 1);
      if (this.pHp < this.pMaxHp) this.pHp += 1;
      this.spawnBurst(this.px, this.py, '#fee761', 26, 100, 50);
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < 84) {
          const kb = normalizeVec(e.x - this.px, e.y - this.py);
          this.damageEnemy(e, Math.round(24 * dmgBoost), kb.x * 290, kb.y * 290, true);
        }
      }
      this.spawnFloater(this.px, this.py - 16, 'سپر مقدس!', '#fee761', true);
    }
    this.emitHud(true);
  }

  public buyMerchantOffer(offerId: string): void {
    const offer = this.merchantOffers.find((o) => o.id === offerId);
    if (!offer || offer.bought) return;
    if (this.pCoins < offer.cost) {
      this.spawnFloater(this.px, this.py - 12, 'سکه کافی نیست', '#ff706d', false);
      return;
    }
    this.pCoins -= offer.cost;
    offer.bought = true;
    this.sound.playChestOpen();

    if (offer.kind === 'heal') {
      this.pHp = Math.min(this.pMaxHp, this.pHp + 2);
    } else if (offer.kind === 'shield') {
      this.pShield = Math.min(5, this.pShield + 1);
    } else if (offer.kind === 'potion_red') {
      this.pPotions = Math.min(5, this.pPotions + 1);
    } else if (offer.kind === 'weapon_upgrade') {
      this.pWeapon = getNextWeaponUpgrade(this.heroId, this.pWeapon);
    } else if (offer.kind === 'relic' && offer.relicId) {
      this.grantRelic(offer.relicId);
    }
    this.emitHud(true);
  }

  public closeMerchantAndAdvance(): void {
    if (!this.merchantOpen) return;
    this.merchantOpen = false;
    this.floorTransitionTimer = 0.35;
    this.emitHud(true);
  }

  private getEffectiveDamageMult(weaponId: WeaponId): number {
    const isMagic = weaponId === 'wizard_staff' || weaponId === 'frost_staff';
    let mult = this.pDamageMult * (isMagic ? this.pMagicDamageMult : 1);
    if (this.pRelics.includes('fire_blade')) mult *= 1.25;
    if (this.dailyInfo?.modifier === 'double_damage') mult *= 1.35;
    return mult;
  }

  private grantRelic(relicId: RelicId): void {
    if (!this.pRelics.includes(relicId)) {
      this.pRelics.push(relicId);
      const def = RELICS[relicId];
      if (relicId === 'gold_magnet') {
        this.pCoinMult *= 1.4;
      } else if (relicId === 'swift_boots') {
        this.pSpeedMult *= 1.18;
      } else if (relicId === 'iron_skin') {
        this.pShield = Math.min(5, this.pShield + 1);
      }
      this.sound.playChestOpen();
      this.spawnFloater(this.px, this.py - 14, `طلسم: ${def.nameFa}!`, def.color, true);
      this.emitHud(true);
    } else {
      this.pCoins += 25;
      this.spawnFloater(this.px, this.py - 12, '+۲۵ سکه (طلسم تکراری)', '#fee761', false);
    }
  }

  public setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
    if (enabled) {
      this.mouseMoved = false;
      this.mouseDown = false;
    }
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = x;
    this.virtualMoveY = y;
  }

  public setVirtualAttackHeld(held: boolean): void {
    this.virtualAttackHeld = held;
    if (held && this.phase === 'playing') {
      this.sound.unlock();
      this.pAttackBuffer = 0.14;
    }
  }

  public triggerAttack(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.pAttackBuffer = 0.14;
  }

  public triggerDash(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.pDashBuffer = 0.14;
  }

  private syncBodyState(): void {
    const attr =
      this.phase === 'victory' || this.phase === 'gameover'
        ? 'gameover'
        : this.phase;
    document.body.dataset.state = attr;
  }

  private showBanner(msg: string, duration = 2.0): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
    this.emitHud(true);
  }

  private triggerBonusLabel(label: string, points: number, worldX?: number, worldY?: number, color = '#fee761'): void {
    this.addScore(points);
    this.lastBonusLabel = `${label} +${this.toFaDigits(points)}`;
    this.lastBonusTimer = 2.0;
    if (worldX !== undefined && worldY !== undefined) {
      this.spawnFloater(worldX, worldY, `${label} +${this.toFaDigits(points)}`, color, true);
    }
    this.emitHud(true);
  }

  private addScore(points: number): void {
    if (points <= 0) return;
    this.score += Math.round(points);
    this.saveBestScore();
  }

  private saveBestScore(): void {
    const rounded = Math.round(this.score);
    if (rounded > this.bestScore) {
      this.bestScore = rounded;
      if (this.prevBestAtRunStart > 0 && !this.announcedNewRecord && this.phase === 'playing') {
        this.announcedNewRecord = true;
        this.isNewRecord = true;
        this.sound.playChestOpen();
        this.showBanner('رکورد جدید شکسته شد!', 2.4);
      }
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore storage quota errors
      }
    }
  }

  private commitRunToHallOfFame(victory: boolean): void {
    const rounded = Math.round(this.score);
    const rank = calculateRunRank({
      score: rounded,
      victory,
      floorsCleared: this.floorsCleared,
      maxFloors: MAX_FLOORS,
      damageTaken: this.damageTaken,
    });
    const entry: HighScoreEntry = {
      score: rounded,
      rank,
      heroId: this.heroId,
      floor: this.floorNumber,
      kills: this.killsTotal,
      victory,
      dateIso: new Date().toISOString().slice(0, 10),
    };
    const res = recordHighScore(this.topScores, entry, 5);
    this.topScores = res.list;
    if (res.isNewRecord) {
      this.isNewRecord = true;
      this.bestScore = rounded;
    }
    try {
      localStorage.setItem(TOP_SCORES_KEY, JSON.stringify(this.topScores));
      localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
    } catch {
      // ignore storage quota errors
    }

    const unsynced = Math.max(0, this.pCoins - this.pSyncedCoins);
    this.pSyncedCoins = this.pCoins;
    const consumed = this.pConsumedItems;
    this.pConsumedItems = [];
    this.onRunFinished?.({
      coinsEarned: unsynced,
      score: rounded,
      kills: this.killsTotal,
      floor: this.floorNumber,
      victory,
      finishRun: true,
      heroId: this.heroId,
      rank,
      consumedItems: consumed,
      chestsOpened: this.pChestsOpened,
      bossesDefeated: this.pBossesDefeated,
      relicsCollected: this.pRelics.length,
      perfectFloors: this.perfectFloors,
      floorsCleared: this.floorsCleared,
      maxCombo: this.maxCombo,
      dailyCompleted: this.gameMode === 'daily',
    });
  }

  private loadFloor(floorNum: number, forTitleDemo: boolean): void {
    this.floorNumber = floorNum;
    const runSeed = forTitleDemo
      ? 1007 + 7919
      : this.dailyInfo
      ? this.dailyInfo.seed + floorNum * 7919
      : Math.floor(Math.random() * 900000) + floorNum * 7919;
    this.floor = generateFloor(floorNum, runSeed, {
      extraTraps: this.dailyInfo?.modifier === 'extra_traps',
      goldenRun: this.dailyInfo?.modifier === 'golden_run',
    });
    if (!forTitleDemo && this.pRelics.includes('iron_skin')) {
      this.pShield = Math.min(5, Math.max(this.pShield, 1));
    }
    this.doorOpen = false;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.slashes = [];
    this.floaters = [];
    this.dashGhosts = [];
    this.floorElapsedSeconds = 0;
    this.floorDamageTaken = 0;

    for (const p of this.particles) p.active = false;

    this.px = this.floor.playerSpawn.x;
    this.py = this.floor.playerSpawn.y;
    this.pvx = 0;
    this.pvy = 0;
    this.pFacing = 1;
    this.pAimAngle = -Math.PI / 2;

    if (forTitleDemo) {
      // Showcase hero in the grand sunlit hall near banners & fountain
      this.px = 14 * WORLD_TILE;
      this.py = 11.2 * WORLD_TILE;
      this.camX = this.px;
      this.camY = 9.5 * WORLD_TILE;
    } else {
      this.camX = this.px;
      this.camY = this.py;
    }

    for (const sp of this.floor.enemySpawns) {
      if (forTitleDemo && Math.hypot(sp.x - this.px, sp.y - this.py) < 4.5 * WORLD_TILE) {
        continue;
      }
      this.spawnEnemy(sp.kind, sp.x, sp.y);
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): EnemyEntity {
    const def = ENEMY_DEFS[kind];
    let maxHp: number;
    if (kind === 'boss') {
      // Escalating milestone bosses at floors 5, 10, 15, 20, 25, and 30
      if (this.floorNumber >= 30) maxHp = 1480;
      else if (this.floorNumber >= 25) maxHp = 1200;
      else if (this.floorNumber >= 20) maxHp = 980;
      else if (this.floorNumber >= 15) maxHp = 780;
      else if (this.floorNumber >= 10) maxHp = 580;
      else maxHp = 380;
    } else {
      const hpScale = 1 + (this.floorNumber - 1) * 0.048;
      maxHp = Math.round(def.maxHp * hpScale);
    }
    const enemy: EnemyEntity = {
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      radius: def.radius,
      facing: 1,
      state: 'chase',
      stateTimer: 0.4 + Math.random() * 0.6,
      cooldownTimer: 0.5 + Math.random() * 0.9,
      hitFlash: 0,
      squashX: 1,
      squashY: 1,
      gaitPhase: Math.random() * Math.PI * 2,
      aimX: 0,
      aimY: 0,
      hasToken: false,
      z: 0,
      vz: 0,
      koTimer: 0,
      bossPhase: kind === 'boss' ? 1 : undefined,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.viewW = Math.max(300, Math.round(w));
    this.viewH = Math.max(220, Math.round(h));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);

    // Choose crisp pixel zoom that reveals plenty of dungeon arena on phones, laptops, and large/ultrawide monitors
    const minDim = Math.min(this.viewW, this.viewH);
    const isPortraitPhone = this.viewW < 480 && this.viewH > this.viewW;
    if (isPortraitPhone) {
      this.zoom = 2.25;
    } else if (minDim < 500) {
      this.zoom = 2.6;
    } else if (minDim < 760) {
      this.zoom = 3.2;
    } else {
      const scaled = Math.min(this.viewW / 420, this.viewH / 236);
      this.zoom = Math.max(3.8, Math.min(10, scaled));
    }
    this.render();
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - rect.width * 0.5) / this.zoom + this.camX,
      y: (sy - rect.height * 0.5) / this.zoom + this.camY,
    };
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    // Prevent scrolling on arrow/space
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (!this.introActive && (code === 'Enter' || code === 'Space')) {
        this.startGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'gameover' || this.phase === 'victory')) {
      this.startGame();
      return;
    }

    if (this.phase !== 'playing') {
      if (code === 'Enter' || code === 'Space') {
        if (this.phase === 'gameover' || this.phase === 'victory') {
          this.startGame();
        }
      }
      return;
    }

    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!wasHeld) {
      if (code === 'Space' || code === 'KeyJ') {
        this.pAttackBuffer = 0.14;
        this.sound.unlock();
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
        this.pDashBuffer = 0.14;
        this.sound.unlock();
      }
      if (code === 'KeyQ' || code === 'KeyH') {
        this.usePotion();
      }
      if (code === 'KeyF') {
        this.useSpecialSkill();
      }
      if (code === 'KeyE') {
        this.tryInteractChests();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keysHeld.clear();
    this.mouseDown = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.mouseDown = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.touchMode) return;
    this.mouseScreenX = e.clientX;
    this.mouseScreenY = e.clientY;
    this.mouseMoved = true;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.touchMode) return;
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.mouseScreenX = e.clientX;
    this.mouseScreenY = e.clientY;
    this.mouseMoved = true;

    if (e.button === 0) {
      this.mouseDown = true;
      this.pAttackBuffer = 0.14;
    } else if (e.button === 2) {
      this.pDashBuffer = 0.14;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clampDt(rawDt);

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.worldTime += dt;

    // Camera trauma decay ticks in real dt even during hitstop!
    this.trauma = Math.max(0, this.trauma - dt * 2.4);

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerMessage = null;
        this.emitHud(true);
      }
    }

    if (this.phase === 'title') {
      // Atmospheric gentle live-world camera tour in the lit dungeon hall
      const centerX = 14 * WORLD_TILE;
      const centerY = 10.1 * WORLD_TILE;
      this.camX = centerX + Math.sin(this.worldTime * 0.24) * 34;
      this.camY = centerY + Math.cos(this.worldTime * 0.19) * 14;
      this.pGait += dt * 3;
      this.updateAmbientParticles(dt);
      this.updateParticles(dt);
      // Gently bob demo enemies without attacking
      for (const e of this.enemies) {
        e.gaitPhase += dt * 4;
      }
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    // Defeat beat pause (dramatic 0.55s final beat before showing Game Over modal)
    if (this.pendingGameOver) {
      this.defeatBeatTimer -= dt;
      this.updateParticles(dt);
      this.updateFloaters(dt);
      this.pHitFlash = Math.max(0, this.pHitFlash - dt);
      if (this.defeatBeatTimer <= 0) {
        this.pendingGameOver = false;
        this.commitRunToHallOfFame(false);
        this.phase = 'gameover';
        this.syncBodyState();
        this.sound.playDefeat();
        this.emitHud(true);
      }
      return;
    }

    // Merchant modal pauses combat until player finishes shopping
    if (this.merchantOpen) {
      return;
    }

    // Floor transition fade beat
    if (this.floorTransitionTimer > 0) {
      this.floorTransitionTimer -= dt;
      if (this.floorTransitionTimer <= 0) {
        const nextFloor = this.floorNumber + 1;
        if (this.gameMode !== 'endless' && nextFloor > MAX_FLOORS) {
          this.commitRunToHallOfFame(true);
          this.phase = 'victory';
          this.syncBodyState();
          this.sound.playVictory();
          this.emitHud(true);
        } else {
          this.loadFloor(nextFloor, false);
          this.pInvuln = Math.max(this.pInvuln, 0.7);
          this.showBanner(
            `طبقه ${this.toFaDigits(nextFloor)} (${this.floor.layoutNameFa}) — ${this.floor.themeNameFa}`,
            2.5
          );
        }
      }
      return;
    }

    // Hitstop freeze pauses sim physics while visuals/flash/shake continue
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.updateParticles(dt * 0.25);
      return;
    }

    // Brief triumphant slow-motion finale on last enemy / boss KO
    let simDt = dt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      simDt = dt * 0.32;
    }

    this.elapsedSeconds += simDt;
    this.floorElapsedSeconds += simDt;
    if (this.dodgeBonusCooldown > 0) this.dodgeBonusCooldown = Math.max(0, this.dodgeBonusCooldown - dt);
    if (this.lastBonusTimer > 0) {
      this.lastBonusTimer = Math.max(0, this.lastBonusTimer - dt);
      if (this.lastBonusTimer === 0) {
        this.lastBonusLabel = null;
      }
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= simDt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }

    this.updatePlayer(simDt);
    this.updateEnemies(simDt);
    this.updateTraps(simDt);
    this.updateProjectiles(simDt);
    this.updatePickups(simDt);
    this.updateChests(simDt);
    this.updateSlashes(simDt);
    this.updateFloaters(dt);
    this.updateDashGhosts(dt);
    this.updateAmbientParticles(dt);
    this.updateParticles(simDt);
    this.updateFloorProgress();

    // Smooth camera follow with slight aim look-ahead
    const lookAheadX = Math.cos(this.pAimAngle) * 14;
    const lookAheadY = Math.sin(this.pAimAngle) * 10;
    const targetCamX = this.px + lookAheadX;
    const targetCamY = this.py + lookAheadY;
    const follow = 1 - Math.exp(-8.5 * dt);
    this.camX += (targetCamX - this.camX) * follow;
    this.camY += (targetCamY - this.camY) * follow;

    // Clamp camera softly inside floor bounds when viewport fits floor
    const mapW = this.floor.width * WORLD_TILE;
    const mapH = this.floor.height * WORLD_TILE;
    const halfViewW = this.viewW / (2 * this.zoom);
    const halfViewH = this.viewH / (2 * this.zoom);
    if (mapW > halfViewW * 2) {
      this.camX = Math.max(halfViewW, Math.min(mapW - halfViewW, this.camX));
    } else {
      this.camX = mapW * 0.5;
    }
    if (mapH > halfViewH * 2) {
      this.camY = Math.max(halfViewH, Math.min(mapH - halfViewH, this.camY));
    } else {
      this.camY = mapH * 0.5;
    }

    // Throttled HUD updates
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }
  }

  private updatePlayer(dt: number): void {
    const heroDef = HEROES[this.heroId];
    const weaponDef = WEAPONS[this.pWeapon];

    this.pHitFlash = Math.max(0, this.pHitFlash - dt);
    this.pInvuln = Math.max(0, this.pInvuln - dt);
    this.pAttackCooldown = Math.max(0, this.pAttackCooldown - dt);
    this.pAttackAnim = Math.max(0, this.pAttackAnim - dt);
    this.pDashCooldown = Math.max(0, this.pDashCooldown - dt);
    this.pSkillCooldown = Math.max(0, this.pSkillCooldown - dt);
    this.pAttackBuffer = Math.max(0, this.pAttackBuffer - dt);
    this.pDashBuffer = Math.max(0, this.pDashBuffer - dt);

    // Relax squash & stretch smoothly
    const relax = 1 - Math.exp(-16 * dt);
    this.pSquashX += (1 - this.pSquashX) * relax;
    this.pSquashY += (1 - this.pSquashY) * relax;

    // Input direction
    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;

    const dir = normalizeVec(ix, iy);

    // Update aim angle (smart nearest-enemy auto-aim on touch devices)
    if (this.touchMode) {
      let nearest: EnemyEntity | null = null;
      let nearestDist = 175;
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = e;
        }
      }
      if (nearest && (this.virtualAttackHeld || this.pAttackBuffer > 0 || nearestDist < 120)) {
        this.pAimAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
      } else if (dir.x !== 0 || dir.y !== 0) {
        this.pAimAngle = Math.atan2(dir.y, dir.x);
      } else if (nearest) {
        this.pAimAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
      }
    } else if (this.mouseMoved) {
      const mw = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
      this.pAimAngle = Math.atan2(mw.y - this.py, mw.x - this.px);
    } else if (dir.x !== 0 || dir.y !== 0) {
      this.pAimAngle = Math.atan2(dir.y, dir.x);
    }
    this.pFacing = Math.cos(this.pAimAngle) >= -0.05 ? 1 : -1;

    // Dash buffering
    if (this.pDashBuffer > 0 && this.pDashCooldown <= 0 && this.pDashTimer <= 0) {
      this.pDashBuffer = 0;
      this.pDashCooldown = heroDef.dashCooldown * (this.pRelics.includes('swift_boots') ? 0.78 : 1);
      this.pDashTimer = 0.16;
      this.pInvuln = Math.max(this.pInvuln, 0.24);
      const d = dir.x !== 0 || dir.y !== 0 ? dir : { x: Math.cos(this.pAimAngle), y: Math.sin(this.pAimAngle) };
      this.pDashDirX = d.x;
      this.pDashDirY = d.y;
      this.pSquashX = 1.28;
      this.pSquashY = 0.78;
      this.sound.playDash();
      this.spawnBurst(this.px, this.py + 5, '#e8d7be', 7, 36, 40);
    }

    if (this.pDashTimer > 0) {
      this.pDashTimer -= dt;
      const dashSpeed = heroDef.dashDistance / 0.16;
      this.pvx = this.pDashDirX * dashSpeed;
      this.pvy = this.pDashDirY * dashSpeed;
      if (Math.random() < 0.7) {
        this.dashGhosts.push({
          x: this.px,
          y: this.py,
          facing: this.pFacing,
          life: 0.16,
          maxLife: 0.16,
        });
      }
      // Reward stylish Perfect Dodges right through enemy attacks/projectiles!
      if (this.dodgeBonusCooldown <= 0) {
        const nearProj = this.projectiles.some(
          (pr) => !pr.fromPlayer && Math.hypot(pr.x - this.px, pr.y - this.py) < 16
        );
        const nearAttacker = this.enemies.some(
          (e) => e.state === 'attack' && Math.hypot(e.x - this.px, e.y - this.py) < e.radius + 14
        );
        if (nearProj || nearAttacker) {
          this.dodgeBonusCooldown = 0.75;
          this.perfectDodges++;
          this.sound.playCoin();
          this.spawnBurst(this.px, this.py, '#6ab0ff', 10, 58, 40);
          this.triggerBonusLabel('جاخالی دقیق', 75, this.px, this.py - 14, '#6ab0ff');
        }
      }
    } else {
      const accel = 1 - Math.exp(-18 * dt);
      this.pvx += (dir.x * heroDef.speed * this.pSpeedMult - this.pvx) * accel;
      this.pvy += (dir.y * heroDef.speed * this.pSpeedMult - this.pvy) * accel;
    }

    // Move & resolve tile collision with smooth corner sliding
    let nx = this.px + this.pvx * dt;
    let ny = this.py + this.pvy * dt;
    const pRadius = 5.4;

    const tileRes = resolveTileCollision(this.floor, nx, ny, pRadius);
    nx = tileRes.x;
    ny = tileRes.y;

    // Collide with solid props
    for (const prop of this.floor.props) {
      if (!prop.solid) continue;
      const sep = resolveCircleSeparation(nx, ny, pRadius, prop.x, prop.y, 6.2);
      if (sep.collided) {
        nx += sep.pushX;
        ny += sep.pushY;
      }
    }

    const moved = Math.hypot(nx - this.px, ny - this.py);
    this.px = nx;
    this.py = ny;

    if (moved > 0.08 && this.pDashTimer <= 0) {
      this.pGait += moved * 0.42;
    }

    // Attack buffering (allow holding mouse button or touch attack button smoothly)
    if ((this.mouseDown || this.virtualAttackHeld) && this.pAttackCooldown <= 0) {
      this.pAttackBuffer = 0.08;
    }
    if (this.pAttackBuffer > 0 && this.pAttackCooldown <= 0) {
      this.pAttackBuffer = 0;
      this.performPlayerAttack(weaponDef.id);
    }

    // Walk into open exit door to descend (trigger Mysterious Merchant every 3rd cleared floor!)
    if (this.doorOpen) {
      const doorDist = Math.hypot(this.px - this.floor.exitDoorWorld.x, this.py - this.floor.exitDoorWorld.y);
      if (doorDist < 15) {
        this.sound.playDoorUnlock();
        const shouldOpenMerchant =
          this.floorNumber % 3 === 0 &&
          this.lastMerchantFloor !== this.floorNumber &&
          (this.gameMode === 'endless' || this.floorNumber < MAX_FLOORS);
        if (shouldOpenMerchant) {
          this.lastMerchantFloor = this.floorNumber;
          this.merchantOffers = generateMerchantOffers(this.floorNumber, this.pRelics);
          this.merchantOpen = true;
          this.keysHeld.clear();
          this.mouseDown = false;
          this.emitHud(true);
        } else {
          this.floorTransitionTimer = 0.45;
        }
      }
    }
  }

  private performPlayerAttack(weaponId: WeaponId): void {
    const w = WEAPONS[weaponId];
    const isMagic = w.id === 'wizard_staff' || w.id === 'frost_staff';
    this.pAttackCooldown = isMagic ? w.cooldown * this.pMagicCooldownMult : w.cooldown;
    this.pAttackAnim = Math.min(0.24, this.pAttackCooldown * 0.85);
    this.pAttackSwingDir = this.pAttackSwingDir === 1 ? -1 : 1;

    this.pSquashX = 1.18;
    this.pSquashY = 0.86;

    // Slight forward lunge for melee punch
    if (w.kind === 'melee') {
      this.pvx += Math.cos(this.pAimAngle) * 58;
      this.pvy += Math.sin(this.pAimAngle) * 58;
      this.sound.playSwing(w.id === 'battle_axe' || w.id === 'great_axe');

      const slashColor =
        w.id === 'flame_sword'
          ? '#feae34'
          : w.id === 'great_axe'
          ? '#ff706d'
          : '#f4f0e8';

      this.slashes.push({
        x: this.px,
        y: this.py,
        angle: this.pAimAngle,
        arcRad: w.arcRad,
        range: w.range,
        color: slashColor,
        life: 0.16,
        maxLife: 0.16,
        direction: this.pAttackSwingDir,
      });

      let hitSomething = false;
      let killedSomething = false;

      // Hit enemies inside arc
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        if (isPointInArc(this.px, this.py, this.pAimAngle, w.arcRad, w.range, e.x, e.y, e.radius)) {
          const { damage, isCrit } = calculateAttackDamage(
            Math.round(w.damage * this.getEffectiveDamageMult(w.id)),
            this.comboCount,
            Math.random()
          );
          const finalDmg = e.kind === 'crab' && Math.cos(this.pAimAngle) * e.facing < -0.25 ? Math.max(1, Math.round(damage * 0.72)) : damage;
          const kbDir = normalizeVec(e.x - this.px, e.y - this.py);
          const killed = this.damageEnemy(e, finalDmg, kbDir.x * w.knockback, kbDir.y * w.knockback, isCrit);
          hitSomething = true;
          if (killed) killedSomething = true;
        }
      }

      // Hit destructible props (barrels & crates)
      for (let i = this.floor.props.length - 1; i >= 0; i--) {
        const prop = this.floor.props[i];
        if (!prop.destructible) continue;
        if (isPointInArc(this.px, this.py, this.pAimAngle, w.arcRad, w.range, prop.x, prop.y, 7)) {
          this.damageProp(prop, i, w.damage);
          hitSomething = true;
        }
      }

      // Attacking a chest opens it or awakens a Mimic!
      for (const chest of this.floor.chests) {
        if (chest.opened) continue;
        if (isPointInArc(this.px, this.py, this.pAimAngle, w.arcRad, w.range, chest.x, chest.y, 8)) {
          this.openChest(chest);
          hitSomething = true;
        }
      }

      if (killedSomething) {
        this.hitstop = 0.055;
        this.trauma = Math.min(1, this.trauma + 0.42);
      } else if (hitSomething) {
        this.hitstop = 0.032;
        this.trauma = Math.min(1, this.trauma + 0.24);
      }
    } else {
      // Ranged magic bolt
      this.sound.playCast();
      const speed = w.projectileSpeed ?? 240;
      const spreadAngles = w.id === 'frost_staff' ? [-0.14, 0, 0.14] : [0];
      for (const offset of spreadAngles) {
        const a = this.pAimAngle + offset;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(a) * 10,
          y: this.py + Math.sin(a) * 10,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: 4,
          damage: w.id === 'frost_staff' ? Math.round(w.damage * 0.78) : w.damage,
          color: w.projectileColor ?? '#c77dff',
          coreColor: '#fff8fb',
          life: 1.15,
          maxLife: 1.15,
          knockback: w.knockback,
        });
      }
      // Subtle recoil
      this.pvx -= Math.cos(this.pAimAngle) * 32;
      this.pvy -= Math.sin(this.pAimAngle) * 32;
      this.spawnBurst(
        this.px + Math.cos(this.pAimAngle) * 9,
        this.py + Math.sin(this.pAimAngle) * 9,
        w.projectileColor ?? '#c77dff',
        5,
        35,
        20
      );
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    dmg: number,
    kbX: number,
    kbY: number,
    isCrit: boolean
  ): boolean {
    e.hp -= dmg;
    e.hitFlash = 0.08;
    e.vx += kbX;
    e.vy += kbY;
    e.squashX = 1.3;
    e.squashY = 0.74;

    this.comboCount++;
    if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
    this.comboTimer = COMBO_MAX_DURATION;

    if (isCrit) {
      this.addScore(15);
    }

    this.sound.playHit(isCrit);
    this.spawnFloater(
      e.x + (Math.random() - 0.5) * 6,
      e.y - e.radius - 4,
      isCrit ? `${dmg}!` : String(dmg),
      isCrit ? '#fee761' : '#fff8ec',
      isCrit
    );
    this.spawnBurst(
      e.x,
      e.y,
      isCrit ? '#fee761' : '#ff706d',
      isCrit ? 12 : 7,
      65,
      120
    );

    if (e.hp <= 0) {
      e.hp = 0;
      e.state = 'ko';
      e.koTimer = 0.34;
      e.hasToken = false;
      e.vz = 55;
      this.killsTotal++;
      if (e.kind === 'boss') this.pBossesDefeated++;

      // Vampiric relic heals 1 HP every 10 kills
      if (this.pRelics.includes('vampiric')) {
        this.pVampiricKills++;
        if (this.pVampiricKills >= 10) {
          this.pVampiricKills = 0;
          if (this.pHp < this.pMaxHp) {
            this.pHp++;
            this.spawnFloater(this.px, this.py - 12, '+۱ خون', '#ff706d', false);
          }
        }
      }

      // Chain Lightning relic arcs damage to a nearby living enemy
      if (this.pRelics.includes('chain_lightning')) {
        const arcTarget = this.enemies.find(
          (other) =>
            other.id !== e.id &&
            other.state !== 'ko' &&
            Math.hypot(other.x - e.x, other.y - e.y) < 76
        );
        if (arcTarget) {
          arcTarget.hp -= Math.max(4, Math.round(dmg * 0.45));
          arcTarget.hitFlash = 0.08;
          this.spawnBurst(arcTarget.x, arcTarget.y, '#6ab0ff', 7, 50, 60);
          if (arcTarget.hp <= 0) {
            arcTarget.hp = 1; // let next hit cleanly finish KO without infinite recursion
          }
        }
      }

      const def = ENEMY_DEFS[e.kind];
      const gain = calculateScoreGain(def.scoreValue, this.comboCount, this.floorNumber);
      this.addScore(gain);
      this.sound.playEnemyKo();
      this.spawnBurst(e.x, e.y, e.kind === 'slime' ? '#3ee09c' : '#feae34', 14, 78, 130);

      if (e.kind === 'mimic') {
        this.triggerBonusLabel('شکار درنده', 240, e.x, e.y - 16, '#fee761');
      } else {
        this.spawnFloater(e.x, e.y - 14, `+${this.toFaDigits(gain)}`, '#fee761', false);
      }

      // Check if this was the final enemy on the floor for a slow-mo finale!
      const remaining = this.enemies.filter((x) => x.state !== 'ko').length;
      if (remaining === 0 || e.kind === 'boss') {
        this.slowMoTimer = e.kind === 'boss' ? 0.58 : 0.34;
      }

      // Loot drops!
      const [minC, maxC] = def.coinDrop;
      const coinCount = minC + Math.floor(Math.random() * (maxC - minC + 1));
      for (let i = 0; i < Math.min(coinCount, 6); i++) {
        this.spawnPickup('coin', e.x, e.y, i === 0 && coinCount > 6 ? coinCount - 5 : 1);
      }
      if (e.kind === 'boss') {
        this.spawnPickup('heart', e.x - 8, e.y, 1);
        this.spawnPickup('heart', e.x + 8, e.y, 1);
        this.triggerBonusLabel('شکست غول‌آخر', 600, e.x, e.y - 22, '#fee761');
      } else if (Math.random() < 0.17) {
        this.spawnPickup('heart', e.x, e.y, 1);
      }
      return true;
    }
    return false;
  }

  private damageProp(prop: { id: number; x: number; y: number; hp: number; hitFlash: number; kind: string }, idx: number, dmg: number): void {
    prop.hp -= dmg;
    prop.hitFlash = 0.08;
    this.sound.playHit(false);
    this.spawnBurst(prop.x, prop.y, prop.kind === 'explosive_barrel' ? '#ff706d' : '#c9884f', 5, 45, 110);
    if (prop.hp <= 0) {
      const bx = prop.x;
      const by = prop.y;
      const isExplosive = prop.kind === 'explosive_barrel';
      this.floor.props.splice(idx, 1);

      if (isExplosive) {
        this.sound.playExplosion();
        this.trauma = Math.min(1, this.trauma + 0.65);
        this.hitstop = 0.05;
        this.spawnBurst(bx, by, '#feae34', 28, 125, 80);
        this.spawnBurst(bx, by, '#ff706d', 18, 95, 110);
        this.spawnFloater(bx, by - 12, 'بوم!', '#fee761', true);
        // AoE blast damages enemies heavily
        for (const e of this.enemies) {
          if (e.state === 'ko') continue;
          const d = Math.hypot(e.x - bx, e.y - by);
          if (d < 56) {
            const kb = normalizeVec(e.x - bx, e.y - by);
            this.damageEnemy(e, 65, kb.x * 260, kb.y * 260, true);
          }
        }
        // Warn/push player lightly if standing right on top of the explosive barrel
        if (Math.hypot(this.px - bx, this.py - by) < 34) {
          this.hurtPlayer(1, bx, by);
        }
      } else {
        this.sound.playBarrelBreak();
        this.spawnBurst(bx, by, '#8c5332', 14, 75, 150);
        this.addScore(15);
        const r = Math.random();
        if (r < 0.42) {
          this.spawnPickup('coin', bx, by, 1);
        } else if (r < 0.56) {
          this.spawnPickup('heart', bx, by, 1);
        } else if (r < 0.64) {
          this.spawnPickup('potion_blue', bx, by, 1);
        }
      }
    }
  }

  private tryInteractChests(): void {
    for (const chest of this.floor.chests) {
      if (chest.opened) continue;
      if (Math.hypot(chest.x - this.px, chest.y - this.py) < 26) {
        this.openChest(chest);
        return;
      }
    }
  }

  private openChest(chest: ChestEntity): void {
    if (chest.opened) return;
    chest.opened = true;

    if (chest.isMimic) {
      this.sound.playMimicSnap();
      this.trauma = Math.min(1, this.trauma + 0.45);
      const mimic = this.spawnEnemy('mimic', chest.x, chest.y);
      mimic.vz = 75;
      this.spawnBurst(chest.x, chest.y, '#ff706d', 16, 75, 130);
      this.spawnFloater(chest.x, chest.y - 14, 'تله! صندوق درنده!', '#ff706d', true);
      return;
    }

    this.pChestsOpened++;
    this.sound.playChestOpen();
    this.triggerBonusLabel('گنج', 120, chest.x, chest.y - 20, '#fee761');
    this.spawnBurst(chest.x, chest.y, '#fee761', 18, 72, 130);

    if (chest.reward === 'coin_bundle') {
      for (let i = 0; i < 6; i++) this.spawnPickup('coin', chest.x, chest.y, 2);
      this.spawnFloater(chest.x, chest.y - 12, 'گنج طلا!', '#fee761', true);
    } else if (chest.reward === 'potion_red') {
      this.spawnPickup('potion_red', chest.x, chest.y, 1);
      this.spawnFloater(chest.x, chest.y - 12, 'معجون جان!', '#ff706d', false);
    } else if (chest.reward === 'potion_blue') {
      this.spawnPickup('potion_blue', chest.x, chest.y, 1);
      this.spawnFloater(chest.x, chest.y - 12, 'معجون سپر!', '#6ab0ff', false);
    } else if (chest.reward === 'relic' && chest.relicId) {
      this.spawnPickup('relic', chest.x, chest.y, 1, undefined, chest.relicId);
      this.spawnFloater(chest.x, chest.y - 12, RELICS[chest.relicId].nameFa, RELICS[chest.relicId].color, true);
    } else if (chest.reward === 'weapon_upgrade') {
      const upgraded = getNextWeaponUpgrade(this.heroId, this.pWeapon);
      this.spawnPickup('weapon', chest.x, chest.y, 1, upgraded);
      this.spawnFloater(chest.x, chest.y - 12, WEAPONS[upgraded].nameFa, '#fee761', true);
    }
  }

  private spawnPickup(
    kind: PickupEntity['kind'],
    x: number,
    y: number,
    value: number,
    weaponId?: WeaponId,
    relicId?: RelicId
  ): void {
    const a = Math.random() * Math.PI * 2;
    const sp = 28 + Math.random() * 44;
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      z: 3,
      vz: 65 + Math.random() * 40,
      life: 16,
      value,
      weaponId,
      relicId,
    });
  }

  private hurtPlayer(amount: number, sourceX: number, sourceY: number): void {
    if (this.pInvuln > 0 || this.pendingGameOver) return;
    const res = applyPlayerDamage(this.pHp, this.pShield, amount);
    this.pHp = res.nextHp;
    this.pShield = res.nextShield;
    this.damageTaken += res.hpLost;
    if (res.hpLost > 0) this.floorDamageTaken += res.hpLost;
    this.pInvuln = 0.85;
    this.pHitFlash = 0.14;
    this.hitstop = 0.055;
    this.trauma = Math.min(1, this.trauma + 0.58);
    this.comboCount = 0;
    this.comboTimer = 0;

    const kb = normalizeVec(this.px - sourceX, this.py - sourceY);
    this.pvx = kb.x * 160;
    this.pvy = kb.y * 160;

    this.sound.playPlayerHurt();
    this.spawnBurst(this.px, this.py, '#e84537', 16, 85, 130);
    this.spawnFloater(
      this.px,
      this.py - 12,
      res.hpLost > 0 ? `-${res.hpLost}` : 'سپر!',
      res.hpLost > 0 ? '#ff706d' : '#6ab0ff',
      true
    );

    if (res.defeated) {
      this.pendingGameOver = true;
      this.defeatBeatTimer = 0.55;
      this.keysHeld.clear();
      this.mouseDown = false;
    }
    this.emitHud(true);
  }

  private updateEnemies(dt: number): void {
    const maxTokens = getMaxConcurrentAttackTokens(this.floorNumber);
    let activeTokens = countActiveAttackTokens(this.enemies);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const def = ENEMY_DEFS[e.kind];

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      const relax = 1 - Math.exp(-14 * dt);
      e.squashX += (1 - e.squashX) * relax;
      e.squashY += (1 - e.squashY) * relax;

      if (e.z > 0 || e.vz > 0) {
        e.z += e.vz * dt;
        e.vz -= 290 * dt;
        if (e.z <= 0) {
          e.z = 0;
          e.vz = 0;
          e.squashX = 1.2;
          e.squashY = 0.82;
        }
      }

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.vx *= Math.exp(-7 * dt);
        e.vy *= Math.exp(-7 * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy);
      const toPlayer = normalizeVec(dx, dy);

      if (e.cooldownTimer > 0) e.cooldownTimer -= dt;
      if (e.stateTimer > 0) e.stateTimer -= dt;

      // Boss phase transition at 50% HP
      if (e.kind === 'boss' && e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
        e.bossPhase = 2;
        this.sound.playDoorUnlock();
        this.trauma = Math.min(1, this.trauma + 0.5);
        this.spawnBurst(e.x, e.y, '#c77dff', 24, 90, 90);
        this.spawnFloater(e.x, e.y - 18, 'خشم ساحر!', '#c77dff', true);
        // Summon 2 fast bats
        this.spawnEnemy('bat', e.x - 24, e.y + 8);
        this.spawnEnemy('bat', e.x + 24, e.y + 8);
      }

      // Enemy AI state machine
      if (e.state === 'stunned') {
        e.vx *= Math.exp(-9 * dt);
        e.vy *= Math.exp(-9 * dt);
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.hasToken = false;
        }
      } else if (e.state === 'telegraph') {
        e.vx *= Math.exp(-12 * dt);
        e.vy *= Math.exp(-12 * dt);
        e.facing = e.aimX >= -0.05 ? 1 : -1;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          if (def.ai === 'leaper') {
            e.stateTimer = 0.34;
            e.vz = 92;
            e.vx = e.aimX * 135;
            e.vy = e.aimY * 135;
            e.squashX = 0.8;
            e.squashY = 1.24;
          } else if (def.ai === 'dasher') {
            e.stateTimer = 0.28;
            e.vx = e.aimX * 175;
            e.vy = e.aimY * 175;
          } else if (def.ai === 'charger') {
            e.stateTimer = 0.55;
            e.vx = e.aimX * 210;
            e.vy = e.aimY * 210;
            this.sound.playSwing(true);
          } else if (def.ai === 'kiter') {
            // Fire ectoplasm orb
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: e.aimX * 112,
              vy: e.aimY * 112,
              radius: 4.2,
              damage: def.damage,
              color: '#3ee09c',
              coreColor: '#eafff6',
              life: 2.2,
              maxLife: 2.2,
              knockback: 90,
            });
            e.state = 'recover';
            e.stateTimer = 0.45;
            e.cooldownTimer = def.cooldown;
            e.hasToken = false;
          } else if (def.ai === 'boss') {
            const count = e.bossPhase === 2 ? 7 : 5;
            const spread = e.bossPhase === 2 ? 0.22 : 0.26;
            const baseAngle = Math.atan2(e.aimY, e.aimX);
            for (let k = 0; k < count; k++) {
              const a = baseAngle + (k - (count - 1) / 2) * spread;
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: false,
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * (e.bossPhase === 2 ? 128 : 108),
                vy: Math.sin(a) * (e.bossPhase === 2 ? 128 : 108),
                radius: 4.5,
                damage: 1,
                color: e.bossPhase === 2 ? '#ff706d' : '#c77dff',
                coreColor: '#fff8fb',
                life: 2.6,
                maxLife: 2.6,
                knockback: 110,
              });
            }
            this.sound.playCast();
            this.spawnBurst(e.x, e.y, '#c77dff', 12, 65, 30);
            e.state = 'recover';
            e.stateTimer = 0.5;
            e.cooldownTimer = e.bossPhase === 2 ? 1.25 : def.cooldown;
            e.hasToken = false;
          } else {
            // swarmer / crab / mimic quick lunge
            e.stateTimer = 0.24;
            e.vx = e.aimX * 145;
            e.vy = e.aimY * 145;
            e.vz = 36;
          }
        }
      } else if (e.state === 'attack') {
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.32;
          e.cooldownTimer = def.cooldown;
          e.hasToken = false;
        }
      } else if (e.state === 'recover') {
        e.vx *= Math.exp(-8 * dt);
        e.vy *= Math.exp(-8 * dt);
        if (e.stateTimer <= 0) {
          e.state = 'chase';
        }
      } else {
        // CHASE policy tailored per enemy archetype!
        e.facing = toPlayer.x >= -0.05 ? 1 : -1;
        let moveX = toPlayer.x;
        let moveY = toPlayer.y;

        if (def.ai === 'kiter' || def.ai === 'boss') {
          if (dist < 62) {
            moveX = -toPlayer.x;
            moveY = -toPlayer.y;
          } else if (dist < 105) {
            // Orbit smoothly
            moveX = -toPlayer.y;
            moveY = toPlayer.x;
          }
        } else if (def.ai === 'swarmer') {
          const zig = Math.sin(this.worldTime * 7 + e.id) * 0.48;
          moveX = toPlayer.x - toPlayer.y * zig;
          moveY = toPlayer.y + toPlayer.x * zig;
        } else if (def.ai === 'crab') {
          const strafe = Math.sin(this.worldTime * 3.5 + e.id) * 0.72;
          moveX = toPlayer.x * 0.65 - toPlayer.y * strafe;
          moveY = toPlayer.y * 0.65 + toPlayer.x * strafe;
        } else if (def.ai === 'dasher') {
          const orbit = Math.cos(this.worldTime * 2.5 + e.id) * 0.55;
          moveX = toPlayer.x * 0.75 - toPlayer.y * orbit;
          moveY = toPlayer.y * 0.75 + toPlayer.x * orbit;
        }

        const nm = normalizeVec(moveX, moveY);
        const dailySpeedBoost = this.dailyInfo?.modifier === 'fast_enemies' ? 1.25 : 1;
        const speedMult = (e.kind === 'boss' && e.bossPhase === 2 ? 1.25 : 1) * dailySpeedBoost;
        const accel = 1 - Math.exp(-8 * dt);
        e.vx += (nm.x * def.speed * speedMult - e.vx) * accel;
        e.vy += (nm.y * def.speed * speedMult - e.vy) * accel;

        // Try acquiring attack token to telegraph!
        if (
          e.cooldownTimer <= 0 &&
          dist <= def.range &&
          (e.kind === 'boss' || activeTokens < maxTokens)
        ) {
          e.hasToken = e.kind !== 'boss';
          if (e.hasToken) activeTokens++;
          e.state = 'telegraph';
          e.stateTimer = e.kind === 'boss' && e.bossPhase === 2 ? def.telegraphTime * 0.78 : def.telegraphTime;
          e.aimX = toPlayer.x;
          e.aimY = toPlayer.y;
          e.squashX = 1.22;
          e.squashY = 0.8;
          this.sound.playTelegraph();
        }
      }

      // Soft separation between enemies so crowds stay readable
      for (let j = i - 1; j >= 0; j--) {
        const other = this.enemies[j];
        if (other.state === 'ko') continue;
        const sep = resolveCircleSeparation(e.x, e.y, e.radius + 1, other.x, other.y, other.radius + 1);
        if (sep.collided) {
          e.x += sep.pushX * 0.4;
          e.y += sep.pushY * 0.4;
          other.x -= sep.pushX * 0.4;
          other.y -= sep.pushY * 0.4;
        }
      }

      // Integrate position & collide (ghost phases through props!)
      let nx = e.x + e.vx * dt;
      let ny = e.y + e.vy * dt;
      const tileRes = resolveTileCollision(this.floor, nx, ny, e.radius);
      nx = tileRes.x;
      ny = tileRes.y;

      if (tileRes.hitWall && e.state === 'attack' && def.ai === 'charger') {
        // Cyclops bonks the wall and gets stunned!
        e.state = 'stunned';
        e.stateTimer = 0.95;
        e.hasToken = false;
        e.vx = -e.aimX * 45;
        e.vy = -e.aimY * 45;
        this.trauma = Math.min(1, this.trauma + 0.35);
        this.spawnBurst(nx, ny, '#c0cbdc', 10, 60, 120);
        this.spawnFloater(nx, ny - 10, 'گیج!', '#fee761', false);
      }

      if (e.kind !== 'ghost' && e.kind !== 'bat') {
        for (const prop of this.floor.props) {
          if (!prop.solid) continue;
          const sep = resolveCircleSeparation(nx, ny, e.radius, prop.x, prop.y, 6);
          if (sep.collided) {
            nx += sep.pushX;
            ny += sep.pushY;
          }
        }
      }

      const moved = Math.hypot(nx - e.x, ny - e.y);
      e.x = nx;
      e.y = ny;
      e.gaitPhase += moved * 0.38 + dt * 2.2;

      // Contact damage with player
      if (Math.hypot(e.x - this.px, e.y - this.py) < e.radius + 5.2) {
        this.hurtPlayer(def.damage, e.x, e.y);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Wall collision
      const tx = Math.floor(pr.x / WORLD_TILE);
      const ty = Math.floor(pr.y / WORLD_TILE);
      if (tx < 0 || ty < 0 || tx >= this.floor.width || ty >= this.floor.height) {
        this.projectiles.splice(i, 1);
        continue;
      }
      const hitTile = this.floor.tiles[ty * this.floor.width + tx];
      if (hitTile !== 'pit' && isSolidTile(hitTile)) {
        this.spawnBurst(pr.x, pr.y, pr.color, 5, 42, 40);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let hit = false;
        for (const e of this.enemies) {
          if (e.state === 'ko') continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.radius + pr.radius) {
            const { damage, isCrit } = calculateAttackDamage(
              Math.round(pr.damage * this.getEffectiveDamageMult(this.pWeapon)),
              this.comboCount,
              Math.random()
            );
            const kb = normalizeVec(pr.vx, pr.vy);
            const killed = this.damageEnemy(e, damage, kb.x * pr.knockback, kb.y * pr.knockback, isCrit);
            if (killed) this.hitstop = 0.03;
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (let j = this.floor.props.length - 1; j >= 0; j--) {
            const prop = this.floor.props[j];
            if (!prop.solid) continue;
            if (Math.hypot(prop.x - pr.x, prop.y - pr.y) < 7 + pr.radius) {
              if (prop.destructible) {
                this.damageProp(prop, j, pr.damage);
              } else {
                this.spawnBurst(pr.x, pr.y, pr.color, 4, 30, 30);
              }
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const chest of this.floor.chests) {
            if (chest.opened) continue;
            if (Math.hypot(chest.x - pr.x, chest.y - pr.y) < 8 + pr.radius) {
              this.openChest(chest);
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (Math.hypot(this.px - pr.x, this.py - pr.y) < 5.2 + pr.radius) {
          this.hurtPlayer(pr.damage, pr.x, pr.y);
          this.spawnBurst(pr.x, pr.y, pr.color, 6, 48, 30);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      if (pk.z > 0 || pk.vz > 0) {
        pk.z += pk.vz * dt;
        pk.vz -= 280 * dt;
        if (pk.z <= 0) {
          pk.z = 0;
          pk.vz = -pk.vz * 0.3;
          if (Math.abs(pk.vz) < 12) pk.vz = 0;
        }
      }

      pk.vx *= Math.exp(-5.5 * dt);
      pk.vy *= Math.exp(-5.5 * dt);

      // Gentle magnetic pull when close
      const dx = this.px - pk.x;
      const dy = this.py - pk.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30 && pk.kind === 'coin') {
        const pull = normalizeVec(dx, dy);
        pk.vx += pull.x * 260 * dt;
        pk.vy += pull.y * 260 * dt;
      }

      const res = resolveTileCollision(this.floor, pk.x + pk.vx * dt, pk.y + pk.vy * dt, 3);
      pk.x = res.x;
      pk.y = res.y;

      if (dist < 11) {
        if (pk.kind === 'coin') {
          const gained = Math.max(1, Math.round(pk.value * this.pCoinMult));
          this.pCoins += gained;
          this.score += gained * 15;
          this.sound.playCoin();
          this.spawnBurst(pk.x, pk.y, '#fee761', 4, 30, 60);
        } else if (pk.kind === 'heart') {
          if (this.pHp < this.pMaxHp) {
            this.pHp = Math.min(this.pMaxHp, this.pHp + 1);
            this.sound.playPotion();
            this.spawnFloater(pk.x, pk.y - 8, '+۱ جان', '#52e3a4', false);
          } else {
            this.score += 35;
            this.sound.playCoin();
          }
        } else if (pk.kind === 'potion_red') {
          this.pPotions = Math.min(5, this.pPotions + 1);
          this.sound.playPotion();
          this.spawnFloater(pk.x, pk.y - 8, '+۱ معجون', '#ff706d', false);
        } else if (pk.kind === 'potion_blue') {
          this.pShield = Math.min(3, this.pShield + 1);
          this.sound.playPotion();
          this.spawnFloater(pk.x, pk.y - 8, '+۱ سپر', '#6ab0ff', false);
        } else if (pk.kind === 'weapon' && pk.weaponId) {
          this.pWeapon = pk.weaponId;
          this.sound.playChestOpen();
          this.spawnFloater(pk.x, pk.y - 10, `سلاح جدید: ${WEAPONS[pk.weaponId].nameFa}`, '#fee761', true);
        } else if (pk.kind === 'relic' && pk.relicId) {
          this.grantRelic(pk.relicId);
        }
        this.saveBestScore();
        this.pickups.splice(i, 1);
        this.emitHud(true);
      }
    }
  }

  private updateTraps(_dt: number): void {
    for (const trap of this.floor.traps) {
      const t = (this.worldTime + trap.phaseOffset) % trap.period;
      if (t < trap.period * 0.52) trap.state = 'idle';
      else if (t < trap.period * 0.72) trap.state = 'warn';
      else trap.state = 'active';

      if (trap.state === 'active') {
        if (Math.hypot(this.px - trap.x, this.py - trap.y) < 8.5 && this.pDashTimer <= 0) {
          this.hurtPlayer(1, trap.x, trap.y);
        }
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.kind === 'ghost' || e.kind === 'bat') continue;
          if (e.hitFlash <= 0 && Math.hypot(e.x - trap.x, e.y - trap.y) < 9.5) {
            this.damageEnemy(e, 14, 0, 0, false);
          }
        }
      }
    }
  }

  private updateChests(dt: number): void {
    for (const c of this.floor.chests) {
      if (!c.opened && c.isMimic) {
        c.shiverPhase += dt * 11;
      }
      // Also auto-open non-mimic chest when player walks right next to it
      if (!c.opened && Math.hypot(c.x - this.px, c.y - this.py) < 14) {
        this.openChest(c);
      }
    }
  }

  private updateSlashes(dt: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
  }

  private updateFloaters(dt: number): void {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= Math.exp(-3.5 * dt);
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
  }

  private updateDashGhosts(dt: number): void {
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].life -= dt;
      if (this.dashGhosts[i].life <= 0) this.dashGhosts.splice(i, 1);
    }
  }

  private updateAmbientParticles(dt: number): void {
    // Occasional gentle sparks from banners & water mist from emerald fountains
    if (Math.random() < dt * 7) {
      const t = this.floor.torchPositions[Math.floor(Math.random() * this.floor.torchPositions.length)];
      if (t) {
        this.spawnSingleParticle(
          t.x + (Math.random() - 0.5) * 6,
          t.y + (Math.random() - 0.5) * 4,
          (Math.random() - 0.5) * 10,
          -14 - Math.random() * 14,
          2,
          10,
          1.4,
          t.color,
          0.5 + Math.random() * 0.4,
          0
        );
      }
    }
    // Warm floating dungeon dust motes drifting across the camera view
    if (Math.random() < dt * 4.5) {
      const halfW = this.viewW / (2 * this.zoom);
      const halfH = this.viewH / (2 * this.zoom);
      this.spawnSingleParticle(
        this.camX + (Math.random() * 2 - 1) * halfW,
        this.camY + (Math.random() * 2 - 1) * halfH,
        (Math.random() - 0.5) * 6,
        -4 - Math.random() * 6,
        4,
        0,
        1.1,
        '#fee761',
        1.6 + Math.random() * 1.4,
        0
      );
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3 * dt);
      p.vy *= Math.exp(-3 * dt);
      p.z += p.vz * dt;
      p.vz -= p.gravity * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz *= -0.25;
      }
    }
  }

  private updateFloorProgress(): void {
    if (this.doorOpen) return;
    const alive = this.enemies.filter((e) => e.state !== 'ko').length;
    if (shouldUnlockExitDoor(alive)) {
      this.doorOpen = true;
      this.floorsCleared = Math.max(this.floorsCleared, this.floorNumber);
      const { tx, ty } = this.floor.exitDoorTile;
      this.floor.tiles[ty * this.floor.width + tx] = 'wall_door_open_l';
      this.floor.tiles[ty * this.floor.width + tx + 1] = 'wall_door_open_r';
      this.sound.playDoorUnlock();
      this.trauma = Math.min(1, this.trauma + 0.32);
      this.spawnBurst(this.floor.exitDoorWorld.x, this.floor.exitDoorWorld.y, '#fee761', 20, 68, 90);

      // Award skill-based floor clear bonuses!
      const openedChests = this.floor.chests.filter((c) => c.opened).length;
      const bonus = calculateFloorClearBonuses({
        floorNumber: this.floorNumber,
        floorElapsedSeconds: this.floorElapsedSeconds,
        floorDamageTaken: this.floorDamageTaken,
        openedChests,
        totalChests: this.floor.chests.length,
      });
      this.addScore(bonus.total);
      const floorCoins = Math.round((12 + this.floorNumber * 5) * this.pCoinMult);
      this.pCoins += floorCoins;
      if (bonus.noDamageBonus > 0) {
        this.perfectFloors++;
        this.showBanner(`پاک‌سازی بدون آسیب! +${this.toFaDigits(bonus.total)} امتیاز`, 3.2);
        this.lastBonusLabel = `بدون آسیب +${this.toFaDigits(bonus.noDamageBonus)}`;
        this.lastBonusTimer = 2.8;
      } else if (this.floorNumber === MAX_FLOORS) {
        this.showBanner(`خدایگان دژ سایه‌ها شکست خورد! +${this.toFaDigits(bonus.total)} امتیاز`, 3.8);
      } else if (this.floorNumber === 25) {
        this.showBanner('امپراتور خاکستر شکست خورد! دروازه ابدیت باز شد', 3.4);
      } else if (this.floorNumber === 20) {
        this.showBanner('پادشاه ابدی سایه‌ها شکست خورد! مسیر تالار نهایی باز شد', 3.4);
      } else if (this.floorNumber === 15) {
        this.showBanner('فرمانده دژ سیاه شکست خورد! مسیر عمق دژ باز شد', 3.4);
      } else if (this.floorNumber === 10) {
        this.showBanner('ارباب سایه‌ها شکست خورد! مسیر سرداب‌های کهن باز شد', 3.4);
      } else if (this.floorNumber === 5) {
        this.showBanner('ساحر کهن شکست خورد! مسیر دژ عمیق باز شد', 3.4);
      } else {
        this.showBanner(`دروازه باز شد! +${this.toFaDigits(bonus.total)} امتیاز`, 3.0);
      }
      this.emitHud(true);
    }
  }

  private spawnSingleParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    z: number,
    vz: number,
    size: number,
    color: string,
    maxLife: number,
    gravity = 160
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.z = z;
    p.vz = vz;
    p.size = size;
    p.color = color;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.gravity = gravity;
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
    gravity = 150
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.85);
      this.spawnSingleParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        2,
        25 + Math.random() * 48,
        1.5 + Math.random() * 1.4,
        color,
        0.22 + Math.random() * 0.25,
        gravity
      );
    }
  }

  private spawnFloater(x: number, y: number, text: string, color: string, isCrit: boolean): void {
    this.floaters.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      isCrit,
    });
  }

  private toFaDigits(n: number): string {
    return Math.round(n)
      .toString()
      .replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  }

  private emitHud(force: boolean): void {
    const alive = this.enemies.filter((e) => e.state !== 'ko').length;
    const boss = this.enemies.find((e) => e.kind === 'boss' && e.state !== 'ko');
    const heroDef = HEROES[this.heroId];
    const dashRatio = Math.max(0, Math.min(1, 1 - this.pDashCooldown / heroDef.dashCooldown));

    const comboMult = getComboMultiplier(this.comboCount);
    const comboRatio = this.comboCount > 0 ? Math.max(0, Math.min(1, this.comboTimer / COMBO_MAX_DURATION)) : 0;
    const currentRank = calculateRunRank({
      score: Math.round(this.score),
      victory: this.phase === 'victory',
      floorsCleared: this.floorsCleared,
      maxFloors: MAX_FLOORS,
      damageTaken: this.damageTaken,
    });

    const skillRatio = Math.max(0, Math.min(1, 1 - this.pSkillCooldown / heroDef.skillCooldown));
    const key = [
      this.phase,
      this.gameMode,
      this.heroId,
      this.pHp,
      this.pMaxHp,
      this.pShield,
      this.pPotions,
      this.pCoins,
      Math.round(this.score),
      Math.round(this.bestScore),
      this.isNewRecord ? 1 : 0,
      this.floorNumber,
      alive,
      this.doorOpen ? 1 : 0,
      this.pWeapon,
      Math.round(dashRatio * 10),
      Math.round(skillRatio * 10),
      this.pRelics.join(','),
      this.merchantOpen ? 1 : 0,
      this.merchantOffers.filter((o) => o.bought).length,
      this.sound.isMuted() ? 1 : 0,
      boss ? boss.hp : 0,
      this.comboCount,
      Math.round(comboRatio * 10),
      this.lastBonusLabel ?? '',
      this.bannerMessage ?? '',
    ].join('|');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.onHudUpdate({
      phase: this.phase,
      gameMode: this.gameMode,
      dailyModifierLabel: this.dailyInfo ? this.dailyInfo.titleFa : null,
      heroId: this.heroId,
      hp: this.pHp,
      maxHp: this.pMaxHp,
      shield: this.pShield,
      potions: this.pPotions,
      coins: this.pCoins,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      isNewRecord: this.isNewRecord,
      rank: currentRank,
      floor: this.floorNumber,
      maxFloors: this.gameMode === 'endless' ? 999 : MAX_FLOORS,
      floorThemeFa: this.floor.themeNameFa,
      enemiesRemaining: alive,
      doorOpen: this.doorOpen,
      weaponId: this.pWeapon,
      weaponNameFa: WEAPONS[this.pWeapon].nameFa,
      dashReadyRatio: dashRatio,
      skillNameFa: heroDef.skillNameFa,
      skillReadyRatio: skillRatio,
      relics: [...this.pRelics],
      merchantOpen: this.merchantOpen,
      merchantOffers: this.merchantOffers.map((o) => ({ ...o })),
      muted: this.sound.isMuted(),
      bossNameFa: boss
        ? this.floorNumber >= 30
          ? 'خدایگان دژ سایه‌ها'
          : this.floorNumber >= 25
          ? 'امپراتور خاکستر'
          : this.floorNumber >= 20
          ? 'پادشاه ابدی سایه‌ها'
          : this.floorNumber >= 15
          ? 'فرمانده دژ سیاه'
          : this.floorNumber >= 10
          ? 'ارباب سایه‌ها'
          : 'ساحر تاریک کهن'
        : null,
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      comboCount: this.comboCount,
      comboMultiplier: comboMult,
      comboRatio,
      maxCombo: this.maxCombo,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      killsTotal: this.killsTotal,
      damageTaken: this.damageTaken,
      perfectFloors: this.perfectFloors,
      perfectDodges: this.perfectDodges,
      lastBonusLabel: this.lastBonusLabel,
      bannerMessage: this.bannerMessage,
      topScores: this.topScores,
    });
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // Atmospheric cavern backdrop matched to floor biome style
    const backdropColors = {
      sand: '#3f2631',
      crypt: '#231f38',
      mine: '#34201c',
      citadel: '#20263b',
      abyss: '#2d1523',
    };
    ctx.fillStyle = backdropColors[this.floor.floorStyle] ?? '#3f2631';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Camera trauma shake
    const shakePow = this.trauma * this.trauma;
    const shakeX = (Math.random() * 2 - 1) * shakePow * 7;
    const shakeY = (Math.random() * 2 - 1) * shakePow * 7;

    const snapCamX = Math.round(this.camX * this.zoom) / this.zoom;
    const snapCamY = Math.round(this.camY * this.zoom) / this.zoom;

    ctx.save();
    ctx.translate(
      Math.round(this.viewW * 0.5 + shakeX),
      Math.round(this.viewH * 0.5 + shakeY)
    );
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-snapCamX, -snapCamY);

    this.drawFloorTiles(ctx);
    this.drawTraps(ctx);
    this.drawTelegraphs(ctx);
    this.drawShadows(ctx);
    this.drawDepthSortedWorld(ctx);
    this.drawSlashes(ctx);
    this.drawProjectiles(ctx);
    this.drawParticles(ctx);
    this.drawLightingPools(ctx);
    this.drawExitIndicator(ctx);
    this.drawFloaters(ctx);

    ctx.restore();

    // Subtle atmospheric screen vignette (and low-HP warning pulse!)
    this.drawScreenVignette(ctx);

    // Compact live minimap rendered right on canvas during gameplay
    if (this.phase === 'playing') {
      this.drawMinimap(ctx);
      if (this.mouseMoved && !this.touchMode) {
        this.drawReticle(ctx);
      }
    }

    // Brief dark transition pulse between floors
    if (this.floorTransitionTimer > 0) {
      const alpha = Math.min(1, (0.45 - this.floorTransitionTimer) / 0.25);
      ctx.fillStyle = `rgba(38, 43, 68, ${alpha})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawReticle(ctx: CanvasRenderingContext2D): void {
    const rect = this.canvas.getBoundingClientRect();
    const x = this.mouseScreenX - rect.left;
    const y = this.mouseScreenY - rect.top;
    if (x < 0 || y < 0 || x > this.viewW || y > this.viewH) return;

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.strokeStyle = '#3f2631';
    ctx.lineWidth = 4;
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.strokeStyle = '#fee761';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, -3);
    ctx.moveTo(0, 3);
    ctx.lineTo(0, 8);
    ctx.moveTo(-8, 0);
    ctx.lineTo(-3, 0);
    ctx.moveTo(3, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.fillStyle = '#feae34';
    ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.restore();
  }

  private drawFloorTiles(ctx: CanvasRenderingContext2D): void {
    const f = this.floor;
    const halfW = this.viewW / (2 * this.zoom) + WORLD_TILE * 2;
    const halfH = this.viewH / (2 * this.zoom) + WORLD_TILE * 2;
    const startX = Math.floor((this.camX - halfW) / WORLD_TILE);
    const endX = Math.ceil((this.camX + halfW) / WORLD_TILE);
    const startY = Math.floor((this.camY - halfH) / WORLD_TILE);
    const endY = Math.ceil((this.camY + halfH) / WORLD_TILE);

    const floorTintMap = {
      sand: null,
      crypt: 'rgba(104, 124, 198, 0.22)',
      mine: 'rgba(128, 70, 38, 0.2)',
      citadel: 'rgba(72, 118, 172, 0.2)',
      abyss: 'rgba(148, 34, 70, 0.24)',
    } as const;
    const biomeTint = floorTintMap[f.floorStyle];

    const OUT = '#3f2631';
    const HI = '#c0cbdc';
    const MID = '#8b9bb4';
    const DK = '#52607c';

    const getTileSafe = (tx: number, ty: number) => {
      if (tx < 0 || tx >= f.width || ty < 0 || ty >= f.height) return 'earth';
      return f.tiles[ty * f.width + tx];
    };
    const isWallFaceTile = (t: string) =>
      t === 'wall' ||
      t === 'wall_banner' ||
      t === 'wall_grate' ||
      t === 'wall_fountain_mid' ||
      t === 'wall_door_closed_l' ||
      t === 'wall_door_closed_r' ||
      t === 'wall_door_open_l' ||
      t === 'wall_door_open_r';
    const isRoomOpenTile = (t: string) =>
      t !== 'earth' && t !== 'void' && !isWallFaceTile(t) && t !== 'wall_fountain_top';
    const isRailTile = (t: string) => t.startsWith('rail_');

    // Precompute which rows/cols hold bottom/right rail loop corners for directional alignment
    const botRailRows = new Set<number>();
    const rightRailCols = new Set<number>();
    for (let ry = 0; ry < f.height; ry++) {
      for (let rx = 0; rx < f.width; rx++) {
        const rt = f.tiles[ry * f.width + rx];
        if (rt === 'rail_bl' || rt === 'rail_br') botRailRows.add(ry);
        if (rt === 'rail_tr' || rt === 'rail_br') rightRailCols.add(rx);
      }
    }

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const inBounds = x >= 0 && x < f.width && y >= 0 && y < f.height;
        const tile = inBounds ? f.tiles[y * f.width + x] : 'earth';
        const px = x * WORLD_TILE;
        const py = y * WORLD_TILE;
        // Full 32-bit avalanche mix prevents diagonal banding on large monitors
        let hash = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
        hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
        hash = (hash ^ (hash >>> 16)) >>> 0;
        let isWalkableSurface = false;

        if (tile === 'floor') {
          isWalkableSurface = true;
          ctx.fillStyle = '#eaa56c';
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
          const coord = FLOOR_VARIANTS[hash % FLOOR_VARIANTS.length];
          drawTileSprite(ctx, this.sheet, coord, px, py);
        } else if (tile === 'earth') {
          ctx.fillStyle = '#763b36';
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
          const coord = EARTH_VARIANTS[hash % EARTH_VARIANTS.length];
          drawTileSprite(ctx, this.sheet, coord, px, py);

          // Check surrounding room geometry for 8-way stone parapet walls & door arches
          const sTile = getTileSafe(x, y + 1);
          const sWallFace = isWallFaceTile(sTile);
          const nOpen = isRoomOpenTile(getTileSafe(x, y - 1));
          const sOpen = isRoomOpenTile(sTile);
          const eOpen = isRoomOpenTile(getTileSafe(x + 1, y));
          const wOpen = isRoomOpenTile(getTileSafe(x - 1, y));
          const neOpen = isRoomOpenTile(getTileSafe(x + 1, y - 1));
          const nwOpen = isRoomOpenTile(getTileSafe(x - 1, y - 1));
          const seOpen = isRoomOpenTile(getTileSafe(x + 1, y + 1));
          const swOpen = isRoomOpenTile(getTileSafe(x - 1, y + 1));

          if (sTile === 'wall_door_closed_l' || sTile === 'wall_door_open_l') {
            drawTileSprite(ctx, this.sheet, DOOR_ARCH_SPRITES.left, px, py);
          } else if (sTile === 'wall_door_closed_r' || sTile === 'wall_door_open_r') {
            drawTileSprite(ctx, this.sheet, DOOR_ARCH_SPRITES.right, px, py);
          } else if (nOpen || sOpen || eOpen || wOpen || sWallFace || neOpen || nwOpen || seOpen || swOpen) {
            const capSouth = sWallFace || sOpen;
            const capNE = neOpen && !nOpen && !eOpen;
            const capNW = nwOpen && !nOpen && !wOpen;
            const capSE = seOpen && !capSouth && !eOpen;
            const capSW = swOpen && !capSouth && !wOpen;

            // Pass 1: crisp outer dark stone outline (#3f2631) so all corners fuse seamlessly
            ctx.fillStyle = OUT;
            if (capSouth) ctx.fillRect(px, py + 11, WORLD_TILE, 5);
            if (nOpen) ctx.fillRect(px, py, WORLD_TILE, 5);
            if (eOpen) ctx.fillRect(px + 11, py, 5, WORLD_TILE);
            if (wOpen) ctx.fillRect(px, py, 5, WORLD_TILE);
            if (capNE) ctx.fillRect(px + 11, py, 5, 5);
            if (capNW) ctx.fillRect(px, py, 5, 5);
            if (capSE) ctx.fillRect(px + 11, py + 11, 5, 5);
            if (capSW) ctx.fillRect(px, py + 11, 5, 5);

            // Subtle drop lip under south wall rim
            if (nOpen) {
              ctx.fillStyle = 'rgba(38, 22, 30, 0.34)';
              ctx.fillRect(px, py + 5, WORLD_TILE, 1.5);
            }

            // Pass 2: inner stone bevel (#c0cbdc highlight / #8b9bb4 depth) fused across joints
            if (capSouth) {
              ctx.fillStyle = HI;
              ctx.fillRect(px, py + 12, WORLD_TILE, 2);
              ctx.fillStyle = MID;
              ctx.fillRect(px, py + 14, WORLD_TILE, 2);
              // Keep vertical side outline cleanly sealed at non-continuing edges
              if (!isWallFaceTile(getTileSafe(x - 1, y + 1)) && !isRoomOpenTile(getTileSafe(x - 1, y + 1)) && !wOpen) {
                ctx.fillStyle = OUT;
                ctx.fillRect(px, py + 11, 1, 5);
              }
              if (!isWallFaceTile(getTileSafe(x + 1, y + 1)) && !isRoomOpenTile(getTileSafe(x + 1, y + 1)) && !eOpen) {
                ctx.fillStyle = OUT;
                ctx.fillRect(px + 15, py + 11, 1, 5);
              }
            }
            if (nOpen) {
              ctx.fillStyle = HI;
              ctx.fillRect(px, py + 1, WORLD_TILE, 2);
              ctx.fillStyle = MID;
              ctx.fillRect(px, py + 3, WORLD_TILE, 1);
            }
            if (eOpen) {
              ctx.fillStyle = HI;
              ctx.fillRect(px + 12, py, 2, WORLD_TILE);
              ctx.fillStyle = MID;
              ctx.fillRect(px + 14, py, 1, WORLD_TILE);
            }
            if (wOpen) {
              ctx.fillStyle = MID;
              ctx.fillRect(px + 1, py, 1, WORLD_TILE);
              ctx.fillStyle = HI;
              ctx.fillRect(px + 2, py, 2, WORLD_TILE);
            }
            // Diagonal bevel dots
            ctx.fillStyle = HI;
            if (capNE) ctx.fillRect(px + 12, py + 1, 3, 3);
            if (capNW) ctx.fillRect(px + 1, py + 1, 3, 3);
            if (capSE) ctx.fillRect(px + 12, py + 12, 3, 3);
            if (capSW) ctx.fillRect(px + 1, py + 12, 3, 3);
            // Smooth T/L joint fills where roof cap meets side wall
            if (capSouth && eOpen) {
              ctx.fillStyle = HI;
              ctx.fillRect(px + 12, py + 12, 2, 4);
              ctx.fillStyle = MID;
              ctx.fillRect(px + 14, py + 12, 1, 4);
            }
            if (capSouth && wOpen) {
              ctx.fillStyle = HI;
              ctx.fillRect(px + 2, py + 12, 2, 4);
              ctx.fillStyle = MID;
              ctx.fillRect(px + 1, py + 12, 1, 4);
            }
            if (nOpen && eOpen) {
              ctx.fillStyle = HI;
              ctx.fillRect(px + 12, py + 1, 2, 3);
            }
            if (nOpen && wOpen) {
              ctx.fillStyle = HI;
              ctx.fillRect(px + 2, py + 1, 2, 3);
            }
            // Clean mortar seam lines every 16px on straight parapet walls
            ctx.fillStyle = 'rgba(63, 38, 49, 0.28)';
            if (nOpen && (x & 1) === 0) ctx.fillRect(px + 8, py + 1, 1, 3);
            if (capSouth && (x & 1) === 0) ctx.fillRect(px + 8, py + 12, 1, 3);
            if (eOpen && (y & 1) === 0) ctx.fillRect(px + 12, py + 8, 3, 1);
            if (wOpen && (y & 1) === 0) ctx.fillRect(px + 1, py + 8, 3, 1);
          }
        } else if (tile === 'wall') {
          const leftWall = isWallFaceTile(getTileSafe(x - 1, y));
          const rightWall = isWallFaceTile(getTileSafe(x + 1, y));
          const wallSprite =
            !leftWall && !rightWall
              ? WALL_RUN_SPRITES.single
              : !leftWall
              ? WALL_RUN_SPRITES.left
              : !rightWall
              ? WALL_RUN_SPRITES.right
              : (x & 1) === 0
              ? WALL_RUN_SPRITES.midA
              : WALL_RUN_SPRITES.midB;
          drawTileSprite(ctx, this.sheet, wallSprite, px, py);
          // Blend vertical stone side cap smoothly when flanking room floor
          if (isRoomOpenTile(getTileSafe(x - 1, y))) {
            ctx.fillStyle = OUT;
            ctx.fillRect(px, py, 1, WORLD_TILE);
            ctx.fillStyle = HI;
            ctx.fillRect(px + 1, py, 1, WORLD_TILE);
          }
          if (isRoomOpenTile(getTileSafe(x + 1, y))) {
            ctx.fillStyle = OUT;
            ctx.fillRect(px + 15, py, 1, WORLD_TILE);
            ctx.fillStyle = HI;
            ctx.fillRect(px + 14, py, 1, WORLD_TILE);
          }
        } else if (tile === 'wall_fountain_top') {
          ctx.fillStyle = '#763b36';
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
          if (isWallFaceTile(getTileSafe(x - 1, y + 1)) || isWallFaceTile(getTileSafe(x + 1, y + 1))) {
            ctx.fillStyle = OUT;
            ctx.fillRect(px, py + 11, WORLD_TILE, 5);
            ctx.fillStyle = HI;
            ctx.fillRect(px, py + 12, WORLD_TILE, 2);
            ctx.fillStyle = MID;
            ctx.fillRect(px, py + 14, WORLD_TILE, 2);
          }
          drawTileSprite(ctx, this.sheet, TILE_SPRITES.wall_fountain_top, px, py);
        } else if (tile === 'pit') {
          // 4-sided recessed chasm pit autotiling
          const pN = getTileSafe(x, y - 1) === 'pit';
          const pS = getTileSafe(x, y + 1) === 'pit';
          const pW = getTileSafe(x - 1, y) === 'pit';
          const pE = getTileSafe(x + 1, y) === 'pit';

          ctx.fillStyle = '#24141d';
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);

          if (!pN) {
            // Recessed north brick chasm wall descending into dark abyss
            ctx.fillStyle = OUT;
            ctx.fillRect(px, py, WORLD_TILE, 9);
            ctx.fillStyle = HI;
            ctx.fillRect(px, py + 1, WORLD_TILE, 1);
            ctx.fillStyle = MID;
            ctx.fillRect(px, py + 2, WORLD_TILE, 2);
            ctx.fillStyle = DK;
            ctx.fillRect(px, py + 5, WORLD_TILE, 3);
            ctx.fillStyle = OUT;
            ctx.fillRect(px, py + 4, WORLD_TILE, 1);
            ctx.fillRect(px + (x % 2 === 0 ? 5 : 9), py + 5, 1, 3);
            ctx.fillRect(px + (x % 2 === 0 ? 12 : 3), py + 5, 1, 3);
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(px, py + 9, WORLD_TILE, 2);
          }
          if (!pS) {
            ctx.fillStyle = OUT;
            ctx.fillRect(px, py + 13, WORLD_TILE, 3);
            ctx.fillStyle = MID;
            ctx.fillRect(px, py + 14, WORLD_TILE, 1);
            ctx.fillStyle = HI;
            ctx.fillRect(px, py + 13, WORLD_TILE, 1);
          }
          if (!pW) {
            ctx.fillStyle = OUT;
            ctx.fillRect(px, py, 3, WORLD_TILE);
            ctx.fillStyle = MID;
            ctx.fillRect(px + 1, py, 1, WORLD_TILE);
          }
          if (!pE) {
            ctx.fillStyle = OUT;
            ctx.fillRect(px + 13, py, 3, WORLD_TILE);
            ctx.fillStyle = MID;
            ctx.fillRect(px + 14, py, 1, WORLD_TILE);
          }
        } else if (tile === 'floor_hatch') {
          isWalkableSurface = true;
          ctx.fillStyle = '#eaa56c';
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
          drawTileSprite(ctx, this.sheet, FLOOR_VARIANTS[0], px, py);
          const hN = getTileSafe(x, y - 1) === 'floor_hatch';
          const hS = getTileSafe(x, y + 1) === 'floor_hatch';
          const hW = getTileSafe(x - 1, y) === 'floor_hatch';
          const hE = getTileSafe(x + 1, y) === 'floor_hatch';
          if (hN || hS || hW || hE) {
            // 4-sided autotiled royal crimson carpet with continuous gold trim & fringes
            const padL = hW ? 0 : 1;
            const padR = hE ? 0 : 1;
            const padT = hN ? 0 : 1;
            const padB = hS ? 0 : 1;
            ctx.fillStyle = '#3f2631';
            ctx.fillRect(px, py, WORLD_TILE, WORLD_TILE);
            ctx.fillStyle = '#6f1e2c';
            ctx.fillRect(px + padL, py + padT, WORLD_TILE - padL - padR, WORLD_TILE - padT - padB);
            const inL = hW ? 0 : 3;
            const inR = hE ? 0 : 3;
            const inT = hN ? 0 : 3;
            const inB = hS ? 0 : 3;
            ctx.fillStyle = '#a4283b';
            ctx.fillRect(px + inL, py + inT, WORLD_TILE - inL - inR, WORLD_TILE - inT - inB);
            // Outer gold borders only along exposed edges
            ctx.fillStyle = '#feae34';
            if (!hW) ctx.fillRect(px + 2, py + padT, 1, WORLD_TILE - padT - padB);
            if (!hE) ctx.fillRect(px + 13, py + padT, 1, WORLD_TILE - padT - padB);
            if (!hN) ctx.fillRect(px + padL, py + 2, WORLD_TILE - padL - padR, 1);
            if (!hS) ctx.fillRect(px + padL, py + 13, WORLD_TILE - padL - padR, 1);
            // Gold fringe teeth on exposed horizontal ends
            ctx.fillStyle = '#fee761';
            if (!hN) {
              for (let fx = hW ? 0 : 2; fx <= (hE ? 15 : 13); fx += 2) ctx.fillRect(px + fx, py, 1, 1);
            }
            if (!hS) {
              for (let fx = hW ? 0 : 2; fx <= (hE ? 15 : 13); fx += 2) ctx.fillRect(px + fx, py + 15, 1, 1);
            }
            // Subtle diamond crest center motif
            ctx.fillStyle = '#d48a1e';
            ctx.fillRect(px + 7, py + 6, 2, 4);
            ctx.fillRect(px + 6, py + 7, 4, 2);
            ctx.fillStyle = '#fee761';
            ctx.fillRect(px + 7, py + 7, 2, 2);
          } else {
            drawTileSprite(ctx, this.sheet, TILE_SPRITES.floor_hatch, px, py);
          }
        } else if (isRailTile(tile)) {
          isWalkableSurface = true;
          ctx.fillStyle = '#eaa56c';
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
          drawTileSprite(ctx, this.sheet, FLOOR_VARIANTS[0], px, py);
          let coord = TILE_SPRITES[tile];
          if (tile === 'rail_h') {
            const rW = isRailTile(getTileSafe(x - 1, y));
            const rE = isRailTile(getTileSafe(x + 1, y));
            coord = !rW && rE
              ? RAIL_SPRITES.hLeftEnd
              : rW && !rE
              ? RAIL_SPRITES.hRightEnd
              : botRailRows.has(y)
              ? RAIL_SPRITES.hBot
              : RAIL_SPRITES.hTop;
          } else if (tile === 'rail_v') {
            const rN = isRailTile(getTileSafe(x, y - 1));
            const rS = isRailTile(getTileSafe(x, y + 1));
            coord = !rN && rS
              ? RAIL_SPRITES.vTopEnd
              : rN && !rS
              ? RAIL_SPRITES.vBotEnd
              : rightRailCols.has(x)
              ? RAIL_SPRITES.vRight
              : RAIL_SPRITES.vLeft;
          }
          drawTileSprite(ctx, this.sheet, coord, px, py);
        } else if (tile === 'pillar_top' || tile === 'pillar_mid') {
          isWalkableSurface = true;
          ctx.fillStyle = '#eaa56c';
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
          drawTileSprite(ctx, this.sheet, FLOOR_VARIANTS[0], px, py);
          if (biomeTint) {
            ctx.fillStyle = biomeTint;
            ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
          }
          if (this.sheet.loaded) {
            const pCanvas =
              tile === 'pillar_top' ? this.sheet.pillarTopClean : this.sheet.pillarMidClean;
            ctx.drawImage(pCanvas, px, py, WORLD_TILE, WORLD_TILE);
          }
          isWalkableSurface = false;
        } else {
          if (tile === 'floor_pebble' || tile === 'floor_basin') {
            isWalkableSurface = true;
            ctx.fillStyle = '#eaa56c';
            ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
            drawTileSprite(ctx, this.sheet, FLOOR_VARIANTS[0], px, py);
          }
          drawTileSprite(ctx, this.sheet, TILE_SPRITES[tile], px, py);
        }

        if (biomeTint && (isWalkableSurface || tile === 'earth' || tile === 'wall')) {
          ctx.fillStyle = biomeTint;
          ctx.fillRect(px - 0.3, py - 0.3, WORLD_TILE + 0.6, WORLD_TILE + 0.6);
        }

        // Directional ambient occlusion shadows on walkable floor next to enclosing walls
        if (
          inBounds &&
          (tile === 'floor' || tile === 'floor_pebble' || tile === 'floor_basin')
        ) {
          if (y > 0 && isSolidTile(f.tiles[(y - 1) * f.width + x]) && f.tiles[(y - 1) * f.width + x] !== 'pit') {
            ctx.fillStyle = 'rgba(38, 28, 38, 0.24)';
            ctx.fillRect(px, py, WORLD_TILE, 3);
          }
          if (getTileSafe(x - 1, y) === 'earth') {
            ctx.fillStyle = 'rgba(38, 28, 38, 0.14)';
            ctx.fillRect(px, py, 2, WORLD_TILE);
          }
          if (getTileSafe(x + 1, y) === 'earth') {
            ctx.fillStyle = 'rgba(38, 28, 38, 0.11)';
            ctx.fillRect(px + 14, py, 2, WORLD_TILE);
          }
        }
      }
    }
  }

  private drawTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (e.state !== 'telegraph') continue;
      const def = ENEMY_DEFS[e.kind];
      const maxT = e.kind === 'boss' && e.bossPhase === 2 ? def.telegraphTime * 0.78 : def.telegraphTime;
      const prog = Math.max(0, Math.min(1, 1 - e.stateTimer / maxT));

      if (def.ai === 'charger' || def.ai === 'dasher') {
        const len = def.ai === 'charger' ? 88 : 54;
        ctx.save();
        ctx.strokeStyle = def.ai === 'charger' ? `rgba(232, 69, 55, ${0.4 + prog * 0.5})` : `rgba(254, 174, 52, ${0.4 + prog * 0.5})`;
        ctx.lineWidth = def.ai === 'charger' ? 8 : 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y + 2);
        ctx.lineTo(e.x + e.aimX * len * prog, e.y + 2 + e.aimY * len * prog);
        ctx.stroke();
        ctx.restore();
      } else if (def.ai === 'kiter' || def.ai === 'boss') {
        ctx.save();
        ctx.strokeStyle = e.kind === 'boss' ? `rgba(199, 125, 255, ${0.45 + prog * 0.5})` : `rgba(62, 224, 156, ${0.45 + prog * 0.5})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(e.x, e.y + 2, e.radius + 3 + (1 - prog) * 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        // Ground danger ring for leapers / swarmers
        ctx.save();
        ctx.fillStyle = `rgba(232, 69, 55, ${0.18 + prog * 0.25})`;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 4, e.radius + 2, e.radius * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawTraps(ctx: CanvasRenderingContext2D): void {
    for (const trap of this.floor.traps) {
      const x = trap.tx * WORLD_TILE;
      const y = trap.ty * WORLD_TILE;
      // Stone trap plate base
      ctx.fillStyle = '#2d2638';
      ctx.fillRect(x + 1, y + 1, WORLD_TILE - 2, WORLD_TILE - 2);
      ctx.strokeStyle = trap.state === 'warn' ? '#feae34' : trap.state === 'active' ? '#e84537' : '#52607c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, y + 1.5, WORLD_TILE - 3, WORLD_TILE - 3);

      const holes: [number, number][] = [
        [x + 4, y + 4],
        [x + 12, y + 4],
        [x + 4, y + 12],
        [x + 12, y + 12],
      ];
      for (const [hx, hy] of holes) {
        if (trap.state === 'active') {
          // Sharp extended steel spikes
          ctx.fillStyle = '#c0cbdc';
          ctx.beginPath();
          ctx.moveTo(hx - 2.2, hy + 2.5);
          ctx.lineTo(hx, hy - 4.2);
          ctx.lineTo(hx + 2.2, hy + 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ff706d';
          ctx.fillRect(hx - 0.6, hy - 3.5, 1.2, 2);
        } else if (trap.state === 'warn') {
          ctx.fillStyle = '#feae34';
          ctx.fillRect(hx - 1.5, hy - 1.5, 3, 3);
        } else {
          ctx.fillStyle = '#181421';
          ctx.fillRect(hx - 1.4, hy - 1.4, 2.8, 2.8);
        }
      }
    }
  }

  private drawShadows(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(38, 25, 36, 0.34)';

    // Player shadow
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 5.8, 5.2, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Enemies
    for (const e of this.enemies) {
      const sScale = Math.max(0.55, 1 - e.z / 32);
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 5.6, e.radius * 0.9 * sScale, e.radius * 0.38 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chests
    for (const c of this.floor.chests) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 6.5, 6.2, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Props
    for (const prop of this.floor.props) {
      ctx.beginPath();
      ctx.ellipse(prop.x, prop.y + 6.5, 5.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pickups
    for (const pk of this.pickups) {
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 3.5, 3.2, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawDepthSortedWorld(ctx: CanvasRenderingContext2D): void {
    const drawList: { y: number; draw: () => void }[] = [];

    // Props (with directional fence end-caps and oriented minecarts)
    const fenceCells = new Set<string>();
    for (const p of this.floor.props) {
      if (p.kind === 'fence') {
        fenceCells.add(`${Math.floor(p.x / WORLD_TILE)},${Math.floor(p.y / WORLD_TILE)}`);
      }
    }
    for (const prop of this.floor.props) {
      drawList.push({
        y: prop.y,
        draw: () => {
          const sx = prop.hitFlash > 0 ? Math.sin(this.worldTime * 90) * 1.2 : 0;
          if (prop.kind === 'explosive_barrel') {
            // Subtle crimson hazard glow under explosive barrels
            ctx.fillStyle = `rgba(232, 69, 55, ${0.28 + Math.sin(this.worldTime * 6 + prop.id) * 0.1})`;
            ctx.beginPath();
            ctx.arc(prop.x, prop.y + 1, 7.2, 0, Math.PI * 2);
            ctx.fill();
          }
          let propSprite = PROP_SPRITES[prop.kind];
          if (prop.kind === 'fence') {
            const tx = Math.floor(prop.x / WORLD_TILE);
            const ty = Math.floor(prop.y / WORLD_TILE);
            const hasL = fenceCells.has(`${tx - 1},${ty}`);
            const hasR = fenceCells.has(`${tx + 1},${ty}`);
            propSprite = !hasL && hasR
              ? FENCE_SPRITES.left
              : hasL && !hasR
              ? FENCE_SPRITES.right
              : FENCE_SPRITES.mid;
          } else if (prop.kind === 'minecart') {
            const tx = Math.floor(prop.x / WORLD_TILE);
            const ty = Math.floor(prop.y / WORLD_TILE);
            const tile =
              tx >= 0 && tx < this.floor.width && ty >= 0 && ty < this.floor.height
                ? this.floor.tiles[ty * this.floor.width + tx]
                : 'floor';
            propSprite = tile === 'rail_v' ? MINECART_SPRITES.vertical : MINECART_SPRITES.horizontal;
          }
          drawTileSprite(
            ctx,
            this.sheet,
            propSprite,
            prop.x - 8 + sx,
            prop.y - 8,
            16,
            16,
            prop.hitFlash > 0
          );
          if (prop.kind === 'explosive_barrel') {
            ctx.fillStyle = '#e84537';
            ctx.fillRect(prop.x - 4 + sx, prop.y - 2, 8, 3);
            ctx.fillStyle = '#fee761';
            ctx.fillRect(prop.x - 1 + sx, prop.y - 2, 2, 2);
          }
          if (prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - 0.016);
        },
      });
    }

    // Chests
    for (const c of this.floor.chests) {
      drawList.push({
        y: c.y,
        draw: () => {
          const shiver =
            !c.opened && c.isMimic && Math.sin(c.shiverPhase) > 0.72
              ? Math.sin(c.shiverPhase * 3) * 0.9
              : 0;
          const coord = c.opened ? ITEM_SPRITES.chestOpen : ITEM_SPRITES.chestClosed;
          drawTileSprite(ctx, this.sheet, coord, c.x - 8 + shiver, c.y - 8);
          if (!c.opened && this.phase === 'playing' && Math.hypot(c.x - this.px, c.y - this.py) < 28) {
            ctx.fillStyle = '#fee761';
            ctx.font = 'bold 5px Vazirmatn, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('E', c.x, c.y - 10 + Math.sin(this.worldTime * 6) * 1.2);
          }
        },
      });
    }

    // Pickups
    for (const pk of this.pickups) {
      drawList.push({
        y: pk.y,
        draw: () => {
          const bob = Math.sin(this.worldTime * 5 + pk.id) * 1.2;
          const py = pk.y - pk.z + bob;
          if (pk.kind === 'coin') {
            ctx.fillStyle = '#3f2631';
            ctx.beginPath();
            ctx.arc(pk.x, py, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#feae34';
            ctx.beginPath();
            ctx.arc(pk.x, py, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fee761';
            ctx.fillRect(pk.x - 0.8, py - 1.2, 1.2, 1.4);
          } else if (pk.kind === 'heart') {
            drawTileSprite(ctx, this.sheet, ITEM_SPRITES.vialRed, pk.x - 5.5, py - 6.5, 11, 11);
          } else if (pk.kind === 'potion_red') {
            drawTileSprite(ctx, this.sheet, ITEM_SPRITES.potionRed, pk.x - 6, py - 7, 12, 12);
          } else if (pk.kind === 'potion_blue') {
            drawTileSprite(ctx, this.sheet, ITEM_SPRITES.potionBlue, pk.x - 6, py - 7, 12, 12);
          } else if (pk.kind === 'weapon' && pk.weaponId) {
            // Subtle golden glow under upgraded weapon pickup
            ctx.fillStyle = 'rgba(254, 231, 97, 0.35)';
            ctx.beginPath();
            ctx.arc(pk.x, py, 7 + Math.sin(this.worldTime * 7) * 1.2, 0, Math.PI * 2);
            ctx.fill();
            drawTileSprite(ctx, this.sheet, WEAPONS[pk.weaponId].sprite, pk.x - 7, py - 7, 14, 14);
          } else if (pk.kind === 'relic' && pk.relicId) {
            const def = RELICS[pk.relicId];
            ctx.fillStyle = `${def.color}55`;
            ctx.beginPath();
            ctx.arc(pk.x, py, 7.5 + Math.sin(this.worldTime * 8) * 1.4, 0, Math.PI * 2);
            ctx.fill();
            drawTileSprite(ctx, this.sheet, def.sprite, pk.x - 6, py - 6, 12, 12);
          }
        },
      });
    }

    // Dash ghosts
    for (const g of this.dashGhosts) {
      drawList.push({
        y: g.y - 0.2,
        draw: () => {
          ctx.save();
          ctx.globalAlpha = (g.life / g.maxLife) * 0.4;
          ctx.translate(g.x, g.y);
          ctx.scale(g.facing, 1);
          drawTileSprite(ctx, this.sheet, HEROES[this.heroId].sprite, -8, -9, 16, 16, true);
          ctx.restore();
        },
      });
    }

    // Player
    drawList.push({
      y: this.py,
      draw: () => this.drawPlayer(ctx),
    });

    // Enemies
    for (const e of this.enemies) {
      drawList.push({
        y: e.y,
        draw: () => this.drawEnemy(ctx, e),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const heroDef = HEROES[this.heroId];
    const weaponDef = WEAPONS[this.pWeapon];
    const bob = this.phase === 'playing' && Math.hypot(this.pvx, this.pvy) > 10 ? Math.abs(Math.sin(this.pGait)) * 1.8 : Math.sin(this.worldTime * 3) * 0.6;
    const flicker = this.pInvuln > 0 && Math.floor(this.worldTime * 22) % 2 === 0 && this.pHitFlash <= 0;

    ctx.save();
    ctx.translate(this.px, this.py + 5 - bob);
    if (flicker) ctx.globalAlpha = 0.65;

    ctx.save();
    ctx.scale(this.pFacing * this.pSquashX, this.pSquashY);
    drawTileSprite(ctx, this.sheet, heroDef.sprite, -8, -14, 16, 16, this.pHitFlash > 0);
    ctx.restore();

    // Subtle shield halo when player has active shield charges
    if (this.pShield > 0) {
      ctx.strokeStyle = `rgba(106, 176, 255, ${0.42 + Math.sin(this.worldTime * 5) * 0.16})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -6, 9.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw held / swinging weapon sprite straight from the tilemap!
    const swingDuration = Math.min(0.24, weaponDef.cooldown * 0.85);
    if (this.pAttackAnim > 0) {
      const swingProgress = 1 - this.pAttackAnim / swingDuration;
      let wAngle = this.pAimAngle;
      let reach = 8.5;
      if (weaponDef.kind === 'melee') {
        const sweep = (swingProgress - 0.5) * weaponDef.arcRad * this.pAttackSwingDir;
        wAngle = this.pAimAngle + sweep;
        reach = 10.5;
      } else {
        reach = 4.5; // staff recoil
      }
      ctx.save();
      ctx.translate(0, -5);
      ctx.rotate(wAngle + Math.PI / 2);
      drawTileSprite(ctx, this.sheet, weaponDef.sprite, -6, -reach - 10, 12, 12);
      ctx.restore();
    } else {
      // Natural heroic carry pose at the hero's side hand
      ctx.save();
      ctx.translate(this.pFacing * 7.2, -3.5);
      ctx.rotate(this.pFacing * 0.36);
      drawTileSprite(ctx, this.sheet, weaponDef.sprite, -5.5, -10.5, 11, 11);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const def = ENEMY_DEFS[e.kind];
    const isBoss = e.kind === 'boss';
    const scaleBase = isBoss ? 1.5 : 1;
    const bob = e.state === 'ko' ? 0 : Math.abs(Math.sin(e.gaitPhase)) * 1.4;

    ctx.save();
    ctx.translate(e.x, e.y + 5 - e.z - bob);

    if (e.state === 'ko') {
      const alpha = Math.max(0, e.koTimer / 0.34);
      ctx.globalAlpha = alpha;
      ctx.rotate(e.facing * (1 - alpha) * 1.4);
    }

    const pulseScale = e.state === 'telegraph' ? 1.08 + Math.sin(this.worldTime * 36) * 0.06 : 1;
    ctx.scale(e.facing * e.squashX * scaleBase * pulseScale, e.squashY * scaleBase * pulseScale);
    const useFlash =
      e.hitFlash > 0 || (e.state === 'telegraph' && Math.floor(this.worldTime * 20) % 2 === 0);
    drawTileSprite(ctx, this.sheet, def.sprite, -8, -14, 16, 16, useFlash);
    ctx.restore();

    // Small crisp HP bar above damaged non-boss enemies
    if (!isBoss && e.hp < e.maxHp && e.state !== 'ko') {
      const bw = 12;
      const bx = e.x - bw * 0.5;
      const by = e.y - 12;
      ctx.fillStyle = '#3f2631';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 3.6);
      ctx.fillStyle = '#e84537';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 1.6);
    }
  }

  private drawSlashes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashes) {
      const alpha = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 4.5 * alpha + 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, s.range - 3, s.angle - s.arcRad * 0.5, s.angle + s.arcRad * 0.5);
      ctx.stroke();

      ctx.strokeStyle = '#fff9eb';
      ctx.lineWidth = 2 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, s.range - 2, s.angle - s.arcRad * 0.42, s.angle + s.arcRad * 0.42);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const pr of this.projectiles) {
      ctx.fillStyle = pr.color;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#3f2631';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius + 0.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pr.coreColor;
      ctx.beginPath();
      ctx.arc(pr.x - 0.8, pr.y - 0.8, pr.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = Math.max(1, p.size * (0.4 + alpha * 0.6));
      ctx.fillRect(p.x - s * 0.5, p.y - p.z - s * 0.5, s, s);
    }
    ctx.globalAlpha = 1;
  }

  private drawLightingPools(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const t of this.floor.torchPositions) {
      const flicker = 0.9 + Math.sin(this.worldTime * 8 + t.x) * 0.1;
      const r = (t.color === '#3ee09c' ? 28 : 34) * flicker;
      const grad = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, r);
      grad.addColorStop(0, t.color === '#3ee09c' ? 'rgba(62,224,156,0.18)' : 'rgba(254,174,52,0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.doorOpen) {
      const { x, y } = this.floor.exitDoorWorld;
      const r = 34 + Math.sin(this.worldTime * 6) * 5;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, 'rgba(254,231,97,0.38)');
      grad.addColorStop(1, 'rgba(254,174,52,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawExitIndicator(ctx: CanvasRenderingContext2D): void {
    if (!this.doorOpen) return;
    const { x, y } = this.floor.exitDoorWorld;
    const bob = Math.sin(this.worldTime * 7) * 2.5;
    ctx.fillStyle = '#3f2631';
    ctx.beginPath();
    ctx.moveTo(x, y - 14 + bob);
    ctx.lineTo(x - 6, y - 22 + bob);
    ctx.lineTo(x + 6, y - 22 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fee761';
    ctx.beginPath();
    ctx.moveTo(x, y - 15.5 + bob);
    ctx.lineTo(x - 4.2, y - 21 + bob);
    ctx.lineTo(x + 4.2, y - 21 + bob);
    ctx.closePath();
    ctx.fill();
  }

  private drawFloaters(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const alpha = Math.max(0, Math.min(1, f.life / (f.maxLife * 0.6)));
      ctx.globalAlpha = alpha;
      ctx.font = f.isCrit ? 'bold 7.5px Vazirmatn, sans-serif' : 'bold 6px Vazirmatn, sans-serif';
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#3f2631';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawScreenVignette(ctx: CanvasRenderingContext2D): void {
    const grad = ctx.createRadialGradient(
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.min(this.viewW, this.viewH) * 0.34,
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.max(this.viewW, this.viewH) * 0.78
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(31, 18, 28, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Critical low-HP peripheral crimson vignette
    if (this.phase === 'playing' && this.pHp <= 1) {
      const pulse = 0.22 + Math.sin(this.worldTime * 7) * 0.1;
      const rGrad = ctx.createRadialGradient(
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.min(this.viewW, this.viewH) * 0.28,
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.max(this.viewW, this.viewH) * 0.68
      );
      rGrad.addColorStop(0, 'rgba(232,69,55,0)');
      rGrad.addColorStop(1, `rgba(232,69,55,${pulse})`);
      ctx.fillStyle = rGrad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawMinimap(ctx: CanvasRenderingContext2D): void {
    const f = this.floor;
    const cell = this.touchMode ? (this.viewW < 460 ? 2 : 3) : this.viewW < 640 ? 3 : 4;
    const mw = f.width * cell;
    const mh = f.height * cell;
    const pad = 16;
    const ox = this.touchMode ? Math.round((this.viewW - mw) * 0.5) : this.viewW - mw - pad;
    const oy = this.touchMode ? this.viewH - mh - 14 : this.viewH - mh - pad;

    // Stone plaque border
    ctx.fillStyle = 'rgba(38, 43, 68, 0.88)';
    ctx.fillRect(ox - 4, oy - 4, mw + 8, mh + 8);
    ctx.strokeStyle = '#3f2631';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 4, oy - 4, mw + 8, mh + 8);

    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < f.width; x++) {
        const t = f.tiles[y * f.width + x];
        if (t === 'earth' || t === 'void') continue;
        if (t === 'wall_door_open_l' || t === 'wall_door_open_r') {
          ctx.fillStyle = '#fee761';
        } else if (t === 'wall_door_closed_l' || t === 'wall_door_closed_r') {
          ctx.fillStyle = '#feae34';
        } else if (t === 'pit') {
          ctx.fillStyle = '#1b1422';
        } else if (isSolidTile(t)) {
          ctx.fillStyle = '#52607c';
        } else {
          ctx.fillStyle = 'rgba(234, 165, 108, 0.72)';
        }
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }

    // Chests
    ctx.fillStyle = '#feae34';
    for (const c of f.chests) {
      if (c.opened) continue;
      ctx.fillRect(
        ox + (c.x / WORLD_TILE) * cell - 1.5,
        oy + (c.y / WORLD_TILE) * cell - 1.5,
        3,
        3
      );
    }

    // Enemies
    ctx.fillStyle = '#e84537';
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const sz = e.kind === 'boss' ? 4 : 2.4;
      ctx.fillRect(
        ox + (e.x / WORLD_TILE) * cell - sz * 0.5,
        oy + (e.y / WORLD_TILE) * cell - sz * 0.5,
        sz,
        sz
      );
    }

    // Player
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(
      ox + (this.px / WORLD_TILE) * cell - 2,
      oy + (this.py / WORLD_TILE) * cell - 2,
      4,
      4
    );
  }
}
