// Fjord & Granite — 3 switchable Nordic curling rinks with distinct ice physics,
// pavilion lighting moods & architectural finishes, plus Skip called-shot tactical presets.

export const NORDIC_RINKS = Object.freeze({
  fjord: {
    id: 'fjord',
    name: 'Fjord Cedar',
    fullName: 'Fjord Cedar Pavilion',
    iceBadge: 'BALANCED ICE',
    dragScale: 1.0,
    curlScale: 1.0,
    glazeRetention: 0.80,
    bgHex: 0x1d1612,
    fogHex: 0x1d1612,
    railTint: 0xffffff,
    deckTint: 0xffffff,
    keyColor: 0xfff3de,
    keyIntensity: 1.62,
    rimColor: 0xc2e2ff,
    rimIntensity: 0.72,
    spotColor: 0xffe8c6,
    spotIntensity: 9.2,
    hemiSky: 0xf4f9ff,
    hemiGround: 0x623d24,
    reflectionStrength: 0.34,
  },
  svalbard: {
    id: 'svalbard',
    name: 'Svalbard Tarn',
    fullName: 'Svalbard Glacier Tarn',
    iceBadge: 'HEAVY CURL',
    dragScale: 1.07,
    curlScale: 1.24,
    glazeRetention: 0.86,
    bgHex: 0x111a24,
    fogHex: 0x111a24,
    railTint: 0x9fb5c8,
    deckTint: 0x798ea3,
    keyColor: 0xe6f3ff,
    keyIntensity: 1.54,
    rimColor: 0x8fd2ff,
    rimIntensity: 0.92,
    spotColor: 0xd9f0ff,
    spotIntensity: 8.6,
    hemiSky: 0xdcf0ff,
    hemiGround: 0x26394c,
    reflectionStrength: 0.40,
  },
  oslo: {
    id: 'oslo',
    name: 'Oslo Royal',
    fullName: 'Oslo Royal Hall',
    iceBadge: 'FAST KEEN',
    dragScale: 0.91,
    curlScale: 0.92,
    glazeRetention: 0.76,
    bgHex: 0x141d19,
    fogHex: 0x141d19,
    railTint: 0xc79e72,
    deckTint: 0x7f8e7e,
    keyColor: 0xfff9ec,
    keyIntensity: 1.68,
    rimColor: 0xc8ebd8,
    rimIntensity: 0.68,
    spotColor: 0xfff2d6,
    spotIntensity: 9.8,
    hemiSky: 0xf7fbf8,
    hemiGround: 0x2c4237,
    reflectionStrength: 0.37,
  },
});

export const RINK_ORDER = Object.freeze(['fjord', 'svalbard', 'oslo']);

export function getRinkPreset(id) {
  return NORDIC_RINKS[id] || NORDIC_RINKS.fjord;
}

/** Skip tactical called-shot presets adjusting baseline speed and aiming cue. */
export const CALLED_SHOTS = Object.freeze([
  { id: 'guard',   key: '1', label: 'Guard',   speed: 3.34, hint: 'Park cover stone in Free Guard Zone' },
  { id: 'draw',    key: '2', label: 'Draw',    speed: 3.80, hint: 'Curl softly onto the 4-ft Button' },
  { id: 'freeze',  key: '3', label: 'Freeze',  speed: 3.68, hint: 'Nestle gently against shot rock' },
  { id: 'takeout', key: '4', label: 'Takeout', speed: 4.92, hint: 'High-weight strike to clear opponent' },
]);
