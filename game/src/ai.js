// Fjord & Granite — Tactical Skip AI evaluating guards, draws, freezes,
// hit-and-rolls, and takeouts using forward physics rollouts over live glazed ice.

import { PHYSICS, SHEET, STONE } from './config.js';
import {
  distanceToButton,
  enforceSheetBounds,
  evaluateHouseScore,
  isStoneInFreeGuardZone,
  isStoneInHouse,
  resolveGraniteCollisions,
  stepStoneCurlPhysics,
} from './physics.js';

const AI_NOISE = Object.freeze({
  club:   { angle: 0.011, speed: 0.14 },
  skip:   { angle: 0.005, speed: 0.065 },
  master: { angle: 0.002, speed: 0.028 },
});

/** Simulate one candidate shot on a lightweight copy of the board & glaze field. */
function simulateCandidateShot(world, candidate) {
  const simStones = world.stones
    .filter((s) => s.inPlay)
    .map((s) => ({
      id: s.id,
      team: s.team,
      x: s.x,
      z: s.z,
      vx: 0,
      vz: 0,
      omega: 0,
      angle: s.angle,
      inPlay: true,
      isActiveDelivery: false,
      touchedInShot: false,
      trail: [],
      wasOppGuard: s.team !== world.currentTeam && isStoneInFreeGuardZone(s),
    }));

  const thrown = {
    id: 'sim-new',
    team: world.currentTeam,
    x: SHEET.releaseX,
    z: 0,
    vx: Math.cos(candidate.aimAngle) * candidate.speed,
    vz: Math.sin(candidate.aimAngle) * candidate.speed,
    omega: candidate.spinDir * PHYSICS.spinOmegaBase,
    angle: 0,
    inPlay: true,
    isActiveDelivery: true,
    touchedInShot: false,
    trail: [],
  };
  simStones.push(thrown);

  const fgzActive = world.deliveredInEnd + 1 <= world.preset.fgzStones;
  const simGlaze = world.glaze; // Read-only during planning rollout

  const effRink = world.getEffectiveRink ? world.getEffectiveRink() : world.rink;
  // Use 2x coarse dt (1/60s) for fast, responsive AI planning
  const stepDt = PHYSICS.dt * 2;
  for (let step = 0; step < 360; step++) {
    let moving = false;
    for (const s of simStones) {
      if (!s.inPlay) continue;
      stepStoneCurlPhysics(s, stepDt, simGlaze, null, effRink);
      if (Math.hypot(s.vx, s.vz) >= STONE.stopSpeed) moving = true;
    }
    resolveGraniteCollisions(simStones, null);
    enforceSheetBounds(simStones);
    if (!moving) break;
  }

  // Hog line & Free Guard Zone penalty checks
  if (thrown.inPlay && !thrown.touchedInShot && thrown.x - STONE.radius < SHEET.farHogX) {
    return -999;
  }
  if (fgzActive) {
    for (const s of simStones) {
      if (s.wasOppGuard && !s.inPlay) return -999;
    }
  }

  const baseVal = evaluateBoardValue(simStones, world.currentTeam, world.hammer, world.remaining[world.currentTeam], world.rivalSkip);
  const skip = world.rivalSkip;
  const styleBonus = skip
    ? (candidate.kind === 'Takeout' ? (skip.takeoutBias - 1) * 9 : candidate.kind === 'Guard' ? (skip.guardBias - 1) * 8 : (skip.drawBias - 1) * 7)
    : 0;
  return baseVal + styleBonus;
}

/** Heuristic board evaluator capturing real curling tactics: shot rock, guards, backing & Skip personality. */
function evaluateBoardValue(stones, myTeam, hammer, myRemaining, rivalSkip = null) {
  const oppTeam = myTeam === 'crimson' ? 'ochre' : 'crimson';
  const score = evaluateHouseScore(stones);
  let value = 0;

  if (score.team === myTeam) {
    value += 28 + score.points * 20;
    if (score.ranked[0]) {
      value += Math.max(0, 1.83 - score.ranked[0].dist) * 14;
    }
  } else if (score.team === oppTeam) {
    value -= 26 + score.points * 22;
    if (score.ranked[0]) {
      value -= Math.max(0, 1.83 - score.ranked[0].dist) * 12;
    }
  }

  let myGuards = 0;
  let myHouse = 0;
  let oppHouse = 0;
  const hasHammer = hammer === myTeam;

  for (const s of stones) {
    if (!s.inPlay) continue;
    const d = distanceToButton(s.x, s.z);
    if (isStoneInHouse(s)) {
      if (s.team === myTeam) {
        myHouse++;
        value += Math.max(0, 2.0 - d) * 6.5;
        // Prefer biting front/button over deep back-12
        if (s.x <= SHEET.teeX + 0.35) value += 2.5;
      } else {
        oppHouse++;
        value -= Math.max(0, 2.0 - d) * 7.0;
      }
    } else if (isStoneInFreeGuardZone(s)) {
      if (s.team === myTeam) {
        myGuards++;
        const guardScale = rivalSkip ? rivalSkip.guardBias : 1.0;
        // Center guards excel without hammer; corner guards excel with hammer early
        const isCenter = Math.abs(s.z) < 0.45;
        if (!hasHammer && isCenter && myRemaining >= 3) value += 10.5 * guardScale;
        else if (hasHammer && !isCenter && myRemaining >= 3) value += 9.5 * guardScale;
        else value += 4.0 * guardScale;
      }
    }
  }

  // Discourage cluttering center with too many guards late in the end
  if (myGuards > 2) value -= (myGuards - 2) * 8;
  // Reward clean house with hammer on final stones
  if (hasHammer && myRemaining <= 2 && oppHouse === 0 && myHouse >= 1) value += 10;

  return value;
}

/** Generate tactical candidate deliveries (draws, guards, freezes & aimed takeouts). */
function buildCandidateShots(world) {
  const candidates = [];
  const oppTeam = world.currentTeam === 'crimson' ? 'ochre' : 'crimson';
  const fgzActive = world.deliveredInEnd + 1 <= world.preset.fgzStones;

  // 1. Draws to button, top-4, wings & freezes (both turns)
  const drawSpeeds = [3.32, 3.55, 3.74, 3.84, 3.98];
  const drawOffsets = [-0.125, -0.075, -0.03, 0.0, 0.03, 0.075, 0.125];
  for (const spinDir of [-1, 1]) {
    for (const speed of drawSpeeds) {
      for (const offset of drawOffsets) {
        // Compensate aim slightly against curl direction
        const aimAngle = offset - spinDir * 0.055;
        candidates.push({
          kind: speed < 3.45 ? 'Guard' : 'Draw',
          aimAngle: Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, aimAngle)),
          speed,
          spinDir,
        });
      }
    }
  }

  // 2. Targeted takeouts & hit-and-rolls aimed at opponent stones in play
  const oppStones = world.stones.filter((s) => {
    if (!s.inPlay || s.team !== oppTeam) return false;
    if (fgzActive && isStoneInFreeGuardZone(s)) return false;
    return true;
  });

  for (const target of oppStones) {
    const dx = target.x - SHEET.releaseX;
    const dz = target.z;
    const baseAngle = Math.atan2(dz, dx);
    for (const spinDir of [-1, 1]) {
      for (const speed of [4.65, 5.15]) {
        // Lead slightly against curl at takeout velocity
        const curlLead = -spinDir * (speed > 4.9 ? 0.022 : 0.031);
        for (const noseOffset of [-0.014, 0, 0.014]) {
          const aimAngle = baseAngle + curlLead + noseOffset;
          if (Math.abs(aimAngle) <= PHYSICS.maxAimAngle) {
            candidates.push({
              kind: 'Takeout',
              aimAngle,
              speed,
              spinDir,
              targetId: target.id,
            });
          }
        }
      }
    }
  }

  return candidates;
}

/** Select the strongest tactical delivery for the AI skip, applying difficulty-scaled precision. */
export function planSkipStrategy(world) {
  const candidates = buildCandidateShots(world);
  let best = candidates[0];
  let bestScore = -Infinity;

  for (const cand of candidates) {
    const score = simulateCandidateShot(world, cand);
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  const noise = AI_NOISE[world.aiDifficulty] || AI_NOISE.skip;
  const jitterAngle = (world.rng() - 0.5) * 2 * noise.angle;
  const jitterSpeed = (world.rng() - 0.5) * 2 * noise.speed;

  return {
    kind: best.kind,
    aimAngle: Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, best.aimAngle + jitterAngle)),
    speed: Math.max(PHYSICS.minLaunchSpeed, Math.min(PHYSICS.maxLaunchSpeed, best.speed + jitterSpeed)),
    spinDir: best.spinDir,
    intendedButton: best.kind === 'Draw',
  };
}

/** Decide live mid-slide AI sweeping when a draw is falling short of the house. */
export function evaluateAiSweep(world, plan) {
  const stone = world.activeStone;
  if (!stone || !stone.inPlay || !plan) return { active: false, mode: 'both' };
  if (stone.x < SHEET.nearHogX + 0.8 || stone.x > SHEET.teeX - 0.25) return { active: false, mode: 'both' };

  const speed = Math.hypot(stone.vx, stone.vz);
  if (speed < 0.25) return { active: false, mode: 'both' };

  const drag = PHYSICS.baseDecel * (world.rink ? world.rink.dragScale : 1.0);
  const estStopX = stone.x + (stone.vx * stone.vx) / (2 * drag);
  const desiredX = plan.kind === 'Guard' ? 2.25 : plan.kind === 'Takeout' ? 6.4 : SHEET.teeX;

  if (estStopX < desiredX - 0.28) {
    return { active: true, mode: 'both' };
  }
  // Straighten over-curling shots aimed near the center line
  if (plan.kind === 'Draw' && Math.abs(stone.z) > 0.45 && Math.sign(stone.vz) === Math.sign(stone.z)) {
    return { active: true, mode: stone.z > 0 ? 'left' : 'right' };
  }
  return { active: false, mode: 'both' };
}
