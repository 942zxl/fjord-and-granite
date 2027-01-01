// Fjord & Granite — Nordic Bonspiel Cup (3-venue championship vs named rival Skips)
// and 6 playable Tactical Curling Challenges with real staged physics boards & win checks.

import { SHEET, STONE } from './config.js';
import { distanceToButton, evaluateHouseScore, isStoneInHouse } from './physics.js';

/** Three named rival Skips anchoring the 3-stage Nordic Bonspiel Cup. */
export const RIVAL_SKIPS = Object.freeze({
  astrid: {
    id: 'astrid',
    name: 'Astrid Lind',
    title: 'Precision Draw Architect',
    rinkId: 'fjord',
    difficulty: 'club',
    drawBias: 1.32,
    guardBias: 1.25,
    takeoutBias: 0.78,
    blurb: 'Builds patient center guards and curls tight behind cover on Fjord Cedar ice.',
  },
  henrik: {
    id: 'henrik',
    name: 'Henrik Solberg',
    title: 'Oslo Power Striker',
    rinkId: 'oslo',
    difficulty: 'skip',
    drawBias: 0.88,
    guardBias: 0.72,
    takeoutBias: 1.42,
    blurb: 'Punishes exposed rocks with blistering takeouts on Oslo Royal fast keen ice.',
  },
  freja: {
    id: 'freja',
    name: 'Freja Nordvik',
    title: 'Arctic Grandmaster',
    rinkId: 'svalbard',
    difficulty: 'master',
    drawBias: 1.18,
    guardBias: 1.15,
    takeoutBias: 1.25,
    blurb: 'Reads heavy glacier curl under the Svalbard aurora with surgical precision.',
  },
});

export const BONSPIEL_STAGES = Object.freeze([
  { stage: 1, label: 'Quarterfinal · Fjord Pavilion', skipId: 'astrid', rinkId: 'fjord', ends: 4 },
  { stage: 2, label: 'Semifinal · Oslo Royal Hall',   skipId: 'henrik', rinkId: 'oslo', ends: 4 },
  { stage: 3, label: 'Grand Final · Svalbard Tarn',   skipId: 'freja',  rinkId: 'svalbard', ends: 4 },
]);

export function getRivalSkip(id) {
  return RIVAL_SKIPS[id] || RIVAL_SKIPS.astrid;
}

export function getRivalForRink(rinkId) {
  if (rinkId === 'oslo') return RIVAL_SKIPS.henrik;
  if (rinkId === 'svalbard') return RIVAL_SKIPS.freja;
  return RIVAL_SKIPS.astrid;
}

function makeStagedStone(id, team, x, z) {
  return {
    id,
    team,
    x,
    z,
    vx: 0,
    vz: 0,
    omega: 0,
    angle: (id * 1.37) % (Math.PI * 2),
    inPlay: true,
    isActiveDelivery: false,
    touchedInShot: false,
    trail: [],
    lastGlaze: 0,
    wasOppGuard: false,
  };
}

/** Six one-shot tactical curling puzzles testing real curling strategy & sweeping feel. */
export const TACTICAL_CHALLENGES = Object.freeze([
  {
    id: 'draw_pin',
    name: 'Draw the Pin',
    rinkId: 'fjord',
    subtitle: 'Curl around the center guard onto the 4-ft button.',
    hint: 'Use IN-turn + Button weight, then sweep lightly past the guard.',
    calledShot: 'draw',
    stones: [
      { team: 'ochre', x: 2.05, z: -0.06 },
      { team: 'ochre', x: 4.55, z: 0.72 },
    ],
    evaluate(world) {
      const my = world.stones.find((s) => s.inPlay && s.team === 'crimson');
      const d = my ? distanceToButton(my.x, my.z) : 99;
      const passed = Boolean(my && d <= SHEET.ring4);
      return {
        passed,
        title: passed ? 'Pin Drawn!' : 'Short of the 4-Foot',
        detail: my ? `Finished ${(d * 100).toFixed(0)} cm from button (goal ≤ 61 cm).` : 'Stone did not stay in play.',
      };
    },
  },
  {
    id: 'freeze_guard',
    name: 'Freeze Behind Cover',
    rinkId: 'fjord',
    subtitle: 'Nestle gently in front of Ochre shot rock without knocking it back.',
    hint: 'Choose FREEZE (3) weight and sweep gently to stop kissing the front stone.',
    calledShot: 'freeze',
    stones: [
      { team: 'crimson', x: 1.95, z: 0.24 },
      { team: 'ochre', x: 4.62, z: 0.04 },
    ],
    evaluate(world) {
      const h = evaluateHouseScore(world.stones);
      const passed = h.team === 'crimson' && h.points >= 1;
      return {
        passed,
        title: passed ? 'Textbook Freeze!' : 'Ochre Still Holds Shot',
        detail: passed
          ? `Crimson froze to ${(h.ranked[0].dist * 100).toFixed(0)} cm and stole shot rock.`
          : 'Finish closer to the button than Ochre’s stone.',
      };
    },
  },
  {
    id: 'double_takeout',
    name: 'Aurora Double Takeout',
    rinkId: 'svalbard',
    subtitle: 'Clear both Ochre rocks from the house in one heavy strike.',
    hint: 'Choose TAKEOUT (4), aim slightly thin on the front Ochre stone!',
    calledShot: 'takeout',
    stones: [
      { team: 'ochre', x: 4.22, z: -0.16 },
      { team: 'ochre', x: 4.66, z: 0.14 },
      { team: 'crimson', x: 4.95, z: -1.15 },
    ],
    evaluate(world) {
      const remainingOchre = world.stones.filter((s) => s.inPlay && s.team === 'ochre' && isStoneInHouse(s)).length;
      const passed = remainingOchre === 0;
      return {
        passed,
        title: passed ? 'Clean Double Takeout!' : `${remainingOchre} Ochre Rock(s) Left`,
        detail: passed ? 'Cleared the Svalbard house cleanly under the Northern Lights.' : 'Remove both Ochre stones from the 12-ft house.',
      };
    },
  },
  {
    id: 'hit_and_roll',
    name: 'Hit & Roll Behind Cover',
    rinkId: 'oslo',
    subtitle: 'Remove Ochre’s counter and roll Crimson inside the 8-ft ring.',
    hint: 'Strike the edge of Ochre’s stone at Takeout weight on fast Oslo ice.',
    calledShot: 'takeout',
    stones: [
      { team: 'crimson', x: 2.10, z: -0.42 },
      { team: 'ochre', x: 4.35, z: 0.12 },
    ],
    evaluate(world) {
      const ochreIn = world.stones.filter((s) => s.inPlay && s.team === 'ochre' && isStoneInHouse(s)).length;
      const myBest = world.stones
        .filter((s) => s.inPlay && s.team === 'crimson')
        .reduce((best, s) => Math.min(best, distanceToButton(s.x, s.z)), 99);
      const passed = ochreIn === 0 && myBest <= SHEET.ring8;
      return {
        passed,
        title: passed ? 'Masterful Hit & Roll!' : 'Incomplete Roll',
        detail: passed
          ? `Cleared Ochre and rolled to ${(myBest * 100).toFixed(0)} cm.`
          : 'Clear Ochre from the house and keep Crimson inside 8-ft (122 cm).',
      };
    },
  },
  {
    id: 'peel_stick',
    name: 'Peel Center Guard',
    rinkId: 'oslo',
    subtitle: 'Blast Ochre’s center guard completely off the sheet.',
    hint: 'Full Takeout weight straight down the center line.',
    calledShot: 'takeout',
    stones: [
      { team: 'ochre', x: 2.15, z: 0.02 },
      { team: 'crimson', x: 4.45, z: 0.35 },
    ],
    evaluate(world) {
      const guardLeft = world.stones.some((s) => s.inPlay && s.team === 'ochre');
      const passed = !guardLeft;
      return {
        passed,
        title: passed ? 'Guard Peeled Clean!' : 'Guard Still Blocking',
        detail: passed ? 'Opened the center lane cleanly for your Skip.' : 'Knock Ochre’s center guard completely out of play.',
      };
    },
  },
  {
    id: 'hammer_win',
    name: 'Last-Rock Hammer for Two',
    rinkId: 'svalbard',
    subtitle: 'Score 2+ Crimson points on the final hammer stone of the match!',
    hint: 'Draw inside Ochre’s 8-ft stone to count alongside your existing Crimson rock.',
    calledShot: 'draw',
    stones: [
      { team: 'crimson', x: 4.25, z: -0.34 },
      { team: 'ochre', x: 4.88, z: 0.68 },
      { team: 'ochre', x: 2.20, z: 0.32 },
    ],
    evaluate(world) {
      const h = evaluateHouseScore(world.stones);
      const passed = h.team === 'crimson' && h.points >= 2;
      return {
        passed,
        title: passed ? `Hammer Victory! (+${h.points})` : 'Missed the Deuce',
        detail: passed
          ? `Converted the final Hammer for ${h.points} Crimson points!`
          : `House counts ${h.team ? `${h.team.toUpperCase()} ${h.points}` : '0'} (need Crimson 2+).`,
      };
    },
  },
]);

/** Stage a single-shot Tactical Challenge onto a live CurlingWorld instance. */
export function applyTacticalChallenge(world, challengeId) {
  const ch = TACTICAL_CHALLENGES.find((c) => c.id === challengeId) || TACTICAL_CHALLENGES[0];
  world.resetMatch({ preset: 'club', rinkId: ch.rinkId, mode: 'ai', seed: 101 });
  world.challenge = ch;
  world.end = 4;
  world.hammer = 'crimson';
  world.currentTeam = 'crimson';
  world.deliveredInEnd = 10; // FGZ expired so peels/takeouts are legal
  world.remaining = { crimson: 1, ochre: 0 };
  world.stones = ch.stones.map((st, idx) => makeStagedStone(idx + 1, st.team, st.x, st.z));
  world.nextStoneId = world.stones.length + 1;
  world.phase = 'aiming';
  return ch;
}

/** Stateful manager for the 3-stage Nordic Bonspiel Cup championship ladder. */
export class BonspielCup {
  constructor() {
    this.active = false;
    this.stageIndex = 0;
    this.results = [];
  }

  start() {
    this.active = true;
    this.stageIndex = 0;
    this.results = [];
    return this.currentStage();
  }

  currentStage() {
    return BONSPIEL_STAGES[Math.min(this.stageIndex, BONSPIEL_STAGES.length - 1)];
  }

  recordMatch(crimsonScore, ochreScore) {
    const won = crimsonScore >= ochreScore;
    this.results.push({ stage: this.stageIndex + 1, won, crimsonScore, ochreScore });
    if (won && this.stageIndex < BONSPIEL_STAGES.length - 1) {
      this.stageIndex++;
      return { cupComplete: false, won, nextStage: this.currentStage() };
    }
    const cupWon = won && this.stageIndex === BONSPIEL_STAGES.length - 1;
    this.active = false;
    return { cupComplete: true, won, cupWon };
  }
}
