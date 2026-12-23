import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MobileControls } from './components/MobileControls';
import { StatusModal } from './components/StatusModal';
import { StudioIntro } from './components/StudioIntro';
import { TitleOverlay } from './components/TitleOverlay';
import { DungeonEngine } from './game/engine';
import {
  detectTouchMobile,
  tryLockNativeLandscape,
  tryUnlockNativeOrientation,
} from './game/mobile';
import { MAX_FLOORS, type HeroId, type HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  heroId: 'knight',
  hp: 5,
  maxHp: 5,
  shield: 1,
  potions: 1,
  coins: 0,
  score: 0,
  bestScore: 0,
  isNewRecord: false,
  rank: 'D',
  floor: 1,
  maxFloors: MAX_FLOORS,
  floorThemeFa: 'تالار نگهبانان',
  enemiesRemaining: 7,
  doorOpen: false,
  weaponId: 'sword',
  weaponNameFa: 'شمشیر فولادی',
  dashReadyRatio: 1,
  muted: false,
  bossNameFa: null,
  bossHp: 0,
  bossMaxHp: 1,
  comboCount: 0,
  comboMultiplier: 1,
  comboRatio: 0,
  maxCombo: 0,
  elapsedSeconds: 0,
  killsTotal: 0,
  damageTaken: 0,
  perfectFloors: 0,
  perfectDodges: 0,
  lastBonusLabel: null,
  bannerMessage: null,
  topScores: [],
};

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DungeonEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchMobile());
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [forcedLandscape, setForcedLandscape] = useState(false);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });

  // Track physical device orientation & clear forced CSS rotation once physically landscape
  useEffect(() => {
    const updateOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) {
        setForcedLandscape(false);
      }
    };
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    const mq = window.matchMedia?.('(orientation: portrait)');
    mq?.addEventListener?.('change', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      mq?.removeEventListener?.('change', updateOrientation);
    };
  }, []);

  // Dynamically switch into touch mode the instant a real touch pointer occurs
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setIsTouchDevice(true);
        engineRef.current?.setTouchMode(true);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const engine = new DungeonEngine(host, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    engine.setTouchMode(detectTouchMobile());
    engine.start();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setIntroActive(false);
      engine.startGame();
    } else {
      engine.setIntroActive(true);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTouchMode(isTouchDevice);
  }, [isTouchDevice]);

  useEffect(() => {
    engineRef.current?.setIntroActive(showIntro);
  }, [showIntro]);

  // Trigger a clean resize pass when toggling CSS forced-landscape
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => window.cancelAnimationFrame(id);
  }, [forcedLandscape]);

  const handleToggleRotate = useCallback(async () => {
    if (forcedLandscape) {
      setForcedLandscape(false);
      tryUnlockNativeOrientation();
      return;
    }
    if (isPortrait) {
      await tryLockNativeLandscape();
      await new Promise((r) => window.setTimeout(r, 80));
      if (window.innerHeight > window.innerWidth) {
        setForcedLandscape(true);
      }
    } else {
      tryUnlockNativeOrientation();
    }
  }, [forcedLandscape, isPortrait]);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
    engineRef.current?.setIntroActive(false);
  }, []);

  const handleSelectHero = useCallback((id: HeroId) => {
    engineRef.current?.selectHero(id);
  }, []);

  const handleStart = useCallback(async () => {
    // On mobile portrait, automatically rotate into landscape for best playability!
    if (isTouchDevice && isPortrait && !forcedLandscape) {
      await tryLockNativeLandscape();
      await new Promise((r) => window.setTimeout(r, 80));
      if (window.innerHeight > window.innerWidth) {
        setForcedLandscape(true);
      }
    }
    engineRef.current?.startGame();
  }, [forcedLandscape, isPortrait, isTouchDevice]);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleUsePotion = useCallback(() => {
    engineRef.current?.usePotion();
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualMove(x, y);
  }, []);

  const handleTouchAttackStart = useCallback(() => {
    engineRef.current?.setVirtualAttackHeld(true);
  }, []);

  const handleTouchAttackEnd = useCallback(() => {
    engineRef.current?.setVirtualAttackHeld(false);
  }, []);

  const handleTouchDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  return (
    <main
      className={
        forcedLandscape
          ? 'forced-landscape-stage bg-[#3f2631]'
          : 'relative h-dvh w-screen overflow-hidden bg-[#3f2631]'
      }
    >
      {/* Isolated Canvas Container (never re-rendered by HUD state changes) */}
      <div ref={hostRef} className="fixed inset-0 h-full w-full" />

      {showIntro && <StudioIntro onComplete={handleIntroComplete} />}

      {!showIntro && hud.phase === 'title' && (
        <TitleOverlay
          selectedHero={hud.heroId}
          bestScore={hud.bestScore}
          topScores={hud.topScores}
          isTouchDevice={isTouchDevice}
          forcedLandscape={forcedLandscape}
          onToggleRotate={handleToggleRotate}
          onSelectHero={handleSelectHero}
          onStart={handleStart}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <GameHud
            hud={hud}
            isTouchDevice={isTouchDevice}
            forcedLandscape={forcedLandscape}
            onToggleRotate={handleToggleRotate}
            onToggleMute={handleToggleMute}
            onTogglePause={handleTogglePause}
            onRestart={handleStart}
            onUsePotion={handleUsePotion}
          />

          {isTouchDevice && (
            <MobileControls
              rotated={forcedLandscape}
              dashReadyRatio={hud.dashReadyRatio}
              potions={hud.potions}
              hp={hud.hp}
              maxHp={hud.maxHp}
              onMove={handleTouchMove}
              onAttackStart={handleTouchAttackStart}
              onAttackEnd={handleTouchAttackEnd}
              onDash={handleTouchDash}
              onUsePotion={handleUsePotion}
            />
          )}
        </>
      )}

      <StatusModal
        hud={hud}
        onResume={handleTogglePause}
        onRestart={handleStart}
        onTitle={handleTitle}
      />
    </main>
  );
}
