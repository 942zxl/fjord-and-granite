// Fjord & Granite — canonical curling sheet dimensions, physics tuning, rules & Nordic palette.

export const SHEET = Object.freeze({
  length: 14.8,           // Full visible ice length along X: [-7.6, +7.2]
  minX: -7.6,             // Near cedar bumper board behind delivery hack
  maxX: 7.2,              // Far cedar bumper board behind house
  halfWidth: 2.45,        // Lateral half-width along Z: [-2.45, +2.45] (4.90 m wide)
  hackX: -6.55,           // Delivery hack position
  releaseX: -6.2,         // Stone release start coordinate
  nearHogX: -4.2,         // Delivery hog line
  crestX: -1.65,          // Center-sheet Nordic club emblem coordinate
  farHogX: 0.4,           // Far hog line (stones must clear completely)
  teeX: 4.4,              // Center of the House (Button X)
  teeZ: 0.0,              // Center line Z
  backLineX: 6.23,        // Tangent to back edge of 12-foot ring
  ring12: 1.83,           // 12-foot outer ring radius (meters)
  ring8: 1.22,            // 8-foot middle ring radius
  ring4: 0.61,            // 4-foot inner ring radius
  buttonRadius: 0.19,     // Button pin circle radius
});

export const STONE = Object.freeze({
  radius: 0.175,          // 35 cm diameter for crisp overhead 3D legibility
  height: 0.135,          // Granite body height (meters)
  handleHeight: 0.085,    // Curved ergonomic handle elevation above granite cap
  mass: 19.1,             // Regulation Scottish granite stone mass (kg)
  restitution: 0.915,     // Crisp granite-on-granite elastic restitution
  collisionFriction: 0.085, // Tangential friction for realistic spin transfer
  stopSpeed: 0.018,       // Velocity threshold below which stone locks to rest
});

export const PHYSICS = Object.freeze({
  dt: 1 / 120,            // Deterministic 120 Hz fixed physics step
  baseDecel: 0.676,       // Base pebbled-ice deceleration (m/s^2)
  curlAccel: 0.092,       // Base lateral curl acceleration (m/s^2)
  glazeDragReduction: 0.24,  // Swept glaze cuts drag up to 24%
  glazeCurlReduction: 0.68,  // Swept glaze straightens curl up to 68%
  edgeBiasAccel: 0.028,   // Directional A/D edge-sweeping micro-steering (m/s^2)
  minLaunchSpeed: 2.65,   // Minimum release speed (m/s)
  maxLaunchSpeed: 5.55,   // Heavy peel / double takeout speed (m/s)
  maxAimAngle: 0.23,      // Radians left/right from center line
  spinOmegaBase: 2.65,    // Base handle rotation angular velocity (rad/s)
  glazeGridX: 240,        // Spatial resolution along sheet length
  glazeGridZ: 64,         // Spatial resolution across sheet width
  glazeFadePerShot: 0.80, // Persistent glaze retention across shots within an end
});

export const WEIGHT_ZONES = Object.freeze([
  { id: 'guard',   label: 'Guard',   speed: 3.34, pct: 0.24, color: '#6ea8c9' },
  { id: 'draw',    label: 'Draw',    speed: 3.60, pct: 0.33, color: '#58b48b' },
  { id: 'button',  label: 'Button',  speed: 3.80, pct: 0.40, color: '#d89b24' },
  { id: 'hack',    label: 'Hack',    speed: 4.10, pct: 0.50, color: '#d4743b' },
  { id: 'takeout', label: 'Takeout', speed: 4.78, pct: 0.73, color: '#b9282c' },
  { id: 'peel',    label: 'Peel',    speed: 5.38, pct: 0.94, color: '#8f1d28' },
]);

export const TEAMS = Object.freeze({
  crimson: {
    id: 'crimson',
    name: 'Skagen Crimson',
    short: 'CRIMSON',
    handleHex: 0xb9282c,
    handleCss: '#b9282c',
    accentHex: 0xe35652,
    accentCss: '#e35652',
    ringCss: 'rgba(185, 40, 44, 0.35)',
  },
  ochre: {
    id: 'ochre',
    name: 'Oslo Ochre',
    short: 'OCHRE',
    handleHex: 0xd89b24,
    handleCss: '#d89b24',
    accentHex: 0xf4c454,
    accentCss: '#f4c454',
    ringCss: 'rgba(216, 155, 36, 0.38)',
  },
});

export const PALETTE = Object.freeze({
  iceBase: '#edf4f9',
  ringNavy: '#1d4e78',
  ringIvory: '#f4f8fb',
  ringCrimson: '#b62a31',
  lineInk: '#203b54',
  cedarLight: '#a96c42',
  cedarDark: '#693c21',
  brass: '#cfa255',
  brassBright: '#ecc778',
  pavilionBg: '#1c1714',
});

export const MATCH_PRESETS = Object.freeze({
  club: { id: 'club', label: '4 Ends · 6 Stones', ends: 4, stonesPerTeam: 6, fgzStones: 4 },
  championship: { id: 'championship', label: '8 Ends · 8 Stones', ends: 8, stonesPerTeam: 8, fgzStones: 5 },
});

export const CAMERA_MODES = Object.freeze([
  { id: 'overhead',  label: 'Overhead 3D' },
  { id: 'delivery',  label: 'Hack Broadcast' },
  { id: 'house',     label: 'House Close-Up' },
  { id: 'caliper',   label: 'Caliper View' },
  { id: 'topdown',   label: 'Top-Down 90°' },
]);
