import * as THREE from 'three';

export interface MoonPhaseInfo {
  index: number; // 0..7
  name: string;
  illumination: number; // 0..1
}

export const MOON_PHASES: ReadonlyArray<MoonPhaseInfo> = [
  { index: 0, name: 'Lua Nova', illumination: 0.05 },
  { index: 1, name: 'Crescente Côncava', illumination: 0.25 },
  { index: 2, name: 'Quarto Crescente', illumination: 0.5 },
  { index: 3, name: 'Crescente Gibosa', illumination: 0.78 },
  { index: 4, name: 'Lua Cheia', illumination: 1.0 },
  { index: 5, name: 'Minguante Gibosa', illumination: 0.78 },
  { index: 6, name: 'Quarto Minguante', illumination: 0.5 },
  { index: 7, name: 'Minguante Côncava', illumination: 0.25 }
];

export type DayPeriod = 'Amanhecer' | 'Dia' | 'Pôr do Sol' | 'Noite';

export interface DayNightState {
  dayTime: number; // 0..1 (0 = 00:00, 0.25 = 06:00, 0.5 = 12:00, 0.75 = 18:00)
  dayCount: number; // 1-based
  period: DayPeriod;
  isNight: boolean;
  clockLabel: string;
  moonPhase: MoonPhaseInfo;
  sunDirection: THREE.Vector3;
  moonDirection: THREE.Vector3;
  sunElevation: number; // -1..1
  dayFactor: number; // 0..1
  sunsetFactor: number; // 0..1
  starIntensity: number; // 0..1
  zenithColor: THREE.Color;
  horizonColor: THREE.Color;
  fogColor: THREE.Color;
  sunColor: THREE.Color;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  dirLightIntensity: number;
  hemiLightIntensity: number;
  activeLightDirection: THREE.Vector3;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const DAY_ZENITH = new THREE.Color(0x3a7bd5);
const DAY_HORIZON = new THREE.Color(0xbce0fd);
const SUNSET_ZENITH = new THREE.Color(0x283669);
const SUNSET_HORIZON = new THREE.Color(0xf48446);
const NIGHT_ZENITH = new THREE.Color(0x050a18);
const NIGHT_HORIZON = new THREE.Color(0x13223d);

const SUN_DAY_COLOR = new THREE.Color(0xfff8e7);
const SUN_SUNSET_COLOR = new THREE.Color(0xff9b54);
const MOON_LIGHT_COLOR = new THREE.Color(0x9bbcff);

const HEMI_DAY_SKY = new THREE.Color(0xdbeafe);
const HEMI_DAY_GROUND = new THREE.Color(0x526055);
const HEMI_SUNSET_SKY = new THREE.Color(0xfdba74);
const HEMI_SUNSET_GROUND = new THREE.Color(0x3d2e2b);
const HEMI_NIGHT_SKY = new THREE.Color(0x233963);
const HEMI_NIGHT_GROUND = new THREE.Color(0x0d1321);

export class DayNightCycle {
  /** Duração de um dia completo em segundos (padrão: 4 minutos = 240s) */
  public readonly dayLengthSeconds: number;
  private dayTime: number;
  private dayCount: number;

  private readonly state: DayNightState;

  constructor(initialDayTime = 0.32, initialDayCount = 1, dayLengthSeconds = 240) {
    this.dayLengthSeconds = Math.max(10, dayLengthSeconds);
    this.dayTime = ((initialDayTime % 1) + 1) % 1;
    this.dayCount = Math.max(1, Math.floor(initialDayCount));

    this.state = {
      dayTime: this.dayTime,
      dayCount: this.dayCount,
      period: 'Dia',
      isNight: false,
      clockLabel: '07:40',
      moonPhase: MOON_PHASES[4]!,
      sunDirection: new THREE.Vector3(0, 1, 0),
      moonDirection: new THREE.Vector3(0, -1, 0),
      sunElevation: 0.5,
      dayFactor: 1,
      sunsetFactor: 0,
      starIntensity: 0,
      zenithColor: new THREE.Color(),
      horizonColor: new THREE.Color(),
      fogColor: new THREE.Color(),
      sunColor: new THREE.Color(),
      hemiSkyColor: new THREE.Color(),
      hemiGroundColor: new THREE.Color(),
      dirLightIntensity: 1.35,
      hemiLightIntensity: 0.95,
      activeLightDirection: new THREE.Vector3(0, 1, 0)
    };

    this.recompute();
  }

  public getState(): DayNightState {
    return this.state;
  }

  public setTime(dayTime: number, dayCount?: number): DayNightState {
    this.dayTime = ((dayTime % 1) + 1) % 1;
    if (typeof dayCount === 'number' && dayCount >= 1) {
      this.dayCount = Math.floor(dayCount);
    }
    this.recompute();
    return this.state;
  }

  public advanceHours(hours: number): DayNightState {
    const deltaDays = hours / 24;
    const total = this.dayTime + deltaDays;
    if (total >= 1) {
      this.dayCount += Math.floor(total);
    } else if (total < 0) {
      this.dayCount = Math.max(1, this.dayCount + Math.floor(total));
    }
    this.dayTime = ((total % 1) + 1) % 1;
    this.recompute();
    return this.state;
  }

  public update(deltaSeconds: number): DayNightState {
    if (deltaSeconds > 0) {
      this.dayTime += deltaSeconds / this.dayLengthSeconds;
      if (this.dayTime >= 1) {
        const passed = Math.floor(this.dayTime);
        this.dayCount += passed;
        this.dayTime -= passed;
      }
      this.recompute();
    }
    return this.state;
  }

  private recompute(): void {
    // Ângulo solar: 0.25 = nascer do sol (0 rad), 0.5 = meio-dia (PI/2), 0.75 = pôr do sol (PI)
    const sunAngle = (this.dayTime - 0.25) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    const sunZ = 0.28;

    this.state.sunDirection.set(sunX, sunY, sunZ).normalize();
    this.state.moonDirection.copy(this.state.sunDirection).negate();
    this.state.sunElevation = this.state.sunDirection.y;

    // Fase da lua: Dia 1 começa em Lua Cheia (index 4) para boa visibilidade na primeira noite
    const phaseIndex = (this.dayCount + 3) % MOON_PHASES.length;
    const moonPhase = MOON_PHASES[phaseIndex]!;
    this.state.moonPhase = moonPhase;

    const dayFactor = smoothstep(-0.12, 0.24, this.state.sunElevation);
    const sunsetFactor =
      smoothstep(-0.22, 0.02, this.state.sunElevation) *
      (1.0 - smoothstep(0.06, 0.34, this.state.sunElevation));
    const starIntensity = 1.0 - smoothstep(-0.18, 0.06, this.state.sunElevation);

    this.state.dayTime = this.dayTime;
    this.state.dayCount = this.dayCount;
    this.state.dayFactor = dayFactor;
    this.state.sunsetFactor = sunsetFactor;
    this.state.starIntensity = starIntensity;
    this.state.isNight = this.state.sunElevation < -0.05;

    if (this.state.sunElevation < -0.05) {
      this.state.period = 'Noite';
    } else if (this.dayTime < 0.33) {
      this.state.period = 'Amanhecer';
    } else if (this.dayTime > 0.68) {
      this.state.period = 'Pôr do Sol';
    } else {
      this.state.period = 'Dia';
    }

    const totalMinutes = Math.floor(this.dayTime * 24 * 60) % (24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    this.state.clockLabel = `${hh}:${mm}`;

    // Interpolação de cores do céu e névoa
    this.state.zenithColor.copy(NIGHT_ZENITH).lerp(DAY_ZENITH, dayFactor);
    this.state.zenithColor.lerp(SUNSET_ZENITH, sunsetFactor * 0.72);

    this.state.horizonColor.copy(NIGHT_HORIZON).lerp(DAY_HORIZON, dayFactor);
    this.state.horizonColor.lerp(SUNSET_HORIZON, sunsetFactor * 0.92);

    this.state.fogColor.copy(this.state.horizonColor);

    // Cor e direção da luz principal (Sol de dia, Lua à noite)
    if (this.state.sunElevation >= -0.05) {
      this.state.activeLightDirection.copy(this.state.sunDirection);
      if (this.state.activeLightDirection.y < 0.12) {
        this.state.activeLightDirection.y = 0.12;
        this.state.activeLightDirection.normalize();
      }
      this.state.sunColor.copy(SUN_DAY_COLOR).lerp(SUN_SUNSET_COLOR, sunsetFactor);
      this.state.dirLightIntensity = 0.35 + dayFactor * 1.15;
    } else {
      this.state.activeLightDirection.copy(this.state.moonDirection);
      if (this.state.activeLightDirection.y < 0.16) {
        this.state.activeLightDirection.y = 0.16;
        this.state.activeLightDirection.normalize();
      }
      this.state.sunColor.copy(MOON_LIGHT_COLOR);
      this.state.dirLightIntensity = 0.16 + moonPhase.illumination * 0.32;
    }

    this.state.hemiSkyColor.copy(HEMI_NIGHT_SKY).lerp(HEMI_DAY_SKY, dayFactor);
    this.state.hemiSkyColor.lerp(HEMI_SUNSET_SKY, sunsetFactor * 0.65);

    this.state.hemiGroundColor.copy(HEMI_NIGHT_GROUND).lerp(HEMI_DAY_GROUND, dayFactor);
    this.state.hemiGroundColor.lerp(HEMI_SUNSET_GROUND, sunsetFactor * 0.55);

    this.state.hemiLightIntensity = 0.24 + moonPhase.illumination * 0.12 + dayFactor * 0.72;
  }
}
