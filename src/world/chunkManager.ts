import * as THREE from 'three';
import {
  BlockId,
  CHUNK_SIZE_X,
  CHUNK_SIZE_Z,
  WORLD_HEIGHT,
  isBlockSolid
} from '../core/types.js';
import type { SerializedChunk } from '../core/gameState.js';
import { buildChunkGeometries } from './chunkMeshBuilder.js';
import { WorldGenerator } from './worldGenerator.js';

export interface ChunkRecord {
  cx: number;
  cz: number;
  key: string;
  blocks: Uint8Array;
  modified: boolean;
  dirtyMesh: boolean;
  opaqueMesh: THREE.Mesh | null;
  transparentMesh: THREE.Mesh | null;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunkCoords(wx: number, wz: number): { cx: number; cz: number; lx: number; lz: number } {
  const fx = Math.floor(wx);
  const fz = Math.floor(wz);
  const cx = Math.floor(fx / CHUNK_SIZE_X);
  const cz = Math.floor(fz / CHUNK_SIZE_Z);
  const lx = ((fx % CHUNK_SIZE_X) + CHUNK_SIZE_X) % CHUNK_SIZE_X;
  const lz = ((fz % CHUNK_SIZE_Z) + CHUNK_SIZE_Z) % CHUNK_SIZE_Z;
  return { cx, cz, lx, lz };
}

export class ChunkManager {
  public readonly generator: WorldGenerator;
  private readonly chunks: Map<string, ChunkRecord> = new Map();
  private readonly borderCache: Map<string, Uint8Array> = new Map();
  private readonly scene: THREE.Scene | null;
  private readonly opaqueMaterial: THREE.Material | null;
  private readonly transparentMaterial: THREE.Material | null;
  private vertexAoEnabled = true;
  private lastCenterCx = Number.NaN;
  private lastCenterCz = Number.NaN;
  private lastRenderDistance = -1;

  constructor(
    generator: WorldGenerator,
    scene: THREE.Scene | null = null,
    opaqueMaterial: THREE.Material | null = null,
    transparentMaterial: THREE.Material | null = null
  ) {
    this.generator = generator;
    this.scene = scene;
    this.opaqueMaterial = opaqueMaterial;
    this.transparentMaterial = transparentMaterial;
  }

  setVertexAoEnabled(enabled: boolean): void {
    if (this.vertexAoEnabled === enabled) {
      return;
    }
    this.vertexAoEnabled = enabled;
    for (const record of this.chunks.values()) {
      record.dirtyMesh = true;
    }
  }

  getLoadedChunkCount(): number {
    return this.chunks.size;
  }

  getChunk(cx: number, cz: number): ChunkRecord | undefined {
    return this.chunks.get(chunkKey(cx, cz));
  }

  loadSavedChunks(savedChunks: SerializedChunk[]): void {
    for (const sc of savedChunks) {
      const key = chunkKey(sc.cx, sc.cz);
      const blocks = new Uint8Array(CHUNK_SIZE_X * WORLD_HEIGHT * CHUNK_SIZE_Z);
      const len = Math.min(blocks.length, sc.blocks.length);
      for (let i = 0; i < len; i++) {
        blocks[i] = sc.blocks[i];
      }
      const existing = this.chunks.get(key);
      if (existing) {
        existing.blocks = blocks;
        existing.modified = true;
        existing.dirtyMesh = true;
      } else {
        this.chunks.set(key, {
          cx: sc.cx,
          cz: sc.cz,
          key,
          blocks,
          modified: true,
          dirtyMesh: true,
          opaqueMesh: null,
          transparentMesh: null
        });
      }
      this.borderCache.delete(key);
    }
  }

  ensureChunk(cx: number, cz: number): ChunkRecord {
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) {
      return existing;
    }
    const cached = this.borderCache.get(key);
    const blocks = cached ?? this.generator.generateChunkBlocks(cx, cz);
    if (cached) {
      this.borderCache.delete(key);
    }
    const record: ChunkRecord = {
      cx,
      cz,
      key,
      blocks,
      modified: false,
      dirtyMesh: true,
      opaqueMesh: null,
      transparentMesh: null
    };
    this.chunks.set(key, record);
    return record;
  }

  getBlockAt(wx: number, wy: number, wz: number): number {
    const y = Math.floor(wy);
    if (y < 0 || y >= WORLD_HEIGHT) {
      return BlockId.AIR;
    }
    const { cx, cz, lx, lz } = worldToChunkCoords(wx, wz);
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    const idx = y * CHUNK_SIZE_X * CHUNK_SIZE_Z + lz * CHUNK_SIZE_X + lx;
    if (existing) {
      return existing.blocks[idx] ?? BlockId.AIR;
    }

    let cached = this.borderCache.get(key);
    if (!cached) {
      cached = this.generator.generateChunkBlocks(cx, cz);
      if (this.borderCache.size >= 16) {
        const oldestKey = this.borderCache.keys().next().value;
        if (oldestKey !== undefined) {
          this.borderCache.delete(oldestKey);
        }
      }
      this.borderCache.set(key, cached);
    }
    return cached[idx] ?? BlockId.AIR;
  }

  isSolidAt(wx: number, wy: number, wz: number): boolean {
    return isBlockSolid(this.getBlockAt(wx, wy, wz));
  }

  setBlockAt(wx: number, wy: number, wz: number, blockId: number): boolean {
    const x = Math.floor(wx);
    const y = Math.floor(wy);
    const z = Math.floor(wz);
    if (y < 0 || y >= WORLD_HEIGHT) {
      return false;
    }

    const { cx, cz, lx, lz } = worldToChunkCoords(x, z);
    const chunk = this.ensureChunk(cx, cz);
    const idx = y * CHUNK_SIZE_X * CHUNK_SIZE_Z + lz * CHUNK_SIZE_X + lx;

    if (chunk.blocks[idx] === blockId) {
      return false;
    }

    chunk.blocks[idx] = blockId;
    chunk.modified = true;
    chunk.dirtyMesh = true;

    // Marca chunks vizinhos se o bloco alterado estiver na borda do chunk
    if (lx === 0) this.markDirtyIfLoaded(cx - 1, cz);
    if (lx === CHUNK_SIZE_X - 1) this.markDirtyIfLoaded(cx + 1, cz);
    if (lz === 0) this.markDirtyIfLoaded(cx, cz - 1);
    if (lz === CHUNK_SIZE_Z - 1) this.markDirtyIfLoaded(cx, cz + 1);

    return true;
  }

  private markDirtyIfLoaded(cx: number, cz: number): void {
    const neighbor = this.chunks.get(chunkKey(cx, cz));
    if (neighbor) {
      neighbor.dirtyMesh = true;
    }
  }

  updateAroundPosition(
    posX: number,
    posZ: number,
    renderDistance: number,
    maxMeshRebuildsPerFrame = 3,
    maxChunkGensPerFrame = Number.POSITIVE_INFINITY
  ): void {
    const center = worldToChunkCoords(posX, posZ);
    const movedChunk =
      center.cx !== this.lastCenterCx ||
      center.cz !== this.lastCenterCz ||
      renderDistance !== this.lastRenderDistance;

    if (movedChunk) {
      const desiredKeys = new Set<string>();
      const missingCoords: Array<{ cx: number; cz: number; distSq: number }> = [];

      for (let dz = -renderDistance; dz <= renderDistance; dz++) {
        for (let dx = -renderDistance; dx <= renderDistance; dx++) {
          const cx = center.cx + dx;
          const cz = center.cz + dz;
          const key = chunkKey(cx, cz);
          desiredKeys.add(key);
          if (!this.chunks.has(key)) {
            missingCoords.push({ cx, cz, distSq: dx * dx + dz * dz });
          }
        }
      }

      if (missingCoords.length > 0) {
        missingCoords.sort((a, b) => a.distSq - b.distSq);
        const genLimit = Math.min(missingCoords.length, maxChunkGensPerFrame);
        for (let i = 0; i < genLimit; i++) {
          const item = missingCoords[i]!;
          this.ensureChunk(item.cx, item.cz);
        }
      }

      // Descarrega chunks distantes (preservando os modificados na memória até salvar)
      for (const [key, record] of this.chunks.entries()) {
        if (!desiredKeys.has(key)) {
          this.disposeChunkMesh(record);
          if (!record.modified) {
            this.chunks.delete(key);
          }
        }
      }

      // Só fixa o centro quando todos os chunks desejados já tiverem sido gerados
      if (missingCoords.length <= maxChunkGensPerFrame) {
        this.lastCenterCx = center.cx;
        this.lastCenterCz = center.cz;
        this.lastRenderDistance = renderDistance;
      }
    }

    // Reconstrói malhas pendentes mais próximas do jogador primeiro
    const dirtyCandidates: Array<{ record: ChunkRecord; distSq: number }> = [];
    for (const record of this.chunks.values()) {
      if (!record.dirtyMesh) continue;
      const dx = record.cx - center.cx;
      const dz = record.cz - center.cz;
      if (Math.abs(dx) <= renderDistance && Math.abs(dz) <= renderDistance) {
        dirtyCandidates.push({ record, distSq: dx * dx + dz * dz });
      }
    }

    if (dirtyCandidates.length > 0) {
      if (dirtyCandidates.length > maxMeshRebuildsPerFrame) {
        dirtyCandidates.sort((a, b) => a.distSq - b.distSq);
      }
      const rebuildLimit = Math.min(dirtyCandidates.length, maxMeshRebuildsPerFrame);
      for (let i = 0; i < rebuildLimit; i++) {
        this.rebuildChunkMesh(dirtyCandidates[i]!.record);
      }
    }
  }

  rebuildAllDirtyMeshes(): void {
    for (const record of this.chunks.values()) {
      if (record.dirtyMesh) {
        this.rebuildChunkMesh(record);
      }
    }
  }

  rebuildChunkMesh(record: ChunkRecord): void {
    this.disposeChunkMesh(record);
    record.dirtyMesh = false;

    if (!this.scene || !this.opaqueMaterial || !this.transparentMaterial) {
      return;
    }

    const built = buildChunkGeometries(record.cx, record.cz, record.blocks, this, {
      enableAo: this.vertexAoEnabled
    });

    if (built.opaqueGeometry) {
      const mesh = new THREE.Mesh(built.opaqueGeometry, this.opaqueMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      this.scene.add(mesh);
      record.opaqueMesh = mesh;
    }

    if (built.transparentGeometry) {
      const mesh = new THREE.Mesh(built.transparentGeometry, this.transparentMaterial);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      this.scene.add(mesh);
      record.transparentMesh = mesh;
    }
  }

  private disposeChunkMesh(record: ChunkRecord): void {
    if (record.opaqueMesh) {
      this.scene?.remove(record.opaqueMesh);
      record.opaqueMesh.geometry.dispose();
      record.opaqueMesh = null;
    }
    if (record.transparentMesh) {
      this.scene?.remove(record.transparentMesh);
      record.transparentMesh.geometry.dispose();
      record.transparentMesh = null;
    }
  }

  getModifiedChunksSerialized(): SerializedChunk[] {
    const result: SerializedChunk[] = [];
    for (const record of this.chunks.values()) {
      if (record.modified) {
        result.push({
          cx: record.cx,
          cz: record.cz,
          blocks: Array.from(record.blocks)
        });
      }
    }
    return result;
  }

  disposeAll(): void {
    for (const record of this.chunks.values()) {
      this.disposeChunkMesh(record);
    }
    this.chunks.clear();
    this.borderCache.clear();
  }
}
