// Fjord & Granite — procedural articulated 3D Nordic curling athletes & live Skip target broom.
// Zero external models: sculpted rounded limbs, Fair-Isle knit sweaters, pom-beanies,
// asymmetric Teflon/gripper shoes, sweeping crew animation, hack delivery lunge & Skip stance.

import * as THREE from '../vendor/three.module.min.js';
import { SHEET, STONE } from './config.js';

/** Generate a woven Nordic Fair-Isle team sweater pattern on an offscreen Canvas. */
function createFairIsleSweaterTexture(team) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const isCrimson = team === 'crimson';

  ctx.fillStyle = isCrimson ? '#9e2328' : '#c6891f';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle knitted vertical rib grain
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(18,12,10,0.08)';
    ctx.fillRect(x, 0, 2, 256);
  }

  // Dark Nordic yoke band across chest & shoulders
  ctx.fillStyle = isCrimson ? '#271e22' : '#182b40';
  ctx.fillRect(0, 56, 256, 62);

  // Cream Scandinavian border stripes
  ctx.fillStyle = '#f3ead8';
  ctx.fillRect(0, 52, 256, 6);
  ctx.fillRect(0, 116, 256, 6);

  // Repeating geometric snowflake diamonds across the chest band
  ctx.fillStyle = '#f7efe0';
  for (let x = 12; x < 256; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 68);
    ctx.lineTo(x + 9, 87);
    ctx.lineTo(x, 106);
    ctx.lineTo(x - 9, 87);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isCrimson ? '#d63a3e' : '#eab642';
    ctx.beginPath();
    ctx.arc(x, 87, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7efe0';
  }

  // Warm ribbed hem & lower motif
  ctx.fillStyle = isCrimson ? '#271e22' : '#182b40';
  ctx.fillRect(0, 224, 256, 32);
  ctx.fillStyle = '#f3ead8';
  ctx.fillRect(0, 220, 256, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createSoftShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(10, 20, 32, 0.44)');
  g.addColorStop(0.6, 'rgba(10, 20, 32, 0.22)');
  g.addColorStop(1, 'rgba(10, 20, 32, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Shared sculptural materials and primitive geometries for zero-allocation curler creation. */
function buildCurlerSharedAssets(brassMat, cedarMat) {
  const sweaterMats = {
    crimson: new THREE.MeshStandardMaterial({
      map: createFairIsleSweaterTexture('crimson'),
      roughness: 0.84,
      metalness: 0.02,
    }),
    ochre: new THREE.MeshStandardMaterial({
      map: createFairIsleSweaterTexture('ochre'),
      roughness: 0.84,
      metalness: 0.02,
    }),
  };
  const beanieMats = {
    crimson: new THREE.MeshStandardMaterial({ color: 0xb6272c, roughness: 0.88 }),
    ochre: new THREE.MeshStandardMaterial({ color: 0xd99b24, roughness: 0.88 }),
  };
  const scarfMats = {
    crimson: new THREE.MeshStandardMaterial({ color: 0xf1e7d5, roughness: 0.85 }),
    ochre: new THREE.MeshStandardMaterial({ color: 0x1a314a, roughness: 0.85 }),
  };
  return {
    sweaterMats,
    beanieMats,
    scarfMats,
    skinMat: new THREE.MeshStandardMaterial({ color: 0xe8c3a6, roughness: 0.68 }),
    pantMat: new THREE.MeshStandardMaterial({ color: 0x222933, roughness: 0.82 }),
    gloveMat: new THREE.MeshStandardMaterial({ color: 0x1b1919, roughness: 0.64 }),
    pomMat: new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.92 }),
    gripperMat: new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.78 }),
    sliderMat: new THREE.MeshStandardMaterial({ color: 0xdfe9f2, roughness: 0.24, metalness: 0.12 }),
    carbonMat: new THREE.MeshStandardMaterial({ color: 0x202730, roughness: 0.32, metalness: 0.55 }),
    padMat: new THREE.MeshStandardMaterial({ color: 0x182636, roughness: 0.48, metalness: 0.16 }),
    brassMat,
    cedarMat,
    shadowMat: new THREE.MeshBasicMaterial({
      map: createSoftShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
    breathMat: new THREE.MeshBasicMaterial({
      map: (() => {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0, 'rgba(235, 248, 255, 0.58)');
        g.addColorStop(0.55, 'rgba(218, 240, 252, 0.24)');
        g.addColorStop(1, 'rgba(218, 240, 252, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(c);
      })(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  };
}

/** Build an upgraded sculpted carbon-and-cedar curling broom with brass ferrule & contoured head. */
function createSculptedBroom(assets, team, length = 1.24) {
  const broom = new THREE.Group();

  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.036, 0.285), assets.padMat);
  pad.position.y = 0.018;
  pad.castShadow = true;
  broom.add(pad);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(0.122, 0.016, 0.255),
    team === 'crimson' ? assets.beanieMats.crimson : assets.beanieMats.ochre
  );
  trim.position.y = 0.040;
  broom.add(trim);

  const brassBand = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.018, 0.055), assets.brassMat);
  brassBand.position.y = 0.042;
  broom.add(brassBand);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.08, 12), assets.brassMat);
  ferrule.position.y = 0.075;
  broom.add(ferrule);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, length, 12), assets.cedarMat);
  shaft.position.y = 0.08 + length * 0.5;
  shaft.castShadow = true;
  broom.add(shaft);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.22, 12), assets.carbonMat);
  grip.position.y = 0.08 + length - 0.11;
  broom.add(grip);

  return { broom, trim };
}

/** Construct a stylized articulated Nordic curler rig with smooth capsule/lathe proportions. */
function createNordicCurlerRig(assets, initialTeam = 'crimson') {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), assets.shadowMat);
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.006;
  root.add(shadow);

  // Pelvis anchor sits ~0.64m above ice in upright stance
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.64, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), assets.pantMat);
  hipMesh.scale.set(1.05, 0.72, 1.18);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Articulated legs (left = Teflon slider shoe, right = dark rubber gripper)
  const makeLeg = (sideZ, isSlider) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(0, -0.02, sideZ);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 12), assets.pantMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.32, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 6, 12), assets.pantMat);
    shin.position.y = -0.15;
    shin.castShadow = true;
    kneePivot.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.105), assets.gripperMat);
    boot.position.set(0.05, -0.30, 0);
    boot.castShadow = true;
    kneePivot.add(boot);

    if (isSlider) {
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.022, 0.112), assets.sliderMat);
      sole.position.set(0.05, -0.338, 0);
      kneePivot.add(sole);
    }
    pelvis.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const leftLeg = makeLeg(-0.105, true);
  const rightLeg = makeLeg(0.105, false);

  // Upper body torso + Fair-Isle knit sweater
  const torso = new THREE.Group();
  torso.position.set(0, 0.05, 0);
  pelvis.add(torso);

  const chestMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.165, 0.28, 8, 18),
    assets.sweaterMats[initialTeam]
  );
  chestMesh.scale.set(0.88, 1.0, 1.15);
  chestMesh.position.y = 0.24;
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Knit scarf collar + fluttering scarf tail
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.036, 10, 20), assets.scarfMats[initialTeam]);
  scarfCollar.rotation.x = Math.PI * 0.5;
  scarfCollar.position.set(0.01, 0.48, 0);
  torso.add(scarfCollar);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.05), assets.scarfMats[initialTeam]);
  scarfTail.position.set(-0.13, 0.36, 0.06);
  scarfTail.rotation.z = 0.32;
  torso.add(scarfTail);

  // Head + ribbed Nordic pom-beanie
  const headGroup = new THREE.Group();
  headGroup.position.set(0.01, 0.58, 0);
  torso.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), assets.skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const beanieCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.124, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    assets.beanieMats[initialTeam]
  );
  beanieCrown.position.y = 0.018;
  beanieCrown.castShadow = true;
  headGroup.add(beanieCrown);

  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.024, 10, 20), assets.pomMat);
  beanieCuff.rotation.x = Math.PI * 0.5;
  beanieCuff.position.y = 0.022;
  headGroup.add(beanieCuff);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), assets.pomMat);
  pom.position.set(-0.025, 0.145, 0);
  headGroup.add(pom);

  // Articulated arms with gloved hands
  const makeArm = (sideZ) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.02, 0.43, sideZ);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 6, 10), assets.sweaterMats[initialTeam]);
    upper.position.y = -0.13;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.18, 6, 10), assets.sweaterMats[initialTeam]);
    fore.position.y = -0.12;
    fore.castShadow = true;
    elbow.add(fore);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), assets.gloveMat);
    glove.position.y = -0.24;
    elbow.add(glove);

    torso.add(shoulder);
    return { shoulder, elbow, upper, fore };
  };

  const leftArm = makeArm(-0.21);
  const rightArm = makeArm(0.21);

  const broomObj = createSculptedBroom(assets, initialTeam);
  root.add(broomObj.broom);

  const setTeam = (team) => {
    const swMat = assets.sweaterMats[team] || assets.sweaterMats.crimson;
    const bnMat = assets.beanieMats[team] || assets.beanieMats.crimson;
    const scMat = assets.scarfMats[team] || assets.scarfMats.crimson;
    chestMesh.material = swMat;
    leftArm.upper.material = swMat;
    leftArm.fore.material = swMat;
    rightArm.upper.material = swMat;
    rightArm.fore.material = swMat;
    beanieCrown.material = bnMat;
    scarfCollar.material = scMat;
    scarfTail.material = scMat;
    broomObj.trim.material = bnMat;
  };

  return {
    root,
    shadow,
    pelvis,
    torso,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    scarfTail,
    broom: broomObj.broom,
    setTeam,
  };
}

/**
 * Coordinates all 4 articulated Nordic curlers on the sheet:
 *  - Twin animated sweepers actively brushing ahead of the sliding stone;
 *  - Delivering curler sliding out of the hack during aiming;
 *  - Standing Skip behind the house planting a live upright target broom at the aim line.
 */
export class CurlingCrewController {
  constructor(scene, brassMat, cedarMat) {
    this.assets = buildCurlerSharedAssets(brassMat, cedarMat);
    this.group = new THREE.Group();
    scene.add(this.group);

    this.leftSweeper = createNordicCurlerRig(this.assets, 'crimson');
    this.rightSweeper = createNordicCurlerRig(this.assets, 'crimson');
    this.deliveryCurler = createNordicCurlerRig(this.assets, 'crimson');
    this.skipCurler = createNordicCurlerRig(this.assets, 'crimson');

    this.group.add(
      this.leftSweeper.root,
      this.rightSweeper.root,
      this.deliveryCurler.root,
      this.skipCurler.root
    );

    // Subtle breath frost sprite for cold-air storytelling near the hack delivery curler
    this.breathSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.assets.breathMat.map, transparent: true, opacity: 0.56, depthWrite: false })
    );
    this.breathSprite.scale.set(0.32, 0.22, 1);
    this.breathSprite.visible = false;
    this.group.add(this.breathSprite);

    this.activeTeam = 'crimson';
    this.skipTargetZ = 0;
    this.hideAll();
  }

  hideAll() {
    this.leftSweeper.root.visible = false;
    this.rightSweeper.root.visible = false;
    this.deliveryCurler.root.visible = false;
    this.skipCurler.root.visible = false;
    this.breathSprite.visible = false;
  }

  /** Apply athletic crouched sweeping posture to one flank sweeper gripping their broom. */
  poseSweeper(rig, sideSign, scrubOffset, stridePhase, team) {
    rig.setTeam(team);
    rig.root.visible = true;
    // Place athlete cleanly outside the stone's path; face inward toward ice channel
    rig.pelvis.position.set(0, 0.56, 0);
    rig.pelvis.rotation.set(0, -sideSign * 0.92, 0);
    rig.torso.rotation.set(0, 0, -0.52);
    rig.headGroup.rotation.set(0, sideSign * 0.35, 0.36);

    const stride = Math.sin(stridePhase) * 0.34;
    rig.leftLeg.hipPivot.rotation.set(0, 0, 0.42 + stride);
    rig.leftLeg.kneePivot.rotation.set(0, 0, -0.68 - Math.max(0, stride * 0.5));
    rig.rightLeg.hipPivot.rotation.set(0, 0, -0.26 - stride);
    rig.rightLeg.kneePivot.rotation.set(0, 0, -0.52 - Math.max(0, -stride * 0.5));

    // Arms hold broom shaft cleanly in front of chest in sync with scrub stroke
    const push = scrubOffset * 0.55;
    rig.leftArm.shoulder.rotation.set(sideSign * 0.16, 0, 0.74 + push * 0.45);
    rig.leftArm.elbow.rotation.set(0, 0, 0.62 - push * 0.25);
    rig.rightArm.shoulder.rotation.set(-sideSign * 0.16, 0, 0.96 - push * 0.35);
    rig.rightArm.elbow.rotation.set(0, 0, 0.54 + push * 0.22);

    rig.scarfTail.rotation.z = 0.48 + Math.sin(stridePhase * 2) * 0.16;

    // Broom pad sits flush on the wet lane ahead of the stone, shaft angled cleanly through both gloved hands
    rig.broom.position.set(0.24, 0.0, -sideSign * 0.38 + scrubOffset * 0.18);
    rig.broom.rotation.set(sideSign * 0.36, 0, 0.30 + scrubOffset * 0.10);
  }

  /** Apply iconic low sliding lunge posture at the delivery hack. */
  poseDeliveryCurler(team, aimAngle, elapsed, charging) {
    const rig = this.deliveryCurler;
    rig.setTeam(team);
    rig.root.visible = true;

    const lungeDepth = charging ? 0.08 : 0.0;
    const bx = SHEET.releaseX - 0.62 - lungeDepth;
    const bz = -Math.sin(aimAngle) * 0.58;
    rig.root.position.set(bx, 0, bz);
    rig.root.rotation.y = -aimAngle;

    // Low crouched lunge right over the ice
    rig.pelvis.position.set(0, 0.38, 0);
    rig.pelvis.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0, 0, -0.78);
    rig.headGroup.rotation.set(0, 0, 0.68);

    // Lead left leg tucked under chest on Teflon slider, trailing right leg stretched flat behind hack
    rig.leftLeg.hipPivot.rotation.set(0, 0, 1.24);
    rig.leftLeg.kneePivot.rotation.set(0, 0, -1.62);
    rig.rightLeg.hipPivot.rotation.set(0, 0, -1.28);
    rig.rightLeg.kneePivot.rotation.set(0, 0, -0.18);

    // Right arm reaches forward onto the granite stone handle; left arm stabilizes broom out to side
    rig.rightArm.shoulder.rotation.set(-0.18, 0, 1.48);
    rig.rightArm.elbow.rotation.set(0, 0, 0.14);
    rig.leftArm.shoulder.rotation.set(-0.34, 0, 0.72);
    rig.leftArm.elbow.rotation.set(0, 0, 0.32);
    rig.scarfTail.rotation.z = 0.65 + Math.sin(elapsed * 2.4) * 0.12;

    // Stabilizer broom resting neatly on ice alongside the left hip
    rig.broom.position.set(0.08, 0.0, -0.34);
    rig.broom.rotation.set(-0.15, 0.25, -1.32);

    // Gentle breath mist puffing in front of the delivering curler's face
    const puff = 0.5 + 0.5 * Math.sin(elapsed * 2.2);
    this.breathSprite.visible = true;
    this.breathSprite.position.set(
      bx + Math.cos(aimAngle) * (0.48 + puff * 0.10),
      0.74 + puff * 0.06,
      bz + Math.sin(aimAngle) * (0.48 + puff * 0.10)
    );
    this.breathSprite.material.opacity = 0.22 + puff * 0.30;
    this.breathSprite.scale.setScalar(0.24 + puff * 0.14);
  }

  /** Position the Skip behind the house holding an upright Target Broom on the aim line. */
  poseSkip(team, targetX, targetZ, elapsed, visible) {
    const rig = this.skipCurler;
    if (!visible) {
      rig.root.visible = false;
      return;
    }
    rig.setTeam(team);
    rig.root.visible = true;

    const clampedZ = Math.max(-1.45, Math.min(1.45, targetZ));
    this.skipTargetZ += (clampedZ - this.skipTargetZ) * 0.25;
    // Keep Skip cleanly inside the far backline with generous right-margin breathing room
    const skipX = Math.max(SHEET.teeX + 1.24, Math.min(SHEET.backLineX - 0.32, targetX + 0.72));

    rig.root.position.set(skipX, 0, this.skipTargetZ);
    rig.root.rotation.y = Math.PI; // Facing back down the sheet toward the hack

    // Athletic Skip calling crouch behind the button
    rig.pelvis.position.set(0, 0.58, 0);
    rig.pelvis.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0, 0, -0.34);
    rig.headGroup.rotation.set(0, 0, 0.24);

    rig.leftLeg.hipPivot.rotation.set(0, 0, 0.22);
    rig.leftLeg.kneePivot.rotation.set(0, 0, -0.38);
    rig.rightLeg.hipPivot.rotation.set(0, 0, -0.18);
    rig.rightLeg.kneePivot.rotation.set(0, 0, -0.34);

    // Right arm extends forward holding upright target broom on ice; left arm gestures curl signal
    rig.rightArm.shoulder.rotation.set(0.12, 0, 0.88);
    rig.rightArm.elbow.rotation.set(0, 0, 0.32);
    rig.leftArm.shoulder.rotation.set(-0.28, 0, 1.32 + Math.sin(elapsed * 2.5) * 0.08);
    rig.leftArm.elbow.rotation.set(0, 0, 0.45);
    rig.scarfTail.rotation.z = 0.28 + Math.sin(elapsed * 1.9) * 0.08;

    // Target broom planted firmly upright on the ice directly in front of the Skip!
    rig.broom.position.set(0.56, 0.0, 0.04);
    rig.broom.rotation.set(0.06, Math.PI * 0.5, -0.18);
  }

  /** Synchronize every curler with live CurlingWorld state, aiming target & sweep animation. */
  update(world, aimInfo, elapsed, hideForCloseUp = false) {
    const team = world.currentTeam || 'crimson';
    this.activeTeam = team;

    if (world.phase === 'end_summary' || world.phase === 'match_over' || hideForCloseUp) {
      this.hideAll();
      return;
    }

    if (world.phase === 'aiming') {
      this.leftSweeper.root.visible = false;
      this.rightSweeper.root.visible = false;
      const aimAngle = aimInfo?.aimAngle ?? 0;
      const charging = Boolean(aimInfo?.charging);
      this.poseDeliveryCurler(team, aimAngle, elapsed, charging);
      const tX = aimInfo?.targetX ?? SHEET.teeX;
      const tZ = aimInfo?.targetZ ?? 0;
      this.poseSkip(team, tX, tZ, elapsed, true);
      return;
    }

    // Sliding phase: hide delivery curler, show Skip calling behind house & twin sweepers if sweeping!
    this.deliveryCurler.root.visible = false;
    this.breathSprite.visible = false;

    const active = world.activeStone;
    if (!active || !active.inPlay) {
      this.leftSweeper.root.visible = false;
      this.rightSweeper.root.visible = false;
      this.skipCurler.root.visible = false;
      return;
    }

    const spd = Math.hypot(active.vx, active.vz);
    this.poseSkip(active.team, SHEET.teeX + 0.35, active.z * 0.65, elapsed, active.x < SHEET.teeX - 0.3);

    if (world.sweepState.active && spd > 0.14 && !active.touchedInShot) {
      const dx = active.vx / spd;
      const dz = active.vz / spd;
      const heading = Math.atan2(dz, dx);
      const nx = -dz;
      const nz = dx;
      const ahead = STONE.radius + 0.40;
      const latDist = 0.56;
      const scrub = Math.sin(world.sweepState.phase);
      const stride = elapsed * 6.5;

      const mode = world.sweepState.mode;
      if (mode === 'both' || mode === 'left') {
        const lx = active.x + dx * ahead - nx * latDist;
        const lz = active.z + dz * ahead - nz * latDist;
        this.leftSweeper.root.position.set(lx, 0, Math.max(-SHEET.halfWidth + 0.35, Math.min(SHEET.halfWidth - 0.35, lz)));
        this.leftSweeper.root.rotation.y = -heading;
        this.poseSweeper(this.leftSweeper, -1, scrub, stride, active.team);
      } else {
        this.leftSweeper.root.visible = false;
      }

      if (mode === 'both' || mode === 'right') {
        const rx = active.x + dx * (ahead + 0.18) + nx * latDist;
        const rz = active.z + dz * (ahead + 0.18) + nz * latDist;
        this.rightSweeper.root.position.set(rx, 0, Math.max(-SHEET.halfWidth + 0.35, Math.min(SHEET.halfWidth - 0.35, rz)));
        this.rightSweeper.root.rotation.y = -heading;
        this.poseSweeper(this.rightSweeper, 1, -scrub, stride + Math.PI * 0.85, active.team);
      } else {
        this.rightSweeper.root.visible = false;
      }
    } else {
      this.leftSweeper.root.visible = false;
      this.rightSweeper.root.visible = false;
    }
  }
}
