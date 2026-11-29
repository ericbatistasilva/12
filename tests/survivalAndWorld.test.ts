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
import { mineTargetedBlock, settleGravityColumn } from '../src/building/blockInteraction.js';
import { stepPlayerPhysics } from '../src/physics/collision.js';
import { WorldGenerator } from '../src/world/worldGenerator.js';
import { getBlockFaceUvRect } from '../src/world/blockTextureAtlas.js';
import {
  POLLINATIONS_CHAT_ENDPOINT,
  POLLINATIONS_DEFAULT_MODEL,
  PollinationsGuideClient
} from '../src/ai/pollinationsClient.js';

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

test('InventoryManager crafts pickaxe, smelts iron, tracks durability, and MobManager handles combat drops', () => {
  const inv = new InventoryManager();
  const stonePickRecipe = CRAFTING_RECIPES.find((r) => r.id === 'stone_pickaxe')!;
  assert.equal(inv.canCraft(stonePickRecipe), true);
  assert.equal(inv.craftRecipe(stonePickRecipe), true);
  assert.equal(inv.getCount(BlockId.STONE_PICKAXE), 1);

  // Fundição de lingote de ferro
  inv.addItem(BlockId.IRON_ORE, 1);
  const smeltIron = CRAFTING_RECIPES.find((r) => r.id === 'smelt_iron')!;
  assert.equal(inv.craftRecipe(smeltIron), true);
  assert.equal(inv.getCount(BlockId.IRON_INGOT), 1);

  // Durabilidade de ferramenta
  const dmgRes = inv.damageTool(BlockId.WOOD_PICKAXE, 60);
  assert.equal(dmgRes.broken, true);
  assert.equal(inv.getCount(BlockId.WOOD_PICKAXE), 0);

  const mobs = new MobManager(null);
  mobs.spawnMob('sheep', 0, 15, -2.5);
  assert.equal(mobs.getMobCount(), 1);

  const hit = mobs.hitMobFromRay(new THREE.Vector3(0, 15.65, 0), new THREE.Vector3(0, 0, -1), 5, 10);
  assert.equal(hit.hit, true);
  assert.equal(hit.killed, true);
  assert.equal(hit.dropId, BlockId.RAW_MEAT);
  assert.equal(mobs.getMobCount(), 0);
});

test('Minecraft logic: Bedrock unbreakable, Sand gravity, Water swimming, and new block UVs', () => {
  // 1. Bedrock em y=0 no WorldGenerator e indestrutível no Sobrevivência
  const gen = new WorldGenerator('minecraft-logic-seed');
  const chunk = gen.generateChunkBlocks(0, 0);
  assert.equal(chunk[0], BlockId.BEDROCK);

  const inv = new InventoryManager();
  const map = new Map<string, number>();
  map.set('0,0,0', BlockId.BEDROCK);
  map.set('1,1,1', BlockId.STONE);
  map.set('1,4,1', BlockId.SAND);
  const world = {
    getBlockAt: (x: number, y: number, z: number) => map.get(`${x},${y},${z}`) ?? BlockId.AIR,
    setBlockAt: (x: number, y: number, z: number, id: number) => {
      map.set(`${x},${y},${z}`, id);
      return true;
    },
    isSolidAt: (x: number, y: number, z: number) => {
      const id = map.get(`${x},${y},${z}`) ?? BlockId.AIR;
      return id === BlockId.STONE || id === BlockId.BEDROCK || id === BlockId.SAND;
    }
  };

  const bedrockMine = mineTargetedBlock(
    { blockPos: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, adjacentPos: { x: 0, y: 1, z: 0 }, blockId: BlockId.BEDROCK, distance: 2 },
    world,
    inv,
    true
  );
  assert.equal(bedrockMine.ok, false);
  assert.equal(world.getBlockAt(0, 0, 0), BlockId.BEDROCK);

  // 2. Gravidade de Areia
  const moved = settleGravityColumn(1, 2, 1, world);
  assert.equal(moved, 1);
  assert.equal(world.getBlockAt(1, 4, 1), BlockId.AIR);
  assert.equal(world.getBlockAt(1, 2, 1), BlockId.SAND);

  // 3. Física de natação na água
  const waterWorld = {
    isSolidAt: () => false,
    getBlockAt: () => BlockId.WATER
  };
  const swim = stepPlayerPhysics(
    { x: 0, y: 10, z: 0 },
    { x: 0, y: -2, z: 0 },
    0,
    { forward: false, backward: false, left: false, right: false, jump: true, sprint: false },
    0.05,
    waterWorld
  );
  assert.equal(swim.inWater, true);
  assert.ok(swim.velocity.y > 0);

  // 4. UVs válidas para Bedrock, Bancada e Fornalha
  for (const id of [BlockId.BEDROCK, BlockId.CRAFTING_TABLE, BlockId.FURNACE]) {
    const uv = getBlockFaceUvRect(id, 'top');
    assert.ok(uv.u0 >= 0 && uv.u0 < uv.u1 && uv.u1 <= 1);
    assert.ok(uv.v0 >= 0 && uv.v0 < uv.v1 && uv.v1 <= 1);
  }
});

test('PollinationsGuideClient requires BYOP key and sends official gen.pollinations.ai request', async () => {
  let capturedUrl = '';
  let capturedAuth = '';
  let capturedModel = '';

  const fakeFetch: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    const headers = init?.headers as Record<string, string>;
    capturedAuth = headers.Authorization ?? '';
    const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
    capturedModel = body.model ?? '';
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: 'Missão: colete madeira e faça uma picareta de pedra!' } }]
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const client = new PollinationsGuideClient(fakeFetch);
  const ctx = {
    worldName: 'Teste',
    mode: 'survival' as const,
    biome: 'Floresta',
    clockLabel: '08:00',
    period: 'Dia',
    moonPhase: 'Lua Cheia',
    dayCount: 1,
    health: 20,
    hunger: 20,
    selectedItem: 'Picareta de Madeira'
  };

  await assert.rejects(() => client.generateSurvivalQuest(ctx), /Connect/);

  client.setApiKey('sk_test_byop_key');
  const reply = await client.generateSurvivalQuest(ctx);
  assert.equal(capturedUrl, POLLINATIONS_CHAT_ENDPOINT);
  assert.equal(capturedAuth, 'Bearer sk_test_byop_key');
  assert.equal(capturedModel, POLLINATIONS_DEFAULT_MODEL);
  assert.match(reply, /Missão/);
});
