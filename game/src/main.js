// Fjord & Granite — main game state machine, fixed-timestep loop, UI wiring & ?shot= runner.

import { evaluateAiSweep, planSkipStrategy } from './ai.js';
import { CurlingAudio } from './audio.js';
import { CAMERA_MODES, PHYSICS, TEAMS } from './config.js';
import { InputController } from './input.js';
import { CurlingWorld, predictShotTrajectory } from './physics.js';
import { RinkScene } from './rink-scene.js';
import { ScoreboardHUD } from './scoreboard.js';
import { stageShowcaseShot } from './shots.js';

class FjordGraniteGame {
  constructor() {
    this.canvas = document.getElementById('rink-canvas');
    this.scene = new RinkScene(this.canvas);
    this.hud = new ScoreboardHUD();
    this.audio = new CurlingAudio();

    const params = new URLSearchParams(window.location.search);
    this.shotParam = params.get('shot');
    const seedParam = Number(params.get('seed') || '1') || 1;

    this.setupChoices = { mode: 'ai', aiDifficulty: 'skip', preset: 'club' };
    this.world = new CurlingWorld({ ...this.setupChoices, seed: seedParam });
    this.aiPlan = null;
    this.aiThinkTimer = 0;
    this.freezePhysics = false;
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.titleOpen = false;
    this.cameraIdx = 0;

    this.input = new InputController(this.canvas, this.scene, {
      canHumanAim: () => !this.titleOpen && !this.freezePhysics && this.world.phase === 'aiming' && this.world.isHumanTurn(),
      onUserGesture: () => this.audio.ensureReady(),
      onDeliver: (shot) => this.deliverShot(shot),
      onSpinChange: () => this.audio.playWoodClick(),
      onCycleCamera: () => this.cycleCamera(),
      onTogglePip: () => this.togglePip(),
      onToggleMute: () => this.toggleMute(),
      onRestart: () => this.openTitleOrRestart(),
    });

    this.bindUiControls();

    if (this.shotParam) {
      const staged = stageShowcaseShot(this.shotParam, this.world, this.scene, this.input);
      this.freezePhysics = staged.freezePhysics;
      this.titleOpen = staged.showTitle;
      this.hud.render(this.world, this.input.getState(), this.scene);
      this.scene.render();
      // Expose deterministic hook for headless/browser screenshot verification
      window.__FJORD_READY__ = true;
    } else {
      this.showTitleOverlay(true);
      this.hud.render(this.world, this.input.getState(), this.scene);
    }

    window.addEventListener('resize', () => {
      this.scene.resize();
      this.hud.syncPipOverlay(this.scene);
      if (this.freezePhysics) this.scene.render();
    });

    requestAnimationFrame((t) => this.loop(t));
  }

  bindUiControls() {
    document.getElementById('btn-camera').addEventListener('click', () => this.cycleCamera());
    document.getElementById('btn-pip').addEventListener('click', () => this.togglePip());
    document.getElementById('btn-mute').addEventListener('click', () => this.toggleMute());
    document.getElementById('btn-restart').addEventListener('click', () => this.showTitleOverlay(true));
    document.getElementById('btn-turn-out').addEventListener('click', () => this.input.setSpin(-1));
    document.getElementById('btn-turn-in').addEventListener('click', () => this.input.setSpin(1));

    document.getElementById('btn-next-end').addEventListener('click', () => {
      this.audio.playWoodClick();
      if (this.world.phase === 'match_over') {
        this.startNewMatch();
      } else {
        this.world.advanceToNextEnd();
        this.scene.updateEndCalipers(null);
        this.aiPlan = null;
        this.aiThinkTimer = 0.65;
      }
    });

    // Title overlay match configuration buttons
    const wireSegGroup = (id, key, attr) => {
      const group = document.getElementById(id);
      if (!group) return;
      group.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playWoodClick();
          group.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.setupChoices[key] = btn.getAttribute(attr);
          if (key === 'mode') {
            document.getElementById('setup-ai-wrap').classList.toggle('hidden', this.setupChoices.mode !== 'ai');
          }
        });
      });
    };

    wireSegGroup('setup-mode', 'mode', 'data-mode');
    wireSegGroup('setup-diff', 'aiDifficulty', 'data-diff');
    wireSegGroup('setup-preset', 'preset', 'data-preset');

    document.getElementById('btn-start-match').addEventListener('click', () => {
      this.audio.ensureReady();
      this.audio.playWoodClick();
      this.startNewMatch();
    });
  }

  showTitleOverlay(visible) {
    this.titleOpen = visible;
    document.getElementById('title-overlay').classList.toggle('hidden', !visible);
  }

  openTitleOrRestart() {
    if (this.freezePhysics) return;
    this.showTitleOverlay(true);
  }

  startNewMatch() {
    this.freezePhysics = false;
    this.showTitleOverlay(false);
    this.world.resetMatch({ ...this.setupChoices, seed: (Date.now() & 0xffff) || 1 });
    this.scene.updateEndCalipers(null);
    this.scene.glazeSurface.clear();
    this.aiPlan = null;
    this.aiThinkTimer = 0.7;
    this.hud.showToast(`Match Started — ${TEAMS[this.world.hammer].short} holds End 1 Hammer`);
  }

  cycleCamera() {
    this.audio.playWoodClick();
    this.cameraIdx = (this.cameraIdx + 1) % CAMERA_MODES.length;
    this.scene.setCameraMode(CAMERA_MODES[this.cameraIdx].id);
    this.hud.render(this.world, this.input.getState(), this.scene);
    if (this.freezePhysics) this.scene.render();
  }

  togglePip() {
    this.audio.playWoodClick();
    this.scene.setHousePip(!this.scene.housePipEnabled);
    this.hud.render(this.world, this.input.getState(), this.scene);
    if (this.freezePhysics) this.scene.render();
  }

  toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this.hud.setMutedLabel(this.audio.muted);
  }

  deliverShot(shot) {
    if (this.world.phase !== 'aiming') return;
    this.world.launchStone(shot);
    this.scene.updateAimOverlay(false);
    this.audio.playWoodClick();
  }

  tickSimulation(frameDt) {
    if (this.freezePhysics) {
      this.scene.render();
      return;
    }

    this.hud.tickToast(frameDt);

    if (this.titleOpen) {
      this.scene.syncWorld(this.world, frameDt);
      this.scene.updateAimOverlay(false);
      this.scene.render();
      return;
    }

    // Human weight-charging & curved trajectory preview
    if (this.world.phase === 'aiming') {
      if (this.world.isHumanTurn()) {
        this.input.tickCharge(frameDt);
        const st = this.input.getState();
        const traj = predictShotTrajectory(st.aimAngle, st.speed, st.spinDir, this.world.glaze);
        this.scene.updateAimOverlay(true, this.world.currentTeam, st.spinDir, traj);
      } else {
        this.scene.updateAimOverlay(false);
        this.aiThinkTimer -= frameDt;
        if (this.aiThinkTimer <= 0) {
          this.aiPlan = planSkipStrategy(this.world);
          this.deliverShot(this.aiPlan);
          this.hud.showToast(`Oslo Ochre calls ${this.aiPlan.kind}`, 1.8);
        }
      }
    } else if (this.world.phase === 'sliding') {
      this.scene.updateAimOverlay(false);
      this.accumulator = Math.min(0.1, this.accumulator + frameDt);

      const sweepInput = this.world.isHumanTurn()
        ? this.input.getSweepInput()
        : evaluateAiSweep(this.world, this.aiPlan);

      while (this.accumulator >= PHYSICS.dt && this.world.phase === 'sliding') {
        const { collisions, shotFinished } = this.world.step(PHYSICS.dt, sweepInput);
        this.accumulator -= PHYSICS.dt;

        for (const c of collisions) {
          this.scene.spawnBurst(c.x, c.z, Math.min(36, 12 + Math.round(c.impulse * 8)), 'impact', 0, 0);
          this.audio.playGraniteClack(c.impulse);
        }

        if (shotFinished) {
          if (this.world.lastNotice) {
            this.hud.showToast(this.world.lastNotice, 2.8);
          }
          if (this.world.phase === 'end_summary' || this.world.phase === 'match_over') {
            this.scene.updateEndCalipers(this.world.endSummary);
            this.audio.playScoreChime(this.world.endSummary ? this.world.endSummary.points : 0);
          } else if (!this.world.isHumanTurn()) {
            this.aiThinkTimer = 0.72;
          }
          break;
        }
      }
    }

    // Update continuous Web Audio roar & sweeping swish
    let maxSpeed = 0;
    for (const s of this.world.stones) {
      if (s.inPlay) maxSpeed = Math.max(maxSpeed, Math.hypot(s.vx, s.vz));
    }
    this.audio.updateMotionAudio(maxSpeed, this.world.sweepState.active, this.world.sweepState.phase);

    this.scene.syncWorld(this.world, frameDt);
    this.hud.render(this.world, this.input.getState(), this.scene);
    this.scene.render();
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.tickSimulation(dt);
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__FJORD_GAME__ = new FjordGraniteGame();
});
