import * as THREE from 'three';

export type QualityPreset = 'eco' | 'performance' | 'balanced' | 'ultra';

export interface QualityProfile {
  preset: QualityPreset;
  pixelRatioCap: number;
  antialias: boolean;
  shadowEnabled: boolean;
  shadowMapSize: number;
  shadowRadius: number;
  fogEnabled: boolean;
  fogDensity: number;
  cameraFar: number;
  toneMappingExposure: number;
  hemiIntensity: number;
  dirLightIntensity: number;
  opaqueRoughness: number;
  opaqueMetalness: number;
  transparentOpacity: number;
  transparentRoughness: number;
  transparentMetalness: number;
  waterWaveAmplitude: number;
  waterWaveSpeed: number;
  foliageSwayAmplitude: number;
  foliageSwaySpeed: number;
  enableWaterShaderEffects: boolean;
  enableClouds: boolean;
  cloudOctaves: number;
  enableStars: boolean;
  enableVertexAo: boolean;
  maxChunkGensPerFrame: number;
  maxMeshRebuildsPerFrame: number;
  maxMobs: number;
  skyZenithColor: number;
  skyHorizonColor: number;
  sunDiscIntensity: number;
}

export interface VisualPreferenceInput {
  shadows?: boolean;
  fog?: boolean;
}

export interface EffectiveVisualFlags {
  shadowsEnabled: boolean;
  fogEnabled: boolean;
}

export function normalizeQualityPreset(raw?: string | null): QualityPreset {
  if (raw === 'eco' || raw === 'performance' || raw === 'balanced' || raw === 'ultra') {
    return raw;
  }
  return 'balanced';
}

export function getQualityProfile(preset: QualityPreset): QualityProfile {
  switch (preset) {
    case 'eco':
      return {
        preset: 'eco',
        pixelRatioCap: 0.75,
        antialias: false,
        shadowEnabled: false,
        shadowMapSize: 512,
        shadowRadius: 1,
        fogEnabled: true,
        fogDensity: 0.018,
        cameraFar: 96,
        toneMappingExposure: 1.04,
        hemiIntensity: 1.02,
        dirLightIntensity: 1.18,
        opaqueRoughness: 0.92,
        opaqueMetalness: 0.0,
        transparentOpacity: 0.84,
        transparentRoughness: 0.55,
        transparentMetalness: 0.0,
        waterWaveAmplitude: 0,
        waterWaveSpeed: 0,
        foliageSwayAmplitude: 0,
        foliageSwaySpeed: 0,
        enableWaterShaderEffects: false,
        enableClouds: false,
        cloudOctaves: 0,
        enableStars: true,
        enableVertexAo: false,
        maxChunkGensPerFrame: 1,
        maxMeshRebuildsPerFrame: 1,
        maxMobs: 4,
        skyZenithColor: 0x5f9ad8,
        skyHorizonColor: 0xb7d8f2,
        sunDiscIntensity: 0.75
      };
    case 'performance':
      return {
        preset: 'performance',
        pixelRatioCap: 1.0,
        antialias: false,
        shadowEnabled: false,
        shadowMapSize: 512,
        shadowRadius: 1,
        fogEnabled: true,
        fogDensity: 0.013,
        cameraFar: 130,
        toneMappingExposure: 1.05,
        hemiIntensity: 0.96,
        dirLightIntensity: 1.25,
        opaqueRoughness: 0.88,
        opaqueMetalness: 0.02,
        transparentOpacity: 0.78,
        transparentRoughness: 0.42,
        transparentMetalness: 0.05,
        waterWaveAmplitude: 0.022,
        waterWaveSpeed: 1.45,
        foliageSwayAmplitude: 0.008,
        foliageSwaySpeed: 1.15,
        enableWaterShaderEffects: true,
        enableClouds: true,
        cloudOctaves: 1,
        enableStars: true,
        enableVertexAo: true,
        maxChunkGensPerFrame: 2,
        maxMeshRebuildsPerFrame: 2,
        maxMobs: 8,
        skyZenithColor: 0x4f8cd1,
        skyHorizonColor: 0xb7d8f2,
        sunDiscIntensity: 0.85
      };
    case 'ultra':
      return {
        preset: 'ultra',
        pixelRatioCap: 2.0,
        antialias: true,
        shadowEnabled: true,
        shadowMapSize: 2048,
        shadowRadius: 2.5,
        fogEnabled: true,
        fogDensity: 0.0085,
        cameraFar: 200,
        toneMappingExposure: 1.1,
        hemiIntensity: 1.04,
        dirLightIntensity: 1.58,
        opaqueRoughness: 0.82,
        opaqueMetalness: 0.05,
        transparentOpacity: 0.72,
        transparentRoughness: 0.22,
        transparentMetalness: 0.14,
        waterWaveAmplitude: 0.05,
        waterWaveSpeed: 2.15,
        foliageSwayAmplitude: 0.022,
        foliageSwaySpeed: 1.75,
        enableWaterShaderEffects: true,
        enableClouds: true,
        cloudOctaves: 3,
        enableStars: true,
        enableVertexAo: true,
        maxChunkGensPerFrame: 3,
        maxMeshRebuildsPerFrame: 4,
        maxMobs: 16,
        skyZenithColor: 0x366eb0,
        skyHorizonColor: 0xc9e1f6,
        sunDiscIntensity: 1.15
      };
    case 'balanced':
    default:
      return {
        preset: 'balanced',
        pixelRatioCap: 1.5,
        antialias: true,
        shadowEnabled: true,
        shadowMapSize: 1024,
        shadowRadius: 1.75,
        fogEnabled: true,
        fogDensity: 0.011,
        cameraFar: 165,
        toneMappingExposure: 1.06,
        hemiIntensity: 0.96,
        dirLightIntensity: 1.38,
        opaqueRoughness: 0.85,
        opaqueMetalness: 0.04,
        transparentOpacity: 0.75,
        transparentRoughness: 0.34,
        transparentMetalness: 0.09,
        waterWaveAmplitude: 0.035,
        waterWaveSpeed: 1.8,
        foliageSwayAmplitude: 0.015,
        foliageSwaySpeed: 1.45,
        enableWaterShaderEffects: true,
        enableClouds: true,
        cloudOctaves: 2,
        enableStars: true,
        enableVertexAo: true,
        maxChunkGensPerFrame: 2,
        maxMeshRebuildsPerFrame: 3,
        maxMobs: 12,
        skyZenithColor: 0x4b86c9,
        skyHorizonColor: 0xbdd8f0,
        sunDiscIntensity: 0.95
      };
  }
}

export function resolveEffectiveVisualFlags(
  preferences: VisualPreferenceInput,
  profile: QualityProfile
): EffectiveVisualFlags {
  const userShadows = preferences.shadows ?? true;
  const userFog = preferences.fog ?? true;
  return {
    shadowsEnabled: userShadows && profile.shadowEnabled,
    fogEnabled: userFog && profile.fogEnabled
  };
}

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDirection: { value: THREE.Vector3 };
    uMoonDirection: { value: THREE.Vector3 };
    uMoonPhase: { value: number };
    uSunIntensity: { value: number };
    uSunsetFactor: { value: number };
    uStarIntensity: { value: number };
    uTime: { value: number };
    uCloudOctaves: { value: number };
  };
  dispose(): void;
}

export function createAtmosphericSkyDome(profile: QualityProfile): SkyDomeRig {
  const uniforms = {
    uZenithColor: { value: new THREE.Color(profile.skyZenithColor) },
    uHorizonColor: { value: new THREE.Color(profile.skyHorizonColor) },
    uSunDirection: { value: new THREE.Vector3(28, 46, 22).normalize() },
    uMoonDirection: { value: new THREE.Vector3(-28, -46, -22).normalize() },
    uMoonPhase: { value: 4.0 },
    uSunIntensity: { value: profile.sunDiscIntensity },
    uSunsetFactor: { value: 0.0 },
    uStarIntensity: { value: 0.0 },
    uTime: { value: 0 },
    uCloudOctaves: { value: profile.enableClouds ? profile.cloudOctaves : 0 }
  };

  // Esfera unitária escalada dinamicamente para 85% do camera.far (nunca sofre recorte pelo far plane)
  const geometry = new THREE.SphereGeometry(1, 24, 16);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDomeDir;
      void main() {
        // Direcao relativa ao centro local do domo, sem incorporar a translacao do mesh
        vDomeDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDirection;
      uniform vec3 uMoonDirection;
      uniform float uMoonPhase;
      uniform float uSunIntensity;
      uniform float uSunsetFactor;
      uniform float uStarIntensity;
      uniform float uTime;
      uniform float uCloudOctaves;
      varying vec3 vDomeDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float cloudNoise(vec2 uv) {
        vec2 i = floor(uv);
        vec2 f = fract(uv);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbmClouds(vec2 uv, float octaves) {
        float n = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 3; i++) {
          if (float(i) >= octaves) break;
          n += amp * cloudNoise(uv);
          uv = uv * 2.03 + vec2(13.7, 7.1);
          amp *= 0.5;
        }
        return n;
      }

      void main() {
        vec3 dir = normalize(vDomeDir);
        float h = clamp(dir.y, 0.0, 1.0);
        float horizonBlend = pow(1.0 - h, 2.1);
        vec3 sky = mix(uZenithColor, uHorizonColor, horizonBlend);

        // Sol e brilho atmosferico (Mie glow + disco solar)
        vec3 sunDir = normalize(uSunDirection);
        float sunAbove = smoothstep(-0.14, 0.08, sunDir.y);
        float sunDot = max(dot(dir, sunDir), 0.0);
        vec3 sunGlowTint = mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.52, 0.22), uSunsetFactor);
        float mieGlow = pow(sunDot, 10.0) * (0.28 + uSunsetFactor * 0.45) * uSunIntensity * sunAbove;
        float sunDisc = smoothstep(0.9978, 0.9993, sunDot) * 1.65 * uSunIntensity * sunAbove;
        sky += sunGlowTint * (mieGlow + sunDisc);

        // Estrelas cintilantes a noite
        if (uStarIntensity > 0.02 && dir.y > 0.02) {
          vec2 starGrid = floor(dir.xz / (dir.y + 0.35) * 95.0);
          float rnd = hash21(starGrid);
          if (rnd > 0.992) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.8 + rnd * 120.0);
            float starAlpha = smoothstep(0.02, 0.28, dir.y) * uStarIntensity * twinkle;
            sky += vec3(0.86, 0.92, 1.0) * starAlpha * 0.95;
          }
        }

        // Lua com 8 fases reais (0=Nova, 4=Cheia)
        vec3 moonDir = normalize(uMoonDirection);
        if (moonDir.y > -0.1) {
          float moonDot = dot(dir, moonDir);
          float moonRadiusCos = 0.9982;
          float moonHalo = pow(max(moonDot, 0.0), 40.0) * 0.22 * (0.25 + 0.75 * uStarIntensity);
          sky += vec3(0.62, 0.76, 1.0) * moonHalo * smoothstep(-0.08, 0.1, moonDir.y);

          if (moonDot > moonRadiusCos) {
            vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
            vec3 moonUp = cross(moonDir, moonRight);
            float radiusAng = acos(moonRadiusCos);
            vec2 localMoon = vec2(dot(dir, moonRight), dot(dir, moonUp)) / max(radiusAng, 0.0001);
            float r2 = dot(localMoon, localMoon);
            if (r2 < 1.0) {
              float zSurf = sqrt(max(0.0, 1.0 - r2));
              vec3 moonNormal = normalize(vec3(localMoon.x, localMoon.y, zSurf));
              float phaseAngle = (uMoonPhase / 8.0) * 6.2831853;
              // phase 0 = nova (luz atras), phase 4 = cheia (luz de frente)
              vec3 lightVec = normalize(vec3(sin(phaseAngle), 0.08, -cos(phaseAngle)));
              float lit = smoothstep(-0.06, 0.18, dot(moonNormal, lightVec));
              float crater = 0.88 + 0.12 * cloudNoise(localMoon * 5.0 + vec2(3.1, 1.7));
              vec3 moonCol = mix(vec3(0.08, 0.11, 0.18), vec3(0.95, 0.96, 0.90) * crater, lit);
              float edge = smoothstep(1.0, 0.82, r2);
              sky = mix(sky, moonCol, edge * smoothstep(-0.06, 0.08, moonDir.y));
            }
          }
        }

        // Nuvens dinamicas com tonalidade do por do sol / noite
        if (uCloudOctaves > 0.5 && dir.y > 0.04) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.35 + vec2(uTime * 0.011, uTime * 0.005);
          float c = fbmClouds(cloudUv, uCloudOctaves);
          float cloudMask = smoothstep(0.54, 0.82, c) * smoothstep(0.04, 0.28, dir.y);
          float lightFacing = clamp(0.65 + 0.35 * dot(normalize(vec3(dir.x, 0.35, dir.z)), sunDir), 0.35, 1.15);
          vec3 dayCloud = mix(uHorizonColor * 0.92, vec3(1.0, 0.99, 0.97), lightFacing);
          vec3 sunsetCloud = mix(vec3(0.75, 0.35, 0.32), vec3(1.0, 0.78, 0.52), lightFacing);
          vec3 nightCloud = vec3(0.14, 0.20, 0.32);
          vec3 cloudLit = mix(dayCloud, sunsetCloud, uSunsetFactor * 0.85);
          cloudLit = mix(cloudLit, nightCloud, uStarIntensity * 0.82);
          sky = mix(sky, cloudLit, cloudMask * 0.54);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.scale.setScalar(profile.cameraFar * 0.85);

  return {
    mesh,
    material,
    uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
    }
  };
}

export interface WaterShaderUniforms {
  uTime: { value: number };
  uWaterAmp: { value: number };
  uWaterSpeed: { value: number };
  uFoliageAmp: { value: number };
  uFoliageSpeed: { value: number };
  uEnableWaterEffects: { value: number };
  uSunDirection: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyHorizonColor: { value: THREE.Color };
  uSkyZenithColor: { value: THREE.Color };
}

export function applyAnimatedMaterialShader(
  material: THREE.MeshStandardMaterial,
  uniforms: WaterShaderUniforms,
  cacheKey: string
): void {
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWaterAmp = uniforms.uWaterAmp;
    shader.uniforms.uWaterSpeed = uniforms.uWaterSpeed;
    shader.uniforms.uFoliageAmp = uniforms.uFoliageAmp;
    shader.uniforms.uFoliageSpeed = uniforms.uFoliageSpeed;
    shader.uniforms.uEnableWaterEffects = uniforms.uEnableWaterEffects;
    shader.uniforms.uSunDirection = uniforms.uSunDirection;
    shader.uniforms.uSunColor = uniforms.uSunColor;
    shader.uniforms.uSkyHorizonColor = uniforms.uSkyHorizonColor;
    shader.uniforms.uSkyZenithColor = uniforms.uSkyZenithColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uWaterAmp;
        uniform float uWaterSpeed;
        uniform float uFoliageAmp;
        uniform float uFoliageSpeed;
        attribute float aAnimKind;
        attribute float aAnimWeight;
        varying float vAnimKind;
        varying float vAnimWeight;
        varying vec3 vWorldPosAnim;
        `
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        #include <beginnormal_vertex>
        float animWeightSafe = clamp(aAnimWeight, 0.0, 1.0);
        // Perturba a normal PBR apenas na face superior da agua quando onda esta ativa
        if (uWaterAmp > 0.0001 && aAnimKind > 0.5 && aAnimKind < 1.5 && objectNormal.y > 0.85 && animWeightSafe > 0.0001) {
          vec4 worldNormPos = modelMatrix * vec4(position, 1.0);
          float phase1 = worldNormPos.x * 0.72 + worldNormPos.z * 0.58 + uTime * uWaterSpeed;
          float phase2 = worldNormPos.x * 1.45 - worldNormPos.z * 1.2 + uTime * uWaterSpeed * 1.35;
          float dWaveWorldDx = (0.72 * cos(phase1) - 0.725 * sin(phase2)) * uWaterAmp * animWeightSafe;
          float dWaveWorldDz = (0.58 * cos(phase1) + 0.60 * sin(phase2)) * uWaterAmp * animWeightSafe;
          vec3 perturbedWorldNormal = normalize(vec3(-dWaveWorldDx, 1.0, -dWaveWorldDz));
          mat3 worldToLocal = mat3(
            normalize(modelMatrix[0].xyz),
            normalize(modelMatrix[1].xyz),
            normalize(modelMatrix[2].xyz)
          );
          vec3 perturbedLocalNormal = normalize(transpose(worldToLocal) * perturbedWorldNormal);
          objectNormal = normalize(mix(objectNormal, perturbedLocalNormal, animWeightSafe));
        }
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vAnimKind = aAnimKind;
        vAnimWeight = clamp(aAnimWeight, 0.0, 1.0);
        if (aAnimKind > 0.5 && aAnimKind < 1.5 && uWaterAmp > 0.0001) {
          vec4 worldBase = modelMatrix * vec4(transformed, 1.0);
          float wave = sin(worldBase.x * 0.72 + worldBase.z * 0.58 + uTime * uWaterSpeed)
                     + 0.5 * cos(worldBase.x * 1.45 - worldBase.z * 1.2 + uTime * uWaterSpeed * 1.35);
          transformed.y += wave * uWaterAmp * vAnimWeight - 0.08 * vAnimWeight;
        } else if (aAnimKind > 1.5 && uFoliageAmp > 0.0001) {
          vec4 worldBase = modelMatrix * vec4(transformed, 1.0);
          float sway = sin(worldBase.x * 0.9 + worldBase.y * 1.4 + worldBase.z * 0.7 + uTime * uFoliageSpeed);
          transformed.x += sway * uFoliageAmp * vAnimWeight;
          transformed.z += cos(worldBase.z * 0.85 + worldBase.y * 1.2 + worldBase.x * 0.6 + uTime * uFoliageSpeed * 0.9) * uFoliageAmp * 0.7 * vAnimWeight;
        }
        vWorldPosAnim = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uWaterSpeed;
        uniform float uEnableWaterEffects;
        uniform vec3 uSunDirection;
        uniform vec3 uSunColor;
        uniform vec3 uSkyHorizonColor;
        uniform vec3 uSkyZenithColor;
        varying float vAnimKind;
        varying float vAnimWeight;
        varying vec3 vWorldPosAnim;
        `
      )
      .replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        if (uEnableWaterEffects > 0.5 && vAnimKind > 0.5 && vAnimKind < 1.5 && vAnimWeight > 0.0001) {
          vec3 viewDirW = normalize(cameraPosition - vWorldPosAnim);
          float r1 = sin(vWorldPosAnim.x * 2.1 + vWorldPosAnim.z * 1.3 + uTime * uWaterSpeed * 1.45);
          float r2 = cos(vWorldPosAnim.z * 2.4 - vWorldPosAnim.x * 1.7 + uTime * uWaterSpeed * 1.25);
          vec3 waterN = normalize(vec3(r1 * 0.09 * vAnimWeight, 1.0, r2 * 0.09 * vAnimWeight));

          // Reflexo Fresnel do ceu dinamico (dia, por do sol ou noite)
          float fresnel = pow(1.0 - max(dot(viewDirW, waterN), 0.0), 3.0);
          vec3 skyRefl = mix(uSkyZenithColor, uSkyHorizonColor, clamp(fresnel * 1.15, 0.0, 1.0));

          // Brilho especular do Sol / Lua nas ondas
          vec3 lightDir = normalize(uSunDirection);
          vec3 halfVec = normalize(lightDir + viewDirW);
          float spec = pow(max(dot(waterN, halfVec), 0.0), 56.0) * 0.95;

          // Causticas sutis na superficie
          float caustic = smoothstep(0.62, 0.95, sin(vWorldPosAnim.x * 3.4 + vWorldPosAnim.z * 2.9 - uTime * uWaterSpeed * 1.9) * 0.5 + 0.5);

          vec3 deepWater = mix(gl_FragColor.rgb * vec3(0.75, 0.92, 1.05), skyRefl, clamp(fresnel * 0.68, 0.0, 0.72));
          gl_FragColor.rgb = deepWater + uSunColor * spec * vAnimWeight + vec3(0.10, 0.18, 0.24) * caustic * 0.28 * vAnimWeight;
          gl_FragColor.a = clamp(mix(0.68, 0.94, fresnel), 0.62, 0.95);
        }
        #include <dithering_fragment>
        `
      );
  };
  material.needsUpdate = true;
}
