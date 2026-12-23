export interface JoystickVector {
  x: number;
  y: number;
  knobX: number;
  knobY: number;
}

/**
 * Pure helper mapping screen pointer delta from a joystick center to normalized
 * game movement vector and visual local knob offset.
 * When the stage is CSS-rotated +90deg clockwise (forced landscape on portrait phones),
 * screen +Y maps to local +X and screen -X maps to local +Y.
 */
export function mapJoystickDelta(
  screenDx: number,
  screenDy: number,
  rotated: boolean,
  maxRadius: number,
  deadzone = 0.12
): JoystickVector {
  const lx = rotated ? screenDy : screenDx;
  const ly = rotated ? -screenDx : screenDy;

  const dist = Math.hypot(lx, ly);
  if (dist < 0.001) {
    return { x: 0, y: 0, knobX: 0, knobY: 0 };
  }

  const clampedDist = Math.min(dist, maxRadius);
  const nx = lx / dist;
  const ny = ly / dist;
  const knobX = nx * clampedDist;
  const knobY = ny * clampedDist;

  const ratio = clampedDist / maxRadius;
  if (ratio < deadzone) {
    return { x: 0, y: 0, knobX, knobY };
  }

  const scaled = (ratio - deadzone) / (1 - deadzone);
  return {
    x: nx * scaled,
    y: ny * scaled,
    knobX,
    knobY,
  };
}

export function detectTouchMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
  const touchPoints = navigator.maxTouchPoints ?? 0;
  return coarse || noHover || touchPoints > 0;
}

/**
 * Attempts native landscape orientation lock (supported on Android Chrome/Edge/Firefox).
 * Returns true if native orientation lock succeeded, false when CSS rotation fallback is needed.
 */
export async function tryLockNativeLandscape(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen().catch(() => {});
      }
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: 'landscape' | 'portrait' | 'natural') => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      return true;
    }
  } catch {
    // Expected on iOS Safari or restricted webviews; caller falls back to CSS landscape rotation
  }
  return false;
}

export function tryUnlockNativeOrientation(): void {
  if (typeof window === 'undefined') return;
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    orientation?.unlock?.();
  } catch {
    // ignore
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
  } catch {
    // ignore
  }
}
