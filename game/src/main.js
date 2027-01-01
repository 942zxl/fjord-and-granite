// Fjord & Granite — main game state machine, Bonspiel Cup & Tactical Challenge orchestrator,
// fixed-timestep 120 Hz physics loop, articulated crew sync & deterministic ?shot= runner.

import { evaluateAiSweep, planSkipStrategy } from './ai.js';
import { CurlingAudio } from './audio.js';
import { CAMERA_MODES, PHYSICS, TEAMS } from './config.js';
import { InputController } from './input.js';
import { CurlingWorld, predictDualSweepLines } from './physics.js';
import { getRinkPreset, RINK_ORDER } from './rink-presets.js';
import { RinkScene } from './rink-scene.js';
import { ScoreboardHUD } from './scoreboard.js';
import { stageShowcaseShot } from './shots.js';
import {
  applyTacticalChallenge,
  BonspielCup,
  getRivalForRink,
  getRivalSkip,
  TACTICAL_CHALLENGES,
} from './tournament.js';

class FjordGraniteGame {
  constructor() {
    this.canvas = document.getElementById('rink-canvas');
    this.scene = new RinkScene(this.canvas);
    this.hud = new ScoreboardHUD();
    this.audio = new CurlingAudio();
    this.cup = new BonspielCup();

    const params = new URLSearchParams(window.location.search);
    this.shotParam = params.get('shot');
    const seedParam = Number(params.get('seed') || '1') || 1;

    this.setupChoices = {
      gameFormat: 'quick', // 'quick' | 'bonspiel' | 'challenge'
      challengeId: TACTICAL_CHALLENGES[0].id,
      mode: 'ai',
      aiDifficulty: 'skip',
      preset: 'club',
      rinkId: 'fjord',
    };
    this.world = new CurlingWorld({
      ...this.setupChoices,
      rivalSkip: getRivalForRink('fjord'),
      seed: seedParam,
    });
    this.scene.applyRinkTheme(this.world.rink);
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
      onCallChange: (call) => {
        this.audio.playWoodClick();
        this.hud.showToast(`Skip calls ${call.label} — ${call.hint}`, 1.7);
      },
      onCycleRink: () => this.cycleRink(),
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
      this.hud.render(this.world, this.input.getState(), this.scene, this.cup);
      this.scene.render();
      window.__FJORD_READY__ = true;
    } else {
      this.showTitleOverlay(true);
      this.hud.render(this.world, this.input.getState(), this.scene, this.cup);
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
    document.getElementById('btn-rink').addEventListener('click', () => this.cycleRink());
    document.getElementById('btn-pip').addEventListener('click', () => this.togglePip());
    document.getElementById('btn-mute').addEventListener('click', () => this.toggleMute());
    document.getElementById('btn-restart').addEventListener('click', () => this.showTitleOverlay(true));
    document.getElementById('btn-turn-out').addEventListener('click', () => this.input.setSpin(-1));
    document.getElementById('btn-turn-in').addEventListener('click', () => this.input.setSpin(1));

    document.querySelectorAll('#called-shots button').forEach((btn) => {
      btn.addEventListener('click', () => this.input.selectCalledShot(btn.getAttribute('data-call')));
    });

    document.getElementById('btn-next-end').addEventListener('click', () => {
      this.audio.playWoodClick();
      if (this.world.challenge) {
        const idx = TACTICAL_CHALLENGES.findIndex((c) => c.id === this.world.challenge.id);
        const nextIdx = this.world.challengeResult?.passed ? (idx + 1) % TACTICAL_CHALLENGES.length : idx;
        this.startTacticalChallenge(TACTICAL_CHALLENGES[nextIdx].id);
        return;
      }
      if (this.world.phase === 'match_over') {
        if (this.cup.active) {
          const outcome = this.cup.recordMatch(this.world.scores.crimson, this.world.scores.ochre);
          if (!outcome.cupComplete && outcome.nextStage) {
            this.startBonspielStage(outcome.nextStage);
            return;
          }
        }
        this.startNewMatch();
      } else {
        this.world.advanceToNextEnd();
        this.scene.updateEndCalipers(null);
        this.aiPlan = null;
        this.aiThinkTimer = 0.65;
      }
    });

    const wireSegGroup = (id, key, attr) => {
      const group = document.getElementById(id);
      if (!group) return;
      group.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playWoodClick();
          group.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.setupChoices[key] = btn.getAttribute(attr);
          this.syncTitleVisibility();
        });
      });
    };

    wireSegGroup('setup-format', 'gameFormat', 'data-format');
    wireSegGroup('setup-rink', 'rinkId', 'data-rink');
    wireSegGroup('setup-mode', 'mode', 'data-mode');
    wireSegGroup('setup-diff', 'aiDifficulty', 'data-diff');
    wireSegGroup('setup-preset', 'preset', 'data-preset');
    wireSegGroup('setup-challenge', 'challengeId', 'data-challenge');
    this.syncTitleVisibility();

    document.getElementById('btn-start-match').addEventListener('click', () => {
      this.audio.ensureReady();
      this.audio.playWoodClick();
      if (this.setupChoices.gameFormat === 'bonspiel') {
        this.startBonspielCup();
      } else if (this.setupChoices.gameFormat === 'challenge') {
        this.startTacticalChallenge(this.setupChoices.challengeId);
      } else {
        this.cup.active = false;
        this.startNewMatch();
      }
    });
  }

  syncTitleVisibility() {
    const fmt = this.setupChoices.gameFormat;
    document.getElementById('setup-quick-block')?.classList.toggle('hidden', fmt !== 'quick');
    document.getElementById('setup-bonspiel-block')?.classList.toggle('hidden', fmt !== 'bonspiel');
    document.getElementById('setup-challenge-block')?.classList.toggle('hidden', fmt !== 'challenge');
    document.getElementById('setup-ai-wrap')?.classList.toggle('hidden', this.setupChoices.mode !== 'ai');
  }

  showTitleOverlay(visible) {
    this.titleOpen = visible;
    document.getElementById('title-overlay').classList.toggle('hidden', !visible);
  }

  openTitleOrRestart() {
    if (this.freezePhysics) return;
    this.showTitleOverlay(true);
  }

  startBonspielCup() {
    const stage = this.cup.start();
    this.startBonspielStage(stage);
  }

  startBonspielStage(stage) {
    this.freezePhysics = false;
    this.showTitleOverlay(false);
    const rival = getRivalSkip(stage.skipId);
    this.world.resetMatch({
      preset: 'club',
      rinkId: stage.rinkId,
      mode: 'ai',
      aiDifficulty: rival.difficulty,
      rivalSkip: rival,
      seed: (Date.now() & 0xffff) || 1,
    });
    this.scene.applyRinkTheme(this.world.rink);
    this.scene.updateEndCalipers(null);
    this.scene.glazeSurface.clear();
    this.aiPlan = null;
    this.aiThinkTimer = 0.7;
    this.hud.showToast(`${stage.label} — vs Skip ${rival.name}`, 2.8);
  }

  startTacticalChallenge(challengeId) {
    this.cup.active = false;
    this.freezePhysics = false;
    this.showTitleOverlay(false);
    const ch = applyTacticalChallenge(this.world, challengeId);
    this.scene.applyRinkTheme(this.world.rink);
    this.scene.updateEndCalipers(null);
    this.scene.glazeSurface.clear();
    this.input.selectCalledShot(ch.calledShot);
    this.aiPlan = null;
    this.hud.showToast(`Challenge: ${ch.name} — ${ch.subtitle}`, 3.0);
  }

  startNewMatch() {
    this.freezePhysics = false;
    this.showTitleOverlay(false);
    const rival = getRivalForRink(this.setupChoices.rinkId);
    this.world.resetMatch({
      ...this.setupChoices,
      rivalSkip: rival,
      seed: (Date.now() & 0xffff) || 1,
    });
    this.scene.applyRinkTheme(this.world.rink);
    this.scene.updateEndCalipers(null);
    this.scene.glazeSurface.clear();
    this.aiPlan = null;
    this.aiThinkTimer = 0.7;
    this.hud.showToast(`${this.world.rink.fullName} — ${TEAMS[this.world.hammer].short} holds End 1 Hammer`);
  }

  cycleRink() {
    this.audio.playWoodClick();
    const idx = RINK_ORDER.indexOf(this.world.rink.id);
    const nextId = RINK_ORDER[(idx + 1) % RINK_ORDER.length];
    this.setupChoices.rinkId = nextId;
    this.world.setRink(nextId);
    this.world.rivalSkip = getRivalForRink(nextId);
    const preset = getRinkPreset(nextId);
    this.scene.applyRinkTheme(preset);
    this.hud.showToast(`${preset.fullName} · ${preset.iceBadge}`, 1.9);
    this.hud.render(this.world, this.input.getState(), this.scene, this.cup);
    if (this.freezePhysics) this.scene.render();
  }

  cycleCamera() {
    this.audio.playWoodClick();
    this.cameraIdx = (this.cameraIdx + 1) % CAMERA_MODES.length;
    this.scene.setCameraMode(CAMERA_MODES[this.cameraIdx].id);
    this.hud.render(this.world, this.input.getState(), this.scene, this.cup);
    if (this.freezePhysics) this.scene.render();
  }

  togglePip() {
    this.audio.playWoodClick();
    this.scene.setHousePip(!this.scene.housePipEnabled);
    this.hud.render(this.world, this.input.getState(), this.scene, this.cup);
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

    let aimInfo = null;
    if (this.world.phase === 'aiming') {
      if (this.world.isHumanTurn()) {
        this.input.tickCharge(frameDt);
        const st = this.input.getState();
        const dualTraj = predictDualSweepLines(st.aimAngle, st.speed, st.spinDir, this.world.glaze, this.world.getEffectiveRink());
        this.scene.updateAimOverlay(true, this.world.currentTeam, st.spinDir, dualTraj);
        aimInfo = {
          aimAngle: st.aimAngle,
          charging: st.charging,
          targetX: dualTraj.natural.endX,
          targetZ: dualTraj.natural.endZ,
        };
      } else {
        this.scene.updateAimOverlay(false);
        this.aiThinkTimer -= frameDt;
        if (this.aiThinkTimer <= 0) {
          this.aiPlan = planSkipStrategy(this.world);
          this.deliverShot(this.aiPlan);
          const skipName = this.world.rivalSkip ? this.world.rivalSkip.name : 'Oslo Ochre';
          this.hud.showToast(`${skipName} calls ${this.aiPlan.kind}`, 1.8);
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
          this.scene.spawnBurst(c.x, c.z, Math.min(42, 16 + Math.round(c.impulse * 9)), 'impact', 0, 0);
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

    let maxSpeed = 0;
    for (const s of this.world.stones) {
      if (s.inPlay) maxSpeed = Math.max(maxSpeed, Math.hypot(s.vx, s.vz));
    }
    this.audio.updateMotionAudio(maxSpeed, this.world.sweepState.active, this.world.sweepState.phase);

    this.scene.syncWorld(this.world, frameDt, false, aimInfo);
    this.hud.render(this.world, this.input.getState(), this.scene, this.cup);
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
