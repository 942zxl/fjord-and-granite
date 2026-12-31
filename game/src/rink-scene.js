// Fjord & Granite — Three.js 3D PBR Nordic Pavilion scene with real-time planar ice reflections,
// HDR Bloom & filmic vignette post-FX, 3 switchable Nordic rinks, dual curl preview & House PiP.

import * as THREE from '../vendor/three.module.min.js';
import { SHEET, STONE, TEAMS } from './config.js';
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

/** Asset-free procedural pavilion PMREM radiance environment for crisp granite & brass IBL. */
function buildPavilionEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x28211b);
  envScene.add(new THREE.Mesh(
    new THREE.BoxGeometry(28, 12, 18),
    new THREE.MeshBasicMaterial({ color: 0x3b2a1e, side: THREE.BackSide })
  ));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), new THREE.MeshBasicMaterial({ color: 0xdcebf5 }));
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.y = -4;
  envScene.add(floor);

  const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.8, 3.0, 2.1) });
  const coolMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.8, 3.5) });
  for (const lx of [-8, -2.5, 3.0, 8.2]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.9), warmMat);
    lamp.position.set(lx, 5.4, 0);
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
  const envTex = pmrem.fromScene(envScene, 0.035).texture;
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
    shadowGeo: new THREE.CircleGeometry(r * 1.16, 28),
  };
}

/** Symmetric 3D Nordic cedar-and-carbon curling broom for animated twin sweepers. */
function createBroomMesh(brassMat, cedarMat, sideSign = 1) {
  const group = new THREE.Group();
  const padShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.38),
    new THREE.MeshBasicMaterial({ color: 0x0d1b28, transparent: true, opacity: 0.28, depthWrite: false })
  );
  padShadow.rotation.x = -Math.PI * 0.5;
  padShadow.position.y = 0.009;
  group.add(padShadow);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.044, 0.33),
    new THREE.MeshStandardMaterial({ color: 0x162433, roughness: 0.52, metalness: 0.16 })
  );
  head.position.y = 0.026;
  head.castShadow = true;
  group.add(head);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(0.146, 0.018, 0.30),
    new THREE.MeshStandardMaterial({ color: 0xeab954, roughness: 0.26, metalness: 0.44 })
  );
  trim.position.y = 0.052;
  group.add(trim);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.022, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xb9282c, roughness: 0.30, metalness: 0.10 })
  );
  stripe.position.y = 0.054;
  group.add(stripe);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.09, 12), brassMat);
  ferrule.position.set(0, 0.095, 0);
  group.add(ferrule);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.16, 12), cedarMat);
  shaft.position.set(-0.22, 0.46, sideSign * 0.36);
  shaft.rotation.x = sideSign * 0.56;
  shaft.rotation.z = 0.36;
  shaft.castShadow = true;
  group.add(shaft);

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.027, 0.027, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0x1d1612, roughness: 0.8 })
  );
  grip.position.set(-0.40, 0.84, sideSign * 0.62);
  grip.rotation.x = sideSign * 0.56;
  grip.rotation.z = 0.36;
  group.add(grip);
  return group;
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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1d1612);
    this.scene.fog = new THREE.FogExp2(0x1d1612, 0.016);
    this.scene.environment = buildPavilionEnvironment(this.renderer);

    this.cameraMode = 'overhead';
    this.camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 80);
    // Tighter hero overhead framing (~38% larger house & stones, zero empty left void!)
    this.camPos = new THREE.Vector3(0.55, 11.45, 3.32);
    this.camLook = new THREE.Vector3(0.65, 0.0, -0.04);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.housePipEnabled = false;
    this.housePipCamera = new THREE.OrthographicCamera(-2.25, 2.25, 2.25, -2.25, 0.1, 30);
    this.housePipCamera.position.set(SHEET.teeX, 12, 0);
    this.housePipCamera.up.set(0, 0, -1);
    this.housePipCamera.lookAt(SHEET.teeX, 0, 0);

    this.icePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.raycaster = new THREE.Raycaster();
    this.stoneMeshes = new Map();
    this.particles = [];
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

    this.setupLights();
    this.setupRinkArchitecture();
    this.setupStoneAssets();
    this.setupSweepers();
    this.setupAimHelpers();
    this.setupParticleSystem();
    this.applyRinkTheme(getRinkPreset('fjord'));
    this.resize();
  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xf4f9ff, 0x623d24, 0.80);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3de, 1.62);
    this.keyLight.position.set(-1.8, 14.2, 5.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 28;
    this.keyLight.shadow.camera.left = -9.5;
    this.keyLight.shadow.camera.right = 9.5;
    this.keyLight.shadow.camera.top = 5.5;
    this.keyLight.shadow.camera.bottom = -5.5;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.radius = 2.5;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xc2e2ff, 0.72);
    this.rimLight.position.set(6.8, 8.2, -6.5);
    this.scene.add(this.rimLight);

    this.houseSpot = new THREE.PointLight(0xffe8c6, 9.2, 15, 1.55);
    this.houseSpot.position.set(SHEET.teeX, 4.4, 0.0);
    this.scene.add(this.houseSpot);
  }

  setupRinkArchitecture() {
    this.glazeSurface = new LiveGlazeSurface();
    this.cedarTex = createCedarBoardTexture();
    this.iceMaterial = createParallaxIceMaterial({
      albedoMap: createIceSheetAlbedo(),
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
      new THREE.MeshBasicMaterial({ map: this.glazeSurface.trailTexture, transparent: true, depthWrite: false, opacity: 0.94 })
    );
    this.trailMesh.rotation.x = -Math.PI * 0.5;
    this.trailMesh.position.set(centerX, 0.003, 0);
    this.scene.add(this.trailMesh);

    this.cedarMat = new THREE.MeshStandardMaterial({ map: this.cedarTex, roughness: 0.56, metalness: 0.04 });
    this.darkTimberMat = new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.72, metalness: 0.05 });
    this.brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad5e, roughness: 0.22, metalness: 0.88 });

    const railH = 0.25;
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

    // Brushed brass trim rails, yardage markers & corner brackets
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

    // Sculpted Nordic cedar gallery back wall behind far back-board (adds rich depth in 52° House Close-Up!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, sheetD + 2.6), this.cedarMat);
    backWall.position.set(SHEET.maxX + 0.78, 0.62, 0);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    const wallCornice = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, sheetD + 2.7), this.brassMat);
    wallCornice.position.set(SHEET.maxX + 0.76, 1.30, 0);
    this.scene.add(wallCornice);

    // Warm brass wall sconces mounted on far gallery wall (catch HDR Bloom & reflect in the ice!)
    const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.52, 0.95) });
    for (const wz of [-1.6, 0, 1.6]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), this.brassMat);
      mount.position.set(SHEET.maxX + 0.60, 0.88, wz);
      this.scene.add(mount);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), bulbMat);
      glow.position.set(SHEET.maxX + 0.54, 0.88, wz);
      this.scene.add(glow);
    }

    // Recessed dark-rubber twin curling hacks
    const hackMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.82 });
    for (const hz of [-0.18, 0.18]) {
      const hack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.22), hackMat);
      hack.position.set(SHEET.hackX - 0.14, 0.025, hz);
      hack.castShadow = true;
      this.scene.add(hack);
    }

    // Planked Nordic gallery floor deck + warm lantern glow pools
    this.deckMat = new THREE.MeshStandardMaterial({ map: createGalleryFloorTexture(), roughness: 0.74, metalness: 0.04 });
    this.deckMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 24), this.deckMat);
    this.deckMesh.rotation.x = -Math.PI * 0.5;
    this.deckMesh.position.set(centerX, -0.04, 0);
    this.deckMesh.receiveShadow = true;
    this.scene.add(this.deckMesh);

    const poolTex = createRadialGlowTexture('rgba(255, 206, 122, 0.36)', 'rgba(255, 206, 122, 0)');
    const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false });
    for (const lx of [-4.2, -0.8, 2.6, 5.8]) {
      for (const lz of [-3.15, 3.15]) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0), poolMat);
        pool.rotation.x = -Math.PI * 0.5;
        pool.position.set(lx, -0.032, lz);
        this.scene.add(pool);

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.44, 10), this.darkTimberMat);
        post.position.set(lx, 0.18, lz);
        this.scene.add(post);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.08, 12), this.brassMat);
        cap.position.set(lx, 0.42, lz);
        this.scene.add(cap);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), bulbMat);
        bulb.position.set(lx, 0.47, lz);
        this.scene.add(bulb);
      }
    }

    // Carved wooden club stone racks beside near apron (visible in tighter overhead framing!)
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
      roughness: 0.90,
      metalness: 0.08,
      envMapIntensity: 1.2,
    });
    this.handleMats = {
      crimson: new THREE.MeshPhysicalMaterial({
        color: TEAMS.crimson.handleHex, roughness: 0.12, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.06,
      }),
      ochre: new THREE.MeshPhysicalMaterial({
        color: TEAMS.ochre.handleHex, roughness: 0.12, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.06,
      }),
    };
    const shadowTex = createRadialGlowTexture('rgba(14, 26, 40, 0.46)', 'rgba(14, 26, 40, 0)');
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

    this.shotRockHalo = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 1.18, STONE.radius * 1.50, 36),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.12, 0.45), transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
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

  /** Construct an individual 3D LatheGeometry granite curling stone with glossy handle & bolt. */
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

  setupSweepers() {
    this.sweeperGroup = new THREE.Group();
    this.leftBroom = createBroomMesh(this.brassMat, this.cedarMat, -1);
    this.rightBroom = createBroomMesh(this.brassMat, this.cedarMat, 1);
    this.sweeperGroup.add(this.leftBroom, this.rightBroom);
    this.sweeperGroup.visible = false;
    this.scene.add(this.sweeperGroup);
  }

  /** Build dual high-contrast 3D beaded aiming arcs (amber natural curl + vivid cyan swept line). */
  setupAimHelpers() {
    this.aimGroup = new THREE.Group();
    this.aimDotCount = 38;
    const buildBeadTrack = (rimCol, fillCol, rOuter) => {
      const dots = [];
      const rimGeo = new THREE.CircleGeometry(rOuter * 1.24, 14);
      rimGeo.rotateX(-Math.PI * 0.5);
      const rimMat = new THREE.MeshBasicMaterial({ color: rimCol, transparent: true, opacity: 0.78, depthWrite: false });
      const oGeo = new THREE.CircleGeometry(rOuter, 14);
      oGeo.rotateX(-Math.PI * 0.5);
      const oMat = new THREE.MeshBasicMaterial({ color: fillCol, transparent: true, opacity: 0.96, depthWrite: false });
      for (let i = 0; i < this.aimDotCount; i++) {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(rimGeo, rimMat));
        const fill = new THREE.Mesh(oGeo, oMat);
        fill.position.y = 0.002;
        g.add(fill);
        g.visible = false;
        this.aimGroup.add(g);
        dots.push(g);
      }
      return dots;
    };

    // Track 1: High-contrast amber-gold natural curl arc over dark espresso rim
    this.naturalDots = buildBeadTrack(0x2e1b0d, 0xf2b530, 0.054);
    // Track 2: High-contrast vivid glacial cyan swept extension branch over deep navy rim
    this.sweptDots = buildBeadTrack(0x0c2d42, 0x1ebce8, 0.048);

    this.aimReticle = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 0.92, STONE.radius * 1.24, 36),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.02, 0.42), transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
    );
    this.aimReticle.rotation.x = -Math.PI * 0.5;
    this.aimReticle.position.y = 0.02;
    this.aimGroup.add(this.aimReticle);

    this.sweptReticle = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 0.84, STONE.radius * 1.12, 36),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 1.22, 1.5), transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
    );
    this.sweptReticle.rotation.x = -Math.PI * 0.5;
    this.sweptReticle.position.y = 0.019;
    this.aimGroup.add(this.sweptReticle);

    this.hackGhost = this.createGraniteStoneMesh('crimson');
    this.hackGhost.position.set(SHEET.releaseX, 0, 0);
    this.aimGroup.add(this.hackGhost);

    this.spinIndicator = new THREE.Mesh(
      new THREE.RingGeometry(STONE.radius * 1.32, STONE.radius * 1.56, 28, 1, 0, Math.PI * 1.35),
      new THREE.MeshBasicMaterial({ color: 0x4cc4ec, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    this.spinIndicator.rotation.x = -Math.PI * 0.5;
    this.spinIndicator.position.set(SHEET.releaseX, 0.018, 0);
    this.aimGroup.add(this.spinIndicator);

    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);
  }

  setupParticleSystem() {
    this.maxParticles = 280;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.maxParticles * 3), 3));
    const mat = new THREE.PointsMaterial({
      size: 0.105,
      map: createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(200,242,255,0)'),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  /** Apply visual lighting, fog, reflection strength & timber tint for one of the 3 Nordic rinks. */
  applyRinkTheme(preset) {
    if (!preset) return;
    this.scene.background.setHex(preset.bgHex);
    this.scene.fog.color.setHex(preset.fogHex);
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
    if (this.iceMaterial.userData.iceUniforms) {
      this.iceMaterial.userData.iceUniforms.uReflectStrength.value = preset.reflectionStrength;
    }
  }

  spawnBurst(x, z, count, kind = 'frost', dirX = 0, dirZ = 0) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'impact' ? 1.4 + Math.random() * 3.4 : 0.4 + Math.random() * 1.25;
      const spread = kind === 'impact' ? 0.24 : 0.14;
      this.particles.push({
        x: x + (Math.random() - 0.5) * spread,
        y: 0.05 + Math.random() * 0.09,
        z: z + (Math.random() - 0.5) * spread,
        vx: Math.cos(ang) * spd + dirX * 0.35,
        vy: kind === 'impact' ? 0.95 + Math.random() * 1.6 : 0.38 + Math.random() * 0.58,
        vz: Math.sin(ang) * spd + dirZ * 0.35,
        life: 0,
        maxLife: kind === 'impact' ? 0.48 + Math.random() * 0.32 : 0.30 + Math.random() * 0.25,
        color: kind === 'impact'
          ? (i % 3 === 0 ? [1.35, 1.05, 0.45] : [1.05, 1.22, 1.38])
          : [1.05, 1.32, 1.50],
      });
    }
    if (kind === 'impact') {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.06, 0.14, 32),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.4, 0.72), transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
      );
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(x, 0.022, z);
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, life: 0, maxLife: 0.44 });
      this.cameraShake = Math.min(0.14, this.cameraShake + 0.055);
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

  /** Project a 3D world point onto viewport CSS pixels for floating brass caliper distance tags. */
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

  /** Update dual trajectory arcs (natural amber curl + frost-cyan swept branch) during aiming. */
  updateAimOverlay(visible, team, spinDir, dualTraj) {
    this.aimGroup.visible = visible;
    if (!visible) return;
    const hMat = this.handleMats[team] || this.handleMats.crimson;
    this.hackGhost.children[2].material = hMat;
    this.hackGhost.children[3].material = hMat;
    this.hackGhost.children[4].material = hMat;
    this.hackGhost.rotation.y = this.elapsed * 0.9 * -spinDir;
    this.spinIndicator.scale.x = spinDir >= 0 ? 1 : -1;
    this.spinIndicator.rotation.z = this.elapsed * 2.2 * (spinDir >= 0 ? -1 : 1);

    const placeDots = (dots, reticle, traj, minX = -99) => {
      if (!traj || traj.points.length < 2) {
        dots.forEach((d) => { d.visible = false; });
        reticle.visible = false;
        return;
      }
      const pts = traj.points;
      for (let i = 0; i < dots.length; i++) {
        const t = i / Math.max(1, dots.length - 1);
        const fIdx = t * (pts.length - 1);
        const i0 = Math.floor(fIdx);
        const i1 = Math.min(pts.length - 1, i0 + 1);
        const frac = fIdx - i0;
        const px = pts[i0].x + (pts[i1].x - pts[i0].x) * frac;
        const pz = pts[i0].z + (pts[i1].z - pts[i0].z) * frac;
        const dot = dots[i];
        dot.position.set(px, 0.022, pz);
        const sc = 0.72 + Math.sin(t * Math.PI) * 0.45;
        dot.scale.set(sc, 1, sc);
        dot.visible = px >= minX;
      }
      reticle.position.set(traj.endX, 0.02, traj.endZ);
      reticle.visible = true;
    };

    placeDots(this.naturalDots, this.aimReticle, dualTraj?.natural);
    placeDots(this.sweptDots, this.sweptReticle, dualTraj?.swept, SHEET.nearHogX + 1.0);
  }

  /** Draw bold 3D brass radial measurement caliper beams & scoring rings on end summary. */
  updateEndCalipers(endSummary) {
    while (this.caliperGroup.children.length > 0) {
      const c = this.caliperGroup.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    if (!endSummary || !endSummary.ranked || endSummary.ranked.length === 0) return;

    const pivot = new THREE.Mesh(
      new THREE.RingGeometry(0.04, 0.095, 24),
      new THREE.MeshBasicMaterial({ color: 0xf6d272, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false })
    );
    pivot.rotation.x = -Math.PI * 0.5;
    pivot.position.set(SHEET.teeX, 0.026, SHEET.teeZ);
    this.caliperGroup.add(pivot);

    const topN = Math.min(4, endSummary.ranked.length);
    for (let i = 0; i < topN; i++) {
      const entry = endSummary.ranked[i];
      const isScoring = i < endSummary.points;
      const color = isScoring ? new THREE.Color(1.45, 1.15, 0.44) : 0x58aedd;
      const dx = entry.stone.x - SHEET.teeX;
      const dz = entry.stone.z - SHEET.teeZ;
      const len = Math.hypot(dx, dz);
      if (len > 0.05) {
        const beam = new THREE.Mesh(
          new THREE.PlaneGeometry(len, isScoring ? 0.046 : 0.024),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isScoring ? 0.96 : 0.56, depthWrite: false })
        );
        beam.rotation.x = -Math.PI * 0.5;
        beam.rotation.z = -Math.atan2(dz, dx);
        beam.position.set(SHEET.teeX + dx * 0.5, 0.024, SHEET.teeZ + dz * 0.5);
        this.caliperGroup.add(beam);

        if (i === endSummary.points || (isScoring && i === 0)) {
          const arc = new THREE.Mesh(
            new THREE.RingGeometry(Math.max(0.05, len - 0.022), len + 0.022, 64),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isScoring ? 0.72 : 0.40, side: THREE.DoubleSide, depthWrite: false })
          );
          arc.rotation.x = -Math.PI * 0.5;
          arc.position.set(SHEET.teeX, 0.019, SHEET.teeZ);
          this.caliperGroup.add(arc);
        }
      }
      if (isScoring) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(STONE.radius * 1.18, STONE.radius * 1.62, 36),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 0.48), transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false })
        );
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(entry.stone.x, 0.022, entry.stone.z);
        this.caliperGroup.add(ring);
      }
    }
  }

  /** Synchronize 3D stones, brooms, spare racks, trails, particles & camera rig. */
  syncWorld(world, dt = 1 / 60, snapCamera = false) {
    this.elapsed += dt;
    if (this.iceMaterial.userData.iceUniforms) {
      this.iceMaterial.userData.iceUniforms.uTime.value = this.elapsed;
    }
    this.glazeSurface.syncFromGlazeField(world.glaze);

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
      this.shotRockHalo.position.set(closest.x, 0.012, closest.z);
      const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.06;
      this.shotRockHalo.scale.set(pulse, pulse, 1);
      this.shotRockHalo.material.color.setHex(closest.team === 'crimson' ? 0xf66b60 : 0xf6c954);
      this.shotRockHalo.visible = true;
    } else {
      this.shotRockHalo.visible = false;
    }

    if (this.rackStones) {
      this.rackStones.crimson.forEach((m, idx) => { m.visible = idx < Math.min(4, world.remaining.crimson); });
      this.rackStones.ochre.forEach((m, idx) => { m.visible = idx < Math.min(4, world.remaining.ochre); });
    }

    this.animateTwinSweepers(world, dt);
    this.updateMotionWakes(world.stones);
    this.stepParticles(dt);
    this.updateCamera(world, dt, snapCamera);
  }

  animateTwinSweepers(world, dt) {
    const active = world.activeStone;
    if (world.phase === 'sliding' && world.sweepState.active && active && active.inPlay) {
      const spd = Math.hypot(active.vx, active.vz);
      if (spd > 0.14) {
        const dx = active.vx / spd;
        const dz = active.vz / spd;
        const ahead = STONE.radius + 0.34;
        const scrub = Math.sin(world.sweepState.phase) * 0.24;
        this.sweeperGroup.visible = true;
        this.sweeperGroup.position.set(active.x + dx * ahead, 0, active.z + dz * ahead);
        this.sweeperGroup.rotation.y = -Math.atan2(dz, dx);

        const mode = world.sweepState.mode;
        this.leftBroom.visible = mode === 'both' || mode === 'left';
        this.rightBroom.visible = mode === 'both' || mode === 'right';
        this.leftBroom.position.set(0.02, 0, -0.14 + scrub);
        this.rightBroom.position.set(0.18, 0, 0.14 - scrub);
        if (dt > 0) this.spawnBurst(active.x + dx * ahead, active.z + dz * ahead, 3, 'frost', dx, dz);
        return;
      }
    }
    this.sweeperGroup.visible = false;
  }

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
      if (spd < 0.45 && !s.isActiveDelivery) continue;
      const pts = s.trail.slice(-20);
      pts.push({ x: s.x, z: s.z });
      const n = pts.length;
      const verts = [];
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
        const w = (i / Math.max(1, n - 1)) * 0.095;
        verts.push(p.x - nx * w, 0.017, p.z - nz * w, p.x + nx * w, 0.017, p.z + nz * w);
        if (i < n - 1) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setIndex(indices);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: s.team === 'crimson' ? new THREE.Color(1.35, 0.58, 0.52) : new THREE.Color(1.4, 1.08, 0.48),
        transparent: true,
        opacity: Math.min(0.75, 0.28 + spd * 0.14),
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
      this.scene.add(mesh);
      this.recoilLines.push(mesh);
    }
  }

  stepParticles(dt) {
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
      sw.mesh.scale.setScalar(1 + t * 5.8);
      sw.mesh.material.opacity = (1 - t) * 0.92;
    }
  }

  updateCamera(world, dt, snap = false) {
    const tPos = new THREE.Vector3();
    const tLook = new THREE.Vector3();
    if (this.cameraMode === 'topdown') {
      tPos.set(0.35, 13.8, 0.01);
      tLook.set(0.35, 0.0, 0.0);
    } else if (this.cameraMode === 'house') {
      // Dramatic ~52° 3D close-up right over the House rings (showcases planar ice reflections & impact!)
      tPos.set(SHEET.teeX - 1.55, 4.15, 3.05);
      tLook.set(SHEET.teeX + 0.12, 0.08, -0.04);
    } else if (this.cameraMode === 'broadcast') {
      const fx = world.activeStone && world.activeStone.inPlay ? world.activeStone.x : SHEET.releaseX;
      tPos.set(Math.min(1.2, fx - 4.0), 2.35, 0.25);
      tLook.set(Math.min(SHEET.teeX + 1.0, fx + 5.6), 0.1, 0.0);
    } else if (world.phase === 'aiming' && world.isHumanTurn()) {
      // Slightly wider overhead while aiming so the hack stone at x=-6.2 stays clearly inside left edge
      tPos.set(-0.25, 12.95, 3.65);
      tLook.set(-0.15, 0.0, -0.05);
    } else {
      // Flagship Tight Overhead 3D (~38% larger house & stones, lush cedar boards & spare racks!)
      tPos.set(0.62, 11.35, 3.28);
      tLook.set(0.72, 0.0, -0.04);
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

  /** Execute planar reflection pass -> HDR Bloom & Vignette main pass -> House Zoom PiP inset. */
  render() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;

    // 1. Real-time planar ice reflection pass (stones, handles, brooms, rails & pavilion lamps)
    this.reflector.renderMirroredIcePass(this.renderer, this.scene, this.camera, this.camLook, [
      this.iceMesh, this.trailMesh, this.deckMesh, this.aimGroup, this.caliperGroup, this.shotRockHalo, ...this.recoilLines,
    ]);

    // 2. Main 3D scene -> HDR Bloom -> Warm Nordic Vignette -> Screen
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.postFx.renderBloomAndVignette(this.scene, this.camera);

    // 3. Crisp top-left orthographic House Close-Up PiP rendered directly over final screen
    if (this.housePipEnabled && this.cameraMode !== 'house') {
      const pipSize = Math.round(Math.min(w, h) * 0.235);
      const pipX = 22;
      const pipY = h - pipSize - 128;
      this.renderer.setScissorTest(true);
      this.renderer.setScissor(pipX, pipY, pipSize, pipSize);
      this.renderer.setViewport(pipX, pipY, pipSize, pipSize);
      this.renderer.render(this.scene, this.housePipCamera);
      this.renderer.setScissorTest(false);
    }
  }
}
