import * as THREE from 'three';
import { GameSettings } from '../core/gameState.js';
import { getBlockDefinition } from '../core/types.js';
import { TargetBlockHit } from '../building/blockInteraction.js';
import { BlockAtlasResources, createBlockTextureAtlas } from '../world/blockTextureAtlas.js';
import { DayNightCycle, DayNightState } from './dayNightCycle.js';
import {
  QualityPreset,
  QualityProfile,
  SkyDomeRig,
  applyAnimatedMaterialShader,
  createAtmosphericSkyDome,
  getQualityProfile,
  normalizeQualityPreset,
  resolveEffectiveVisualFlags
} from './visualPipeline.js';

export class GameEngine {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly atlas: BlockAtlasResources;
  public readonly opaqueMaterial: THREE.MeshStandardMaterial;
  public readonly transparentMaterial: THREE.MeshStandardMaterial;
  public readonly dayNight: DayNightCycle;

  private readonly dirLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly torchLight: THREE.PointLight;
  private readonly fog: THREE.FogExp2;
  private readonly selectionBox: THREE.LineSegments;
  private readonly skyDome: SkyDomeRig;
  private readonly heldItemMesh: THREE.Mesh;
  private readonly heldItemMat: THREE.MeshStandardMaterial;

  private readonly uTime = { value: 0 };
  private readonly uWaterAmp = { value: 0.035 };
  private readonly uWaterSpeed = { value: 1.8 };
  private readonly uFoliageAmp = { value: 0.015 };
  private readonly uFoliageSpeed = { value: 1.45 };
  private readonly uEnableWaterEffects = { value: 1.0 };
  private readonly uWaterSunDir = { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() };
  private readonly uWaterSunColor = { value: new THREE.Color(0xfff8e7) };
  private readonly uWaterSkyHorizon = { value: new THREE.Color(0xbdd8f0) };
  private readonly uWaterSkyZenith = { value: new THREE.Color(0x4b86c9) };

  private activeQuality: QualityPreset = 'balanced';
  private activeProfile: QualityProfile;
  private userShadowsEnabled = true;
  private userFogEnabled = true;
  private lastPlayerX = 0;
  private lastPlayerZ = 0;
  private lastHeldItemId = -1;
  private walkBobPhase = 0;
  private swingPhase = 0;

  constructor(canvas: HTMLCanvasElement, initialSettings: GameSettings, atlasSeed = 1337) {
    this.canvas = canvas;
    this.activeQuality = normalizeQualityPreset(initialSettings.quality);
    this.userShadowsEnabled = initialSettings.shadows ?? true;
    this.userFogEnabled = initialSettings.fog ?? true;
    const profile = getQualityProfile(this.activeQuality);
    this.activeProfile = profile;
    this.dayNight = new DayNightCycle(0.32, 1, 240);

    const effective = resolveEffectiveVisualFlags(
      { shadows: this.userShadowsEnabled, fog: this.userFogEnabled },
      profile
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: profile.antialias,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = profile.toneMappingExposure;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatioCap));
    this.renderer.setSize(window.innerWidth || 800, window.innerHeight || 600, false);
    this.renderer.shadowMap.enabled = effective.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(profile.skyHorizonColor);

    this.fog = new THREE.FogExp2(profile.skyHorizonColor, effective.fogEnabled ? profile.fogDensity : 0);
    this.scene.fog = this.fog;

    const width = window.innerWidth || 800;
    const height = window.innerHeight || 600;
    this.camera = new THREE.PerspectiveCamera(initialSettings.fov, width / height, 0.1, profile.cameraFar);
    this.scene.add(this.camera);

    // Mão / item em primeira pessoa (estilo Minecraft)
    const heldGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    this.heldItemMat = new THREE.MeshStandardMaterial({ color: 0xc28f52, roughness: 0.8 });
    this.heldItemMesh = new THREE.Mesh(heldGeo, this.heldItemMat);
    this.heldItemMesh.position.set(0.42, -0.34, -0.62);
    this.heldItemMesh.rotation.set(0.22, -0.55, 0.1);
    this.camera.add(this.heldItemMesh);

    this.skyDome = createAtmosphericSkyDome(profile);
    this.scene.add(this.skyDome.mesh);

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x526055, profile.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, profile.dirLightIntensity);
    this.dirLight.position.set(28, 46, 22);
    this.dirLight.castShadow = effective.shadowsEnabled;
    this.dirLight.shadow.mapSize.width = profile.shadowMapSize;
    this.dirLight.shadow.mapSize.height = profile.shadowMapSize;
    this.dirLight.shadow.radius = profile.shadowRadius;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 140;
    const d = 36;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Luz quente da tocha na mão do jogador à noite/cavernas
    this.torchLight = new THREE.PointLight(0xffb454, 0, 14, 1.8);
    this.scene.add(this.torchLight);

    this.atlas = createBlockTextureAtlas(atlasSeed);

    this.opaqueMaterial = new THREE.MeshStandardMaterial({
      map: this.atlas.map,
      bumpMap: profile.preset === 'balanced' || profile.preset === 'ultra' ? this.atlas.bumpMap : null,
      bumpScale: profile.preset === 'ultra' ? 0.055 : 0.032,
      vertexColors: true,
      roughness: profile.opaqueRoughness,
      metalness: profile.opaqueMetalness
    });

    this.transparentMaterial = new THREE.MeshStandardMaterial({
      map: this.atlas.map,
      vertexColors: true,
      transparent: true,
      opacity: profile.transparentOpacity,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: profile.transparentRoughness,
      metalness: profile.transparentMetalness,
      depthWrite: false
    });

    applyAnimatedMaterialShader(
      this.transparentMaterial,
      {
        uTime: this.uTime,
        uWaterAmp: this.uWaterAmp,
        uWaterSpeed: this.uWaterSpeed,
        uFoliageAmp: this.uFoliageAmp,
        uFoliageSpeed: this.uFoliageSpeed,
        uEnableWaterEffects: this.uEnableWaterEffects,
        uSunDirection: this.uWaterSunDir,
        uSunColor: this.uWaterSunColor,
        uSkyHorizonColor: this.uWaterSkyHorizon,
        uSkyZenithColor: this.uWaterSkyZenith
      },
      'blockworld-transparent-water-foliage-v5'
    );

    const boxGeom = new THREE.BoxGeometry(1.006, 1.006, 1.006);
    const edgesGeom = new THREE.EdgesGeometry(boxGeom);
    boxGeom.dispose();
    const edgesMat = new THREE.LineBasicMaterial({ color: 0x111827 });
    this.selectionBox = new THREE.LineSegments(edgesGeom, edgesMat);
    this.selectionBox.visible = false;
    this.scene.add(this.selectionBox);

    this.applySettings(initialSettings);
    this.applyDayNightToScene(this.dayNight.getState());
  }

  public getQualityPreset(): QualityPreset {
    return this.activeQuality;
  }

  public getActiveProfile(): QualityProfile {
    return this.activeProfile;
  }

  public setQualityPreset(preset: QualityPreset): void {
    this.activeQuality = preset;
    const profile = getQualityProfile(preset);
    this.activeProfile = profile;
    this.applyProfile(profile);
  }

  private applyProfile(profile: QualityProfile): void {
    this.activeProfile = profile;
    const effective = resolveEffectiveVisualFlags(
      { shadows: this.userShadowsEnabled, fog: this.userFogEnabled },
      profile
    );

    this.uWaterAmp.value = profile.waterWaveAmplitude;
    this.uWaterSpeed.value = profile.waterWaveSpeed;
    this.uFoliageAmp.value = profile.foliageSwayAmplitude;
    this.uFoliageSpeed.value = profile.foliageSwaySpeed;
    this.uEnableWaterEffects.value = profile.enableWaterShaderEffects ? 1.0 : 0.0;

    this.renderer.toneMappingExposure = profile.toneMappingExposure;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatioCap));
    this.renderer.shadowMap.enabled = effective.shadowsEnabled;

    if (this.dirLight.shadow.mapSize.width !== profile.shadowMapSize) {
      this.dirLight.shadow.mapSize.width = profile.shadowMapSize;
      this.dirLight.shadow.mapSize.height = profile.shadowMapSize;
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
    }
    this.dirLight.shadow.radius = profile.shadowRadius;
    this.dirLight.castShadow = effective.shadowsEnabled;

    this.fog.density = effective.fogEnabled ? profile.fogDensity : 0;

    this.skyDome.uniforms.uSunIntensity.value = profile.sunDiscIntensity;
    this.skyDome.uniforms.uCloudOctaves.value = profile.enableClouds ? profile.cloudOctaves : 0;
    this.skyDome.mesh.scale.setScalar(profile.cameraFar * 0.85);

    const useBump = profile.preset === 'balanced' || profile.preset === 'ultra';
    this.opaqueMaterial.bumpMap = useBump ? this.atlas.bumpMap : null;
    this.opaqueMaterial.bumpScale = profile.preset === 'ultra' ? 0.055 : 0.032;
    this.opaqueMaterial.roughness = profile.opaqueRoughness;
    this.opaqueMaterial.metalness = profile.opaqueMetalness;
    this.opaqueMaterial.needsUpdate = true;

    this.transparentMaterial.opacity = profile.transparentOpacity;
    this.transparentMaterial.roughness = profile.transparentRoughness;
    this.transparentMaterial.metalness = profile.transparentMetalness;
    this.transparentMaterial.needsUpdate = true;

    if (this.camera.far !== profile.cameraFar) {
      this.camera.far = profile.cameraFar;
      this.camera.updateProjectionMatrix();
    }

    this.applyDayNightToScene(this.dayNight.getState());
  }

  applySettings(settings: GameSettings): void {
    const rawQuality = settings.quality;
    if (rawQuality !== undefined) {
      this.activeQuality = normalizeQualityPreset(rawQuality);
    }
    if (typeof settings.shadows === 'boolean') {
      this.userShadowsEnabled = settings.shadows;
    }
    if (typeof settings.fog === 'boolean') {
      this.userFogEnabled = settings.fog;
    }

    const profile = getQualityProfile(this.activeQuality);
    this.applyProfile(profile);

    this.camera.fov = settings.fov;
    this.camera.updateProjectionMatrix();
  }

  triggerHandSwing(): void {
    this.swingPhase = 1.0;
  }

  updateHeldItemVisual(itemId: number, dt: number, movedDist: number, isMining: boolean): void {
    if (itemId !== this.lastHeldItemId) {
      this.lastHeldItemId = itemId;
      const def = getBlockDefinition(itemId);
      this.heldItemMat.color.set(def.colors.top || '#d4a373');
      if (def.toolKind) {
        this.heldItemMesh.scale.set(0.32, 1.45, 0.32);
      } else {
        this.heldItemMesh.scale.set(1.0, 1.0, 1.0);
      }
    }

    if (movedDist > 0.005) {
      this.walkBobPhase += dt * 10.5;
    }
    if (isMining) {
      this.swingPhase = Math.max(this.swingPhase, Math.abs(Math.sin(this.uTime.value * 14.0)));
    } else if (this.swingPhase > 0) {
      this.swingPhase = Math.max(0, this.swingPhase - dt * 5.2);
    }

    const bobX = Math.cos(this.walkBobPhase) * 0.018;
    const bobY = Math.abs(Math.sin(this.walkBobPhase)) * 0.022;
    const swing = Math.sin(this.swingPhase * Math.PI);

    this.heldItemMesh.position.set(0.42 + bobX - swing * 0.08, -0.34 - bobY - swing * 0.06, -0.62 - swing * 0.09);
    this.heldItemMesh.rotation.set(0.22 - swing * 0.75, -0.55 + swing * 0.25, 0.1 + swing * 0.25);
  }

  updateDayNight(deltaSeconds: number): DayNightState {
    const state = this.dayNight.update(deltaSeconds);
    this.applyDayNightToScene(state);
    return state;
  }

  advanceTimeHours(hours: number): DayNightState {
    const state = this.dayNight.advanceHours(hours);
    this.applyDayNightToScene(state);
    return state;
  }

  setDayNightState(dayTime: number, dayCount: number): DayNightState {
    const state = this.dayNight.setTime(dayTime, dayCount);
    this.applyDayNightToScene(state);
    return state;
  }

  private applyDayNightToScene(state: DayNightState): void {
    const profile = this.activeProfile;
    this.scene.background = state.horizonColor;
    this.fog.color.copy(state.fogColor);

    this.skyDome.uniforms.uZenithColor.value.copy(state.zenithColor);
    this.skyDome.uniforms.uHorizonColor.value.copy(state.horizonColor);
    this.skyDome.uniforms.uSunDirection.value.copy(state.sunDirection);
    this.skyDome.uniforms.uMoonDirection.value.copy(state.moonDirection);
    this.skyDome.uniforms.uMoonPhase.value = state.moonPhase.index;
    this.skyDome.uniforms.uSunsetFactor.value = state.sunsetFactor;
    this.skyDome.uniforms.uStarIntensity.value = profile.enableStars ? state.starIntensity : 0;

    this.dirLight.color.copy(state.sunColor);
    this.dirLight.intensity = state.dirLightIntensity * (profile.dirLightIntensity / 1.38);
    this.hemiLight.color.copy(state.hemiSkyColor);
    this.hemiLight.groundColor.copy(state.hemiGroundColor);
    this.hemiLight.intensity = state.hemiLightIntensity * (profile.hemiIntensity / 0.96);

    this.uWaterSunDir.value.copy(state.activeLightDirection);
    this.uWaterSunColor.value.copy(state.sunColor);
    this.uWaterSkyHorizon.value.copy(state.horizonColor);
    this.uWaterSkyZenith.value.copy(state.zenithColor);

    const lightDist = 56;
    this.dirLight.position.set(
      this.lastPlayerX + state.activeLightDirection.x * lightDist,
      10 + state.activeLightDirection.y * lightDist,
      this.lastPlayerZ + state.activeLightDirection.z * lightDist
    );
    this.dirLight.target.position.set(this.lastPlayerX, 10, this.lastPlayerZ);
    this.dirLight.target.updateMatrixWorld();
  }

  updateHeldTorchLight(x: number, y: number, z: number, holdingTorch: boolean): void {
    if (holdingTorch) {
      this.torchLight.position.set(x, y + 1.4, z);
      this.torchLight.intensity = 2.4 + Math.sin(this.uTime.value * 9.0) * 0.18;
    } else {
      this.torchLight.intensity = 0;
    }
  }

  updateTargetHighlight(target: TargetBlockHit | null): void {
    if (!target) {
      this.selectionBox.visible = false;
      return;
    }
    this.selectionBox.visible = true;
    this.selectionBox.position.set(
      target.blockPos.x + 0.5,
      target.blockPos.y + 0.5,
      target.blockPos.z + 0.5
    );
  }

  syncSunWithPlayer(playerX: number, playerZ: number): void {
    this.lastPlayerX = playerX;
    this.lastPlayerZ = playerZ;
    this.skyDome.mesh.position.set(playerX, 0, playerZ);
    const state = this.dayNight.getState();
    const lightDist = 56;
    this.dirLight.position.set(
      playerX + state.activeLightDirection.x * lightDist,
      10 + state.activeLightDirection.y * lightDist,
      playerZ + state.activeLightDirection.z * lightDist
    );
    this.dirLight.target.position.set(playerX, 10, playerZ);
    this.dirLight.target.updateMatrixWorld();
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  render(deltaSeconds = 1 / 60): void {
    this.uTime.value += Math.max(0, Math.min(deltaSeconds, 0.1));
    this.skyDome.uniforms.uTime.value = this.uTime.value;
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.opaqueMaterial.dispose();
    this.transparentMaterial.dispose();
    this.heldItemMesh.geometry.dispose();
    this.heldItemMat.dispose();
    this.skyDome.dispose();
    this.atlas.dispose();
    this.selectionBox.geometry.dispose();
    (this.selectionBox.material as THREE.Material).dispose();
    this.renderer.dispose();
  }
}
