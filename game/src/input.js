// Fjord & Granite — mouse aiming, power-band weight charging, Q/E spin toggle & live sweeping controls.

import { PHYSICS, SHEET } from './config.js';
import { CALLED_SHOTS } from './rink-presets.js';

export class InputController {
  constructor(canvas, scene, callbacks) {
    this.canvas = canvas;
    this.scene = scene;
    this.cb = callbacks;

    this.aimAngle = -0.055;
    this.speed = 3.80;
    this.spinDir = 1;
    this.calledShot = 'draw';
    this.charging = false;
    this.chargeDir = 1;
    this.pointerDown = false;

    this.keys = {
      space: false,
      left: false,
      right: false,
    };

    this.bindEvents();
  }

  bindEvents() {
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.cb.canHumanAim()) return;
      const worldPt = this.scene.screenToIceWorld(e.clientX, e.clientY);
      if (!worldPt) return;
      const dx = Math.max(0.8, worldPt.x - SHEET.releaseX);
      const dz = worldPt.z;
      const angle = Math.atan2(dz, dx);
      this.aimAngle = Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, angle));
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.cb.onUserGesture?.();
      this.pointerDown = true;

      if (this.cb.canHumanAim()) {
        // Start smooth power charge from current or low weight
        this.charging = true;
        this.chargeDir = 1;
        this.speed = PHYSICS.minLaunchSpeed + 0.12;
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;
      this.pointerDown = false;
      if (this.charging && this.cb.canHumanAim()) {
        this.charging = false;
        this.cb.onDeliver({ aimAngle: this.aimAngle, speed: this.speed, spinDir: this.spinDir });
      }
      this.charging = false;
    });

    // Mouse wheel fine-tunes preset weight before charging
    this.canvas.addEventListener('wheel', (e) => {
      if (!this.cb.canHumanAim() || this.charging) return;
      e.preventDefault();
      const delta = -Math.sign(e.deltaY) * 0.08;
      this.speed = Math.max(PHYSICS.minLaunchSpeed, Math.min(PHYSICS.maxLaunchSpeed, this.speed + delta));
    }, { passive: false });

    // Direct click/drag on the bottom weight gauge bar sets exact shot speed
    const bar = document.getElementById('weight-bar-wrap');
    if (bar) {
      const applyBarClick = (e) => {
        if (!this.cb.canHumanAim()) return;
        const rect = bar.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this.speed = PHYSICS.minLaunchSpeed + pct * (PHYSICS.maxLaunchSpeed - PHYSICS.minLaunchSpeed);
      };
      bar.addEventListener('pointerdown', (e) => {
        this.cb.onUserGesture?.();
        applyBarClick(e);
      });
    }

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || e.code === 'Space') {
        e.preventDefault();
        this.cb.onUserGesture?.();
        if (!this.keys.space) {
          this.keys.space = true;
          if (this.cb.canHumanAim()) {
            this.charging = true;
            this.chargeDir = 1;
            this.speed = PHYSICS.minLaunchSpeed + 0.12;
          }
        }
      } else if (k === 'a' || k === 'arrowleft') {
        this.keys.left = true;
        if (this.cb.canHumanAim() && !this.charging) {
          this.aimAngle = Math.max(-PHYSICS.maxAimAngle, this.aimAngle - 0.012);
        }
      } else if (k === 'd' || k === 'arrowright') {
        this.keys.right = true;
        if (this.cb.canHumanAim() && !this.charging) {
          this.aimAngle = Math.min(PHYSICS.maxAimAngle, this.aimAngle + 0.012);
        }
      } else if (k === 'w' || k === 'arrowup') {
        if (this.cb.canHumanAim() && !this.charging) {
          this.speed = Math.min(PHYSICS.maxLaunchSpeed, this.speed + 0.1);
        }
      } else if (k === 's' || k === 'arrowdown') {
        if (this.cb.canHumanAim() && !this.charging) {
          this.speed = Math.max(PHYSICS.minLaunchSpeed, this.speed - 0.1);
        }
      } else if (k === 'q') {
        this.setSpin(-1);
      } else if (k === 'e') {
        this.setSpin(1);
      } else if (k === '1' || k === '2' || k === '3' || k === '4') {
        const preset = CALLED_SHOTS[Number(k) - 1];
        if (preset) this.selectCalledShot(preset.id);
      } else if (k === 'v') {
        this.cb.onCycleRink?.();
      } else if (k === 'c') {
        this.cb.onCycleCamera?.();
      } else if (k === 'z') {
        this.cb.onTogglePip?.();
      } else if (k === 'm') {
        this.cb.onToggleMute?.();
      } else if (k === 'r') {
        this.cb.onRestart?.();
      } else if (k === 'enter') {
        if (this.cb.canHumanAim() && !this.charging) {
          this.cb.onDeliver({ aimAngle: this.aimAngle, speed: this.speed, spinDir: this.spinDir });
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || e.code === 'Space') {
        this.keys.space = false;
        if (this.charging && this.cb.canHumanAim()) {
          this.charging = false;
          this.cb.onDeliver({ aimAngle: this.aimAngle, speed: this.speed, spinDir: this.spinDir });
        }
        this.charging = false;
      } else if (k === 'a' || k === 'arrowleft') {
        this.keys.left = false;
      } else if (k === 'd' || k === 'arrowright') {
        this.keys.right = false;
      }
    });
  }

  setSpin(dir) {
    this.spinDir = dir >= 0 ? 1 : -1;
    this.cb.onSpinChange?.(this.spinDir);
  }

  selectCalledShot(callId) {
    const found = CALLED_SHOTS.find((c) => c.id === callId);
    if (!found) return;
    this.calledShot = found.id;
    this.speed = found.speed;
    this.cb.onCallChange?.(found);
  }

  /** Advance smooth oscillatory weight gauge charging while holding Click or Space. */
  tickCharge(dt) {
    if (!this.charging) return;
    const rate = 2.05; // Full sweep across guard->peel in ~1.4 seconds for crisp precision
    this.speed += this.chargeDir * rate * dt;
    if (this.speed >= PHYSICS.maxLaunchSpeed) {
      this.speed = PHYSICS.maxLaunchSpeed;
      this.chargeDir = -1;
    } else if (this.speed <= PHYSICS.minLaunchSpeed) {
      this.speed = PHYSICS.minLaunchSpeed;
      this.chargeDir = 1;
    }
  }

  /** Read active live sweeping input while human stone is sliding down the ice. */
  getSweepInput() {
    if (this.keys.space || this.pointerDown) {
      return { active: true, mode: 'both' };
    }
    if (this.keys.left && !this.keys.right) {
      return { active: true, mode: 'left' };
    }
    if (this.keys.right && !this.keys.left) {
      return { active: true, mode: 'right' };
    }
    return { active: false, mode: 'both' };
  }

  getState() {
    return {
      aimAngle: this.aimAngle,
      speed: this.speed,
      spinDir: this.spinDir,
      calledShot: this.calledShot,
      charging: this.charging,
    };
  }
}
