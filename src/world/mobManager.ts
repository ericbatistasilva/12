import * as THREE from 'three';
import { BlockId, SEA_LEVEL, WORLD_HEIGHT, isBlockSolid } from '../core/types.js';
import type { PlayerPosition } from '../core/gameState.js';
import { getMobTextureSet } from './mobTextures.js';

export type MobKind =
  | 'sheep'
  | 'pig'
  | 'cow'
  | 'chicken'
  | 'zombie'
  | 'skeleton'
  | 'creeper'
  | 'spider';

export interface MobWorldQuery {
  getBlockAt(wx: number, wy: number, wz: number): number;
}

export interface MobEntity {
  id: number;
  kind: MobKind;
  hostile: boolean;
  name: string;
  position: THREE.Vector3;
  velocityY: number;
  yaw: number;
  health: number;
  maxHealth: number;
  hurtTimer: number;
  walkPhase: number;
  fuseTimer: number;
  wanderTimer: number;
  wanderAngle: number;
  fleeTimer: number;
  attackCooldown: number;
  mesh: THREE.Group | null;
  animatedLimbs: THREE.Mesh[];
  bodyMaterials: THREE.MeshStandardMaterial[];
}

export interface MobHitResult {
  hit: boolean;
  mob?: MobEntity;
  killed?: boolean;
  dropId?: number;
  dropCount?: number;
}

// Geometrias compartilhadas (baixo uso de memória/GPU para PC fraco)
const SHARED_QUAD_BODY_GEO = new THREE.BoxGeometry(0.76, 0.58, 1.06);
const SHARED_HEAD_GEO = new THREE.BoxGeometry(0.48, 0.46, 0.48);
const SHARED_LEG_GEO = new THREE.BoxGeometry(0.18, 0.44, 0.18);
const SHARED_HUMANOID_TORSO_GEO = new THREE.BoxGeometry(0.54, 0.78, 0.3);
const SHARED_HUMANOID_ARM_GEO = new THREE.BoxGeometry(0.18, 0.2, 0.62);
const SHARED_SKELETON_TORSO_GEO = new THREE.BoxGeometry(0.46, 0.78, 0.22);
const SHARED_SKELETON_LIMB_GEO = new THREE.BoxGeometry(0.11, 0.52, 0.11);
const SHARED_CREEPER_BODY_GEO = new THREE.BoxGeometry(0.48, 0.86, 0.3);
const SHARED_CHICKEN_BODY_GEO = new THREE.BoxGeometry(0.42, 0.36, 0.52);
const SHARED_CHICKEN_HEAD_GEO = new THREE.BoxGeometry(0.28, 0.3, 0.28);
const SHARED_CHICKEN_LEG_GEO = new THREE.BoxGeometry(0.08, 0.24, 0.08);
const SHARED_SPIDER_BODY_GEO = new THREE.BoxGeometry(0.78, 0.36, 0.96);
const SHARED_SPIDER_HEAD_GEO = new THREE.BoxGeometry(0.46, 0.34, 0.42);
const SHARED_SPIDER_LEG_GEO = new THREE.BoxGeometry(0.68, 0.1, 0.1);

function makeFaceBoxMaterials(
  frontTex: THREE.CanvasTexture | null,
  sideTex: THREE.CanvasTexture | null,
  fallbackHex: number
): THREE.MeshStandardMaterial[] {
  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    color: sideTex ? 0xffffff : fallbackHex,
    roughness: 0.88
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    color: frontTex ? 0xffffff : fallbackHex,
    roughness: 0.85
  });
  // Ordem de faces no Three.js BoxGeometry: +X, -X, +Y, -Y, +Z (frente), -Z
  return [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];
}

export class MobManager {
  private readonly scene: THREE.Scene | null;
  private readonly mobs: MobEntity[] = [];
  private nextId = 1;
  private spawnTimer = 1.2;

  constructor(scene: THREE.Scene | null = null) {
    this.scene = scene;
  }

  public getMobCount(): number {
    return this.mobs.length;
  }

  public getMobs(): ReadonlyArray<MobEntity> {
    return this.mobs;
  }

  private buildMobMesh(kind: MobKind): {
    group: THREE.Group;
    animatedLimbs: THREE.Mesh[];
    materials: THREE.MeshStandardMaterial[];
  } {
    const group = new THREE.Group();
    const animatedLimbs: THREE.Mesh[] = [];
    const materials: THREE.MeshStandardMaterial[] = [];
    const tex = getMobTextureSet(kind);

    const pushUniqueMats = (mats: THREE.MeshStandardMaterial[]) => {
      for (const m of mats) {
        if (!materials.includes(m)) {
          materials.push(m);
        }
      }
    };

    if (kind === 'zombie' || kind === 'skeleton') {
      const isSkel = kind === 'skeleton';
      const headMats = makeFaceBoxMaterials(tex.headFront, tex.headSide, isSkel ? 0xd4d4d8 : 0x4d7c41);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: tex.body,
        color: tex.body ? 0xffffff : isSkel ? 0xd4d4d8 : 0x0e7490,
        roughness: 0.88
      });
      const limbMat = new THREE.MeshStandardMaterial({
        map: tex.limb,
        color: tex.limb ? 0xffffff : isSkel ? 0xd4d4d8 : 0x3730a3,
        roughness: 0.9
      });
      const armMat = new THREE.MeshStandardMaterial({
        map: tex.headSide,
        color: tex.headSide ? 0xffffff : isSkel ? 0xd4d4d8 : 0x4d7c41,
        roughness: 0.88
      });
      pushUniqueMats([...headMats, bodyMat, limbMat, armMat]);

      const legGeo = isSkel ? SHARED_SKELETON_LIMB_GEO : SHARED_LEG_GEO;
      const torsoGeo = isSkel ? SHARED_SKELETON_TORSO_GEO : SHARED_HUMANOID_TORSO_GEO;

      const leftLeg = new THREE.Mesh(legGeo, limbMat);
      leftLeg.position.set(-0.14, 0.24, 0);
      const rightLeg = new THREE.Mesh(legGeo, limbMat);
      rightLeg.position.set(0.14, 0.24, 0);

      const torso = new THREE.Mesh(torsoGeo, bodyMat);
      torso.position.set(0, 0.84, 0);

      const head = new THREE.Mesh(SHARED_HEAD_GEO, headMats);
      head.position.set(0, 1.46, 0);

      const leftArm = new THREE.Mesh(SHARED_HUMANOID_ARM_GEO, armMat);
      leftArm.position.set(-0.36, 1.08, 0.24);
      const rightArm = new THREE.Mesh(SHARED_HUMANOID_ARM_GEO, armMat);
      rightArm.position.set(0.36, 1.08, 0.24);

      animatedLimbs.push(leftLeg, rightLeg);
      group.add(leftLeg, rightLeg, torso, head, leftArm, rightArm);
    } else if (kind === 'creeper') {
      const headMats = makeFaceBoxMaterials(tex.headFront, tex.headSide, 0x22c55e);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: tex.body,
        color: tex.body ? 0xffffff : 0x22c55e,
        roughness: 0.88
      });
      const limbMat = new THREE.MeshStandardMaterial({
        map: tex.limb,
        color: tex.limb ? 0xffffff : 0x16a34a,
        roughness: 0.9
      });
      pushUniqueMats([...headMats, bodyMat, limbMat]);

      const torso = new THREE.Mesh(SHARED_CREEPER_BODY_GEO, bodyMat);
      torso.position.set(0, 0.84, 0);

      const head = new THREE.Mesh(SHARED_HEAD_GEO, headMats);
      head.position.set(0, 1.48, 0);

      const legOffsets: ReadonlyArray<[number, number]> = [
        [-0.16, 0.18],
        [0.16, 0.18],
        [-0.16, -0.18],
        [0.16, -0.18]
      ];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Mesh(SHARED_LEG_GEO, limbMat);
        leg.position.set(lx, 0.22, lz);
        animatedLimbs.push(leg);
        group.add(leg);
      }

      group.add(torso, head);
    } else if (kind === 'spider') {
      const headMats = makeFaceBoxMaterials(tex.headFront, tex.headSide, 0x1f1c1d);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: tex.body,
        color: tex.body ? 0xffffff : 0x1f1c1d,
        roughness: 0.82
      });
      const limbMat = new THREE.MeshStandardMaterial({
        map: tex.limb,
        color: tex.limb ? 0xffffff : 0x181617,
        roughness: 0.88
      });
      pushUniqueMats([...headMats, bodyMat, limbMat]);

      const body = new THREE.Mesh(SHARED_SPIDER_BODY_GEO, bodyMat);
      body.position.set(0, 0.36, -0.1);

      const head = new THREE.Mesh(SHARED_SPIDER_HEAD_GEO, headMats);
      head.position.set(0, 0.38, 0.56);

      const zOffsets = [-0.35, -0.05, 0.25];
      for (const lz of zOffsets) {
        const leftLeg = new THREE.Mesh(SHARED_SPIDER_LEG_GEO, limbMat);
        leftLeg.position.set(-0.62, 0.24, lz);
        leftLeg.rotation.z = 0.32;
        const rightLeg = new THREE.Mesh(SHARED_SPIDER_LEG_GEO, limbMat);
        rightLeg.position.set(0.62, 0.24, lz);
        rightLeg.rotation.z = -0.32;
        animatedLimbs.push(leftLeg, rightLeg);
        group.add(leftLeg, rightLeg);
      }

      group.add(body, head);
    } else if (kind === 'chicken') {
      const headMats = makeFaceBoxMaterials(tex.headFront, tex.headSide, 0xffffff);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: tex.body,
        color: tex.body ? 0xffffff : 0xffffff,
        roughness: 0.88
      });
      const limbMat = new THREE.MeshStandardMaterial({
        map: tex.limb,
        color: tex.limb ? 0xffffff : 0xf59e0b,
        roughness: 0.9
      });
      pushUniqueMats([...headMats, bodyMat, limbMat]);

      const body = new THREE.Mesh(SHARED_CHICKEN_BODY_GEO, bodyMat);
      body.position.set(0, 0.42, 0);

      const head = new THREE.Mesh(SHARED_CHICKEN_HEAD_GEO, headMats);
      head.position.set(0, 0.68, 0.32);

      const leftLeg = new THREE.Mesh(SHARED_CHICKEN_LEG_GEO, limbMat);
      leftLeg.position.set(-0.1, 0.12, 0);
      const rightLeg = new THREE.Mesh(SHARED_CHICKEN_LEG_GEO, limbMat);
      rightLeg.position.set(0.1, 0.12, 0);

      animatedLimbs.push(leftLeg, rightLeg);
      group.add(body, head, leftLeg, rightLeg);
    } else {
      // Quadrúpedes: sheep, pig, cow
      const fallback = kind === 'sheep' ? 0xf1f5f9 : kind === 'cow' ? 0x4a3525 : 0xf4a3b5;
      const headMats = makeFaceBoxMaterials(tex.headFront, tex.headSide, fallback);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: tex.body,
        color: tex.body ? 0xffffff : fallback,
        roughness: 0.9
      });
      const limbMat = new THREE.MeshStandardMaterial({
        map: tex.limb,
        color: tex.limb ? 0xffffff : fallback,
        roughness: 0.9
      });
      pushUniqueMats([...headMats, bodyMat, limbMat]);

      const body = new THREE.Mesh(SHARED_QUAD_BODY_GEO, bodyMat);
      body.position.set(0, 0.7, 0);

      const head = new THREE.Mesh(SHARED_HEAD_GEO, headMats);
      head.position.set(0, 0.88, 0.64);

      const legOffsets: ReadonlyArray<[number, number]> = [
        [-0.22, 0.36],
        [0.22, 0.36],
        [-0.22, -0.36],
        [0.22, -0.36]
      ];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Mesh(SHARED_LEG_GEO, limbMat);
        leg.position.set(lx, 0.22, lz);
        animatedLimbs.push(leg);
        group.add(leg);
      }

      group.add(body, head);
    }

    return { group, animatedLimbs, materials };
  }

  public spawnMob(kind: MobKind, x: number, y: number, z: number): MobEntity {
    const hostile =
      kind === 'zombie' || kind === 'skeleton' || kind === 'creeper' || kind === 'spider';

    const stats: Record<MobKind, { name: string; hp: number }> = {
      sheep: { name: 'Ovelha', hp: 8 },
      pig: { name: 'Porco', hp: 8 },
      cow: { name: 'Vaca', hp: 10 },
      chicken: { name: 'Galinha', hp: 5 },
      zombie: { name: 'Zumbi', hp: 16 },
      skeleton: { name: 'Esqueleto', hp: 14 },
      creeper: { name: 'Creeper', hp: 14 },
      spider: { name: 'Aranha', hp: 12 }
    };
    const info = stats[kind];

    let mesh: THREE.Group | null = null;
    let animatedLimbs: THREE.Mesh[] = [];
    let bodyMaterials: THREE.MeshStandardMaterial[] = [];
    if (this.scene) {
      const built = this.buildMobMesh(kind);
      mesh = built.group;
      animatedLimbs = built.animatedLimbs;
      bodyMaterials = built.materials;
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
    }

    const mob: MobEntity = {
      id: this.nextId++,
      kind,
      hostile,
      name: info.name,
      position: new THREE.Vector3(x, y, z),
      velocityY: 0,
      yaw: Math.random() * Math.PI * 2,
      health: info.hp,
      maxHealth: info.hp,
      hurtTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      fuseTimer: 0,
      wanderTimer: 1 + Math.random() * 3,
      wanderAngle: Math.random() * Math.PI * 2,
      fleeTimer: 0,
      attackCooldown: 0,
      mesh,
      animatedLimbs,
      bodyMaterials
    };
    this.mobs.push(mob);
    return mob;
  }

  private findSurfaceY(world: MobWorldQuery, wx: number, wz: number): number | null {
    const x = Math.floor(wx);
    const z = Math.floor(wz);
    for (let y = WORLD_HEIGHT - 2; y >= SEA_LEVEL; y--) {
      const id = world.getBlockAt(x, y, z);
      if (id === BlockId.WATER) {
        return null;
      }
      if (isBlockSolid(id)) {
        const above = world.getBlockAt(x, y + 1, z);
        const above2 = world.getBlockAt(x, y + 2, z);
        if (!isBlockSolid(above) && !isBlockSolid(above2) && above !== BlockId.WATER) {
          return y + 1;
        }
        return null;
      }
    }
    return null;
  }

  public update(
    dt: number,
    playerPos: PlayerPosition,
    world: MobWorldQuery,
    isNight: boolean,
    maxMobs: number
  ): { playerDamage: number; attackerName?: string } {
    let playerDamage = 0;
    let attackerName: string | undefined;

    // 1. Spawning variado respeitando limite do perfil de qualidade
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.mobs.length < maxMobs) {
      this.spawnTimer = 2.2;
      const angle = Math.random() * Math.PI * 2;
      const dist = 11 + Math.random() * 15;
      const sx = playerPos.x + Math.cos(angle) * dist;
      const sz = playerPos.z + Math.sin(angle) * dist;
      const sy = this.findSurfaceY(world, sx, sz);
      if (sy !== null) {
        const dayKinds: MobKind[] = ['sheep', 'pig', 'cow', 'chicken'];
        const nightKinds: MobKind[] = ['zombie', 'skeleton', 'creeper', 'spider'];
        const kind = isNight
          ? (Math.random() < 0.8 ? nightKinds[Math.floor(Math.random() * nightKinds.length)]! : 'sheep')
          : dayKinds[Math.floor(Math.random() * dayKinds.length)]!;
        this.spawnMob(kind, Math.floor(sx) + 0.5, sy, Math.floor(sz) + 0.5);
      }
    }

    // 2. Atualização de IA, animação de pernas, física e combate
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const mob = this.mobs[i]!;
      const dxPlayer = playerPos.x - mob.position.x;
      const dzPlayer = playerPos.z - mob.position.z;
      const distPlayerSq = dxPlayer * dxPlayer + dzPlayer * dzPlayer;

      // Despawn se muito distante ou zumbi/esqueleto exposto ao sol
      if (
        distPlayerSq > 44 * 44 ||
        ((mob.kind === 'zombie' || mob.kind === 'skeleton') && !isNight)
      ) {
        this.removeMobAt(i);
        continue;
      }

      mob.attackCooldown = Math.max(0, mob.attackCooldown - dt);
      if (mob.hurtTimer > 0) {
        mob.hurtTimer = Math.max(0, mob.hurtTimer - dt);
      }

      let moveX = 0;
      let moveZ = 0;
      let speed = 1.5;

      if (mob.hostile && distPlayerSq < 24 * 24) {
        const dist = Math.sqrt(distPlayerSq) || 1;
        moveX = dxPlayer / dist;
        moveZ = dzPlayer / dist;
        speed =
          mob.kind === 'spider'
            ? 3.4
            : mob.kind === 'skeleton'
              ? 2.85
              : mob.kind === 'creeper'
                ? 2.45
                : 2.6;
        mob.yaw = Math.atan2(moveX, moveZ);

        const dy = Math.abs(playerPos.y - mob.position.y);

        // Lógica especial do Creeper: pisca e explode de perto!
        if (mob.kind === 'creeper' && dist < 2.4 && dy < 2.0) {
          mob.fuseTimer += dt;
          moveX = 0;
          moveZ = 0;
          if (mob.fuseTimer >= 1.25) {
            playerDamage += 7;
            attackerName = 'Explosão de Creeper';
            this.removeMobAt(i);
            continue;
          }
        } else {
          mob.fuseTimer = Math.max(0, mob.fuseTimer - dt * 1.5);
          if (mob.kind !== 'creeper' && dist < 1.45 && dy < 1.6 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.05;
            playerDamage += mob.kind === 'spider' ? 2 : 3;
            attackerName = mob.name;
          }
        }
      } else if (!mob.hostile && mob.fleeTimer > 0) {
        mob.fleeTimer = Math.max(0, mob.fleeTimer - dt);
        const dist = Math.sqrt(distPlayerSq) || 1;
        moveX = -dxPlayer / dist;
        moveZ = -dzPlayer / dist;
        speed = mob.kind === 'chicken' ? 3.5 : 3.1;
        mob.yaw = Math.atan2(moveX, moveZ);
      } else {
        mob.wanderTimer -= dt;
        if (mob.wanderTimer <= 0) {
          mob.wanderTimer = 2.0 + Math.random() * 3.5;
          mob.wanderAngle = Math.random() * Math.PI * 2;
        }
        if (mob.wanderTimer > 0.9) {
          moveX = Math.sin(mob.wanderAngle);
          moveZ = Math.cos(mob.wanderAngle);
          speed = mob.kind === 'chicken' ? 1.55 : 1.25;
          mob.yaw = mob.wanderAngle;
        }
      }

      // Emissive visual (dano vermelho ou Creeper piscando branco antes de explodir)
      if (mob.bodyMaterials.length > 0) {
        const creeperFlash = mob.kind === 'creeper' && mob.fuseTimer > 0 && Math.floor(mob.fuseTimer * 12) % 2 === 0;
        const emissiveHex = creeperFlash ? 0xffffff : mob.hurtTimer > 0 ? 0x7f1d1d : 0x000000;
        for (const mat of mob.bodyMaterials) {
          mat.emissive.setHex(emissiveHex);
        }
      }

      // Movimento horizontal + pulo automático sobre degrau de 1 bloco
      const nextX = mob.position.x + moveX * speed * dt;
      const nextZ = mob.position.z + moveZ * speed * dt;
      const footY = Math.floor(mob.position.y);
      const blockedFront = isBlockSolid(world.getBlockAt(Math.floor(nextX), footY, Math.floor(nextZ)));
      const clearAbove = !isBlockSolid(world.getBlockAt(Math.floor(nextX), footY + 1, Math.floor(nextZ)));
      if (!blockedFront) {
        mob.position.x = nextX;
        mob.position.z = nextZ;
      } else if (clearAbove && mob.velocityY === 0) {
        mob.velocityY = 6.2;
      } else {
        mob.wanderAngle += Math.PI * 0.7;
      }

      // Gravidade e chão
      mob.velocityY -= 20 * dt;
      const nextY = mob.position.y + mob.velocityY * dt;
      const belowId = world.getBlockAt(Math.floor(mob.position.x), Math.floor(nextY - 0.05), Math.floor(mob.position.z));
      if (isBlockSolid(belowId) && mob.velocityY <= 0) {
        mob.position.y = Math.floor(nextY - 0.05) + 1;
        mob.velocityY = 0;
      } else {
        mob.position.y = Math.max(1, nextY);
      }

      // Animação de pernas ao andar
      const moving = moveX !== 0 || moveZ !== 0;
      if (moving) {
        mob.walkPhase += dt * speed * 4.5;
      }
      if (mob.mesh) {
        mob.mesh.position.copy(mob.position);
        mob.mesh.rotation.y = mob.yaw;
        for (let l = 0; l < mob.animatedLimbs.length; l++) {
          const limb = mob.animatedLimbs[l]!;
          const swing = moving ? Math.sin(mob.walkPhase + (l % 2 === 0 ? 0 : Math.PI)) * 0.45 : 0;
          if (mob.kind === 'spider') {
            limb.rotation.y = swing * 0.6;
          } else {
            limb.rotation.x = swing;
          }
        }
      }
    }

    return { playerDamage, attackerName };
  }

  public hitMobFromRay(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
    damage: number
  ): MobHitResult {
    let bestIdx = -1;
    let bestDist = maxDistance;
    const dirNorm = direction.clone().normalize();

    for (let i = 0; i < this.mobs.length; i++) {
      const mob = this.mobs[i]!;
      const yOff = mob.kind === 'chicken' || mob.kind === 'spider' ? 0.42 : mob.hostile ? 0.9 : 0.68;
      const center = new THREE.Vector3(mob.position.x, mob.position.y + yOff, mob.position.z);
      const toMob = center.clone().sub(origin);
      const proj = toMob.dot(dirNorm);
      if (proj < 0.2 || proj > bestDist) continue;
      const closest = origin.clone().addScaledVector(dirNorm, proj);
      const radius = mob.kind === 'chicken' ? 0.6 : 0.85;
      if (closest.distanceTo(center) <= radius) {
        bestDist = proj;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) {
      return { hit: false };
    }

    const mob = this.mobs[bestIdx]!;
    mob.health -= damage;
    mob.hurtTimer = 0.35;
    mob.velocityY = 4.2;
    if (!mob.hostile) {
      mob.fleeTimer = 3.5;
    }

    if (mob.health <= 0) {
      const dropMap: Record<MobKind, { id: number; count: number }> = {
        sheep: { id: BlockId.RAW_MEAT, count: 1 },
        pig: { id: BlockId.RAW_MEAT, count: 2 },
        cow: { id: BlockId.RAW_MEAT, count: 2 },
        chicken: { id: BlockId.RAW_MEAT, count: 1 },
        zombie: { id: BlockId.COAL_ORE, count: 1 },
        skeleton: { id: BlockId.STICK, count: 2 },
        creeper: { id: BlockId.COAL_ORE, count: 2 },
        spider: { id: BlockId.STICK, count: 2 }
      };
      const drop = dropMap[mob.kind];
      this.removeMobAt(bestIdx);
      return { hit: true, mob, killed: true, dropId: drop.id, dropCount: drop.count };
    }

    return { hit: true, mob, killed: false };
  }

  private removeMobAt(index: number): void {
    const mob = this.mobs[index];
    if (!mob) return;
    if (mob.mesh) {
      this.scene?.remove(mob.mesh);
      for (const mat of mob.bodyMaterials) {
        mat.dispose();
      }
      mob.mesh = null;
    }
    this.mobs.splice(index, 1);
  }

  public disposeAll(): void {
    while (this.mobs.length > 0) {
      this.removeMobAt(this.mobs.length - 1);
    }
  }
}
