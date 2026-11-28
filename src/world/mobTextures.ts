import * as THREE from 'three';

type PixelDrawer = (ctx: CanvasRenderingContext2D) => void;

const textureCache = new Map<string, THREE.CanvasTexture>();

function createPixelTexture(cacheKey: string, draw: PixelDrawer): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const existing = textureCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  draw(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  textureCache.set(cacheKey, tex);
  return tex;
}

function fillNoise(ctx: CanvasRenderingContext2D, palette: readonly string[], seed: number): void {
  let s = seed >>> 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      s = (Math.imul(s ^ (x * 374761393 + y * 668265263), 1274126177) + 1013904223) >>> 0;
      ctx.fillStyle = palette[s % palette.length]!;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export interface MobTextureSet {
  headFront: THREE.CanvasTexture | null;
  headSide: THREE.CanvasTexture | null;
  body: THREE.CanvasTexture | null;
  limb: THREE.CanvasTexture | null;
}

export function getMobTextureSet(kind: string): MobTextureSet {
  switch (kind) {
    case 'sheep':
      return {
        headFront: createPixelTexture('sheep_head_front', (ctx) => {
          fillNoise(ctx, ['#e2e8f0', '#f8fafc', '#cbd5e1'], 11);
          // Rosto cinza-escuro com lã em cima
          ctx.fillStyle = '#475569';
          ctx.fillRect(2, 4, 12, 11);
          // Olhos
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(3, 6, 3, 2);
          ctx.fillRect(10, 6, 3, 2);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(4, 6, 2, 2);
          ctx.fillRect(10, 6, 2, 2);
          // Focinho rosado
          ctx.fillStyle = '#f5d0c5';
          ctx.fillRect(5, 10, 6, 4);
          ctx.fillStyle = '#d4a59a';
          ctx.fillRect(6, 12, 4, 1);
        }),
        headSide: createPixelTexture('sheep_head_side', (ctx) => {
          fillNoise(ctx, ['#e2e8f0', '#f8fafc', '#cbd5e1'], 12);
          ctx.fillStyle = '#475569';
          ctx.fillRect(0, 6, 16, 10);
        }),
        body: createPixelTexture('sheep_body', (ctx) => {
          fillNoise(ctx, ['#f8fafc', '#f1f5f9', '#e2e8f0', '#ffffff'], 13);
        }),
        limb: createPixelTexture('sheep_limb', (ctx) => {
          fillNoise(ctx, ['#475569', '#334155', '#64748b'], 14);
        })
      };

    case 'pig':
      return {
        headFront: createPixelTexture('pig_head_front', (ctx) => {
          fillNoise(ctx, ['#f4a3b5', '#f7b2c2', '#eb8fa3'], 21);
          // Olhos laterais estilo Minecraft
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(2, 6, 3, 2);
          ctx.fillRect(11, 6, 3, 2);
          ctx.fillStyle = '#111827';
          ctx.fillRect(2, 6, 2, 2);
          ctx.fillRect(12, 6, 2, 2);
          // Focinho
          ctx.fillStyle = '#f9c2cf';
          ctx.fillRect(4, 9, 8, 5);
          ctx.fillStyle = '#8f3d52';
          ctx.fillRect(5, 11, 2, 2);
          ctx.fillRect(9, 11, 2, 2);
        }),
        headSide: createPixelTexture('pig_body', (ctx) => {
          fillNoise(ctx, ['#f4a3b5', '#f7b2c2', '#eb8fa3'], 22);
        }),
        body: createPixelTexture('pig_body', (ctx) => {
          fillNoise(ctx, ['#f4a3b5', '#f7b2c2', '#eb8fa3'], 22);
        }),
        limb: createPixelTexture('pig_limb', (ctx) => {
          fillNoise(ctx, ['#e58a9e', '#d6788e', '#f4a3b5'], 23);
        })
      };

    case 'cow':
      return {
        headFront: createPixelTexture('cow_head_front', (ctx) => {
          fillNoise(ctx, ['#4a3525', '#5c4330', '#3d2b1d'], 31);
          // Mancha branca na testa
          ctx.fillStyle = '#e5e7eb';
          ctx.fillRect(5, 2, 6, 4);
          // Olhos
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(2, 6, 3, 2);
          ctx.fillRect(11, 6, 3, 2);
          ctx.fillStyle = '#111827';
          ctx.fillRect(3, 6, 2, 2);
          ctx.fillRect(11, 6, 2, 2);
          // Focinho
          ctx.fillStyle = '#b8a398';
          ctx.fillRect(3, 10, 10, 5);
          ctx.fillStyle = '#3b2b22';
          ctx.fillRect(4, 11, 2, 2);
          ctx.fillRect(10, 11, 2, 2);
        }),
        headSide: createPixelTexture('cow_head_side', (ctx) => {
          fillNoise(ctx, ['#4a3525', '#5c4330', '#3d2b1d'], 32);
        }),
        body: createPixelTexture('cow_body', (ctx) => {
          fillNoise(ctx, ['#4a3525', '#5c4330', '#3d2b1d'], 33);
          // Manchas brancas de vaca
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(2, 2, 5, 4);
          ctx.fillRect(10, 6, 5, 5);
          ctx.fillRect(3, 10, 4, 4);
        }),
        limb: createPixelTexture('cow_limb', (ctx) => {
          fillNoise(ctx, ['#3d2b1d', '#4a3525', '#2b1e14'], 34);
        })
      };

    case 'chicken':
      return {
        headFront: createPixelTexture('chicken_head_front', (ctx) => {
          fillNoise(ctx, ['#ffffff', '#f1f5f9', '#e2e8f0'], 41);
          // Olhos pretos
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(3, 5, 2, 2);
          ctx.fillRect(11, 5, 2, 2);
          // Bico amarelo
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(5, 8, 6, 3);
          // Papo vermelho
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(6, 11, 4, 3);
        }),
        headSide: createPixelTexture('chicken_body', (ctx) => {
          fillNoise(ctx, ['#ffffff', '#f1f5f9', '#e2e8f0'], 42);
        }),
        body: createPixelTexture('chicken_body', (ctx) => {
          fillNoise(ctx, ['#ffffff', '#f1f5f9', '#e2e8f0'], 42);
        }),
        limb: createPixelTexture('chicken_limb', (ctx) => {
          fillNoise(ctx, ['#f59e0b', '#d97706'], 43);
        })
      };

    case 'skeleton':
      return {
        headFront: createPixelTexture('skeleton_head_front', (ctx) => {
          fillNoise(ctx, ['#d4d4d8', '#e4e4e7', '#a1a1aa'], 51);
          // Órbitas oculares escuras
          ctx.fillStyle = '#18181b';
          ctx.fillRect(2, 6, 4, 3);
          ctx.fillRect(10, 6, 4, 3);
          // Nariz triangular
          ctx.fillStyle = '#3f3f46';
          ctx.fillRect(7, 9, 2, 2);
          // Boca de caveira
          ctx.fillStyle = '#18181b';
          ctx.fillRect(3, 12, 10, 2);
        }),
        headSide: createPixelTexture('skeleton_bone', (ctx) => {
          fillNoise(ctx, ['#d4d4d8', '#e4e4e7', '#a1a1aa'], 52);
        }),
        body: createPixelTexture('skeleton_body', (ctx) => {
          fillNoise(ctx, ['#d4d4d8', '#e4e4e7', '#a1a1aa'], 53);
          // Costelas
          ctx.fillStyle = '#27272a';
          ctx.fillRect(2, 3, 12, 2);
          ctx.fillRect(2, 7, 12, 2);
          ctx.fillRect(2, 11, 12, 2);
        }),
        limb: createPixelTexture('skeleton_bone', (ctx) => {
          fillNoise(ctx, ['#d4d4d8', '#e4e4e7', '#a1a1aa'], 52);
        })
      };

    case 'creeper':
      return {
        headFront: createPixelTexture('creeper_head_front', (ctx) => {
          fillNoise(ctx, ['#4ade80', '#22c55e', '#16a34a', '#86efac'], 61);
          // Rosto icônico do Creeper
          ctx.fillStyle = '#09090b';
          ctx.fillRect(2, 4, 4, 4);
          ctx.fillRect(10, 4, 4, 4);
          ctx.fillRect(6, 8, 4, 3);
          ctx.fillRect(4, 10, 8, 3);
          ctx.fillRect(4, 13, 2, 2);
          ctx.fillRect(10, 13, 2, 2);
        }),
        headSide: createPixelTexture('creeper_body', (ctx) => {
          fillNoise(ctx, ['#4ade80', '#22c55e', '#16a34a', '#86efac'], 62);
        }),
        body: createPixelTexture('creeper_body', (ctx) => {
          fillNoise(ctx, ['#4ade80', '#22c55e', '#16a34a', '#86efac'], 62);
        }),
        limb: createPixelTexture('creeper_limb', (ctx) => {
          fillNoise(ctx, ['#22c55e', '#16a34a', '#15803d'], 63);
          ctx.fillStyle = '#18181b';
          ctx.fillRect(0, 13, 16, 3);
        })
      };

    case 'spider':
      return {
        headFront: createPixelTexture('spider_head_front', (ctx) => {
          fillNoise(ctx, ['#1f1c1d', '#2e292b', '#141213'], 71);
          // Olhos vermelhos brilhantes de aranha
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(2, 6, 3, 2);
          ctx.fillRect(11, 6, 3, 2);
          ctx.fillRect(5, 9, 2, 2);
          ctx.fillRect(9, 9, 2, 2);
          ctx.fillStyle = '#fca5a5';
          ctx.fillRect(3, 6, 1, 1);
          ctx.fillRect(11, 6, 1, 1);
        }),
        headSide: createPixelTexture('spider_body', (ctx) => {
          fillNoise(ctx, ['#1f1c1d', '#2e292b', '#141213', '#3b3336'], 72);
        }),
        body: createPixelTexture('spider_body', (ctx) => {
          fillNoise(ctx, ['#1f1c1d', '#2e292b', '#141213', '#3b3336'], 72);
        }),
        limb: createPixelTexture('spider_limb', (ctx) => {
          fillNoise(ctx, ['#181617', '#292426'], 73);
        })
      };

    case 'zombie':
    default:
      return {
        headFront: createPixelTexture('zombie_head_front', (ctx) => {
          fillNoise(ctx, ['#4d7c41', '#5a8f4c', '#3f6934', '#69a15a'], 81);
          // Olhos fundos escuros
          ctx.fillStyle = '#141e12';
          ctx.fillRect(2, 7, 4, 2);
          ctx.fillRect(10, 7, 4, 2);
          // Nariz e boca
          ctx.fillStyle = '#2f5226';
          ctx.fillRect(7, 9, 2, 2);
          ctx.fillStyle = '#1f3619';
          ctx.fillRect(5, 12, 6, 2);
        }),
        headSide: createPixelTexture('zombie_skin', (ctx) => {
          fillNoise(ctx, ['#4d7c41', '#5a8f4c', '#3f6934'], 82);
        }),
        body: createPixelTexture('zombie_shirt', (ctx) => {
          fillNoise(ctx, ['#0e7490', '#0891b2', '#155e75'], 83);
          ctx.fillStyle = '#4d7c41';
          ctx.fillRect(6, 0, 4, 3);
        }),
        limb: createPixelTexture('zombie_pants', (ctx) => {
          fillNoise(ctx, ['#3730a3', '#312e81', '#4338ca'], 84);
        })
      };
  }
}
