// Fjord & Granite — Three.js 3D PBR Nordic Curling scene with articulated 3D curlers,
// pavilion volumetric lanterns & Svalbard GLSL Aurora Tarn, real-time planar ice reflections,
// dual curved aim ribbons, 3D faceted ice shards, feathered scrape wakes & 4-angle camera rig.

import * as THREE from '../vendor/three.module.min.js';
import { VenueAtmosphere } from './atmosphere.js';
import { SHEET, STONE, TEAMS } from './config.js';
import { CurlingCrewController } from './curlers.js';
import { PlanarIceReflector } from './ice-reflector.js';
import { createParallaxIceMaterial } from './ice-shader.js';
import {
  createCedarBoardTexture,
  createGalleryFloorTexture,
  createGraniteTextureSet,
  createIceSheetAlbedo,
  createPebbleNormalMap,
  LiveGlazeSurface,
} from './ice-textures.js';
import { CinematicPostPipeline } from './post-fx.js';
import { getRinkPreset } from './rink-presets.js';

/** Asset-free procedural Nordic radiance environment for crisp granite & brass IBL. */
function buildPavilionEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1e252e);
  envScene.add(new THREE.Mesh(
    new THREE.BoxGeometry(28, 12, 18),
    new THREE.MeshBasicMaterial({ color: 0x32261e, side: THREE.BackSide })
  ));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), new THREE.MeshBasicMaterial({ color: 0xc2d8e8 }));
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.y = -4;
  envScene.add(floor);

  const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.05, 1.45) });
  const coolMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 2.1, 2.8) });
  for (const lx of [-8, -2.5, 3.0, 8.2]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.85), warmMat);
    lamp.position.set(lx, 5.6, 0);
    lamp.rotation.x = Math.PI * 0.5;
    envScene.add(lamp);
  }
  for (const sz of [-7.5, 7.5]) {
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4), coolMat);
    sky.position.set(0, 3.2, sz);
    sky.rotation.y = sz < 0 ? 0 : Math.PI;
    envScene.add(sky);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTex = pmrem.fromScene(envScene, 0.045).texture;
  pmrem.dispose();
  return envTex;
}

/** Shared LatheGeometry granite stone body + sculpted gooseneck handle geometries. */
function createStoneGeometries() {
  const r = STONE.radius;
  const h = STONE.height;
  const profile = [
    new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.58, 0), new THREE.Vector2(r * 0.78, h * 0.07),
    new THREE.Vector2(r * 0.96, h * 0.26), new THREE.Vector2(r, h * 0.42), new THREE.Vector2(r, h * 0.58),
    new THREE.Vector2(r * 0.94, h * 0.76), new THREE.Vector2(r * 0.78, h * 0.92),
    new THREE.Vector2(r * 0.52, h * 0.99), new THREE.Vector2(0, h),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 36);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, h * 0.95, 0),
    new THREE.Vector3(0, h + STONE.handleHeight * 0.72, 0),
    new THREE.Vector3(r * 0.16, h + STONE.handleHeight, 0),
    new THREE.Vector3(r * 0.64, h + STONE.handleHeight * 0.96, 0),
    new THREE.Vector3(r * 0.80, h + STONE.handleHeight * 0.78, 0),
  ]);
  return {
    bodyGeo,
    handleGeo: new THREE.TubeGeometry(curve, 22, r * 0.14, 14, false),
    collarGeo: new THREE.CylinderGeometry(r * 0.56, r * 0.66, h * 0.15, 32),
    boltGeo: new THREE.CylinderGeometry(r * 0.14, r * 0.14, h * 0.06, 16),
    capGeo: new THREE.SphereGeometry(r * 0.145, 12, 12),
    shadowGeo: new THREE.CircleGeometry(r * 1.18, 28),
  };
}

function createRadialGlowTexture(innerCss, outerCss) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, innerCss);
  g.addColorStop(0.55, innerCss);
  g.addColorStop(1, outerCss);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Generate crisp dashed translucent curve ribbon texture for amber curl vs cyan swept line. */
function createAimRibbonTexture(coreHex, edgeHex, dashed = true) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 32);

  const drawSegment = (x0, w) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0.0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.18, edgeHex);
    grad.addColorStop(0.50, coreHex);
    grad.addColorStop(0.82, edgeHex);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x0, 3, w, 26, 6);
    ctx.fill();
  };

  if (dashed) {
    drawSegment(6, 78);
  } else {
    drawSegment(0, 128);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Build a smooth ground-hugging curved 3D ribbon BufferGeometry from 2D trajectory points. */
function buildCurveRibbonGeometry(pts, width, yElev = 0.022, repeatScale = 1.6) {
  const n = pts.length;
  if (n < 2) return null;
  const verts = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];
  let accumDist = 0;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i > 0) accumDist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    const taper = 0.65 + 0.35 * Math.sin((i / Math.max(1, n - 1)) * Math.PI);
    const hw = width * 0.5 * taper;

    const vi = i * 6;
    verts[vi]     = p.x - nx * hw;
    verts[vi + 1] = yElev;
    verts[vi + 2] = p.z - nz * hw;
    verts[vi + 3] = p.x + nx * hw;
    verts[vi + 4] = yElev;
    verts[vi + 5] = p.z + nz * hw;

    const ui = i * 4;
    const uCoord = accumDist * repeatScale;
    uvs[ui]     = uCoord;
    uvs[ui + 1] = 0;
    uvs[ui + 2] = uCoord;
    uvs[ui + 3] = 1;

    if (i < n - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Custom GLSL feathered carved-ice wake shader (soft frost edges, ZERO flat opaque MS-Paint look!). */
function createFeatheredWakeMaterial(tintHex, opacity) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color(tintHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        // vUv.x = 0 (tail) -> 1 (stone head); vUv.y = 0..1 across width
        float crossProfile = max(0.0001, sin(clamp(vUv.y, 0.001, 0.999) * 3.14159265));
        float core = pow(crossProfile, 3.0);
        float edgeWave = max(0.0001, sin(clamp(abs(vUv.y - 0.5) * 2.0, 0.001, 0.999) * 3.14159265));
        float frostEdge = pow(edgeWave, 1.8) * 0.52;
        float along = smoothstep(0.0, 0.90, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
        vec3 col = mix(vec3(0.86, 0.95, 1.0), uTint, core * 0.60);
        float alpha = clamp((core * 0.44 + frostEdge * 0.34) * along * uOpacity, 0.0, 0.85);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export class RinkScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161b22);
    this.scene.fog = new THREE.FogExp2(0x161b22, 0.011);
    this.scene.environment = buildPavilionEnvironment(this.renderer);

    this.cameraMode = 'overhead';
    this.camera = new THREE.PerspectiveCamera(35, 16 / 10, 0.1, 90);
    this.camPos = new THREE.Vector3(0.45, 9.55, 5.75);
    this.camLook = new THREE.Vector3(0.70, 0.05, -0.15);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.housePipEnabled = false;
    this.housePipCamera = new THREE.OrthographicCamera(-2.22, 2.22, 2.22, -2.22, 0.1, 30);
    this.housePipCamera.position.set(SHEET.teeX, 12, 0);
    this.housePipCamera.up.set(0, 0, -1);
    this.housePipCamera.lookAt(SHEET.teeX, 0, 0);

    this.icePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.raycaster = new THREE.Raycaster();
    this.stoneMeshes = new Map();
    this.particles = [];
    this.shards = [];
    this.shockwaves = [];
    this.recoilLines = [];
    this.caliperGroup = new THREE.Group();
    this.scene.add(this.caliperGroup);

    this.reflector = new PlanarIceReflector(1024, 512);
    this.postFx = new CinematicPostPipeline(
      this.renderer,
      (canvas.clientWidth || 1280) * this.renderer.getPixelRatio(),
      (canvas.clientHeight || 800) * this.renderer.getPixelRatio()
    );

    this.cameraShake = 0;
    this.elapsed = 0;
    this.lastSweepCallout = null;
    this.currentPreset = getRinkPreset('fjord');

    this.setupLights();
    this.setupRinkArchitecture();
    this.setupStoneAssets();
    this.setupCrewAndAtmosphere();
    this.setupAimHelpers();
    this.setupParticleAndShardSystems();
    this.applyRinkTheme(this.currentPreset);
    this.resize();
  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xdcebf7, 0x5c3a22, 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 1.48);
    this.keyLight.position.set(-2.4, 15.5, 6.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 32;
    this.keyLight.shadow.camera.left = -10.5;
    this.keyLight.shadow.camera.right = 10.5;
    this.keyLight.shadow.camera.top = 6.5;
    this.keyLight.shadow.camera.bottom = -6.5;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.radius = 2.6;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x8cc9f5, 0.82);
    this.rimLight.position.set(7.2, 8.8, -7.2);
    this.scene.add(this.rimLight);

    // High soft overhead house light (placed high at y=7.6 so it illuminates cleanly with ZERO circular glare hotspot!)
    this.houseSpot = new THREE.PointLight(0xffe4bc, 3.1, 22, 1.35);
    this.houseSpot.position.set(SHEET.teeX, 7.6, -0.4);
    this.scene.add(this.houseSpot);
  }

  setupRinkArchitecture() {
    this.glazeSurface = new LiveGlazeSurface();
    this.cedarTex = createCedarBoardTexture();
    this.iceAlbedoIndoor = createIceSheetAlbedo('indoor');
    this.iceAlbedoGlacial = createIceSheetAlbedo('glacial');
    this.iceMaterial = createParallaxIceMaterial({
      albedoMap: this.iceAlbedoIndoor,
      pebbleNormalMap: createPebbleNormalMap(),
      glazeTexture: this.glazeSurface.glazeTexture,
      reflectTexture: this.reflector.texture,
      reflectMatrix: this.reflector.textureMatrix,
    });

    const sheetW = SHEET.maxX - SHEET.minX;
    const sheetD = SHEET.halfWidth * 2;
    const centerX = (SHEET.minX + SHEET.maxX) * 0.5;

    this.iceMesh = new THREE.Mesh(new THREE.PlaneGeometry(sheetW, sheetD), this.iceMaterial);
    this.iceMesh.rotation.x = -Math.PI * 0.5;
    this.iceMesh.position.set(centerX, 0, 0);
    this.iceMesh.receiveShadow = true;
    this.scene.add(this.iceMesh);

    this.trailMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(sheetW, sheetD),
      new THREE.MeshBasicMaterial({ map: this.glazeSurface.trailTexture, transparent: true, depthWrite: false, opacity: 0.92 })
    );
    this.trailMesh.rotation.x = -Math.PI * 0.5;
    this.trailMesh.position.set(centerX, 0.003, 0);
    this.scene.add(this.trailMesh);

    this.cedarMat = new THREE.MeshStandardMaterial({ map: this.cedarTex, roughness: 0.58, metalness: 0.04 });
    this.darkTimberMat = new THREE.MeshStandardMaterial({ color: 0x332116, roughness: 0.74, metalness: 0.05 });
    this.brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad5e, roughness: 0.24, metalness: 0.86 });

    const railH = 0.24;
    const railThick = 0.26;
    const longGeo = new THREE.BoxGeometry(sheetW + railThick * 2, railH, railThick);
    const shortGeo = new THREE.BoxGeometry(railThick, railH, sheetD);
    for (const [geo, x, z] of [
      [longGeo, centerX, -SHEET.halfWidth - railThick * 0.5],
      [longGeo, centerX, SHEET.halfWidth + railThick * 0.5],
      [shortGeo, SHEET.minX - railThick * 0.5, 0],
      [shortGeo, SHEET.maxX + railThick * 0.5, 0],
    ]) {
      const m = new THREE.Mesh(geo, this.cedarMat);
      m.position.set(x, railH * 0.46, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // Brushed brass trim strips, yardage studs & corner brackets
    const stripGeo = new THREE.BoxGeometry(sheetW + railThick * 1.4, 0.02, 0.044);
    for (const sz of [-SHEET.halfWidth - railThick * 0.5, SHEET.halfWidth + railThick * 0.5]) {
      const strip = new THREE.Mesh(stripGeo, this.brassMat);
      strip.position.set(centerX, railH * 0.97, sz);
      this.scene.add(strip);
      for (const mx of [SHEET.nearHogX, SHEET.farHogX, SHEET.teeX, SHEET.backLineX]) {
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.24), this.brassMat);
        stud.position.set(mx, railH * 0.98, sz);
        this.scene.add(stud);
      }
    }
    const cornerGeo = new THREE.BoxGeometry(0.32, railH + 0.02, 0.32);
    for (const cx of [SHEET.minX - railThick * 0.5, SHEET.maxX + railThick * 0.5]) {
      for (const cz of [-SHEET.halfWidth - railThick * 0.5, SHEET.halfWidth + railThick * 0.5]) {
        const b = new THREE.Mesh(cornerGeo, this.brassMat);
        b.position.set(cx, railH * 0.47, cz);
        this.scene.add(b);
      }
    }

    // Recessed dark-rubber twin curling hacks
    const hackMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.84 });
    for (const hz of [-0.18, 0.18]) {
      const hack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.22), hackMat);
      hack.position.set(SHEET.hackX - 0.14, 0.025, hz);
      hack.castShadow = true;
      this.scene.add(hack);
    }

    // Planked Nordic gallery floor deck (tinted snow-blue in Svalbard mode)
    this.deckMat = new THREE.MeshStandardMaterial({ map: createGalleryFloorTexture(), roughness: 0.78, metalness: 0.04 });
    this.deckMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), this.deckMat);
    this.deckMesh.rotation.x = -Math.PI * 0.5;
    this.deckMesh.position.set(centerX, -0.04, 0);
    this.deckMesh.receiveShadow = true;
    this.scene.add(this.deckMesh);

    // Carved wooden club stone racks beside near apron
    const rackGeo = new THREE.BoxGeometry(2.05, 0.09, 0.46);
    for (const rz of [-2.96, 2.96]) {
      const rack = new THREE.Mesh(rackGeo, this.cedarMat);
      rack.position.set(-2.9, 0.02, rz);
      rack.receiveShadow = true;
      this.scene.add(rack);
    }
  }

  setupStoneAssets() {
    this.stoneGeos = createStoneGeometries();
    const graniteTex = createGraniteTextureSet();
    this.graniteMat = new THREE.MeshStandardMaterial({
      map: graniteTex.map,
      roughnessMap: graniteTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.08,
      envMapIntensity: 1.15,
    });
    this.handleMats = {
      crimson: new THREE.MeshPhysicalMaterial({
        color: TEAMS.crimson.handleHex, roughness: 0.14, metalness: 0.04, clearcoat: 0.95, clearcoatRoughness: 0.08,
      }),
      ochre: new THREE.MeshPhysicalMaterial({
        color: TEAMS.ochre.handleHex, roughness: 0.14, metalness: 0.04, clearcoat: 0.95, clearcoatRoughness: 0.08,
      }),
    };
    const shadowTex = createRadialGlowTexture('rgba(10, 20, 32, 0.48)', 'rgba(10, 20, 32, 0)');
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

    this.shotRockHalo = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 1.18, STONE.radius * 1.48, 36),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 1.08, 0.42), transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false })
    );
    this.shotRockHalo.rotation.x = -Math.PI * 0.5;
    this.shotRockHalo.position.y = 0.008;
    this.shotRockHalo.visible = false;
    this.scene.add(this.shotRockHalo);

    this.rackStones = { crimson: [], ochre: [] };
    for (let i = 0; i < 4; i++) {
      const cr = this.createGraniteStoneMesh('crimson');
      cr.position.set(-3.58 + i * 0.45, 0.05, -2.96);
      cr.rotation.y = 0.4 + i * 0.35;
      this.scene.add(cr);
      this.rackStones.crimson.push(cr);

      const oc = this.createGraniteStoneMesh('ochre');
      oc.position.set(-3.58 + i * 0.45, 0.05, 2.96);
      oc.rotation.y = -0.3 - i * 0.35;
      this.scene.add(oc);
      this.rackStones.ochre.push(oc);
    }
  }

  /** Construct an individual 3D LatheGeometry granite curling stone with glossy handle & brass bolt. */
  createGraniteStoneMesh(team) {
    const root = new THREE.Group();
    const shadow = new THREE.Mesh(this.stoneGeos.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI * 0.5;
    shadow.position.set(0.024, 0.005, 0.024);
    root.add(shadow);

    const body = new THREE.Mesh(this.stoneGeos.bodyGeo, this.graniteMat);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    const hMat = this.handleMats[team] || this.handleMats.crimson;
    const collar = new THREE.Mesh(this.stoneGeos.collarGeo, hMat);
    collar.position.y = STONE.height * 0.94;
    collar.castShadow = true;
    root.add(collar);

    const handle = new THREE.Mesh(this.stoneGeos.handleGeo, hMat);
    handle.castShadow = true;
    root.add(handle);

    const tipCap = new THREE.Mesh(this.stoneGeos.capGeo, hMat);
    tipCap.position.set(STONE.radius * 0.80, STONE.height + STONE.handleHeight * 0.78, 0);
    root.add(tipCap);

    const bolt = new THREE.Mesh(this.stoneGeos.boltGeo, this.brassMat);
    bolt.position.y = STONE.height + 0.015;
    root.add(bolt);
    return root;
  }

  setupCrewAndAtmosphere() {
    this.atmosphere = new VenueAtmosphere(this.scene, this.cedarMat, this.darkTimberMat, this.brassMat);
    this.crew = new CurlingCrewController(this.scene, this.brassMat, this.cedarMat);
  }

  /** Build sleek dual curved 3D ice-ribbon trajectory guides (amber curl vs frost-cyan swept branch). */
  setupAimHelpers() {
    this.aimGroup = new THREE.Group();

    this.naturalRibbonMat = new THREE.MeshBasicMaterial({
      map: createAimRibbonTexture('rgba(255, 206, 86, 0.96)', 'rgba(84, 48, 12, 0.82)', true),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sweptRibbonMat = new THREE.MeshBasicMaterial({
      map: createAimRibbonTexture('rgba(88, 224, 255, 0.95)', 'rgba(14, 62, 92, 0.78)', false),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.naturalRibbonMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.naturalRibbonMat);
    this.sweptRibbonMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.sweptRibbonMat);
    this.aimGroup.add(this.naturalRibbonMesh, this.sweptRibbonMesh);

    this.aimReticle = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 0.94, STONE.radius * 1.24, 36),
      new THREE.MeshBasicMaterial({ color: 0xf4be48, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false })
    );
    this.aimReticle.rotation.x = -Math.PI * 0.5;
    this.aimReticle.position.y = 0.024;
    this.aimGroup.add(this.aimReticle);

    this.sweptReticle = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 0.88, STONE.radius * 1.16, 36),
      new THREE.MeshBasicMaterial({ color: 0x52daf8, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    this.sweptReticle.rotation.x = -Math.PI * 0.5;
    this.sweptReticle.position.y = 0.023;
    this.aimGroup.add(this.sweptReticle);

    this.hackGhost = this.createGraniteStoneMesh('crimson');
    this.hackGhost.position.set(SHEET.releaseX, 0, 0);
    this.aimGroup.add(this.hackGhost);

    this.spinIndicator = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 1.34, STONE.radius * 1.56, 28, 1, 0, Math.PI * 1.35),
      new THREE.MeshBasicMaterial({ color: 0x52d2f4, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
    );
    this.spinIndicator.rotation.x = -Math.PI * 0.5;
    this.spinIndicator.position.set(SHEET.releaseX, 0.018, 0);
    this.aimGroup.add(this.spinIndicator);

    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);
  }

  /** Build fine frost powder Points + InstancedMesh of 3D faceted crystalline ice shards for impacts. */
  setupParticleAndShardSystems() {
    this.maxParticles = 280;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    const mat = new THREE.PointsMaterial({
      size: 0.088,
      map: createRadialGlowTexture('rgba(245,252,255,0.95)', 'rgba(180,235,255,0)'),
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // 3D faceted diamond-like crystalline ice shards flying off granite collisions (delicate crisp chips!)
    this.maxShards = 96;
    const shardGeo = new THREE.OctahedronGeometry(0.021, 0);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f8ff,
      emissive: 0x52bce8,
      emissiveIntensity: 0.58,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.90,
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.maxShards);
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardMesh.frustumCulled = false;
    this.shardDummy = new THREE.Object3D();
    for (let i = 0; i < this.maxShards; i++) {
      this.shardDummy.position.set(0, -30, 0);
      this.shardDummy.scale.setScalar(0.001);
      this.shardDummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, this.shardDummy.matrix);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.shardMesh);
  }

  /** Apply visual lighting, glacial vs indoor ice albedo, atmosphere & bloom mood for a Nordic rink. */
  applyRinkTheme(preset) {
    if (!preset) return;
    this.currentPreset = preset;
    const isGlacial = preset.iceTheme === 'glacial';

    this.scene.background.setHex(preset.bgHex);
    this.scene.fog.color.setHex(preset.fogHex);
    this.scene.fog.density = preset.fogDensity || 0.011;
    this.cedarMat.color.setHex(preset.railTint);
    this.deckMat.color.setHex(preset.deckTint);

    this.keyLight.color.setHex(preset.keyColor);
    this.keyLight.intensity = preset.keyIntensity;
    this.rimLight.color.setHex(preset.rimColor);
    this.rimLight.intensity = preset.rimIntensity;
    this.houseSpot.color.setHex(preset.spotColor);
    this.houseSpot.intensity = preset.spotIntensity;
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);

    this.iceMaterial.map = isGlacial ? this.iceAlbedoGlacial : this.iceAlbedoIndoor;
    this.iceMaterial.needsUpdate = true;
    this.glazeSurface.setGlacialTheme(isGlacial);
    this.atmosphere.setVenue(preset.id);
    this.postFx.setMood(isGlacial);

    if (this.iceMaterial.userData.iceUniforms) {
      this.iceMaterial.userData.iceUniforms.uReflectStrength.value = preset.reflectionStrength;
      this.iceMaterial.userData.iceUniforms.uGlitterStrength.value = preset.glitterStrength ?? 0.25;
      this.iceMaterial.userData.iceUniforms.uIsGlacial.value = isGlacial ? 1.0 : 0.0;
    }
  }

  /** Control glaze trail overlay opacity (fades gently during End Summary so calipers shine). */
  setTrailOpacity(opacity) {
    if (this.trailMesh?.material) this.trailMesh.material.opacity = opacity;
  }

  spawnBurst(x, z, count, kind = 'frost', dirX = 0, dirZ = 0) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'impact' ? 1.1 + Math.random() * 2.8 : 0.32 + Math.random() * 1.1;
      const spread = kind === 'impact' ? 0.22 : 0.14;
      this.particles.push({
        x: x + (Math.random() - 0.5) * spread,
        y: 0.04 + Math.random() * 0.08,
        z: z + (Math.random() - 0.5) * spread,
        vx: Math.cos(ang) * spd + dirX * 0.32,
        vy: kind === 'impact' ? 0.85 + Math.random() * 1.55 : 0.32 + Math.random() * 0.52,
        vz: Math.sin(ang) * spd + dirZ * 0.32,
        life: 0,
        maxLife: kind === 'impact' ? 0.46 + Math.random() * 0.30 : 0.28 + Math.random() * 0.24,
        color: kind === 'impact'
          ? (i % 4 === 0 ? [1.35, 1.08, 0.55] : [0.85, 1.18, 1.42])
          : [0.92, 1.15, 1.32],
      });
    }

    if (kind === 'impact') {
      // Spawn spinning 3D faceted crystalline ice shards bursting cleanly outward (never obscuring handle!)
      const shardCount = Math.min(28, Math.max(12, Math.round(count * 0.5)));
      for (let s = 0; s < shardCount; s++) {
        if (this.shards.length >= this.maxShards) this.shards.shift();
        const ang = (s / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const spd = 2.2 + Math.random() * 3.8;
        this.shards.push({
          x: x + Math.cos(ang) * (0.14 + Math.random() * 0.10),
          y: 0.10 + Math.random() * 0.08,
          z: z + Math.sin(ang) * (0.14 + Math.random() * 0.10),
          vx: Math.cos(ang) * spd + dirX * 0.45,
          vy: 1.65 + Math.random() * 2.0,
          vz: Math.sin(ang) * spd + dirZ * 0.45,
          rx: Math.random() * Math.PI,
          ry: Math.random() * Math.PI,
          rz: Math.random() * Math.PI,
          vr: 7 + Math.random() * 11,
          scale: 0.55 + Math.random() * 0.95,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.35,
        });
      }

      // Delicate crystalline radial frost shockwave (thin crisp ice ripple, zero thick donut!)
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.08, 0.112, 42),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 1.32, 1.55), transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
      );
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(x, 0.018, z);
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, life: 0, maxLife: 0.42 });
      this.cameraShake = Math.min(0.11, this.cameraShake + 0.045);
    }
  }

  screenToIceWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.icePlane, hit) ? hit : null;
  }

  /** Project a 3D world coordinate onto viewport CSS pixels for floating caliper leader badges. */
  projectWorldToScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: v.z < 1 };
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
  }

  setHousePip(enabled) {
    this.housePipEnabled = Boolean(enabled);
  }

  /** Update dual sleek 3D curved trajectory ribbons (amber natural curl + frost-cyan swept branch). */
  updateAimOverlay(visible, team, spinDir, dualTraj) {
    this.aimGroup.visible = visible;
    this.lastSweepCallout = null;
    if (!visible) return;

    const hMat = this.handleMats[team] || this.handleMats.crimson;
    this.hackGhost.children[2].material = hMat;
    this.hackGhost.children[3].material = hMat;
    this.hackGhost.children[4].material = hMat;
    this.hackGhost.rotation.y = this.elapsed * 0.9 * -spinDir;
    this.spinIndicator.scale.x = spinDir >= 0 ? 1 : -1;
    this.spinIndicator.rotation.z = this.elapsed * 2.2 * (spinDir >= 0 ? -1 : 1);

    // 1. Natural curl dashed amber ribbon
    const nat = dualTraj?.natural;
    if (nat && nat.points.length >= 2) {
      const geo = buildCurveRibbonGeometry(nat.points, 0.095, 0.022, 1.55);
      if (geo) {
        this.naturalRibbonMesh.geometry.dispose();
        this.naturalRibbonMesh.geometry = geo;
        this.naturalRibbonMesh.visible = true;
      }
      this.aimReticle.position.set(nat.endX, 0.024, nat.endZ);
      this.aimReticle.visible = true;
    } else {
      this.naturalRibbonMesh.visible = false;
      this.aimReticle.visible = false;
    }

    // 2. Swept-line translucent cyan ribbon starting cleanly where sweeping diverges past near hog
    const swp = dualTraj?.swept;
    if (swp && swp.points.length >= 2) {
      const splitPts = swp.points.filter((p) => p.x >= SHEET.nearHogX + 0.85);
      if (splitPts.length >= 2) {
        const geo = buildCurveRibbonGeometry(splitPts, 0.072, 0.020, 1.2);
        if (geo) {
          this.sweptRibbonMesh.geometry.dispose();
          this.sweptRibbonMesh.geometry = geo;
          this.sweptRibbonMesh.visible = true;
        }
        this.sweptReticle.position.set(swp.endX, 0.023, swp.endZ);
        this.sweptReticle.visible = true;

        if (nat) {
          const deltaCm = Math.round(Math.hypot(swp.endX - nat.endX, swp.endZ - nat.endZ) * 100);
          if (deltaCm >= 12) {
            const anchor = splitPts[Math.floor(splitPts.length * 0.72)];
            this.lastSweepCallout = {
              x: anchor.x,
              y: 0.22,
              z: anchor.z,
              deltaCm,
            };
          }
        }
      } else {
        this.sweptRibbonMesh.visible = false;
        this.sweptReticle.visible = false;
      }
    } else {
      this.sweptRibbonMesh.visible = false;
      this.sweptReticle.visible = false;
    }
  }

  /** Draw gleaming 3D brass radial measurement caliper arm & concentric rings on end summary. */
  updateEndCalipers(endSummary) {
    while (this.caliperGroup.children.length > 0) {
      const c = this.caliperGroup.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    if (!endSummary || !endSummary.ranked || endSummary.ranked.length === 0) return;

    // 3D brass center button spindle pivot
    const spindle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.075, 0.12, 20),
      this.brassMat
    );
    spindle.position.set(SHEET.teeX, 0.06, SHEET.teeZ);
    spindle.castShadow = true;
    this.caliperGroup.add(spindle);

    const topN = Math.min(4, endSummary.ranked.length);
    for (let i = 0; i < topN; i++) {
      const entry = endSummary.ranked[i];
      const isScoring = i < endSummary.points;
      const color = isScoring ? new THREE.Color(1.42, 1.12, 0.42) : 0x62b4e2;
      const dx = entry.stone.x - SHEET.teeX;
      const dz = entry.stone.z - SHEET.teeZ;
      const len = Math.hypot(dx, dz);
      if (len > 0.05) {
        // Raised 3D brass caliper arm for #1 shot rock, sleek laser lines for #2-#4
        if (i === 0) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(len, 0.022, 0.036), this.brassMat);
          arm.rotation.y = -Math.atan2(dz, dx);
          arm.position.set(SHEET.teeX + dx * 0.5, 0.055, SHEET.teeZ + dz * 0.5);
          arm.castShadow = true;
          this.caliperGroup.add(arm);
        } else {
          const beam = new THREE.Mesh(
            new THREE.PlaneGeometry(len, isScoring ? 0.038 : 0.022),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isScoring ? 0.90 : 0.55, depthWrite: false })
          );
          beam.rotation.x = -Math.PI * 0.5;
          beam.rotation.z = -Math.atan2(dz, dx);
          beam.position.set(SHEET.teeX + dx * 0.5, 0.022, SHEET.teeZ + dz * 0.5);
          this.caliperGroup.add(beam);
        }

        if (i === endSummary.points || (isScoring && i === 0)) {
          const arc = new THREE.Mesh(
            new THREE.RingGeometry(Math.max(0.05, len - 0.020), len + 0.020, 64),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isScoring ? 0.72 : 0.42, side: THREE.DoubleSide, depthWrite: false })
          );
          arc.rotation.x = -Math.PI * 0.5;
          arc.position.set(SHEET.teeX, 0.018, SHEET.teeZ);
          this.caliperGroup.add(arc);
        }
      }
      if (isScoring) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(STONE.radius * 1.18, STONE.radius * 1.56, 36),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.16, 0.46), transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false })
        );
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(entry.stone.x, 0.020, entry.stone.z);
        this.caliperGroup.add(ring);
      }
    }
  }

  /** Synchronize 3D stones, articulated curlers, atmosphere, trails, shards & camera rig. */
  syncWorld(world, dt = 1 / 60, snapCamera = false, aimInfo = null) {
    this.elapsed += dt;
    if (this.iceMaterial.userData.iceUniforms) {
      this.iceMaterial.userData.iceUniforms.uTime.value = this.elapsed;
    }
    this.atmosphere.update(this.elapsed);
    this.glazeSurface.syncFromGlazeField(world.glaze);

    // Gently attenuate old brush trails on end summary so the house & calipers shine
    const targetTrailOpacity = (world.phase === 'end_summary' || world.phase === 'match_over') ? 0.24 : 0.92;
    this.setTrailOpacity(targetTrailOpacity);

    const activeIds = new Set();
    for (const s of world.stones) {
      if (!s.inPlay) continue;
      activeIds.add(s.id);
      let mesh = this.stoneMeshes.get(s.id);
      if (!mesh) {
        mesh = this.createGraniteStoneMesh(s.team);
        this.scene.add(mesh);
        this.stoneMeshes.set(s.id, mesh);
      }
      mesh.position.set(s.x, 0, s.z);
      mesh.rotation.y = -s.angle;
      mesh.visible = true;
    }
    for (const [id, mesh] of this.stoneMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.stoneMeshes.delete(id);
      }
    }

    const house = world.getHouseSummary();
    if (house.ranked.length > 0 && world.phase !== 'end_summary' && world.phase !== 'match_over') {
      const closest = house.ranked[0].stone;
      this.shotRockHalo.position.set(closest.x, 0.011, closest.z);
      const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.055;
      this.shotRockHalo.scale.set(pulse, pulse, 1);
      this.shotRockHalo.material.color.setHex(closest.team === 'crimson' ? 0xf2645a : 0xf4c44e);
      this.shotRockHalo.visible = true;
    } else {
      this.shotRockHalo.visible = false;
    }

    if (this.rackStones) {
      this.rackStones.crimson.forEach((m, idx) => { m.visible = idx < Math.min(4, world.remaining.crimson); });
      this.rackStones.ochre.forEach((m, idx) => { m.visible = idx < Math.min(4, world.remaining.ochre); });
    }

    // Update articulated 3D Nordic curlers (sweepers, hack slider & standing Skip with target broom)
    const hideCrewForCloseUp = this.cameraMode === 'house' && world.phase === 'sliding';
    this.crew.update(world, aimInfo, this.elapsed, hideCrewForCloseUp);

    // Emit delicate frost spray right under active sweepers' brooms
    const active = world.activeStone;
    if (world.phase === 'sliding' && world.sweepState.active && active && active.inPlay && !active.touchedInShot && dt > 0) {
      const spd = Math.hypot(active.vx, active.vz);
      if (spd > 0.14) {
        const dx = active.vx / spd;
        const dz = active.vz / spd;
        this.spawnBurst(active.x + dx * (STONE.radius + 0.36), active.z + dz * (STONE.radius + 0.36), 3, 'frost', dx, dz);
      }
    }

    this.updateMotionWakes(world.stones);
    this.stepParticlesAndShards(dt);
    this.updateCamera(world, dt, snapCamera);
  }

  /** Render translucent feathered carved-ice wakes behind fast-moving stones. */
  updateMotionWakes(stones) {
    while (this.recoilLines.length > 0) {
      const m = this.recoilLines.pop();
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    for (const s of stones) {
      if (!s.inPlay || !s.trail || s.trail.length < 3) continue;
      const spd = Math.hypot(s.vx, s.vz);
      if (spd < 0.55) continue;
      const pts = s.trail.slice(-18);
      pts.push({ x: s.x, z: s.z });
      const n = pts.length;
      const verts = new Float32Array(n * 2 * 3);
      const uvs = new Float32Array(n * 2 * 2);
      const indices = [];

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(n - 1, i + 1)];
        const tx = next.x - prev.x;
        const tz = next.z - prev.z;
        const len = Math.hypot(tx, tz) || 1;
        const nx = -tz / len;
        const nz = tx / len;
        const t = i / Math.max(1, n - 1);
        const hw = (0.025 + t * 0.115);

        const vi = i * 6;
        verts[vi]     = p.x - nx * hw;
        verts[vi + 1] = 0.014;
        verts[vi + 2] = p.z - nz * hw;
        verts[vi + 3] = p.x + nx * hw;
        verts[vi + 4] = 0.014;
        verts[vi + 5] = p.z + nz * hw;

        const ui = i * 4;
        uvs[ui] = t; uvs[ui + 1] = 0;
        uvs[ui + 2] = t; uvs[ui + 3] = 1;

        if (i < n - 1) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      const tint = s.team === 'crimson' ? 0xf27d74 : 0xf6cf68;
      const mat = createFeatheredWakeMaterial(tint, Math.min(0.86, 0.34 + spd * 0.12));
      const mesh = new THREE.Mesh(geo, mat);
      this.scene.add(mesh);
      this.recoilLines.push(mesh);
    }
  }

  stepParticlesAndShards(dt) {
    // 1. Powder frost particles
    const posArr = this.particlePoints.geometry.attributes.position.array;
    const colArr = this.particlePoints.geometry.attributes.color.array;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
      p.vy -= 4.2 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.01, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i];
        const fade = 1 - p.life / p.maxLife;
        posArr[i * 3] = p.x; posArr[i * 3 + 1] = p.y; posArr[i * 3 + 2] = p.z;
        colArr[i * 3] = p.color[0] * fade; colArr[i * 3 + 1] = p.color[1] * fade; colArr[i * 3 + 2] = p.color[2] * fade;
      } else {
        posArr[i * 3] = 0; posArr[i * 3 + 1] = -20; posArr[i * 3 + 2] = 0;
      }
    }
    this.particlePoints.geometry.attributes.position.needsUpdate = true;
    this.particlePoints.geometry.attributes.color.needsUpdate = true;

    // 2. 3D faceted crystalline ice shards
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life += dt;
      if (sh.life >= sh.maxLife) { this.shards.splice(i, 1); continue; }
      sh.vy -= 5.8 * dt;
      sh.x += sh.vx * dt;
      sh.y = Math.max(0.018, sh.y + sh.vy * dt);
      sh.z += sh.vz * dt;
      sh.rx += sh.vr * dt;
      sh.ry += sh.vr * 0.7 * dt;
    }
    for (let i = 0; i < this.maxShards; i++) {
      if (i < this.shards.length) {
        const sh = this.shards[i];
        const fade = Math.max(0.01, 1 - Math.pow(sh.life / sh.maxLife, 1.8));
        this.shardDummy.position.set(sh.x, sh.y, sh.z);
        this.shardDummy.rotation.set(sh.rx, sh.ry, sh.rz);
        this.shardDummy.scale.set(sh.scale * fade, sh.scale * 0.65 * fade, sh.scale * 1.25 * fade);
      } else {
        this.shardDummy.position.set(0, -30, 0);
        this.shardDummy.scale.setScalar(0.001);
      }
      this.shardDummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, this.shardDummy.matrix);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;

    // 3. Delicate frost shock-ripples
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(1 + t * 4.4);
      sw.mesh.material.opacity = (1 - t) * 0.72;
    }
  }

  updateCamera(world, dt, snap = false) {
    const tPos = new THREE.Vector3();
    const tLook = new THREE.Vector3();

    if (this.cameraMode === 'topdown') {
      tPos.set(0.35, 13.8, 0.01);
      tLook.set(0.35, 0.0, 0.0);
    } else if (this.cameraMode === 'delivery') {
      // Iconic ~36° Behind-Hack Broadcast framing: lunging Crimson curler with breath mist rises
      // cleanly above bottom deck, dual amber/cyan ribbons sweep to Skip's target broom in the house!
      tPos.set(-11.85, 4.45, 3.55);
      tLook.set(-0.65, 0.28, -0.06);
    } else if (this.cameraMode === 'house') {
      // Dramatic ~36° House Close-Up showcasing full 12-ft house, 3D flying shards, snow-pines,
      // glowing warm amber snow-lanterns & blazing emerald-violet GLSL Aurora Borealis overhead + reflected!
      tPos.set(1.65, 2.75, 3.55);
      tLook.set(4.85, 0.52, -0.45);
    } else if (this.cameraMode === 'caliper') {
      // Crisp ~65° Caliper Measurement Overhead with generous margin for offset cm leader badges
      tPos.set(0.70, 10.25, 4.65);
      tLook.set(1.15, 0.02, -0.06);
    } else if (world.phase === 'aiming' && world.isHumanTurn()) {
      tPos.set(-0.35, 11.45, 5.45);
      tLook.set(0.15, 0.05, -0.12);
    } else {
      // Flagship ~56° Hero High-Overhead 3D: unmistakably "seen from above" + glowing brass lanterns,
      // timber beams, panoramic fjord twilight glass, twin sweepers & Skip target broom cleanly framed!
      tPos.set(0.72, 8.95, 6.25);
      tLook.set(1.02, 0.14, -0.48);
    }

    const alpha = snap ? 1.0 : Math.min(1, dt * 6.5);
    this.camPos.lerp(tPos, alpha);
    this.camLook.lerp(tLook, alpha);

    let sx = 0;
    let sz = 0;
    if (this.cameraShake > 0.002) {
      sx = (Math.random() - 0.5) * this.cameraShake;
      sz = (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake *= Math.max(0, 1 - dt * 11);
    }
    this.camera.position.set(this.camPos.x + sx, this.camPos.y, this.camPos.z + sz);
    this.camera.lookAt(this.camLook);
    // Keep world & inverse matrices immediately fresh for accurate HUD world->screen projection!
    this.camera.updateMatrixWorld(true);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const dpr = this.renderer.getPixelRatio();
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.postFx.resize(w * dpr, h * dpr);
  }

  /** Execute planar ice reflection pass -> HDR Bloom & Vignette pass -> Glare-free House Zoom PiP. */
  render() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;

    // 1. Real-time planar ice reflection pass (stones, articulated curlers, lanterns & Aurora!)
    this.reflector.renderMirroredIcePass(this.renderer, this.scene, this.camera, this.camLook, [
      this.iceMesh, this.trailMesh, this.deckMesh, this.aimGroup, this.caliperGroup,
      this.shotRockHalo, this.particlePoints, this.shardMesh, ...this.recoilLines,
    ]);

    // 2. Main 3D scene -> HDR Bloom -> Scandinavian Vignette -> Screen
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.postFx.renderBloomAndVignette(this.scene, this.camera);

    // 3. Glare-free top-left orthographic 12-FT House Zoom Tactical PiP
    if (this.housePipEnabled && this.cameraMode !== 'house') {
      const pipSize = Math.round(Math.min(w, h) * 0.225);
      const pipX = 20;
      const pipY = h - pipSize - 126;

      const u = this.iceMaterial.userData.iceUniforms;
      const prevRefl = u ? u.uReflectStrength.value : 0.36;
      const prevGlit = u ? u.uGlitterStrength.value : 0.24;
      const prevCC = this.iceMaterial.clearcoat;
      if (u) {
        u.uReflectStrength.value = 0.06;
        u.uGlitterStrength.value = 0.0;
      }
      this.iceMaterial.clearcoat = 0.04;

      this.renderer.setScissorTest(true);
      this.renderer.setScissor(pipX, pipY, pipSize, pipSize);
      this.renderer.setViewport(pipX, pipY, pipSize, pipSize);
      this.renderer.render(this.scene, this.housePipCamera);
      this.renderer.setScissorTest(false);

      if (u) {
        u.uReflectStrength.value = prevRefl;
        u.uGlitterStrength.value = prevGlit;
      }
      this.iceMaterial.clearcoat = prevCC;
    }
  }
}
