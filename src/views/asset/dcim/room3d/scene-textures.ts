// DCIM 机房 3D 的程序化纹理：防静电架空地板、机柜网孔门、金属拉丝、天花板矿棉板。
// 用 Canvas 生成而非外部图片，避免资源依赖与版权问题；颜色由外部调色板注入以适配浅色主题。
// 被依赖：scene-build-room / scene-build-racks。
import type { Texture } from 'three';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { DcimPalette } from './scene-types';

function hex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function canvas(size: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D 不可用，无法生成机房纹理');
  return { c, ctx };
}

function finish(c: HTMLCanvasElement, repeat: number): CanvasTexture {
  const t = new CanvasTexture(c);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** 防静电架空地板：600×600 方块 + 缝隙 + 四角螺丝孔 + 细微噪点 */
export function floorTexture(p: DcimPalette): Texture {
  const { c, ctx } = canvas(256);
  ctx.fillStyle = hex(p.floor);
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = hex(p.wall);
  ctx.lineWidth = 3;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.strokeStyle = hex(p.metal);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.35;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 64, 0);
    ctx.lineTo(i * 64, 256);
    ctx.moveTo(0, i * 64);
    ctx.lineTo(256, i * 64);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const [x, y] of [
    [10, 10],
    [246, 10],
    [10, 246],
    [246, 246]
  ]) {
    ctx.fillStyle = hex(p.metal);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return finish(c, 12);
}

/** 机柜网孔门：细密圆孔阵列 + 边框，贴在机柜正面形成通风门视觉 */
export function meshDoorTexture(p: DcimPalette): Texture {
  const { c, ctx } = canvas(128);
  ctx.fillStyle = hex(p.metal);
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = hex(p.background);
  ctx.globalAlpha = 0.85;
  for (let y = 6; y < 128; y += 9) {
    for (let x = 6; x < 128; x += 9) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return finish(c, 1);
}

/** 金属拉丝：竖向细纹，用于机柜侧板与配电柜，减弱纯色塑料感 */
export function brushedMetalTexture(p: DcimPalette): Texture {
  const { c, ctx } = canvas(128);
  ctx.fillStyle = hex(p.metal);
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = hex(p.wall);
  ctx.globalAlpha = 0.18;
  for (let x = 0; x < 128; x += 2) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finish(c, 1);
}

/** 天花板矿棉板：明龙骨分格 + 细微点纹 */
export function ceilingTexture(p: DcimPalette): Texture {
  const { c, ctx } = canvas(256);
  ctx.fillStyle = hex(p.background);
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = hex(p.wall);
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.fillStyle = hex(p.wall);
  ctx.globalAlpha = 0.25;
  for (let y = 12; y < 256; y += 18) {
    for (let x = 12; x < 256; x += 18) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.globalAlpha = 1;
  return finish(c, 8);
}
