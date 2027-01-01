// Fjord & Granite — Nordic Pavilion architecture, volumetric brass lantern shafts,
// frosted fjord window vistas, and Svalbard Aurora Tarn GLSL Northern Lights & GPU snow.

import * as THREE from '../vendor/three.module.min.js';
import { SHEET } from './config.js';

/** Additive fresnel-faded volumetric spotlight cone shader (inspired by John Chapman / threejs-volumetric-spotlight). */
function createVolumetricBeamMaterial(hexColor, opacity = 0.14) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.75);
        float vertical = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
        float mote = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 0.9 + vUv.x * 12.0);
        float alpha = edge * vertical * mote * uOpacity;
        gl_FragColor = vec4(uColor * alpha * 1.45, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Procedural undulating GLSL Aurora Borealis curtain shader for Svalbard Tarn night sky & ice reflections. */
function createAuroraCurtainMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.35 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(uv.x * 9.0 + uTime * 0.55) * 0.55 + cos(uv.x * 17.0 - uTime * 0.35) * 0.28;
        p.z += wave * (0.25 + uv.y * 0.85);
        p.y += sin(uv.x * 6.0 + uTime * 0.4) * 0.22;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float xWave = vUv.x * 6.5 + sin(vUv.y * 2.4 + uTime * 0.3) * 0.45;
        float ray1 = noise(vec2(xWave * 3.8 + uTime * 0.14, vUv.y * 1.4));
        float ray2 = noise(vec2(xWave * 9.2 - uTime * 0.22, vUv.y * 2.2));
        float ribbons = smoothstep(0.28, 0.84, ray1 * 0.65 + ray2 * 0.55);

        float vMask = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
        float hMask = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

        vec3 emerald = vec3(0.16, 0.96, 0.64);
        vec3 cyan = vec3(0.20, 0.78, 0.98);
        vec3 violet = vec3(0.58, 0.32, 0.96);

        vec3 col = mix(emerald, cyan, smoothstep(0.12, 0.55, vUv.y));
        col = mix(col, violet, smoothstep(0.48, 0.92, vUv.y));

        float alpha = ribbons * vMask * hMask * 0.86;
        gl_FragColor = vec4(col * uIntensity * alpha * 1.35, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Paint a panoramic twilight Nordic fjord mountain & aurora window vista for the Pavilion glass wall. */
function createFjordWindowVistaTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d');

  // Deep Scandinavian blue-hour twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0.0, '#0b1829');
  sky.addColorStop(0.42, '#16314c');
  sky.addColorStop(0.76, '#2b4d68');
  sky.addColorStop(1.0, '#445e72');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 384);

  // Soft aurora veil glowing across the fjord twilight
  for (let i = 0; i < 4; i++) {
    const gx = 160 + i * 240;
    const rg = ctx.createRadialGradient(gx, 95, 10, gx, 110, 210);
    rg.addColorStop(0, i % 2 === 0 ? 'rgba(66, 224, 178, 0.36)' : 'rgba(104, 176, 245, 0.28)');
    rg.addColorStop(0.55, 'rgba(62, 148, 210, 0.12)');
    rg.addColorStop(1, 'rgba(18, 40, 62, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(gx - 220, 0, 440, 280);
  }

  // Crisp stars in upper twilight sky
  ctx.fillStyle = 'rgba(240, 248, 255, 0.72)';
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 197.3) % 1024);
    const sy = ((i * 67.1) % 160);
    ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.3, i % 3 === 0 ? 2 : 1.3);
  }

  // Distant snowy alpine ridge silhouettes
  ctx.beginPath();
  ctx.moveTo(0, 384);
  const peaks = [
    [0, 250], [95, 178], [190, 228], [310, 142], [430, 214], [545, 152],
    [665, 224], [790, 136], [910, 206], [1024, 168], [1024, 384],
  ];
  for (const [px, py] of peaks) ctx.lineTo(px, py);
  ctx.closePath();
  const mt = ctx.createLinearGradient(0, 136, 0, 384);
  mt.addColorStop(0, '#c8dfee');
  mt.addColorStop(0.32, '#5a7892');
  mt.addColorStop(1, '#1a2d3f');
  ctx.fillStyle = mt;
  ctx.fillRect(0, 0, 0, 0);
  ctx.fill();

  // Painterly multi-tier snow-dusted Nordic conifer forest (organic layered silhouettes, zero sawtooth!)
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer === 0 ? '#1b3449' : '#0f1f2e';
    const baseY = 384;
    const step = layer === 0 ? 44 : 34;
    for (let x = layer * 18; x < 1040; x += step) {
      const jitter = Math.sin(x * 0.13 + layer * 2.1) * 10;
      const cx = x + jitter;
      const totalH = (layer === 0 ? 86 : 56) + (Math.sin(x * 0.07 + layer) * 0.5 + 0.5) * 44;
      for (let tier = 0; tier < 3; tier++) {
        const ty = baseY - totalH * (0.35 + tier * 0.30);
        const tw = (22 - tier * 5.2) * (layer === 0 ? 1.1 : 0.95);
        const th = totalH * 0.42;
        ctx.beginPath();
        ctx.moveTo(cx, ty - th * 0.5);
        ctx.quadraticCurveTo(cx + tw * 0.55, ty + th * 0.15, cx + tw, ty + th * 0.5);
        ctx.lineTo(cx - tw, ty + th * 0.5);
        ctx.quadraticCurveTo(cx - tw * 0.55, ty + th * 0.15, cx, ty - th * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Subtle frosted glass condensation shimmer along lower sill
  const frost = ctx.createLinearGradient(0, 290, 0, 384);
  frost.addColorStop(0, 'rgba(218, 238, 250, 0)');
  frost.addColorStop(1, 'rgba(218, 238, 250, 0.28)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 290, 1024, 94);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Build a stylized snow-dusted Nordic spruce tree for Svalbard frozen tarn shoreline. */
function createSnowySpruceTree(pineMat, snowMat, trunkMat, scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.55, 7), trunkMat);
  trunk.position.y = 0.27;
  g.add(trunk);

  const tiers = [
    { y: 0.85, r: 0.62, h: 0.95 },
    { y: 1.48, r: 0.48, h: 0.82 },
    { y: 2.02, r: 0.34, h: 0.72 },
  ];
  for (const t of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), pineMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    g.add(cone);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.76, t.h * 0.48, 8), snowMat);
    cap.position.y = t.y + t.h * 0.26;
    g.add(cap);
  }
  g.scale.setScalar(scale);
  return g;
}

/** GPU-animated falling snowfall particle system (vertex-shader wrapping, zero CPU loop). */
function createGpuSnowSystem() {
  const count = 420;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 18 + 1.2;
    positions[i * 3 + 1] = Math.random() * 8.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 11.5;
    seeds[i * 3] = Math.random() * 10.0;
    seeds[i * 3 + 1] = 0.55 + Math.random() * 0.75;
    seeds[i * 3 + 2] = 0.7 + Math.random() * 0.9;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTime * aSeed.y * 0.72, 8.5);
        p.x += sin(uTime * 0.8 + aSeed.x) * 0.28;
        p.z += cos(uTime * 0.65 + aSeed.x * 1.4) * 0.24;
        vAlpha = smoothstep(0.0, 0.9, p.y) * smoothstep(8.5, 6.8, p.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((24.0 * aSeed.z) / max(1.0, -mv.z), 2.2, 7.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(0.90, 0.96, 1.0, soft * vAlpha * 0.86);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return { pts, mat };
}

/**
 * Manages venue-specific architectural storytelling:
 *  - Fjord Cedar Pavilion / Oslo Royal Hall: timber rafters, stone pilasters, panoramic fjord
 *    twilight glass windows, wooden club gallery benches, brass lanterns & volumetric light shafts;
 *  - Svalbard Aurora Tarn: outdoor frozen shoreline snowbanks, snowy Nordic spruces, warm brass
 *    snow-lanterns, undulating GLSL Aurora Borealis curtains & GPU falling snow.
 */
export class VenueAtmosphere {
  constructor(scene, cedarMat, darkTimberMat, brassMat) {
    this.pavilionGroup = new THREE.Group();
    this.svalbardGroup = new THREE.Group();
    this.volumetricMats = [];
    this.auroraMats = [];

    scene.add(this.pavilionGroup);
    scene.add(this.svalbardGroup);

    this.buildPavilionWorld(cedarMat, darkTimberMat, brassMat);
    this.buildSvalbardWorld(darkTimberMat, brassMat);
    this.setVenue('fjord');
  }

  buildPavilionWorld(cedarMat, darkTimberMat, brassMat) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3836, roughness: 0.88, metalness: 0.05 });
    const vistaTex = createFjordWindowVistaTexture();
    const vistaMat = new THREE.MeshBasicMaterial({ map: vistaTex });
    const warmBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.78, 0.98) });

    // North panoramic frosted fjord glass wall (z = -3.95, clearly visible in 60° overhead & 42° delivery!)
    const northVista = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 3.8), vistaMat);
    northVista.position.set(0.1, 2.35, -4.12);
    this.pavilionGroup.add(northVista);

    // Warm lower cedar wainscoting & brass windowsill along north gallery
    const northWainscot = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.72, 0.24), cedarMat);
    northWainscot.position.set(0.1, 0.34, -4.0);
    northWainscot.receiveShadow = true;
    this.pavilionGroup.add(northWainscot);

    const northSill = new THREE.Mesh(new THREE.BoxGeometry(17.7, 0.07, 0.34), brassMat);
    northSill.position.set(0.1, 0.72, -3.96);
    this.pavilionGroup.add(northSill);

    // Dark timber & stone pilasters framing the panoramic fjord glass bays
    for (const px of [-6.8, -3.4, 0.0, 3.4, 6.8]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.3, 0.36), darkTimberMat);
      pilaster.position.set(px, 2.1, -3.92);
      pilaster.castShadow = true;
      this.pavilionGroup.add(pilaster);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.76, 0.44), stoneMat);
      plinth.position.set(px, 0.36, -3.92);
      this.pavilionGroup.add(plinth);
    }

    // Horizontal upper glass mullion & warm cedar frieze beam
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.28, 0.42), darkTimberMat);
    topBeam.position.set(0.1, 4.18, -3.90);
    this.pavilionGroup.add(topBeam);

    // East far-end timber gallery wall behind backline (with panoramic alpine window bay!)
    const eastWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 8.6), cedarMat);
    eastWainscot.position.set(SHEET.maxX + 1.05, 0.48, 0);
    eastWainscot.receiveShadow = true;
    this.pavilionGroup.add(eastWainscot);

    const eastVista = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 3.1), vistaMat);
    eastVista.rotation.y = -Math.PI * 0.5;
    eastVista.position.set(SHEET.maxX + 1.12, 2.55, 0);
    this.pavilionGroup.add(eastVista);

    for (const ez of [-3.6, -1.2, 1.2, 3.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.2, 0.28), darkTimberMat);
      post.position.set(SHEET.maxX + 1.0, 2.05, ez);
      this.pavilionGroup.add(post);
    }
    const eastSill = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 8.7), brassMat);
    eastSill.position.set(SHEET.maxX + 1.0, 1.02, 0);
    this.pavilionGroup.add(eastSill);

    // Warm Scandinavian cedar spectator benches along north gallery deck
    const blanketMat = new THREE.MeshStandardMaterial({ color: 0x9c282b, roughness: 0.9 });
    for (const bx of [-1.7, 1.7, 5.1]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.44), cedarMat);
      bench.position.set(bx, 0.36, -3.45);
      bench.castShadow = true;
      this.pavilionGroup.add(bench);
      for (const legOff of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.38), darkTimberMat);
        leg.position.set(bx + legOff, 0.18, -3.45);
        this.pavilionGroup.add(leg);
      }
      if (bx > 0) {
        const throwBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.095, 0.47), blanketMat);
        throwBlanket.position.set(bx + 0.35, 0.365, -3.45);
        this.pavilionGroup.add(throwBlanket);
      }
    }

    // Hanging Scandinavian brass pendant lanterns along north & east gallery + soft volumetric light shafts!
    const lanternSpots = [
      [-4.8, 2.35, -3.25], [-1.6, 2.35, -3.25], [1.6, 2.35, -3.25], [4.8, 2.35, -3.25],
      [SHEET.maxX + 0.65, 2.45, -1.65], [SHEET.maxX + 0.65, 2.45, 0.0], [SHEET.maxX + 0.65, 2.45, 1.65],
    ];
    for (const [lx, ly, lz] of lanternSpots) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 6), darkTimberMat);
      cord.position.set(lx, ly + 0.62, lz);
      this.pavilionGroup.add(cord);

      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 16, 1, true), brassMat);
      shade.position.set(lx, ly + 0.02, lz);
      this.pavilionGroup.add(shade);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), warmBulbMat);
      bulb.position.set(lx, ly - 0.06, lz);
      this.pavilionGroup.add(bulb);

      // Gentle volumetric downward light shaft descending cleanly onto gallery & ice rim
      const beamMat = createVolumetricBeamMaterial(0xffd699, 0.11);
      this.volumetricMats.push(beamMat);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.05, ly - 0.05, 18, 1, true), beamMat);
      beam.position.set(lx, (ly - 0.05) * 0.5, lz);
      this.pavilionGroup.add(beam);
    }
  }

  buildSvalbardWorld(darkTimberMat, brassMat) {
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xd6e6f5, roughness: 0.86, metalness: 0.02 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x15303e, roughness: 0.88 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2b2019, roughness: 0.9 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.85, 0.95) });

    // Sculpted snowdrifts bordering the frozen fjord tarn on north, south & east shores
    const bankConfigs = [
      { x: 0.0, z: -3.55, sx: 17.5, sy: 0.72, sz: 2.1 },
      { x: 0.0, z: 3.65, sx: 17.5, sy: 0.68, sz: 2.1 },
      { x: SHEET.maxX + 1.55, z: 0.0, sx: 2.6, sy: 0.88, sz: 9.2 },
    ];
    for (const b of bankConfigs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 14), snowMat);
      m.scale.set(b.sx, b.sy, b.sz);
      m.position.set(b.x, 0.05, b.z);
      m.receiveShadow = true;
      this.svalbardGroup.add(m);
    }

    // Snow-laden Nordic pine forest framing the frozen tarn backdrop (dramatic silhouette in 3-takeout!)
    const treePlacements = [
      [6.9, -2.95, 1.15], [7.8, -2.15, 1.32], [8.3, -0.85, 1.18], [8.2, 0.65, 1.28],
      [7.6, 1.95, 1.12], [6.8, 3.05, 1.05], [5.1, -3.55, 1.22], [3.3, -3.65, 1.08],
      [1.4, -3.55, 1.26], [-0.9, -3.60, 1.12], [-3.2, -3.55, 1.20], [5.4, 3.65, 1.02],
    ];
    for (const [tx, tz, sc] of treePlacements) {
      const tree = createSnowySpruceTree(pineMat, snowMat, trunkMat, sc);
      tree.position.set(tx, 0.02, tz);
      tree.rotation.y = tx * 1.7 + tz;
      this.svalbardGroup.add(tree);
    }

    // Warm glowing glass snow-lanterns with brass ribs lining the far/north frozen fjord rim!
    const glassGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.7, 1.88, 0.88) });
    const lanternCoords = [
      [1.8, -2.85], [4.4, -2.85], [6.65, -1.75], [6.85, 0.0], [6.65, 1.75], [0.2, -2.85],
    ];
    for (const [lx, lz] of lanternCoords) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.92, 8), darkTimberMat);
      post.position.set(lx, 0.44, lz);
      this.svalbardGroup.add(post);

      // Glowing warm amber lantern glass core (catches HDR bloom & reflects warm gold on blue glacier ice!)
      const glassCore = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.076, 0.24, 6), glassGlowMat);
      glassCore.position.set(lx, 1.00, lz);
      this.svalbardGroup.add(glassCore);

      // Four delicate brass corner mullions framing the glowing lantern pane
      for (let r = 0; r < 4; r++) {
        const a = (r * Math.PI) / 2 + Math.PI / 4;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.26, 0.018), brassMat);
        rib.position.set(lx + Math.cos(a) * 0.092, 1.00, lz + Math.sin(a) * 0.092);
        this.svalbardGroup.add(rib);
      }

      const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.04, 6), brassMat);
      baseCollar.position.set(lx, 0.88, lz);
      this.svalbardGroup.add(baseCollar);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.15, 6), brassMat);
      cap.position.set(lx, 1.19, lz);
      this.svalbardGroup.add(cap);

      const beamMat = createVolumetricBeamMaterial(0xffca7a, 0.14);
      this.volumetricMats.push(beamMat);
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.72, 1.0, 14, 1, true), beamMat);
      halo.position.set(lx, 0.50, lz);
      this.svalbardGroup.add(halo);
    }

    // Layered GLSL Aurora Borealis ribbons arcing dramatically over the frozen tarn sky & reflecting in dark ice!
    const auroraDefs = [
      { pos: [7.6, 2.65, -2.1], rotY: -Math.PI * 0.34, w: 15.5, h: 4.4 },
      { pos: [4.2, 2.85, -4.8], rotY: -0.18, w: 17.0, h: 4.6 },
      { pos: [8.4, 2.55, 1.6],  rotY: -Math.PI * 0.54, w: 13.5, h: 4.2 },
    ];
    for (const def of auroraDefs) {
      const mat = createAuroraCurtainMaterial();
      this.auroraMats.push(mat);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(def.w, def.h, 36, 12), mat);
      mesh.position.set(def.pos[0], def.pos[1], def.pos[2]);
      mesh.rotation.y = def.rotY;
      this.svalbardGroup.add(mesh);
    }

    // GPU-animated drifting Arctic snow particles
    this.snowSystem = createGpuSnowSystem();
    this.svalbardGroup.add(this.snowSystem.pts);
  }

  /** Switch active atmospheric architecture between indoor Nordic Pavilion and Svalbard Aurora Tarn. */
  setVenue(rinkId) {
    const isSvalbard = rinkId === 'svalbard';
    this.pavilionGroup.visible = !isSvalbard;
    this.svalbardGroup.visible = isSvalbard;
  }

  update(elapsed) {
    for (const m of this.volumetricMats) m.uniforms.uTime.value = elapsed;
    for (const m of this.auroraMats) m.uniforms.uTime.value = elapsed;
    if (this.snowSystem) this.snowSystem.mat.uniforms.uTime.value = elapsed;
  }
}
