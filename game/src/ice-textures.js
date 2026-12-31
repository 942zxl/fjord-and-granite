// Fjord & Granite — procedural Canvas PBR texture generator (zero external assets):
// flooded painted ice sheet, pebbled normal map, speckled Ailsa Craig granite,
// Nordic cedar rails, planked gallery timber, and tapered wet-ice brush glaze trails.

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

  // Luminous flooded ice base with cool glacial side borders
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0.0, '#c8dce9');
  baseGrad.addColorStop(0.07, '#e6f0f7');
  baseGrad.addColorStop(0.5, '#f3f8fc');
  baseGrad.addColorStop(0.93, '#e6f0f7');
  baseGrad.addColorStop(1.0, '#c8dce9');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Fine longitudinal flooding striations
  for (let i = 0; i < 56; i++) {
    const y = hash2d(i, 3.1) * height;
    const h = 4 + hash2d(i, 7.7) * 16;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(170,202,224,0.12)';
    ctx.fillRect(0, y, width, h);
  }

  // Soft warm pavilion overhead lamp reflections baked subtly under top clearcoat
  for (const lx of [-4.6, -1.4, 1.8, 4.7]) {
    const p = worldToCanvas(lx, 0, width, height);
    const rg = ctx.createRadialGradient(p.px, p.py, 10, p.px, p.py, 250);
    rg.addColorStop(0, 'rgba(255, 248, 234, 0.34)');
    rg.addColorStop(0.6, 'rgba(232, 245, 255, 0.10)');
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(p.px - 260, 0, 520, height);
  }

  // Center-sheet original Nordic geometric Fjord & Granite club emblem
  drawNordicClubCrest(ctx, worldToCanvas(SHEET.crestX, 0, width, height), pxPerMeterZ * 1.15);

  // Regulation House Rings centered on the Button
  const tee = worldToCanvas(SHEET.teeX, SHEET.teeZ, width, height);
  const rings = [
    { r: SHEET.ring12, fill: '#184e7d' },
    { r: SHEET.ring8, fill: '#f4f8fc' },
    { r: SHEET.ring4, fill: '#c42a32' },
    { r: SHEET.buttonRadius, fill: '#f9fcff' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.ellipse(tee.px, tee.py, ring.r * pxPerMeterX, ring.r * pxPerMeterZ, 0, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
  }

  // Fine gold-brass pin ring & crisp outer navy rim
  ctx.beginPath();
  ctx.ellipse(tee.px, tee.py, SHEET.buttonRadius * 0.62 * pxPerMeterX, SHEET.buttonRadius * 0.62 * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(186, 136, 52, 0.78)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(tee.px, tee.py, SHEET.ring12 * pxPerMeterX, SHEET.ring12 * pxPerMeterZ, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(16, 44, 72, 0.48)';
  ctx.lineWidth = 3;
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
    drawVertLine(hx, '#ac2930', 15);
    drawVertLine(hx, 'rgba(252, 248, 242, 0.56)', 2);
  }
  drawVertLine(SHEET.teeX, 'rgba(22, 52, 80, 0.74)', 4);
  drawVertLine(SHEET.backLineX, 'rgba(22, 52, 80, 0.74)', 4);
  drawVertLine(SHEET.hackX, 'rgba(22, 52, 80, 0.42)', 3);

  const hackP = worldToCanvas(SHEET.hackX, 0, width, height);
  const backP = worldToCanvas(SHEET.backLineX, 0, width, height);
  ctx.strokeStyle = 'rgba(22, 52, 80, 0.66)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hackP.px, tee.py);
  ctx.lineTo(backP.px, tee.py);
  ctx.stroke();

  // Subtle under-ice stenciled club & line markers
  ctx.fillStyle = 'rgba(26, 56, 84, 0.36)';
  ctx.font = '700 18px Georgia, serif';
  ctx.textAlign = 'center';
  const farHogP = worldToCanvas(SHEET.farHogX, 0, width, height);
  ctx.fillText('HOG', farHogP.px - 28, 30);
  ctx.fillText('HOG', farHogP.px - 28, height - 16);
  ctx.fillText('TEE', tee.px - 26, 30);
  ctx.fillText('TEE', tee.px - 26, height - 16);
  ctx.fillText('SHEET A · FJORD PAVILION', hackP.px + 135, 30);

  // Subtle frost glaze veil & micro skate hairlines
  ctx.fillStyle = 'rgba(242, 249, 255, 0.06)';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 120; i++) {
    const sx = hash2d(i, 11.4) * width;
    const sy = hash2d(i, 19.2) * height;
    const len = 24 + hash2d(i, 23.8) * 85;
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

function drawNordicClubCrest(ctx, center, radius) {
  ctx.save();
  ctx.translate(center.px, center.py);
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = '#1f496e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#b68a40';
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
    ctx.fillStyle = i % 2 === 0 ? '#1d4e78' : '#b82a31';
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#edf4f9';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Generate tileable pebbled-ice tangent-space normal map from frozen water droplets. */
export function createPebbleNormalMap() {
  const size = 256;
  const hf = new Float32Array(size * size);
  for (let i = 0; i < 860; i++) {
    const cx = hash2d(i, 1.3) * size;
    const cy = hash2d(i, 5.7) * size;
    const r = 1.6 + hash2d(i, 9.1) * 3.0;
    const amp = 0.42 + hash2d(i, 13.7) * 0.58;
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
      const dx = (hf[y * size + xp] - hf[y * size + xm]) * 2.3;
      const dy = (hf[yp * size + x] - hf[ym * size + x]) * 2.3;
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
  tex.repeat.set(18, 6);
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

  actx.fillStyle = '#4c535b';
  actx.fillRect(0, 0, width, height);
  rctx.fillStyle = 'rgb(142,142,142)';
  rctx.fillRect(0, 0, width, height);

  const bandTop = Math.floor(height * 0.34);
  const bandH = Math.floor(height * 0.32);
  const bg = actx.createLinearGradient(0, bandTop, 0, bandTop + bandH);
  bg.addColorStop(0.0, '#7c848c');
  bg.addColorStop(0.22, '#bbc3cb');
  bg.addColorStop(0.5, '#d4dce4');
  bg.addColorStop(0.78, '#b4bcc4');
  bg.addColorStop(1.0, '#6e767e');
  actx.fillStyle = bg;
  actx.fillRect(0, bandTop, width, bandH);
  rctx.fillStyle = 'rgb(38,38,38)';
  rctx.fillRect(0, bandTop + 4, width, bandH - 8);

  for (let i = 0; i < 6200; i++) {
    const x = hash2d(i, 2.7) * width;
    const y = hash2d(i, 8.9) * height;
    const sz = 1 + hash2d(i, 14.3) * 2.5;
    const t = hash2d(i, 21.1);
    const inBand = y >= bandTop && y <= bandTop + bandH;
    actx.fillStyle = t < 0.36
      ? (inBand ? 'rgba(88,94,102,0.34)' : 'rgba(28,32,37,0.56)')
      : t < 0.72
        ? (inBand ? 'rgba(226,233,240,0.32)' : 'rgba(130,138,146,0.42)')
        : (inBand ? 'rgba(248,251,255,0.44)' : 'rgba(208,214,220,0.38)');
    actx.fillRect(x, y, sz, sz);
  }

  const map = new THREE.CanvasTexture(aC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rC);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  return { map, roughnessMap };
}

/** Generate warm Scandinavian cedar plank texture for rink rails & club wall. */
export function createCedarBoardTexture() {
  const width = 512;
  const height = 256;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0.0, '#ba7c4c');
  g.addColorStop(0.45, '#965932');
  g.addColorStop(1.0, '#683b20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  for (let y = 0; y < height; y += 2) {
    const a = 0.05 + (Math.sin(y * 0.14) * 0.5 + 0.5) * 0.09;
    ctx.fillStyle = y % 4 === 0 ? `rgba(48,22,8,${a})` : `rgba(238,182,126,${a * 0.55})`;
    ctx.fillRect(0, y, width, 2);
  }
  const frost = ctx.createLinearGradient(0, height * 0.78, 0, height);
  frost.addColorStop(0, 'rgba(225,240,250,0)');
  frost.addColorStop(1, 'rgba(225,240,250,0.30)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, height * 0.78, width, height * 0.22);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

/** Generate warm planked Nordic gallery floor texture with subtle overhead rafter light dappling. */
export function createGalleryFloorTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a1c13';
  ctx.fillRect(0, 0, size, size);
  const plankH = 32;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const off = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + off;
      const t = hash2d(row * 7 + col, 4.1);
      ctx.fillStyle = `rgb(${Math.round(52 + t * 24)},${Math.round(33 + t * 15)},${Math.round(22 + t * 10)})`;
      ctx.fillRect(x + 1, y + 1, 254, plankH - 2);
      for (let gRow = 3; gRow < plankH - 2; gRow += 5) {
        ctx.fillStyle = gRow % 10 === 3 ? 'rgba(18,9,4,0.20)' : 'rgba(228,172,118,0.06)';
        ctx.fillRect(x + 2, y + gRow, 252, 1.4);
      }
    }
    ctx.fillStyle = 'rgba(12, 7, 3, 0.56)';
    ctx.fillRect(0, y, size, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

/** Live dynamic CanvasTexture pair rendering photographic tapered wet-ice brush glaze lanes. */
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
    this.clear();
  }

  clear() {
    this.glazeCtx.fillStyle = '#000000';
    this.glazeCtx.fillRect(0, 0, this.width, this.height);
    this.glazeTexture.needsUpdate = true;
    this.trailCtx.clearRect(0, 0, this.width, this.height);
    this.trailTexture.needsUpdate = true;
  }

  /** Paint silky, feathered wet-ice polish channels & crystalline frost rims from GlazeField. */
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
      const baseAlpha = Math.max(0.16, Math.min(1, ribbon[0].alpha));
      const pts = ribbon.map((s) => worldToCanvas(s.x, s.z, this.width, this.height));
      const n = pts.length;

      // 1. Feathered tapered shader glaze mask (drives mirror reflection sharpening & low roughness!)
      for (let i = 1; i < n; i++) {
        const taper = Math.sin((i / (n - 1)) * Math.PI);
        const w = (0.18 + 0.28 * Math.pow(taper, 0.45)) * pxPerMeterZ;
        const segAlpha = baseAlpha * (0.28 + 0.72 * Math.pow(taper, 0.4));

        gctx.strokeStyle = `rgba(255,255,255,${(segAlpha * 0.92).toFixed(3)})`;
        gctx.lineCap = 'round';
        gctx.lineWidth = w;
        gctx.beginPath();
        gctx.moveTo(pts[i - 1].px, pts[i - 1].py);
        gctx.lineTo(pts[i].px, pts[i].py);
        gctx.stroke();

        // 2. Photographic glossy wet-ice channel (cool sapphire-glacial sheen, crisp & natural!)
        tctx.lineCap = 'round';
        tctx.strokeStyle = isFresh
          ? `rgba(38, 134, 188, ${(segAlpha * 0.24).toFixed(3)})`
          : `rgba(56, 138, 182, ${(segAlpha * 0.12).toFixed(3)})`;
        tctx.lineWidth = w * 1.18;
        tctx.beginPath();
        tctx.moveTo(pts[i - 1].px, pts[i - 1].py);
        tctx.lineTo(pts[i].px, pts[i].py);
        tctx.stroke();

        // Inner mirror-gloss wet core
        tctx.strokeStyle = isFresh
          ? `rgba(218, 246, 255, ${(segAlpha * 0.34).toFixed(3)})`
          : `rgba(214, 240, 252, ${(segAlpha * 0.15).toFixed(3)})`;
        tctx.lineWidth = w * 0.42;
        tctx.beginPath();
        tctx.moveTo(pts[i - 1].px, pts[i - 1].py);
        tctx.lineTo(pts[i].px, pts[i].py);
        tctx.stroke();
      }

      // 3. Natural silky straight-flowing brushed hairlines & feathered transverse scrub whispers
      tctx.save();
      tctx.lineCap = 'round';
      for (const strand of [-1.25, -0.45, 0.45, 1.25]) {
        const isEdge = Math.abs(strand) > 1;
        tctx.strokeStyle = isEdge
          ? (isFresh ? `rgba(255, 255, 255, ${(baseAlpha * 0.56).toFixed(3)})` : `rgba(235, 248, 255, ${(baseAlpha * 0.22).toFixed(3)})`)
          : (isFresh ? `rgba(116, 206, 242, ${(baseAlpha * 0.32).toFixed(3)})` : `rgba(122, 194, 224, ${(baseAlpha * 0.14).toFixed(3)})`);
        tctx.lineWidth = isEdge ? (isFresh ? 1.5 : 0.9) : (isFresh ? 1.4 : 0.8);
        tctx.beginPath();
        for (let i = 0; i < n; i++) {
          const p0 = pts[Math.max(0, i - 1)];
          const p1 = pts[Math.min(n - 1, i + 1)];
          const dx = p1.px - p0.px;
          const dy = p1.py - p0.py;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const taper = Math.pow(Math.sin((i / (n - 1)) * Math.PI), 0.42);
          const micro = (hash2d(i, strand * 3.7) - 0.5) * 1.1;
          const lat = strand * 0.088 * pxPerMeterZ * taper + micro;
          const x = pts[i].px + nx * lat;
          const y = pts[i].py + ny * lat;
          if (i === 0) tctx.moveTo(x, y);
          else tctx.lineTo(x, y);
        }
        tctx.stroke();
      }

      // Soft feathered transverse broom-stroke shimmer ribs (subtle, photographic, zero zig-zag!)
      for (let i = 5; i < n - 4; i += 5) {
        const dx = pts[i].px - pts[i - 1].px;
        const dy = pts[i].py - pts[i - 1].py;
        const heading = Math.atan2(dy, dx);
        const taper = Math.pow(Math.sin((i / (n - 1)) * Math.PI), 0.45);
        const hw = 0.155 * pxPerMeterZ * taper;
        tctx.save();
        tctx.translate(pts[i].px, pts[i].py);
        tctx.rotate(heading + (hash2d(i, 9.2) - 0.5) * 0.16);
        const sg = tctx.createLinearGradient(0, -hw, 0, hw);
        const a = isFresh ? (baseAlpha * 0.36).toFixed(3) : (baseAlpha * 0.14).toFixed(3);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.3, `rgba(242,252,255,${a})`);
        sg.addColorStop(0.7, `rgba(180,232,255,${a})`);
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        tctx.strokeStyle = sg;
        tctx.lineWidth = isFresh ? 2.4 : 1.4;
        tctx.beginPath();
        tctx.moveTo(-1, -hw);
        tctx.lineTo(1, hw);
        tctx.stroke();
        tctx.restore();
      }
      tctx.restore();

      // Delicate white scraped ice-frost dust along swept track outer margins
      if (isFresh) {
        for (let i = 3; i < n - 2; i += 3) {
          const dx = pts[i].px - pts[i - 1].px;
          const dy = pts[i].py - pts[i - 1].py;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const taper = Math.pow(Math.sin((i / (n - 1)) * Math.PI), 0.42);
          const halfW = 0.15 * pxPerMeterZ * taper;
          const j = (hash2d(i, 4.9) - 0.5) * 5;
          tctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          tctx.beginPath();
          tctx.arc(pts[i].px + nx * (halfW + 2 + j), pts[i].py + ny * (halfW + 2 + j), 1.3, 0, Math.PI * 2);
          tctx.arc(pts[i].px - nx * (halfW + 2 - j), pts[i].py - ny * (halfW + 2 - j), 1.1, 0, Math.PI * 2);
          tctx.fill();
        }
      }
    }

    glazeField.dirty = false;
    this.glazeTexture.needsUpdate = true;
    this.trailTexture.needsUpdate = true;
  }
}
