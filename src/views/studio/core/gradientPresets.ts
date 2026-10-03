/**
 * 内置渐变预设 12 套（P2-T37-02 / §5.15）。
 * 纯数据；角度为 CSS linear-gradient 度数。20260923-chenweihua
 */

import type { GradientStop } from '../types/paint';

export interface GradientPreset {
  id: string;
  label: string;
  mode: 'linear' | 'radial';
  /** 线性角度；径向忽略 */
  angle: number;
  stops: GradientStop[];
}

function stops(pairs: [string, number][]): GradientStop[] {
  return pairs.map(([color, pos]) => ({ color, pos }));
}

/** 12 套：品牌 / 自然 / 霓虹 / 中性 */
export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: 'sunrise',
    label: '日出',
    mode: 'linear',
    angle: 90,
    stops: stops([
      ['#ff9a9e', 0],
      ['#fad0c4', 1]
    ])
  },
  {
    id: 'ocean',
    label: '海洋',
    mode: 'linear',
    angle: 135,
    stops: stops([
      ['#2193b0', 0],
      ['#6dd5ed', 1]
    ])
  },
  {
    id: 'forest',
    label: '森林',
    mode: 'linear',
    angle: 180,
    stops: stops([
      ['#134e5e', 0],
      ['#71b280', 1]
    ])
  },
  {
    id: 'lavender',
    label: '薰衣草',
    mode: 'linear',
    angle: 90,
    stops: stops([
      ['#a18cd1', 0],
      ['#fbc2eb', 1]
    ])
  },
  {
    id: 'ember',
    label: '余烬',
    mode: 'linear',
    angle: 45,
    stops: stops([
      ['#f12711', 0],
      ['#f5af19', 1]
    ])
  },
  {
    id: 'midnight',
    label: '午夜',
    mode: 'linear',
    angle: 180,
    stops: stops([
      ['#0f2027', 0],
      ['#203a43', 0.5],
      ['#2c5364', 1]
    ])
  },
  {
    id: 'peach',
    label: '蜜桃',
    mode: 'linear',
    angle: 90,
    stops: stops([
      ['#ffecd2', 0],
      ['#fcb69f', 1]
    ])
  },
  {
    id: 'aurora',
    label: '极光',
    mode: 'linear',
    angle: 120,
    stops: stops([
      ['#00c6ff', 0],
      ['#0072ff', 0.5],
      ['#7f00ff', 1]
    ])
  },
  {
    id: 'gold',
    label: '鎏金',
    mode: 'linear',
    angle: 90,
    stops: stops([
      ['#f6d365', 0],
      ['#fda085', 1]
    ])
  },
  {
    id: 'slate',
    label: '石板',
    mode: 'linear',
    angle: 180,
    stops: stops([
      ['#bdc3c7', 0],
      ['#2c3e50', 1]
    ])
  },
  {
    id: 'candy',
    label: '糖果',
    mode: 'radial',
    angle: 0,
    stops: stops([
      ['#ff9a9e', 0],
      ['#fecfef', 0.55],
      ['#fecfef', 1]
    ])
  },
  {
    id: 'ink',
    label: '墨晕',
    mode: 'radial',
    angle: 0,
    stops: stops([
      ['#434343', 0],
      ['#000000', 1]
    ])
  }
];
