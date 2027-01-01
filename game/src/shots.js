// Fjord & Granite — deterministic V3 showcase director (?shot=cover|delivery|takeout|end).
// Runs genuine 120 Hz curling deliveries, sweeping glaze physics & collisions across 4 frames:
//   1-cover:    ~59° Hero High-Overhead 3D in Fjord Cedar Pavilion — twin articulated sweepers,
//               Skip with target broom, curved wet-mirror brush trail, volumetric lanterns & fjord vista.
//   2-delivery: ~42° Elevated Behind-Hack Broadcast in Fjord Pavilion — lunging curler with breath
//               mist, sleek dual amber-vs-cyan ribbons (+carry callout), Skip target broom & glare-free PiP.
//   3-takeout:  ~46° Dramatic House Close-Up in Svalbard Aurora Tarn — dark cracked glacial ice,
//               glowing GLSL Aurora Borealis & falling snow, 3D faceted ice shards & double takeout!
//   4-end:      ~65° Crisp Caliper Overhead in Fjord Pavilion — faded brush trail, hidden bottom bar,
//               gleaming 3D brass radial caliper arm & non-occluding offset cm leader-line badges.

import { PHYSICS, SHEET } from './config.js';
import { predictDualSweepLines } from './physics.js';
import { getRivalForRink } from './tournament.js';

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

function seedMatchContext(world, scene, { rinkId = 'fjord', end, crimson, ochre, hammer, history }) {
  const rivalSkip = getRivalForRink(rinkId);
  world.resetMatch({ preset: 'club', rinkId, mode: 'ai', rivalSkip, seed: 1 });
  scene.applyRinkTheme(world.rink);
  world.end = end;
  world.scores = { crimson, ochre };
  world.hammer = hammer;
  world.endHistory = history.map((h) => ({ ...h }));
  world.startEnd();
}

export function stageShowcaseShot(shotName, world, scene, input) {
  if (shotName === 'cover') {
    seedMatchContext(world, scene, {
      rinkId: 'fjord',
      end: 3,
      crimson: 2,
      ochre: 1,
      hammer: 'ochre',
      history: [
        { end: 1, crimson: 2, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' },
        { end: 2, crimson: 0, ochre: 1, hammerBefore: 'ochre', hammerAfter: 'crimson' },
      ],
    });

    playFullShot(world, { aimAngle: 0.085, speed: 3.32, spinDir: -1 });
    playFullShot(world, { aimAngle: 0.088, speed: 3.68, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.080, speed: 3.80, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.058, speed: 3.82, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.032, speed: 3.94, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.115, speed: 3.50, spinDir: -1 });

    // #7 Crimson precision draw actively swept along a graceful curved wet-mirror glaze path (clear of guards!)
    world.launchStone({ aimAngle: -0.108, speed: 3.74, spinDir: 1 });
    for (let step = 0; step < 520; step++) {
      const x = world.activeStone ? world.activeStone.x : 99;
      const sw = x >= -2.5 && x <= 2.9 ? { active: true, mode: 'both' } : null;
      const { shotFinished } = world.step(PHYSICS.dt, sw);
      if (shotFinished || x >= 1.15) break;
    }

    const active = world.activeStone;
    if (active) {
      scene.spawnBurst(active.x + 0.44, active.z + 0.03, 34, 'frost', 1.1, 0.10);
      scene.spawnBurst(active.x + 0.30, active.z - 0.05, 24, 'frost', 0.9, -0.06);
    }

    scene.setCameraMode('overhead');
    scene.setHousePip(false);
    scene.updateAimOverlay(false);
    scene.syncWorld(world, 0.016, true);
    return { showTitle: false, freezePhysics: true };
  }

  if (shotName === 'delivery') {
    seedMatchContext(world, scene, {
      rinkId: 'fjord',
      end: 2,
      crimson: 1,
      ochre: 0,
      hammer: 'ochre',
      history: [{ end: 1, crimson: 1, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' }],
    });

    playFullShot(world, { aimAngle: -0.055, speed: 3.36, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.084, speed: 3.78, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.095, speed: 3.90, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.048, speed: 3.74, spinDir: -1 }, { fromX: -2.4, toX: 2.3 });

    // Dual smooth curved ribbon showcase: natural amber hook curls into front-4, cyan swept line extends cleanly!
    input.aimAngle = -0.088;
    input.speed = 3.70;
    input.spinDir = 1;
    input.calledShot = 'draw';
    input.charging = false;

    const effRink = world.getEffectiveRink();
    const dualTraj = predictDualSweepLines(input.aimAngle, input.speed, input.spinDir, world.glaze, effRink);
    scene.setCameraMode('delivery');
    scene.setHousePip(true);
    scene.updateAimOverlay(true, world.currentTeam, input.spinDir, dualTraj);
    scene.syncWorld(world, 0.016, true, {
      aimAngle: input.aimAngle,
      charging: false,
      targetX: dualTraj.natural.endX,
      targetZ: dualTraj.natural.endZ,
    });
    // Snap Skip smoothly onto aim line right away for deterministic capture
    scene.crew.skipTargetZ = dualTraj.natural.endZ;
    scene.crew.poseSkip(world.currentTeam, dualTraj.natural.endX, dualTraj.natural.endZ, 0.6, true);
    return { showTitle: false, freezePhysics: true };
  }

  if (shotName === 'takeout') {
    // Showcase Svalbard Aurora Tarn — dark cracked glacial blue ice reflecting GLSL Northern Lights!
    seedMatchContext(world, scene, {
      rinkId: 'svalbard',
      end: 3,
      crimson: 2,
      ochre: 2,
      hammer: 'crimson',
      history: [
        { end: 1, crimson: 2, ochre: 0, hammerBefore: 'crimson', hammerAfter: 'ochre' },
        { end: 2, crimson: 0, ochre: 2, hammerBefore: 'ochre', hammerAfter: 'crimson' },
      ],
    });

    // Carefully staged house cluster keeping every stone cleanly inside the 46° close-up frame (ZERO cropped stones!)
    playFullShot(world, { aimAngle: 0.045, speed: 3.84, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.075, speed: 3.92, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.015, speed: 3.95, spinDir: -1 });
    playFullShot(world, { aimAngle: -0.095, speed: 4.02, spinDir: 1 });
    playFullShot(world, { aimAngle: 0.068, speed: 3.92, spinDir: -1 });

    // Remove any wide stone near bottom edge (z > 1.2) so nothing gets clipped at viewport margin
    for (const s of world.stones) {
      if (s.z > 1.15) s.z = 0.82;
    }

    const target = world.stones.find((s) => s.inPlay && s.team === 'ochre' && Math.abs(s.z) < 0.65) || world.stones[0];
    const baseAngle = Math.atan2(target.z, target.x - SHEET.releaseX);
    world.launchStone({ aimAngle: baseAngle - 0.022, speed: 5.34, spinDir: 1 });

    let postHitSteps = -1;
    for (let step = 0; step < 960; step++) {
      const { collisions, shotFinished } = world.step(PHYSICS.dt, null);
      if (collisions.length > 0) {
        if (postHitSteps < 0) postHitSteps = 0;
        for (const c of collisions) {
          scene.spawnBurst(c.x, c.z, 54, 'impact', 1.2, -0.15);
        }
      }
      if (postHitSteps >= 0) {
        postHitSteps++;
        if (postHitSteps >= 14) break;
      }
      if (shotFinished) break;
    }

    scene.setCameraMode('house');
    scene.setHousePip(false);
    scene.updateAimOverlay(false);
    scene.syncWorld(world, 0.026, true);
    return { showTitle: false, freezePhysics: true };
  }

  // 'end' — Crisp 65° Caliper Overhead in Fjord Cedar Pavilion with non-occluding offset cm leader badges
  seedMatchContext(world, scene, {
    rinkId: 'fjord',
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
    { aimAngle: -0.072, speed: 3.76, spinDir: 1, sweep: { fromX: -1.8, toX: 2.0 } },
    { aimAngle: 0.032, speed: 3.96, spinDir: -1 },
    { aimAngle: -0.056, speed: 3.81, spinDir: 1, sweep: { fromX: -1.6, toX: 2.1 } },
  ];

  for (const s of endScript) {
    if (world.phase !== 'aiming') break;
    playFullShot(world, s, s.sweep || null);
  }

  scene.setCameraMode('caliper');
  scene.setHousePip(false);
  scene.updateAimOverlay(false);
  scene.updateEndCalipers(world.endSummary);
  scene.syncWorld(world, 0.016, true);
  return { showTitle: false, freezePhysics: true };
}
