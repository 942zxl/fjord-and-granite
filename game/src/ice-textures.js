// Fjord & Granite — procedural Canvas PBR texture generator (zero external assets):
// dual-theme flooded & dark-glacial ice sheets, 512² micro-pebble normal map, speckled
// Ailsa Craig granite, cedar rails, gallery timber & single-pass wet-mirror brush trails.

import * as THREE from '../vendor/three.module.min.js';
import { SHEET } from './config.js';

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function worldToCanvas(x, z, width, height) {
  const u = (x - SHEET.minX) / (SHEET.maxX - SHEET.minX);
  const v = (z + SHEET.halfWidth) / (SHEET.halfWidth * 2);
  return { px: u * width, py: v * height };
}

/**
 * Paint under-ice base, regulation house rings, lines & original Nordic club emblem.
 * Supports 'indoor' (luminous slate-ivory pavilion ice) and 'glacial' (Svalbard dark frozen fjord).
 */
export function createIceSheetAlbedo(theme = 'indoor') {
  const width = 2048;
  const height = 680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const pxPerMeterX = width / (SHEET.maxX - SHEET.minX);
  const pxPerMeterZ = height / (SHEET.halfWidth * 2);
  const isGlacial = theme === 'glacial';

  // Rich cool-calibrated ice base (zero baked white glare spots!)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isGlacial) {
    baseGrad.addColorStop(0.0, '#122638');
    baseGrad.addColorStop(0.10, '#1c3850');
    baseGrad.addColorStop(0.5, '#254764');
    baseGrad.addColorStop(0.90, '#1c3850');
    baseGrad.addColorStop(1.0, '#122638');
  } else {
    baseGrad.addColorStop(0.0, '#b8cfdf');
    baseGrad.addColorStop(0.08, '#d4e4f0');
    baseGrad.addColorStop(0.5, '#e2edf5');
    baseGrad.addColorStop(0.92, '#d4e4f0');
    baseGrad.addColorStop(1.0, '#b8cfdf');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Fine longitudinal Zamboni flooding striations
  for (let i = 0; i < 64; i++) {
    const y = hash2d(i, 3.1) * height;
    const h = 3 + hash2d(i, 7.7) * 14;
    if (isGlacial) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 195, 235, 0.06)' : 'rgba(8, 20, 32, 0.10)';
    } else {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.18)' : 'rgba(148, 182, 208, 0.12)';
    }
    ctx.fillRect(0, y, width, h);
  }

  // Deep frozen pressure fissures painted delicately under Svalbard glacier ice
  if (isGlacial) {
    ctx.save();
    for (let c = 0; c < 18; c++) {
      let cx = hash2d(c, 1.9) * width;
      let cy = hash2d(c, 6.4) * height;
      ctx.strokeStyle = c % 2 === 0 ? 'rgba(165, 224, 255, 0.19)' : 'rgba(92, 170, 218, 0.13)';
      ctx.lineWidth = 1.1 + hash2d(c, 9.8) * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let ang = (hash2d(c, 12.1) - 0.5) * 1.6;
      for (let s = 0; s < 7; s++) {
        ang += (hash2d(c * 11 + s, 4.3) - 0.5) * 0.72;
        const step = 28 + hash2d(c * 7 + s, 8.2) * 52;
        cx += Math.cos(ang) * step;
        cy += Math.sin(ang) * step;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Center-sheet original Nordic Fjord & Granite compass-snowflake club emblem
  drawNordicClubCrest(ctx, worldToCanvas(SHEET.crestX, 0, width, height), pxPerMeterZ * 1.14, isGlacial);

  // Regulation House Rings centered on the Button
  const tee = worldToCanvas(SHEET.teeX, SHEET.teeZ, width, height);
  const rings = isGlacial
    ? [
        { r: SHEET.ring12, fill: '#286fa3' },
        { r: SHEET.ring8, fill: '#9bc4de' },
        { r: SHEET.ring4, fill: '#cf313a' },
        { r: SHEET.buttonRadius, fill: '#d6ebf8' },
      ]
    : [
        { r: SHEET.ring12, fill: '#174876' },
        { r: SHEET.ring8, fill: '#e8f1f8' },
        { r: SHEET.ring4, fill: '#bd2630' },
        { r: SHEET.buttonRadius, fill: '#f2f7fb' },
      ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.ellipse(tee.px, tee.py, ring.r * pxPerMeterX, ring.r * pxPerMeterZ, 0, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
  }

  // Crisp gold-brass button pin ring & outer house rim
  ctx.beginPath();
  ctx.ellipse(tee.px, tee.py, SHEET.buttonRadius * 0.60 * pxPerMeterX, SHEET.buttonRadius * 0.60 * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.strokeStyle = isGlacial ? 'rgba(240, 198, 108, 0.90)' : 'rgba(182, 132, 48, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(tee.px, tee.py, SHEET.ring12 * pxPerMeterX, SHEET.ring12 * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.strokeStyle = isGlacial ? 'rgba(176, 226, 255, 0.56)' : 'rgba(14, 42, 70, 0.55)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  const drawVertLine = (worldX, color, lineWidth) => {
    const p = worldToCanvas(worldX, 0, width, height);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(p.px, 0);
    ctx.lineTo(p.px, height);
    ctx.stroke();
  };

  for (const hx of [SHEET.nearHogX, SHEET.farHogX]) {
    drawVertLine(hx, isGlacial ? '#d63e44' : '#a8262d', 14);
    drawVertLine(hx, isGlacial ? 'rgba(235, 248, 255, 0.62)' : 'rgba(250, 245, 238, 0.52)', 2);
  }
  const lineCol = isGlacial ? 'rgba(196, 232, 255, 0.68)' : 'rgba(20, 48, 76, 0.72)';
  drawVertLine(SHEET.teeX, lineCol, 4);
  drawVertLine(SHEET.backLineX, lineCol, 4);
  drawVertLine(SHEET.hackX, isGlacial ? 'rgba(196, 232, 255, 0.40)' : 'rgba(20, 48, 76, 0.40)', 3);

  const hackP = worldToCanvas(SHEET.hackX, 0, width, height);
  const backP = worldToCanvas(SHEET.backLineX, 0, width, height);
  ctx.strokeStyle = isGlacial ? 'rgba(196, 232, 255, 0.62)' : 'rgba(20, 48, 76, 0.64)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hackP.px, tee.py);
  ctx.lineTo(backP.px, tee.py);
  ctx.stroke();

  // Subtle under-ice stenciled line labels
  ctx.fillStyle = isGlacial ? 'rgba(194, 230, 252, 0.48)' : 'rgba(24, 52, 80, 0.40)';
  ctx.font = '700 18px Georgia, serif';
  ctx.textAlign = 'center';
  const farHogP = worldToCanvas(SHEET.farHogX, 0, width, height);
  ctx.fillText('HOG', farHogP.px - 28, 30);
  ctx.fillText('HOG', farHogP.px - 28, height - 16);
  ctx.fillText('TEE', tee.px - 26, 30);
  ctx.fillText('TEE', tee.px - 26, height - 16);
  ctx.fillText(isGlacial ? 'SVALBARD TARN · GLACIAL ICE' : 'SHEET A · FJORD PAVILION', hackP.px + 150, 30);

  // Delicate micro hairlines beneath clearcoat
  ctx.strokeStyle = isGlacial ? 'rgba(182, 232, 255, 0.16)' : 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 110; i++) {
    const sx = hash2d(i, 11.4) * width;
    const sy = hash2d(i, 19.2) * height;
    const len = 24 + hash2d(i, 23.8) * 78;
    const ang = (hash2d(i, 29.5) - 0.5) * 0.24;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function drawNordicClubCrest(ctx, center, radius, isGlacial) {
  ctx.save();
  ctx.translate(center.px, center.py);
  ctx.globalAlpha = isGlacial ? 0.22 : 0.24;
  ctx.strokeStyle = isGlacial ? '#8fd2f8' : '#1b476e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = isGlacial ? '#e6ba62' : '#b4863c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
  ctx.stroke();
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
    ctx.fillStyle = i % 2 === 0 ? (isGlacial ? '#52a6dc' : '#1b4b75') : '#b82a31';
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = isGlacial ? '#1c3850' : '#e2edf5';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Generate high-density 512² fine micro-pebbled ice tangent-space normal map (zero coarse bumps). */
export function createPebbleNormalMap() {
  const size = 512;
  const hf = new Float32Array(size * size);
  for (let i = 0; i < 2600; i++) {
    const cx = hash2d(i, 1.3) * size;
    const cy = hash2d(i, 5.7) * size;
    const r = 0.9 + hash2d(i, 9.1) * 1.45;
    const amp = 0.36 + hash2d(i, 13.7) * 0.54;
    const ir = Math.ceil(r);
    for (let dy = -ir; dy <= ir; dy++) {
      const py = ((Math.floor(cy) + dy) % size + size) % size;
      for (let dx = -ir; dx <= ir; dx++) {
        const d = Math.hypot(dx, dy);
        if (d >= r) continue;
        const px = ((Math.floor(cx) + dx) % size + size) % size;
        hf[py * size + px] = Math.max(hf[py * size + px], Math.cos((d / r) * Math.PI * 0.5) * amp);
      }
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (hf[y * size + xp] - hf[y * size + xm]) * 1.55;
      const dy = (hf[yp * size + x] - hf[ym * size + x]) * 1.55;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 10);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Generate Ailsa Craig speckled granite albedo & roughness maps with polished striking band. */
export function createGraniteTextureSet() {
  const width = 512;
  const height = 256;
  const aC = document.createElement('canvas');
  aC.width = width;
  aC.height = height;
  const actx = aC.getContext('2d');
  const rC = document.createElement('canvas');
  rC.width = width;
  rC.height = height;
  const rctx = rC.getContext('2d');

  actx.fillStyle = '#474f57';
  actx.fillRect(0, 0, width, height);
  rctx.fillStyle = 'rgb(138,138,138)';
  rctx.fillRect(0, 0, width, height);

  const bandTop = Math.floor(height * 0.34);
  const bandH = Math.floor(height * 0.32);
  const bg = actx.createLinearGradient(0, bandTop, 0, bandTop + bandH);
  bg.addColorStop(0.0, '#78818a');
  bg.addColorStop(0.22, '#bdc6cf');
  bg.addColorStop(0.5, '#d8e0e8');
  bg.addColorStop(0.78, '#b2bbc4');
  bg.addColorStop(1.0, '#6a727a');
  actx.fillStyle = bg;
  actx.fillRect(0, bandTop, width, bandH);
  rctx.fillStyle = 'rgb(34,34,34)';
  rctx.fillRect(0, bandTop + 4, width, bandH - 8);

  for (let i = 0; i < 6600; i++) {
    const x = hash2d(i, 2.7) * width;
    const y = hash2d(i, 8.9) * height;
    const sz = 1 + hash2d(i, 14.3) * 2.4;
    const t = hash2d(i, 21.1);
    const inBand = y >= bandTop && y <= bandTop + bandH;
    actx.fillStyle = t < 0.36
      ? (inBand ? 'rgba(84,90,98,0.34)' : 'rgba(24,28,34,0.58)')
      : t < 0.72
        ? (inBand ? 'rgba(226,233,240,0.34)' : 'rgba(130,138,146,0.44)')
        : (inBand ? 'rgba(248,251,255,0.46)' : 'rgba(210,216,222,0.40)');
    actx.fillRect(x, y, sz, sz);
  }

  const map = new THREE.CanvasTexture(aC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rC);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  return { map, roughnessMap };
}

/** Generate warm Scandinavian cedar plank texture for rink rails & wainscoting. */
export function createCedarBoardTexture() {
  const width = 512;
  const height = 256;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0.0, '#b57444');
  g.addColorStop(0.48, '#8d512c');
  g.addColorStop(1.0, '#5e341c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  for (let y = 0; y < height; y += 2) {
    const a = 0.06 + (Math.sin(y * 0.14) * 0.5 + 0.5) * 0.09;
    ctx.fillStyle = y % 4 === 0 ? `rgba(42,18,6,${a})` : `rgba(238,180,122,${a * 0.52})`;
    ctx.fillRect(0, y, width, 2);
  }
  const frost = ctx.createLinearGradient(0, height * 0.78, 0, height);
  frost.addColorStop(0, 'rgba(215,235,248,0)');
  frost.addColorStop(1, 'rgba(215,235,248,0.26)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, height * 0.78, width, height * 0.22);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

/** Generate warm dark-stained planked Nordic gallery floor texture. */
export function createGalleryFloorTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241810';
  ctx.fillRect(0, 0, size, size);
  const plankH = 32;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const off = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + off;
      const t = hash2d(row * 7 + col, 4.1);
      ctx.fillStyle = `rgb(${Math.round(46 + t * 22)},${Math.round(29 + t * 14)},${Math.round(19 + t * 9)})`;
      ctx.fillRect(x + 1, y + 1, 254, plankH - 2);
      for (let gRow = 3; gRow < plankH - 2; gRow += 5) {
        ctx.fillStyle = gRow % 10 === 3 ? 'rgba(14,7,3,0.22)' : 'rgba(220,164,110,0.06)';
        ctx.fillRect(x + 2, y + gRow, 252, 1.4);
      }
    }
    ctx.fillStyle = 'rgba(10, 6, 3, 0.62)';
    ctx.fillRect(0, y, size, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

/** Stroke one smooth quadratic spline path without segment-overlap alpha stacking. */
function traceSmoothPolyline(ctx, pts) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].px, pts[0].py);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].px + pts[i + 1].px) * 0.5;
    const my = (pts[i].py + pts[i + 1].py) * 0.5;
    ctx.quadraticCurveTo(pts[i].px, pts[i].py, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.px, last.py);
}

/**
 * Live dynamic CanvasTexture pair rendering physically grounded wet-glass swept ice channels:
 *  - glazeTexture: drives GLSL roughness smoothing & sharp planar mirror reflection;
 *  - trailTexture: single-pass wet-slate melt sheen, crisp ±26° diagonal bristle micro-scratches,
 *    and soft organically scattered frost powder pushed to the flanks (ZERO neon cyan blobs!).
 */
export class LiveGlazeSurface {
  constructor() {
    this.width = 1024;
    this.height = 340;
    this.glazeCanvas = document.createElement('canvas');
    this.glazeCanvas.width = this.width;
    this.glazeCanvas.height = this.height;
    this.glazeCtx = this.glazeCanvas.getContext('2d');
    this.glazeTexture = new THREE.CanvasTexture(this.glazeCanvas);
    this.glazeTexture.minFilter = THREE.LinearFilter;
    this.glazeTexture.magFilter = THREE.LinearFilter;

    this.trailCanvas = document.createElement('canvas');
    this.trailCanvas.width = this.width;
    this.trailCanvas.height = this.height;
    this.trailCtx = this.trailCanvas.getContext('2d');
    this.trailTexture = new THREE.CanvasTexture(this.trailCanvas);
    this.trailTexture.colorSpace = THREE.SRGBColorSpace;
    this.trailTexture.minFilter = THREE.LinearFilter;
    this.trailTexture.magFilter = THREE.LinearFilter;
    this.isGlacial = false;
    this.clear();
  }

  setGlacialTheme(flag) {
    this.isGlacial = Boolean(flag);
  }

  clear() {
    this.glazeCtx.fillStyle = '#000000';
    this.glazeCtx.fillRect(0, 0, this.width, this.height);
    this.glazeTexture.needsUpdate = true;
    this.trailCtx.clearRect(0, 0, this.width, this.height);
    this.trailTexture.needsUpdate = true;
  }

  /** Paint realistic wet-glass polish channels & fine diagonal broom scratches from GlazeField. */
  syncFromGlazeField(glazeField) {
    if (!glazeField || !glazeField.dirty) return;
    const gctx = this.glazeCtx;
    const tctx = this.trailCtx;
    gctx.fillStyle = '#000000';
    gctx.fillRect(0, 0, this.width, this.height);
    tctx.clearRect(0, 0, this.width, this.height);

    const pxPerMeterZ = this.height / (SHEET.halfWidth * 2);
    const strokes = glazeField.strokeHistory;
    const ribbons = [];
    let cur = [];
    for (let i = 0; i < strokes.length; i++) {
      const st = strokes[i];
      if (cur.length > 0) {
        const prev = cur[cur.length - 1];
        if (Math.hypot(st.x - prev.x, st.z - prev.z) > 0.50 || st.age !== prev.age) {
          ribbons.push(cur);
          cur = [];
        }
      }
      cur.push(st);
    }
    if (cur.length > 0) ribbons.push(cur);

    for (const ribbon of ribbons) {
      if (ribbon.length < 3) continue;
      const isFresh = ribbon[0].age === 0;
      const baseAlpha = Math.max(0.14, Math.min(1, ribbon[0].alpha)) * (isFresh ? 1.0 : 0.42);
      // Downsample slightly for silky spline smoothness
      const pts = [];
      for (let i = 0; i < ribbon.length; i += 2) {
        pts.push(worldToCanvas(ribbon[i].x, ribbon[i].z, this.width, this.height));
      }
      if (pts.length < 2) continue;

      const laneW = 0.36 * pxPerMeterZ;

      // 1. Soft feathered shader glaze mask (drives crisp wet mirror reflection in ice-shader.js)
      gctx.save();
      gctx.lineCap = 'round';
      gctx.lineJoin = 'round';
      traceSmoothPolyline(gctx, pts);
      gctx.strokeStyle = `rgba(255, 255, 255, ${(baseAlpha * 0.46).toFixed(3)})`;
      gctx.lineWidth = laneW * 1.38;
      gctx.stroke();
      gctx.strokeStyle = `rgba(255, 255, 255, ${(baseAlpha * 0.94).toFixed(3)})`;
      gctx.lineWidth = laneW * 0.82;
      gctx.stroke();
      gctx.restore();

      // 2. Single-pass subtle wet-glass slate melt lane (NO stacked opacity, NO neon cyan!)
      tctx.save();
      tctx.lineCap = 'round';
      tctx.lineJoin = 'round';

      // Outer frosty melt halo
      traceSmoothPolyline(tctx, pts);
      tctx.strokeStyle = this.isGlacial
        ? `rgba(110, 200, 245, ${(baseAlpha * 0.14).toFixed(3)})`
        : `rgba(16, 46, 72, ${(baseAlpha * 0.14).toFixed(3)})`;
      tctx.lineWidth = laneW * 1.30;
      tctx.stroke();

      // Inner darkened wet-mirror ice film (clearly readable at 768x480 contact sheet scale, zero neon!)
      tctx.strokeStyle = this.isGlacial
        ? `rgba(165, 228, 255, ${(baseAlpha * 0.18).toFixed(3)})`
        : `rgba(16, 48, 78, ${(baseAlpha * 0.30).toFixed(3)})`;
      tctx.lineWidth = laneW * 0.84;
      tctx.stroke();

      // Subtle glossy liquid-water specular center shimmer
      tctx.strokeStyle = this.isGlacial
        ? `rgba(225, 248, 255, ${(baseAlpha * 0.24).toFixed(3)})`
        : `rgba(235, 248, 255, ${(baseAlpha * 0.32).toFixed(3)})`;
      tctx.lineWidth = laneW * 0.26;
      tctx.stroke();

      // 3. Crisp fine diagonal cross-hatched broom-bristle scratches (±26° feathery strokes)
      const n = pts.length;
      for (let i = 1; i < n - 1; i++) {
        const dx = pts[i + 1].px - pts[i - 1].px;
        const dy = pts[i + 1].py - pts[i - 1].py;
        const heading = Math.atan2(dy, dx);
        const taper = Math.pow(Math.sin((i / (n - 1)) * Math.PI), 0.35);
        const halfLen = laneW * 0.50 * taper;
        if (halfLen < 3) continue;

        const dirSign = i % 2 === 0 ? 1 : -1;
        const diagAngle = heading + dirSign * (Math.PI * 0.36 + (hash2d(i, 3.3) - 0.5) * 0.18);
        const cosA = Math.cos(diagAngle);
        const sinA = Math.sin(diagAngle);

        tctx.strokeStyle = this.isGlacial
          ? `rgba(220, 246, 255, ${(baseAlpha * 0.24).toFixed(3)})`
          : `rgba(255, 255, 255, ${(baseAlpha * 0.36).toFixed(3)})`;
        tctx.lineWidth = isFresh ? 1.15 : 0.75;
        tctx.beginPath();
        tctx.moveTo(pts[i].px - cosA * halfLen, pts[i].py - sinA * halfLen);
        tctx.lineTo(pts[i].px + cosA * halfLen, pts[i].py + sinA * halfLen);
        tctx.stroke();
      }

      // 4. Organic finely scattered white frost shavings pushed gently to the swept flanks
      if (isFresh) {
        for (let i = 1; i < n - 1; i++) {
          const dx = pts[i + 1].px - pts[i - 1].px;
          const dy = pts[i + 1].py - pts[i - 1].py;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const taper = Math.pow(Math.sin((i / (n - 1)) * Math.PI), 0.38);
          const flank = laneW * 0.54 * taper;

          for (let k = 0; k < 2; k++) {
            const side = k === 0 ? 1 : -1;
            const jitterN = (hash2d(i * 3 + k, 7.1) - 0.35) * 6.5;
            const jitterT = (hash2d(i * 5 + k, 2.9) - 0.5) * 6.0;
            const fx = pts[i].px + nx * side * (flank + jitterN) + (dx / len) * jitterT;
            const fy = pts[i].py + ny * side * (flank + jitterN) + (dy / len) * jitterT;
            const rad = 0.7 + hash2d(i + k * 13, 5.4) * 1.15;
            tctx.fillStyle = `rgba(246, 252, 255, ${(baseAlpha * (0.28 + hash2d(i, k + 9.2) * 0.34)).toFixed(3)})`;
            tctx.beginPath();
            tctx.arc(fx, fy, rad, 0, Math.PI * 2);
            tctx.fill();
          }
        }
      }
      tctx.restore();
    }

    glazeField.dirty = false;
    this.glazeTexture.needsUpdate = true;
    this.trailTexture.needsUpdate = true;
  }
}
