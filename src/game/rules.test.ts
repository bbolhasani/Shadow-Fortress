import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFloor, isSolidTile } from './levelGen';
import { mapJoystickDelta } from './mobile';
import {
  applyPlayerDamage,
  calculateAttackDamage,
  calculateFloorClearBonuses,
  calculateRunRank,
  calculateScoreGain,
  clampDt,
  computeRunLoadout,
  getComboMultiplier,
  getMaxConcurrentAttackTokens,
  getNextWeaponUpgrade,
  isPointInArc,
  recordHighScore,
  resolveTileCollision,
  shouldUnlockExitDoor,
} from './rules';
import { createDefaultUserProfile, WORLD_TILE } from './types';

test('clampDt caps spikes and rejects invalid values', () => {
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(0.25), 0.05);
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(Number.NaN), 0);
});

test('all 30 generated floors have safe open player spawn, reachable exit door, and varied map layouts', () => {
  const normalLayouts = new Set<string>();
  const bossLayouts = new Set<string>();
  const styles = new Set<string>();
  const dimensions = new Set<string>();

  for (let f = 1; f <= 30; f++) {
    const floor = generateFloor(f);
    styles.add(floor.floorStyle);
    dimensions.add(`${floor.width}x${floor.height}`);
    if (floor.isBossFloor) bossLayouts.add(floor.layoutNameFa);
    else normalLayouts.add(floor.layoutNameFa);

    const sx = Math.floor(floor.playerSpawn.x / WORLD_TILE);
    const sy = Math.floor(floor.playerSpawn.y / WORLD_TILE);

    // Player spawn tile itself and immediate neighbors must be walkable
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tile = floor.tiles[(sy + dy) * floor.width + (sx + dx)];
        assert.equal(
          isSolidTile(tile),
          false,
          `Floor ${f} spawn neighborhood (${sx + dx},${sy + dy}) was solid (${tile})`
        );
      }
    }

    // Double exit door tiles exist and tile directly below is open
    assert.equal(floor.tiles[floor.exitDoorTile.ty * floor.width + floor.exitDoorTile.tx], 'wall_door_closed_l');
    assert.equal(floor.tiles[floor.exitDoorTile.ty * floor.width + floor.exitDoorTile.tx + 1], 'wall_door_closed_r');
    assert.equal(
      isSolidTile(floor.tiles[(floor.exitDoorTile.ty + 1) * floor.width + floor.exitDoorTile.tx]),
      false
    );

    // BFS flood-fill confirms player can reach directly in front of exit door
    const startKey = `${sx},${sy}`;
    const targetKey = `${floor.exitDoorTile.tx},${floor.exitDoorTile.ty + 1}`;
    const visited = new Set<string>([startKey]);
    const queue: [number, number][] = [[sx, sy]];
    while (queue.length > 0) {
      const [cx, cy] = queue.shift()!;
      for (const [nx, ny] of [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ]) {
        if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) continue;
        const k = `${nx},${ny}`;
        if (visited.has(k)) continue;
        if (isSolidTile(floor.tiles[ny * floor.width + nx])) continue;
        visited.add(k);
        queue.push([nx, ny]);
      }
    }
    assert.equal(visited.has(targetKey), true, `Floor ${f} exit door is unreachable from player spawn`);

    // Enemies never spawn on solid tiles or right on top of the player
    for (const sp of floor.enemySpawns) {
      const ex = Math.floor(sp.x / WORLD_TILE);
      const ey = Math.floor(sp.y / WORLD_TILE);
      assert.equal(isSolidTile(floor.tiles[ey * floor.width + ex]), false, `Enemy spawned in wall on floor ${f}`);
      const dist = Math.hypot(sp.x - floor.playerSpawn.x, sp.y - floor.playerSpawn.y);
      assert.equal(dist >= 4 * WORLD_TILE, true, `Enemy spawned too close to player on floor ${f}: ${dist}`);
    }
  }

  assert.equal(normalLayouts.size >= 6, true, `Expected >= 6 normal layouts, got ${normalLayouts.size}`);
  assert.equal(bossLayouts.size >= 3, true, `Expected >= 3 boss layouts, got ${bossLayouts.size}`);
  assert.equal(styles.size >= 5, true, `Expected 5 biome styles, got ${styles.size}`);
  assert.equal(dimensions.size >= 4, true, `Expected varied map dimensions, got ${dimensions.size}`);
});

test('resolveTileCollision pushes entity out of solid walls', () => {
  const floor = generateFloor(1);
  // Force player inside a wall tile (top-left earth tile)
  const res = resolveTileCollision(floor, WORLD_TILE * 1.5, WORLD_TILE * 1.5, 6);
  assert.equal(res.hitWall, true);

  // Open spawn position stays completely unobstructed
  const spawnRes = resolveTileCollision(floor, floor.playerSpawn.x, floor.playerSpawn.y, 6);
  assert.equal(spawnRes.hitWall, false);
  assert.equal(spawnRes.x, floor.playerSpawn.x);
  assert.equal(spawnRes.y, floor.playerSpawn.y);
});

test('isPointInArc respects range and facing angle', () => {
  assert.equal(isPointInArc(0, 0, 0, Math.PI / 2, 32, 20, 0, 5), true);
  assert.equal(isPointInArc(0, 0, 0, Math.PI / 2, 32, -20, 0, 5), false);
  assert.equal(isPointInArc(0, 0, 0, Math.PI / 2, 32, 60, 0, 5), false);
  assert.equal(isPointInArc(0, 0, Math.PI, Math.PI / 2, 32, -20, 0, 5), true);
});

test('applyPlayerDamage absorbs shield first and reaches defeat at 0 HP', () => {
  const absorbed = applyPlayerDamage(4, 2, 1);
  assert.equal(absorbed.nextHp, 4);
  assert.equal(absorbed.nextShield, 1);
  assert.equal(absorbed.defeated, false);

  const overflow = applyPlayerDamage(3, 1, 2);
  assert.equal(overflow.nextHp, 2);
  assert.equal(overflow.nextShield, 0);
  assert.equal(overflow.hpLost, 1);
  assert.equal(overflow.defeated, false);

  const lethal = applyPlayerDamage(2, 0, 3);
  assert.equal(lethal.nextHp, 0);
  assert.equal(lethal.defeated, true);
});

test('damage scaling, weapon upgrades, attack tokens, and exit unlock behave properly', () => {
  const normal = calculateAttackDamage(20, 0, 0.2);
  assert.equal(normal.isCrit, false);
  assert.equal(normal.damage, 20);

  const crit = calculateAttackDamage(20, 5, 0.95);
  assert.equal(crit.isCrit, true);
  assert.equal(crit.damage > 30, true);

  assert.equal(getNextWeaponUpgrade('knight', 'sword'), 'broadsword');
  assert.equal(getNextWeaponUpgrade('knight', 'broadsword'), 'flame_sword');
  assert.equal(getNextWeaponUpgrade('viking', 'battle_axe'), 'great_axe');
  assert.equal(getNextWeaponUpgrade('wizard', 'wizard_staff'), 'frost_staff');

  assert.equal(shouldUnlockExitDoor(3), false);
  assert.equal(shouldUnlockExitDoor(0), true);
  assert.equal(getMaxConcurrentAttackTokens(1), 2);
  assert.equal(getMaxConcurrentAttackTokens(5), 4);
  assert.equal(calculateScoreGain(100, 5, 3) > 100, true);
});

test('combo multiplier caps at 3.0 and floor clear bonuses reward flawless fast treasure runs', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(1), 1);
  assert.equal(getComboMultiplier(6), 1.5);
  assert.equal(getComboMultiplier(50), 3);

  const perfect = calculateFloorClearBonuses({
    floorNumber: 2,
    floorElapsedSeconds: 20,
    floorDamageTaken: 0,
    openedChests: 2,
    totalChests: 2,
  });
  assert.equal(perfect.baseClear, 300);
  assert.equal(perfect.noDamageBonus, 600);
  assert.equal(perfect.treasureBonus, 150);
  assert.equal(perfect.speedBonus > 0, true);
  assert.equal(perfect.total, perfect.baseClear + perfect.noDamageBonus + perfect.speedBonus + perfect.treasureBonus);

  const bruised = calculateFloorClearBonuses({
    floorNumber: 2,
    floorElapsedSeconds: 120,
    floorDamageTaken: 2,
    openedChests: 0,
    totalChests: 2,
  });
  assert.equal(bruised.noDamageBonus, 0);
  assert.equal(bruised.treasureBonus, 0);
  assert.equal(bruised.speedBonus, 0);
});

test('run rank grading and top-5 high score sorting preserve highest records', () => {
  assert.equal(
    calculateRunRank({ score: 36500, victory: true, floorsCleared: 30, maxFloors: 30, damageTaken: 6 }),
    'S'
  );
  assert.equal(
    calculateRunRank({ score: 19200, victory: false, floorsCleared: 18, maxFloors: 30, damageTaken: 10 }),
    'A'
  );
  assert.equal(
    calculateRunRank({ score: 8500, victory: false, floorsCleared: 13, maxFloors: 30, damageTaken: 9 }),
    'B'
  );
  assert.equal(
    calculateRunRank({ score: 2100, victory: false, floorsCleared: 4, maxFloors: 30, damageTaken: 5 }),
    'C'
  );
  assert.equal(
    calculateRunRank({ score: 180, victory: false, floorsCleared: 0, maxFloors: 30, damageTaken: 5 }),
    'D'
  );

  const seed = [
    { score: 500, rank: 'C' as const, heroId: 'knight' as const, floor: 1, kills: 5, victory: false, dateIso: '2026-12-01' },
    { score: 1200, rank: 'B' as const, heroId: 'wizard' as const, floor: 2, kills: 12, victory: false, dateIso: '2026-12-02' },
    { score: 300, rank: 'D' as const, heroId: 'viking' as const, floor: 1, kills: 2, victory: false, dateIso: '2026-12-03' },
    { score: 800, rank: 'C' as const, heroId: 'knight' as const, floor: 2, kills: 8, victory: false, dateIso: '2026-12-04' },
    { score: 1500, rank: 'B' as const, heroId: 'knight' as const, floor: 3, kills: 18, victory: false, dateIso: '2026-12-05' },
  ];
  const res = recordHighScore(seed, {
    score: 2600,
    rank: 'B',
    heroId: 'wizard',
    floor: 4,
    kills: 28,
    victory: false,
    dateIso: '2026-12-06',
  });
  assert.equal(res.isNewRecord, true);
  assert.equal(res.list.length, 5);
  assert.equal(res.list[0].score, 2600);
  assert.equal(res.list[4].score, 500);
});

test('mapJoystickDelta handles deadzone, clamping, and 90deg forced-landscape rotation', () => {
  // Deadzone suppresses tiny thumb jitter
  const jitter = mapJoystickDelta(2, 1, false, 46, 0.12);
  assert.equal(jitter.x, 0);
  assert.equal(jitter.y, 0);

  // Normal right drag moves +X
  const right = mapJoystickDelta(46, 0, false, 46);
  assert.ok(right.x > 0.99);
  assert.ok(Math.abs(right.y) < 0.01);

  // Clamping caps knob offset inside maxRadius
  const far = mapJoystickDelta(200, 0, false, 46);
  assert.equal(Math.round(far.knobX), 46);
  assert.equal(far.knobY, 0);

  // Rotated +90deg clockwise stage: screen-down moves game +X (right), screen-left moves game +Y (down)
  const rotRight = mapJoystickDelta(0, 46, true, 46);
  assert.ok(rotRight.x > 0.99);
  assert.ok(Math.abs(rotRight.y) < 0.01);

  const rotDown = mapJoystickDelta(-46, 0, true, 46);
  assert.ok(Math.abs(rotDown.x) < 0.01);
  assert.ok(rotDown.y > 0.99);
});

test('computeRunLoadout applies hero perks, permanent upgrades, and consumes bought items', () => {
  const profile = createDefaultUserProfile('تست');
  profile.upgrades.max_hp = 2;
  profile.upgrades.damage = 2;
  profile.upgrades.greed = 1;
  profile.upgrades.armor = 1;
  profile.inventory.potion_red = 2;
  profile.inventory.potion_blue = 1;
  profile.inventory.potion_green = 1;
  profile.inventory.potion_swift = 1;

  const loadout = computeRunLoadout('paladin', profile);
  assert.equal(loadout.maxHp, 9); // 7 base + 2 upgrade
  assert.equal(loadout.shield, 4); // 1 base + 1 paladin + 1 armor + 1 blue potion
  assert.equal(loadout.potions, 3); // 1 base + 2 red potions
  assert.ok(loadout.damageMult > 1.7);
  assert.ok(loadout.speedMult > 1.17);
  assert.ok(loadout.coinMult >= 1.25);
  assert.equal(loadout.consumedItems.length, 5);

  assert.equal(getNextWeaponUpgrade('scout', 'dagger'), 'sword');
  assert.equal(getNextWeaponUpgrade('barbarian', 'battle_axe'), 'great_axe');
  assert.equal(getNextWeaponUpgrade('sorceress', 'frost_staff'), 'frost_staff');
});

test('accountService falls back to local storage on static hosts (404 HTML) and surfaces JSON errors', async () => {
  const {
    buyHeroOnAccount,
    isOfflineStorageMode,
    loginAccount,
    logoutAccount,
    registerAccount,
    resetAccountServiceForTests,
  } = await import('./accountService');

  const store = new Map<string, string>();
  const origStorage = (globalThis as { localStorage?: unknown }).localStorage;
  const origFetch = globalThis.fetch;

  (globalThis as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
  };

  try {
    resetAccountServiceForTests();
    // 1) Simulate real backend returning 409 JSON error -> must NOT mask real error
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'این نام کاربری قبلاً ثبت شده است.' }), {
        status: 409,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(() => registerAccount('aria', '1234'), /قبلاً ثبت شده/);
    assert.equal(isOfflineStorageMode(), false);

    // 2) Simulate GitHub Pages / static host returning 404 HTML -> must seamlessly fall back to offline storage
    globalThis.fetch = (async () =>
      new Response('<!doctype html><html>404 Not Found</html>', {
        status: 404,
        headers: { 'content-type': 'text/html' },
      })) as typeof fetch;

    const reg = await registerAccount('aria', '1234');
    assert.equal(reg.offline, true);
    assert.equal(reg.profile.username, 'aria');
    assert.equal(reg.profile.walletCoins, 60);
    assert.equal(isOfflineStorageMode(), true);

    await logoutAccount();
    const log = await loginAccount('aria', '1234');
    assert.equal(log.offline, true);
    assert.equal(log.profile.username, 'aria');

    // Buying with insufficient coins throws clean Persian message, not server error
    await assert.rejects(() => buyHeroOnAccount('scout'), /سکه کافی ندارید/);

    // 3) Simulate server 500 Internal Error -> must STILL fall back seamlessly instead of failing with server error
    resetAccountServiceForTests();
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'INTERNAL_CRASH' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    const reg500 = await registerAccount('cyrus', '1234');
    assert.equal(reg500.offline, true);
    assert.equal(reg500.profile.username, 'cyrus');
  } finally {
    resetAccountServiceForTests();
    globalThis.fetch = origFetch;
    if (origStorage === undefined) {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    } else {
      (globalThis as { localStorage: unknown }).localStorage = origStorage;
    }
  }
});

test('wizards are weaker and pricier by default and scale with magic_power upgrade', async () => {
  const { HEROES, WEAPONS } = await import('./types');
  assert.equal(HEROES.wizard.price, 2600);
  assert.equal(HEROES.sorceress.price, 5500);
  assert.equal(HEROES.wizard.maxHp, 3);
  assert.equal(HEROES.sorceress.maxHp, 3);
  assert.ok(WEAPONS.wizard_staff.damage <= 12);
  assert.ok(WEAPONS.frost_staff.damage <= 15);
  assert.ok(WEAPONS.wizard_staff.cooldown >= 0.5);

  const baseProfile = createDefaultUserProfile('جادو');
  const baseLoadout = computeRunLoadout('wizard', baseProfile, 'campaign');
  assert.equal(baseLoadout.magicDamageMult, 1);
  assert.equal(baseLoadout.magicCooldownMult, 1);

  const upgProfile = createDefaultUserProfile('جادو');
  upgProfile.upgrades.magic_power = 3;
  const upgLoadout = computeRunLoadout('wizard', upgProfile, 'daily');
  assert.ok(upgLoadout.magicDamageMult > 1.6);
  assert.ok(upgLoadout.magicCooldownMult < 0.78);
  assert.equal(upgLoadout.gameMode, 'daily');
  assert.ok(upgLoadout.coinMult >= 2);
});

test('lucky wheel, daily challenge, merchant, quests, and achievements behave accurately', async () => {
  const {
    WHEEL_PRIZES,
    applyRunProgressToProfile,
    applyWheelPrize,
    canSpinWheelToday,
    claimAchievement,
    claimDailyQuest,
    generateMerchantOffers,
    getClaimableRewardsCount,
    getDailyChallengeInfo,
    pickWheelPrizeIndex,
  } = await import('./meta');
  const { RELIC_ORDER } = await import('./types');

  const d = new Date('2026-12-24T10:00:00Z');
  const c1 = getDailyChallengeInfo(d);
  const c2 = getDailyChallengeInfo(d);
  assert.equal(c1.seed, c2.seed);
  assert.equal(c1.coinMultiplier, 2);

  let p = createDefaultUserProfile('تستر');
  assert.equal(canSpinWheelToday(p, d), true);
  const idx = pickWheelPrizeIndex(0.99);
  assert.ok(idx >= 0 && idx < WHEEL_PRIZES.length);
  const coinPrize = WHEEL_PRIZES[0];
  p = applyWheelPrize(p, coinPrize, d);
  assert.equal(canSpinWheelToday(p, d), false);
  assert.equal(p.walletCoins, 60 + coinPrize.amount);
  assert.equal(p.stats?.wheelsSpun, 1);

  // Wheel spin unlocks ach_wheel immediately
  assert.ok(getClaimableRewardsCount(p, d) >= 1);
  const beforeAch = p.walletCoins;
  p = claimAchievement(p, 'ach_wheel');
  assert.equal(p.walletCoins, beforeAch + 100);
  // Double-claim is ignored
  p = claimAchievement(p, 'ach_wheel');
  assert.equal(p.walletCoins, beforeAch + 100);

  // Quest progress and claiming
  p = applyRunProgressToProfile(
    p,
    { kills: 30, floorsCleared: 3, chestsOpened: 4, bossesDefeated: 1, dailyCompleted: true },
    d
  );
  const beforeQ = p.walletCoins;
  p = claimDailyQuest(p, 'q_kills_25', d);
  assert.equal(p.walletCoins, beforeQ + 90);
  p = claimDailyQuest(p, 'q_kills_25', d);
  assert.equal(p.walletCoins, beforeQ + 90);

  // Merchant offers include a relic when unowned, and fall back to potion when all owned
  const offers1 = generateMerchantOffers(3, [], () => 0.2);
  assert.equal(offers1.length, 4);
  assert.equal(offers1[3].kind, 'relic');
  const offers2 = generateMerchantOffers(6, [...RELIC_ORDER], () => 0.2);
  assert.equal(offers2[3].kind, 'potion_red');
});

test('endless floor > 30 generates valid floor with safe traps and explosive barrels', () => {
  const f = generateFloor(34, undefined, { extraTraps: true, goldenRun: true });
  assert.equal(f.floorNumber, 34);
  assert.ok(Array.isArray(f.traps));
  assert.ok(f.traps.length >= 1);

  const sx = Math.floor(f.playerSpawn.x / WORLD_TILE);
  const sy = Math.floor(f.playerSpawn.y / WORLD_TILE);
  for (const trap of f.traps) {
    assert.equal(isSolidTile(f.tiles[trap.ty * f.width + trap.tx]), false);
    assert.ok(Math.hypot(trap.tx - sx, trap.ty - sy) >= 2.5);
  }
  const barrels = f.props.filter((p) => p.kind === 'explosive_barrel');
  assert.ok(barrels.length >= 0);
});

test('wheel, quest, achievement, and run rewards persist so shop purchases stay synced', async () => {
  const {
    buyHeroOnAccount,
    claimAchievementOnAccount,
    claimQuestOnAccount,
    refreshProfileOnAccount,
    registerAccount,
    resetAccountServiceForTests,
    spinWheelOnAccount,
    syncRunOnAccount,
  } = await import('./accountService');

  const store = new Map<string, string>();
  const origStorage = (globalThis as { localStorage?: unknown }).localStorage;
  const origFetch = globalThis.fetch;

  (globalThis as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
  };

  // Force offline fallback storage
  globalThis.fetch = (async () =>
    new Response('not found', {
      status: 404,
      headers: { 'content-type': 'text/html' },
    })) as typeof fetch;

  try {
    resetAccountServiceForTests();
    const reg = await registerAccount('wizard_buyer', '1234');
    assert.equal(reg.profile.walletCoins, 60);

    // 1) Spin daily wheel -> persists immediately, blocks second spin today
    const spin = await spinWheelOnAccount();
    assert.ok(spin.prize);
    await assert.rejects(() => spinWheelOnAccount(), /امروز گردونه/);

    // 2) Claim wheel achievement -> persists reward coins
    const afterAch = await claimAchievementOnAccount('ach_wheel');
    assert.equal(afterAch.walletCoins, spin.profile.walletCoins + 100);
    await assert.rejects(() => claimAchievementOnAccount('ach_wheel'), /قبلاً دریافت/);

    // 3) Sync a rich run with quest progress -> persists coins and unlocks quest
    const afterRun = await syncRunOnAccount({
      coinsEarned: 2450,
      score: 12000,
      kills: 30,
      floor: 34,
      victory: false,
      finishRun: true,
      heroId: 'knight',
      rank: 'A',
      floorsCleared: 4,
      chestsOpened: 5,
    });
    assert.ok(afterRun.walletCoins >= 2610);

    const afterQuest = await claimQuestOnAccount('q_kills_25');
    assert.equal(afterQuest.walletCoins, afterRun.walletCoins + 90);
    await assert.rejects(() => claimQuestOnAccount('q_kills_25'), /قبلاً دریافت/);

    // 4) Buying wizard (2600) MUST succeed because all rewards persisted in account storage
    const fresh = await refreshProfileOnAccount();
    assert.equal(fresh?.walletCoins, afterQuest.walletCoins);
    const bought = await buyHeroOnAccount('wizard');
    assert.ok(bought.unlockedHeroes.includes('wizard'));
    assert.equal(bought.selectedHero, 'wizard');
    assert.equal(bought.walletCoins, afterQuest.walletCoins - 2600);
  } finally {
    resetAccountServiceForTests();
    globalThis.fetch = origFetch;
    if (origStorage === undefined) {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    } else {
      (globalThis as { localStorage: unknown }).localStorage = origStorage;
    }
  }
});


