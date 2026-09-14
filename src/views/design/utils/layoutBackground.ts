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

/** 合并区域背景缺省字段，兼容旧持久化数据 */
export function mergeLayoutRegionBackground(
  base: LayoutRegionBackground,
  patch?: Partial<LayoutRegionBackground> | null
): LayoutRegionBackground {
  return { ...base, ...(patch || {}) };
}
