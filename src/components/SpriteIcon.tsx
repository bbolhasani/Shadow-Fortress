import { SHEET_STRIDE, SHEET_TILE_SIZE, TILEMAP_SRC } from '../game/tilemap';
import type { SpriteCoord } from '../game/types';

interface SpriteIconProps {
  coord: SpriteCoord;
  size?: number;
  className?: string;
}

const SHEET_W = 203;
const SHEET_H = 186;

export function SpriteIcon({ coord, size = 32, className = '' }: SpriteIconProps) {
  const scale = size / SHEET_TILE_SIZE;
  const bgX = -coord.col * SHEET_STRIDE * scale;
  const bgY = -coord.row * SHEET_STRIDE * scale;

  return (
    <span
      aria-hidden="true"
      className={`pixel-canvas inline-block shrink-0 ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${TILEMAP_SRC})`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${SHEET_W * scale}px ${SHEET_H * scale}px`,
        backgroundPosition: `${bgX}px ${bgY}px`,
      }}
    />
  );
}
