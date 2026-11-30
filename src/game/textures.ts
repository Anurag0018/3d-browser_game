import * as THREE from "three";

/* ------------------------------------------------------------------ *
 *  Procedural texture workshop — every pixel is generated on canvas.
 *  Keeps the game 100% self-contained (no external asset requests).
 * ------------------------------------------------------------------ */

export function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return { c, ctx };
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function tex(c: HTMLCanvasElement, repeat?: [number, number], srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/* ---------------------------- road -------------------------------- */

export function createRoadMaps() {
  const rand = rng(20260731);
  const W = 512;
  const H = 1024;
  const { c, ctx } = makeCanvas(W, H);
  const base = ctx.createLinearGradient(0, 0, W, 0);
  base.addColorStop(0, "#20262e");
  base.addColorStop(0.5, "#272d36");
  base.addColorStop(1, "#1d232b");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // aggregate speckle
  for (let i = 0; i < 26000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const l = 22 + rand() * 70;
    const a = 0.05 + rand() * 0.3;
    ctx.fillStyle = `rgba(${l + 10},${l + 14},${l + 18},${a})`;
    const s = rand() < 0.9 ? 1 : 2;
    ctx.fillRect(x, y, s, s);
  }
  // wet patches / repairs
  for (let i = 0; i < 26; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const w = 30 + rand() * 150;
    const h = 40 + rand() * 220;
    const g = ctx.createRadialGradient(x, y, 1, x, y, Math.max(w, h));
    g.addColorStop(0, `rgba(8,12,18,${0.15 + rand() * 0.3})`);
    g.addColorStop(1, "rgba(8,12,18,0)");
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, h / Math.max(w, h));
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(w, h), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // longitudinal tyre polish
  const lanes = [0.125, 0.375, 0.625, 0.875];
  for (const lx of lanes) {
    for (const off of [-0.052, 0.052]) {
      const x = (lx + off) * W;
      const g = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.5, "rgba(6,9,13,0.35)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 16, 0, 32, H);
    }
  }
  // lane separators (dashed)
  const paint = (x: number, dashed: boolean) => {
    ctx.save();
    ctx.translate(x * W, 0);
    const len = 70;
    const gap = 110;
    for (let y = 8; y < H; y += len + gap) {
      if (dashed) {
        const g = ctx.createLinearGradient(0, y, 0, y + len);
        g.addColorStop(0, "rgba(212,222,218,0.0)");
        g.addColorStop(0.15, "rgba(220,229,224,0.5)");
        g.addColorStop(0.85, "rgba(220,229,224,0.5)");
        g.addColorStop(1, "rgba(212,222,218,0.0)");
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = "rgba(216,226,222,0.5)";
      }
      ctx.fillRect(-4.5, y, 9, dashed ? len : H);
      // scuffs
      ctx.fillStyle = "rgba(20,26,32,0.35)";
      for (let k = 0; k < 5; k++) {
        ctx.fillRect(-4 + rand() * 8, y + rand() * len, 1 + rand() * 3, 2 + rand() * 9);
      }
    }
    ctx.restore();
  };
  paint(0.006, false);
  paint(0.994, false);
  paint(0.25, true);
  paint(0.5, true);
  paint(0.75, true);


  const map = tex(c, [1, 14]);

  // roughness map: paint = smoother, asphalt = rougher
  const { c: rc, ctx: rctx } = makeCanvas(W, H);
  rctx.fillStyle = "#b4b4b4";
  rctx.fillRect(0, 0, W, H);
  rctx.globalAlpha = 0.45;
  for (let i = 0; i < 9000; i++) {
    const v = 120 + rand() * 100;
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  rctx.globalAlpha = 1;
  // wet sheen streaks
  for (let i = 0; i < 40; i++) {
    const x = rand() * W;
    const w = 12 + rand() * 60;
    const g = rctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "rgba(50,50,50,0)");
    g.addColorStop(0.5, "rgba(40,40,40,0.55)");
    g.addColorStop(1, "rgba(50,50,50,0)");
    rctx.fillStyle = g;
    rctx.fillRect(x, 0, w, H);
  }
  rctx.fillStyle = "#2f2f2f";
  for (const x of [0.006, 0.994, 0.25, 0.5, 0.75]) {
    rctx.fillRect(x * W - 5, 0, 10, H);
  }
  const roughnessMap = tex(rc, [1, 14], false);
  return { map, roughnessMap };
}

/* -------------------------- sidewalk ------------------------------ */

export function createSidewalkMap() {
  const rand = rng(77123);
  const W = 256;
  const H = 256;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#3a4048";
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 8000; i++) {
    const v = 40 + rand() * 45;
    ctx.fillStyle = `rgba(${v},${v + 4},${v + 7},${0.15 + rand() * 0.4})`;
    ctx.fillRect(rand() * W, rand() * H, 1.4, 1.4);
  }
  const tile = 64;
  for (let y = 0; y < H; y += tile) {
    for (let x = 0; x < W; x += tile) {
      const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
      ctx.strokeStyle = "rgba(12,17,22,0.75)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + offset, y, tile, tile);
      ctx.fillStyle = `rgba(255,255,255,${0.01 + rand() * 0.03})`;
      ctx.fillRect(x + offset + 2, y + 2, tile - 4, tile - 4);
    }
  }
  return tex(c, [1, 24]);
}

/* --------------------------- facades ------------------------------ */

interface FacadeVariant {
  color: string;
  trim: string;
  windowLit: [string, string, string];
  cols: number;
  rows: number;
  reflective: boolean;
}

const FACADES: FacadeVariant[] = [
  {
    color: "#232a33",
    trim: "#161c23",
    windowLit: ["#ffcf8a", "#ffdfae", "#8fd6ff"],
    cols: 5,
    rows: 9,
    reflective: false,
  },
  {
    color: "#1a222c",
    trim: "#0f151d",
    windowLit: ["#9fe9ff", "#ffe0a3", "#c4f4ff"],
    cols: 6,
    rows: 10,
    reflective: true,
  },
  {
    color: "#2e2a2b",
    trim: "#1b1718",
    windowLit: ["#ffb677", "#ffd0a0", "#7be0ff"],
    cols: 4,
    rows: 8,
    reflective: false,
  },
  {
    color: "#202a27",
    trim: "#141b19",
    windowLit: ["#b9ffd8", "#ffe6a8", "#9ad8ff"],
    cols: 5,
    rows: 11,
    reflective: true,
  },
];

function drawFacade(v: FacadeVariant, seed: number) {
  const rand = rng(seed);
  const W = 256;
  const H = 512;
  const roof = 22;
  const { c, ctx } = makeCanvas(W, H);
  const { c: ec, ctx: ectx } = makeCanvas(W, H);

  ctx.fillStyle = v.color;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = "#000";
  ectx.fillRect(0, 0, W, H);

  // concrete grain + vertical staining
  for (let i = 0; i < 12000; i++) {
    const a = 0.02 + rand() * 0.09;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.4})`;
    ctx.fillRect(rand() * W, rand() * H, 1.3, 1.3);
  }
  for (let i = 0; i < 22; i++) {
    const x = rand() * W;
    const w = 3 + rand() * 20;
    const g = ctx.createLinearGradient(0, 40, 0, H);
    g.addColorStop(0, "rgba(6,10,14,0.0)");
    g.addColorStop(0.6, `rgba(6,10,14,${0.06 + rand() * 0.16})`);
    g.addColorStop(1, "rgba(6,10,14,0.02)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 40, w, H - 40);
  }

  const topPad = roof + 16;
  const usableH = H - topPad - 12;
  const cellW = W / v.cols;
  const cellH = usableH / v.rows;
  const winW = cellW * (v.reflective ? 0.74 : 0.56);
  const winH = cellH * (v.reflective ? 0.7 : 0.54);
  for (let r = 0; r < v.rows; r++) {
    for (let col = 0; col < v.cols; col++) {
      const x = col * cellW + (cellW - winW) / 2;
      const y = topPad + r * cellH + (cellH - winH) / 2;
      const lit = rand();
      // recess
      ctx.fillStyle = "rgba(5,9,13,0.85)";
      ctx.fillRect(x - 2, y - 2, winW + 4, winH + 4);
      if (v.reflective) {
        const g = ctx.createLinearGradient(x, y, x + winW, y + winH);
        g.addColorStop(0, "#17232e");
        g.addColorStop(0.5, "#243a4a");
        g.addColorStop(1, "#101a23");
        ctx.fillStyle = g;
        ctx.fillRect(x, y, winW, winH);
        ctx.strokeStyle = "rgba(140,180,200,0.22)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, winW - 1, winH - 1);
      } else {
        ctx.fillStyle = lit > 0.62 ? "#0a1118" : "#141c24";
        ctx.fillRect(x, y, winW, winH);
      }
      if (lit > 0.52) {
        const col2 = v.windowLit[Math.floor(rand() * v.windowLit.length)];
        const alpha = 0.5 + rand() * 0.5;
        ctx.globalAlpha = alpha * (v.reflective ? 0.55 : 0.9);
        ctx.fillStyle = col2;
        ctx.fillRect(x, y, winW, winH);
        ctx.globalAlpha = 1;
        ectx.globalAlpha = alpha;
        ectx.fillStyle = col2;
        ectx.fillRect(x, y, winW, winH);
        // blind / silhouette
        if (rand() > 0.55) {
          ectx.globalAlpha = alpha * 0.7;
          ectx.fillStyle = "#000";
          ectx.fillRect(x, y, winW, winH * (0.2 + rand() * 0.5));
        }
        ectx.globalAlpha = 1;
        // mullion
        ctx.fillStyle = "rgba(10,15,20,0.65)";
        ctx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
        ectx.fillStyle = "rgba(0,0,0,0.8)";
        ectx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
      }
      // sill
      ctx.fillStyle = "rgba(190,205,215,0.10)";
      ctx.fillRect(x - 3, y + winH + 2, winW + 6, 2);
    }
    // floor band
    if (r % 2 === 0) {
      ctx.fillStyle = "rgba(0,0,0,0.13)";
      ctx.fillRect(0, topPad + r * cellH, W, 2);
    }
  }
  // cornice + roof
  ctx.fillStyle = v.trim;
  ctx.fillRect(0, roof - 4, W, 8);
  ctx.fillStyle = "#14181d";
  ctx.fillRect(0, 0, W, roof);
  ctx.fillStyle = "#2b3138";
  ctx.fillRect(0, 0, W, 4);
  ectx.fillStyle = "#000";
  ectx.fillRect(0, 0, W, roof + 2);
  // fire-escape suggestion
  if (seed % 3 === 0) {
    ctx.strokeStyle = "rgba(9,13,18,0.55)";
    ctx.lineWidth = 2;
    for (let y = 120; y < H - 40; y += 88) {
      ctx.strokeRect(14, y, W - 28, 12);
      ctx.beginPath();
      ctx.moveTo(20, y + 12);
      ctx.lineTo(60, y + 52);
      ctx.stroke();
    }
  }
  return { map: tex(c), emissiveMap: tex(ec) };
}

export function createFacadeSet() {
  return FACADES.map((v, i) => {
    const { map, emissiveMap } = drawFacade(v, 9001 + i * 733);
    return { map, emissiveMap };
  });
}

/* ---------------------------- sky -------------------------------- */

export interface SkyPreset {
  top: string;
  mid: string;
  horizon: string;
  glow: string;
  sun: string;
  stars: number;
  fog: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  moonIntensity: number;
  exposure: number;
  wetness: number;
}

export const SKY_PRESETS: Record<string, SkyPreset> = {
  night: {
    top: "#03060f",
    mid: "#0a1526",
    horizon: "#20324a",
    glow: "#f0a35e",
    sun: "#dbe8ff",
    stars: 0.7,
    fog: "#0a1522",
    hemiSky: "#5f86b8",
    hemiGround: "#0a1119",
    hemiIntensity: 0.55,
    moonIntensity: 1.15,
    exposure: 0.94,
    wetness: 0.95,
  },
  dusk: {
    top: "#1b2340",
    mid: "#5b4a63",
    horizon: "#f0a06b",
    glow: "#ffc07a",
    sun: "#ffe6bd",
    stars: 0.12,
    fog: "#40394e",
    hemiSky: "#b79bb5",
    hemiGround: "#1a1519",
    hemiIntensity: 0.7,
    moonIntensity: 1.5,
    exposure: 0.9,
    wetness: 0.45,
  },
  dawn: {
    top: "#243a5c",
    mid: "#7e93af",
    horizon: "#ffc9a3",
    glow: "#ffd9b0",
    sun: "#fff3e0",
    stars: 0.06,
    fog: "#8798ac",
    hemiSky: "#cfdcea",
    hemiGround: "#2a2a2c",
    hemiIntensity: 1.0,
    moonIntensity: 1.9,
    exposure: 0.85,
    wetness: 0.7,
  },
  storm: {
    top: "#05080d",
    mid: "#121a23",
    horizon: "#2b3944",
    glow: "#8fa7b5",
    sun: "#d9e6f2",
    stars: 0,
    fog: "#131c25",
    hemiSky: "#6d8496",
    hemiGround: "#080b0e",
    hemiIntensity: 0.42,
    moonIntensity: 0.8,
    exposure: 1.12,
    wetness: 1,
  },
};

export function createSkyTexture(preset: SkyPreset) {
  const W = 1024;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  const rand = rng(554433);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, preset.top);
  g.addColorStop(0.42, preset.mid);
  g.addColorStop(0.63, preset.horizon);
  g.addColorStop(0.66, preset.horizon);
  g.addColorStop(0.7, preset.fog);
  g.addColorStop(1, "#06090d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // stars
  if (preset.stars > 0) {
    for (let i = 0; i < 900; i++) {
      const x = rand() * W;
      const y = rand() * H * 0.5;
      const r = rand() * 1.4;
      ctx.globalAlpha = (0.15 + rand() * 0.8) * preset.stars * (1 - y / (H * 0.55));
      ctx.fillStyle = rand() > 0.85 ? "#bcd9ff" : "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // clouds / mist bands
  for (let i = 0; i < 34; i++) {
    const x = rand() * W;
    const y = H * 0.18 + rand() * H * 0.3;
    const w = 90 + rand() * 340;
    const h = 8 + rand() * 42;
    const cg = ctx.createRadialGradient(x, y, 0, x, y, w * 0.6);
    cg.addColorStop(0, `rgba(190,205,225,${0.045 + rand() * 0.08})`);
    cg.addColorStop(1, "rgba(190,205,225,0)");
    ctx.fillStyle = cg;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, h / (w * 0.6));
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // horizon city glow
  const glow = ctx.createRadialGradient(W * 0.72, H * 0.63, 10, W * 0.72, H * 0.63, W * 0.34);
  glow.addColorStop(0, preset.glow === "#ffc07a" ? "rgba(255,170,100,0.55)" : "rgba(255,176,110,0.4)");
  glow.addColorStop(0.35, "rgba(255,150,90,0.16)");
  glow.addColorStop(1, "rgba(255,150,90,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // sun / moon disc
  const sx = W * 0.72;
  const sy = H * 0.34;
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, 44);
  sun.addColorStop(0, preset.sun);
  sun.addColorStop(0.16, preset.sun);
  sun.addColorStop(0.22, "rgba(220,235,255,0.4)");
  sun.addColorStop(1, "rgba(220,235,255,0)");
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sx, sy, 46, 0, Math.PI * 2);
  ctx.fill();

  // distant skyline silhouette + lights
  const baseY = H * 0.665;
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const w = 8 + rand() * 46;
    const h = 10 + rand() * 66;
    ctx.fillStyle = `rgba(5,9,14,${0.25 + rand() * 0.35})`;
    ctx.fillRect(x, baseY - h, w, h + 20);
    for (let k = 0; k < 8; k++) {
      if (rand() > 0.55) {
        ctx.fillStyle = rand() > 0.5 ? "rgba(255,205,150,0.5)" : "rgba(150,220,255,0.4)";
        ctx.fillRect(x + rand() * w, baseY - h + rand() * h, 1.2, 1.2);
      }
    }
  }
  // below horizon = deep dark
  const below = ctx.createLinearGradient(0, H * 0.66, 0, H);
  below.addColorStop(0, "rgba(6,10,15,0.6)");
  below.addColorStop(1, "#04070b");
  ctx.fillStyle = below;
  ctx.fillRect(0, H * 0.66, W, H * 0.34);

  const t = tex(c, undefined, true);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

/* --------------------------- sprites ------------------------------ */

export function createGlowTexture() {
  const { c, ctx } = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.9)");
  g.addColorStop(0.45, "rgba(255,255,255,0.35)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return tex(c, undefined, true);
}

export function createSoftDot() {
  const { c, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return tex(c, undefined, true);
}

export function createStreakTexture() {
  const { c, ctx } = makeCanvas(64, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.16, "rgba(255,255,255,0.75)");
  g.addColorStop(0.5, "rgba(255,255,255,0.32)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const side = ctx.createLinearGradient(0, 0, 64, 0);
  ctx.globalCompositeOperation = "destination-in";
  side.addColorStop(0, "rgba(255,255,255,0)");
  side.addColorStop(0.5, "rgba(255,255,255,1)");
  side.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, 64, 256);
  return tex(c, undefined, true);
}

export const NEON_WORDS = [
  { text: "NOODLE BAR", color: "#ff5f7e", sub: "OPEN LATE" },
  { text: "MOTEL", color: "#5ff5d0", sub: "VACANCY" },
  { text: "ARCADE", color: "#ffb95c", sub: "TOKENS" },
  { text: "24 HR", color: "#69d7ff", sub: "SERVICE" },
  { text: "RAMEN", color: "#ff7ac1", sub: "STEAM HOT" },
  { text: "PARKING", color: "#ffd166", sub: "LEVEL B2" },
  { text: "DISTRICT 07", color: "#5ff5d0", sub: "SECTOR" },
  { text: "LIQUOR", color: "#ff4d6d", sub: "COLD BEER" },
];

export function createSignTexture(word: { text: string; color: string; sub: string }) {
  const W = 512;
  const H = 256;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(6,10,15,0.86)";
  ctx.fillRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = word.color;
  ctx.lineWidth = 5;
  ctx.shadowColor = word.color;
  ctx.shadowBlur = 26;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = word.color;
  ctx.font = "700 68px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  ctx.shadowBlur = 34;
  ctx.fillText(word.text, W / 2, H / 2 - 16, W - 60);
  ctx.shadowBlur = 12;
  ctx.font = "500 26px 'JetBrains Mono', monospace";
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#dff3ff";
  ctx.fillText(word.sub, W / 2, H / 2 + 58);
  ctx.globalAlpha = 1;
  return tex(c, undefined, true);
}

export function createShopfrontTexture() {
  const W = 512;
  const H = 256;
  const { c, ctx } = makeCanvas(W, H);
  const rand = rng(88213);
  // wall
  ctx.fillStyle = "#0e151c";
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(120,145,165,${0.02 + rand() * 0.05})`;
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  // sign band
  ctx.fillStyle = "#131b23";
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = "rgba(255,196,130,0.85)";
  ctx.font = "600 22px 'Barlow Condensed','Arial Narrow',sans-serif";
  ctx.letterSpacing = "6px";
  ctx.fillText("LATE NIGHT · OPEN", 26, 34);
  // windows
  const panes = [
    { x: 18, w: 132, lit: "rgba(255,186,112,0.92)", darker: "#3a2515" },
    { x: 164, w: 96, lit: "rgba(126,224,255,0.8)", darker: "#12232b" },
    { x: 274, w: 108, lit: "rgba(255,150,180,0.72)", darker: "#2a121c" },
    { x: 396, w: 98, lit: "rgba(190,255,214,0.8)", darker: "#12251b" },
  ];
  for (const p of panes) {
    const g = ctx.createLinearGradient(0, 66, 0, 222);
    g.addColorStop(0, p.lit);
    g.addColorStop(0.62, p.lit);
    g.addColorStop(1, p.darker);
    ctx.fillStyle = g;
    ctx.fillRect(p.x, 66, p.w, 152);
    // interior silhouettes / shelves
    ctx.fillStyle = "rgba(10,14,18,0.5)";
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(p.x + 8 + rand() * (p.w - 30), 130 + rand() * 80, 6 + rand() * 22, 50 + rand() * 30);
    }
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    for (let k = 0; k < 3; k++) ctx.fillRect(p.x + 6, 96 + k * 34, p.w - 12, 2);
    // frame
    ctx.strokeStyle = "#0a1117";
    ctx.lineWidth = 6;
    ctx.strokeRect(p.x, 66, p.w, 152);
    ctx.fillStyle = "#0a1117";
    ctx.fillRect(p.x + p.w / 2 - 3, 66, 6, 152);
  }
  // sidewalk-level warm spill
  const spill = ctx.createLinearGradient(0, 214, 0, 256);
  spill.addColorStop(0, "rgba(255,190,130,0.4)");
  spill.addColorStop(1, "rgba(255,190,130,0)");
  ctx.fillStyle = spill;
  ctx.fillRect(0, 214, W, 42);
  return tex(c, [1, 1], true);
}

export function createParcelTexture() {
  const W = 256;
  const H = 256;
  const { c, ctx } = makeCanvas(W, H);
  const rand = rng(5150);
  ctx.fillStyle = "#b98a58";
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 4200; i++) {
    const v = rand();
    ctx.fillStyle = v > 0.5 ? "rgba(255,235,210,0.05)" : "rgba(70,45,25,0.07)";
    ctx.fillRect(rand() * W, rand() * H, 2, 1);
  }
  // corrugation
  for (let x = 0; x < W; x += 8) {
    ctx.fillStyle = "rgba(255,240,220,0.035)";
    ctx.fillRect(x, 0, 3, H);
    ctx.fillStyle = "rgba(60,40,20,0.05)";
    ctx.fillRect(x + 3, 0, 2, H);
  }
  // packing tape
  ctx.fillStyle = "rgba(214,196,160,0.55)";
  ctx.fillRect(W / 2 - 20, 0, 40, H);
  ctx.fillStyle = "rgba(255,255,255,0.09)";
  ctx.fillRect(W / 2 - 20, 0, 6, H);
  // label
  ctx.fillStyle = "#0f151b";
  ctx.fillRect(28, 150, 108, 70);
  ctx.fillStyle = "#5ff5d0";
  ctx.font = "700 26px 'Barlow Condensed','Arial Narrow',sans-serif";
  ctx.fillText("D07", 38, 180);
  ctx.font = "500 10px 'JetBrains Mono',monospace";
  ctx.fillStyle = "#9fe8d8";
  ctx.fillText("PRIORITY", 38, 196);
  ctx.fillText("FRAGILE", 38, 209);
  ctx.fillStyle = "rgba(220,240,255,0.8)";
  for (let i = 0; i < 16; i++) {
    const w = 1 + Math.floor(rand() * 3);
    ctx.fillRect(148 + i * 5.5, 160, w, 40);
  }
  // amber strap
  ctx.fillStyle = "rgba(255,185,92,0.8)";
  ctx.fillRect(0, 34, W, 9);
  ctx.fillRect(0, H - 42, W, 9);
  return tex(c, [1, 1], true);
}

export function createCrosswalkTexture() {
  const W = 512;
  const H = 128;
  const { c, ctx } = makeCanvas(W, H);
  const rand = rng(3391);
  ctx.clearRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) {
    const x = 14 + i * 56;
    ctx.fillStyle = `rgba(226,234,230,${0.62 + rand() * 0.12})`;
    ctx.fillRect(x, 6, 32, H - 12);
    ctx.fillStyle = "rgba(20,26,32,0.25)";
    for (let k = 0; k < 6; k++) ctx.fillRect(x + rand() * 30, rand() * H, 2 + rand() * 5, 1 + rand() * 4);
  }
  return tex(c, [1, 1], true);
}

export function createAsphaltNormalish() {
  const { c, ctx } = makeCanvas(128, 128);
  const rand = rng(9001);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2400; i++) {
    const v = 90 + rand() * 70;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 128, rand() * 128, 1.6, 1.6);
  }
  return tex(c, [10, 40], false);
}
