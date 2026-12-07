// Builds frontend/public/models/elderdoc-assistant.glb from the CC0 MPFB
// source avatar (run `npm run fetch` first).
//
// What it does:
//   1. Re-textures the MakeHuman casual suit into a clinical outfit:
//      white short-sleeve coat with lapels, placket buttons, chest pocket and
//      an embroidered ElderDocAI logo, worn over a soft-blue scrub top, with
//      navy trousers. The coat details are baked as a front-projected decal
//      (exact per-texel 3D positions via barycentric rasterisation in UV
//      space) plus a matching normal map for real stitch/edge relief.
//   2. Tints eyebrows/eyelashes to match the hair.
//   3. Resizes textures and re-encodes them as WebP (EXT_texture_webp).
//   4. Compresses geometry, skin and morph targets with meshopt
//      (EXT_meshopt_compression + KHR_mesh_quantization).
//
// All ARKit blendshapes, Oculus visemes and the Mixamo-compatible rig are
// preserved. Usage: npm run build

import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, prune, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import sharp from "sharp";
import { mkdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("./source/mpfb.glb", import.meta.url));
const OUT_DIR = fileURLToPath(new URL("../public/models/", import.meta.url));
const OUT = `${OUT_DIR}elderdoc-assistant.glb`;
const PREVIEW_DIR = process.env.AVATAR_PREVIEW_DIR || null; // optional debug output

// ---------------------------------------------------------------- palette
const COAT = [0.972, 0.982, 0.995]; // clinical white, very slightly cool
const SCRUB = "#6fb3e3"; // soft medical blue
const SCRUB_RGB = [111, 179, 227];
const PIPING_RGB = [196, 232, 244]; // light cyan piping
const TROUSER = [0.12, 0.16, 0.26]; // navy
const SEAM = "#cfd8e2";
const STITCH = "#d9e1e9";
const BRAND_BLUE = "#1d4ed8";
const BRAND_NAVY = "#1e3a8a";
const BRAND_CYAN = "#0ea5e9";

// ------------------------------------------------------- garment space
// A flat canvas laid over the front of the body, in world metres, as seen
// from the camera (x to the viewer's right = avatar's left, y = height).
const G = { x0: -0.2, x1: 0.2, y0: 0.94, y1: 1.52, pxPerM: 4000 };
G.w = Math.round((G.x1 - G.x0) * G.pxPerM);
G.h = Math.round((G.y1 - G.y0) * G.pxPerM);
const gx = (x) => (x - G.x0) * G.pxPerM;
const gy = (y) => (G.y1 - y) * G.pxPerM;
const mm = (v) => v * (G.pxPerM / 1000);

// Coat geometry (metres). Lapels run up past the neckline (the mesh clips
// them), so the collar wraps the neck and only the V shows the scrub top.
const lapel = (s) => [
  [s * 0.05, 1.5], // inner top
  [s * 0.01, 1.282], // bottom of the V
  [s * 0.096, 1.342], // lapel point
  [s * 0.084, 1.5], // outer top
];
const PLACKET_X = 0.011;
const BUTTONS_Y = [1.232, 1.148, 1.064, 0.982];
const POCKET = { x0: 0.05, x1: 0.112, y0: 1.176, y1: 1.252 };
const LOGO = { cx: -0.076, cy: 1.228 };

function pathPoly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(gx(x), gy(y)) : ctx.moveTo(gx(x), gy(y))));
  ctx.closePath();
}

function drawLogo(ctx, { height = false } = {}) {
  const cx = gx(LOGO.cx);
  const cy = gy(LOGO.cy);
  const icon = mm(11.5);
  const iconX = cx - mm(36);
  const iconY = cy - icon / 2 - mm(2);
  ctx.save();
  // Icon: rounded square with a medical cross and a small heart notch
  ctx.fillStyle = height ? "rgb(170,170,170)" : BRAND_BLUE;
  roundRect(ctx, iconX, iconY, icon, icon, mm(2.6));
  ctx.fill();
  ctx.fillStyle = height ? "rgb(200,200,200)" : "#ffffff";
  const arm = icon * 0.2;
  ctx.fillRect(iconX + icon / 2 - arm / 2, iconY + icon * 0.2, arm, icon * 0.6);
  ctx.fillRect(iconX + icon * 0.2, iconY + icon / 2 - arm / 2, icon * 0.6, arm);
  // Wordmark
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${mm(8.4)}px "Segoe UI", Arial, sans-serif`;
  const textX = iconX + icon + mm(2.6);
  const baseY = iconY + icon * 0.74;
  ctx.fillStyle = height ? "rgb(165,165,165)" : BRAND_NAVY;
  ctx.fillText("ElderDoc", textX, baseY);
  const w = ctx.measureText("ElderDoc").width;
  ctx.fillStyle = height ? "rgb(165,165,165)" : BRAND_CYAN;
  ctx.fillText("AI", textX + w + mm(0.4), baseY);
  ctx.font = `600 ${mm(3)}px "Segoe UI", Arial, sans-serif`;
  ctx.fillStyle = height ? "rgb(150,150,150)" : "#64748b";
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${mm(0.5)}px`;
  ctx.fillText("CARE ASSISTANT", textX, baseY + mm(5));
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Colour decal: transparent except for the coat details. */
function drawColourDecal() {
  const c = createCanvas(G.w, G.h);
  const ctx = c.getContext("2d");

  // Scrub top visible inside the V opening (and above it, up to the neck rib)
  ctx.fillStyle = SCRUB;
  pathPoly(ctx, [
    [-0.056, 1.52],
    [0.056, 1.52],
    [0.012, 1.276],
    [-0.012, 1.276],
  ]);
  ctx.fill();
  // subtle knit variation on the scrub (seeded, so builds are reproducible)
  let seed = 0x5eed;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 2600; i++) {
    const x = gx(-0.04 + rand() * 0.08);
    const y = gy(1.27 + rand() * 0.25);
    ctx.fillStyle = `rgba(${rand() < 0.5 ? "255,255,255" : "20,60,110"},0.05)`;
    ctx.fillRect(x, y, mm(0.6), mm(0.6));
  }

  // Lapels: cast shadow onto the layer beneath, then edge seam + highlight
  for (const s of [-1, 1]) {
    const pts = lapel(s);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, G.w, G.h);
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(gx(x), gy(y)) : ctx.moveTo(gx(x), gy(y))));
    ctx.closePath();
    ctx.clip("evenodd");
    ctx.shadowColor = "rgba(55,75,100,0.42)";
    ctx.shadowBlur = mm(3.2);
    ctx.shadowOffsetX = mm(0.4) * -s;
    ctx.shadowOffsetY = mm(1.6);
    ctx.fillStyle = "#ffffff";
    pathPoly(ctx, pts);
    ctx.fill();
    ctx.restore();

    // opaque coat fabric: the lapel covers the scrub collar beneath it
    ctx.fillStyle = "#f7fafd";
    pathPoly(ctx, pts);
    ctx.fill();

    ctx.save();
    pathPoly(ctx, pts);
    ctx.clip();
    // gentle roll shading inside the lapel, light from above
    const grad = ctx.createLinearGradient(gx(s * 0.03), gy(1.46), gx(s * 0.09), gy(1.3));
    grad.addColorStop(0, "rgba(255,255,255,0.5)");
    grad.addColorStop(1, "rgba(214,224,236,0.14)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, G.w, G.h);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = SEAM;
    ctx.lineWidth = mm(0.9);
    ctx.lineJoin = "round";
    pathPoly(ctx, pts);
    ctx.stroke();
    // top-stitch 2.5 mm inside the lapel opening edge
    ctx.setLineDash([mm(1.6), mm(1.2)]);
    ctx.strokeStyle = STITCH;
    ctx.lineWidth = mm(0.45);
    ctx.beginPath();
    ctx.moveTo(gx(pts[0][0] + s * 0.003), gy(pts[0][1] - 0.004));
    ctx.lineTo(gx(pts[1][0] + s * 0.004), gy(pts[1][1] + 0.006));
    ctx.lineTo(gx(pts[2][0] - s * 0.004), gy(pts[2][1]));
    ctx.stroke();
    ctx.restore();
  }

  // Placket: overlap edge with shadow to the viewer's right, plus stitching
  ctx.save();
  ctx.shadowColor = "rgba(55,75,100,0.35)";
  ctx.shadowBlur = mm(2.2);
  ctx.shadowOffsetX = mm(1.1);
  ctx.strokeStyle = SEAM;
  ctx.lineWidth = mm(0.9);
  ctx.beginPath();
  ctx.moveTo(gx(PLACKET_X), gy(1.274));
  ctx.lineTo(gx(PLACKET_X), gy(G.y0));
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.setLineDash([mm(1.6), mm(1.2)]);
  ctx.strokeStyle = STITCH;
  ctx.lineWidth = mm(0.45);
  ctx.beginPath();
  ctx.moveTo(gx(PLACKET_X - 0.006), gy(1.262));
  ctx.lineTo(gx(PLACKET_X - 0.006), gy(G.y0));
  ctx.stroke();
  ctx.restore();

  // Buttons
  for (const by of BUTTONS_Y) {
    const x = gx(-0.002);
    const y = gy(by);
    const r = mm(5.2);
    ctx.save();
    ctx.shadowColor = "rgba(40,60,85,0.38)";
    ctx.shadowBlur = mm(1.4);
    ctx.shadowOffsetY = mm(0.8);
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(1, "#dfe6ee");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#c3ced9";
    ctx.lineWidth = mm(0.5);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#9aa9b8";
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(x + dx * r * 0.22, y + dy * r * 0.22, mm(0.55), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Chest pocket (avatar's left) with a pen
  const px0 = gx(POCKET.x0), px1 = gx(POCKET.x1), py0 = gy(POCKET.y1), py1 = gy(POCKET.y0);
  // pen behind the pocket edge: cyan body, silver clip
  ctx.save();
  const penX = gx(POCKET.x0 + 0.014);
  ctx.fillStyle = BRAND_CYAN;
  roundRect(ctx, penX - mm(4), py0 - mm(13), mm(8), mm(16), mm(3.5));
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(penX - mm(2.6), py0 - mm(11.5), mm(1.3), mm(12));
  const clip = ctx.createLinearGradient(penX - mm(1.2), 0, penX + mm(1.2), 0);
  clip.addColorStop(0, "#8f9cab");
  clip.addColorStop(0.5, "#eef2f6");
  clip.addColorStop(1, "#8f9cab");
  ctx.fillStyle = clip;
  roundRect(ctx, penX - mm(1.2), py0 - mm(11), mm(2.4), mm(19), mm(1.1));
  ctx.fill();
  ctx.restore();
  // pocket body (covers the lower part of the pen) with a faint shadow
  ctx.save();
  ctx.shadowColor = "rgba(55,75,100,0.25)";
  ctx.shadowBlur = mm(1.8);
  ctx.shadowOffsetY = mm(0.9);
  ctx.fillStyle = "rgba(248,251,254,1)";
  ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
  ctx.restore();
  ctx.strokeStyle = SEAM;
  ctx.lineWidth = mm(0.8);
  ctx.strokeRect(px0, py0, px1 - px0, py1 - py0);
  ctx.save();
  ctx.setLineDash([mm(1.6), mm(1.2)]);
  ctx.strokeStyle = STITCH;
  ctx.lineWidth = mm(0.45);
  ctx.strokeRect(px0 + mm(2.2), py0 + mm(2.2), px1 - px0 - mm(4.4), py1 - py0 - mm(4.4));
  ctx.beginPath();
  ctx.moveTo(px0, py0 + mm(9));
  ctx.lineTo(px1, py0 + mm(9));
  ctx.stroke();
  ctx.restore();

  drawLogo(ctx);
  return c;
}

/** Height decal (grey = flat) for the matching normal map. */
function drawHeightDecal() {
  const c = createCanvas(G.w, G.h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, G.w, G.h);
  for (const s of [-1, 1]) {
    ctx.fillStyle = "rgb(175,175,175)";
    pathPoly(ctx, lapel(s));
    ctx.fill();
  }
  // overlapping placket flap is a touch higher than the layer under it
  ctx.fillStyle = "rgb(140,140,140)";
  ctx.fillRect(0, gy(1.274), gx(PLACKET_X), G.h);
  // pocket
  ctx.fillStyle = "rgb(146,146,146)";
  ctx.fillRect(gx(POCKET.x0), gy(POCKET.y1), gx(POCKET.x1) - gx(POCKET.x0), gy(POCKET.y0) - gy(POCKET.y1));
  // stitch grooves
  ctx.save();
  ctx.setLineDash([mm(1.6), mm(1.2)]);
  ctx.strokeStyle = "rgb(105,105,105)";
  ctx.lineWidth = mm(0.5);
  ctx.beginPath();
  ctx.moveTo(gx(PLACKET_X - 0.006), gy(1.262));
  ctx.lineTo(gx(PLACKET_X - 0.006), gy(G.y0));
  ctx.stroke();
  ctx.restore();
  // buttons (domes)
  for (const by of BUTTONS_Y) {
    const x = gx(-0.002), y = gy(by), r = mm(5.2);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgb(215,215,215)");
    grad.addColorStop(0.8, "rgb(185,185,185)");
    grad.addColorStop(1, "rgb(140,140,140)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawLogo(ctx, { height: true });
  return c;
}

// ------------------------------------------------------------ helpers
const toLinear = (c) => (c / 255) ** 2.2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

async function toRGBA(buf, size) {
  let img = sharp(buf).ensureAlpha();
  if (size) img = img.resize(size, size, { kernel: "lanczos3" });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function sampleBilinear(img, x, y) {
  const { data, width, height } = img;
  if (x < 0 || y < 0 || x >= width - 1 || y >= height - 1) return null;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i00 = (y0 * width + x0) * 4, i10 = i00 + 4, i01 = i00 + width * 4, i11 = i01 + 4;
  const out = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const a = data[i00 + k] * (1 - fx) + data[i10 + k] * fx;
    const b = data[i01 + k] * (1 - fx) + data[i11 + k] * fx;
    out[k] = a * (1 - fy) + b * fy;
  }
  return out;
}

/**
 * Rasterise front-facing triangles of `prim` in UV space (size x size) and
 * call fn(texelIndex, worldX, worldY) for every covered texel.
 */
function forEachFrontTexel(prim, size, fn) {
  const pos = prim.getAttribute("POSITION");
  const uv = prim.getAttribute("TEXCOORD_0");
  const idx = prim.getIndices();
  const P = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const U = [[0, 0], [0, 0], [0, 0]];
  for (let t = 0; t < idx.getCount(); t += 3) {
    for (let k = 0; k < 3; k++) {
      const vi = idx.getScalar(t + k);
      pos.getElement(vi, P[k]);
      uv.getElement(vi, U[k]);
      U[k][0] *= size;
      U[k][1] *= size;
    }
    // face normal z (world): keep only surfaces facing the camera
    const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2];
    const bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    if (nz / nl < 0.2) continue;
    const cy = (P[0][1] + P[1][1] + P[2][1]) / 3;
    if (cy < G.y0 || cy > G.y1) continue;
    const minX = Math.max(0, Math.floor(Math.min(U[0][0], U[1][0], U[2][0])));
    const maxX = Math.min(size - 1, Math.ceil(Math.max(U[0][0], U[1][0], U[2][0])));
    const minY = Math.max(0, Math.floor(Math.min(U[0][1], U[1][1], U[2][1])));
    const maxY = Math.min(size - 1, Math.ceil(Math.max(U[0][1], U[1][1], U[2][1])));
    const d = (U[1][1] - U[2][1]) * (U[0][0] - U[2][0]) + (U[2][0] - U[1][0]) * (U[0][1] - U[2][1]);
    if (Math.abs(d) < 1e-9) continue;
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const sx = px + 0.5, sy = py + 0.5;
        const w0 = ((U[1][1] - U[2][1]) * (sx - U[2][0]) + (U[2][0] - U[1][0]) * (sy - U[2][1])) / d;
        const w1 = ((U[2][1] - U[0][1]) * (sx - U[2][0]) + (U[0][0] - U[2][0]) * (sy - U[2][1])) / d;
        const w2 = 1 - w0 - w1;
        const e = -0.02; // slight overlap to avoid cracks between triangles
        if (w0 < e || w1 < e || w2 < e) continue;
        const wx = w0 * P[0][0] + w1 * P[1][0] + w2 * P[2][0];
        const wy = w0 * P[0][1] + w1 * P[1][1] + w2 * P[2][1];
        fn(py * size + px, wx, wy);
      }
    }
  }
}

// ------------------------------------------------------- suit textures
async function buildSuitTextures(prim, diffusePng, normalPng) {
  const SIZE = 2048;
  const tex = await toRGBA(diffusePng, SIZE);
  const d = tex.data;

  // Pass 1: recolour by region and hue, keeping fabric luminance detail.
  const lum = (i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
  const isBackground = (i) =>
    Math.abs(d[i] - d[i + 1]) < 14 && Math.abs(d[i + 1] - d[i + 2]) < 14 && lum(i) > 0.78;
  const inTop = (x, y) => y < 840 || (x > 1480 && y > 1150);
  let topSum = 0, topN = 0, jSum = 0, jN = 0;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      if (isBackground(i)) continue;
      if (inTop(x, y)) { if (d[i + 2] > d[i] + 40 && lum(i) > 0.25) { topSum += lum(i); topN++; } }
      else { jSum += lum(i); jN++; }
    }
  const topMean = topSum / topN, jMean = jSum / jN;
  // The source shirt has a MakeHuman logo on the chest: erase it by
  // borrowing plain fabric from lower on the same panel.
  const LOGO_BOX = { x0: 1460, x1: 1785, y0: 300, y1: 650 };
  const LOGO_BORROW_DX = -310; // plain fabric between the hem piping and the logo
  const src = Buffer.from(d);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      if (isBackground(i)) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (inTop(x, y)) {
        const inLogo = x >= LOGO_BOX.x0 && x <= LOGO_BOX.x1 && y >= LOGO_BOX.y0 && y <= LOGO_BOX.y1;
        const isOrange = r > 150 && r > b + 60;
        // collar rib is (7,58,126); shirt fabric is (43,86,142): red separates them
        const isRib = r < 24 && b > r + 80 && !inLogo;
        if (isOrange && !inLogo) {
          d.set(PIPING_RGB, i);
        } else if (isRib && x < 1100) {
          // back of the neck: white coat collar band
          const v = 0.93 + (lum(i) - 0.2) * 0.4;
          d[i] = 255 * COAT[0] * v; d[i + 1] = 255 * COAT[1] * v; d[i + 2] = 255 * COAT[2] * v;
        } else if (isRib) {
          const v = 0.92 + (lum(i) - 0.2) * 0.6;
          d[i] = SCRUB_RGB[0] * v; d[i + 1] = SCRUB_RGB[1] * v; d[i + 2] = SCRUB_RGB[2] * v;
        } else {
          let L = lum(i);
          if (inLogo) {
            const j = (y * SIZE + (x + LOGO_BORROW_DX)) * 4;
            const plain = src[j + 2] > src[j] + 40 && src[j] > 24 && src[j] < 90;
            L = plain ? (0.2126 * src[j] + 0.7152 * src[j + 1] + 0.0722 * src[j + 2]) / 255 : topMean;
          }
          const v = Math.min(1, Math.max(0.86, 0.955 + (L - topMean) * 0.55));
          d[i] = 255 * COAT[0] * v; d[i + 1] = 255 * COAT[1] * v; d[i + 2] = 255 * COAT[2] * v;
        }
      } else {
        const v = 0.95 + (lum(i) - jMean) * 0.7;
        d[i] = 255 * clamp01(TROUSER[0] * v); d[i + 1] = 255 * clamp01(TROUSER[1] * v); d[i + 2] = 255 * clamp01(TROUSER[2] * v);
      }
    }

  // Pass 2: bake the coat decal (colour) and relief (height) by projection.
  const decal = drawColourDecal();
  const decalImg = { data: decal.getContext("2d").getImageData(0, 0, G.w, G.h).data, width: G.w, height: G.h };
  const heightC = drawHeightDecal();
  const heightImg = { data: heightC.getContext("2d").getImageData(0, 0, G.w, G.h).data, width: G.w, height: G.h };
  const height = new Float32Array(SIZE * SIZE).fill(NaN);
  // Blend from an untouched copy so texels covered by two neighbouring
  // triangles (edge overlap) are not painted twice.
  const base = Buffer.from(d);
  forEachFrontTexel(prim, SIZE, (t, wx, wy) => {
    const sxp = gx(wx), syp = gy(wy);
    const c = sampleBilinear(decalImg, sxp, syp);
    if (c && c[3] > 0) {
      const a = c[3] / 255, i = t * 4;
      // keep the coat's fabric texture under opaque paint (but not the
      // darker collar rib, which would show through as a band)
      const baseLum = (0.2126 * base[i] + 0.7152 * base[i + 1] + 0.0722 * base[i + 2]) / 255;
      const fabric = baseLum > 0.75 ? 0.9 + 0.1 * Math.min(1.1, baseLum / 0.96) : 0.985;
      d[i] = base[i] * (1 - a) + c[0] * fabric * a;
      d[i + 1] = base[i + 1] * (1 - a) + c[1] * fabric * a;
      d[i + 2] = base[i + 2] * (1 - a) + c[2] * fabric * a;
    }
    const h = sampleBilinear(heightImg, sxp, syp);
    if (h) height[t] = h[0] / 255;
  });

  // Normal map: start from the source (2048), write relief where baked.
  const nrm = await toRGBA(normalPng, SIZE);
  const blurred = new Float32Array(height.length);
  for (let pass = 0; pass < 2; pass++) {
    const srcH = pass === 0 ? height : blurred.slice();
    for (let y = 1; y < SIZE - 1; y++)
      for (let x = 1; x < SIZE - 1; x++) {
        const t = y * SIZE + x;
        if (Number.isNaN(height[t])) { blurred[t] = NaN; continue; }
        let s = 0, n = 0;
        for (let oy = -1; oy <= 1; oy++)
          for (let ox = -1; ox <= 1; ox++) {
            const v = srcH[t + oy * SIZE + ox];
            if (!Number.isNaN(v)) { s += v; n++; }
          }
        blurred[t] = s / n;
      }
  }
  const STRENGTH = 9;
  const H = (t) => (Number.isNaN(blurred[t]) ? null : blurred[t]);
  for (let y = 1; y < SIZE - 1; y++)
    for (let x = 1; x < SIZE - 1; x++) {
      const t = y * SIZE + x;
      const c = H(t);
      if (c === null) continue;
      const l = H(t - 1) ?? c, r = H(t + 1) ?? c, u = H(t - SIZE) ?? c, dn = H(t + SIZE) ?? c;
      let nx = -(r - l) * STRENGTH, ny = (dn - u) * STRENGTH, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = t * 4;
      nrm.data[i] = (nx * 0.5 + 0.5) * 255;
      nrm.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nrm.data[i + 2] = (nz * 0.5 + 0.5) * 255;
    }

  if (PREVIEW_DIR) {
    await sharp(d, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(`${PREVIEW_DIR}/suit_diffuse.png`);
    await sharp(nrm.data, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(`${PREVIEW_DIR}/suit_normal.png`);
    await decal.encode("png").then((b) => sharp(b).toFile(`${PREVIEW_DIR}/decal.png`));
  }

  const diffuseWebp = await sharp(d, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .removeAlpha().webp({ quality: 88, effort: 6 }).toBuffer();
  const normalWebp = await sharp(nrm.data, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .removeAlpha().webp({ quality: 90, effort: 6 }).toBuffer();
  return { diffuseWebp, normalWebp };
}

/**
 * The source "brown" iris is a saturated red-brown and the sclera is pink,
 * which reads as bloodshot on screen. Recolour to a warm natural brown iris
 * with a soft limbal ring and a clean, slightly warm sclera.
 */
async function recolorEyes(png) {
  const { data, width, height } = await toRGBA(png);
  const s = width / 1024;
  const irises = [[724 * s, 302 * s], [300 * s, 724 * s]];
  const R = 128 * s;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) continue;
      const Y = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      const dist = Math.min(...irises.map(([cx, cy]) => Math.hypot(x - cx, y - cy))) / R;
      if (dist < 1.08) {
        const limbal = dist > 0.8 ? 1 - Math.min(1, (dist - 0.8) / 0.2) * 0.5 : 1;
        const g = 1.45 * limbal;
        const iris = [Y * 1.35 * g, Y * 0.95 * g, Y * 0.62 * g];
        const blend = dist < 1 ? 1 : 1 - (dist - 1) / 0.08; // feather into the sclera
        const sc = sclera(data, i, Y, 0);
        for (let k = 0; k < 3; k++) data[i + k] = 255 * clamp01(iris[k] * blend + sc[k] * (1 - blend));
      } else {
        const sc = sclera(data, i, Y);
        for (let k = 0; k < 3; k++) data[i + k] = 255 * clamp01(sc[k]);
      }
    }
  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

function sclera(data, i, Y, keep = 0.18) {
  // `keep` retains a little of the original veining colour
  const out = [];
  for (let k = 0; k < 3; k++) out.push((Y * (1 - keep) + (data[i + k] / 255) * keep) * 1.08);
  out[2] *= 0.985;
  return out;
}

async function webp(buf, size, { alpha = false, quality = 85 } = {}) {
  let img = sharp(buf);
  const meta = await img.metadata();
  if (size && meta.width > size) img = img.resize(size, size, { kernel: "lanczos3" });
  if (!alpha) img = img.removeAlpha();
  return img.webp({ quality, alphaQuality: 95, effort: 6 }).toBuffer();
}

// ---------------------------------------------------------------- main
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const doc = await io.read(SRC);
const root = doc.getRoot();
const byName = (list, part) => list.find((x) => x.getName().includes(part));
const materials = root.listMaterials();
const meshes = root.listMeshes();

// 1. Clinical outfit
const suitMat = byName(materials, "casualsuit");
const suitMesh = byName(meshes, "casualsuit");
const suitDiffuse = suitMat.getBaseColorTexture();
const suitNormal = suitMat.getNormalTexture();
const { diffuseWebp, normalWebp } = await buildSuitTextures(
  suitMesh.listPrimitives()[0], suitDiffuse.getImage(), suitNormal.getImage()
);
suitDiffuse.setImage(diffuseWebp).setMimeType("image/webp").setName("clinical_outfit_diffuse");
suitNormal.setImage(normalWebp).setMimeType("image/webp").setName("clinical_outfit_normal");
suitMat.setName("Human.clinical_outfit").setRoughnessFactor(0.78);
suitMesh.setName("clinical_outfit");

// 2. Brows and lashes match the brown hair instead of pure black
byName(materials, "eyebrows").setBaseColorFactor([toLinear(62), toLinear(43), toLinear(32), 1]).setRoughnessFactor(0.75);
byName(materials, "eyelashes").setBaseColorFactor([toLinear(34), toLinear(25), toLinear(20), 1]).setRoughnessFactor(0.75);

// 3. Natural eye colour
const eyeTex = byName(materials, "high-poly").getBaseColorTexture();
eyeTex.setImage(await recolorEyes(eyeTex.getImage()));
if (PREVIEW_DIR) await sharp(eyeTex.getImage()).resize(400).toFile(`${PREVIEW_DIR}/eye.png`);

// 4. Remaining textures -> WebP at sizes suited to a head-and-shoulders view
const plan = [
  ["female_diffuse", 2048, false, 86],
  ["eye", 1024, true, 90],
  ["ponytail", 1024, true, 88],
  ["teeth", 512, true, 85],
  ["tongue", 256, false, 80],
];
for (const tex of root.listTextures()) {
  if (tex.getMimeType() === "image/webp") continue;
  const rule = plan.find(([part]) => tex.getName().includes(part));
  const [, size, alpha, quality] = rule || [null, 1024, true, 85];
  tex.setImage(await webp(tex.getImage(), size, { alpha, quality })).setMimeType("image/webp");
}
doc.createExtension(EXTTextureWebP).setRequired(true);

// 5. Geometry compression (keeps skin weights and all morph targets)
await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));

await mkdir(OUT_DIR, { recursive: true });
await io.write(OUT, doc);
const { size } = await stat(OUT);
console.log(`Wrote ${OUT} (${(size / 1e6).toFixed(2)} MB)`);
