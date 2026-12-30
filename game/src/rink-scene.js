// Fjord & Granite — Three.js 3D PBR Nordic Cedar Pavilion diorama, LatheGeometry granite stones,
// procedural PMREM lighting, animated twin curling brooms, frost/collision FX & House Zoom PiP.

import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, SHEET, STONE, TEAMS } from './config.js';
import { createParallaxIceMaterial } from './ice-shader.js';
import {
  createCedarBoardTexture,
  createGalleryFloorTexture,
  createGraniteTextureSet,
  createIceSheetAlbedo,
  createPebbleNormalMap,
  LiveGlazeSurface,
} from './ice-textures.js';

/** Build an asset-free procedural Nordic cedar pavilion radiance environment via PMREMGenerator. */
function buildPavilionEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x28211b);

  // Warm timber walls & ceiling shell
  const shellGeo = new THREE.BoxGeometry(28, 12, 18);
  const shellMat = new THREE.MeshBasicMaterial({ color: 0x3b2a1e, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(shellGeo, shellMat));

  // Cool bright Nordic ice floor bounce
  const floorGeo = new THREE.PlaneGeometry(24, 14);
  const floorMat = new THREE.MeshBasicMaterial({ color: 0xdcebf5 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.y = -4;
  envScene.add(floor);

  // Warm overhead pendant light strips & cool skylight clerestory panels
  const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.9, 2.0) });
  const coolMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.7, 3.4) });

  for (const lx of [-8, -2.5, 3.0, 8.2]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.85), warmMat);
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
  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return envRT.texture;
}

/** Create shared LatheGeometry granite body & ergonomic glossy handle geometries. */
function createStoneGeometries() {
  const r = STONE.radius;
  const h = STONE.height;
  // Regulation beveled Ailsa Craig granite profile
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(r * 0.58, 0.0),
    new THREE.Vector2(r * 0.78, h * 0.07),
    new THREE.Vector2(r * 0.96, h * 0.26),
    new THREE.Vector2(r * 1.0, h * 0.42),
    new THREE.Vector2(r * 1.0, h * 0.58),
    new THREE.Vector2(r * 0.94, h * 0.76),
    new THREE.Vector2(r * 0.78, h * 0.92),
    new THREE.Vector2(r * 0.52, h * 0.99),
    new THREE.Vector2(0.0, h),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 36);

  // Curved gooseneck handle via smooth Catmull-Rom tube
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, h * 0.95, 0),
    new THREE.Vector3(0, h + STONE.handleHeight * 0.72, 0),
    new THREE.Vector3(r * 0.16, h + STONE.handleHeight, 0),
    new THREE.Vector3(r * 0.64, h + STONE.handleHeight * 0.96, 0),
    new THREE.Vector3(r * 0.80, h + STONE.handleHeight * 0.78, 0),
  ]);
  const handleGeo = new THREE.TubeGeometry(curve, 22, r * 0.135, 14, false);

  // Colored collar ring around the top crown for unmistakable overhead team contrast
  const collarGeo = new THREE.CylinderGeometry(r * 0.56, r * 0.66, h * 0.14, 32);
  const boltGeo = new THREE.CylinderGeometry(r * 0.14, r * 0.14, h * 0.06, 16);
  const capGeo = new THREE.SphereGeometry(r * 0.145, 12, 12);

  // Ground contact shadow + subtle under-ice mirrored reflection disc
  const shadowGeo = new THREE.CircleGeometry(r * 1.18, 28);
  const reflectGeo = new THREE.CircleGeometry(r * 0.96, 28);

  return { bodyGeo, handleGeo, collarGeo, boltGeo, capGeo, shadowGeo, reflectGeo };
}

/** Create a crisp, high-craft 3D Nordic cedar-and-carbon curling broom for overhead clarity. */
function createBroomMesh(brassMat, cedarMat, sideSign = 1) {
  const group = new THREE.Group();

  // Contact shadow right under sweeping pad
  const padShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.38),
    new THREE.MeshBasicMaterial({ color: 0x0d1b28, transparent: true, opacity: 0.30, depthWrite: false })
  );
  padShadow.rotation.x = -Math.PI * 0.5;
  padShadow.position.y = 0.009;
  group.add(padShadow);

  // Sculpted carbon-navy curling broom head
  const headBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.044, 0.33),
    new THREE.MeshStandardMaterial({ color: 0x162433, roughness: 0.55, metalness: 0.14 })
  );
  headBase.position.y = 0.026;
  headBase.castShadow = true;
  group.add(headBase);

  // Bright gold-brass trim cap & club crimson accent stripe so broom pops sharply at thumbnail size
  const padAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.146, 0.018, 0.30),
    new THREE.MeshStandardMaterial({ color: 0xe8b954, roughness: 0.28, metalness: 0.42 })
  );
  padAccent.position.y = 0.052;
  group.add(padAccent);

  const centerStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.022, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xb9282c, roughness: 0.3, metalness: 0.1 })
  );
  centerStripe.position.y = 0.054;
  group.add(centerStripe);

  // Brass swivel joint
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.09, 12), brassMat);
  ferrule.position.set(0, 0.095, 0);
  group.add(ferrule);

  // Symmetric outward-angled cedar & carbon handle balanced cleanly for steep overhead framing
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.18, 12), cedarMat);
  shaft.position.set(-0.22, 0.46, sideSign * 0.36);
  shaft.rotation.x = sideSign * 0.56;
  shaft.rotation.z = 0.36;
  shaft.castShadow = true;
  group.add(shaft);

  // Dark leather top grip cap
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

/** Soft radial canvas gradient texture for stone contact shadows & particles. */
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
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Full 3D PBR rink renderer managing scene, stones, brooms, particles, aim guides & cameras. */
export class RinkScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Clean deterministic browser screenshot captures
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f1915);
    this.scene.fog = new THREE.FogExp2(0x1f1915, 0.018);
    this.scene.environment = buildPavilionEnvironment(this.renderer);

    // Primary camera (supports smooth transition across 4 tactical/broadcast modes)
    this.cameraMode = 'overhead';
    this.camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 80);
    this.camPos = new THREE.Vector3(-0.3, 13.8, 3.85);
    this.camLook = new THREE.Vector3(-0.2, 0.0, 0.05);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Secondary orthographic House Close-Up PiP camera (for precision aiming & takeouts)
    this.housePipEnabled = false;
    this.housePipCamera = new THREE.OrthographicCamera(-2.35, 2.35, 2.35, -2.35, 0.1, 30);
    this.housePipCamera.position.set(SHEET.teeX, 12, 0);
    this.housePipCamera.up.set(0, 0, -1);
    this.housePipCamera.lookAt(SHEET.teeX, 0, 0);

    // Raycast plane for accurate mouse aiming onto the 3D ice surface
    this.icePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.raycaster = new THREE.Raycaster();

    this.stoneMeshes = new Map();
    this.particles = [];
    this.shockwaves = [];
    this.recoilLines = [];
    this.caliperGroup = new THREE.Group();
    this.scene.add(this.caliperGroup);

    this.cameraShake = 0;
    this.elapsed = 0;

    this.setupLights();
    this.setupRinkArchitecture();
    this.setupStoneAssets();
    this.setupSweepers();
    this.setupAimHelpers();
    this.setupParticleSystem();
    this.resize();
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xf3f8ff, 0x5c3a24, 0.78);
    this.scene.add(hemi);

    // Warm primary overhead Nordic pavilion directional key light casting crisp soft stone shadows
    const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.55);
    keyLight.position.set(-2.2, 14.5, 5.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -9.5;
    keyLight.shadow.camera.right = 9.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 2.5;
    this.scene.add(keyLight);

    // Cool skylight rim accent from opposite wing to highlight granite edges & wet glaze
    const rimLight = new THREE.DirectionalLight(0xcbe6ff, 0.65);
    rimLight.position.set(6.5, 8.0, -6.5);
    this.scene.add(rimLight);

    // Focused warm brass house spotlight highlighting the 12-ft scoring rings
    const houseSpot = new THREE.PointLight(0xffebd0, 8.5, 14, 1.6);
    houseSpot.position.set(SHEET.teeX, 4.6, 0.0);
    this.scene.add(houseSpot);
  }

  setupRinkArchitecture() {
    this.glazeSurface = new LiveGlazeSurface();
    const iceAlbedo = createIceSheetAlbedo();
    const pebbleNormal = createPebbleNormalMap();
    this.cedarTex = createCedarBoardTexture();

    this.iceMaterial = createParallaxIceMaterial({
      albedoMap: iceAlbedo,
      pebbleNormalMap: pebbleNormal,
      glazeTexture: this.glazeSurface.glazeTexture,
    });

    const sheetW = SHEET.maxX - SHEET.minX;
    const sheetD = SHEET.halfWidth * 2;
    const centerX = (SHEET.minX + SHEET.maxX) * 0.5;

    // 1. Primary parallax pebbled ice sheet
    const iceGeo = new THREE.PlaneGeometry(sheetW, sheetD, 1, 1);
    this.iceMesh = new THREE.Mesh(iceGeo, this.iceMaterial);
    this.iceMesh.rotation.x = -Math.PI * 0.5;
    this.iceMesh.position.set(centerX, 0, 0);
    this.iceMesh.receiveShadow = true;
    this.scene.add(this.iceMesh);

    // 2. Crisp visual brush-trail & scrub-chevron sheen overlay
    const trailMat = new THREE.MeshBasicMaterial({
      map: this.glazeSurface.trailTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.96,
    });
    const trailMesh = new THREE.Mesh(new THREE.PlaneGeometry(sheetW, sheetD), trailMat);
    trailMesh.rotation.x = -Math.PI * 0.5;
    trailMesh.position.set(centerX, 0.003, 0);
    this.scene.add(trailMesh);

    // 3. Warm Scandinavian cedar bumper boards framing all four edges
    this.cedarMat = new THREE.MeshStandardMaterial({
      map: this.cedarTex,
      roughness: 0.58,
      metalness: 0.04,
    });
    this.darkTimberMat = new THREE.MeshStandardMaterial({
      color: 0x3b2619,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a85a,
      roughness: 0.24,
      metalness: 0.86,
    });

    const railH = 0.24;
    const railThick = 0.26;
    const longRailGeo = new THREE.BoxGeometry(sheetW + railThick * 2, railH, railThick);
    const shortRailGeo = new THREE.BoxGeometry(railThick, railH, sheetD);

    const northRail = new THREE.Mesh(longRailGeo, this.cedarMat);
    northRail.position.set(centerX, railH * 0.45, -SHEET.halfWidth - railThick * 0.5);
    northRail.castShadow = true;
    northRail.receiveShadow = true;
    this.scene.add(northRail);

    const southRail = new THREE.Mesh(longRailGeo, this.cedarMat);
    southRail.position.set(centerX, railH * 0.45, SHEET.halfWidth + railThick * 0.5);
    southRail.castShadow = true;
    southRail.receiveShadow = true;
    this.scene.add(southRail);

    const westRail = new THREE.Mesh(shortRailGeo, this.cedarMat);
    westRail.position.set(SHEET.minX - railThick * 0.5, railH * 0.45, 0);
    westRail.castShadow = true;
    westRail.receiveShadow = true;
    this.scene.add(westRail);

    const eastRail = new THREE.Mesh(shortRailGeo, this.cedarMat);
    eastRail.position.set(SHEET.maxX + railThick * 0.5, railH * 0.45, 0);
    eastRail.castShadow = true;
    eastRail.receiveShadow = true;
    this.scene.add(eastRail);

    // Brushed brass top trim strips along north & south cedar rails
    const brassStripGeo = new THREE.BoxGeometry(sheetW + railThick * 1.4, 0.018, 0.042);
    for (const sz of [-SHEET.halfWidth - railThick * 0.5, SHEET.halfWidth + railThick * 0.5]) {
      const strip = new THREE.Mesh(brassStripGeo, this.brassMat);
      strip.position.set(centerX, railH * 0.96, sz);
      this.scene.add(strip);
    }

    // Brass yardage line markers embedded in the cedar boards at Hog, Tee & Back lines
    const markerGeo = new THREE.BoxGeometry(0.11, 0.025, 0.24);
    for (const mx of [SHEET.nearHogX, SHEET.farHogX, SHEET.teeX, SHEET.backLineX]) {
      for (const sz of [-SHEET.halfWidth - railThick * 0.5, SHEET.halfWidth + railThick * 0.5]) {
        const stud = new THREE.Mesh(markerGeo, this.brassMat);
        stud.position.set(mx, railH * 0.97, sz);
        this.scene.add(stud);
      }
    }

    // Brass corner joinery brackets
    const cornerGeo = new THREE.BoxGeometry(0.32, railH + 0.02, 0.32);
    for (const cx of [SHEET.minX - railThick * 0.5, SHEET.maxX + railThick * 0.5]) {
      for (const cz of [-SHEET.halfWidth - railThick * 0.5, SHEET.halfWidth + railThick * 0.5]) {
        const bracket = new THREE.Mesh(cornerGeo, this.brassMat);
        bracket.position.set(cx, railH * 0.46, cz);
        this.scene.add(bracket);
      }
    }

    // Dark rubber twin curling hacks embedded behind release point
    const hackMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.82, metalness: 0.05 });
    const hackGeo = new THREE.BoxGeometry(0.14, 0.06, 0.22);
    for (const hz of [-0.18, 0.18]) {
      const hack = new THREE.Mesh(hackGeo, hackMat);
      hack.position.set(SHEET.hackX - 0.14, 0.025, hz);
      hack.castShadow = true;
      this.scene.add(hack);
    }

    // Surrounding warm Nordic planked timber club gallery deck framing the rink
    const floorTex = createGalleryFloorTexture();
    const deckMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.76, metalness: 0.04 });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), deckMat);
    deck.rotation.x = -Math.PI * 0.5;
    deck.position.set(centerX, -0.04, 0);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Warm golden ambient lantern light pools projected softly onto the Nordic timber deck
    const poolTex = createRadialGlowTexture('rgba(255, 206, 124, 0.34)', 'rgba(255, 206, 124, 0)');
    const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false });
    const sconceGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe0a3 });
    for (const lx of [-5.8, -1.8, 2.2, 5.8]) {
      for (const lz of [-3.35, 3.35]) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.2), poolMat);
        pool.rotation.x = -Math.PI * 0.5;
        pool.position.set(lx, -0.032, lz);
        this.scene.add(pool);

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.42, 10), this.darkTimberMat);
        post.position.set(lx, 0.16, lz);
        this.scene.add(post);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.08, 12), this.brassMat);
        cap.position.set(lx, 0.40, lz);
        this.scene.add(cap);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), sconceGlowMat);
        bulb.position.set(lx, 0.45, lz);
        this.scene.add(bulb);
      }
    }

    // Carved wooden club stone racks beside the near delivery apron holding spare team stones
    this.stoneRackGroup = new THREE.Group();
    const rackGeo = new THREE.BoxGeometry(2.1, 0.09, 0.46);
    for (const rz of [-3.05, 3.05]) {
      const rack = new THREE.Mesh(rackGeo, this.cedarMat);
      rack.position.set(-5.6, 0.02, rz);
      rack.receiveShadow = true;
      this.stoneRackGroup.add(rack);
    }
    this.scene.add(this.stoneRackGroup);
  }

  setupStoneAssets() {
    this.stoneGeos = createStoneGeometries();
    const graniteTex = createGraniteTextureSet();

    this.graniteMat = new THREE.MeshStandardMaterial({
      map: graniteTex.map,
      roughnessMap: graniteTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.08,
      envMapIntensity: 1.15,
    });

    this.handleMats = {
      crimson: new THREE.MeshPhysicalMaterial({
        color: TEAMS.crimson.handleHex,
        roughness: 0.14,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
      ochre: new THREE.MeshPhysicalMaterial({
        color: TEAMS.ochre.handleHex,
        roughness: 0.14,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
    };

    const shadowTex = createRadialGlowTexture('rgba(15, 28, 42, 0.44)', 'rgba(15, 28, 42, 0)');
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

    const reflectTex = createRadialGlowTexture('rgba(205, 224, 240, 0.24)', 'rgba(205, 224, 240, 0)');
    this.reflectMat = new THREE.MeshBasicMaterial({ map: reflectTex, transparent: true, depthWrite: false });

    // Glowing golden shot-rock halo ring around the stone closest to the button
    const haloGeo = new THREE.RingGeometry(STONE.radius * 1.18, STONE.radius * 1.48, 36);
    this.shotRockHalo = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({ color: 0xf4c454, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    this.shotRockHalo.rotation.x = -Math.PI * 0.5;
    this.shotRockHalo.position.y = 0.008;
    this.shotRockHalo.visible = false;
    this.scene.add(this.shotRockHalo);

    // Populate spare granite stones resting neatly in the wooden club apron stone racks
    this.rackStones = { crimson: [], ochre: [] };
    for (let i = 0; i < 4; i++) {
      const cr = this.createStoneMesh('crimson');
      cr.position.set(-6.3 + i * 0.46, 0.05, -3.05);
      cr.rotation.y = 0.4 + i * 0.3;
      this.scene.add(cr);
      this.rackStones.crimson.push(cr);

      const oc = this.createStoneMesh('ochre');
      oc.position.set(-6.3 + i * 0.46, 0.05, 3.05);
      oc.rotation.y = -0.3 - i * 0.35;
      this.scene.add(oc);
      this.rackStones.ochre.push(oc);
    }
  }

  /** Construct an individual 3D granite curling stone mesh with handle & shadow. */
  createStoneMesh(team) {
    const root = new THREE.Group();

    const shadow = new THREE.Mesh(this.stoneGeos.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI * 0.5;
    shadow.position.set(0.025, 0.005, 0.025);
    root.add(shadow);

    const reflection = new THREE.Mesh(this.stoneGeos.reflectGeo, this.reflectMat);
    reflection.rotation.x = -Math.PI * 0.5;
    reflection.position.set(-0.015, 0.004, -0.015);
    root.add(reflection);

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
    bolt.position.y = STONE.height + 0.014;
    root.add(bolt);

    return root;
  }

  setupSweepers() {
    this.sweeperGroup = new THREE.Group();
    this.leftBroom = createBroomMesh(this.brassMat, this.cedarMat, -1);
    this.rightBroom = createBroomMesh(this.brassMat, this.cedarMat, 1);
    this.sweeperGroup.add(this.leftBroom);
    this.sweeperGroup.add(this.rightBroom);
    this.sweeperGroup.visible = false;
    this.scene.add(this.sweeperGroup);
  }

  setupAimHelpers() {
    this.aimGroup = new THREE.Group();

    // High-visibility beaded 3D trajectory arc (renders crisp thickness on Windows ANGLE WebGL!)
    this.aimDotCount = 42;
    this.aimDots = [];
    const dotGeo = new THREE.CircleGeometry(0.056, 14);
    dotGeo.rotateX(-Math.PI * 0.5);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xe9b94f, transparent: true, opacity: 0.96, depthWrite: false });
    const coreDotGeo = new THREE.CircleGeometry(0.028, 12);
    coreDotGeo.rotateX(-Math.PI * 0.5);
    const coreDotMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2, transparent: true, opacity: 0.94, depthWrite: false });

    for (let i = 0; i < this.aimDotCount; i++) {
      const holder = new THREE.Group();
      holder.add(new THREE.Mesh(dotGeo, dotMat));
      const inner = new THREE.Mesh(coreDotGeo, coreDotMat);
      inner.position.y = 0.002;
      holder.add(inner);
      holder.visible = false;
      this.aimGroup.add(holder);
      this.aimDots.push(holder);
    }

    // Target landing reticle ring at predicted rest coordinate
    const targetGeo = new THREE.RingGeometry(STONE.radius * 0.92, STONE.radius * 1.24, 36);
    this.aimReticle = new THREE.Mesh(
      targetGeo,
      new THREE.MeshBasicMaterial({ color: 0xf4cc68, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
    );
    this.aimReticle.rotation.x = -Math.PI * 0.5;
    this.aimReticle.position.y = 0.02;
    this.aimGroup.add(this.aimReticle);

    // Ghost stone sitting at the delivery hack showing team color & spin arrow
    this.hackGhost = this.createStoneMesh('crimson');
    this.hackGhost.position.set(SHEET.releaseX, 0, 0);
    this.aimGroup.add(this.hackGhost);

    // Curl direction arc ring around hack stone
    const spinRingGeo = new THREE.RingGeometry(STONE.radius * 1.32, STONE.radius * 1.56, 28, 1, 0, Math.PI * 1.35);
    this.spinIndicator = new THREE.Mesh(
      spinRingGeo,
      new THREE.MeshBasicMaterial({ color: 0x4cc4ec, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    this.spinIndicator.rotation.x = -Math.PI * 0.5;
    this.spinIndicator.position.set(SHEET.releaseX, 0.018, 0);
    this.aimGroup.add(this.spinIndicator);

    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);
  }

  setupParticleSystem() {
    this.maxParticles = 260;
    const positions = new Float32Array(this.maxParticles * 3);
    const colors = new Float32Array(this.maxParticles * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const sprite = createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(200,240,255,0)');
    const mat = new THREE.PointsMaterial({
      size: 0.14,
      map: sprite,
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

  /** Emit ice-crystal frost spray during sweeping or granite spark chips on stone impact. */
  spawnBurst(x, z, count, kind = 'frost', dirX = 0, dirZ = 0) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'impact' ? 0.9 + Math.random() * 2.6 : 0.35 + Math.random() * 1.15;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.14,
        y: 0.03 + Math.random() * 0.06,
        z: z + (Math.random() - 0.5) * 0.14,
        vx: Math.cos(ang) * spd + dirX * 0.3,
        vy: kind === 'impact' ? 0.8 + Math.random() * 1.4 : 0.35 + Math.random() * 0.55,
        vz: Math.sin(ang) * spd + dirZ * 0.3,
        life: 0,
        maxLife: kind === 'impact' ? 0.45 + Math.random() * 0.3 : 0.30 + Math.random() * 0.25,
        color: kind === 'impact'
          ? (i % 3 === 0 ? [1.0, 0.84, 0.46] : [0.88, 0.96, 1.0])
          : [0.78, 0.95, 1.0],
      });
    }

    if (kind === 'impact') {
      const ringGeo = new THREE.RingGeometry(0.06, 0.12, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffdf9a,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(x, 0.02, z);
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, life: 0, maxLife: 0.42 });
      this.cameraShake = Math.min(0.14, this.cameraShake + 0.055);
    }
  }

  /** Project a mouse event's normalized screen coords onto the Y = 0 ice sheet plane. */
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

  setCameraMode(mode) {
    this.cameraMode = mode;
  }

  setHousePip(enabled) {
    this.housePipEnabled = Boolean(enabled);
  }

  /** Update the visual curved aiming arc, hack ghost stone & spin indicator. */
  updateAimOverlay(visible, team, spinDir, trajectory) {
    this.aimGroup.visible = visible;
    if (!visible) return;

    // Update hack ghost handle material for active team
    const hMat = this.handleMats[team] || this.handleMats.crimson;
    this.hackGhost.children[3].material = hMat;
    this.hackGhost.children[4].material = hMat;
    this.hackGhost.children[5].material = hMat;
    this.hackGhost.rotation.y = this.elapsed * 0.9 * -spinDir;

    this.spinIndicator.scale.x = spinDir >= 0 ? 1 : -1;
    this.spinIndicator.rotation.z = this.elapsed * 2.2 * (spinDir >= 0 ? -1 : 1);

    if (trajectory && trajectory.points.length >= 2) {
      const pts = trajectory.points;
      for (let i = 0; i < this.aimDotCount; i++) {
        const t = i / Math.max(1, this.aimDotCount - 1);
        const fIdx = t * (pts.length - 1);
        const i0 = Math.floor(fIdx);
        const i1 = Math.min(pts.length - 1, i0 + 1);
        const frac = fIdx - i0;
        const px = pts[i0].x + (pts[i1].x - pts[i0].x) * frac;
        const pz = pts[i0].z + (pts[i1].z - pts[i0].z) * frac;
        const dot = this.aimDots[i];
        dot.position.set(px, 0.022, pz);
        const sc = 0.72 + Math.sin(t * Math.PI) * 0.45;
        dot.scale.set(sc, 1, sc);
        dot.visible = true;
      }
      this.aimReticle.position.set(trajectory.endX, 0.02, trajectory.endZ);
      this.aimReticle.visible = true;
    } else {
      for (const dot of this.aimDots) dot.visible = false;
      this.aimReticle.visible = false;
    }
  }

  /** Draw bold 3D brass radial measurement caliper beams & rings from Button on end summary. */
  updateEndCalipers(endSummary) {
    while (this.caliperGroup.children.length > 0) {
      const c = this.caliperGroup.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    if (!endSummary || !endSummary.ranked || endSummary.ranked.length === 0) return;

    // Central brass button pivot pin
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
      const color = isScoring ? 0xf6ce64 : 0x56a3cc;

      // Crisp 3D ribbon beam (not 1px GL line!) from button center to stone center
      const dx = entry.stone.x - SHEET.teeX;
      const dz = entry.stone.z - SHEET.teeZ;
      const len = Math.hypot(dx, dz);
      if (len > 0.05) {
        const beam = new THREE.Mesh(
          new THREE.PlaneGeometry(len, isScoring ? 0.046 : 0.026),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isScoring ? 0.95 : 0.58, depthWrite: false })
        );
        beam.rotation.x = -Math.PI * 0.5;
        beam.rotation.z = -Math.atan2(dz, dx);
        beam.position.set(SHEET.teeX + dx * 0.5, 0.024, SHEET.teeZ + dz * 0.5);
        this.caliperGroup.add(beam);

        // Sweeping brass caliper compass arc at exact radial distance of the closest opponent rock
        if (i === endSummary.points || (isScoring && i === 0)) {
          const arc = new THREE.Mesh(
            new THREE.RingGeometry(Math.max(0.05, len - 0.022), len + 0.022, 64),
            new THREE.MeshBasicMaterial({
              color: isScoring ? 0xf6ce64 : 0x58aedd,
              transparent: true,
              opacity: isScoring ? 0.72 : 0.42,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          arc.rotation.x = -Math.PI * 0.5;
          arc.position.set(SHEET.teeX, 0.019, SHEET.teeZ);
          this.caliperGroup.add(arc);
        }
      }

      // Bright golden scoring halo around every scoring granite stone
      if (isScoring) {
        const ringGeo = new THREE.RingGeometry(STONE.radius * 1.18, STONE.radius * 1.62, 36);
        const ring = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({ color: 0xf7cf65, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false })
        );
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(entry.stone.x, 0.022, entry.stone.z);
        this.caliperGroup.add(ring);
      }
    }
  }

  /** Synchronize all 3D stone meshes, sweepers, glaze surface, trails & particles to simulation state. */
  syncWorld(world, dt = 1 / 60, snapCamera = false) {
    this.elapsed += dt;
    if (this.iceMaterial.userData.iceUniforms) {
      this.iceMaterial.userData.iceUniforms.uTime.value = this.elapsed;
    }

    // 1. Sync persistent brush glaze & scrub trail textures
    this.glazeSurface.syncFromGlazeField(world.glaze);

    // 2. Reconcile 3D stone meshes with world.stones
    const activeIds = new Set();
    for (const s of world.stones) {
      if (!s.inPlay) continue;
      activeIds.add(s.id);
      let mesh = this.stoneMeshes.get(s.id);
      if (!mesh) {
        mesh = this.createStoneMesh(s.team);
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

    // 3. Shot-rock halo on closest in-house stone
    const house = world.getHouseSummary();
    if (house.ranked.length > 0 && world.phase !== 'end_summary' && world.phase !== 'match_over') {
      const closest = house.ranked[0].stone;
      this.shotRockHalo.position.set(closest.x, 0.012, closest.z);
      const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.06;
      this.shotRockHalo.scale.set(pulse, pulse, 1);
      this.shotRockHalo.material.color.setHex(closest.team === 'crimson' ? 0xf2645a : 0xf4c454);
      this.shotRockHalo.visible = true;
    } else {
      this.shotRockHalo.visible = false;
    }

    // Sync visible spare stones in the wooden club apron racks
    if (this.rackStones) {
      this.rackStones.crimson.forEach((m, idx) => { m.visible = idx < Math.min(4, world.remaining.crimson); });
      this.rackStones.ochre.forEach((m, idx) => { m.visible = idx < Math.min(4, world.remaining.ochre); });
    }

    // 4. Animated twin 3D brooms sweeping ahead of active sliding stone
    const active = world.activeStone;
    if (world.phase === 'sliding' && world.sweepState.active && active && active.inPlay) {
      const spd = Math.hypot(active.vx, active.vz);
      if (spd > 0.14) {
        const dx = active.vx / spd;
        const dz = active.vz / spd;
        const heading = Math.atan2(dz, dx);
        const ahead = STONE.radius + 0.34;
        const scrub = Math.sin(world.sweepState.phase) * 0.24;

        this.sweeperGroup.visible = true;
        this.sweeperGroup.position.set(active.x + dx * ahead, 0, active.z + dz * ahead);
        this.sweeperGroup.rotation.y = -heading;

        const mode = world.sweepState.mode;
        this.leftBroom.visible = mode === 'both' || mode === 'left';
        this.rightBroom.visible = mode === 'both' || mode === 'right';
        this.leftBroom.position.set(0.02, 0, -0.14 + scrub);
        this.rightBroom.position.set(0.18, 0, 0.14 - scrub);

        // Emit subtle glinting ice-crystal spray while scrubbing
        if (dt > 0) {
          this.spawnBurst(active.x + dx * ahead, active.z + dz * ahead, 3, 'frost', dx, dz);
        }
      } else {
        this.sweeperGroup.visible = false;
      }
    } else {
      this.sweeperGroup.visible = false;
    }

    // 5. Render translucent velocity wakes behind fast-moving stones (great visual clarity during takeouts!)
    this.updateMotionWakes(world.stones);

    // 6. Step frost & granite impact particles + shockwaves
    this.stepParticles(dt);

    // 7. Smooth camera framing for current view mode
    this.updateCamera(world, dt, snapCamera);
  }

  /** Build crisp tapered 3D motion-wake ribbons behind fast-sliding & recoiling stones. */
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
        let tx = next.x - prev.x;
        let tz = next.z - prev.z;
        const tLen = Math.hypot(tx, tz) || 1;
        tx /= tLen;
        tz /= tLen;
        const nx = -tz;
        const nz = tx;
        const w = (i / Math.max(1, n - 1)) * 0.085;
        verts.push(p.x - nx * w, 0.017, p.z - nz * w);
        verts.push(p.x + nx * w, 0.017, p.z + nz * w);
        if (i < n - 1) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setIndex(indices);
      const col = s.team === 'crimson' ? 0xf57d76 : 0xf7cf6d;
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: Math.min(0.68, 0.24 + spd * 0.14),
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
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
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 4.2 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.01, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i];
        const fade = 1 - p.life / p.maxLife;
        posArr[i * 3] = p.x;
        posArr[i * 3 + 1] = p.y;
        posArr[i * 3 + 2] = p.z;
        colArr[i * 3] = p.color[0] * fade;
        colArr[i * 3 + 1] = p.color[1] * fade;
        colArr[i * 3 + 2] = p.color[2] * fade;
      } else {
        posArr[i * 3] = 0;
        posArr[i * 3 + 1] = -20;
        posArr[i * 3 + 2] = 0;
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
      const sc = 1 + t * 5.2;
      sw.mesh.scale.set(sc, sc, 1);
      sw.mesh.material.opacity = (1 - t) * 0.85;
    }
  }

  updateCamera(world, dt, snap = false) {
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    if (this.cameraMode === 'topdown') {
      targetPos.set(-0.2, 16.4, 0.01);
      targetLook.set(-0.2, 0.0, 0.0);
    } else if (this.cameraMode === 'house') {
      targetPos.set(SHEET.teeX - 1.35, 6.2, 2.35);
      targetLook.set(SHEET.teeX, 0.05, 0.0);
    } else if (this.cameraMode === 'broadcast') {
      const followX = world.activeStone && world.activeStone.inPlay ? world.activeStone.x : SHEET.releaseX;
      targetPos.set(Math.min(1.2, followX - 4.2), 2.35, 0.25);
      targetLook.set(Math.min(SHEET.teeX + 1.0, followX + 5.8), 0.1, 0.0);
    } else {
      // Default: Steep ~74° Panoramic Overhead framing the whole curling sheet + cedar boards cleanly!
      targetPos.set(-0.2, 14.3, 3.95);
      targetLook.set(-0.2, 0.0, -0.08);
    }

    const alpha = snap ? 1.0 : Math.min(1, dt * 6.5);
    this.camPos.lerp(targetPos, alpha);
    this.camLook.lerp(targetLook, alpha);

    // Subtle impact camera shake
    let shakeX = 0;
    let shakeZ = 0;
    if (this.cameraShake > 0.002) {
      shakeX = (Math.random() - 0.5) * this.cameraShake;
      shakeZ = (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake *= Math.max(0, 1 - dt * 11);
    }

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y, this.camPos.z + shakeZ);
    this.camera.lookAt(this.camLook);
  }

  resize() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** Render main 3D scene plus optional top-right orthographic House Close-Up PiP viewport. */
  render() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;

    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.render(this.scene, this.camera);

    if (this.housePipEnabled && this.cameraMode !== 'house') {
      // Park House Zoom PiP cleanly on the TOP-LEFT apron (never overlaps the right-side House!)
      const pipSize = Math.round(Math.min(w, h) * 0.235);
      const marginX = 22;
      const topOffset = 128; // Leaves 22px crisp cedar title strip above the WebGL inset
      const pipX = marginX;
      const pipY = h - pipSize - topOffset;

      this.renderer.setScissorTest(true);
      this.renderer.setScissor(pipX, pipY, pipSize, pipSize);
      this.renderer.setViewport(pipX, pipY, pipSize, pipSize);
      this.renderer.render(this.scene, this.housePipCamera);
      this.renderer.setScissorTest(false);
    }
  }
}
