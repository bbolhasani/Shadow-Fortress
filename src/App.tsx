import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { GameHud } from './components/GameHud';
import { MobileControls } from './components/MobileControls';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { StudioIntro } from './components/StudioIntro';
import { TitleOverlay } from './components/TitleOverlay';
import {
  buyHeroOnAccount,
  buyItemOnAccount,
  buyUpgradeOnAccount,
  logoutAccount,
  selectHeroOnAccount,
  syncRunOnAccount,
} from './game/accountService';
import { DungeonEngine } from './game/engine';
import {
  detectTouchMobile,
  tryLockNativeLandscape,
  tryUnlockNativeOrientation,
} from './game/mobile';
import { computeRunLoadout } from './game/rules';
import {
  HEROES,
  MAX_FLOORS,
  SHOP_CONSUMABLES,
  SHOP_UPGRADES,
  createDefaultUserProfile,
  type ConsumableId,
  type HeroId,
  type HudSnapshot,
  type RunRank,
  type UpgradeId,
  type UserProfile,
} from './game/types';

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

  // Account & Shop state (guest mode works immediately; logged-in saves inside ./data/users/)
  const [profile, setProfile] = useState<UserProfile>(() => createDefaultUserProfile('مهمان'));
  const [isGuest, setIsGuest] = useState(true);
  const [showAuth, setShowAuth] = useState(false);
  const [showShop, setShowShop] = useState(false);

  const profileRef = useRef(profile);
  const isGuestRef = useRef(isGuest);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    isGuestRef.current = isGuest;
  }, [isGuest]);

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
    engine.setOnRunFinished((summary: {
      coinsEarned: number;
      score: number;
      kills: number;
      floor: number;
      victory: boolean;
      finishRun: boolean;
      heroId: HeroId;
      rank: RunRank;
      consumedItems: ConsumableId[];
    }) => {
      if (isGuestRef.current) {
        setProfile((prev) => {
          const nextInv = { ...prev.inventory };
          for (const item of summary.consumedItems) {
            if (nextInv[item] > 0) nextInv[item] -= 1;
          }
          return {
            ...prev,
            walletCoins: prev.walletCoins + Math.max(0, summary.coinsEarned),
            inventory: nextInv,
            bestScore: summary.finishRun ? Math.max(prev.bestScore, summary.score) : prev.bestScore,
          };
        });
        return;
      }
      void syncRunOnAccount(summary)
        .then((updated) => setProfile(updated))
        .catch(() => {
          // keep local optimistic wallet if transient network issue
        });
    });

    engineRef.current = engine;
    engine.setTouchMode(detectTouchMobile());
    engine.start();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setIntroActive(false);
      engine.startGame(computeRunLoadout('knight', profileRef.current));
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
    // Pause keyboard game start while intro or modal is open
    engineRef.current?.setIntroActive(showIntro || showAuth || showShop);
  }, [showIntro, showAuth, showShop]);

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
  }, []);

  const handleAuthenticated = useCallback((loadedProfile: UserProfile) => {
    setProfile(loadedProfile);
    setIsGuest(false);
    setShowAuth(false);
    engineRef.current?.selectHero(loadedProfile.selectedHero);
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutAccount();
    const guest = createDefaultUserProfile('مهمان');
    setProfile(guest);
    setIsGuest(true);
    engineRef.current?.selectHero('knight');
  }, []);

  const handleSelectHero = useCallback(async (id: HeroId) => {
    if (!profileRef.current.unlockedHeroes.includes(id)) {
      setShowShop(true);
      return;
    }
    engineRef.current?.selectHero(id);
    if (isGuestRef.current) {
      setProfile((prev) => ({ ...prev, selectedHero: id }));
      return;
    }
    const updated = await selectHeroOnAccount(id);
    setProfile(updated);
  }, []);

  const handleBuyHero = useCallback(async (heroId: HeroId) => {
    if (isGuestRef.current) {
      const def = HEROES[heroId];
      if (profileRef.current.unlockedHeroes.includes(heroId)) return;
      if (profileRef.current.walletCoins < def.price) {
        throw new Error('سکه کافی ندارید.');
      }
      setProfile((prev) => ({
        ...prev,
        walletCoins: prev.walletCoins - def.price,
        unlockedHeroes: [...prev.unlockedHeroes, heroId],
        selectedHero: heroId,
      }));
      engineRef.current?.selectHero(heroId);
      return;
    }
    const updated = await buyHeroOnAccount(heroId);
    setProfile(updated);
    engineRef.current?.selectHero(updated.selectedHero);
  }, []);

  const handleBuyItem = useCallback(async (itemId: ConsumableId) => {
    if (isGuestRef.current) {
      const def = SHOP_CONSUMABLES.find((x) => x.id === itemId);
      if (!def) throw new Error('آیتم نامعتبر است.');
      if (profileRef.current.inventory[itemId] >= def.maxOwned) throw new Error('ظرفیت تکمیل است.');
      if (profileRef.current.walletCoins < def.price) throw new Error('سکه کافی ندارید.');
      setProfile((prev) => ({
        ...prev,
        walletCoins: prev.walletCoins - def.price,
        inventory: { ...prev.inventory, [itemId]: prev.inventory[itemId] + 1 },
      }));
      return;
    }
    const updated = await buyItemOnAccount(itemId);
    setProfile(updated);
  }, []);

  const handleBuyUpgrade = useCallback(async (upgradeId: UpgradeId) => {
    if (isGuestRef.current) {
      const def = SHOP_UPGRADES.find((x) => x.id === upgradeId);
      if (!def) throw new Error('ارتقا نامعتبر است.');
      const lv = profileRef.current.upgrades[upgradeId];
      if (lv >= def.maxLevel) throw new Error('در بیشترین سطح است.');
      const price = def.costs[lv];
      if (profileRef.current.walletCoins < price) throw new Error('سکه کافی ندارید.');
      setProfile((prev) => ({
        ...prev,
        walletCoins: prev.walletCoins - price,
        upgrades: { ...prev.upgrades, [upgradeId]: lv + 1 },
      }));
      return;
    }
    const updated = await buyUpgradeOnAccount(upgradeId);
    setProfile(updated);
  }, []);

  const handleStart = useCallback(async () => {
    if (isTouchDevice && isPortrait && !forcedLandscape) {
      await tryLockNativeLandscape();
      await new Promise((r) => window.setTimeout(r, 80));
      if (window.innerHeight > window.innerWidth) {
        setForcedLandscape(true);
      }
    }
    setShowShop(false);
    setShowAuth(false);
    const chosen = profileRef.current.unlockedHeroes.includes(profileRef.current.selectedHero)
      ? profileRef.current.selectedHero
      : 'knight';
    engineRef.current?.selectHero(chosen);
    engineRef.current?.startGame(computeRunLoadout(chosen, profileRef.current));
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
          profile={profile}
          isGuest={isGuest}
          selectedHero={profile.selectedHero}
          bestScore={Math.max(hud.bestScore, profile.bestScore)}
          topScores={profile.topScores.length > 0 ? profile.topScores : hud.topScores}
          isTouchDevice={isTouchDevice}
          forcedLandscape={forcedLandscape}
          onToggleRotate={handleToggleRotate}
          onOpenAuth={() => setShowAuth(true)}
          onLogout={handleLogout}
          onOpenShop={() => setShowShop(true)}
          onSelectHero={(id) => void handleSelectHero(id)}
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
        walletCoins={profile.walletCoins}
        forcedLandscape={forcedLandscape}
        onResume={handleTogglePause}
        onRestart={handleStart}
        onOpenShop={() => setShowShop(true)}
        onTitle={handleTitle}
      />

      {showShop && (
        <ShopModal
          profile={profile}
          isGuest={isGuest}
          forcedLandscape={forcedLandscape}
          onClose={() => setShowShop(false)}
          onOpenAuth={() => {
            setShowShop(false);
            setShowAuth(true);
          }}
          onBuyHero={handleBuyHero}
          onSelectHero={handleSelectHero}
          onBuyItem={handleBuyItem}
          onBuyUpgrade={handleBuyUpgrade}
        />
      )}

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onAuthenticated={handleAuthenticated}
          onContinueGuest={() => setShowAuth(false)}
        />
      )}
    </main>
  );
}
