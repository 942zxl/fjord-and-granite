// Fjord & Granite — multi-layer subsurface parallax glacial ice shader with micro-crystal
// glitter sparkles, real-time roughness-modulated planar mirror reflections & wet glaze contrast.

import * as THREE from '../vendor/three.module.min.js';

/**
 * Enhance MeshPhysicalMaterial with:
 *  1) 3-depth refracted parallax (IOR 1.303): under-ice painted rings + multi-layer frozen
 *     fissures & suspended glacial micro-bubbles (inspired by danielpokladek-shaders/cracked-ice);
 *  2) High-frequency view-dependent ice-crystal micro-glitter sparkles across un-swept pebble;
 *  3) Real-time planar reflection lookup (uReflectMap + uReflectMatrix) tightening from frosted
 *     pebbled blur to sharp wet-mirror clarity inside swept glaze lanes, reflecting stones,
 *     articulated curlers, brass lanterns & Svalbard Aurora Borealis curtains.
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
    normalScale: new THREE.Vector2(0.095, 0.095),
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.68,
    clearcoatRoughness: 0.25,
    reflectivity: 0.85,
    envMapIntensity: 0.88,
  });

  const uniforms = {
    uGlazeMap: { value: glazeTexture },
    uReflectMap: { value: reflectTexture },
    uReflectMatrix: { value: reflectMatrix },
    uReflectStrength: { value: 0.36 },
    uGlitterStrength: { value: 0.26 },
    uIsGlacial: { value: 0.0 },
    uIceDepth: { value: 0.014 },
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
        uniform float uGlitterStrength;
        uniform float uIsGlacial;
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
        // 3-layer subsurface parallax cracks & suspended air bubbles beneath clearcoat
        float sampleDeepParallaxCracks(vec2 worldXZ, vec2 shift) {
          float acc = 0.0;
          // Layer 1: shallow trapped micro-bubbles
          vec2 p1 = worldXZ * 6.4 + shift * 18.0;
          acc += smoothstep(0.86, 0.97, iceNoise(p1)) * 0.22;
          // Layer 2: mid-depth fine glacial pressure veins
          vec2 p2 = worldXZ * 2.1 + shift * 34.0;
          float n2 = abs(iceNoise(p2) - 0.5);
          acc += smoothstep(0.042, 0.004, n2) * 0.28;
          // Layer 3: deep glacial fracture threads
          vec2 p3 = worldXZ * 1.15 + shift * 58.0 + vec2(4.7, 2.3);
          float n3 = abs(iceNoise(p3) - 0.5);
          acc += smoothstep(0.032, 0.003, n3) * 0.24;
          return acc;
        }
        vec3 sampleBlurredPlanarReflection(vec4 projCoord, float glazeAmt, vec2 pebbleDistort) {
          vec2 rUv = projCoord.xy / max(projCoord.w, 0.0001);
          rUv += pebbleDistort * mix(0.0042, 0.0006, glazeAmt);
          rUv = clamp(rUv, vec2(0.003), vec2(0.997));
          float blurR = mix(0.0072, 0.0011, glazeAmt);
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
          vec4 sampledDiffuseColor = mix(surfacePaint, deepPaint, 0.78);

          // Multi-layer deep subsurface glacial veins & suspended frost bubbles
          float subVeins = sampleDeepParallaxCracks(vIceWorldPos.xz, pShift);
          vec3 veinTint = mix(vec3(0.76, 0.88, 0.96), vec3(0.55, 0.86, 1.0), uIsGlacial);
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, veinTint, subVeins * mix(0.26, 0.52, uIsGlacial));

          // Wet swept glaze film adds genuine slick darkened-glass contrast (NO neon cyan!)
          float glazeAmt = texture2D(uGlazeMap, vIceSheetUv).r;
          vec3 wetIndoor = sampledDiffuseColor.rgb * vec3(0.84, 0.90, 0.95);
          vec3 wetGlacial = sampledDiffuseColor.rgb * vec3(0.86, 0.98, 1.08) + vec3(0.02, 0.06, 0.10);
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, mix(wetIndoor, wetGlacial, uIsGlacial), glazeAmt * 0.54);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        float glazeRough = texture2D(uGlazeMap, vIceSheetUv).r;
        roughnessFactor = mix(roughnessFactor, 0.04, clamp(glazeRough * 1.15, 0.0, 1.0));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float glazeSmooth = texture2D(uGlazeMap, vIceSheetUv).r;
        normal = normalize(mix(normal, normalize(vNormal), glazeSmooth * 0.78));`
      )
      .replace(
        '#include <dithering_fragment>',
        `float gRefl = texture2D(uGlazeMap, vIceSheetUv).r;
        vec3 vDir = normalize(cameraPosition - vIceWorldPos);
        float fresnel = pow(1.0 - max(0.0, vDir.y), 2.2);
        vec2 microDistort = vec2(iceNoise(vIceWorldPos.xz * 26.0) - 0.5, iceNoise(vIceWorldPos.xz * 26.0 + 7.3) - 0.5);
        vec3 planarRefl = sampleBlurredPlanarReflection(vReflectCoord, gRefl, microDistort);

        // View-dependent ice crystal micro-glitter sparkles (stronger on un-swept pebble)
        vec2 flakeCell = floor(vIceWorldPos.xz * 34.0);
        float flakeSeed = iceHash(flakeCell);
        vec3 flakeN = normalize(vec3((flakeSeed - 0.5) * 0.45, 1.0, (iceHash(flakeCell + 19.3) - 0.5) * 0.45));
        vec3 keyL = normalize(vec3(-0.22, 0.88, 0.42));
        float sparkle = pow(max(dot(normalize(vDir + keyL), flakeN), 0.0), 115.0) * step(0.91, flakeSeed);
        gl_FragColor.rgb += vec3(0.88, 0.96, 1.0) * sparkle * uGlitterStrength * (1.0 - gRefl * 0.65);

        // Real-time planar mirror reflections: vividly mirrors curlers, stones, lanterns & aurora!
        float reflWeight = uReflectStrength * (0.26 + 0.58 * fresnel + 0.62 * gRefl);
        vec3 blendedRefl = mix(max(planarRefl, gl_FragColor.rgb * 0.58), planarRefl * 1.18 + gl_FragColor.rgb * 0.42, uIsGlacial);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, blendedRefl, clamp(reflWeight, 0.0, mix(0.64, 0.78, uIsGlacial)));
        #include <dithering_fragment>`
      );
  };

  material.customProgramCacheKey = () => 'fjord-granite-glacial-optics-v3';
  return material;
}
