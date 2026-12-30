// Fjord & Granite — procedural Canvas PBR texture synthesis (zero external assets):
// under-ice painted curling sheet, pebbled ice normal map, Ailsa Craig speckled granite,
// Scandinavian cedar timber boards, and live dynamic brush-glaze roughness & trail surfaces.

import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, SHEET } from './config.js';

/** Deterministic value hash for repeatable procedural grain and granite speckles. */
function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Map world sheet coordinates (x, z) to canvas pixel coordinates (px, py). */
function worldToCanvas(x, z, width, height) {
  const u = (x - SHEET.minX) / (SHEET.maxX - SHEET.minX);
  const v = (z + SHEET.halfWidth) / (SHEET.halfWidth * 2);
  return { px: u * width, py: v * height };
}

/** Paint the crisp under-ice flooded white base, regulation rings, lines & Nordic club crest. */
export function createIceSheetAlbedo() {
  const width = 2048;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const pxPerMeterX = width / (SHEET.maxX - SHEET.minX);
  const pxPerMeterZ = height / (SHEET.halfWidth * 2);

  // 1. Milky-white flooded ice base with soft architectural vignette & cool edge depth
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0.0, '#cfe0ec');
  baseGrad.addColorStop(0.08, '#e8f1f7');
  baseGrad.addColorStop(0.5, '#f2f7fb');
  baseGrad.addColorStop(0.92, '#e8f1f7');
  baseGrad.addColorStop(1.0, '#cfe0ec');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle longitudinal flood-water striations & organic ice sheen bands
  ctx.save();
  for (let i = 0; i < 64; i++) {
    const y = hash2d(i, 3.1) * height;
    const h = 4 + hash2d(i, 7.7) * 18;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(175,204,225,0.12)';
    ctx.fillRect(0, y, width, h);
  }
  ctx.restore();

  // Warm overhead pavilion lamp reflections baked softly beneath top clearcoat
  for (const lx of [-4.8, -1.5, 1.8, 4.7]) {
    const p = worldToCanvas(lx, 0, width, height);
    const rg = ctx.createRadialGradient(p.px, p.py, 10, p.px, p.py, 260);
    rg.addColorStop(0, 'rgba(255, 249, 238, 0.36)');
    rg.addColorStop(0.6, 'rgba(235, 246, 255, 0.12)');
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(p.px - 280, 0, 560, height);
  }

  // 2. Center-sheet original Nordic geometric Fjord & Granite club emblem (beneath the ice)
  drawNordicClubCrest(ctx, worldToCanvas(SHEET.crestX, 0, width, height), pxPerMeterZ * 1.15);

  // 3. House concentric rings centered on the Button (teeX = 4.4, teeZ = 0)
  const tee = worldToCanvas(SHEET.teeX, SHEET.teeZ, width, height);
  const rings = [
    { r: SHEET.ring12, fill: '#1a5282' },
    { r: SHEET.ring8, fill: '#f3f8fc' },
    { r: SHEET.ring4, fill: '#c42b33' },
    { r: SHEET.buttonRadius, fill: '#f8fcff' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.ellipse(tee.px, tee.py, ring.r * pxPerMeterX, ring.r * pxPerMeterZ, 0, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
  }

  // Delicate brass-gold button pin ring
  ctx.beginPath();
  ctx.ellipse(tee.px, tee.py, SHEET.buttonRadius * 0.62 * pxPerMeterX, SHEET.buttonRadius * 0.62 * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(182, 134, 54, 0.72)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Crisp subtle outer ring border
  ctx.beginPath();
  ctx.ellipse(tee.px, tee.py, SHEET.ring12 * pxPerMeterX, SHEET.ring12 * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(18, 46, 74, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 4. Regulation painted curling lines
  const drawVertLine = (worldX, color, lineWidth, dashed = false) => {
    const p = worldToCanvas(worldX, 0, width, height);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    if (dashed) ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(p.px, 0);
    ctx.lineTo(p.px, height);
    ctx.stroke();
    ctx.restore();
  };

  // Near & Far Hog Lines (bold Nordic crimson with fine ivory center seam)
  for (const hx of [SHEET.nearHogX, SHEET.farHogX]) {
    drawVertLine(hx, '#a92a31', 15);
    drawVertLine(hx, 'rgba(250, 246, 240, 0.55)', 2);
  }

  // Tee line & Back line
  drawVertLine(SHEET.teeX, 'rgba(24, 54, 82, 0.72)', 4);
  drawVertLine(SHEET.backLineX, 'rgba(24, 54, 82, 0.72)', 4);

  // Delivery hack line
  drawVertLine(SHEET.hackX, 'rgba(24, 54, 82, 0.42)', 3);

  // Center line spanning from hack to back line
  const hackP = worldToCanvas(SHEET.hackX, 0, width, height);
  const backP = worldToCanvas(SHEET.backLineX, 0, width, height);
  ctx.strokeStyle = 'rgba(24, 54, 82, 0.65)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hackP.px, tee.py);
  ctx.lineTo(backP.px, tee.py);
  ctx.stroke();

  // Subtle side-edge yardage & hog stencils painted under the ice
  ctx.save();
  ctx.fillStyle = 'rgba(30, 58, 86, 0.36)';
  ctx.font = '700 18px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  const farHogP = worldToCanvas(SHEET.farHogX, 0, width, height);
  ctx.fillText('HOG', farHogP.px - 28, 30);
  ctx.fillText('HOG', farHogP.px - 28, height - 16);
  ctx.fillText('TEE', tee.px - 26, 30);
  ctx.fillText('TEE', tee.px - 26, height - 16);
  ctx.fillText('SHEET A · FJORD PAVILION', hackP.px + 135, 30);
  ctx.restore();

  // 5. Fine milky frost glaze veil over the paint so markings feel frozen inside the ice
  ctx.fillStyle = 'rgba(242, 249, 255, 0.08)';
  ctx.fillRect(0, 0, width, height);

  // Delicate natural skate/stone hairline scuffs across the ice
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 140; i++) {
    const sx = hash2d(i, 11.4) * width;
    const sy = hash2d(i, 19.2) * height;
    const len = 22 + hash2d(i, 23.8) * 90;
    const ang = (hash2d(i, 29.5) - 0.5) * 0.25;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Draw an original Nordic geometric snowflake-compass club crest beneath center ice. */
function drawNordicClubCrest(ctx, center, radius) {
  ctx.save();
  ctx.translate(center.px, center.py);
  ctx.globalAlpha = 0.26;

  // Outer brass-navy ring
  ctx.strokeStyle = '#20496d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#b48a44';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point Nordic star / compass rose
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const outer = i % 2 === 0 ? radius * 0.78 : radius * 0.52;
    const mid = radius * 0.2;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -outer);
    ctx.lineTo(mid * 0.45, -mid);
    ctx.lineTo(0, 0);
    ctx.lineTo(-mid * 0.45, -mid);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#1d4e78' : '#b62a31';
    ctx.fill();
    ctx.restore();
  }

  // Subtle fjord mountain chevrons inside core
  ctx.fillStyle = '#edf4f9';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#20496d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.14, radius * 0.07);
  ctx.lineTo(-radius * 0.04, -radius * 0.09);
  ctx.lineTo(radius * 0.04, radius * 0.02);
  ctx.lineTo(radius * 0.11, -radius * 0.06);
  ctx.lineTo(radius * 0.16, radius * 0.07);
  ctx.stroke();

  ctx.restore();
}

/** Generate a tileable pebbled-ice tangent-space normal map from frozen water droplet bumps. */
export function createPebbleNormalMap() {
  const size = 256;
  const heightField = new Float32Array(size * size);

  // Stamp 900 soft frozen pebble droplets onto a wrapping heightfield
  for (let i = 0; i < 900; i++) {
    const cx = hash2d(i, 1.3) * size;
    const cy = hash2d(i, 5.7) * size;
    const r = 1.6 + hash2d(i, 9.1) * 3.2;
    const amp = 0.4 + hash2d(i, 13.7) * 0.6;
    const ir = Math.ceil(r);
    for (let dy = -ir; dy <= ir; dy++) {
      const py = ((Math.floor(cy) + dy) % size + size) % size;
      for (let dx = -ir; dx <= ir; dx++) {
        const d = Math.hypot(dx, dy);
        if (d >= r) continue;
        const px = ((Math.floor(cx) + dx) % size + size) % size;
        const dome = Math.cos((d / r) * Math.PI * 0.5);
        heightField[py * size + px] = Math.max(heightField[py * size + px], dome * amp);
      }
    }
  }

  // Convert heightfield gradients into RGB normal map
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const strength = 2.4;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 6);
  tex.needsUpdate = true;
  return tex;
}

/** Generate Ailsa Craig speckled granite albedo & roughness maps with polished striking band. */
export function createGraniteTextureSet() {
  const width = 512;
  const height = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const actx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext('2d');

  // Base blue-hone granite tone
  actx.fillStyle = '#4f555c';
  actx.fillRect(0, 0, width, height);

  // Base matte-satin roughness on granite shoulder
  rctx.fillStyle = 'rgb(148,148,148)';
  rctx.fillRect(0, 0, width, height);

  // Equatorial polished striking band (V between 0.34 and 0.66)
  const bandTop = Math.floor(height * 0.34);
  const bandH = Math.floor(height * 0.32);
  const bandGrad = actx.createLinearGradient(0, bandTop, 0, bandTop + bandH);
  bandGrad.addColorStop(0.0, '#7c838a');
  bandGrad.addColorStop(0.18, '#b6bec6');
  bandGrad.addColorStop(0.5, '#cbd3db');
  bandGrad.addColorStop(0.82, '#b0b8c0');
  bandGrad.addColorStop(1.0, '#70777e');
  actx.fillStyle = bandGrad;
  actx.fillRect(0, bandTop, width, bandH);

  // Low roughness (glossy specular gleam) along the striking band
  rctx.fillStyle = 'rgb(44,44,44)';
  rctx.fillRect(0, bandTop + 4, width, bandH - 8);

  // Mineral granite speckles (feldspar, quartz, biotite) across whole stone
  for (let i = 0; i < 6500; i++) {
    const x = hash2d(i, 2.7) * width;
    const y = hash2d(i, 8.9) * height;
    const sz = 1 + hash2d(i, 14.3) * 2.6;
    const tone = hash2d(i, 21.1);
    const inBand = y >= bandTop && y <= bandTop + bandH;
    if (tone < 0.36) actx.fillStyle = inBand ? 'rgba(92,98,104,0.34)' : 'rgba(30,34,39,0.55)';
    else if (tone < 0.72) actx.fillStyle = inBand ? 'rgba(225,232,238,0.32)' : 'rgba(128,136,144,0.42)';
    else actx.fillStyle = inBand ? 'rgba(248,250,252,0.42)' : 'rgba(206,212,218,0.36)';
    actx.fillRect(x, y, sz, sz);
  }

  // Subtle horizontal lathe polish rings on top crown (V > 0.72)
  actx.fillStyle = 'rgba(255,255,255,0.06)';
  actx.fillRect(0, Math.floor(height * 0.76), width, height);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

/** Generate warm Scandinavian cedar timber plank texture for the rink bumper boards. */
export function createCedarBoardTexture() {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#b57748');
  grad.addColorStop(0.45, '#965a33');
  grad.addColorStop(1.0, '#6c3e22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Horizontal cathedral grain fibers
  for (let y = 0; y < height; y += 2) {
    const wave = Math.sin(y * 0.14) * 0.5 + 0.5;
    const alpha = 0.05 + wave * 0.09;
    ctx.fillStyle = y % 4 === 0 ? `rgba(52,24,10,${alpha})` : `rgba(235,178,122,${alpha * 0.55})`;
    ctx.fillRect(0, y, width, 2);
  }

  // Plank seam & subtle knot accents
  ctx.fillStyle = 'rgba(42, 18, 8, 0.35)';
  ctx.fillRect(0, Math.floor(height * 0.5), width, 2);

  // Frost rim near ice contact edge
  const frost = ctx.createLinearGradient(0, height * 0.78, 0, height);
  frost.addColorStop(0, 'rgba(225, 240, 250, 0)');
  frost.addColorStop(1, 'rgba(225, 240, 250, 0.32)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, height * 0.78, width, height * 0.22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.needsUpdate = true;
  return tex;
}

/** Generate warm Nordic timber gallery floor planks with soft lantern pools for the rink surround. */
export function createGalleryFloorTexture() {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2d1e15';
  ctx.fillRect(0, 0, width, height);

  const plankH = 32;
  for (let row = 0; row < height / plankH; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const tone = hash2d(row * 7 + col, 4.1);
      const r = Math.round(48 + tone * 24);
      const g = Math.round(31 + tone * 15);
      const b = Math.round(21 + tone * 10);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 1, y + 1, 254, plankH - 2);

      // Subtle wood grain fibers inside each oak plank
      for (let gRow = 2; gRow < plankH - 2; gRow += 4) {
        ctx.fillStyle = gRow % 8 === 0 ? 'rgba(18,9,4,0.22)' : 'rgba(220,165,112,0.06)';
        ctx.fillRect(x + 2, y + gRow, 252, 1.5);
      }
    }
    ctx.fillStyle = 'rgba(14, 8, 4, 0.55)';
    ctx.fillRect(0, y, width, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.needsUpdate = true;
  return tex;
}

/** Live dynamic CanvasTexture pair translating swept GlazeField strokes into crisp wet brush trails. */
export class LiveGlazeSurface {
  constructor() {
    this.width = 1024;
    this.height = 340;

    // 1. Dynamic roughness / glaze mask fed directly into the custom ice shader
    this.glazeCanvas = document.createElement('canvas');
    this.glazeCanvas.width = this.width;
    this.glazeCanvas.height = this.height;
    this.glazeCtx = this.glazeCanvas.getContext('2d');

    this.glazeTexture = new THREE.CanvasTexture(this.glazeCanvas);
    this.glazeTexture.minFilter = THREE.LinearFilter;
    this.glazeTexture.magFilter = THREE.LinearFilter;

    // 2. Crisp visual brush-trail chevron & frost-sheen overlay floating cleanly on the ice
    this.trailCanvas = document.createElement('canvas');
    this.trailCanvas.width = this.width;
    this.trailCanvas.height = this.height;
    this.trailCtx = this.trailCanvas.getContext('2d');

    this.trailTexture = new THREE.CanvasTexture(this.trailCanvas);
    this.trailTexture.colorSpace = THREE.SRGBColorSpace;
    this.trailTexture.minFilter = THREE.LinearFilter;
    this.trailTexture.magFilter = THREE.LinearFilter;

    this.clear();
  }

  clear() {
    this.glazeCtx.fillStyle = '#000000';
    this.glazeCtx.fillRect(0, 0, this.width, this.height);
    this.glazeTexture.needsUpdate = true;

    this.trailCtx.clearRect(0, 0, this.width, this.height);
    this.trailTexture.needsUpdate = true;
  }

  /** Rebuild live glaze & unmistakable tactile broom-chevron trails from the physics GlazeField. */
  syncFromGlazeField(glazeField) {
    if (!glazeField || !glazeField.dirty) return;

    const gctx = this.glazeCtx;
    const tctx = this.trailCtx;
    gctx.fillStyle = '#000000';
    gctx.fillRect(0, 0, this.width, this.height);
    tctx.clearRect(0, 0, this.width, this.height);

    const pxPerMeterX = this.width / (SHEET.maxX - SHEET.minX);
    const pxPerMeterZ = this.height / (SHEET.halfWidth * 2);

    // Group strokes into contiguous sweep ribbons (by age + spatial continuity)
    const strokes = glazeField.strokeHistory;
    const ribbons = [];
    let current = [];
    for (let i = 0; i < strokes.length; i++) {
      const st = strokes[i];
      if (current.length > 0) {
        const prev = current[current.length - 1];
        const jump = Math.hypot(st.x - prev.x, st.z - prev.z);
        if (jump > 0.55 || st.age !== prev.age) {
          ribbons.push(current);
          current = [];
        }
      }
      current.push(st);
    }
    if (current.length > 0) ribbons.push(current);

    for (const ribbon of ribbons) {
      if (ribbon.length < 2) continue;
      const isFresh = ribbon[0].age === 0;
      const baseAlpha = Math.max(0.18, Math.min(1, ribbon[0].alpha));
      const pts = ribbon.map((s) => worldToCanvas(s.x, s.z, this.width, this.height));

      // 1. Shader glaze roughness mask ribbon (sleek melted wet-ice strip)
      gctx.save();
      gctx.lineCap = 'round';
      gctx.lineJoin = 'round';
      gctx.strokeStyle = `rgba(255,255,255,${(baseAlpha * 0.92).toFixed(3)})`;
      gctx.lineWidth = 0.42 * pxPerMeterZ;
      gctx.beginPath();
      gctx.moveTo(pts[0].px, pts[0].py);
      for (let i = 1; i < pts.length; i++) gctx.lineTo(pts[i].px, pts[i].py);
      gctx.stroke();
      gctx.restore();

      // 2. Sculpted wet-ice brushed glaze channel on visual overlay
      tctx.save();
      tctx.lineCap = 'round';
      tctx.lineJoin = 'round';

      // Soft outer frost displacement halo
      tctx.strokeStyle = isFresh
        ? `rgba(68, 168, 218, ${(baseAlpha * 0.28).toFixed(3)})`
        : `rgba(82, 158, 202, ${(baseAlpha * 0.16).toFixed(3)})`;
      tctx.lineWidth = (isFresh ? 0.50 : 0.44) * pxPerMeterZ;
      tctx.beginPath();
      tctx.moveTo(pts[0].px, pts[0].py);
      for (let i = 1; i < pts.length; i++) tctx.lineTo(pts[i].px, pts[i].py);
      tctx.stroke();

      // Crisp inner glassy melted channel (darker cool sapphire-ice gleam)
      tctx.strokeStyle = isFresh
        ? `rgba(38, 134, 186, ${(baseAlpha * 0.34).toFixed(3)})`
        : `rgba(54, 136, 178, ${(baseAlpha * 0.19).toFixed(3)})`;
      tctx.lineWidth = (isFresh ? 0.31 : 0.27) * pxPerMeterZ;
      tctx.beginPath();
      tctx.moveTo(pts[0].px, pts[0].py);
      for (let i = 1; i < pts.length; i++) tctx.lineTo(pts[i].px, pts[i].py);
      tctx.stroke();

      // Bright specular center wet sheen line
      tctx.strokeStyle = isFresh
        ? `rgba(242, 252, 255, ${(baseAlpha * 0.62).toFixed(3)})`
        : `rgba(232, 247, 255, ${(baseAlpha * 0.32).toFixed(3)})`;
      tctx.lineWidth = isFresh ? 4.5 : 2.5;
      tctx.beginPath();
      tctx.moveTo(pts[0].px, pts[0].py);
      for (let i = 1; i < pts.length; i++) tctx.lineTo(pts[i].px, pts[i].py);
      tctx.stroke();
      tctx.restore();

      // 3. Organic silky wet-ice bristle waves & scattered edge frost flecks (replaces rigid zig-zags)
      tctx.save();
      tctx.lineCap = 'round';
      for (let strand = -2; strand <= 2; strand++) {
        const offsetLat = strand * (isFresh ? 0.052 : 0.046) * pxPerMeterZ;
        tctx.strokeStyle = strand === 0
          ? (isFresh ? `rgba(255, 255, 255, ${(baseAlpha * 0.62).toFixed(3)})` : `rgba(240, 250, 255, ${(baseAlpha * 0.28).toFixed(3)})`)
          : (Math.abs(strand) === 1
            ? (isFresh ? `rgba(182, 232, 252, ${(baseAlpha * 0.48).toFixed(3)})` : `rgba(165, 218, 240, ${(baseAlpha * 0.22).toFixed(3)})`)
            : (isFresh ? `rgba(42, 138, 188, ${(baseAlpha * 0.34).toFixed(3)})` : `rgba(48, 132, 174, ${(baseAlpha * 0.16).toFixed(3)})`));
        tctx.lineWidth = strand === 0 ? (isFresh ? 2.6 : 1.6) : (isFresh ? 1.8 : 1.2);
        tctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(pts.length - 1, i + 1)];
          const dx = next.x !== undefined ? next.x - prev.x : next.px - prev.px;
          const dy = next.y !== undefined ? next.y - prev.y : next.py - prev.py;
          const segLen = Math.hypot(dx, dy) || 1;
          const nx = -dy / segLen;
          const ny = dx / segLen;
          const wobble = Math.sin(i * 0.55 + strand * 1.4) * (isFresh ? 2.8 : 1.8);
          const x = pts[i].px + nx * (offsetLat + wobble);
          const y = pts[i].py + ny * (offsetLat + wobble);
          if (i === 0) tctx.moveTo(x, y);
          else tctx.lineTo(x, y);
        }
        tctx.stroke();
      }
      tctx.restore();

      // Delicate feathered transverse broom-stroke shimmer wisps & edge frost grains
      const stepDistPx = isFresh ? 11 : 16;
      let accum = 0;
      let idxStep = 0;
      for (let i = 1; i < pts.length; i++) {
        const dx = pts[i].px - pts[i - 1].px;
        const dy = pts[i].py - pts[i - 1].py;
        accum += Math.hypot(dx, dy);
        if (accum < stepDistPx) continue;
        accum = 0;
        idxStep++;

        const heading = Math.atan2(dy, dx);
        const halfW = (isFresh ? 0.175 : 0.145) * pxPerMeterZ;
        const jitter = (hash2d(idxStep, i * 0.37) - 0.5) * 0.28;
        tctx.save();
        tctx.translate(pts[i].px, pts[i].py);
        tctx.rotate(heading + jitter);

        const grad = tctx.createLinearGradient(0, -halfW, 0, halfW);
        const peakA = isFresh ? (baseAlpha * 0.56).toFixed(3) : (baseAlpha * 0.24).toFixed(3);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.28, `rgba(240,252,255,${peakA})`);
        grad.addColorStop(0.5, `rgba(120,210,245,${(parseFloat(peakA) * 0.85).toFixed(3)})`);
        grad.addColorStop(0.72, `rgba(240,252,255,${peakA})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        tctx.strokeStyle = grad;
        tctx.lineWidth = isFresh ? 3.2 : 2.0;
        tctx.beginPath();
        tctx.moveTo(-2.5, -halfW);
        tctx.quadraticCurveTo(3.0 * (idxStep % 2 === 0 ? 1 : -1), 0, -2.5, halfW);
        tctx.stroke();

        // Fine scraped frost mist specks pushed cleanly along the outer rim of the brush trail
        if (isFresh) {
          const j1 = hash2d(idxStep, 7.1) * 5;
          const j2 = hash2d(idxStep, 13.4) * 5;
          tctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          tctx.beginPath();
          tctx.arc(-1, halfW + 1 + j1, 1.4, 0, Math.PI * 2);
          tctx.arc(1.5, -halfW - 1 - j2, 1.2, 0, Math.PI * 2);
          tctx.fill();
        }
        tctx.restore();
      }
    }

    glazeField.dirty = false;
    this.glazeTexture.needsUpdate = true;
    this.trailTexture.needsUpdate = true;
  }
}
