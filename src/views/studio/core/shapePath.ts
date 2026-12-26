/**
 * 20260917-chenweihua
 * 白板参数化形状 → SVG path 字符串（移植自 miro-whiteboard 的 render.js shapePath）。
 *
 * 依赖：types/schema.ts（ComponentType，类型导入）
 * 被依赖：engine/dom/DomNode.vue（shape* 节点的几何渲染分支）
 * 约束：
 *   1. 纯函数，不引用 vue / store / DOM。放在 core/ 下与 geometry/paint 同层，
 *      便于单测直接驱动（geometry.spec.ts 同目录）。
 *   2. path 一律以「节点局部坐标」生成：原点 (0,0) 为节点左上角，
 *      宽高即 node.width / node.height。调用方负责把 viewBox 校准到节点尺寸，
 *      因此 shape 全部用 preserveAspectRatio="none" 跟随节点缩放。
 *   3. 只生成 path 的 d 属性字符串。填充与描边由调用方按 node.style 自行挂到
 *      SVG 的 fill / stroke 属性上 —— 形状渲染与外观分离，与 paint.ts 的分工一致。
 *   4. 与 miro 原算法保持同一套形态参数（比例系数 0.22 / 0.25 / 0.42 等），
 *      保证 1:1 还原白板观感，不做「自创比例」。默认形状（rect）返回 null，
 *      由调用方退回普通矩形渲染，避免包一层无意义的 path。
 */

import type { ComponentType } from '../types/schema';
import { ellipseArcPath } from './specific/geom';
import type { ArrowDirection } from './specific/read';

/** 需要走 SVG path 渲染的白板形状类型。shapeRect / shapeRound 由 CSS border-radius 处理 */
export const SHAPE_PATH_TYPES: ReadonlySet<ComponentType> = new Set<ComponentType>([
  'shapeEllipse',
  'shapeTriangle',
  'shapeDiamond',
  'shapeHexagon',
  'shapePentagon',
  'shapeStar',
  'shapeCross',
  'shapeArrow',
  'shapeTerminator',
  'shapeParallelogram',
  'shapeDocument',
  'shapeDatabase',
  'shapeCallout',
  'shapeCloud',
  'shapeCapsule',
  'shapeHeart'
]);

/** 是否为参数化形状（走 SVG path 渲染）。其余 shape*（rect/round）交给 CSS 圆角 */
export function isShapePathType(type: ComponentType): boolean {
  return SHAPE_PATH_TYPES.has(type);
}

/** 圆角矩形 path（k 控制圆角半径，按宽高较小边比例收缩，避免超界） */
function roundedRectPath(w: number, h: number, k: number): string {
  const r = clampRadius(Math.min(24, Math.min(w, h) / 3), k);
  return (
    `M${r} 0 H${w - r}` +
    ` Q${w} 0 ${w} ${r}` +
    ` V${h - r}` +
    ` Q${w} ${h} ${w - r} ${h}` +
    ` H${r}` +
    ` Q0 ${h} 0 ${h - r}` +
    ` V${r}` +
    ` Q0 0 ${r} 0 Z`
  );
}

/** 兜底 roundRect：k 系数仅在 r 不超界时缩放；0 时退化为直角矩形 */
function clampRadius(radius: number, _k: number): number {
  return Math.max(0, radius);
}

/**
 * 生成形状 path 的 d 字符串。
 *
 * @param type  白板形状类型（schema 的 shape* 系列）
 * @param w     节点宽（世界坐标 px）
 * @param h     节点高（世界坐标 px）
 * @param opts  可选：箭头方向等
 * @returns SVG path 的 d 字符串；不属于形状或无法参数化时返回 null
 */
export function shapePathD(
  type: ComponentType,
  w: number,
  h: number,
  opts?: {
    arrowDirection?: ArrowDirection;
    /** 椭圆弧参数；缺省整椭圆。20260924-chenweihua（D3.15） */
    ellipseArc?: { startAngle: number; endAngle: number; innerRatio: number };
  }
): string | null {
  if (w <= 0 || h <= 0) return null;

  switch (type) {
    case 'shapeEllipse': {
      const arc = opts?.ellipseArc;
      if (arc) return ellipseArcPath(w, h, arc.startAngle, arc.endAngle, arc.innerRatio);
      const rx = w / 2;
      const ry = h / 2;
      // 椭圆用两条半圆弧拼合，避免 SVG arc 的 flag 歧义
      return `M${rx} 0 A${rx} ${ry} 0 1 1 ${rx} ${h} A${rx} ${ry} 0 1 1 ${rx} 0 Z`;
    }
    case 'shapeTriangle':
      return `M${w / 2} 0 L${w} ${h} L0 ${h} Z`;
    case 'shapeDiamond':
      return `M${w / 2} 0 L${w} ${h / 2} L${w / 2} ${h} L0 ${h / 2} Z`;
    case 'shapeHexagon': {
      const d = Math.min(w * 0.25, 46);
      return `M${d} 0 H${w - d} L${w} ${h / 2} L${w - d} ${h} H${d} L0 ${h / 2} Z`;
    }
    case 'shapePentagon':
      return `M${w / 2} 0 L${w} ${round(h * 0.38)} L${round(w * 0.82)} ${h} L${round(w * 0.18)} ${h} L0 ${round(h * 0.38)} Z`;
    case 'shapeStar': {
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) / 2;
      const r2 = R * 0.42;
      const parts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r2 : R;
        const px = round(cx + Math.cos(a) * rr);
        const py = round(cy + Math.sin(a) * rr);
        parts.push(`${i === 0 ? 'M' : 'L'}${px} ${py}`);
      }
      return `${parts.join(' ')} Z`;
    }
    case 'shapeCross': {
      const t = Math.min(w, h) * 0.3;
      const cx = w / 2;
      const cy = h / 2;
      const hw = t / 2;
      return [
        `M${cx - hw} 0 H${cx + hw}`,
        `V${cy - hw}`,
        `H${w} V${cy + hw}`,
        `H${cx + hw} V${h}`,
        `H${cx - hw} V${cy + hw}`,
        `H0 V${cy - hw}`,
        `H${cx - hw} Z`
      ].join(' ');
    }
    case 'shapeArrow':
      return shapeArrowPath(w, h, opts?.arrowDirection ?? 'right');
    case 'shapeTerminator': {
      const r = Math.min(h / 2, 28);
      return (
        `M${r} 0 H${w - r}` +
        ` Q${w} 0 ${w} ${r} V${h - r}` +
        ` Q${w} ${h} ${w - r} ${h} H${r}` +
        ` Q0 ${h} 0 ${h - r} V${r}` +
        ` Q0 0 ${r} 0 Z`
      );
    }
    case 'shapeParallelogram': {
      const d = Math.min(w * 0.22, 40);
      return `M${d} 0 H${w} L${w - d} ${h} H0 Z`;
    }
    case 'shapeDocument': {
      const t = Math.min(h * 0.22, 26);
      return (
        `M0 0 H${w} V${round(h - t)}` +
        ` Q${round(w * 0.75)} ${h} ${round(w * 0.5)} ${round(h - t * 0.5)}` +
        ` Q${round(w * 0.25)} ${round(h - t * 1.5)} 0 ${round(h - t * 0.2)} Z`
      );
    }
    case 'shapeDatabase': {
      const t = Math.min(h * 0.2, 26);
      return (
        `M0 ${round(t)} Q${w / 2} ${round(-t * 0.35)} ${w} ${round(t)}` +
        ` V${round(h - t)}` +
        ` Q${w / 2} ${round(h + t * 0.45)} 0 ${round(h - t)} Z`
      );
    }
    case 'shapeCallout': {
      const t = Math.min(h * 0.28, 24);
      const box = roundedRectPath(w, h - t, 1);
      return `${box} M${round(w * 0.28)} ${round(h - t)} L${round(w * 0.38)} ${h} L${round(w * 0.48)} ${round(h - t)} Z`;
    }
    case 'shapeCapsule': {
      // 胶囊：两端半圆、中段直线，四个角各四分之一圆（r = 短边一半）。
      // 同一模板横竖通用：宽>高时弧度落在左右两端，高>宽时落在上下两端，
      // 视觉等价 Figma 的 capsule（两端正半圆）。圆角拆分后无弧线 sweep 歧义。
      const r = Math.min(w, h) / 2;
      return (
        `M0 ${round(r)}` +
        ` A${round(r)} ${round(r)} 0 0 1 ${round(r)} 0` +
        ` H${round(w - r)}` +
        ` A${round(r)} ${round(r)} 0 0 1 ${w} ${round(r)}` +
        ` V${round(h - r)}` +
        ` A${round(r)} ${round(r)} 0 0 1 ${round(w - r)} ${h}` +
        ` H${round(r)}` +
        ` A${round(r)} ${round(r)} 0 0 1 0 ${round(h - r)}` +
        ` Z`
      );
    }
    case 'shapeHeart': {
      // 心形：两段三次贝塞尔拼出左/右叶与底部尖点，左右关于中轴镜像。
      // 参考 miro 形状库的观感比例：叶顶在 0.22h、两叶凹口在 0.38h、底尖在 0.92h。
      // 纯 path 渲染，不依赖字体图标，缩放拉伸不变形。
      const cx = round(w / 2);
      const s = (x: number) => round(w * x);
      const t = (y: number) => round(h * y);
      return (
        `M${cx} ${t(0.92)}` +
        ` C${s(0.08)} ${t(0.7)} ${s(0.15)} ${t(0.22)} ${cx} ${t(0.38)}` +
        ` C${s(0.85)} ${t(0.22)} ${s(0.92)} ${t(0.7)} ${cx} ${t(0.92)} Z`
      );
    }
    case 'shapeCloud': {
      // miro 原作是六个整圆叠加（Path2D.arc），靠 nonzero 填充规则并成云朵。
      // SVG 等价做法：六个完整圆的子路径拼在一个 d 里，fill-rule 默认 nonzero，
      // 重叠区域全部填充，与 canvas 行为一致。每个圆用两段半圆弧闭合。
      const blobs = [
        { x: 0.22, y: 0.42, r: 0.2 },
        { x: 0.42, y: 0.28, r: 0.22 },
        { x: 0.64, y: 0.34, r: 0.19 },
        { x: 0.8, y: 0.55, r: 0.17 },
        { x: 0.55, y: 0.72, r: 0.21 },
        { x: 0.32, y: 0.68, r: 0.18 }
      ];
      const wmin = Math.min(w, h);
      return blobs
        .map(b => {
          const cx = round(w * b.x);
          const cy = round(h * b.y);
          const r = round(wmin * b.r);
          return `M${round(cx + r)} ${cy} A${r} ${r} 0 1 0 ${round(cx - r)} ${cy} A${r} ${r} 0 1 0 ${round(cx + r)} ${cy} Z`;
        })
        .join(' ');
    }
    default:
      return null;
  }
}

/** 箭头四向路径。横/竖各自用主轴尺寸定箭头头，避免旋转非正方盒变形。20260922-chenweihua */
function shapeArrowPath(w: number, h: number, dir: ArrowDirection): string {
  if (dir === 'left') {
    const hw = Math.min(h * 0.45, w * 0.4);
    return [
      `M${w} ${round(h / 2 - hw / 2)}`,
      `H${round(hw)} V0`,
      `L0 ${h / 2} L${round(hw)} ${h}`,
      `V${round(h / 2 + hw / 2)} H${w} Z`
    ].join(' ');
  }
  if (dir === 'up') {
    const hw = Math.min(w * 0.45, h * 0.4);
    return [
      `M${round(w / 2 - hw / 2)} ${h}`,
      `V${round(hw)} H0`,
      `L${w / 2} 0 L${w} ${round(hw)}`,
      `H${round(w / 2 + hw / 2)} V${h} Z`
    ].join(' ');
  }
  if (dir === 'down') {
    const hw = Math.min(w * 0.45, h * 0.4);
    return [
      `M${round(w / 2 - hw / 2)} 0`,
      `V${round(h - hw)} H0`,
      `L${w / 2} ${h} L${w} ${round(h - hw)}`,
      `H${round(w / 2 + hw / 2)} V0 Z`
    ].join(' ');
  }
  const hw = Math.min(h * 0.45, w * 0.4);
  return [
    `M0 ${round(h / 2 - hw / 2)}`,
    `H${round(w - hw)} V0`,
    `L${w} ${h / 2} L${round(w - hw)} ${h}`,
    `V${round(h / 2 + hw / 2)} H0 Z`
  ].join(' ');
}

/** 数值取整：坐标小数点太长会让 path 字符串膨胀，SVG 渲染也不承诺亚像素精度 */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
