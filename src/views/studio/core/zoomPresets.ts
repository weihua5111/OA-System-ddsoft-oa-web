/**
 * 缩放预设（底栏，对齐 Figma 常用档）。
 * 20260918-chenweihua
 */

export interface ZoomPreset {
  id: string;
  label: string;
  /** 百分比；null 表示动作项（适应画布 / 缩放到选区） */
  percent: number | null;
  action?: 'fit-canvas' | 'fit-selection' | 'zoom-in' | 'zoom-out';
}

export const ZOOM_MENU_ITEMS: readonly ZoomPreset[] = [
  { id: 'in', label: '放大', percent: null, action: 'zoom-in' },
  { id: 'out', label: '缩小', percent: null, action: 'zoom-out' },
  { id: '50', label: '50%', percent: 50 },
  { id: '100', label: '100%', percent: 100 },
  { id: '200', label: '200%', percent: 200 },
  { id: 'fit-canvas', label: '适应画布', percent: null, action: 'fit-canvas' },
  // 文案与快捷键总览 / 命令面板 / 右键菜单统一为「缩放到选区」，
  // 同一动作在四个入口叫两个名字最容易让人以为功能不同。20261002-chenweihua
  { id: 'fit-selection', label: '缩放到选区', percent: null, action: 'fit-selection' }
];
