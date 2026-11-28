import * as THREE from 'three';
import { BlockId, BlockTypeId } from '../core/types.js';
import { mulberry32 } from '../world/noise.js';

export interface BlockAtlasResources {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface UvRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export type BlockFaceKind = 'top' | 'side' | 'bottom';

// Grade pixel-art 16x16 nítida estilo Minecraft ampliada 4x (64px) para nitidez perfeita com mipmaps
const PIXEL_RES = 16;
const TILE_PX = 64;
const ATLAS_COLS = 6;
const ATLAS_ROWS = 4;

type AtlasTileKey =
  | 'grass_top'
  | 'grass_side'
  | 'dirt'
  | 'stone'
  | 'sand'
  | 'wood_top'
  | 'wood_side'
  | 'planks'
  | 'cobblestone'
  | 'water'
  | 'glass'
  | 'leaves'
  | 'tall_grass'
  | 'flower'
  | 'coal_ore'
  | 'iron_ore'
  | 'gold_ore'
  | 'diamond_ore'
  | 'torch'
  | 'bedrock'
  | 'crafting_top'
  | 'crafting_side'
  | 'furnace_top'
  | 'furnace_side';

const ATLAS_CELLS: Record<AtlasTileKey, { col: number; row: number }> = {
  grass_top: { col: 0, row: 0 },
  grass_side: { col: 1, row: 0 },
  dirt: { col: 2, row: 0 },
  stone: { col: 3, row: 0 },
  coal_ore: { col: 4, row: 0 },
  bedrock: { col: 5, row: 0 },
  sand: { col: 0, row: 1 },
  wood_top: { col: 1, row: 1 },
  wood_side: { col: 2, row: 1 },
  planks: { col: 3, row: 1 },
  iron_ore: { col: 4, row: 1 },
  crafting_top: { col: 5, row: 1 },
  cobblestone: { col: 0, row: 2 },
  water: { col: 1, row: 2 },
  glass: { col: 2, row: 2 },
  leaves: { col: 3, row: 2 },
  gold_ore: { col: 4, row: 2 },
  crafting_side: { col: 5, row: 2 },
  tall_grass: { col: 0, row: 3 },
  flower: { col: 1, row: 3 },
  diamond_ore: { col: 2, row: 3 },
  torch: { col: 3, row: 3 },
  furnace_top: { col: 4, row: 3 },
  furnace_side: { col: 5, row: 3 }
};

type Rgba = [number, number, number, number];

function hashTileSeed(baseSeed: number, key: string): number {
  let h = baseSeed >>> 0;
  for (let i = 0; i < key.length; i++) {
    h = (Math.imul(h ^ key.charCodeAt(i), 0x85ebca6b)) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return h >>> 0;
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]!;
}

// Máscara de clusters de minério 16x16 (estilo aglomerado clássico do Minecraft)
const ORE_CLUSTERS: ReadonlyArray<[number, number]> = [
  [3, 3], [4, 3], [4, 4], [5, 4],
  [10, 2], [11, 2], [11, 3],
  [2, 9], [3, 9], [3, 10], [4, 10],
  [9, 8], [10, 8], [10, 9], [11, 9], [10, 10],
  [6, 13], [7, 13], [7, 12],
  [13, 12], [14, 12], [13, 13]
];

function isOrePixel(x: number, y: number): boolean {
  for (let i = 0; i < ORE_CLUSTERS.length; i++) {
    const p = ORE_CLUSTERS[i]!;
    if (p[0] === x && p[1] === y) return true;
  }
  return false;
}

function renderPixelArtTile(key: AtlasTileKey, baseSeed: number): { color: Uint8ClampedArray; bump: Uint8ClampedArray } {
  const color = new Uint8ClampedArray(PIXEL_RES * PIXEL_RES * 4);
  const bump = new Uint8ClampedArray(PIXEL_RES * PIXEL_RES * 4);
  const rng = mulberry32(hashTileSeed(baseSeed, key));

  const setPx = (x: number, y: number, rgba: Rgba, heightVal?: number) => {
    const idx = (y * PIXEL_RES + x) * 4;
    color[idx] = rgba[0];
    color[idx + 1] = rgba[1];
    color[idx + 2] = rgba[2];
    color[idx + 3] = rgba[3];
    const h = heightVal ?? Math.round(rgba[0] * 0.299 + rgba[1] * 0.587 + rgba[2] * 0.114);
    bump[idx] = h;
    bump[idx + 1] = h;
    bump[idx + 2] = h;
    bump[idx + 3] = 255;
  };

  const grassPalette: Rgba[] = [
    [94, 179, 58, 255],
    [82, 163, 49, 255],
    [108, 192, 68, 255],
    [71, 145, 42, 255],
    [118, 201, 76, 255]
  ];
  const dirtPalette: Rgba[] = [
    [134, 96, 67, 255],
    [121, 85, 58, 255],
    [148, 107, 74, 255],
    [107, 73, 49, 255],
    [156, 118, 86, 255]
  ];
  const stonePalette: Rgba[] = [
    [125, 129, 134, 255],
    [115, 119, 124, 255],
    [138, 142, 148, 255],
    [104, 108, 113, 255],
    [146, 150, 156, 255]
  ];
  const sandPalette: Rgba[] = [
    [226, 211, 149, 255],
    [217, 200, 136, 255],
    [235, 222, 164, 255],
    [206, 188, 124, 255]
  ];

  // Perfil de borda de grama para grass_side
  const grassDrop = [4, 5, 4, 3, 5, 6, 4, 3, 4, 5, 6, 4, 3, 5, 4, 5];

  for (let y = 0; y < PIXEL_RES; y++) {
    for (let x = 0; x < PIXEL_RES; x++) {
      switch (key) {
        case 'grass_top': {
          const c = pick(grassPalette, rng);
          setPx(x, y, c);
          break;
        }
        case 'grass_side': {
          const drop = grassDrop[x] ?? 4;
          if (y < drop) {
            const c = y === drop - 1 ? grassPalette[3]! : pick(grassPalette, rng);
            setPx(x, y, c, y === drop - 1 ? 190 : 155);
          } else {
            const c = rng() < 0.08 ? [112, 112, 112, 255] as Rgba : pick(dirtPalette, rng);
            setPx(x, y, c, 110);
          }
          break;
        }
        case 'dirt': {
          const c = rng() < 0.07 ? [115, 115, 118, 255] as Rgba : pick(dirtPalette, rng);
          setPx(x, y, c);
          break;
        }
        case 'stone': {
          const streak = (y % 4 === 0 && rng() < 0.35) ? stonePalette[3]! : pick(stonePalette, rng);
          setPx(x, y, streak);
          break;
        }
        case 'bedrock': {
          const shades: Rgba[] = [
            [32, 34, 38, 255],
            [52, 55, 62, 255],
            [20, 21, 24, 255],
            [76, 80, 88, 255]
          ];
          setPx(x, y, pick(shades, rng));
          break;
        }
        case 'coal_ore':
        case 'iron_ore':
        case 'gold_ore':
        case 'diamond_ore': {
          const base = pick(stonePalette, rng);
          if (isOrePixel(x, y)) {
            const highlight = rng() < 0.4;
            if (key === 'coal_ore') {
              setPx(x, y, highlight ? [46, 49, 56, 255] : [22, 24, 28, 255], 70);
            } else if (key === 'iron_ore') {
              setPx(x, y, highlight ? [232, 198, 166, 255] : [196, 158, 126, 255], 215);
            } else if (key === 'gold_ore') {
              setPx(x, y, highlight ? [255, 232, 92, 255] : [234, 179, 8, 255], 235);
            } else {
              setPx(x, y, highlight ? [142, 246, 255, 255] : [34, 211, 238, 255], 245);
            }
          } else {
            setPx(x, y, base, 120);
          }
          break;
        }
        case 'sand': {
          setPx(x, y, pick(sandPalette, rng));
          break;
        }
        case 'wood_top': {
          const dx = Math.abs(x - 7.5);
          const dy = Math.abs(y - 7.5);
          const ring = Math.floor(Math.max(dx, dy));
          if (ring >= 7) {
            setPx(x, y, [88, 58, 32, 255], 100);
          } else if (ring % 2 === 0) {
            setPx(x, y, [176, 134, 82, 255], 165);
          } else {
            setPx(x, y, [152, 112, 66, 255], 135);
          }
          break;
        }
        case 'wood_side': {
          const barkCols: Rgba[] = [
            [102, 69, 38, 255],
            [86, 57, 31, 255],
            [118, 82, 46, 255],
            [72, 47, 25, 255]
          ];
          const ridge = (x % 3 === 0) ? barkCols[3]! : (x % 3 === 1 ? barkCols[2]! : pick(barkCols, rng));
          const c = rng() < 0.25 ? pick(barkCols, rng) : ridge;
          setPx(x, y, c, x % 3 === 0 ? 85 : 165);
          break;
        }
        case 'planks': {
          const rowInPlank = y % 4;
          const plankIdx = Math.floor(y / 4);
          const seamX = (plankIdx % 2 === 0) ? 7 : 15;
          if (rowInPlank === 0 || x === seamX) {
            setPx(x, y, [126, 88, 46, 255], 65);
          } else if (rowInPlank === 1) {
            setPx(x, y, [206, 161, 98, 255], 195);
          } else {
            const shades: Rgba[] = [
              [189, 144, 84, 255],
              [178, 134, 76, 255],
              [196, 151, 90, 255]
            ];
            setPx(x, y, pick(shades, rng), 150);
          }
          break;
        }
        case 'cobblestone': {
          const gx = Math.floor(x / 4);
          const gy = Math.floor(y / 4);
          const lx = x % 4;
          const ly = y % 4;
          const shift = (gy % 2) * 2;
          const sx = (x + shift) % 4;
          const isMortar = ly === 0 || sx === 0;
          if (isMortar) {
            setPx(x, y, [78, 82, 88, 255], 60);
          } else if (ly === 1 && lx !== 3) {
            setPx(x, y, [156, 160, 166, 255], 210);
          } else {
            const tone = ((gx * 5 + gy * 7) % 3);
            const c = stonePalette[tone] ?? stonePalette[0]!;
            setPx(x, y, c, 150);
          }
          break;
        }
        case 'water': {
          const wave = Math.sin((x * 0.6 + y * 0.45)) * 12;
          setPx(x, y, [38 + wave * 0.4, 136 + wave, 226 + wave * 0.6, 198], 128);
          break;
        }
        case 'glass': {
          const border = x === 0 || x === 15 || y === 0 || y === 15;
          const glint = (x === 3 && y === 3) || (x === 4 && y === 2) || (x === 2 && y === 4) || (x === 12 && y === 11) || (x === 11 && y === 12);
          if (border) {
            setPx(x, y, [196, 232, 248, 230], 200);
          } else if (glint) {
            setPx(x, y, [242, 252, 255, 185], 190);
          } else {
            setPx(x, y, [186, 228, 246, 48], 120);
          }
          break;
        }
        case 'leaves': {
          const leafCols: Rgba[] = [
            [56, 146, 36, 255],
            [70, 166, 46, 255],
            [44, 122, 28, 255],
            [86, 182, 56, 255]
          ];
          const hole = rng() < 0.14 && x > 0 && x < 15 && y > 0 && y < 15;
          if (hole) {
            setPx(x, y, [0, 0, 0, 0], 0);
          } else {
            setPx(x, y, pick(leafCols, rng), 150);
          }
          break;
        }
        case 'tall_grass': {
          const blade = (x === 4 || x === 5 || x === 10 || x === 11 || (x === 7 && y > 5)) && y > 3;
          if (blade) {
            setPx(x, y, y < 8 ? [112, 198, 66, 255] : [72, 152, 42, 255], 150);
          } else {
            setPx(x, y, [0, 0, 0, 0], 0);
          }
          break;
        }
        case 'flower': {
          const stem = (x === 7 || x === 8) && y >= 8 && y <= 14;
          const center = (x === 7 || x === 8) && (y === 5 || y === 6);
          const petal = Math.abs(x - 7.5) <= 2.5 && Math.abs(y - 5.5) <= 2.5;
          if (center) {
            setPx(x, y, [250, 204, 21, 255], 200);
          } else if (petal) {
            setPx(x, y, [239, 68, 68, 255], 180);
          } else if (stem) {
            setPx(x, y, [66, 158, 44, 255], 140);
          } else {
            setPx(x, y, [0, 0, 0, 0], 0);
          }
          break;
        }
        case 'torch': {
          const stick = (x === 7 || x === 8) && y >= 6 && y <= 15;
          const flame = (x >= 6 && x <= 9) && y >= 2 && y <= 5;
          const core = (x === 7 || x === 8) && (y === 3 || y === 4);
          if (core) {
            setPx(x, y, [255, 250, 180, 255], 255);
          } else if (flame) {
            setPx(x, y, [255, 168, 34, 255], 220);
          } else if (stick) {
            setPx(x, y, [146, 96, 48, 255], 140);
          } else {
            setPx(x, y, [0, 0, 0, 0], 0);
          }
          break;
        }
        case 'crafting_top': {
          const border = x === 0 || x === 15 || y === 0 || y === 15;
          const gridLine = x === 5 || x === 10 || y === 5 || y === 10;
          if (border) {
            setPx(x, y, [112, 74, 38, 255], 90);
          } else if (gridLine) {
            setPx(x, y, [84, 52, 26, 255], 65);
          } else {
            setPx(x, y, [186, 134, 74, 255], 170);
          }
          break;
        }
        case 'crafting_side': {
          const border = x === 0 || x === 15 || y === 0 || y === 15 || y === 4;
          const toolIcon = (x === 4 && y >= 6 && y <= 12) || (x === 11 && y >= 6 && y <= 12) || (y === 6 && x >= 3 && x <= 5);
          if (border) {
            setPx(x, y, [102, 66, 34, 255], 80);
          } else if (toolIcon) {
            setPx(x, y, [186, 194, 204, 255], 210);
          } else {
            setPx(x, y, [166, 118, 64, 255], 150);
          }
          break;
        }
        case 'furnace_top': {
          const border = x === 0 || x === 15 || y === 0 || y === 15;
          setPx(x, y, border ? [82, 86, 92, 255] : pick(stonePalette, rng));
          break;
        }
        case 'furnace_side': {
          const border = x === 0 || x === 15 || y === 0 || y === 15;
          const topSlot = x >= 3 && x <= 12 && y >= 3 && y <= 6;
          const fireSlot = x >= 4 && x <= 11 && y >= 10 && y <= 13;
          if (fireSlot) {
            const ember = y >= 12 ? [255, 148, 32, 255] as Rgba : [42, 26, 22, 255] as Rgba;
            setPx(x, y, ember, 40);
          } else if (topSlot) {
            setPx(x, y, [38, 40, 44, 255], 50);
          } else if (border) {
            setPx(x, y, [78, 82, 88, 255], 90);
          } else {
            setPx(x, y, pick(stonePalette, rng), 150);
          }
          break;
        }
      }
    }
  }

  return { color, bump };
}

function resolveAtlasTileKey(blockId: BlockTypeId | number, faceKind: BlockFaceKind): AtlasTileKey {
  switch (blockId) {
    case BlockId.GRASS:
      if (faceKind === 'top') return 'grass_top';
      if (faceKind === 'side') return 'grass_side';
      return 'dirt';
    case BlockId.DIRT:
      return 'dirt';
    case BlockId.STONE:
      return 'stone';
    case BlockId.SAND:
      return 'sand';
    case BlockId.WOOD:
      return faceKind === 'top' || faceKind === 'bottom' ? 'wood_top' : 'wood_side';
    case BlockId.PLANKS:
      return 'planks';
    case BlockId.COBBLESTONE:
      return 'cobblestone';
    case BlockId.WATER:
      return 'water';
    case BlockId.GLASS:
      return 'glass';
    case BlockId.LEAVES:
      return 'leaves';
    case BlockId.TALL_GRASS:
      return 'tall_grass';
    case BlockId.FLOWER:
      return 'flower';
    case BlockId.COAL_ORE:
      return 'coal_ore';
    case BlockId.IRON_ORE:
      return 'iron_ore';
    case BlockId.GOLD_ORE:
      return 'gold_ore';
    case BlockId.DIAMOND_ORE:
      return 'diamond_ore';
    case BlockId.TORCH:
      return 'torch';
    case BlockId.BEDROCK:
      return 'bedrock';
    case BlockId.CRAFTING_TABLE:
      return faceKind === 'top' ? 'crafting_top' : 'crafting_side';
    case BlockId.FURNACE:
      return faceKind === 'top' || faceKind === 'bottom' ? 'furnace_top' : 'furnace_side';
    default:
      return 'stone';
  }
}

export function getBlockFaceUvRect(blockId: BlockTypeId | number, faceKind: BlockFaceKind): UvRect {
  const tileKey = resolveAtlasTileKey(blockId, faceKind);
  const cell = ATLAS_CELLS[tileKey];
  const pad = 0.04 / TILE_PX;
  const u0 = cell.col / ATLAS_COLS + pad;
  const u1 = (cell.col + 1) / ATLAS_COLS - pad;
  const vTop = 1 - cell.row / ATLAS_ROWS - pad;
  const vBottom = 1 - (cell.row + 1) / ATLAS_ROWS + pad;

  return {
    u0,
    v0: vBottom,
    u1,
    v1: vTop
  };
}

export function createBlockTextureAtlas(seed = 1337): BlockAtlasResources {
  const atlasWidth = ATLAS_COLS * TILE_PX;
  const atlasHeight = ATLAS_ROWS * TILE_PX;
  const scale = TILE_PX / PIXEL_RES;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = atlasWidth;
  colorCanvas.height = atlasHeight;
  const colorCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = atlasWidth;
  bumpCanvas.height = atlasHeight;
  const bumpCtx = bumpCanvas.getContext('2d');

  if (colorCtx && bumpCtx) {
    const colorImg = colorCtx.createImageData(atlasWidth, atlasHeight);
    const bumpImg = bumpCtx.createImageData(atlasWidth, atlasHeight);
    const dstColor = colorImg.data;
    const dstBump = bumpImg.data;

    for (const [key, cell] of Object.entries(ATLAS_CELLS) as Array<[AtlasTileKey, { col: number; row: number }]>) {
      const { color, bump } = renderPixelArtTile(key, seed);
      const startX = cell.col * TILE_PX;
      const startY = cell.row * TILE_PX;

      for (let py = 0; py < PIXEL_RES; py++) {
        for (let px = 0; px < PIXEL_RES; px++) {
          const srcIdx = (py * PIXEL_RES + px) * 4;
          for (let sy = 0; sy < scale; sy++) {
            for (let sx = 0; sx < scale; sx++) {
              const dstX = startX + px * scale + sx;
              const dstY = startY + py * scale + sy;
              const dstIdx = (dstY * atlasWidth + dstX) * 4;
              dstColor[dstIdx] = color[srcIdx]!;
              dstColor[dstIdx + 1] = color[srcIdx + 1]!;
              dstColor[dstIdx + 2] = color[srcIdx + 2]!;
              dstColor[dstIdx + 3] = color[srcIdx + 3]!;

              dstBump[dstIdx] = bump[srcIdx]!;
              dstBump[dstIdx + 1] = bump[srcIdx + 1]!;
              dstBump[dstIdx + 2] = bump[srcIdx + 2]!;
              dstBump[dstIdx + 3] = 255;
            }
          }
        }
      }
    }

    colorCtx.putImageData(colorImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.magFilter = THREE.NearestFilter;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.generateMipmaps = true;
  bumpMap.needsUpdate = true;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    }
  };
}
