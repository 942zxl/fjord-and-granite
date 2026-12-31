// Fjord & Granite — multi-layer subsurface parallax pebbled ice shader with real-time
// roughness-modulated planar mirror reflections and glaze-sharpened wet sheen.

import * as THREE from '../vendor/three.module.min.js';

/**
 * Enhance MeshPhysicalMaterial with:
 *  1) 3-layer refracted parallax (IOR 1.303): under-ice painted house rings + deeper
 *     procedural frozen internal fissures & suspended glacial micro-bubbles;
 *  2) Real-time planar reflection lookup (uReflectMap + uReflectMatrix) using a 5-tap
 *     rotated blur disk that tightens from soft frosted blur on pebbled ice to crisp
 *     wet mirror clarity inside swept glaze lanes;
 *  3) Dynamic roughness & clearcoat modulation along brushed glaze paths.
 */
export function createParallaxIceMaterial({
  albedoMap,
  pebbleNormalMap,
  glazeTexture,
  reflectTexture,
  reflectMatrix,
}) {
  const material = new THREE.MeshPhysicalMaterial({
    map: albedoMap,
    normalMap: pebbleNormalMap,
    normalScale: new THREE.Vector2(0.30, 0.30),
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.95,
    clearcoatRoughness: 0.13,
    reflectivity: 0.92,
    envMapIntensity: 1.08,
  });

  const uniforms = {
    uGlazeMap: { value: glazeTexture },
    uReflectMap: { value: reflectTexture },
    uReflectMatrix: { value: reflectMatrix },
    uReflectStrength: { value: 0.34 },
    uIceDepth: { value: 0.011 },
    uTime: { value: 0 },
  };
  material.userData.iceUniforms = uniforms;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uReflectMatrix;
        varying vec3 vIceWorldPos;
        varying vec2 vIceSheetUv;
        varying vec4 vReflectCoord;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vIceSheetUv = uv;
        vec4 iceWorld4 = modelMatrix * vec4(transformed, 1.0);
        vIceWorldPos = iceWorld4.xyz;
        vReflectCoord = uReflectMatrix * iceWorld4;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uGlazeMap;
        uniform sampler2D uReflectMap;
        uniform float uReflectStrength;
        uniform float uIceDepth;
        uniform float uTime;
        varying vec3 vIceWorldPos;
        varying vec2 vIceSheetUv;
        varying vec4 vReflectCoord;

        float iceHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float iceNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(iceHash(i), iceHash(i + vec2(1.0, 0.0)), u.x),
            mix(iceHash(i + vec2(0.0, 1.0)), iceHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        // Procedural subsurface glacial micro-veins & suspended bubbles at deeper parallax layer
        float sampleSubsurfaceVeins(vec2 worldXZ, vec2 shift) {
          vec2 p1 = worldXZ * 1.65 + shift * 22.0;
          float n1 = abs(iceNoise(p1) - 0.5);
          float vein = smoothstep(0.048, 0.004, n1) * 0.24;
          vec2 p2 = worldXZ * 5.2 + shift * 38.0;
          float bubble = smoothstep(0.84, 0.96, iceNoise(p2)) * 0.16;
          return vein + bubble;
        }
        vec3 sampleBlurredPlanarReflection(vec4 projCoord, float glazeAmt, vec2 pebbleDistort) {
          vec2 rUv = projCoord.xy / max(projCoord.w, 0.0001);
          rUv += pebbleDistort * mix(0.0055, 0.0008, glazeAmt);
          rUv = clamp(rUv, vec2(0.003), vec2(0.997));
          float blurR = mix(0.0075, 0.0014, glazeAmt);
          vec3 acc = texture2D(uReflectMap, rUv).rgb * 0.36;
          acc += texture2D(uReflectMap, clamp(rUv + vec2(blurR, 0.0), vec2(0.002), vec2(0.998))).rgb * 0.16;
          acc += texture2D(uReflectMap, clamp(rUv - vec2(blurR, 0.0), vec2(0.002), vec2(0.998))).rgb * 0.16;
          acc += texture2D(uReflectMap, clamp(rUv + vec2(0.0, blurR), vec2(0.002), vec2(0.998))).rgb * 0.16;
          acc += texture2D(uReflectMap, clamp(rUv - vec2(0.0, blurR), vec2(0.002), vec2(0.998))).rgb * 0.16;
          return acc;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 iceViewDir = normalize(cameraPosition - vIceWorldPos);
          vec2 pShift = vec2(-iceViewDir.x, -iceViewDir.z) * (uIceDepth / max(0.32, iceViewDir.y));
          vec2 deepUv = clamp(vMapUv + pShift, vec2(0.001), vec2(0.999));
          vec4 deepPaint = texture2D(map, deepUv);
          vec4 surfacePaint = texture2D(map, vMapUv);
          vec4 sampledDiffuseColor = mix(surfacePaint, deepPaint, 0.80);

          // Subtle internal subsurface ice veins & suspended bubbles beneath clearcoat
          float subVeins = sampleSubsurfaceVeins(vIceWorldPos.xz, pShift);
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.84, 0.94, 1.0), subVeins * 0.35);

          // Wet swept glaze film adds cool wet contrast & crystalline sheen
          float glazeAmt = texture2D(uGlazeMap, vIceSheetUv).r;
          vec3 wetTint = sampledDiffuseColor.rgb * vec3(0.90, 0.98, 1.04) + vec3(0.03, 0.09, 0.14);
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, wetTint, glazeAmt * 0.62);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        float glazeRough = texture2D(uGlazeMap, vIceSheetUv).r;
        roughnessFactor = mix(roughnessFactor, 0.035, clamp(glazeRough * 1.18, 0.0, 1.0));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float glazeSmooth = texture2D(uGlazeMap, vIceSheetUv).r;
        normal = normalize(mix(normal, normalize(vNormal), glazeSmooth * 0.72));`
      )
      .replace(
        '#include <dithering_fragment>',
        `float gRefl = texture2D(uGlazeMap, vIceSheetUv).r;
        vec3 vDir = normalize(cameraPosition - vIceWorldPos);
        float fresnel = pow(1.0 - max(0.0, vDir.y), 2.4);
        vec2 microDistort = vec2(iceNoise(vIceWorldPos.xz * 22.0) - 0.5, iceNoise(vIceWorldPos.xz * 22.0 + 7.3) - 0.5);
        vec3 planarRefl = sampleBlurredPlanarReflection(vReflectCoord, gRefl, microDistort);
        // Stronger mirror presence at grazing close-up angles and inside wet swept glaze channels!
        float reflWeight = uReflectStrength * (0.28 + 0.55 * fresnel + 0.58 * gRefl);
        // Only reflect bright & colored objects cleanly over the milky ice without darkening it excessively
        gl_FragColor.rgb = mix(gl_FragColor.rgb, max(planarRefl, gl_FragColor.rgb * 0.62), clamp(reflWeight, 0.0, 0.68));
        #include <dithering_fragment>`
      );
  };

  material.customProgramCacheKey = () => 'fjord-granite-subsurface-reflect-ice-v2';
  return material;
}
