/**
 * 20260914-chenweihua-布局容器区域背景 → CSS（对齐主题 backgroundStyle）
 */
import type { CSSProperties } from 'vue';
import type { LayoutRegionBackground } from '@/views/design/types/businessContainer';

export function toLayoutBgStyle(bg?: LayoutRegionBackground | null): CSSProperties {
  if (!bg || bg.type === 'none') return {};
  if (bg.type === 'color') {
    return { background: bg.color || '#ffffff' };
  }
  if (bg.type === 'gradient') {
    return { background: bg.gradient || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' };
  }
  if (bg.type === 'image') {
    const url = (bg.image || '').trim();
    if (!url) return {};
    return {
      backgroundImage: `url(${url})`,
      backgroundRepeat: bg.repeat || 'no-repeat',
      backgroundSize: bg.size || 'cover',
      backgroundPosition: bg.position || 'center'
    };
  }
  return {};
}

/**
 * 20260914-chenweihua-区域背景 → CSS 变量（配合 !important，避免被 el-header/透明规则盖住）
 */
export function toLayoutBgCssVars(bg?: LayoutRegionBackground | null): Record<string, string> {
  if (!bg || bg.type === 'none') {
    return { '--lc-region-bg': 'transparent' };
  }
  if (bg.type === 'color') {
    return { '--lc-region-bg': bg.color || '#ffffff' };
  }
  if (bg.type === 'gradient') {
    return {
      '--lc-region-bg': bg.gradient || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    };
  }
  if (bg.type === 'image') {
    const url = (bg.image || '').trim();
    if (!url) return { '--lc-region-bg': 'transparent' };
    const repeat = bg.repeat || 'no-repeat';
    const size = bg.size || 'cover';
    const position = bg.position || 'center';
    return {
      '--lc-region-bg': `url(${url}) ${position} / ${size} ${repeat}`
    };
  }
  return { '--lc-region-bg': 'transparent' };
}

/** 合并区域背景缺省字段，兼容旧持久化数据 */
export function mergeLayoutRegionBackground(
  base: LayoutRegionBackground,
  patch?: Partial<LayoutRegionBackground> | null
): LayoutRegionBackground {
  return { ...base, ...(patch || {}) };
}
