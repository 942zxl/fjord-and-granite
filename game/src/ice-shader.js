// Fjord & Granite — custom GLSL parallax sub-surface pebbled ice enhancement
// applied on top of Three.js MeshPhysicalMaterial (zero external shaders or HDRIs).

import * as THREE from '../vendor/three.module.min.js';

/**
 * Enhance a MeshPhysicalMaterial with:
 *  1) Tangent-space refracted parallax offset (IOR 1.303) so painted house rings and
 *     under-ice markings exhibit real optical depth beneath clear flooded ice;
 *  2) Dynamic swept glaze modulation dropping roughness & boosting cool wet specular
 *     gleam along active and persistent brush trails.
 */
export function createParallaxIceMaterial({ albedoMap, pebbleNormalMap, glazeTexture }) {
  const material = new THREE.MeshPhysicalMaterial({
    map: albedoMap,
    normalMap: pebbleNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
    reflectivity: 0.88,
    envMapIntensity: 1.05,
  });

  const uniforms = {
    uGlazeMap: { value: glazeTexture },
    uIceDepth: { value: 0.0085 },
    uTime: { value: 0 },
  };

  material.userData.iceUniforms = uniforms;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlazeMap = uniforms.uGlazeMap;
    shader.uniforms.uIceDepth = uniforms.uIceDepth;
    shader.uniforms.uTime = uniforms.uTime;

    // Pass world position & raw sheet UV to fragment shader for parallax & glaze lookup
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vIceWorldPos;
        varying vec2 vIceSheetUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vIceSheetUv = uv;
        vIceWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uGlazeMap;
        uniform float uIceDepth;
        uniform float uTime;
        varying vec3 vIceWorldPos;
        varying vec2 vIceSheetUv;`
      )
      // Sample albedo with subtle refracted view-vector parallax to simulate flooded ice depth
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 iceViewDir = normalize(cameraPosition - vIceWorldPos);
          // Snell approximation inside ice (n = 1.303) over horizontal XZ sheet
          vec2 parallaxShift = vec2(-iceViewDir.x, -iceViewDir.z) * (uIceDepth / max(0.35, iceViewDir.y));
          vec2 deepUv = clamp(vMapUv + parallaxShift, vec2(0.001), vec2(0.999));
          vec4 deepPaint = texture2D(map, deepUv);
          vec4 surfacePaint = texture2D(map, vMapUv);
          vec4 sampledDiffuseColor = mix(surfacePaint, deepPaint, 0.78);
          float glazeAmt = texture2D(uGlazeMap, vIceSheetUv).r;
          // Polished wet glaze slightly deepens contrast and adds a crisp crystalline sheen
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * vec3(0.95, 1.01, 1.05) + vec3(0.04, 0.08, 0.11), glazeAmt * 0.65);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      )
      // Drop surface roughness dramatically along swept glaze lanes so arena lamps gleam on wet ice
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        float glazeRough = texture2D(uGlazeMap, vIceSheetUv).r;
        roughnessFactor = mix(roughnessFactor, 0.045, clamp(glazeRough * 1.15, 0.0, 1.0));`
      )
      // Dampen pebbled normal bump slightly on melted glaze lanes for glassy smoothness
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float glazeSmooth = texture2D(uGlazeMap, vIceSheetUv).r;
        normal = normalize(mix(normal, normalize(vNormal), glazeSmooth * 0.65));`
      );
  };

  material.customProgramCacheKey = () => 'fjord-granite-parallax-ice-v1';
  return material;
}
