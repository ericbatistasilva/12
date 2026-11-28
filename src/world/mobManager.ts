import * as THREE from 'three';
import { BlockId, SEA_LEVEL, WORLD_HEIGHT, isBlockSolid } from '../core/types.js';
import type { PlayerPosition } from '../core/gameState.js';

export type MobKind = 'sheep' | 'pig' | 'zombie';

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
  wanderTimer: number;
  wanderAngle: number;
  fleeTimer: number;
  attackCooldown: number;
  mesh: THREE.Group | null;
  bodyMaterials: THREE.MeshStandardMaterial[];
}

export interface MobHitResult {
  hit: boolean;
  mob?: MobEntity;
  killed?: boolean;
  dropId?: number;
  dropCount?: number;
}

const SHARED_BODY_GEO = new THREE.BoxGeometry(0.72, 0.56, 1.02);
const SHARED_HEAD_GEO = new THREE.BoxGeometry(0.46, 0.44, 0.48);
const SHARED_LEG_GEO = new THREE.BoxGeometry(0.18, 0.42, 0.18);
const SHARED_ZOMBIE_TORSO_GEO = new THREE.BoxGeometry(0.56, 0.78, 0.34);
const SHARED_ZOMBIE_ARM_GEO = new THREE.BoxGeometry(0.18, 0.2, 0.62);

export class MobManager {
  private readonly scene: THREE.Scene | null;
  private readonly mobs: MobEntity[] = [];
  private nextId = 1;
  private spawnTimer = 1.5;

  constructor(scene: THREE.Scene | null = null) {
    this.scene = scene;
  }

  public getMobCount(): number {
    return this.mobs.length;
  }

  public getMobs(): ReadonlyArray<MobEntity> {
    return this.mobs;
  }

  private buildMobMesh(kind: MobKind): { group: THREE.Group; materials: THREE.MeshStandardMaterial[] } {
    const group = new THREE.Group();
    const materials: THREE.MeshStandardMaterial[] = [];

    if (kind === 'zombie') {
      const skinMat = new THREE.MeshStandardMaterial({ color: 0x4b8f42, roughness: 0.85 });
      const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.9 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.9 });
      materials.push(skinMat, shirtMat, pantsMat);

      const leftLeg = new THREE.Mesh(SHARED_LEG_GEO, pantsMat);
      leftLeg.position.set(-0.14, 0.21, 0);
      const rightLeg = new THREE.Mesh(SHARED_LEG_GEO, pantsMat);
      rightLeg.position.set(0.14, 0.21, 0);

      const torso = new THREE.Mesh(SHARED_ZOMBIE_TORSO_GEO, shirtMat);
      torso.position.set(0, 0.82, 0);

      const head = new THREE.Mesh(SHARED_HEAD_GEO, skinMat);
      head.position.set(0, 1.44, 0);

      const leftArm = new THREE.Mesh(SHARED_ZOMBIE_ARM_GEO, skinMat);
      leftArm.position.set(-0.37, 1.06, 0.24);
      const rightArm = new THREE.Mesh(SHARED_ZOMBIE_ARM_GEO, skinMat);
      rightArm.position.set(0.37, 1.06, 0.24);

      group.add(leftLeg, rightLeg, torso, head, leftArm, rightArm);
    } else {
      const bodyColor = kind === 'sheep' ? 0xf1f5f9 : 0xf4a3b5;
      const headColor = kind === 'sheep' ? 0x334155 : 0xf9a8d4;
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.9 });
      const headMat = new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.85 });
      materials.push(bodyMat, headMat);

      const body = new THREE.Mesh(SHARED_BODY_GEO, bodyMat);
      body.position.set(0, 0.68, 0);

      const head = new THREE.Mesh(SHARED_HEAD_GEO, headMat);
      head.position.set(0, 0.86, 0.62);

      const legOffsets: ReadonlyArray<[number, number]> = [
        [-0.22, 0.34],
        [0.22, 0.34],
        [-0.22, -0.34],
        [0.22, -0.34]
      ];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Mesh(SHARED_LEG_GEO, headMat);
        leg.position.set(lx, 0.21, lz);
        group.add(leg);
      }

      group.add(body, head);
    }

    return { group, materials };
  }

  public spawnMob(kind: MobKind, x: number, y: number, z: number): MobEntity {
    const hostile = kind === 'zombie';
    const maxHealth = kind === 'zombie' ? 14 : 8;
    const name = kind === 'zombie' ? 'Zumbi' : kind === 'sheep' ? 'Ovelha' : 'Porco';

    let mesh: THREE.Group | null = null;
    let bodyMaterials: THREE.MeshStandardMaterial[] = [];
    if (this.scene) {
      const built = this.buildMobMesh(kind);
      mesh = built.group;
      bodyMaterials = built.materials;
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
    }

    const mob: MobEntity = {
      id: this.nextId++,
      kind,
      hostile,
      name,
      position: new THREE.Vector3(x, y, z),
      velocityY: 0,
      yaw: Math.random() * Math.PI * 2,
      health: maxHealth,
      maxHealth,
      hurtTimer: 0,
      wanderTimer: 1 + Math.random() * 3,
      wanderAngle: Math.random() * Math.PI * 2,
      fleeTimer: 0,
      attackCooldown: 0,
      mesh,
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

    // 1. Spawning periódico respeitando limite do perfil de qualidade
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.mobs.length < maxMobs) {
      this.spawnTimer = 2.6;
      const angle = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 14;
      const sx = playerPos.x + Math.cos(angle) * dist;
      const sz = playerPos.z + Math.sin(angle) * dist;
      const sy = this.findSurfaceY(world, sx, sz);
      if (sy !== null) {
        const kind: MobKind = isNight
          ? Math.random() < 0.72
            ? 'zombie'
            : 'sheep'
          : Math.random() < 0.55
            ? 'sheep'
            : 'pig';
        this.spawnMob(kind, Math.floor(sx) + 0.5, sy, Math.floor(sz) + 0.5);
      }
    }

    // 2. Atualização de IA, física simples e despawn
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const mob = this.mobs[i]!;
      const dxPlayer = playerPos.x - mob.position.x;
      const dzPlayer = playerPos.z - mob.position.z;
      const distPlayerSq = dxPlayer * dxPlayer + dzPlayer * dzPlayer;

      // Despawn se muito distante ou zumbi exposto ao sol
      if (distPlayerSq > 44 * 44 || (mob.kind === 'zombie' && !isNight)) {
        this.removeMobAt(i);
        continue;
      }

      mob.attackCooldown = Math.max(0, mob.attackCooldown - dt);
      if (mob.hurtTimer > 0) {
        mob.hurtTimer = Math.max(0, mob.hurtTimer - dt);
        const emissiveHex = mob.hurtTimer > 0 ? 0x7f1d1d : 0x000000;
        for (const mat of mob.bodyMaterials) {
          mat.emissive.setHex(emissiveHex);
        }
      }

      let moveX = 0;
      let moveZ = 0;
      let speed = 1.6;

      if (mob.hostile && distPlayerSq < 22 * 22) {
        // Zumbi persegue jogador
        const dist = Math.sqrt(distPlayerSq) || 1;
        moveX = dxPlayer / dist;
        moveZ = dzPlayer / dist;
        speed = 2.65;
        mob.yaw = Math.atan2(moveX, moveZ);

        // Ataque corpo-a-corpo
        const dy = Math.abs(playerPos.y - mob.position.y);
        if (dist < 1.35 && dy < 1.6 && mob.attackCooldown <= 0) {
          mob.attackCooldown = 1.1;
          playerDamage += 3;
          attackerName = mob.name;
        }
      } else if (!mob.hostile && mob.fleeTimer > 0) {
        mob.fleeTimer = Math.max(0, mob.fleeTimer - dt);
        const dist = Math.sqrt(distPlayerSq) || 1;
        moveX = -dxPlayer / dist;
        moveZ = -dzPlayer / dist;
        speed = 3.2;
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
          speed = 1.25;
          mob.yaw = mob.wanderAngle;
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

      if (mob.mesh) {
        mob.mesh.position.copy(mob.position);
        mob.mesh.rotation.y = mob.yaw;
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
      const center = new THREE.Vector3(
        mob.position.x,
        mob.position.y + (mob.hostile ? 0.9 : 0.65),
        mob.position.z
      );
      const toMob = center.clone().sub(origin);
      const proj = toMob.dot(dirNorm);
      if (proj < 0.2 || proj > bestDist) continue;
      const closest = origin.clone().addScaledVector(dirNorm, proj);
      const radius = mob.hostile ? 0.75 : 0.85;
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
      const dropId = mob.hostile ? BlockId.COAL_ORE : BlockId.RAW_MEAT;
      const dropCount = mob.hostile ? 1 : 2;
      this.removeMobAt(bestIdx);
      return { hit: true, mob, killed: true, dropId, dropCount };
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
