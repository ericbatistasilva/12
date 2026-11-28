import type { PlayerPosition } from '../core/gameState.js';

export type GameMode = 'survival' | 'creative';

export interface SurvivalSnapshot {
  mode: GameMode;
  health: number;
  maxHealth: number;
  hunger: number;
  maxHunger: number;
  oxygen: number;
  maxOxygen: number;
  isDead: boolean;
  hurtFlash: number;
}

export class SurvivalSystem {
  public mode: GameMode;
  public health: number;
  public readonly maxHealth = 20;
  public hunger: number;
  public readonly maxHunger = 20;
  public oxygen: number;
  public readonly maxOxygen = 10;
  public isDead = false;
  public hurtFlash = 0;

  private fallStartY: number | null = null;
  private damageCooldown = 0;
  private hungerTimer = 0;
  private regenTimer = 0;
  private drownTimer = 0;

  constructor(mode: GameMode = 'survival', health = 20, hunger = 20) {
    this.mode = mode;
    this.health = Math.max(0, Math.min(this.maxHealth, health));
    this.hunger = Math.max(0, Math.min(this.maxHunger, hunger));
    this.oxygen = this.maxOxygen;
  }

  public getSnapshot(): SurvivalSnapshot {
    return {
      mode: this.mode,
      health: this.health,
      maxHealth: this.maxHealth,
      hunger: this.hunger,
      maxHunger: this.maxHunger,
      oxygen: this.oxygen,
      maxOxygen: this.maxOxygen,
      isDead: this.isDead,
      hurtFlash: this.hurtFlash
    };
  }

  public update(
    dt: number,
    position: PlayerPosition,
    grounded: boolean,
    isHeadUnderwater: boolean,
    movedDistance: number,
    sprinting: boolean
  ): { tookDamage: boolean; damageAmount: number; died: boolean; reason?: string } {
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);

    if (this.mode === 'creative') {
      this.health = this.maxHealth;
      this.hunger = this.maxHunger;
      this.oxygen = this.maxOxygen;
      this.isDead = false;
      this.fallStartY = null;
      return { tookDamage: false, damageAmount: 0, died: false };
    }

    if (this.isDead) {
      return { tookDamage: false, damageAmount: 0, died: false };
    }

    let tookDamage = false;
    let damageAmount = 0;
    let reason: string | undefined;

    // 1. Dano de queda
    if (!grounded && !isHeadUnderwater) {
      if (this.fallStartY === null || position.y > this.fallStartY) {
        this.fallStartY = position.y;
      }
    } else if (grounded) {
      if (this.fallStartY !== null) {
        const fallDist = this.fallStartY - position.y;
        this.fallStartY = null;
        if (fallDist > 3.8) {
          const dmg = Math.max(1, Math.floor((fallDist - 3.0) * 1.4));
          const res = this.applyDamage(dmg, true);
          if (res.tookDamage) {
            tookDamage = true;
            damageAmount += res.damageAmount;
            reason = 'Queda alta';
          }
        }
      }
    } else {
      // Na água cancela queda
      this.fallStartY = null;
    }

    // 2. Fome gradual ao explorar e correr
    const activityFactor = movedDistance > 0.01 ? (sprinting ? 2.4 : 1.0) : 0.25;
    this.hungerTimer += dt * activityFactor;
    if (this.hungerTimer >= 16) {
      this.hungerTimer -= 16;
      if (this.hunger > 0) {
        this.hunger = Math.max(0, this.hunger - 1);
      }
    }

    // 3. Regeneração natural quando bem alimentado ou dano por fome
    if (this.hunger >= 16 && this.health < this.maxHealth) {
      this.regenTimer += dt;
      if (this.regenTimer >= 3.5) {
        this.regenTimer = 0;
        this.health = Math.min(this.maxHealth, this.health + 1);
      }
    } else if (this.hunger === 0) {
      this.regenTimer += dt;
      if (this.regenTimer >= 4.0) {
        this.regenTimer = 0;
        const res = this.applyDamage(1, true);
        if (res.tookDamage) {
          tookDamage = true;
          damageAmount += res.damageAmount;
          reason = 'Fome';
        }
      }
    } else {
      this.regenTimer = 0;
    }

    // 4. Oxigênio debaixo d'água
    if (isHeadUnderwater) {
      this.oxygen = Math.max(0, this.oxygen - dt * 1.25);
      if (this.oxygen <= 0) {
        this.drownTimer += dt;
        if (this.drownTimer >= 1.2) {
          this.drownTimer = 0;
          const res = this.applyDamage(2, true);
          if (res.tookDamage) {
            tookDamage = true;
            damageAmount += res.damageAmount;
            reason = 'Sem ar';
          }
        }
      }
    } else {
      this.oxygen = Math.min(this.maxOxygen, this.oxygen + dt * 3.5);
      this.drownTimer = 0;
    }

    return { tookDamage, damageAmount, died: this.isDead, reason };
  }

  public applyDamage(amount: number, bypassCooldown = false): { tookDamage: boolean; damageAmount: number; died: boolean } {
    if (this.mode === 'creative' || this.isDead || amount <= 0) {
      return { tookDamage: false, damageAmount: 0, died: false };
    }
    if (!bypassCooldown && this.damageCooldown > 0) {
      return { tookDamage: false, damageAmount: 0, died: false };
    }
    this.health = Math.max(0, this.health - amount);
    this.damageCooldown = 0.65;
    this.hurtFlash = 1.0;
    if (this.health <= 0) {
      this.isDead = true;
    }
    return { tookDamage: true, damageAmount: amount, died: this.isDead };
  }

  public eatFood(hungerRestore: number, healthRestore: number): boolean {
    if (this.mode === 'creative') {
      return false;
    }
    if (this.hunger >= this.maxHunger && this.health >= this.maxHealth) {
      return false;
    }
    this.hunger = Math.min(this.maxHunger, this.hunger + hungerRestore);
    this.health = Math.min(this.maxHealth, this.health + healthRestore);
    return true;
  }

  public respawn(): void {
    this.health = this.maxHealth;
    this.hunger = this.maxHunger;
    this.oxygen = this.maxOxygen;
    this.isDead = false;
    this.hurtFlash = 0;
    this.fallStartY = null;
    this.damageCooldown = 1.5;
  }
}
