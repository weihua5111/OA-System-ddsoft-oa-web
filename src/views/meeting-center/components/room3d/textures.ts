// 20261218-chenweihua：3D 场景用的程序化贴图（Canvas 现场生成，零外部素材）。
// 依赖：three（仅 CanvasTexture 与色彩空间常量）、room3d/layout（只取尺寸类型）。被依赖：room3d/RoomScene3D.ts。
// 约束：全部用固定种子，保证每次进房贴图一致；单张不超过 2048，避免显存与生成耗时。
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import type { RoomLayout } from './layout';

export interface RoomTextures {
  carpet: CanvasTexture;
  carpetNormal: CanvasTexture;
  fabric: CanvasTexture;
  fabricNormal: CanvasTexture;
  wood: CanvasTexture;
  wall: CanvasTexture;
  ceiling: CanvasTexture;
  cove: CanvasTexture;
  skyline: CanvasTexture;
  nozzle: CanvasTexture;
}

type LayoutSize = Pick<RoomLayout, 'width' | 'depth' | 'soffit'>;

interface Surface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

/** 灯槽在吊顶上晕开的长度（米） */
const COVE_FADE = 1.1;

function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function makeSurface(w: number, h: number): Surface {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas 不可用');
  return { canvas, ctx };
}

function toTexture(surface: Surface, srgb: boolean): CanvasTexture {
  const t = new CanvasTexture(surface.canvas);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 大块明暗起伏：让纯色表面有"用旧了"的自然色差 */
function mottle(s: Surface, opts: { rand: () => number; count: number; alpha: number }): void {
  const { rand, count, alpha } = opts;
  const { width: w, height: h } = s.canvas;
  for (let i = 0; i < count; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 40 + rand() * 110;
    const g = s.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? `rgba(255,250,240,${alpha})` : `rgba(0,0,0,${alpha})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    s.ctx.fillStyle = g;
    s.ctx.fillRect(0, 0, w, h);
  }
}

/** 细颗粒：地毯、墙面、织物的近看质感 */
function grain(s: Surface, opts: { rand: () => number; count: number; light: string; dark: string }): void {
  const { rand, count, light, dark } = opts;
  const { width: w, height: h } = s.canvas;
  for (let i = 0; i < count; i += 1) {
    s.ctx.fillStyle = rand() > 0.5 ? light : dark;
    s.ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
}

/** 灰度高度图 → 切线空间法线贴图（边缘环绕采样，保证可平铺） */
function normalFromHeight(height: Surface, strength: number): Surface {
  const { width: w, height: h } = height.canvas;
  const src = height.ctx.getImageData(0, 0, w, h).data;
  const out = makeSurface(w, h);
  const img = out.ctx.createImageData(w, h);
  for (let y = 0; y < h; y += 1) {
    const rowUp = ((y - 1 + h) % h) * w;
    const rowDown = ((y + 1) % h) * w;
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const dx = ((src[(row + xp) * 4] - src[(row + xm) * 4]) / 255) * strength;
      const dy = ((src[(rowDown + x) * 4] - src[(rowUp + x) * 4]) / 255) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (row + x) * 4;
      img.data[i] = (-dx / len) * 127.5 + 127.5;
      img.data[i + 1] = (dy / len) * 127.5 + 127.5;
      img.data[i + 2] = (1 / len) * 127.5 + 127.5;
      img.data[i + 3] = 255;
    }
  }
  out.ctx.putImageData(img, 0, 0);
  return out;
}

/** 块毯：一个循环 1m 见方 = 2×2 块 0.5m 方块，相邻方块绒向交错 */
function carpetSurface(): Surface {
  const s = makeSurface(512, 512);
  const rand = seeded(11);
  const tones = ['#6a655e', '#635e57', '#625d56', '#68635c'];
  for (let t = 0; t < 4; t += 1) {
    const x = (t % 2) * 256;
    const y = Math.floor(t / 2) * 256;
    s.ctx.save();
    s.ctx.beginPath();
    s.ctx.rect(x, y, 256, 256);
    s.ctx.clip();
    s.ctx.fillStyle = tones[t];
    s.ctx.fillRect(x, y, 256, 256);
    for (let i = 0; i < 900; i += 1) {
      s.ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.09)' : 'rgba(20,16,12,0.11)';
      const px = x + rand() * 256;
      const py = y + rand() * 256;
      const len = 6 + rand() * 14;
      if (t % 2 === 0) s.ctx.fillRect(px, py, len, 1.5);
      else s.ctx.fillRect(px, py, 1.5, len);
    }
    s.ctx.restore();
  }
  mottle(s, { rand, count: 40, alpha: 0.05 });
  grain(s, { rand, count: 9000, light: 'rgba(255,248,236,0.08)', dark: 'rgba(20,16,12,0.10)' });
  s.ctx.fillStyle = 'rgba(30,26,22,0.3)';
  for (const p of [0, 256]) {
    s.ctx.fillRect(0, p, 512, 1.5);
    s.ctx.fillRect(p, 0, 1.5, 512);
  }
  return s;
}

function carpetHeight(): Surface {
  const s = makeSurface(256, 256);
  const rand = seeded(12);
  s.ctx.fillStyle = '#808080';
  s.ctx.fillRect(0, 0, 256, 256);
  grain(s, { rand, count: 9000, light: 'rgba(255,255,255,0.35)', dark: 'rgba(0,0,0,0.35)' });
  return s;
}

/** 椅面织物：灰褐色，带细密织纹 */
function fabricSurface(): Surface {
  const s = makeSurface(256, 256);
  const rand = seeded(21);
  s.ctx.fillStyle = '#6c6964';
  s.ctx.fillRect(0, 0, 256, 256);
  mottle(s, { rand, count: 30, alpha: 0.07 });
  for (let y = 0; y < 256; y += 4) {
    s.ctx.fillStyle = 'rgba(255,255,255,0.05)';
    s.ctx.fillRect(0, y, 256, 1);
    s.ctx.fillStyle = 'rgba(0,0,0,0.10)';
    s.ctx.fillRect(0, y + 2, 256, 1);
  }
  grain(s, { rand, count: 5000, light: 'rgba(255,250,240,0.10)', dark: 'rgba(0,0,0,0.14)' });
  return s;
}

function fabricHeight(): Surface {
  const s = makeSurface(256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      s.ctx.fillStyle = (x + y) % 8 === 0 ? '#a8a8a8' : '#585858';
      s.ctx.fillRect(x, y, 4, 4);
    }
  }
  return s;
}

/** 浅色橡木 */
function woodSurface(): Surface {
  const s = makeSurface(512, 512);
  const rand = seeded(31);
  s.ctx.fillStyle = '#c6a577';
  s.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i += 1) {
    const y = rand() * 512;
    s.ctx.fillStyle = `rgba(96,62,30,${0.04 + rand() * 0.12})`;
    s.ctx.fillRect(0, y, 512, 1 + rand() * 2);
  }
  for (let i = 0; i < 9; i += 1) {
    const y = rand() * 512;
    s.ctx.fillStyle = `rgba(70,44,20,${0.1 + rand() * 0.1})`;
    s.ctx.fillRect(0, y, 512, 3 + rand() * 5);
  }
  mottle(s, { rand, count: 30, alpha: 0.05 });
  return s;
}

/** 清水混凝土挂板：2.4m 见方一个循环，0.8m 宽 × 1.2m 高的板缝 */
function wallSurface(): Surface {
  const s = makeSurface(1024, 1024);
  const rand = seeded(41);
  s.ctx.fillStyle = '#9d9992';
  s.ctx.fillRect(0, 0, 1024, 1024);
  mottle(s, { rand, count: 70, alpha: 0.05 });
  grain(s, { rand, count: 12000, light: 'rgba(255,252,246,0.05)', dark: 'rgba(40,34,28,0.06)' });
  // 一个循环 = 2 列 × 2 行，对应 2.4m 见方：单块挂板约 1.2m × 1.2m
  const col = 1024 / 2;
  s.ctx.fillStyle = 'rgba(40,36,32,0.7)';
  for (let x = 0; x < 1024; x += col) s.ctx.fillRect(x, 0, 3, 1024);
  for (let y = 0; y < 1024; y += 512) s.ctx.fillRect(0, y, 1024, 3);
  s.ctx.fillStyle = 'rgba(255,255,255,0.09)';
  for (let x = 3; x < 1024; x += col) s.ctx.fillRect(x, 0, 1, 1024);
  for (let y = 3; y < 1024; y += 512) s.ctx.fillRect(0, y, 1024, 1);
  return s;
}

/** 吊顶乳胶漆：整张铺一次，不重复 */
function ceilingSurface(): Surface {
  const s = makeSurface(512, 512);
  const rand = seeded(61);
  s.ctx.fillStyle = '#e9eae5';
  s.ctx.fillRect(0, 0, 512, 512);
  mottle(s, { rand, count: 60, alpha: 0.04 });
  grain(s, { rand, count: 1500, light: 'rgba(255,255,255,0.04)', dark: 'rgba(60,60,55,0.03)' });
  return s;
}

/** 灯槽暖光在吊顶上的晕染：四周跌级内沿最亮，向内渐隐；作自发光贴图用 */
function coveSurface(layout: LayoutSize): Surface {
  const s = makeSurface(256, 256);
  const { ctx } = s;
  // 中心留一点底：灯槽的漫反射让整块吊顶都微微发亮
  ctx.fillStyle = '#1c1b19';
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalCompositeOperation = 'lighter';
  const band = (o: { from: number; peak: number; to: number; horizontal: boolean }): void => {
    const { from, peak, to, horizontal } = o;
    const g = horizontal ? ctx.createLinearGradient(from, 0, to, 0) : ctx.createLinearGradient(0, from, 0, to);
    const k = (peak - from) / (to - from);
    g.addColorStop(0, '#000');
    g.addColorStop(k, '#ffc98c');
    g.addColorStop(k + (1 - k) * 0.35, '#7a4a1e');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  };
  const sx = (layout.soffit.w / layout.width) * 256;
  const sz = (layout.soffit.w / layout.depth) * 256;
  const fx = (COVE_FADE / layout.width) * 256;
  const fz = (COVE_FADE / layout.depth) * 256;
  band({ from: 0, peak: sx, to: sx + fx, horizontal: true });
  band({ from: 256, peak: 256 - sx, to: 256 - sx - fx, horizontal: true });
  band({ from: 0, peak: sz, to: sz + fz, horizontal: false });
  band({ from: 256, peak: 256 - sz, to: 256 - sz - fz, horizontal: false });
  return s;
}

/** 窗外远景：薄雾天空 + 三层楼群 + 楼下绿化 */
function skylineSurface(): Surface {
  const s = makeSurface(2048, 1024);
  const rand = seeded(51);
  const sky = s.ctx.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, '#cddcec');
  sky.addColorStop(0.4, '#e6eef6');
  sky.addColorStop(0.56, '#f5f7f8');
  sky.addColorStop(0.66, '#eef0f0');
  sky.addColorStop(1, '#d2d8d3');
  s.ctx.fillStyle = sky;
  s.ctx.fillRect(0, 0, 2048, 1024);

  const layers = [
    { base: 660, min: 18, max: 72, color: 'rgba(214,220,228,0.7)', count: 220, wMin: 6, wMax: 16, grid: false },
    { base: 682, min: 40, max: 112, color: 'rgba(198,206,216,0.85)', count: 150, wMin: 8, wMax: 22, grid: false },
    { base: 706, min: 66, max: 152, color: 'rgba(184,192,202,0.95)', count: 90, wMin: 12, wMax: 30, grid: true }
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i += 1) {
      const w = layer.wMin + rand() * (layer.wMax - layer.wMin);
      // 多数楼栋偏矮，偶尔冒出一栋高的，天际线才不呆板
      const tall = rand() > 0.86 ? 1.35 : 1;
      const h = (layer.min + rand() * (layer.max - layer.min)) * tall;
      const x = rand() * 2048;
      const top = layer.base - h;
      s.ctx.fillStyle = layer.color;
      s.ctx.fillRect(x, top, w, h + 300);
      if (layer.grid && rand() > 0.35) {
        // 近处楼栋画窗格，远处的靠雾化
        s.ctx.fillStyle = 'rgba(130,142,156,0.28)';
        for (let yy = top + 5; yy < layer.base + 60; yy += 7) s.ctx.fillRect(x + 2, yy, w - 4, 1.5);
        for (let xx = x + 3; xx < x + w - 2; xx += 5) s.ctx.fillRect(xx, top + 3, 1.5, h + 57);
      }
    }
  }

  // 地平线附近的霾：把楼群下半截洗淡
  const haze = s.ctx.createLinearGradient(0, 600, 0, 760);
  haze.addColorStop(0, 'rgba(245,247,248,0)');
  haze.addColorStop(0.6, 'rgba(245,247,248,0.45)');
  haze.addColorStop(1, 'rgba(245,247,248,0)');
  s.ctx.fillStyle = haze;
  s.ctx.fillRect(0, 600, 2048, 160);

  const ground = s.ctx.createLinearGradient(0, 700, 0, 1024);
  ground.addColorStop(0, 'rgba(160,176,160,0)');
  ground.addColorStop(0.35, 'rgba(150,168,150,0.55)');
  ground.addColorStop(1, 'rgba(128,146,132,0.75)');
  s.ctx.fillStyle = ground;
  s.ctx.fillRect(0, 700, 2048, 324);
  return s;
}

/** 圆形旋流风口：外圈深色、内圈浅色交替 */
function nozzleSurface(): Surface {
  const s = makeSurface(128, 128);
  const rings: [number, string][] = [
    [0.5, '#2f2f30'],
    [0.44, '#d9d9d6'],
    [0.34, '#3a3a3b'],
    [0.27, '#cfcfcc'],
    [0.17, '#2a2a2b'],
    [0.08, '#555556']
  ];
  for (const [r, color] of rings) {
    s.ctx.fillStyle = color;
    s.ctx.beginPath();
    s.ctx.arc(64, 64, r * 128, 0, Math.PI * 2);
    s.ctx.fill();
  }
  return s;
}

export function createRoomTextures(layout: LayoutSize): RoomTextures {
  return {
    carpet: toTexture(carpetSurface(), true),
    carpetNormal: toTexture(normalFromHeight(carpetHeight(), 1.5), false),
    fabric: toTexture(fabricSurface(), true),
    fabricNormal: toTexture(normalFromHeight(fabricHeight(), 0.9), false),
    wood: toTexture(woodSurface(), true),
    wall: toTexture(wallSurface(), true),
    ceiling: toTexture(ceilingSurface(), true),
    cove: toTexture(coveSurface(layout), true),
    skyline: toTexture(skylineSurface(), true),
    nozzle: toTexture(nozzleSurface(), true)
  };
}
