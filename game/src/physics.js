// Fjord & Granite — deterministic curling physics, persistent brush glaze field,
// granite collision solver, Free Guard Zone enforcement & end scoring rules.

import { MATCH_PRESETS, PHYSICS, SHEET, STONE } from './config.js';
import { getRinkPreset } from './rink-presets.js';

/** Deterministic xorshift32 PRNG for reproducible AI variance and shot staging. */
export function createSeededRng(seed = 1) {
  let state = (seed >>> 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/** 2D spatial grid storing swept melt-glaze intensity across the ice sheet. */
export class GlazeField {
  constructor() {
    this.nx = PHYSICS.glazeGridX;
    this.nz = PHYSICS.glazeGridZ;
    this.cells = new Float32Array(this.nx * this.nz);
    this.dirty = true;
    this.strokeHistory = [];
  }

  clear() {
    this.cells.fill(0);
    this.strokeHistory.length = 0;
    this.dirty = true;
  }

  /** Fade existing glaze slightly between consecutive shots in the same end. */
  fadeBetweenShots(retention = PHYSICS.glazeFadePerShot) {
    for (let i = 0; i < this.cells.length; i++) {
      this.cells[i] *= retention;
      if (this.cells[i] < 0.015) this.cells[i] = 0;
    }
    for (let i = this.strokeHistory.length - 1; i >= 0; i--) {
      this.strokeHistory[i].age += 1;
      this.strokeHistory[i].alpha *= 0.72;
      if (this.strokeHistory[i].alpha < 0.08) this.strokeHistory.splice(i, 1);
    }
    this.dirty = true;
  }

  clone() {
    const copy = new GlazeField();
    copy.cells.set(this.cells);
    copy.dirty = false;
    return copy;
  }

  worldToGrid(x, z) {
    const u = (x - SHEET.minX) / (SHEET.maxX - SHEET.minX);
    const v = (z + SHEET.halfWidth) / (SHEET.halfWidth * 2);
    return {
      u,
      v,
      gx: Math.floor(u * this.nx),
      gz: Math.floor(v * this.nz),
    };
  }

  sample(x, z) {
    const { u, v } = this.worldToGrid(x, z);
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return 0;
    const fx = u * (this.nx - 1);
    const fz = v * (this.nz - 1);
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const x1 = Math.min(this.nx - 1, x0 + 1);
    const z1 = Math.min(this.nz - 1, z0 + 1);
    const tx = fx - x0;
    const tz = fz - z0;
    const c00 = this.cells[z0 * this.nx + x0];
    const c10 = this.cells[z0 * this.nx + x1];
    const c01 = this.cells[z1 * this.nx + x0];
    const c11 = this.cells[z1 * this.nx + x1];
    return (c00 * (1 - tx) + c10 * tx) * (1 - tz) + (c01 * (1 - tx) + c11 * tx) * tz;
  }

  /** Paint a melted sweep stamp ahead of a stone, returning painted world info for renderer sync. */
  applySweepGlaze(x, z, heading, intensity, mode = 'both') {
    const radius = mode === 'both' ? 0.34 : 0.25;
    const strength = Math.min(1, intensity);
    const minGx = Math.max(0, Math.floor(((x - radius - SHEET.minX) / (SHEET.maxX - SHEET.minX)) * this.nx));
    const maxGx = Math.min(this.nx - 1, Math.ceil(((x + radius - SHEET.minX) / (SHEET.maxX - SHEET.minX)) * this.nx));
    const minGz = Math.max(0, Math.floor(((z - radius + SHEET.halfWidth) / (SHEET.halfWidth * 2)) * this.nz));
    const maxGz = Math.min(this.nz - 1, Math.ceil(((z + radius + SHEET.halfWidth) / (SHEET.halfWidth * 2)) * this.nz));

    const rSq = radius * radius;
    for (let gz = minGz; gz <= maxGz; gz++) {
      const wz = -SHEET.halfWidth + ((gz + 0.5) / this.nz) * (SHEET.halfWidth * 2);
      const dz = wz - z;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const wx = SHEET.minX + ((gx + 0.5) / this.nx) * (SHEET.maxX - SHEET.minX);
        const dx = wx - x;
        const dSq = dx * dx + dz * dz;
        if (dSq >= rSq) continue;
        const falloff = 1 - Math.sqrt(dSq) / radius;
        const idx = gz * this.nx + gx;
        const target = Math.min(1, this.cells[idx] + strength * falloff * 0.42);
        if (target > this.cells[idx]) {
          this.cells[idx] = target;
          this.dirty = true;
        }
      }
    }

    const stroke = { x, z, heading, radius, alpha: Math.min(1, 0.72 + 0.28 * strength), mode, age: 0 };
    this.strokeHistory.push(stroke);
    if (this.strokeHistory.length > 900) this.strokeHistory.shift();
    return stroke;
  }
}

export function distanceToButton(x, z) {
  return Math.hypot(x - SHEET.teeX, z - SHEET.teeZ);
}

export function isStoneInHouse(stone) {
  if (!stone.inPlay) return false;
  return distanceToButton(stone.x, stone.z) <= SHEET.ring12 + STONE.radius;
}

export function isStoneInFreeGuardZone(stone) {
  if (!stone.inPlay) return false;
  const pastHog = stone.x - STONE.radius >= SHEET.farHogX;
  const beforeTee = stone.x <= SHEET.teeX;
  return pastHog && beforeTee && !isStoneInHouse(stone);
}

/** Step a single moving stone under pebbled-ice drag, speed-dependent curl, and glaze modulation. */
export function stepStoneCurlPhysics(stone, dt, glazeField, sweepInput = null, rink = null) {
  if (!stone.inPlay) return;
  const speed = Math.hypot(stone.vx, stone.vz);
  if (speed < STONE.stopSpeed) {
    stone.vx = 0;
    stone.vz = 0;
    stone.omega *= 0.85;
    if (Math.abs(stone.omega) < 0.04) stone.omega = 0;
    return;
  }

  const dirX = stone.vx / speed;
  const dirZ = stone.vz / speed;
  const dragScale = rink ? rink.dragScale : 1.0;
  const curlScale = rink ? rink.curlScale : 1.0;

  // Sample existing persistent glaze beneath the running band
  let localGlaze = glazeField ? glazeField.sample(stone.x, stone.z) : 0;

  // Apply live sweeping right in front of the active stone (stop sweeping sideways after collision)
  let edgeBias = 0;
  if (sweepInput && sweepInput.active && stone.isActiveDelivery && !stone.touchedInShot && stone.x < SHEET.teeX + 1.3) {
    const mode = sweepInput.mode || 'both';
    const power = mode === 'both' ? 1.0 : 0.68;
    const aheadDist = STONE.radius + 0.24;
    const sideOffset = mode === 'left' ? -0.11 : mode === 'right' ? 0.11 : 0;
    const sx = stone.x + dirX * aheadDist - dirZ * sideOffset;
    const sz = stone.z + dirZ * aheadDist + dirX * sideOffset;
    if (glazeField) {
      glazeField.applySweepGlaze(sx, sz, Math.atan2(dirZ, dirX), power, mode);
    }
    localGlaze = Math.max(localGlaze, mode === 'both' ? 0.94 : 0.64);
    if (mode === 'left') edgeBias = -PHYSICS.edgeBiasAccel;
    else if (mode === 'right') edgeBias = PHYSICS.edgeBiasAccel;
  }

  stone.trailTick = (stone.trailTick || 0) + dt;
  if (stone.trailTick >= 0.028) {
    stone.trailTick = 0;
    stone.trail.push({ x: stone.x, z: stone.z, swept: localGlaze > 0.35, speed });
    if (stone.trail.length > 72) stone.trail.shift();
  }

  // Asymmetric drag modulated by rink ice speed & swept glaze film
  const decel = PHYSICS.baseDecel * dragScale * (1 - PHYSICS.glazeDragReduction * localGlaze);
  const nextSpeed = Math.max(0, speed - decel * dt);

  // Authentic Shegelski-inspired curl modulated by rink swing & melted glaze
  const spinSign = Math.abs(stone.omega) > 0.05 ? Math.sign(stone.omega) : 0;
  const speedCurlFactor = 0.38 + 0.62 / (1 + speed * 0.78);
  const curlMag = PHYSICS.curlAccel * curlScale * spinSign * (1 - PHYSICS.glazeCurlReduction * localGlaze) * speedCurlFactor;

  const perpX = -dirZ;
  const perpZ = dirX;
  stone.vx += (-dirX * decel + perpX * (curlMag + edgeBias)) * dt;
  stone.vz += (-dirZ * decel + perpZ * (curlMag + edgeBias)) * dt;

  if (nextSpeed <= STONE.stopSpeed) {
    stone.vx = 0;
    stone.vz = 0;
  }
  stone.x += stone.vx * dt;
  stone.z += stone.vz * dt;
  stone.omega *= Math.max(0, 1 - 0.19 * (1 - 0.35 * localGlaze) * dt);
  stone.angle += stone.omega * dt;
  stone.lastGlaze = localGlaze;
}

/** Resolve all 2D granite-on-granite elastic collisions with impulse & spin transfer. */
export function resolveGraniteCollisions(stones, onCollision = null) {
  const minDist = STONE.radius * 2;
  const minDistSq = minDist * minDist;

  for (let pass = 0; pass < 3; pass++) {
    let anyHit = false;
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (!a.inPlay) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (!b.inPlay) continue;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        if (distSq >= minDistSq || distSq < 1e-10) continue;

        anyHit = true;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;

        // Positional separation
        const overlap = (minDist - dist) * 0.505;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        // Relative velocity along contact normal
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const relNormal = rvx * nx + rvz * nz;
        if (relNormal >= 0) continue;

        // Equal-mass elastic impulse
        const jNormal = -(1 + STONE.restitution) * relNormal * 0.5;
        a.vx -= jNormal * nx;
        a.vz -= jNormal * nz;
        b.vx += jNormal * nx;
        b.vz += jNormal * nz;

        // Tangential friction impulse & realistic spin coupling
        const tx = -nz;
        const tz = nx;
        const relTan = rvx * tx + rvz * tz + (a.omega + b.omega) * STONE.radius * 0.22;
        const jTan = Math.max(-jNormal * STONE.collisionFriction, Math.min(jNormal * STONE.collisionFriction, -relTan * 0.25));
        a.vx -= jTan * tx;
        a.vz -= jTan * tz;
        b.vx += jTan * tx;
        b.vz += jTan * tz;

        const deltaOmega = (jTan / STONE.radius) * 1.15;
        a.omega -= deltaOmega;
        b.omega -= deltaOmega;

        a.touchedInShot = true;
        b.touchedInShot = true;

        if (onCollision && jNormal > 0.14) {
          onCollision({
            x: (a.x + b.x) * 0.5,
            z: (a.z + b.z) * 0.5,
            impulse: jNormal,
            stoneA: a,
            stoneB: b,
          });
        }
      }
    }
    if (!anyHit) break;
  }
}

/** Check sideboard and back-line out-of-bounds elimination during motion. */
export function enforceSheetBounds(stones) {
  const maxZ = SHEET.halfWidth - STONE.radius;
  const maxBackX = SHEET.backLineX + STONE.radius;
  for (const s of stones) {
    if (!s.inPlay) continue;
    if (Math.abs(s.z) >= maxZ || s.x >= maxBackX) {
      s.inPlay = false;
      s.vx = 0;
      s.vz = 0;
      s.removedReason = Math.abs(s.z) >= maxZ ? 'sideboard' : 'backline';
    }
  }
}

/** Compute live or end-of-end curling scoring (only closest team inside 12-ft scores). */
export function evaluateHouseScore(stones) {
  const inHouse = stones
    .filter((s) => isStoneInHouse(s))
    .map((s) => ({ stone: s, team: s.team, dist: distanceToButton(s.x, s.z) }))
    .sort((a, b) => a.dist - b.dist);

  if (inHouse.length === 0) {
    return { team: null, points: 0, ranked: [], scoringStones: [] };
  }

  const leader = inHouse[0].team;
  const scoringStones = [];
  for (const entry of inHouse) {
    if (entry.team === leader) scoringStones.push(entry);
    else break;
  }

  return {
    team: leader,
    points: scoringStones.length,
    ranked: inHouse,
    scoringStones,
  };
}

/** Forward rollout predicting one curled path (optionally simulating full dual sweeping). */
export function predictShotTrajectory(aimAngle, speed, spinDir, glazeField, rink = null, simulateSweep = false, maxSteps = 620) {
  const ghost = {
    x: SHEET.releaseX,
    z: 0,
    vx: Math.cos(aimAngle) * speed,
    vz: Math.sin(aimAngle) * speed,
    omega: spinDir * PHYSICS.spinOmegaBase,
    angle: 0,
    inPlay: true,
    isActiveDelivery: true,
    trail: [],
  };

  const points = [{ x: ghost.x, z: ghost.z }];
  for (let step = 0; step < maxSteps; step++) {
    const sw = simulateSweep && ghost.x >= SHEET.nearHogX + 0.9 && ghost.x <= SHEET.teeX + 0.9
      ? { active: true, mode: 'both' }
      : null;
    // Pass null glazeField when simulating sweep so we never mutate the live world glaze!
    stepStoneCurlPhysics(ghost, PHYSICS.dt, sw ? null : glazeField, sw, rink);
    if (step % 8 === 0) points.push({ x: ghost.x, z: ghost.z });
    if (Math.abs(ghost.z) >= SHEET.halfWidth - STONE.radius || ghost.x >= SHEET.backLineX + STONE.radius) break;
    if (Math.hypot(ghost.vx, ghost.vz) < STONE.stopSpeed) break;
  }
  points.push({ x: ghost.x, z: ghost.z });
  return { points, endX: ghost.x, endZ: ghost.z };
}

/** Predict both the natural unswept curl arc and the straightened swept extension branch. */
export function predictDualSweepLines(aimAngle, speed, spinDir, glazeField, rink = null) {
  return {
    natural: predictShotTrajectory(aimAngle, speed, spinDir, glazeField, rink, false),
    swept: predictShotTrajectory(aimAngle, speed, spinDir, glazeField, rink, true),
  };
}

/** Full stateful curling match world managing ends, hammer, Free Guard Zone, glaze, and physics. */
export class CurlingWorld {
  constructor(options = {}) {
    this.preset = MATCH_PRESETS[options.preset || 'club'] || MATCH_PRESETS.club;
    this.rink = getRinkPreset(options.rinkId || 'fjord');
    this.mode = options.mode || 'ai';
    this.aiDifficulty = options.aiDifficulty || 'skip';
    this.rivalSkip = options.rivalSkip || null;
    this.challenge = null;
    this.rng = createSeededRng(options.seed || 1);
    this.glaze = new GlazeField();
    this.resetMatch(options);
  }

  /** Effective rink physics parameters including progressive late-end frost wear. */
  getEffectiveRink() {
    const frostFactor = 1 + Math.max(0, (this.end || 1) - 1) * 0.015;
    return {
      ...this.rink,
      dragScale: this.rink.dragScale * frostFactor,
      curlScale: this.rink.curlScale * (1 + Math.max(0, (this.end || 1) - 1) * 0.022),
      frostPct: Math.round((frostFactor - 1) * 100),
    };
  }

  setRink(rinkId) {
    this.rink = getRinkPreset(rinkId);
  }

  resetMatch(options = {}) {
    if (options.preset && MATCH_PRESETS[options.preset]) {
      this.preset = MATCH_PRESETS[options.preset];
    }
    if (options.rinkId) this.rink = getRinkPreset(options.rinkId);
    if (options.mode) this.mode = options.mode;
    if (options.aiDifficulty) this.aiDifficulty = options.aiDifficulty;
    if (options.rivalSkip !== undefined) this.rivalSkip = options.rivalSkip;
    if (options.seed !== undefined) this.rng = createSeededRng(options.seed);
    this.challenge = null;
    this.challengeResult = null;
    this.lastHogSplitSec = null;

    this.end = 1;
    this.totalEnds = this.preset.ends;
    this.stonesPerTeam = this.preset.stonesPerTeam;
    this.scores = { crimson: 0, ochre: 0 };
    this.endHistory = []; // [{ end, crimson, ochre, hammer }]
    this.hammer = 'ochre'; // Player (Crimson) leads End 1; Ochre holds End 1 Hammer (or flips by end)
    this.matchWinner = null;
    this.lastNotice = '';
    this.startEnd();
  }

  startEnd() {
    this.stones = [];
    this.glaze.clear();
    this.deliveredInEnd = 0;
    this.remaining = { crimson: this.stonesPerTeam, ochre: this.stonesPerTeam };
    this.currentTeam = this.hammer === 'crimson' ? 'ochre' : 'crimson';
    this.activeStone = null;
    this.phase = 'aiming'; // 'aiming' | 'sliding' | 'end_summary' | 'match_over'
    this.fgzSnapshot = null;
    this.endSummary = null;
    this.sweepState = { active: false, mode: 'both', phase: 0 };
    this.lastCollisions = [];
    this.shotElapsed = 0;
  }

  isHumanTurn() {
    if (this.mode === 'local2p') return true;
    return this.currentTeam === 'crimson';
  }

  /** Deliver a stone from the hack with aimAngle (rad), speed (m/s), and spinDir (+1 CW / -1 CCW). */
  launchStone({ aimAngle, speed, spinDir = 1 }) {
    if (this.phase !== 'aiming') return null;

    // Fade previous glaze slightly before new shot begins
    if (this.deliveredInEnd > 0) {
      this.glaze.fadeBetweenShots(this.rink.glazeRetention);
    }

    // Snapshot pre-shot positions for Free Guard Zone validation
    this.fgzSnapshot = this.stones.map((s) => ({
      id: s.id,
      x: s.x,
      z: s.z,
      angle: s.angle,
      inPlay: s.inPlay,
      wasOpponentGuard: s.team !== this.currentTeam && isStoneInFreeGuardZone(s),
    }));

    const clampedSpeed = Math.max(PHYSICS.minLaunchSpeed, Math.min(PHYSICS.maxLaunchSpeed, speed));
    const clampedAngle = Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, aimAngle));

    const stone = {
      id: `E${this.end}-S${this.deliveredInEnd + 1}-${this.currentTeam}`,
      team: this.currentTeam,
      x: SHEET.releaseX,
      z: 0,
      vx: Math.cos(clampedAngle) * clampedSpeed,
      vz: Math.sin(clampedAngle) * clampedSpeed,
      omega: (spinDir >= 0 ? 1 : -1) * PHYSICS.spinOmegaBase,
      angle: 0,
      inPlay: true,
      isActiveDelivery: true,
      touchedInShot: false,
      lastGlaze: 0,
      trail: [{ x: SHEET.releaseX, z: 0, swept: false, speed: clampedSpeed }],
      trailTick: 0,
      removedReason: null,
    };

    this.stones.push(stone);
    this.remaining[this.currentTeam] = Math.max(0, this.remaining[this.currentTeam] - 1);
    this.deliveredInEnd += 1;
    this.activeStone = stone;
    this.phase = 'sliding';
    this.shotElapsed = 0;
    this.hogEnterElapsed = null;
    this.hogSplitSec = null;
    this.lastNotice = '';
    this.lastCollisions = [];
    this.sweepState = { active: false, mode: 'both', phase: 0 };
    return stone;
  }

  /** Advance simulation by one fixed step (dt = 1/120), returning collision events and completion flag. */
  step(dt, sweepInput = null) {
    if (this.phase !== 'sliding') return { collisions: [], shotFinished: false };

    this.shotElapsed += dt;
    const effRink = this.getEffectiveRink();
    const isSweeping = Boolean(sweepInput && sweepInput.active && this.activeStone && this.activeStone.inPlay && Math.hypot(this.activeStone.vx, this.activeStone.vz) > 0.14);
    this.sweepState.active = isSweeping;
    this.sweepState.mode = (sweepInput && sweepInput.mode) || 'both';
    if (isSweeping) this.sweepState.phase += dt * 15.5;

    // Authentic Olympic Hog-to-Hog stopwatch (scaled from compact 4.6m hog span to regulation 21.95m timing)
    if (this.activeStone && this.activeStone.inPlay) {
      if (this.hogEnterElapsed === null && this.activeStone.x >= SHEET.nearHogX) {
        this.hogEnterElapsed = this.shotElapsed;
      } else if (this.hogEnterElapsed !== null && this.hogSplitSec === null && this.activeStone.x >= SHEET.farHogX) {
        const rawSpan = Math.max(0.4, this.shotElapsed - this.hogEnterElapsed);
        // Scale compact sheet transit time (~1.58s draw / ~1.04s hit) to Olympic split (~13.6s draw / ~9.0s hit)
        this.hogSplitSec = Number((rawSpan * 8.6).toFixed(1));
        this.lastHogSplitSec = this.hogSplitSec;
      }
    }

    for (const s of this.stones) {
      stepStoneCurlPhysics(s, dt, this.glaze, isSweeping ? this.sweepState : null, effRink);
    }

    const collisions = [];
    resolveGraniteCollisions(this.stones, (evt) => collisions.push(evt));
    enforceSheetBounds(this.stones);

    if (collisions.length > 0) this.lastCollisions.push(...collisions);

    // Check whether all stones have come to rest
    const anyMoving = this.stones.some((s) => s.inPlay && Math.hypot(s.vx, s.vz) >= STONE.stopSpeed);
    if (!anyMoving) {
      this.finalizeShot();
      return { collisions, shotFinished: true };
    }
    return { collisions, shotFinished: false };
  }

  finalizeShot() {
    this.sweepState.active = false;
    const delivered = this.activeStone;

    // 1. Far hog line violation check (unless delivered stone struck another in-play stone)
    if (delivered && delivered.inPlay && !delivered.touchedInShot) {
      if (delivered.x - STONE.radius < SHEET.farHogX) {
        delivered.inPlay = false;
        delivered.removedReason = 'hogline';
        this.lastNotice = 'Hog Line Violation — Stone Removed';
      }
    }

    // 2. Free Guard Zone protection during first N stones of an end
    if (this.deliveredInEnd <= this.preset.fgzStones && this.fgzSnapshot) {
      let violated = false;
      for (const snap of this.fgzSnapshot) {
        if (!snap.wasOpponentGuard) continue;
        const curr = this.stones.find((s) => s.id === snap.id);
        if (curr && !curr.inPlay) {
          violated = true;
          break;
        }
      }
      if (violated) {
        // Restore every prior stone and remove the offending delivered stone
        for (const snap of this.fgzSnapshot) {
          const curr = this.stones.find((s) => s.id === snap.id);
          if (curr) {
            curr.x = snap.x;
            curr.z = snap.z;
            curr.angle = snap.angle;
            curr.inPlay = snap.inPlay;
            curr.vx = 0;
            curr.vz = 0;
            curr.omega = 0;
          }
        }
        if (delivered) {
          delivered.inPlay = false;
          delivered.removedReason = 'fgz';
        }
        this.lastNotice = 'Free Guard Zone Violation — Guard Restored';
      }
    }

    if (delivered) delivered.isActiveDelivery = false;
    this.activeStone = null;

    // Single-shot Tactical Challenge evaluation hook
    if (this.challenge) {
      this.challengeResult = this.challenge.evaluate(this);
      this.endSummary = {
        end: this.end,
        ...evaluateHouseScore(this.stones),
        nextHammer: this.hammer,
        isSteal: false,
      };
      this.phase = 'end_summary';
      return;
    }

    // Check if the end is complete
    if (this.remaining.crimson === 0 && this.remaining.ochre === 0) {
      this.finalizeEnd();
      return;
    }

    // Alternate turn
    this.currentTeam = this.currentTeam === 'crimson' ? 'ochre' : 'crimson';
    this.phase = 'aiming';
  }

  finalizeEnd() {
    const result = evaluateHouseScore(this.stones);
    const endCrimson = result.team === 'crimson' ? result.points : 0;
    const endOchre = result.team === 'ochre' ? result.points : 0;
    this.scores.crimson += endCrimson;
    this.scores.ochre += endOchre;

    const prevHammer = this.hammer;
    // Blank end keeps hammer; scoring team passes hammer to opponent
    if (result.team === 'crimson') this.hammer = 'ochre';
    else if (result.team === 'ochre') this.hammer = 'crimson';

    this.endHistory.push({
      end: this.end,
      crimson: endCrimson,
      ochre: endOchre,
      hammerBefore: prevHammer,
      hammerAfter: this.hammer,
    });

    this.endSummary = {
      end: this.end,
      team: result.team,
      points: result.points,
      ranked: result.ranked,
      scoringStones: result.scoringStones,
      nextHammer: this.hammer,
      isSteal: result.team !== null && result.team !== prevHammer,
    };

    if (this.end >= this.totalEnds && this.scores.crimson !== this.scores.ochre) {
      this.phase = 'match_over';
      this.matchWinner = this.scores.crimson > this.scores.ochre ? 'crimson' : 'ochre';
    } else {
      this.phase = 'end_summary';
    }
  }

  advanceToNextEnd() {
    if (this.phase !== 'end_summary') return;
    this.end += 1;
    if (this.end > this.totalEnds) {
      // Extra end to break a tie
      this.totalEnds = this.end;
    }
    this.startEnd();
  }

  getHouseSummary() {
    return evaluateHouseScore(this.stones);
  }
}
