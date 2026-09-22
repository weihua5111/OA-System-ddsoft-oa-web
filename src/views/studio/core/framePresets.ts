/**
 * 画板（Frame）预设尺寸库（文档 11 P1-T26-12 / §7.5 7.34）。
 * 分类：iPhone / Android / iPad / Desktop；「自定义」由 UI 单独一项，不进本表。
 * 20260922-chenweihua
 */

export type FramePresetCategory = 'iphone' | 'android' | 'ipad' | 'desktop';

export interface FrameSizePreset {
  id: string;
  category: FramePresetCategory;
  label: string;
  width: number;
  height: number;
}

/** 分类展示顺序与中文名 */
export const FRAME_PRESET_CATEGORY_ORDER: readonly FramePresetCategory[] = [
  'iphone',
  'android',
  'ipad',
  'desktop'
] as const;

export const FRAME_PRESET_CATEGORY_LABEL: Readonly<Record<FramePresetCategory, string>> = {
  iphone: 'iPhone',
  android: 'Android',
  ipad: 'iPad',
  desktop: 'Desktop'
};

/**
 * 常用设备逻辑分辨率（CSS px，竖屏为主）。
 * 数值对齐主流设计稿约定，便于与 Figma 设备框互换。
 */
export const FRAME_SIZE_PRESETS: readonly FrameSizePreset[] = [
  // —— iPhone ——
  { id: 'iphone-16-pro', category: 'iphone', label: 'iPhone 16 Pro', width: 402, height: 874 },
  { id: 'iphone-16', category: 'iphone', label: 'iPhone 16', width: 393, height: 852 },
  { id: 'iphone-14-pro-max', category: 'iphone', label: 'iPhone 14 Pro Max', width: 430, height: 932 },
  { id: 'iphone-se', category: 'iphone', label: 'iPhone SE', width: 375, height: 667 },
  // —— Android ——
  { id: 'android-compact', category: 'android', label: 'Android Compact', width: 360, height: 800 },
  { id: 'android-medium', category: 'android', label: 'Android Medium', width: 412, height: 915 },
  { id: 'pixel-7', category: 'android', label: 'Pixel 7', width: 412, height: 915 },
  // —— iPad ——
  { id: 'ipad-mini', category: 'ipad', label: 'iPad mini', width: 744, height: 1133 },
  { id: 'ipad-pro-11', category: 'ipad', label: 'iPad Pro 11"', width: 834, height: 1194 },
  { id: 'ipad-pro-129', category: 'ipad', label: 'iPad Pro 12.9"', width: 1024, height: 1366 },
  // —— Desktop ——
  { id: 'desktop-1440', category: 'desktop', label: 'Desktop', width: 1440, height: 1024 },
  { id: 'macbook-air', category: 'desktop', label: 'MacBook Air', width: 1280, height: 832 },
  { id: 'macbook-pro-14', category: 'desktop', label: 'MacBook Pro 14"', width: 1512, height: 982 },
  { id: 'hd-1920', category: 'desktop', label: '全高清 16:9', width: 1920, height: 1080 },
  { id: 'slide-16-9', category: 'desktop', label: '演示文稿 16:9', width: 1920, height: 1080 }
];

/** 画板边长合法范围（与画布同级，避免极端值拖垮世界层） */
export const MIN_FRAME_SIDE = 1;
export const MAX_FRAME_SIDE = 8192;

export function clampFrameSide(value: number): number {
  if (!Number.isFinite(value)) return MIN_FRAME_SIDE;
  return Math.min(MAX_FRAME_SIDE, Math.max(MIN_FRAME_SIDE, Math.round(value)));
}

/** 当前宽高是否命中某个预设（勾选 / select 回显） */
export function matchFramePreset(width: number, height: number): FrameSizePreset | null {
  const w = Math.round(width);
  const h = Math.round(height);
  return FRAME_SIZE_PRESETS.find(item => item.width === w && item.height === h) ?? null;
}

/** 按分类分组，供 optgroup / 分区列表使用（O(n)，n 为预设条数） */
export function groupFramePresetsByCategory(
  presets: readonly FrameSizePreset[] = FRAME_SIZE_PRESETS
): ReadonlyArray<{ category: FramePresetCategory; label: string; items: FrameSizePreset[] }> {
  const buckets = new Map<FramePresetCategory, FrameSizePreset[]>();
  for (const cat of FRAME_PRESET_CATEGORY_ORDER) {
    buckets.set(cat, []);
  }
  for (const preset of presets) {
    buckets.get(preset.category)?.push(preset);
  }
  return FRAME_PRESET_CATEGORY_ORDER.map(category => ({
    category,
    label: FRAME_PRESET_CATEGORY_LABEL[category],
    items: buckets.get(category) ?? []
  })).filter(group => group.items.length > 0);
}

/** 是否可作为「画板」应用设备预设（设计 Frame + 白板 frameBoard） */
export function isFramePresetTarget(type: string): boolean {
  return type === 'frame' || type === 'frameBoard';
}

/**
 * 下拉框回显值：全员同尺寸且命中预设 → preset.id；否则 `custom`。
 * 多选尺寸不一致时必须回「自定义」，避免只按首项误勾。20260922-chenweihua
 */
export function resolveFramePresetSelectValue(
  sizes: ReadonlyArray<{ width: number; height: number }>
): string {
  if (sizes.length === 0) return 'custom';
  const w = Math.round(sizes[0].width);
  const h = Math.round(sizes[0].height);
  if (!sizes.every(item => Math.round(item.width) === w && Math.round(item.height) === h)) {
    return 'custom';
  }
  return matchFramePreset(w, h)?.id ?? 'custom';
}

/**
 * 应用预设时是否改名：空名、等于类型名、或已是某预设标签时跟随设备名。
 * 避免覆盖用户手写名称。
 */
export function shouldRenameFrameForPreset(
  currentName: string | undefined,
  nodeType: string,
  presets: readonly FrameSizePreset[] = FRAME_SIZE_PRESETS
): boolean {
  const name = (currentName ?? '').trim();
  if (!name) return true;
  if (name === nodeType) return true;
  // 素材默认中文名，视为未自定义
  if (name === '画框' || name === '画板') return true;
  return presets.some(item => item.label === name);
}
