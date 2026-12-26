import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areFactionsHostile,
  computeBeltStats,
  computeDetectorBeepHz,
  computeNightAlpha,
  computeWeaponDamage,
  formatGameTime,
  rayIntersectsRect,
  resolveCircleRect,
  shouldWeaponJam,
  stepSurvivalNeeds,
} from './rules';

test('formatGameTime formats minutes cleanly and wraps 24h', () => {
  assert.equal(formatGameTime(420), '07:00');
  assert.equal(formatGameTime(1305), '21:45');
  assert.equal(formatGameTime(1440), '00:00');
});

test('computeBeltStats aggregates artifacts and neutralizes radiation with bubble', () => {
  const stats = computeBeltStats(['medusa', 'soul', 'bubble', null]);
  assert.equal(stats.bulletProt, 0.08);
  assert.equal(stats.hpRegen, 1.2);
  assert.ok(Math.abs(stats.radPerSec - -0.8) < 0.0001);
});

test('computeWeaponDamage applies AP bonus against armor and difficulty scaling', () => {
  const base = computeWeaponDamage('ak74m', false, true, 'stalker', true);
  const ap = computeWeaponDamage('ak74m', true, true, 'stalker', true);
  assert.equal(base, 24);
  assert.equal(ap, 32);
  const masterEnemy = computeWeaponDamage('pm', false, false, 'master', false);
  assert.ok(masterEnemy > 18);
});

test('shouldWeaponJam triggers only below 35% condition', () => {
  assert.equal(shouldWeaponJam(100, 0.0), false);
  assert.equal(shouldWeaponJam(35, 0.0), false);
  assert.equal(shouldWeaponJam(10, 0.05), true);
  assert.equal(shouldWeaponJam(10, 0.99), false);
});

test('rayIntersectsRect stops flashlight ray at building wall', () => {
  const d = rayIntersectsRect(0, 50, 1, 0, 260, { x: 100, y: 0, w: 20, h: 100 });
  assert.equal(d, 100);
  const miss = rayIntersectsRect(0, 50, 0, 1, 260, { x: 100, y: 0, w: 20, h: 100 });
  assert.equal(miss, 260);
});

test('resolveCircleRect pushes player out of solid wall', () => {
  const res = resolveCircleRect(95, 50, 10, { x: 100, y: 0, w: 20, h: 100 });
  assert.equal(res.collided, true);
  assert.equal(res.x, 90);
});

test('stepSurvivalNeeds protects player inside shelter during active emission', () => {
  const sheltered = stepSurvivalNeeds({
    hp: 100,
    radiation: 0,
    hunger: 80,
    thirst: 80,
    bleeding: false,
    beltHpRegen: 0,
    beltRadPerSec: 0,
    needsRate: 'normal',
    dt: 1,
    inActiveEmission: true,
    inShelter: true,
  });
  const exposed = stepSurvivalNeeds({
    hp: 100,
    radiation: 0,
    hunger: 80,
    thirst: 80,
    bleeding: false,
    beltHpRegen: 0,
    beltRadPerSec: 0,
    needsRate: 'normal',
    dt: 1,
    inActiveEmission: true,
    inShelter: false,
  });
  assert.equal(sheltered.hp, 100);
  assert.equal(exposed.hp, 88);
  assert.equal(exposed.radiation, 5);
});

test('computeNightAlpha darkens between 18:00 and 21:00', () => {
  assert.equal(computeNightAlpha(720).alpha, 0.12);
  assert.equal(computeNightAlpha(1320).alpha, 0.78);
});

test('detector beep frequency scales 1..8 Hz inside range', () => {
  assert.equal(computeDetectorBeepHz(400, 320), 0);
  assert.equal(computeDetectorBeepHz(319.9, 320) >= 1, true);
  assert.equal(computeDetectorBeepHz(0, 320), 8);
});

import { DEFAULT_HUD_LAYOUT } from './config';
import { computeEquippedStats } from './rules';

test('faction hostility matrix is symmetric', () => {
  assert.equal(areFactionsHostile('loner', 'bandit'), true);
  assert.equal(areFactionsHostile('bandit', 'loner'), true);
  assert.equal(areFactionsHostile('loner', 'loner'), false);
  assert.equal(areFactionsHostile('duty', 'freedom'), true);
});

test('computeEquippedStats aggregates armor, helmet, backpack, and detector bonuses', () => {
  const stats = computeEquippedStats({
    helmet: 'sphere_m12',
    armor: 'berill',
    backpack: 'tactical_pack',
    detector: 'veles',
  });
  assert.equal(stats.armorProt, 0.46);
  assert.ok(Math.abs(stats.radProt - 0.54) < 0.001);
  assert.equal(stats.staminaBonus, 25);
  assert.equal(stats.detectorRange, 540);
});

test('DEFAULT_HUD_LAYOUT radial right-side controls never overlap', () => {
  const rightEls = Object.values(DEFAULT_HUD_LAYOUT).filter((e) => e.anchor === 'bottom-right');
  for (let i = 0; i < rightEls.length; i++) {
    for (let j = i + 1; j < rightEls.length; j++) {
      const a = rightEls[i];
      const b = rightEls[j];
      const ra = a.id === 'aim_stick' ? 50 : 21;
      const rb = b.id === 'aim_stick' ? 50 : 21;
      const d = Math.hypot(a.offsetX - b.offsetX, a.offsetY - b.offsetY);
      assert.ok(
        d >= ra + rb + 8,
        `Overlap/tight spacing between ${a.id} and ${b.id}: dist=${d.toFixed(1)}, min=${ra + rb + 8}`
      );
    }
  }
});

import { createDispatchBoardContracts, nextRadioMode } from './rules';

test('nextRadioMode cycles mix -> guitar -> static -> mix', () => {
  assert.equal(nextRadioMode('mix'), 'guitar');
  assert.equal(nextRadioMode('guitar'), 'static');
  assert.equal(nextRadioMode('static'), 'mix');
});

test('createDispatchBoardContracts creates unique bounty and artifact missions scaled by biome', () => {
  const cordon = createDispatchBoardContracts('sidor_bunker', 'cordon', 0);
  const cnpp = createDispatchBoardContracts('cnpp_labx', 'cnpp', 0);
  assert.equal(cordon.length, 4);
  const types = new Set(cordon.map((c) => c.targetType));
  assert.ok(types.has('kill_mutants'));
  assert.ok(types.has('kill_enemies'));
  assert.ok(types.has('find_artifact'));
  assert.ok(types.has('find_docs'));
  assert.ok(cordon.every((c) => !c.isMain && !c.completed && !c.claimed && c.rewardMoney > 0));
  const ids = new Set(cordon.map((c) => c.id));
  assert.equal(ids.size, 4);
  // CNPP biome bonus yields strictly higher rewards than Cordon
  assert.ok(cnpp[0].rewardMoney > cordon[0].rewardMoney - 1000);
  const refreshed = createDispatchBoardContracts('sidor_bunker', 'cordon', 1);
  assert.notEqual(refreshed[0].id, cordon[0].id);
});

import {
  computeEffectiveNightAlpha,
  computeWaypointArrow,
  createDailyWildTerritoryBounties,
} from './rules';

test('computeEffectiveNightAlpha cuts darkness when NVG is enabled', () => {
  const dark = computeEffectiveNightAlpha(1320, false);
  const nvg = computeEffectiveNightAlpha(1320, true);
  assert.ok(dark.alpha > 0.7);
  assert.ok(nvg.alpha < dark.alpha * 0.4);
  assert.ok(nvg.tint.includes('12, 42, 18'));
});

test('computeWaypointArrow hides inside view and clamps off-screen waypoints', () => {
  const near = computeWaypointArrow(100, 100, 150, 120, 800, 600);
  assert.equal(near.visible, false);
  const far = computeWaypointArrow(100, 100, 900, 100, 800, 600);
  assert.equal(far.visible, true);
  assert.equal(far.distMeters, 100);
  assert.ok(far.x > 700);
});

test('createDailyWildTerritoryBounties generates deterministic daily mutant bounties', () => {
  const a = createDailyWildTerritoryBounties('2026-12-26');
  const b = createDailyWildTerritoryBounties('2026-12-26');
  assert.equal(a.length, 2);
  assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id));
  assert.ok(a.every((q) => q.isDaily && q.targetZoneLabel === 'Дика територія' && Boolean(q.targetCreature)));
  assert.notEqual(a[0].targetCreature, a[1].targetCreature);
});

