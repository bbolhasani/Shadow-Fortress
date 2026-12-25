import type { PropKind, SpriteCoord, TileKind } from './types';

export const TILEMAP_SRC = '/assets/aistudio/tilemap_5653222a.png';
export const SHEET_TILE_SIZE = 16;
export const SHEET_GAP = 1;
export const SHEET_STRIDE = SHEET_TILE_SIZE + SHEET_GAP; // 17px verified across all 12x11 tiles

export const TILE_SPRITES: Record<TileKind, SpriteCoord> = {
  void: { col: 0, row: 0 },
  earth: { col: 0, row: 0 },
  wall: { col: 1, row: 3 },
  wall_banner: { col: 5, row: 2 },
  wall_grate: { col: 4, row: 2 },
  wall_fountain_top: { col: 8, row: 0 },
  wall_fountain_mid: { col: 8, row: 1 },
  wall_door_closed_l: { col: 10, row: 3 },
  wall_door_closed_r: { col: 11, row: 3 },
  wall_door_open_l: { col: 10, row: 2 },
  wall_door_open_r: { col: 11, row: 2 },
  floor: { col: 0, row: 4 },
  floor_pebble: { col: 6, row: 3 },
  floor_basin: { col: 8, row: 3 },
  floor_hatch: { col: 6, row: 5 },
  pillar_top: { col: 6, row: 0 },
  pillar_mid: { col: 6, row: 1 },
  rail_h: { col: 10, row: 5 },
  rail_v: { col: 9, row: 6 },
  rail_tl: { col: 9, row: 5 },
  rail_tr: { col: 11, row: 5 },
  rail_bl: { col: 9, row: 7 },
  rail_br: { col: 11, row: 7 },
  pit: { col: 4, row: 0 },
};

export const WALL_RUN_SPRITES = {
  left: { col: 4, row: 3 },
  midA: { col: 4, row: 3 },
  midB: { col: 4, row: 3 },
  right: { col: 4, row: 3 },
  single: { col: 4, row: 3 },
} as const;

export const DOOR_ARCH_SPRITES = {
  left: { col: 10, row: 0 },
  right: { col: 11, row: 0 },
} as const;

export const RAIL_SPRITES = {
  hTop: { col: 10, row: 5 },
  hBot: { col: 10, row: 7 },
  hLeftEnd: { col: 7, row: 6 },
  hRightEnd: { col: 8, row: 6 },
  vLeft: { col: 9, row: 6 },
  vRight: { col: 11, row: 6 },
  vTopEnd: { col: 7, row: 5 },
  vBotEnd: { col: 8, row: 5 },
} as const;

export const FENCE_SPRITES = {
  left: { col: 4, row: 6 },
  mid: { col: 5, row: 6 },
  right: { col: 6, row: 6 },
} as const;

export const MINECART_SPRITES = {
  horizontal: { col: 6, row: 4 },
  vertical: { col: 7, row: 4 },
} as const;

export const FLOOR_VARIANTS: SpriteCoord[] = [
  { col: 0, row: 4 },
  { col: 0, row: 4 },
  { col: 0, row: 4 },
  { col: 0, row: 4 },
  { col: 0, row: 4 },
  { col: 0, row: 4 },
  { col: 0, row: 4 },
  { col: 1, row: 4 },
];

export const EARTH_VARIANTS: SpriteCoord[] = [
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: 1 },
  { col: 0, row: 2 },
];

export const PROP_SPRITES: Record<PropKind, SpriteCoord> = {
  barrel: { col: 10, row: 6 },
  explosive_barrel: { col: 10, row: 6 },
  crate: { col: 3, row: 5 },
  table: { col: 0, row: 6 },
  stool: { col: 1, row: 6 },
  gravestone: { col: 5, row: 5 },
  cross: { col: 4, row: 5 },
  minecart: { col: 6, row: 4 },
  fence: { col: 5, row: 6 },
};

export const ITEM_SPRITES = {
  chestClosed: { col: 5, row: 7 },
  chestClosedDark: { col: 6, row: 7 },
  chestOpen: { col: 7, row: 7 },
  chestMimic: { col: 8, row: 7 },
  potionRed: { col: 7, row: 9 },
  potionBlue: { col: 8, row: 9 },
  potionGreen: { col: 6, row: 9 },
  potionGray: { col: 5, row: 9 },
  vialRed: { col: 7, row: 10 },
  vialBlue: { col: 8, row: 10 },
  shield: { col: 6, row: 8 },
  buckler: { col: 5, row: 8 },
} as const;

export interface TileSheetAssets {
  image: HTMLImageElement;
  whiteSheet: HTMLCanvasElement;
  pillarTopClean: HTMLCanvasElement;
  pillarMidClean: HTMLCanvasElement;
  loaded: boolean;
}

function makeCleanPillarTile(img: HTMLImageElement, coord: SpriteCoord): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SHEET_TILE_SIZE;
  c.height = SHEET_TILE_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(
    img,
    coord.col * SHEET_STRIDE,
    coord.row * SHEET_STRIDE,
    SHEET_TILE_SIZE,
    SHEET_TILE_SIZE,
    0,
    0,
    SHEET_TILE_SIZE,
    SHEET_TILE_SIZE
  );
  const id = ctx.getImageData(0, 0, SHEET_TILE_SIZE, SHEET_TILE_SIZE);
  const d = id.data;
  // Strip outer #763b36 brown wall background baked into Kenney's pillar tiles
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] === 0x76 && d[i + 1] === 0x3b && d[i + 2] === 0x36) {
      d[i + 3] = 0;
    }
  }
  ctx.putImageData(id, 0, 0);
  return c;
}

export function loadTileSheet(onLoad?: () => void): TileSheetAssets {
  const img = new Image();
  const whiteCanvas = document.createElement('canvas');
  const assets: TileSheetAssets = {
    image: img,
    whiteSheet: whiteCanvas,
    pillarTopClean: document.createElement('canvas'),
    pillarMidClean: document.createElement('canvas'),
    loaded: false,
  };

  img.onload = () => {
    whiteCanvas.width = img.width;
    whiteCanvas.height = img.height;
    const wctx = whiteCanvas.getContext('2d');
    if (wctx) {
      wctx.drawImage(img, 0, 0);
      wctx.globalCompositeOperation = 'source-in';
      wctx.fillStyle = '#fff9eb';
      wctx.fillRect(0, 0, img.width, img.height);
    }
    assets.pillarTopClean = makeCleanPillarTile(img, TILE_SPRITES.pillar_top);
    assets.pillarMidClean = makeCleanPillarTile(img, TILE_SPRITES.pillar_mid);
    assets.loaded = true;
    onLoad?.();
  };
  img.src = TILEMAP_SRC;
  return assets;
}

export function drawTileSprite(
  ctx: CanvasRenderingContext2D,
  sheet: TileSheetAssets,
  coord: SpriteCoord,
  dx: number,
  dy: number,
  dw = 16,
  dh = 16,
  useWhiteFlash = false
): void {
  if (!sheet.loaded) return;
  const sx = coord.col * SHEET_STRIDE;
  const sy = coord.row * SHEET_STRIDE;
  const src = useWhiteFlash ? sheet.whiteSheet : sheet.image;
  ctx.drawImage(src, sx, sy, SHEET_TILE_SIZE, SHEET_TILE_SIZE, dx, dy, dw, dh);
}
