// Fjord & Granite — deterministic screenshot staging director (?shot=cover|delivery|takeout|end).
// Plays real physics deliveries, authentic sweeping sequences, and elastic granite collisions
// forward from a fresh CurlingWorld so every capture is a 100% real render of the live engine.

import { PHYSICS, SHEET } from './config.js';
import { predictShotTrajectory } from './physics.js';

/** Helper: deliver one real stone and simulate until rest, optionally sweeping across a window. */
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

/** Seed realistic completed prior ends so the wooden flip-card scoreboard reflects live match tension. */
function seedMatchContext(world, { end, crimson, ochre, hammer, history }) {
  world.resetMatch({ preset: 'club', mode: 'ai', seed: 1 });
  world.end = end;
  world.scores = { crimson, ochre };
  world.hammer = hammer;
  world.endHistory = history.map((h) => ({ ...h }));
  world.startEnd();
}

/**
 * Deterministically stage one of the four showcase scenes:
 *  - cover:    Mid-end overhead showdown with 7 stones, active twin sweepers, glistening brush trail & HUD.
 *  - delivery: Aiming phase with curved prediction arc around guard, weight zones, persistent glaze lane & PiP.
 *  - takeout:  Dramatic high-speed double takeout right after granite impact with sparks, wakes & House Zoom.
 *  - end:      End completion with brass button calipers, scoring halos, updated flip-card board & Hammer transfer.
 */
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

    // Build an authentic, readable End 3 board with real shots & an earlier subtle glaze track
    playFullShot(world, { aimAngle: -0.052, speed: 3.36, spinDir: 1 });                      // #1 Crimson center guard
    playFullShot(world, { aimAngle: 0.088, speed: 3.68, spinDir: -1 }, { fromX: -1.8, toX: 1.8 }); // #2 Ochre top-8 wing
    playFullShot(world, { aimAngle: -0.082, speed: 3.82, spinDir: 1 });                      // #3 Crimson biting 4-ft
    playFullShot(world, { aimAngle: 0.058, speed: 3.84, spinDir: -1 });                      // #4 Ochre close to button
    playFullShot(world, { aimAngle: -0.032, speed: 3.96, spinDir: 1 });                      // #5 Crimson back-4 backing
    playFullShot(world, { aimAngle: -0.105, speed: 3.55, spinDir: 1 });                      // #6 Ochre upper corner guard

    // #7 Crimson precision draw actively swept on a graceful sweeping arc into the house!
    world.launchStone({ aimAngle: -0.105, speed: 3.74, spinDir: 1 });
    for (let step = 0; step < 540; step++) {
      const x = world.activeStone ? world.activeStone.x : 99;
      const sw = x >= -2.7 && x <= 2.9 ? { active: true, mode: 'both' } : null;
      const { shotFinished } = world.step(PHYSICS.dt, sw);
      if (shotFinished || x >= 1.55) break;
    }

    // Populate lively frost-crystal spray particles right around the active twin brooms
    const active = world.activeStone;
    if (active) {
      scene.spawnBurst(active.x + 0.50, active.z + 0.04, 38, 'frost', 1.2, 0.14);
      scene.spawnBurst(active.x + 0.34, active.z - 0.05, 26, 'frost', 0.95, -0.08);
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
      history: [
        { end: 1, crimson: 1, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' },
      ],
    });

    // Establish 4 tactical stones + a visibly gleaming persistent glaze lane from the previous shot
    playFullShot(world, { aimAngle: -0.052, speed: 3.35, spinDir: 1 });                      // Crimson center guard
    playFullShot(world, { aimAngle: 0.084, speed: 3.78, spinDir: -1 });                      // Ochre 4-ft draw
    playFullShot(world, { aimAngle: -0.095, speed: 3.92, spinDir: 1 });                      // Crimson back-8 wing
    playFullShot(world, { aimAngle: 0.048, speed: 3.76, spinDir: -1 }, { fromX: -2.6, toX: 2.6 }); // Ochre swept draw leaving persistent glaze!

    // Position human aim curving gracefully around the center guard onto the button
    input.aimAngle = -0.072;
    input.speed = 3.82;
    input.spinDir = 1;
    input.charging = false;

    const traj = predictShotTrajectory(input.aimAngle, input.speed, input.spinDir, world.glaze);
    scene.setCameraMode('overhead');
    scene.setHousePip(true);
    scene.updateAimOverlay(true, world.currentTeam, input.spinDir, traj);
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

    // Populate a rich house cluster with two Ochre scoring stones ready for a thrilling takeout!
    playFullShot(world, { aimAngle: 0.052, speed: 3.76, spinDir: -1 });                      // Ochre top-4
    playFullShot(world, { aimAngle: -0.082, speed: 3.42, spinDir: 1 });                      // Crimson wing guard
    playFullShot(world, { aimAngle: 0.036, speed: 3.84, spinDir: -1 });                      // Ochre button rock
    playFullShot(world, { aimAngle: -0.095, speed: 3.88, spinDir: 1 });                      // Crimson 8-ft flank
    playFullShot(world, { aimAngle: 0.076, speed: 3.80, spinDir: -1 }, { fromX: -2.0, toX: 1.8 }); // Ochre second counter

    // Aim a ferocious Crimson Double Takeout straight into the Ochre button cluster!
    const target = world.stones.find((s) => s.inPlay && s.team === 'ochre' && Math.abs(s.z) < 0.45) || world.stones[0];
    const baseAngle = Math.atan2(target.z, target.x - SHEET.releaseX);
    world.launchStone({ aimAngle: baseAngle - 0.016, speed: 5.25, spinDir: 1 });

    let postHitSteps = -1;
    for (let step = 0; step < 900; step++) {
      const x = world.activeStone ? world.activeStone.x : 99;
      const sw = x >= -2.2 && x <= 1.8 ? { active: true, mode: 'both' } : null;
      const { collisions, shotFinished } = world.step(PHYSICS.dt, sw);
      if (collisions.length > 0) {
        if (postHitSteps < 0) postHitSteps = 0;
        for (const c of collisions) {
          scene.spawnBurst(c.x, c.z, 54, 'impact', 1.2, 0);
        }
      }
      if (postHitSteps >= 0) {
        postHitSteps++;
        // Capture right after recoil separation & spark bloom!
        if (postHitSteps >= 18) break;
      }
      if (shotFinished) break;
    }

    scene.setCameraMode('overhead');
    scene.setHousePip(true);
    scene.updateAimOverlay(false);
    scene.syncWorld(world, 0.035, true);
    return { showTitle: false, freezePhysics: true };
  }

  // 'end' — Completed End 3 with brass radial measurement calipers & updated flip-card board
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

  // Play all 12 stones of End 3 cleanly via deterministic throws (showing realistic multi-stone endgame)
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
    { aimAngle: -0.072, speed: 3.76, spinDir: 1, sweep: { fromX: -2.0, toX: 2.2 } },
    { aimAngle: 0.032, speed: 3.96, spinDir: -1 },
    { aimAngle: -0.056, speed: 3.81, spinDir: 1, sweep: { fromX: -1.8, toX: 2.4 } },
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
