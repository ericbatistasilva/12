import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BlockId,
  CRAFTING_RECIPES,
  canHarvestBlock,
  getMiningDurationSeconds
} from '../src/core/types.js';
import { DayNightCycle, MOON_PHASES } from '../src/engine/dayNightCycle.js';
import { createAtmosphericSkyDome, getQualityProfile } from '../src/engine/visualPipeline.js';
import { SurvivalSystem } from '../src/survival/survivalSystem.js';
import { InventoryManager } from '../src/inventory/inventoryManager.js';
import { MobManager } from '../src/world/mobManager.js';

test('DayNightCycle transitions across day, sunset, night and cycles 8 moon phases', () => {
  const cycle = new DayNightCycle(0.5, 1, 240);
  assert.equal(cycle.getState().period, 'Dia');
  assert.equal(cycle.getState().isNight, false);

  // Pôr do sol (18:00 = 0.75)
  cycle.setTime(0.75, 1);
  assert.ok(cycle.getState().sunsetFactor > 0.2);

  // Noite (00:00 = 0.0)
  cycle.setTime(0.0, 1);
  assert.equal(cycle.getState().isNight, true);
  assert.equal(cycle.getState().period, 'Noite');
  assert.ok(cycle.getState().starIntensity > 0.5);

  // 8 fases distintas ao longo de 8 dias consecutivos
  const seenPhases = new Set<string>();
  for (let d = 1; d <= MOON_PHASES.length; d++) {
    cycle.setTime(0.0, d);
    seenPhases.add(cycle.getState().moonPhase.name);
  }
  assert.equal(seenPhases.size, 8);
});

test('SkyDome scales inside cameraFar to prevent far-plane clipping on eco/performance presets', () => {
  for (const preset of ['eco', 'performance', 'balanced', 'ultra'] as const) {
    const profile = getQualityProfile(preset);
    const dome = createAtmosphericSkyDome(profile);
    assert.ok(dome.mesh.scale.x < profile.cameraFar);
    assert.ok(dome.mesh.scale.x > profile.cameraFar * 0.7);
    dome.dispose();
  }
});

test('Tools accelerate mining and enforce ore harvest tiers', () => {
  const stoneHand = getMiningDurationSeconds(BlockId.STONE, BlockId.DIRT);
  const stoneWoodPick = getMiningDurationSeconds(BlockId.STONE, BlockId.WOOD_PICKAXE);
  const stoneIronPick = getMiningDurationSeconds(BlockId.STONE, BlockId.IRON_PICKAXE);

  assert.ok(stoneWoodPick < stoneHand);
  assert.ok(stoneIronPick < stoneWoodPick);

  assert.equal(canHarvestBlock(BlockId.DIAMOND_ORE, BlockId.WOOD_PICKAXE), false);
  assert.equal(canHarvestBlock(BlockId.DIAMOND_ORE, BlockId.STONE_PICKAXE), false);
  assert.equal(canHarvestBlock(BlockId.DIAMOND_ORE, BlockId.IRON_PICKAXE), true);
  assert.equal(canHarvestBlock(BlockId.IRON_ORE, BlockId.STONE_PICKAXE), true);
});

test('SurvivalSystem handles fall damage, food recovery, and respawn', () => {
  const surv = new SurvivalSystem('survival', 20, 14);
  // Queda de Y=20 para Y=12
  surv.update(0.05, { x: 0, y: 20, z: 0 }, false, false, 0, false);
  const res = surv.update(0.05, { x: 0, y: 12, z: 0 }, true, false, 0, false);
  assert.equal(res.tookDamage, true);
  assert.ok(surv.health < 20);

  const hpAfterFall = surv.health;
  assert.equal(surv.eatFood(6, 3), true);
  assert.equal(surv.hunger, 20);
  assert.ok(surv.health > hpAfterFall);

  surv.applyDamage(50, true);
  assert.equal(surv.isDead, true);
  surv.respawn();
  assert.equal(surv.isDead, false);
  assert.equal(surv.health, 20);
});

test('InventoryManager crafts pickaxe and MobManager handles combat drops', () => {
  const inv = new InventoryManager();
  const stonePickRecipe = CRAFTING_RECIPES.find((r) => r.id === 'stone_pickaxe')!;
  assert.equal(inv.canCraft(stonePickRecipe), true);
  assert.equal(inv.craftRecipe(stonePickRecipe), true);
  assert.equal(inv.getCount(BlockId.STONE_PICKAXE), 1);

  const mobs = new MobManager(null);
  mobs.spawnMob('sheep', 0, 15, -2.5);
  assert.equal(mobs.getMobCount(), 1);

  const hit = mobs.hitMobFromRay(new THREE.Vector3(0, 15.65, 0), new THREE.Vector3(0, 0, -1), 5, 10);
  assert.equal(hit.hit, true);
  assert.equal(hit.killed, true);
  assert.equal(hit.dropId, BlockId.RAW_MEAT);
  assert.equal(mobs.getMobCount(), 0);
});
