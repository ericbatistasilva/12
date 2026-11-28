import test from 'node:test';
import assert from 'node:assert/strict';
import { BlockId, CHUNK_SIZE_X, CHUNK_SIZE_Z, WORLD_HEIGHT } from '../src/core/types.js';
import { DEFAULT_GAME_SETTINGS } from '../src/core/gameState.js';
import { getQualityProfile, normalizeQualityPreset } from '../src/engine/visualPipeline.js';
import { buildChunkGeometries } from '../src/world/chunkMeshBuilder.js';
import { ChunkManager } from '../src/world/chunkManager.js';
import { WorldGenerator } from '../src/world/worldGenerator.js';
import { WorldStorage } from '../src/persistence/worldStorage.js';

test('eco quality preset is configured for very weak PCs', () => {
  const eco = getQualityProfile(normalizeQualityPreset('eco'));
  const perf = getQualityProfile('performance');
  const ultra = getQualityProfile('ultra');

  assert.equal(eco.preset, 'eco');
  assert.ok(eco.pixelRatioCap < perf.pixelRatioCap);
  assert.equal(eco.antialias, false);
  assert.equal(eco.shadowEnabled, false);
  assert.equal(eco.enableClouds, false);
  assert.equal(eco.cloudOctaves, 0);
  assert.equal(eco.enableWaterShaderEffects, false);
  assert.equal(eco.enableVertexAo, false);
  assert.equal(eco.maxChunkGensPerFrame, 1);
  assert.equal(eco.maxMeshRebuildsPerFrame, 1);
  assert.ok(eco.cameraFar < perf.cameraFar && perf.cameraFar < ultra.cameraFar);
});

test('buildChunkGeometries supports enableAo=false without extra neighbor AO lookups', () => {
  const blocks = new Uint8Array(CHUNK_SIZE_X * WORLD_HEIGHT * CHUNK_SIZE_Z);
  const idx = 2 * CHUNK_SIZE_X * CHUNK_SIZE_Z + 2 * CHUNK_SIZE_X + 2;
  blocks[idx] = BlockId.STONE;

  let borderLookups = 0;
  const countingLookup = {
    getBlockAt(): number {
      borderLookups++;
      return BlockId.AIR;
    }
  };

  const geo = buildChunkGeometries(0, 0, blocks, countingLookup, { enableAo: false });
  assert.ok(geo.opaqueGeometry !== null);
  assert.equal(borderLookups, 0);
  geo.opaqueGeometry.dispose();
});

test('ChunkManager slices chunk generation per frame and caches border lookups', () => {
  const gen = new WorldGenerator('eco-test-seed');
  const mgr = new ChunkManager(gen);

  // Render distance 2 = 25 chunks, mas com limite de 2 gerações por frame
  mgr.updateAroundPosition(0, 0, 2, 1, 2);
  assert.equal(mgr.getLoadedChunkCount(), 2);

  // Leitura repetida em chunk não carregado não deve falhar e deve retornar bloco consistente
  const b1 = mgr.getBlockAt(500, 10, 500);
  const b2 = mgr.getBlockAt(500, 10, 500);
  assert.equal(b1, b2);
});

test('WorldStorage preserves eco quality preset and renderDistance=1', () => {
  const memory = new Map<string, string>();
  const storage = new WorldStorage({
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => {
      memory.set(k, v);
    },
    removeItem: (k) => {
      memory.delete(k);
    }
  });

  storage.saveSettings({
    ...DEFAULT_GAME_SETTINGS,
    quality: 'eco',
    renderDistance: 1,
    shadows: false
  });

  const loaded = storage.loadSettings();
  assert.equal(loaded.quality, 'eco');
  assert.equal(loaded.renderDistance, 1);
  assert.equal(loaded.shadows, false);
});
