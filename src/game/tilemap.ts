import type { PropKind, SpriteCoord, TileKind } from './types';

export const TILEMAP_SRC = '/assets/aistudio/tilemap_5653222a.png';
export const SHEET_TILE_SIZE = 16;
export const SHEET_GAP = 1;
export const SHEET_STRIDE = SHEET_TILE_SIZE + SHEET_GAP; // 17px verified across all 12x11 tiles

export const TILE_SPRITES: Record<TileKind, SpriteCoord> = {
  void: { col: 0, row: 0 },
  earth: { col: 1, row: 0 },
  wall: { col: 4, row: 3 },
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
  floor_basin: { col: 8, row: 2 },
  floor_hatch: { col: 6, row: 5 },
  pillar_top: { col: 6, row: 0 },
  pillar_mid: { col: 6, row: 1 },
  rail_h: { col: 10, row: 5 },
  rail_v: { col: 9, row: 6 },
  rail_tl: { col: 9, row: 5 },
  rail_tr: { col: 11, row: 5 },
  rail_bl: { col: 9, row: 7 },
  rail_br: { col: 11, row: 7 },
  pit: { col: 4, row: 1 },
};

export const FLOOR_VARIANTS: SpriteCoord[] = [
  { col: 0, row: 4 },
  { col: 1, row: 4 },
  { col: 2, row: 4 },
  { col: 3, row: 4 },
  { col: 4, row: 4 },
  { col: 5, row: 4 },
];

export const EARTH_VARIANTS: SpriteCoord[] = [
  { col: 1, row: 0 },
  { col: 1, row: 0 },
  { col: 1, row: 0 },
  { col: 3, row: 0 },
  { col: 3, row: 0 },
  { col: 1, row: 0 },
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
  loaded: boolean;
}

export function loadTileSheet(onLoad?: () => void): TileSheetAssets {
  const img = new Image();
  const whiteCanvas = document.createElement('canvas');
  const assets: TileSheetAssets = {
    image: img,
    whiteSheet: whiteCanvas,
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
