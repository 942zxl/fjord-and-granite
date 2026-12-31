// Fjord & Granite — authentic Nordic club hanging flip-card scoreboard & HUD manager.

import { CAMERA_MODES, PHYSICS, TEAMS, WEIGHT_ZONES } from './config.js';

const HAMMER_SVG = `<span class="hammer-badge" title="Hammer (Last Stone Advantage)"><svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M4 5.5L8.2 3L11.5 5.2L9.8 7.5L16.5 14.2L14.5 16.2L7.8 9.5L5.8 11L3.5 7.8Z" fill="#231308"/></svg></span>`;

/** Find the closest weight zone label for a given delivery speed (m/s). */
export function describeWeightZone(speed) {
  let closest = WEIGHT_ZONES[0];
  let bestDiff = Infinity;
  for (const z of WEIGHT_ZONES) {
    const d = Math.abs(speed - z.speed);
    if (d < bestDiff) {
      bestDiff = d;
      closest = z;
    }
  }
  return closest;
}

/** Controller binding the wooden club scoreboard, gauge, sweep indicators & end caliper card. */
export class ScoreboardHUD {
  constructor() {
    this.elEndBadge = document.getElementById('hud-end-badge');
    this.elRinkBtn = document.getElementById('btn-rink');
    this.elFgzBadge = document.getElementById('hud-fgz-badge');
    this.elCaliperTags = document.getElementById('caliper-tags-layer');
    this.elCalledPanel = document.getElementById('called-shots-panel');
    this.elCalledBtns = Array.from(document.querySelectorAll('#called-shots button'));
    this.elEndHeaders = document.getElementById('board-end-headers');
    this.elEndsCrimson = document.getElementById('ends-crimson');
    this.elEndsOchre = document.getElementById('ends-ochre');
    this.elHammerCrimson = document.getElementById('hammer-crimson');
    this.elHammerOchre = document.getElementById('hammer-ochre');
    this.elTotalCrimson = document.getElementById('total-crimson');
    this.elTotalOchre = document.getElementById('total-ochre');
    this.elPipsCrimson = document.getElementById('pips-crimson');
    this.elPipsOchre = document.getElementById('pips-ochre');
    this.elRowCrimson = document.getElementById('row-crimson');
    this.elRowOchre = document.getElementById('row-ochre');
    this.elShotRock = document.getElementById('hud-shot-rock');

    this.elCamBtn = document.getElementById('btn-camera');
    this.elPipBtn = document.getElementById('btn-pip');
    this.elMuteBtn = document.getElementById('btn-mute');
    this.elPipFrame = document.getElementById('house-pip-frame');
    this.elToast = document.getElementById('rink-toast');

    this.elTurnOut = document.getElementById('btn-turn-out');
    this.elTurnIn = document.getElementById('btn-turn-in');
    this.elDeliveryPanel = document.getElementById('delivery-gauge-panel');
    this.elSweepPanel = document.getElementById('sweep-live-panel');
    this.elGaugeReadout = document.getElementById('gauge-readout');
    this.elWeightFill = document.getElementById('weight-fill');
    this.elWeightNeedle = document.getElementById('weight-needle');
    this.elGlazeReadout = document.getElementById('glaze-readout');
    this.elSweepMeterFill = document.getElementById('sweep-meter-fill');
    this.elKeyLeft = document.getElementById('key-left');
    this.elKeyBoth = document.getElementById('key-both');
    this.elKeyRight = document.getElementById('key-right');
    this.elTurnBanner = document.getElementById('turn-banner');
    this.elControlHint = document.getElementById('control-hint');

    this.elEndCard = document.getElementById('end-summary-card');
    this.elEndEyebrow = document.getElementById('end-modal-eyebrow');
    this.elEndTitle = document.getElementById('end-modal-title');
    this.elEndSub = document.getElementById('end-modal-sub');
    this.elCaliperList = document.getElementById('caliper-list');
    this.elNextEndBtn = document.getElementById('btn-next-end');

    this.toastTimer = 0;
  }

  /** Synchronize the wooden hanging-card scoreboard and bottom deck with the live CurlingWorld. */
  render(world, controlState, scene) {
    // 1. End, Rink Ice Profile & Free Guard Zone badges
    this.elEndBadge.textContent = `END ${world.end} / ${world.totalEnds}`;
    if (this.elRinkBtn && world.rink) {
      this.elRinkBtn.textContent = `${world.rink.name.toUpperCase()} · ${world.rink.iceBadge}`;
    }
    const fgzRemaining = Math.max(0, world.preset.fgzStones - world.deliveredInEnd);
    if (fgzRemaining > 0 && world.phase !== 'end_summary' && world.phase !== 'match_over') {
      this.elFgzBadge.textContent = `FGZ · ${fgzRemaining} LEFT`;
      this.elFgzBadge.classList.remove('hidden');
    } else {
      this.elFgzBadge.classList.add('hidden');
    }

    // 2. End-by-end hanging flip cards
    const cols = Math.max(4, world.totalEnds);
    let hdrHtml = '';
    let crHtml = '';
    let ocHtml = '';
    for (let e = 1; e <= cols; e++) {
      hdrHtml += `<span class="end-cell">${e}</span>`;
      const rec = world.endHistory.find((h) => h.end === e);
      if (rec) {
        crHtml += `<span class="end-cell end-card ${rec.crimson > 0 ? 'scored' : ''}">${rec.crimson}</span>`;
        ocHtml += `<span class="end-cell end-card ${rec.ochre > 0 ? 'scored' : ''}">${rec.ochre}</span>`;
      } else if (e === world.end) {
        crHtml += `<span class="end-cell end-card current-end">·</span>`;
        ocHtml += `<span class="end-cell end-card current-end">·</span>`;
      } else {
        crHtml += `<span class="end-cell end-card future-end">-</span>`;
        ocHtml += `<span class="end-cell end-card future-end">-</span>`;
      }
    }
    this.elEndHeaders.innerHTML = hdrHtml;
    this.elEndsCrimson.innerHTML = crHtml;
    this.elEndsOchre.innerHTML = ocHtml;

    // 3. Hammer indicator & active turn highlight
    this.elHammerCrimson.innerHTML = world.hammer === 'crimson' ? HAMMER_SVG : '';
    this.elHammerOchre.innerHTML = world.hammer === 'ochre' ? HAMMER_SVG : '';
    this.elTotalCrimson.textContent = String(world.scores.crimson);
    this.elTotalOchre.textContent = String(world.scores.ochre);

    this.elRowCrimson.classList.toggle('active-turn', world.currentTeam === 'crimson' && world.phase !== 'end_summary');
    this.elRowOchre.classList.toggle('active-turn', world.currentTeam === 'ochre' && world.phase !== 'end_summary');

    // 4. Remaining stone pips
    this.renderStonePips(this.elPipsCrimson, 'crimson', world.remaining.crimson, world.stonesPerTeam);
    this.renderStonePips(this.elPipsOchre, 'ochre', world.remaining.ochre, world.stonesPerTeam);

    // 5. Live Shot-Rock indicator
    const house = world.getHouseSummary();
    this.elShotRock.classList.remove('crimson', 'ochre');
    if (house.team) {
      this.elShotRock.classList.add(house.team);
      this.elShotRock.textContent = `SITTING: ${TEAMS[house.team].short} · ${house.points}`;
    } else {
      this.elShotRock.textContent = 'HOUSE OPEN';
    }

    // 6. Camera & House Zoom PiP frame sync
    const camDef = CAMERA_MODES.find((c) => c.id === scene.cameraMode) || CAMERA_MODES[0];
    this.elCamBtn.textContent = `CAM: ${camDef.label.toUpperCase()}`;
    this.elPipBtn.classList.toggle('active', scene.housePipEnabled);
    this.syncPipOverlay(scene);

    // 7. Bottom Deck: Delivery Weight vs Live Sweeping Glaze readout
    this.elTurnOut.classList.toggle('active', controlState.spinDir < 0);
    this.elTurnIn.classList.toggle('active', controlState.spinDir > 0);

    if (world.phase === 'sliding') {
      this.elDeliveryPanel.classList.add('hidden');
      this.elCalledPanel?.classList.add('hidden');
      this.elSweepPanel.classList.remove('hidden');

      const active = world.activeStone;
      const glaze = active ? Math.round((active.lastGlaze || 0) * 100) : 0;
      const dragCut = Math.round(glaze * PHYSICS.glazeDragReduction);
      const curlCut = Math.round(glaze * PHYSICS.glazeCurlReduction);
      this.elGlazeReadout.textContent = `GLAZE ${glaze}% · DRAG -${dragCut}% · CURL -${curlCut}%`;
      this.elSweepMeterFill.style.width = `${Math.max(4, glaze)}%`;

      const sw = world.sweepState;
      this.elKeyLeft.classList.toggle('lit', sw.active && sw.mode === 'left');
      this.elKeyBoth.classList.toggle('lit', sw.active && sw.mode === 'both');
      this.elKeyRight.classList.toggle('lit', sw.active && sw.mode === 'right');

      const teamName = TEAMS[world.currentTeam].short;
      this.elTurnBanner.textContent = sw.active ? `${teamName} SWEEPING HARD!` : `${teamName} STONE IN PLAY`;
      this.elControlHint.textContent = world.isHumanTurn()
        ? 'Hold SPACE / Click to melt ice & carry · A / D edge sweep'
        : 'Skip AI reading line and sweeping ice...';
    } else {
      this.elDeliveryPanel.classList.remove('hidden');
      this.elCalledPanel?.classList.remove('hidden');
      this.elSweepPanel.classList.add('hidden');
      if (this.elCalledBtns) {
        this.elCalledBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-call') === controlState.calledShot));
      }

      const pct = Math.max(0, Math.min(1, (controlState.speed - PHYSICS.minLaunchSpeed) / (PHYSICS.maxLaunchSpeed - PHYSICS.minLaunchSpeed)));
      const zone = describeWeightZone(controlState.speed);
      this.elWeightFill.style.width = `${(pct * 100).toFixed(1)}%`;
      this.elWeightNeedle.style.left = `${(pct * 100).toFixed(1)}%`;
      this.elGaugeReadout.textContent = `${zone.label.toUpperCase()} · ${controlState.speed.toFixed(2)} m/s`;

      const teamName = TEAMS[world.currentTeam].short;
      if (world.phase === 'aiming') {
        this.elTurnBanner.textContent = world.isHumanTurn()
          ? `${teamName} TO DELIVER`
          : `${teamName} SKIP THINKING...`;
        this.elControlHint.textContent = controlState.charging
          ? 'Release to deliver stone · Sweep once across hog line!'
          : 'Move mouse to aim · Scroll or hold Click/Space for weight · Q/E spin';
      } else if (world.phase === 'end_summary') {
        this.elTurnBanner.textContent = `END ${world.end} COMPLETE`;
        this.elControlHint.textContent = 'Review button calipers and proceed to next end';
      } else {
        this.elTurnBanner.textContent = 'MATCH COMPLETE';
        this.elControlHint.textContent = 'Start a fresh match anytime with NEW (R)';
      }
    }

    // 8. End-of-End Measurement Modal & Floating In-World 3D Brass Caliper Badges
    this.renderEndModal(world);
    this.renderFloatingCaliperTags(world, scene);
  }

  /** Project top 3 measured stones to viewport pixels and render floating brass distance tags. */
  renderFloatingCaliperTags(world, scene) {
    if (!this.elCaliperTags) return;
    if ((world.phase !== 'end_summary' && world.phase !== 'match_over') || !world.endSummary?.ranked?.length) {
      this.elCaliperTags.innerHTML = '';
      return;
    }
    const top = world.endSummary.ranked.slice(0, 3);
    const placed = [];
    let html = '';
    top.forEach((entry, idx) => {
      const p = scene.projectWorldToScreen(entry.stone.x, 0.24, entry.stone.z);
      if (!p.visible) return;
      let tx = p.x;
      let ty = p.y;
      // Nudge vertically if two stone tags sit within 26px of each other
      for (const prev of placed) {
        if (Math.abs(tx - prev.x) < 76 && Math.abs(ty - prev.y) < 26) {
          ty = prev.y + (ty >= prev.y ? 28 : -28);
        }
      }
      placed.push({ x: tx, y: ty });
      const isScoring = idx < world.endSummary.points;
      const cm = Math.round(entry.dist * 100);
      const label = isScoring ? `#${idx + 1} · ${cm} cm ★` : `#${idx + 1} · ${cm} cm`;
      html += `<div class="caliper-tag ${isScoring ? 'scoring' : 'rival'}" style="left:${tx.toFixed(1)}px;top:${ty.toFixed(1)}px">${label}</div>`;
    });
    this.elCaliperTags.innerHTML = html;
  }

  renderStonePips(container, team, remaining, total) {
    let html = '';
    for (let i = 0; i < total; i++) {
      const cls = i < remaining ? `stone-pip ${team}` : 'stone-pip spent';
      html += `<span class="${cls}"></span>`;
    }
    container.innerHTML = html;
  }

  syncPipOverlay(scene) {
    if (!scene.housePipEnabled || scene.cameraMode === 'house') {
      this.elPipFrame.classList.add('hidden');
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pipSize = Math.round(Math.min(w, h) * 0.235);
    this.elPipFrame.style.width = `${pipSize + 4}px`;
    this.elPipFrame.style.height = `${pipSize + 24}px`;
    this.elPipFrame.classList.remove('hidden');
  }

  renderEndModal(world) {
    if (world.phase !== 'end_summary' && world.phase !== 'match_over') {
      this.elEndCard.classList.add('hidden');
      return;
    }
    const sum = world.endSummary;
    this.elEndCard.classList.remove('hidden');

    if (world.phase === 'match_over') {
      const winner = TEAMS[world.matchWinner];
      this.elEndEyebrow.textContent = `FINAL RESULT · ${world.end} ENDS`;
      this.elEndTitle.textContent = `${winner.name} Wins ${world.scores.crimson}–${world.scores.ochre}`;
      this.elEndSub.textContent = sum && sum.team
        ? `End ${sum.end}: ${TEAMS[sum.team].name} scored ${sum.points}${sum.isSteal ? ' (Steal!)' : ''}`
        : `End ${world.end}: Blank End`;
      this.elNextEndBtn.textContent = 'PLAY NEW MATCH';
    } else {
      this.elEndEyebrow.textContent = `END ${sum.end} CALIPER MEASUREMENT`;
      if (sum.team) {
        this.elEndTitle.textContent = `${TEAMS[sum.team].name} Scores ${sum.points}`;
        this.elEndSub.textContent = `${sum.isSteal ? 'Steal without Hammer · ' : ''}Hammer moves to ${TEAMS[sum.nextHammer].name}`;
      } else {
        this.elEndTitle.textContent = 'Blank End (0 – 0)';
        this.elEndSub.textContent = `${TEAMS[sum.nextHammer].name} retains the Hammer`;
      }
      this.elNextEndBtn.textContent = world.end >= world.totalEnds ? 'PLAY EXTRA END →' : `START END ${world.end + 1} →`;
    }

    // List top 4 closest stones with exact caliper distance to button center
    if (sum && sum.ranked.length > 0) {
      let rows = '';
      const top = sum.ranked.slice(0, 4);
      top.forEach((entry, idx) => {
        const isScoring = idx < sum.points;
        const t = TEAMS[entry.team];
        rows += `
          <div class="caliper-row ${isScoring ? 'scoring' : ''}">
            <span>#${idx + 1} · <strong style="color:${t.accentCss}">${t.short}</strong>${isScoring ? ' ★' : ''}</span>
            <span class="caliper-dist">${entry.dist.toFixed(2)} m</span>
          </div>`;
      });
      this.elCaliperList.innerHTML = rows;
    } else {
      this.elCaliperList.innerHTML = `<div class="caliper-row"><span>No stones inside 12-foot house</span><span class="caliper-dist">—</span></div>`;
    }
  }

  showToast(message, durationSec = 2.6) {
    if (!message) return;
    this.elToast.textContent = message;
    this.elToast.classList.remove('hidden');
    this.toastTimer = durationSec;
  }

  tickToast(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.elToast.classList.add('hidden');
    }
  }

  setMutedLabel(muted) {
    this.elMuteBtn.textContent = muted ? 'SFX OFF' : 'SFX ON';
  }
}
