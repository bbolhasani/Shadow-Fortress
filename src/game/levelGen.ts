import {
  WORLD_TILE,
  type ChestEntity,
  type EnemyKind,
  type FloorData,
  type PropEntity,
  type PropKind,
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
  11: 'دالان استخوان‌ها',
  12: 'معدن نفرین‌شده',
  13: 'انبار باروت',
  14: 'میدان خونین',
  15: 'معبد تاریکی مطلق',
  16: 'راهروی شبح‌ها',
  17: 'معدن فراموش‌شده',
  18: 'تالار زرین سقوط‌کرده',
  19: 'آستانه ابدیت',
  20: 'تاج‌وتخت پادشاه سایه‌ها',
};

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function generateFloor(floorNumber: number, seed = 1007 + floorNumber * 7919): FloorData {
  const rng = createRng(seed);
  const isBossFloor = floorNumber % 5 === 0;
  const width = isBossFloor ? 22 : 28;
  const height = isBossFloor ? 18 : 22;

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
        setTile(x, y, rng() < 0.06 ? 'floor_pebble' : 'floor');
      }
    }
  };

  const props: PropEntity[] = [];
  const chests: ChestEntity[] = [];
  const enemySpawns: { kind: EnemyKind; x: number; y: number }[] = [];
  const torchPositions: { x: number; y: number; color: string }[] = [];
  let nextPropId = 1;
  let nextChestId = 1;

  const occupiedCells = new Set<string>();
  const markOccupied = (x: number, y: number) => occupiedCells.add(`${x},${y}`);
  const isOccupied = (x: number, y: number) => occupiedCells.has(`${x},${y}`);

  let playerSpawnTile = { x: Math.floor(width / 2), y: height - 5 };
  let exitDoorTile = { tx: Math.floor(width / 2) - 1, ty: 2 };

  if (isBossFloor) {
    // Grand symmetrical boss chamber
    const arena: Rect = { x: 3, y: 4, w: width - 6, h: height - 7 };
    carveFloor(arena);

    // 4 flanking pillars with plenty of open room around them
    const pillarCols = [6, width - 7];
    const pillarRows = [7, height - 6];
    for (const px of pillarCols) {
      for (const py of pillarRows) {
        setTile(px, py - 1, 'pillar_top');
        setTile(px, py, 'pillar_mid');
        markOccupied(px, py - 1);
        markOccupied(px, py);
      }
    }

    // Center floor basin decorative accent (walkable!)
    setTile(Math.floor(width / 2), Math.floor(height / 2) - 1, 'floor_hatch');

    playerSpawnTile = { x: Math.floor(width / 2), y: height - 5 };
    exitDoorTile = { tx: Math.floor(width / 2) - 1, ty: 3 };

    // Supply barrels in corners
    const cornerSpots = [
      [4, 5], [5, 5], [width - 5, 5], [width - 6, 5],
      [4, height - 4], [width - 5, height - 4],
    ];
    for (const [bx, by] of cornerSpots) {
      if (!isOccupied(bx, by)) {
        props.push({
          id: nextPropId++,
          kind: rng() < 0.6 ? 'barrel' : 'crate',
          x: (bx + 0.5) * WORLD_TILE,
          y: (by + 0.5) * WORLD_TILE,
          hp: 18,
          maxHp: 18,
          destructible: true,
          solid: true,
          hitFlash: 0,
        });
        markOccupied(bx, by);
      }
    }

    // Pre-boss helpful potion chest on the right side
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

    // Boss + initial minions (escalating escort across milestone floors 5, 10, 15, 20)
    enemySpawns.push({
      kind: 'boss',
      x: (width / 2) * WORLD_TILE,
      y: 7.5 * WORLD_TILE,
    });
    if (floorNumber >= 20) {
      enemySpawns.push({ kind: 'cyclops', x: 6.5 * WORLD_TILE, y: 8.5 * WORLD_TILE });
      enemySpawns.push({ kind: 'cyclops', x: (width - 6.5) * WORLD_TILE, y: 8.5 * WORLD_TILE });
      enemySpawns.push({ kind: 'ghost', x: 8 * WORLD_TILE, y: 5.8 * WORLD_TILE });
      enemySpawns.push({ kind: 'ghost', x: (width - 8) * WORLD_TILE, y: 5.8 * WORLD_TILE });
      enemySpawns.push({ kind: 'bat', x: 5.5 * WORLD_TILE, y: 6.2 * WORLD_TILE });
      enemySpawns.push({ kind: 'bat', x: (width - 5.5) * WORLD_TILE, y: 6.2 * WORLD_TILE });
    } else if (floorNumber >= 15) {
      enemySpawns.push({ kind: 'cyclops', x: 6.5 * WORLD_TILE, y: 8.5 * WORLD_TILE });
      enemySpawns.push({ kind: 'ghost', x: (width - 6.5) * WORLD_TILE, y: 8.5 * WORLD_TILE });
      enemySpawns.push({ kind: 'crab', x: 8.5 * WORLD_TILE, y: 6 * WORLD_TILE });
      enemySpawns.push({ kind: 'bat', x: (width - 8.5) * WORLD_TILE, y: 6 * WORLD_TILE });
    } else if (floorNumber >= 10) {
      enemySpawns.push({ kind: 'ghost', x: 6.5 * WORLD_TILE, y: 8.5 * WORLD_TILE });
      enemySpawns.push({ kind: 'ghost', x: (width - 6.5) * WORLD_TILE, y: 8.5 * WORLD_TILE });
      enemySpawns.push({ kind: 'bat', x: 8 * WORLD_TILE, y: 6 * WORLD_TILE });
      enemySpawns.push({ kind: 'bat', x: (width - 8) * WORLD_TILE, y: 6 * WORLD_TILE });
    } else {
      enemySpawns.push({ kind: 'bat', x: 7 * WORLD_TILE, y: 8 * WORLD_TILE });
      enemySpawns.push({ kind: 'slime', x: (width - 7) * WORLD_TILE, y: 8 * WORLD_TILE });
    }
  } else {
    // Connected multi-room dungeon floor
    const startRoom: Rect = { x: 9, y: 14, w: 10, h: 6 };
    const mainHall: Rect = { x: 6, y: 7, w: 16, h: 6 };
    const exitRoom: Rect = { x: 9, y: 3, w: 10, h: 4 };
    const westWing: Rect = { x: 2, y: 8, w: 5, h: 6 };
    const eastWing: Rect = { x: 21, y: 8, w: 5, h: 6 };

    carveFloor(startRoom);
    carveFloor(mainHall);
    carveFloor(exitRoom);
    if (floorNumber % 2 === 1 || floorNumber >= 3) {
      carveFloor(westWing);
      carveFloor(eastWing);
    } else {
      // Alternate room shape for Floor 2 & 4
      carveFloor({ x: 3, y: 10, w: 4, h: 7 });
      carveFloor({ x: 21, y: 5, w: 4, h: 7 });
    }

    // Wide connectors (>= 2-3 tiles wide so player never gets wedged)
    carveFloor({ x: 12, y: 12, w: 4, h: 3 });
    carveFloor({ x: 12, y: 6, w: 4, h: 3 });

    playerSpawnTile = { x: 14, y: 17 };
    exitDoorTile = { tx: 13, ty: 2 };

    // Decorative floor rails on Mine floors (Floor 3, 7, 12, 17)
    if (floorNumber === 3 || floorNumber === 7 || floorNumber === 12 || floorNumber === 17) {
      setTile(4, 9, 'rail_tl');
      setTile(5, 9, 'rail_tr');
      setTile(4, 10, 'rail_v');
      setTile(5, 10, 'rail_v');
      setTile(4, 11, 'rail_bl');
      setTile(5, 11, 'rail_br');
      props.push({
        id: nextPropId++,
        kind: 'minecart',
        x: 5.5 * WORLD_TILE,
        y: 10.5 * WORLD_TILE,
        hp: 999,
        maxHp: 999,
        destructible: false,
        solid: true,
        hitFlash: 0,
      });
      markOccupied(5, 10);
      for (let rx = 7; rx <= 20; rx++) {
        if (rx !== 13 && rx !== 14) setTile(rx, 10, 'rail_h');
      }
    }

    // Pillars in main hall (keeping center 4-tile path wide open)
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
      if (getTile(px, py) !== 'earth' && getTile(px, py - 1) !== 'earth') {
        setTile(px, py - 1, 'pillar_top');
        setTile(px, py, 'pillar_mid');
        markOccupied(px, py - 1);
        markOccupied(px, py);
      }
    }

    // Gravestones in crypt floors (Floor 2, 8, 11, 16)
    if (floorNumber === 2 || floorNumber === 8 || floorNumber === 11 || floorNumber === 16) {
      const graves: [number, number, PropKind][] = [
        [4, 11, 'gravestone'],
        [5, 14, 'cross'],
        [22, 6, 'gravestone'],
        [23, 9, 'cross'],
      ];
      for (const [gx, gy, gk] of graves) {
        if (getTile(gx, gy) === 'floor' || getTile(gx, gy) === 'floor_pebble') {
          props.push({
            id: nextPropId++,
            kind: gk,
            x: (gx + 0.5) * WORLD_TILE,
            y: (gy + 0.5) * WORLD_TILE,
            hp: 999,
            maxHp: 999,
            destructible: false,
            solid: true,
            hitFlash: 0,
          });
          markOccupied(gx, gy);
        }
      }
    }

    // Guard room armory table & stool in start room corners
    const armoryProps: [number, number, PropKind][] = [
      [10, 18, 'table'],
      [11, 18, 'stool'],
    ];
    for (const [ax, ay, ak] of armoryProps) {
      if (!isOccupied(ax, ay)) {
        props.push({
          id: nextPropId++,
          kind: ak,
          x: (ax + 0.5) * WORLD_TILE,
          y: (ay + 0.5) * WORLD_TILE,
          hp: 40,
          maxHp: 40,
          destructible: false,
          solid: true,
          hitFlash: 0,
        });
        markOccupied(ax, ay);
      }
    }

    // Destructible barrels and crates scattered along room edges
    const edgeCandidates: { x: number; y: number }[] = [];
    for (let y = 3; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const t = getTile(x, y);
        if (t !== 'floor' && t !== 'floor_pebble') continue;
        // Never block spawn zone (radius 2.5) or exit zone
        if (Math.hypot(x - playerSpawnTile.x, y - playerSpawnTile.y) < 3.1) continue;
        if (Math.hypot(x - (exitDoorTile.tx + 0.5), y - (exitDoorTile.ty + 1.5)) < 2.6) continue;
        if (isOccupied(x, y)) continue;
        // Prefer wall-adjacent tiles
        const touchesEarth =
          getTile(x - 1, y) === 'earth' ||
          getTile(x + 1, y) === 'earth' ||
          getTile(x, y - 1) === 'earth' ||
          getTile(x, y + 1) === 'earth';
        if (touchesEarth) edgeCandidates.push({ x, y });
      }
    }

    // Shuffle edge candidates
    for (let i = edgeCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [edgeCandidates[i], edgeCandidates[j]] = [edgeCandidates[j], edgeCandidates[i]];
    }

    const barrelCount = 7 + Math.min(floorNumber, 4);
    for (let i = 0; i < Math.min(barrelCount, edgeCandidates.length); i++) {
      const cell = edgeCandidates[i];
      if (cell.x >= 12 && cell.x <= 15) continue; // keep main vertical avenue clear
      props.push({
        id: nextPropId++,
        kind: rng() < 0.58 ? 'barrel' : 'crate',
        x: (cell.x + 0.5) * WORLD_TILE,
        y: (cell.y + 0.5) * WORLD_TILE,
        hp: 16,
        maxHp: 16,
        destructible: true,
        solid: true,
        hitFlash: 0,
      });
      markOccupied(cell.x, cell.y);
    }

    // Treasure chests (west & east wings — guaranteed reward + occasional mimic on Floor 2+)
    const chestSpots: [number, number][] =
      floorNumber === 9 ||
      floorNumber === 13 ||
      floorNumber === 14 ||
      floorNumber === 18 ||
      floorNumber === 19
        ? [
            [3, 10],
            [23, 10],
            [10, 4],
            [17, 4],
          ]
        : floorNumber % 2 === 1 || floorNumber >= 3
        ? [
            [3, 10],
            [23, 10],
          ]
        : [
            [4, 13],
            [22, 7],
          ];

    chestSpots.forEach(([cx, cy], idx) => {
      const isMimic = floorNumber >= 2 && idx === 1 && rng() < (floorNumber >= 6 ? 0.65 : 0.5);
      const reward =
        idx === 0
          ? floorNumber === 1 ||
            floorNumber === 3 ||
            floorNumber === 6 ||
            floorNumber === 11 ||
            floorNumber === 16
            ? 'weapon_upgrade'
            : 'potion_red'
          : idx === 2
          ? 'potion_red'
          : rng() < 0.5
          ? 'potion_blue'
          : 'coin_bundle';

      chests.push({
        id: nextChestId++,
        x: (cx + 0.5) * WORLD_TILE,
        y: (cy + 0.5) * WORLD_TILE,
        opened: false,
        isMimic,
        shiverPhase: rng() * Math.PI * 2,
        reward,
      });
      markOccupied(cx, cy);
    });

    // Enemy spawning with multi-knob difficulty ramp across all 20 floors
    const poolByFloor: EnemyKind[][] = [
      ['slime', 'slime', 'rat', 'bat'],
      ['slime', 'rat', 'bat', 'ghost'],
      ['rat', 'bat', 'ghost', 'crab', 'cyclops'],
      ['bat', 'ghost', 'crab', 'cyclops', 'slime'],
      ['bat', 'ghost', 'crab', 'cyclops'], // 5 is boss
      ['rat', 'bat', 'ghost', 'crab', 'cyclops'],
      ['ghost', 'crab', 'cyclops', 'rat', 'bat'],
      ['ghost', 'crab', 'cyclops', 'mimic', 'bat'],
      ['ghost', 'crab', 'cyclops', 'cyclops', 'bat'],
      ['ghost', 'crab', 'cyclops', 'cyclops', 'bat'], // 10 is boss
      ['rat', 'bat', 'ghost', 'crab', 'cyclops', 'mimic'],
      ['ghost', 'crab', 'cyclops', 'cyclops', 'bat'],
      ['rat', 'ghost', 'crab', 'cyclops', 'mimic'],
      ['ghost', 'crab', 'cyclops', 'cyclops', 'mimic'],
      ['ghost', 'crab', 'cyclops', 'cyclops', 'bat'], // 15 is boss
      ['ghost', 'ghost', 'crab', 'cyclops', 'mimic'],
      ['crab', 'crab', 'cyclops', 'cyclops', 'ghost'],
      ['ghost', 'crab', 'cyclops', 'mimic', 'bat'],
      ['ghost', 'cyclops', 'cyclops', 'crab', 'mimic'],
    ];
    const pool = poolByFloor[Math.min(floorNumber - 1, poolByFloor.length - 1)];
    const enemyCount = Math.min(20, 5 + Math.round(floorNumber * 0.9));

    const validEnemyCells: { x: number; y: number }[] = [];
    for (let y = 3; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const t = getTile(x, y);
        if (t !== 'floor' && t !== 'floor_pebble') continue;
        if (isOccupied(x, y)) continue;
        // Keep opening spawn area safe and clear (>= 6.5 tiles away from player!)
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

  // Convert any earth tile directly north of a floor tile into stone masonry walls!
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const curr = getTile(x, y);
      const south = getTile(x, y + 1);
      const isSouthFloor =
        south === 'floor' ||
        south === 'floor_pebble' ||
        south === 'floor_hatch' ||
        south === 'rail_h' ||
        south === 'rail_v' ||
        south === 'rail_tl' ||
        south === 'rail_tr' ||
        south === 'rail_bl' ||
        south === 'rail_br';
      if (curr === 'earth' && isSouthFloor) {
        const roll = rng();
        if (roll < 0.16) {
          setTile(x, y, 'wall_banner');
          torchPositions.push({
            x: (x + 0.5) * WORLD_TILE,
            y: (y + 0.7) * WORLD_TILE,
            color: '#feae34',
          });
        } else if (roll < 0.25 && y > 0 && getTile(x, y - 1) === 'earth') {
          setTile(x, y - 1, 'wall_fountain_top');
          setTile(x, y, 'wall_fountain_mid');
          setTile(x, y + 1, 'floor_basin');
          torchPositions.push({
            x: (x + 0.5) * WORLD_TILE,
            y: (y + 1.0) * WORLD_TILE,
            color: '#3ee09c',
          });
        } else if (roll < 0.36) {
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
  // Ensure clear floor right below exit door
  setTile(exitDoorTile.tx, exitDoorTile.ty + 1, 'floor');
  setTile(exitDoorTile.tx + 1, exitDoorTile.ty + 1, 'floor');
  // Add flanking banners next to exit door!
  if (exitDoorTile.tx - 1 >= 0 && getTile(exitDoorTile.tx - 1, exitDoorTile.ty) === 'wall') {
    setTile(exitDoorTile.tx - 1, exitDoorTile.ty, 'wall_banner');
    torchPositions.push({
      x: (exitDoorTile.tx - 0.5) * WORLD_TILE,
      y: (exitDoorTile.ty + 0.7) * WORLD_TILE,
      color: '#feae34',
    });
  }
  if (exitDoorTile.tx + 2 < width && getTile(exitDoorTile.tx + 2, exitDoorTile.ty) === 'wall') {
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
    themeNameFa: FLOOR_THEMES_FA[floorNumber] ?? 'سیاه‌چال عمیق',
  };
}
