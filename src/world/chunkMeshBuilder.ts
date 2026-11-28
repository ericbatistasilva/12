import * as THREE from 'three';
import {
  BlockId,
  CHUNK_SIZE_X,
  CHUNK_SIZE_Z,
  WORLD_HEIGHT,
  getBlockDefinition,
  isBlockTransparent
} from '../core/types.js';
import { BlockFaceKind, getBlockFaceUvRect } from './blockTextureAtlas.js';

export interface WorldBlockLookup {
  getBlockAt(wx: number, wy: number, wz: number): number;
}

export interface ChunkGeometries {
  opaqueGeometry: THREE.BufferGeometry | null;
  transparentGeometry: THREE.BufferGeometry | null;
}

export interface BuildChunkOptions {
  enableAo?: boolean;
}

interface FaceDef {
  dir: [number, number, number];
  faceKind: BlockFaceKind;
  corners: ReadonlyArray<[number, number, number]>;
  aoOffsets: ReadonlyArray<ReadonlyArray<[number, number, number]>>;
}

const FACE_DEFS: ReadonlyArray<FaceDef> = [
  {
    dir: [1, 0, 0],
    faceKind: 'side',
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1]
    ],
    aoOffsets: [
      [[1, -1, 0], [1, 0, 1], [1, -1, 1]],
      [[1, -1, 0], [1, 0, -1], [1, -1, -1]],
      [[1, 1, 0], [1, 0, -1], [1, 1, -1]],
      [[1, 1, 0], [1, 0, 1], [1, 1, 1]]
    ]
  },
  {
    dir: [-1, 0, 0],
    faceKind: 'side',
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0]
    ],
    aoOffsets: [
      [[-1, -1, 0], [-1, 0, -1], [-1, -1, -1]],
      [[-1, -1, 0], [-1, 0, 1], [-1, -1, 1]],
      [[-1, 1, 0], [-1, 0, 1], [-1, 1, 1]],
      [[-1, 1, 0], [-1, 0, -1], [-1, 1, -1]]
    ]
  },
  {
    dir: [0, 1, 0],
    faceKind: 'top',
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0]
    ],
    aoOffsets: [
      [[-1, 1, 0], [0, 1, 1], [-1, 1, 1]],
      [[1, 1, 0], [0, 1, 1], [1, 1, 1]],
      [[1, 1, 0], [0, 1, -1], [1, 1, -1]],
      [[-1, 1, 0], [0, 1, -1], [-1, 1, -1]]
    ]
  },
  {
    dir: [0, -1, 0],
    faceKind: 'bottom',
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1]
    ],
    aoOffsets: [
      [[-1, -1, 0], [0, -1, -1], [-1, -1, -1]],
      [[1, -1, 0], [0, -1, -1], [1, -1, -1]],
      [[1, -1, 0], [0, -1, 1], [1, -1, 1]],
      [[-1, -1, 0], [0, -1, 1], [-1, -1, 1]]
    ]
  },
  {
    dir: [0, 0, 1],
    faceKind: 'side',
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1]
    ],
    aoOffsets: [
      [[-1, 0, 1], [0, -1, 1], [-1, -1, 1]],
      [[1, 0, 1], [0, -1, 1], [1, -1, 1]],
      [[1, 0, 1], [0, 1, 1], [1, 1, 1]],
      [[-1, 0, 1], [0, 1, 1], [-1, 1, 1]]
    ]
  },
  {
    dir: [0, 0, -1],
    faceKind: 'side',
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0]
    ],
    aoOffsets: [
      [[1, 0, -1], [0, -1, -1], [1, -1, -1]],
      [[-1, 0, -1], [0, -1, -1], [-1, -1, -1]],
      [[-1, 0, -1], [0, 1, -1], [-1, 1, -1]],
      [[1, 0, -1], [0, 1, -1], [1, 1, -1]]
    ]
  }
];

interface MeshBuffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  animKinds: number[];
  animWeights: number[];
  indices: number[];
}

function createBuffers(): MeshBuffers {
  return {
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
    animKinds: [],
    animWeights: [],
    indices: []
  };
}

function blockToneVariation(wx: number, wy: number, wz: number): number {
  const h = Math.sin(wx * 12.9898 + wy * 78.233 + wz * 37.719) * 43758.5453;
  const frac = h - Math.floor(h);
  return 0.94 + frac * 0.12;
}

const AO_FACTORS = [1.0, 0.84, 0.68, 0.52];

function vertexAoFactor(
  side1Solid: boolean,
  side2Solid: boolean,
  cornerSolid: boolean
): number {
  const occ = side1Solid && side2Solid ? 3 : (side1Solid ? 1 : 0) + (side2Solid ? 1 : 0) + (cornerSolid ? 1 : 0);
  return AO_FACTORS[occ] ?? 1.0;
}

export function computeVertexAnimKindAndWeight(
  blockId: number,
  faceKind: BlockFaceKind,
  localCornerY: number
): { animKind: number; animWeight: number } {
  if (blockId === BlockId.WATER) {
    if (faceKind === 'top') {
      return { animKind: 1.0, animWeight: 1.0 };
    }
    if (faceKind === 'side') {
      return {
        animKind: 1.0,
        animWeight: localCornerY > 0.5 ? 1.0 : 0.0
      };
    }
    return { animKind: 1.0, animWeight: 0.0 };
  }

  if (blockId === BlockId.LEAVES) {
    const clampedY = Math.max(0, Math.min(1, localCornerY));
    return {
      animKind: 2.0,
      animWeight: clampedY
    };
  }

  return { animKind: 0.0, animWeight: 0.0 };
}

interface CachedBlockVisual {
  solid: boolean;
  transparent: boolean;
  opaqueOccluder: boolean;
  topRgb: [number, number, number];
  sideRgb: [number, number, number];
  bottomRgb: [number, number, number];
}

const blockVisualCache = new Map<number, CachedBlockVisual>();
const tempColor = new THREE.Color();

function getCachedBlockVisual(blockId: number): CachedBlockVisual {
  let cached = blockVisualCache.get(blockId);
  if (cached) {
    return cached;
  }
  const def = getBlockDefinition(blockId);
  const transparent = isBlockTransparent(blockId);
  tempColor.set(def.colors.top);
  const topRgb: [number, number, number] = [tempColor.r, tempColor.g, tempColor.b];
  tempColor.set(def.colors.side);
  const sideRgb: [number, number, number] = [tempColor.r, tempColor.g, tempColor.b];
  tempColor.set(def.colors.bottom);
  const bottomRgb: [number, number, number] = [tempColor.r, tempColor.g, tempColor.b];

  cached = {
    solid: def.solid,
    transparent,
    opaqueOccluder: blockId !== BlockId.AIR && !transparent && def.solid,
    topRgb,
    sideRgb,
    bottomRgb
  };
  blockVisualCache.set(blockId, cached);
  return cached;
}

function toBufferGeometry(buffers: MeshBuffers): THREE.BufferGeometry | null {
  if (buffers.positions.length === 0 || buffers.indices.length === 0) {
    return null;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffers.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buffers.normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buffers.uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffers.colors, 3));
  geometry.setAttribute('aAnimKind', new THREE.Float32BufferAttribute(buffers.animKinds, 1));
  geometry.setAttribute('aAnimWeight', new THREE.Float32BufferAttribute(buffers.animWeights, 1));
  geometry.setIndex(buffers.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildChunkGeometries(
  cx: number,
  cz: number,
  blocks: Uint8Array,
  worldLookup: WorldBlockLookup,
  options?: BuildChunkOptions
): ChunkGeometries {
  const enableAo = options?.enableAo ?? true;
  const opaque = createBuffers();
  const transparent = createBuffers();

  const baseX = cx * CHUNK_SIZE_X;
  const baseZ = cz * CHUNK_SIZE_Z;
  const layerSize = CHUNK_SIZE_X * CHUNK_SIZE_Z;

  const getLocalOrWorld = (lx: number, wy: number, lz: number): number => {
    if (wy < 0 || wy >= WORLD_HEIGHT) {
      return BlockId.AIR;
    }
    if (lx >= 0 && lx < CHUNK_SIZE_X && lz >= 0 && lz < CHUNK_SIZE_Z) {
      return blocks[wy * layerSize + lz * CHUNK_SIZE_X + lx] ?? BlockId.AIR;
    }
    return worldLookup.getBlockAt(baseX + lx, wy, baseZ + lz);
  };

  for (let wy = 0; wy < WORLD_HEIGHT; wy++) {
    const yOffset = wy * layerSize;
    for (let lz = 0; lz < CHUNK_SIZE_Z; lz++) {
      const zOffset = yOffset + lz * CHUNK_SIZE_X;
      for (let lx = 0; lx < CHUNK_SIZE_X; lx++) {
        const blockId = blocks[zOffset + lx] ?? BlockId.AIR;
        if (blockId === BlockId.AIR) {
          continue;
        }

        const vis = getCachedBlockVisual(blockId);
        const isTrans = vis.transparent;
        const target = isTrans ? transparent : opaque;
        const tone = blockToneVariation(baseX + lx, wy, baseZ + lz);

        for (let f = 0; f < FACE_DEFS.length; f++) {
          const face = FACE_DEFS[f]!;
          const dx = face.dir[0];
          const dy = face.dir[1];
          const dz = face.dir[2];
          const neighborId = getLocalOrWorld(lx + dx, wy + dy, lz + dz);

          if (neighborId !== BlockId.AIR) {
            if (isTrans && neighborId === blockId) {
              continue;
            }
            if (getCachedBlockVisual(neighborId).opaqueOccluder) {
              continue;
            }
          }

          const uvRect = getBlockFaceUvRect(blockId, face.faceKind);
          const rgb =
            face.faceKind === 'top'
              ? vis.topRgb
              : face.faceKind === 'bottom'
                ? vis.bottomRgb
                : vis.sideRgb;

          const baseVertexIndex = target.positions.length / 3;
          let ao0 = 1.0;
          let ao1 = 1.0;
          let ao2 = 1.0;
          let ao3 = 1.0;

          const isWater = blockId === BlockId.WATER;
          const isLeaves = blockId === BlockId.LEAVES;
          const animKind = isWater ? 1.0 : isLeaves ? 2.0 : 0.0;

          for (let c = 0; c < 4; c++) {
            const corner = face.corners[c]!;
            const cxOff = corner[0];
            const cyOff = corner[1];
            const czOff = corner[2];

            target.positions.push(baseX + lx + cxOff, wy + cyOff, baseZ + lz + czOff);
            target.normals.push(dx, dy, dz);

            if (c === 0) target.uvs.push(uvRect.u0, uvRect.v0);
            else if (c === 1) target.uvs.push(uvRect.u1, uvRect.v0);
            else if (c === 2) target.uvs.push(uvRect.u1, uvRect.v1);
            else target.uvs.push(uvRect.u0, uvRect.v1);

            let ao = 1.0;
            if (enableAo && !isTrans) {
              const aoGroup = face.aoOffsets[c]!;
              const s1Id = getLocalOrWorld(lx + aoGroup[0]![0], wy + aoGroup[0]![1], lz + aoGroup[0]![2]);
              const s2Id = getLocalOrWorld(lx + aoGroup[1]![0], wy + aoGroup[1]![1], lz + aoGroup[1]![2]);
              const crId = getLocalOrWorld(lx + aoGroup[2]![0], wy + aoGroup[2]![1], lz + aoGroup[2]![2]);

              const s1Solid = s1Id !== BlockId.AIR && getCachedBlockVisual(s1Id).opaqueOccluder;
              const s2Solid = s2Id !== BlockId.AIR && getCachedBlockVisual(s2Id).opaqueOccluder;
              const crSolid = crId !== BlockId.AIR && getCachedBlockVisual(crId).opaqueOccluder;
              ao = vertexAoFactor(s1Solid, s2Solid, crSolid);
            }

            if (c === 0) ao0 = ao;
            else if (c === 1) ao1 = ao;
            else if (c === 2) ao2 = ao;
            else ao3 = ao;

            const shade = ao * tone;
            target.colors.push(rgb[0] * shade, rgb[1] * shade, rgb[2] * shade);

            let animWeight = 0.0;
            if (isWater) {
              if (face.faceKind === 'top') animWeight = 1.0;
              else if (face.faceKind === 'side') animWeight = cyOff > 0.5 ? 1.0 : 0.0;
            } else if (isLeaves) {
              animWeight = cyOff < 0 ? 0 : cyOff > 1 ? 1 : cyOff;
            }
            target.animKinds.push(animKind);
            target.animWeights.push(animWeight);
          }

          if (ao0 + ao2 >= ao1 + ao3) {
            target.indices.push(
              baseVertexIndex,
              baseVertexIndex + 1,
              baseVertexIndex + 2,
              baseVertexIndex,
              baseVertexIndex + 2,
              baseVertexIndex + 3
            );
          } else {
            target.indices.push(
              baseVertexIndex + 1,
              baseVertexIndex + 2,
              baseVertexIndex + 3,
              baseVertexIndex + 1,
              baseVertexIndex + 3,
              baseVertexIndex
            );
          }
        }
      }
    }
  }

  return {
    opaqueGeometry: toBufferGeometry(opaque),
    transparentGeometry: toBufferGeometry(transparent)
  };
}
