import {
  RELIC_ORDER,
  WORLD_TILE,
  type ChestEntity,
  type EnemyKind,
  type FloorData,
  type FloorStyle,
  type PropEntity,
  type PropKind,
  type SpikeTrapEntity,
  type TileKind,
} from './types';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function isSolidTile(tile: TileKind): boolean {
  return (
    tile === 'void' ||
    tile === 'earth' ||
    tile === 'wall' ||
    tile === 'wall_banner' ||
    tile === 'wall_grate' ||
    tile === 'wall_fountain_top' ||
    tile === 'wall_fountain_mid' ||
    tile === 'wall_door_closed_l' ||
    tile === 'wall_door_closed_r' ||
    tile === 'pillar_top' ||
    tile === 'pillar_mid' ||
    tile === 'pit'
  );
}

export function isDoorTile(tile: TileKind): boolean {
  return (
    tile === 'wall_door_closed_l' ||
    tile === 'wall_door_closed_r' ||
    tile === 'wall_door_open_l' ||
    tile === 'wall_door_open_r'
  );
}

const FLOOR_THEMES_FA: Record<number, string> = {
  1: 'تالار نگهبانان',
  2: 'سرداب فراموش‌شده',
  3: 'معدن تاریک',
  4: 'دالان آهنی',
  5: 'محراب ساحر کهن',
  6: 'تالار مشعل‌ها',
  7: 'معدن عمیق',
  8: 'گورستان خاموش',
  9: 'دژ داخلی سایه‌ها',
  10: 'تخت‌گاه ارباب سایه‌ها',
  11: 'پل‌های پرتگاه',
  12: 'معدن نفرین‌شده',
  13: 'انبار باروت',
  14: 'حیاط دوقلوی خونین',
  15: 'معبد تاریکی مطلق',
  16: 'دخمه شبح‌ها',
  17: 'معدن فراموش‌شده',
  18: 'حیاط زرین سقوط‌کرده',
  19: 'تالار حلقوی باستانی',
  20: 'تاج‌وتخت پادشاه سایه‌ها',
  21: 'گذرگاه آتشین',
  22: 'نگهبانی کهن',
  23: 'معدن اژدها',
  24: 'میدان محاصره',
  25: 'محراب امپراتور خاکستر',
  26: 'دالان استخوان‌های یخ‌زده',
  27: 'رگه سیاه معدن',
  28: 'حلقه نگهبانان گمشده',
  29: 'پل‌های ابدیت',
  30: 'تخت‌گاه خدایگان سایه‌ها',
};

type NormalLayoutKind =
  | 'cross_hall'
  | 'winding_catacombs'
  | 'mine_excavation'
  | 'twin_courtyards'
  | 'grand_ring'
  | 'twin_bridges';

type BossLayoutKind = 'boss_sanctum' | 'boss_chasm' | 'boss_throne';

const NORMAL_LAYOUT_SEQUENCE: NormalLayoutKind[] = [
  'cross_hall',
  'winding_catacombs',
  'mine_excavation',
  'twin_courtyards',
  'grand_ring',
  'twin_bridges',
];

const LAYOUT_NAMES_FA: Record<NormalLayoutKind | BossLayoutKind, string> = {
  cross_hall: 'تالار صلیبی',
  winding_catacombs: 'دخمه مارپیچ',
  mine_excavation: 'معدن حفاری‌شده',
  twin_courtyards: 'حیاط‌های دوقلو',
  grand_ring: 'تالار حلقوی',
  twin_bridges: 'پل‌های پرتگاه',
  boss_sanctum: 'محراب ستون‌دار',
  boss_chasm: 'میدان خندق',
  boss_throne: 'تاج‌وتخت بزرگ',
};

function getFloorStyle(floorNumber: number, layout: NormalLayoutKind | BossLayoutKind): FloorStyle {
  if (floorNumber >= 25 || layout === 'boss_throne' || floorNumber === 15 || floorNumber === 20) {
    return 'abyss';
  }
  if (layout === 'mine_excavation' || floorNumber === 12 || floorNumber === 23 || floorNumber === 27) {
    return 'mine';
  }
  if (layout === 'winding_catacombs' || floorNumber === 8 || floorNumber === 16 || floorNumber === 26) {
    return 'crypt';
  }
  if (layout === 'twin_courtyards' || layout === 'twin_bridges' || layout === 'grand_ring' || floorNumber === 10) {
    return 'citadel';
  }
  return 'sand';
}

function getLayoutForFloor(floorNumber: number): { isBossFloor: boolean; layout: NormalLayoutKind | BossLayoutKind } {
  if (floorNumber % 5 === 0) {
    const bossIndex = Math.floor(floorNumber / 5) - 1;
    const bossLayouts: BossLayoutKind[] = ['boss_sanctum', 'boss_chasm', 'boss_throne'];
    return { isBossFloor: true, layout: bossLayouts[bossIndex % bossLayouts.length] };
  }
  // Map specific floors to matching layouts so thematic floors match their geometry
  if (floorNumber === 1) return { isBossFloor: false, layout: 'cross_hall' };
  if (floorNumber === 2) return { isBossFloor: false, layout: 'winding_catacombs' };
  if (floorNumber === 3) return { isBossFloor: false, layout: 'mine_excavation' };
  if (floorNumber === 4) return { isBossFloor: false, layout: 'twin_courtyards' };
  if (floorNumber === 6) return { isBossFloor: false, layout: 'grand_ring' };
  if (floorNumber === 7) return { isBossFloor: false, layout: 'mine_excavation' };
  if (floorNumber === 8) return { isBossFloor: false, layout: 'winding_catacombs' };
  if (floorNumber === 9) return { isBossFloor: false, layout: 'twin_courtyards' };
  if (floorNumber === 11) return { isBossFloor: false, layout: 'twin_bridges' };
  if (floorNumber === 12) return { isBossFloor: false, layout: 'mine_excavation' };
  if (floorNumber === 13) return { isBossFloor: false, layout: 'cross_hall' };
  if (floorNumber === 14) return { isBossFloor: false, layout: 'twin_courtyards' };
  if (floorNumber === 16) return { isBossFloor: false, layout: 'winding_catacombs' };
  if (floorNumber === 17) return { isBossFloor: false, layout: 'mine_excavation' };
  if (floorNumber === 18) return { isBossFloor: false, layout: 'twin_courtyards' };
  if (floorNumber === 19) return { isBossFloor: false, layout: 'grand_ring' };
  if (floorNumber === 21) return { isBossFloor: false, layout: 'twin_bridges' };
  if (floorNumber === 22) return { isBossFloor: false, layout: 'cross_hall' };
  if (floorNumber === 23) return { isBossFloor: false, layout: 'mine_excavation' };
  if (floorNumber === 24) return { isBossFloor: false, layout: 'twin_courtyards' };
  if (floorNumber === 26) return { isBossFloor: false, layout: 'winding_catacombs' };
  if (floorNumber === 27) return { isBossFloor: false, layout: 'mine_excavation' };
  if (floorNumber === 28) return { isBossFloor: false, layout: 'grand_ring' };
  if (floorNumber === 29) return { isBossFloor: false, layout: 'twin_bridges' };
  return {
    isBossFloor: false,
    layout: NORMAL_LAYOUT_SEQUENCE[(floorNumber - 1) % NORMAL_LAYOUT_SEQUENCE.length],
  };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FloorGenOptions {
  extraTraps?: boolean;
  goldenRun?: boolean;
}

export function generateFloor(
  floorNumber: number,
  seed = 1007 + floorNumber * 7919,
  options: FloorGenOptions = {}
): FloorData {
  const rng = createRng(seed);
  const layoutFloor = floorNumber > 30 ? ((floorNumber - 1) % 30) + 1 : floorNumber;
  const { isBossFloor, layout } = getLayoutForFloor(
    floorNumber % 5 === 0 ? floorNumber : layoutFloor
  );
  const floorStyle = getFloorStyle(layoutFloor, layout);

  const width =
    layout === 'boss_sanctum'
      ? 22
      : layout === 'boss_chasm'
      ? 24
      : layout === 'boss_throne'
      ? 26
      : layout === 'mine_excavation' || layout === 'twin_courtyards' || layout === 'twin_bridges'
      ? 30
      : 28;

  const height =
    layout === 'boss_sanctum'
      ? 18
      : layout === 'boss_chasm' || layout === 'boss_throne'
      ? 20
      : layout === 'winding_catacombs' || layout === 'grand_ring'
      ? 24
      : 22;

  const tiles: TileKind[] = new Array(width * height).fill('earth');
  const setTile = (x: number, y: number, t: TileKind) => {
    if (x >= 0 && y >= 0 && x < width && y < height) {
      tiles[y * width + x] = t;
    }
  };
  const getTile = (x: number, y: number): TileKind => {
    if (x < 0 || y < 0 || x >= width || y >= height) return 'earth';
    return tiles[y * width + x];
  };

  const carveFloor = (r: Rect) => {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, rng() < 0.07 ? 'floor_pebble' : 'floor');
      }
    }
  };

  const fillEarth = (r: Rect) => {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, 'earth');
      }
    }
  };

  const fillPit = (r: Rect) => {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, 'pit');
      }
    }
  };

  const props: PropEntity[] = [];
  const traps: SpikeTrapEntity[] = [];
  const chests: ChestEntity[] = [];
  const enemySpawns: { kind: EnemyKind; x: number; y: number }[] = [];
  const torchPositions: { x: number; y: number; color: string }[] = [];
  let nextPropId = 1;
  let nextTrapId = 1;
  let nextChestId = 1;

  const occupiedCells = new Set<string>();
  const markOccupied = (x: number, y: number) => occupiedCells.add(`${x},${y}`);
  const isOccupied = (x: number, y: number) => occupiedCells.has(`${x},${y}`);

  const placeProp = (x: number, y: number, kind: PropKind, destructible = false, hp = 40) => {
    const t = getTile(x, y);
    const validTile =
      t === 'floor' ||
      t === 'floor_pebble' ||
      (kind === 'minecart' && (t === 'rail_h' || t === 'rail_v'));
    if (!validTile) return;
    if (isOccupied(x, y)) return;
    props.push({
      id: nextPropId++,
      kind,
      x: (x + 0.5) * WORLD_TILE,
      y: (y + 0.5) * WORLD_TILE,
      hp,
      maxHp: hp,
      destructible,
      solid: true,
      hitFlash: 0,
    });
    markOccupied(x, y);
  };

  const placePillar = (x: number, y: number) => {
    if (getTile(x, y) !== 'earth' && getTile(x, y - 1) !== 'earth') {
      setTile(x, y - 1, 'pillar_top');
      setTile(x, y, 'pillar_mid');
      markOccupied(x, y - 1);
      markOccupied(x, y);
    }
  };

  let playerSpawnTile = { x: Math.floor(width / 2), y: height - 5 };
  let exitDoorTile = { tx: Math.floor(width / 2) - 1, ty: 2 };

  if (isBossFloor) {
    // 3 Distinct Boss Arena Architectures
    const arena: Rect = { x: 3, y: 4, w: width - 6, h: height - 7 };
    carveFloor(arena);

    if (layout === 'boss_chasm') {
      // Arena with twin recessed pit trenches & protective wooden fences
      fillPit({ x: 5, y: 9, w: 3, h: 3 });
      fillPit({ x: width - 8, y: 9, w: 3, h: 3 });
      placePillar(9, 7);
      placePillar(width - 10, 7);
      placePillar(9, height - 6);
      placePillar(width - 10, height - 6);
      placeProp(5, 8, 'fence');
      placeProp(6, 8, 'fence');
      placeProp(7, 8, 'fence');
      placeProp(width - 8, 8, 'fence');
      placeProp(width - 7, 8, 'fence');
      placeProp(width - 6, 8, 'fence');
    } else if (layout === 'boss_throne') {
      // Grand crimson throne room with long colonnade & central rail/carpet spine
      const cols = [7, width - 8];
      for (const px of cols) {
        placePillar(px, 7);
        placePillar(px, 11);
        placePillar(px, 15);
      }
      for (let ry = 5; ry <= 14; ry++) {
        setTile(Math.floor(width / 2) - 1, ry, 'floor_hatch');
        setTile(Math.floor(width / 2), ry, 'floor_hatch');
      }
      placeProp(4, 6, 'gravestone');
      placeProp(width - 5, 6, 'gravestone');
    } else {
      // Symmetrical 4-pillar sanctum
      const pillarCols = [6, width - 7];
      const pillarRows = [7, height - 6];
      for (const px of pillarCols) {
        for (const py of pillarRows) {
          placePillar(px, py);
        }
      }
      setTile(Math.floor(width / 2), Math.floor(height / 2) - 1, 'floor_hatch');
    }

    playerSpawnTile = { x: Math.floor(width / 2), y: height - 5 };
    exitDoorTile = { tx: Math.floor(width / 2) - 1, ty: 3 };

    const cornerSpots: [number, number][] = [
      [4, 5],
      [5, 5],
      [width - 5, 5],
      [width - 6, 5],
      [4, height - 4],
      [width - 5, height - 4],
    ];
    for (const [bx, by] of cornerSpots) {
      placeProp(bx, by, rng() < 0.6 ? 'barrel' : 'crate', true, 18);
    }

    // Pre-boss helpful potion chest(s)
    chests.push({
      id: nextChestId++,
      x: (width - 5.5) * WORLD_TILE,
      y: (height - 5.5) * WORLD_TILE,
      opened: false,
      isMimic: false,
      shiverPhase: 0,
      reward: 'potion_red',
    });
    markOccupied(width - 6, height - 6);

    if (floorNumber >= 20) {
      chests.push({
        id: nextChestId++,
        x: 5.5 * WORLD_TILE,
        y: (height - 5.5) * WORLD_TILE,
        opened: false,
        isMimic: false,
        shiverPhase: 0,
        reward: 'potion_blue',
      });
      markOccupied(5, height - 6);
    }

    const pushBossEnemy = (kind: EnemyKind, tx: number, ty: number) => {
      let cx = Math.max(3, Math.min(width - 4, Math.floor(tx)));
      let cy = Math.max(4, Math.min(height - 4, Math.floor(ty)));
      if (isSolidTile(getTile(cx, cy)) || isOccupied(cx, cy)) {
        outer: for (let r = 1; r <= 3; r++) {
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx >= 3 && nx < width - 3 && ny >= 4 && ny < height - 3 && !isSolidTile(getTile(nx, ny)) && !isOccupied(nx, ny)) {
                cx = nx;
                cy = ny;
                break outer;
              }
            }
          }
        }
      }
      enemySpawns.push({
        kind,
        x: (cx + 0.5) * WORLD_TILE,
        y: (cy + 0.5) * WORLD_TILE,
      });
    };

    // Escalating boss + guards across floors 5, 10, 15, 20, 25, 30
    pushBossEnemy('boss', Math.floor(width / 2), 7);
    if (floorNumber >= 30) {
      pushBossEnemy('cyclops', 5, 8);
      pushBossEnemy('cyclops', width - 6, 8);
      pushBossEnemy('ghost', 8, 5);
      pushBossEnemy('ghost', width - 9, 5);
      pushBossEnemy('crab', 10, 9);
      pushBossEnemy('crab', width - 11, 9);
    } else if (floorNumber >= 25) {
      pushBossEnemy('cyclops', 6, 6);
      pushBossEnemy('cyclops', width - 7, 6);
      pushBossEnemy('ghost', 10, 5);
      pushBossEnemy('ghost', width - 11, 5);
      pushBossEnemy('bat', 4, 6);
    } else if (floorNumber >= 20) {
      pushBossEnemy('cyclops', 6, 8);
      pushBossEnemy('cyclops', width - 7, 8);
      pushBossEnemy('ghost', 8, 5);
      pushBossEnemy('ghost', width - 9, 5);
      pushBossEnemy('bat', 5, 6);
    } else if (floorNumber >= 15) {
      pushBossEnemy('cyclops', 6, 8);
      pushBossEnemy('ghost', width - 7, 8);
      pushBossEnemy('crab', 8, 6);
      pushBossEnemy('bat', width - 9, 6);
    } else if (floorNumber >= 10) {
      pushBossEnemy('ghost', 6, 7);
      pushBossEnemy('ghost', width - 7, 7);
      pushBossEnemy('bat', 8, 6);
      pushBossEnemy('bat', width - 9, 6);
    } else {
      pushBossEnemy('bat', 7, 8);
      pushBossEnemy('slime', width - 8, 8);
    }
  } else {
    // 6 Distinct Non-Boss Dungeon Architectures
    let chestSpots: [number, number][] = [];

    if (layout === 'winding_catacombs') {
      // S-curve zig-zag catacombs: Start bottom-left -> right gallery -> central hall -> west ossuary -> top exit
      carveFloor({ x: 3, y: 16, w: 9, h: 5 }); // start crypt bottom-left
      carveFloor({ x: 10, y: 17, w: 14, h: 4 }); // south corridor
      carveFloor({ x: 18, y: 10, w: 7, h: 9 }); // east tomb chamber
      carveFloor({ x: 5, y: 9, w: 16, h: 4 }); // central connecting hall
      carveFloor({ x: 3, y: 4, w: 7, h: 8 }); // west ossuary
      carveFloor({ x: 8, y: 3, w: 11, h: 4 }); // north exit chamber

      playerSpawnTile = { x: 6, y: 18 };
      exitDoorTile = { tx: 13, ty: 2 };

      placePillar(20, 14);
      placePillar(22, 14);
      placePillar(11, 11);
      placePillar(15, 11);

      placeProp(4, 17, 'gravestone');
      placeProp(23, 11, 'gravestone');
      placeProp(23, 15, 'cross');
      placeProp(4, 5, 'cross');
      placeProp(4, 9, 'gravestone');

      chestSpots = [
        [23, 13],
        [4, 6],
        [17, 19],
      ];
    } else if (layout === 'mine_excavation') {
      // Wide mine gallery (30x22) with central solid rock shaft + continuous minecart rail loop!
      carveFloor({ x: 10, y: 15, w: 10, h: 5 }); // south loading bay
      carveFloor({ x: 8, y: 7, w: 14, h: 9 }); // central mine hall
      carveFloor({ x: 2, y: 5, w: 7, h: 12 }); // west ore gallery
      carveFloor({ x: 21, y: 5, w: 7, h: 12 }); // east ore gallery
      carveFloor({ x: 7, y: 5, w: 16, h: 3 }); // upper connecting gallery
      carveFloor({ x: 11, y: 3, w: 8, h: 4 }); // north exit room

      // Central rock island creating loop combat around the shaft
      fillEarth({ x: 14, y: 10, w: 2, h: 2 });

      playerSpawnTile = { x: 15, y: 17 };
      exitDoorTile = { tx: 14, ty: 2 };

      // Rail loop around the central shaft!
      setTile(12, 9, 'rail_tl');
      setTile(17, 9, 'rail_tr');
      setTile(12, 13, 'rail_bl');
      setTile(17, 13, 'rail_br');
      for (let rx = 13; rx <= 16; rx++) {
        setTile(rx, 9, 'rail_h');
        setTile(rx, 13, 'rail_h');
      }
      for (let ry = 10; ry <= 12; ry++) {
        setTile(12, ry, 'rail_v');
        setTile(17, ry, 'rail_v');
      }
      // Separate straight east-west ore spurs with clean ends (no broken T-junctions)
      for (let rx = 3; rx <= 8; rx++) setTile(rx, 11, 'rail_h');
      for (let rx = 21; rx <= 26; rx++) setTile(rx, 11, 'rail_h');

      placeProp(5, 11, 'minecart');
      placeProp(24, 11, 'minecart');
      placeProp(11, 18, 'table');
      placeProp(12, 18, 'stool');
      placeProp(3, 13, 'fence');
      placeProp(4, 13, 'fence');
      placeProp(25, 13, 'fence');
      placeProp(26, 13, 'fence');

      chestSpots = [
        [3, 6],
        [26, 15],
        [3, 15],
        [26, 6],
      ];
    } else if (layout === 'twin_courtyards') {
      // Twin parallel East & West courtyards joined by South Foyer, Mid Gate & North Sanctum (30x22)
      carveFloor({ x: 7, y: 15, w: 16, h: 5 }); // south foyer
      carveFloor({ x: 3, y: 6, w: 9, h: 11 }); // west courtyard
      carveFloor({ x: 18, y: 6, w: 9, h: 11 }); // east courtyard
      carveFloor({ x: 11, y: 9, w: 8, h: 4 }); // middle bridge gate
      carveFloor({ x: 8, y: 3, w: 14, h: 5 }); // north gatehouse

      playerSpawnTile = { x: 15, y: 17 };
      exitDoorTile = { tx: 14, ty: 2 };

      placePillar(6, 10);
      placePillar(6, 13);
      placePillar(23, 10);
      placePillar(23, 13);

      placeProp(9, 18, 'table');
      placeProp(10, 18, 'stool');
      placeProp(12, 9, 'fence');
      placeProp(13, 9, 'fence');
      placeProp(16, 9, 'fence');
      placeProp(17, 9, 'fence');

      chestSpots = [
        [4, 7],
        [25, 7],
        [4, 15],
        [25, 15],
      ];
    } else if (layout === 'grand_ring') {
      // Monumental Ring Corridor surrounding a central island sanctum (28x24)
      carveFloor({ x: 4, y: 16, w: 20, h: 5 }); // south ring
      carveFloor({ x: 3, y: 5, w: 5, h: 15 }); // west ring
      carveFloor({ x: 20, y: 5, w: 5, h: 15 }); // east ring
      carveFloor({ x: 4, y: 3, w: 20, h: 5 }); // north ring

      // Central sanctuary island + 4 cross bridges
      carveFloor({ x: 10, y: 9, w: 8, h: 6 });
      carveFloor({ x: 12, y: 7, w: 4, h: 10 }); // N-S bridges
      carveFloor({ x: 7, y: 10, w: 14, h: 4 }); // W-E bridges

      playerSpawnTile = { x: 14, y: 18 };
      exitDoorTile = { tx: 13, ty: 2 };

      setTile(13, 11, 'floor_hatch');
      setTile(14, 11, 'floor_hatch');
      placePillar(11, 10);
      placePillar(16, 10);
      placePillar(11, 13);
      placePillar(16, 13);

      placeProp(5, 18, 'table');
      placeProp(6, 18, 'stool');

      chestSpots = [
        [4, 11],
        [23, 11],
        [5, 4],
        [22, 4],
      ];
    } else if (layout === 'twin_bridges') {
      // Three parallel bridges over abyssal chasm pits (30x22)
      carveFloor({ x: 4, y: 14, w: 22, h: 6 }); // south bastion
      carveFloor({ x: 4, y: 3, w: 22, h: 5 }); // north bastion
      carveFloor({ x: 4, y: 7, w: 22, h: 8 }); // chasm zone base

      // Carve 2 deep chasm pits, leaving 3 wide 4-tile bridges (west x:4..8, center x:13..16, east x:21..25)
      // plus a middle lateral crossing at y:10..11!
      fillPit({ x: 9, y: 8, w: 4, h: 2 });
      fillPit({ x: 9, y: 12, w: 4, h: 2 });
      fillPit({ x: 17, y: 8, w: 4, h: 2 });
      fillPit({ x: 17, y: 12, w: 4, h: 2 });

      playerSpawnTile = { x: 15, y: 17 };
      exitDoorTile = { tx: 14, ty: 2 };

      placePillar(6, 16);
      placePillar(23, 16);
      placePillar(6, 5);
      placePillar(23, 5);

      placeProp(9, 14, 'fence');
      placeProp(10, 14, 'fence');
      placeProp(11, 14, 'fence');
      placeProp(12, 14, 'fence');
      placeProp(17, 14, 'fence');
      placeProp(18, 14, 'fence');
      placeProp(19, 14, 'fence');
      placeProp(20, 14, 'fence');

      chestSpots = [
        [5, 11],
        [24, 11],
        [5, 4],
        [24, 4],
      ];
    } else {
      // cross_hall (28x22)
      carveFloor({ x: 9, y: 14, w: 10, h: 6 }); // start room
      carveFloor({ x: 6, y: 7, w: 16, h: 6 }); // main hall
      carveFloor({ x: 9, y: 3, w: 10, h: 4 }); // exit room
      carveFloor({ x: 2, y: 8, w: 5, h: 6 }); // west wing
      carveFloor({ x: 21, y: 8, w: 5, h: 6 }); // east wing
      carveFloor({ x: 12, y: 12, w: 4, h: 3 }); // connector south
      carveFloor({ x: 12, y: 6, w: 4, h: 3 }); // connector north

      playerSpawnTile = { x: 14, y: 17 };
      exitDoorTile = { tx: 13, ty: 2 };

      const hallPillars =
        floorNumber >= 6
          ? [
              [8, 9],
              [11, 9],
              [16, 9],
              [19, 9],
            ]
          : [
              [9, 9],
              [18, 9],
            ];
      for (const [px, py] of hallPillars) {
        placePillar(px, py);
      }

      placeProp(10, 18, 'table');
      placeProp(11, 18, 'stool');

      chestSpots =
        floorNumber >= 9
          ? [
              [3, 10],
              [23, 10],
              [10, 4],
              [17, 4],
            ]
          : [
              [3, 10],
              [23, 10],
            ];
    }

    // Scatter destructible barrels & crates safely along wall edges (never blocking spawn, exit, or narrow paths)
    const edgeCandidates: { x: number; y: number }[] = [];
    for (let y = 3; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const t = getTile(x, y);
        if (t !== 'floor' && t !== 'floor_pebble') continue;
        if (Math.hypot(x - playerSpawnTile.x, y - playerSpawnTile.y) < 3.1) continue;
        if (Math.hypot(x - (exitDoorTile.tx + 0.5), y - (exitDoorTile.ty + 1.5)) < 2.8) continue;
        if (isOccupied(x, y)) continue;
        const touchesWallOrPit =
          getTile(x - 1, y) === 'earth' ||
          getTile(x + 1, y) === 'earth' ||
          getTile(x, y - 1) === 'earth' ||
          getTile(x, y + 1) === 'earth';
        if (touchesWallOrPit) edgeCandidates.push({ x, y });
      }
    }

    for (let i = edgeCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [edgeCandidates[i], edgeCandidates[j]] = [edgeCandidates[j], edgeCandidates[i]];
    }

    const barrelCount = 7 + Math.min(floorNumber, 6) + (options.extraTraps ? 3 : 0);
    for (let i = 0; i < Math.min(barrelCount, edgeCandidates.length); i++) {
      const cell = edgeCandidates[i];
      if (Math.abs(cell.x - exitDoorTile.tx) <= 1) continue;
      const roll = rng();
      const explosiveChance = options.extraTraps ? 0.36 : floorNumber >= 2 ? 0.24 : 0.16;
      const kind: PropKind =
        roll < explosiveChance ? 'explosive_barrel' : roll < 0.68 ? 'barrel' : 'crate';
      placeProp(cell.x, cell.y, kind, true, kind === 'explosive_barrel' ? 12 : 16);
    }

    // Place animated floor spike traps in wide open lanes (floor 2+, or always in extraTraps daily mode)
    if (floorNumber >= 2 || options.extraTraps) {
      const trapCandidates: { x: number; y: number }[] = [];
      for (let y = 4; y < height - 3; y++) {
        for (let x = 3; x < width - 3; x++) {
          const t = getTile(x, y);
          if (t !== 'floor' && t !== 'floor_pebble') continue;
          if (isOccupied(x, y)) continue;
          if (Math.hypot(x - playerSpawnTile.x, y - playerSpawnTile.y) < 4.2) continue;
          if (Math.hypot(x - (exitDoorTile.tx + 0.5), y - (exitDoorTile.ty + 1.5)) < 3.2) continue;
          // Ensure surrounding 4 tiles are walkable so traps never block a 1-tile bottleneck
          const openNeighbors =
            (!isSolidTile(getTile(x - 1, y)) ? 1 : 0) +
            (!isSolidTile(getTile(x + 1, y)) ? 1 : 0) +
            (!isSolidTile(getTile(x, y - 1)) ? 1 : 0) +
            (!isSolidTile(getTile(x, y + 1)) ? 1 : 0);
          if (openNeighbors >= 3) {
            trapCandidates.push({ x, y });
          }
        }
      }
      for (let i = trapCandidates.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [trapCandidates[i], trapCandidates[j]] = [trapCandidates[j], trapCandidates[i]];
      }
      const trapCount = Math.min(
        options.extraTraps ? 8 : 5,
        (floorNumber >= 2 ? 2 + Math.floor(floorNumber / 5) : 3) + (options.extraTraps ? 3 : 0)
      );
      for (let i = 0; i < Math.min(trapCount, trapCandidates.length); i++) {
        const c = trapCandidates[i];
        traps.push({
          id: nextTrapId++,
          tx: c.x,
          ty: c.y,
          x: (c.x + 0.5) * WORLD_TILE,
          y: (c.y + 0.5) * WORLD_TILE,
          period: 3.4,
          phaseOffset: (i * 0.75 + rng() * 1.2) % 3.4,
          state: 'idle',
        });
      }
    }

    // Populate chests (including Relic talismans!)
    chestSpots.forEach(([cx, cy], idx) => {
      const t = getTile(cx, cy);
      if (t !== 'floor' && t !== 'floor_pebble') return;
      const isMimic = floorNumber >= 2 && idx === 1 && rng() < (floorNumber >= 10 ? 0.58 : 0.42);
      const isUpgradeFloor =
        floorNumber === 1 ||
        floorNumber === 3 ||
        floorNumber === 6 ||
        floorNumber === 11 ||
        floorNumber === 16 ||
        floorNumber === 21 ||
        floorNumber === 26 ||
        floorNumber % 10 === 1;
      const isRelicChance =
        idx === 0 && !isUpgradeFloor && (floorNumber % 2 === 0 || rng() < 0.45);
      const relicId = RELIC_ORDER[Math.floor(rng() * RELIC_ORDER.length)];
      const reward: ChestEntity['reward'] =
        idx === 0
          ? isUpgradeFloor
            ? 'weapon_upgrade'
            : isRelicChance
            ? 'relic'
            : 'potion_red'
          : idx === 2
          ? 'relic'
          : options.goldenRun || rng() >= 0.45
          ? 'coin_bundle'
          : 'potion_blue';

      chests.push({
        id: nextChestId++,
        x: (cx + 0.5) * WORLD_TILE,
        y: (cy + 0.5) * WORLD_TILE,
        opened: false,
        isMimic,
        shiverPhase: rng() * Math.PI * 2,
        reward,
        relicId: reward === 'relic' ? relicId : undefined,
      });
      markOccupied(cx, cy);
    });

    // Enemy pools escalating across all 30 floors
    const poolByTier: EnemyKind[][] = [
      ['slime', 'slime', 'rat', 'bat'], // 1
      ['slime', 'rat', 'bat', 'ghost'], // 2
      ['rat', 'bat', 'ghost', 'crab', 'cyclops'], // 3
      ['bat', 'ghost', 'crab', 'cyclops', 'slime'], // 4
      ['bat', 'ghost', 'crab', 'cyclops'], // 5 boss
      ['rat', 'bat', 'ghost', 'crab', 'cyclops'], // 6
      ['ghost', 'crab', 'cyclops', 'rat', 'bat'], // 7
      ['ghost', 'crab', 'cyclops', 'mimic', 'bat'], // 8
      ['ghost', 'crab', 'cyclops', 'cyclops', 'bat'], // 9
      ['ghost', 'crab', 'cyclops', 'cyclops', 'bat'], // 10 boss
      ['rat', 'bat', 'ghost', 'crab', 'cyclops', 'mimic'], // 11-15
      ['ghost', 'crab', 'cyclops', 'cyclops', 'mimic'], // 16-20
      ['ghost', 'cyclops', 'cyclops', 'crab', 'mimic', 'bat'], // 21-24
      ['cyclops', 'cyclops', 'ghost', 'crab', 'mimic'], // 26-29
    ];
    const poolIdx =
      floorNumber <= 10
        ? floorNumber - 1
        : floorNumber <= 15
        ? 10
        : floorNumber <= 20
        ? 11
        : floorNumber <= 24
        ? 12
        : 13;
    const pool = poolByTier[poolIdx];
    const enemyCount = Math.min(22, 5 + Math.round(floorNumber * 0.65));

    const validEnemyCells: { x: number; y: number }[] = [];
    for (let y = 3; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const t = getTile(x, y);
        if (t !== 'floor' && t !== 'floor_pebble') continue;
        if (isOccupied(x, y)) continue;
        if (Math.hypot(x - playerSpawnTile.x, y - playerSpawnTile.y) < 6.5) continue;
        validEnemyCells.push({ x, y });
      }
    }
    for (let i = validEnemyCells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [validEnemyCells[i], validEnemyCells[j]] = [validEnemyCells[j], validEnemyCells[i]];
    }

    for (let i = 0; i < Math.min(enemyCount, validEnemyCells.length); i++) {
      const kind = pool[Math.floor(rng() * pool.length)];
      const cell = validEnemyCells[i];
      enemySpawns.push({
        kind,
        x: (cell.x + 0.5) * WORLD_TILE,
        y: (cell.y + 0.5) * WORLD_TILE,
      });
    }
  }

  // Convert any earth tile directly north of a floor tile into oriented stone masonry walls!
  const isSouthWalkableForWall = (t: TileKind): boolean =>
    t === 'floor' ||
    t === 'floor_pebble' ||
    t === 'floor_hatch' ||
    t === 'rail_h' ||
    t === 'rail_v' ||
    t === 'rail_tl' ||
    t === 'rail_tr' ||
    t === 'rail_bl' ||
    t === 'rail_br';

  const placedFountains: { x: number; y: number }[] = [];
  const fountainColsByRow = new Map<number, number[]>();
  const bannerColsByRow = new Map<number, number[]>();
  const isFarFromCols = (map: Map<number, number[]>, y: number, x: number, minDist: number) => {
    const arr = map.get(y);
    if (!arr) return true;
    return arr.every((cx) => Math.abs(cx - x) >= minDist);
  };
  const isFarFromFountains = (x: number, y: number, minDist: number) =>
    placedFountains.every((f) => Math.hypot(f.x - x, f.y - y) >= minDist);
  const recordCol = (map: Map<number, number[]>, y: number, x: number) => {
    const arr = map.get(y) ?? [];
    arr.push(x);
    map.set(y, arr);
  };

  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const curr = getTile(x, y);
      const south = getTile(x, y + 1);
      if (curr === 'earth' && isSouthWalkableForWall(south)) {
        const nearDoor =
          y === exitDoorTile.ty &&
          x >= exitDoorTile.tx - 2 &&
          x <= exitDoorTile.tx + 3;
        const canFountain =
          !nearDoor &&
          y >= 2 &&
          x >= 1 &&
          x < width - 1 &&
          getTile(x, y - 1) === 'earth' &&
          getTile(x, y - 2) === 'earth' &&
          getTile(x - 1, y - 1) === 'earth' &&
          getTile(x + 1, y - 1) === 'earth' &&
          isSouthWalkableForWall(getTile(x - 1, y + 1)) &&
          isSouthWalkableForWall(getTile(x + 1, y + 1)) &&
          (south === 'floor' || south === 'floor_pebble') &&
          !isOccupied(x, y + 1) &&
          isFarFromFountains(x, y, 4.2) &&
          isFarFromCols(bannerColsByRow, y, x, 2);
        const canBanner =
          !nearDoor &&
          isFarFromCols(bannerColsByRow, y, x, 3) &&
          isFarFromCols(fountainColsByRow, y, x, 2);

        const roll = rng();
        if (canBanner && roll < 0.24) {
          setTile(x, y, 'wall_banner');
          recordCol(bannerColsByRow, y, x);
          torchPositions.push({
            x: (x + 0.5) * WORLD_TILE,
            y: (y + 0.7) * WORLD_TILE,
            color: '#feae34',
          });
        } else if (canFountain && roll < 0.42) {
          setTile(x, y - 1, 'wall_fountain_top');
          setTile(x, y, 'wall_fountain_mid');
          setTile(x, y + 1, 'floor_basin');
          markOccupied(x, y + 1);
          recordCol(fountainColsByRow, y, x);
          placedFountains.push({ x, y });
          torchPositions.push({
            x: (x + 0.5) * WORLD_TILE,
            y: (y + 1.0) * WORLD_TILE,
            color: '#3ee09c',
          });
        } else if (roll < 0.52 && !nearDoor) {
          setTile(x, y, 'wall_grate');
        } else {
          setTile(x, y, 'wall');
        }
      }
    }
  }

  // Place iconic double exit door (closed until all enemies on floor are defeated)
  setTile(exitDoorTile.tx, exitDoorTile.ty, 'wall_door_closed_l');
  setTile(exitDoorTile.tx + 1, exitDoorTile.ty, 'wall_door_closed_r');
  setTile(exitDoorTile.tx, exitDoorTile.ty + 1, 'floor');
  setTile(exitDoorTile.tx + 1, exitDoorTile.ty + 1, 'floor');

  // Ensure safe 3x3 floor around player spawn too
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const t = getTile(playerSpawnTile.x + dx, playerSpawnTile.y + dy);
      if (isSolidTile(t)) {
        setTile(playerSpawnTile.x + dx, playerSpawnTile.y + dy, 'floor');
      }
    }
  }

  if (
    exitDoorTile.tx - 1 >= 0 &&
    (getTile(exitDoorTile.tx - 1, exitDoorTile.ty) === 'wall' ||
      getTile(exitDoorTile.tx - 1, exitDoorTile.ty) === 'wall_grate')
  ) {
    setTile(exitDoorTile.tx - 1, exitDoorTile.ty, 'wall_banner');
    torchPositions.push({
      x: (exitDoorTile.tx - 0.5) * WORLD_TILE,
      y: (exitDoorTile.ty + 0.7) * WORLD_TILE,
      color: '#feae34',
    });
  }
  if (
    exitDoorTile.tx + 2 < width &&
    (getTile(exitDoorTile.tx + 2, exitDoorTile.ty) === 'wall' ||
      getTile(exitDoorTile.tx + 2, exitDoorTile.ty) === 'wall_grate')
  ) {
    setTile(exitDoorTile.tx + 2, exitDoorTile.ty, 'wall_banner');
    torchPositions.push({
      x: (exitDoorTile.tx + 2.5) * WORLD_TILE,
      y: (exitDoorTile.ty + 0.7) * WORLD_TILE,
      color: '#feae34',
    });
  }

  return {
    floorNumber,
    width,
    height,
    tiles,
    props,
    traps,
    chests,
    enemySpawns,
    playerSpawn: {
      x: (playerSpawnTile.x + 0.5) * WORLD_TILE,
      y: (playerSpawnTile.y + 0.5) * WORLD_TILE,
    },
    exitDoorTile,
    exitDoorWorld: {
      x: (exitDoorTile.tx + 1) * WORLD_TILE,
      y: (exitDoorTile.ty + 1.05) * WORLD_TILE,
    },
    torchPositions,
    isBossFloor,
    themeNameFa:
      floorNumber > 30
        ? `برج بی‌پایان · طبقه ${floorNumber.toLocaleString('fa-IR')}`
        : FLOOR_THEMES_FA[floorNumber] ?? 'سیاه‌چال عمیق',
    floorStyle,
    layoutNameFa: LAYOUT_NAMES_FA[layout],
  };
}
