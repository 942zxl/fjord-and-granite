// Fjord & Granite — deterministic V2 showcase director (?shot=cover|delivery|takeout|end).
// Runs genuine curling deliveries, sweeping glaze physics & collisions across 4 differentiated frames:
//   1-cover:    Tighter ~74° hero overhead mid-sweep with planar reflections & silky wet glaze trail.
//   2-delivery: Dual trajectory comparison (amber natural curl vs frost-cyan swept line) + living glaze.
//   3-takeout:  Dramatic 52° House Close-Up 3D Double Takeout impact with sparks, reflections & wakes.
//   4-end:      Tight overhead end settlement with 3D brass calipers & floating in-world cm badges.

import { PHYSICS, SHEET } from './config.js';
import { predictDualSweepLines } from './physics.js';

function playFullShot(world, shot, sweepWindow = null) {
  world.launchStone(shot);
  for (let step = 0; step < 1600; step++) {
    const x = world.activeStone ? world.activeStone.x : 99;
    const sw = sweepWindow && x >= sweepWindow.fromX && x <= sweepWindow.toX
      ? { active: true, mode: sweepWindow.mode || 'both' }
      : null;
    const { shotFinished } = world.step(PHYSICS.dt, sw);
    if (shotFinished) break;
  }
}

function seedMatchContext(world, { end, crimson, ochre, hammer, history }) {
  world.resetMatch({ preset: 'club', rinkId: 'fjord', mode: 'ai', seed: 1 });
  world.end = end;
  world.scores = { crimson, ochre };
  world.hammer = hammer;
  world.endHistory = history.map((h) => ({ ...h }));
  world.startEnd();
}

export function stageShowcaseShot(shotName, world, scene, input) {
  if (shotName === 'cover') {
    seedMatchContext(world, {
      end: 3,
      crimson: 2,
      ochre: 1,
      hammer: 'ochre',
      history: [
        { end: 1, crimson: 2, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' },
        { end: 2, crimson: 0, ochre: 1, hammerBefore: 'ochre', hammerAfter: 'crimson' },
      ],
    });

    playFullShot(world, { aimAngle: -0.052, speed: 3.36, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.088, speed: 3.68, spinDir: -1 }, { fromX: -1.8, toX: 1.8 });
    playFullShot(world, { aimAngle: -0.082, speed: 3.82, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.058, speed: 3.84, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.032, speed: 3.96, spinDir: 1 });
    playFullShot(world, { aimAngle: -0.105, speed: 3.55, spinDir: 1 });

    // #7 Crimson precision draw actively swept on a graceful sweeping arc into the house!
    world.launchStone({ aimAngle: -0.105, speed: 3.74, spinDir: 1 });
    for (let step = 0; step < 540; step++) {
      const x = world.activeStone ? world.activeStone.x : 99;
      const sw = x >= -2.5 && x <= 2.9 ? { active: true, mode: 'both' } : null;
      const { shotFinished } = world.step(PHYSICS.dt, sw);
      if (shotFinished || x >= 1.60) break;
    }

    const active = world.activeStone;
    if (active) {
      scene.spawnBurst(active.x + 0.50, active.z + 0.04, 42, 'frost', 1.2, 0.14);
      scene.spawnBurst(active.x + 0.34, active.z - 0.05, 28, 'frost', 0.95, -0.08);
    }

    scene.setCameraMode('overhead');
    scene.setHousePip(false);
    scene.updateAimOverlay(false);
    scene.syncWorld(world, 0.016, true);
    return { showTitle: false, freezePhysics: true };
  }

  if (shotName === 'delivery') {
    seedMatchContext(world, {
      end: 2,
      crimson: 1,
      ochre: 0,
      hammer: 'ochre',
      history: [{ end: 1, crimson: 1, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' }],
    });

    playFullShot(world, { aimAngle: -0.052, speed: 3.35, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.084, speed: 3.78, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.095, speed: 3.92, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.048, speed: 3.76, spinDir: -1 }, { fromX: -2.4, toX: 2.5 });

    // Dual curve showcase: natural amber hook curls into front-4, cyan swept branch carries straighter & deeper!
    input.aimAngle = -0.086;
    input.speed = 3.72;
    input.spinDir = 1;
    input.calledShot = 'draw';
    input.charging = false;

    const dualTraj = predictDualSweepLines(input.aimAngle, input.speed, input.spinDir, world.glaze, world.rink);
    scene.setCameraMode('overhead');
    scene.setHousePip(true);
    scene.updateAimOverlay(true, world.currentTeam, input.spinDir, dualTraj);
    scene.syncWorld(world, 0.016, true);
    return { showTitle: false, freezePhysics: true };
  }

  if (shotName === 'takeout') {
    seedMatchContext(world, {
      end: 3,
      crimson: 2,
      ochre: 2,
      hammer: 'crimson',
      history: [
        { end: 1, crimson: 2, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' },
        { end: 2, crimson: 0, ochre: 2, hammerBefore: 'ochre', hammerAfter: 'crimson' },
      ],
    });

    playFullShot(world, { aimAngle: 0.052, speed: 3.76, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.082, speed: 3.42, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.036, speed: 3.84, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.095, speed: 3.88, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.076, speed: 3.80, spinDir: -1 }, { fromX: -1.8, toX: 1.8 });

    const target = world.stones.find((s) => s.inPlay && s.team === 'ochre' && Math.abs(s.z) < 0.45) || world.stones[0];
    const baseAngle = Math.atan2(target.z, target.x - SHEET.releaseX);
    world.launchStone({ aimAngle: baseAngle - 0.016, speed: 5.28, spinDir: 1 });

    let postHitSteps = -1;
    for (let step = 0; step < 900; step++) {
      const x = world.activeStone ? world.activeStone.x : 99;
      const sw = x >= -2.0 && x <= 2.1 ? { active: true, mode: 'both' } : null;
      const { collisions, shotFinished } = world.step(PHYSICS.dt, sw);
      if (collisions.length > 0) {
        if (postHitSteps < 0) postHitSteps = 0;
        for (const c of collisions) {
          scene.spawnBurst(c.x, c.z, 64, 'impact', 1.25, 0);
        }
      }
      if (postHitSteps >= 0) {
        postHitSteps++;
        if (postHitSteps >= 16) break;
      }
      if (shotFinished) break;
    }

    // Dramatic 52° House Close-Up 3D camera — showcases granite bevels, planar ice reflections & bloom sparks!
    scene.setCameraMode('house');
    scene.setHousePip(false);
    scene.updateAimOverlay(false);
    scene.syncWorld(world, 0.032, true);
    return { showTitle: false, freezePhysics: true };
  }

  // 'end' — Tight overhead End 3 caliper measurement with floating in-world cm badges
  seedMatchContext(world, {
    end: 3,
    crimson: 2,
    ochre: 2,
    hammer: 'crimson',
    history: [
      { end: 1, crimson: 2, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' },
      { end: 2, crimson: 0, ochre: 2, hammerBefore: 'ochre', hammerAfter: 'crimson' },
    ],
  });

  const endScript = [
    { aimAngle: 0.065, speed: 3.38, spinDir: -1 },
    { aimAngle: -0.058, speed: 3.74, spinDir: 1 },
    { aimAngle: 0.088, speed: 3.82, spinDir: -1 },
    { aimAngle: -0.085, speed: 3.42, spinDir: 1 },
    { aimAngle: 0.045, speed: 3.92, spinDir: -1 },
    { aimAngle: -0.066, speed: 3.80, spinDir: 1 },
    { aimAngle: 0.105, speed: 3.66, spinDir: -1 },
    { aimAngle: -0.042, speed: 3.86, spinDir: 1 },
    { aimAngle: 0.062, speed: 3.78, spinDir: -1 },
    { aimAngle: -0.072, speed: 3.76, spinDir: 1, sweep: { fromX: -1.8, toX: 2.2 } },
    { aimAngle: 0.032, speed: 3.96, spinDir: -1 },
    { aimAngle: -0.056, speed: 3.81, spinDir: 1, sweep: { fromX: -1.6, toX: 2.3 } },
  ];

  for (const s of endScript) {
    if (world.phase !== 'aiming') break;
    playFullShot(world, s, s.sweep || null);
  }

  scene.setCameraMode('overhead');
  scene.setHousePip(false);
  scene.updateAimOverlay(false);
  scene.updateEndCalipers(world.endSummary);
  scene.syncWorld(world, 0.016, true);
  return { showTitle: false, freezePhysics: true };
}
