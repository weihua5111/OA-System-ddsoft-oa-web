/**
 * useGlassTheme — 玻璃拟态主题 Hook
 *
 * 功能：
 * 1. 检测浏览器对 backdrop-filter 的支持（含 -webkit- 前缀兼容）
 * 2. 不支持时自动降级为半透明纯色背景（保留视觉层次）
 * 3. 提供 glassStyle 计算属性，直接绑定到组件 :style
 * 4. 提供 glassClass 计算属性，用于 CSS 类名切换
 *
 * 兼容性：
 * - Chrome 76+ / Firefox 103+ / Safari 9+（-webkit-backdrop-filter）
 * - 不支持时降级为 rgba 纯色，不影响内容可读性
 *
 * 20260831-陈伟华-初始版本
 */
import { computed, type CSSProperties } from 'vue';

/** 玻璃模糊度，默认 12px */
const GLASS_BLUR = 12;

/**
 * 检测浏览器是否支持 backdrop-filter（含 -webkit- 前缀）
 * 使用一次性检测，避免反复查询
 */
function detectBackdropFilterSupport(): boolean {
  if (typeof window === 'undefined' || typeof CSS === 'undefined') return false;

  // 优先用 CSS.supports 检测标准属性
  try {
    if (CSS.supports('backdrop-filter', 'blur(1px)')) return true;
  } catch {
    // 忽略异常，继续检测前缀版本
  }

  // 降级检测 -webkit- 前缀（Safari 9-14）
  try {
    if (CSS.supports('-webkit-backdrop-filter', 'blur(1px)')) return true;
  } catch {
    // 忽略
  }

  return false;
}

/** 模块级单例：只在首次加载时检测一次 */
const isBackdropSupported = detectBackdropFilterSupport();

/**
 * 玻璃拟态主题 Hook
 *
 * @param isDark 是否暗色模式（影响降级时的背景色）
 * @returns glassStyle - 直接绑定到组件 :style 的响应式样式对象
 *          glassClass - CSS 类名（glass-supported / glass-fallback）
 *          isSupported - 是否支持 backdrop-filter
 */
export function useGlassTheme(isDark = false) {
  /** 玻璃毛玻璃效果样式（支持 backdrop-filter 时） */
  const glassSupportedStyle = computed<CSSProperties>(() => ({
    backdropFilter: `blur(${GLASS_BLUR}px)`,
    WebkitBackdropFilter: `blur(${GLASS_BLUR}px)`,
    background: isDark ? 'rgba(30, 41, 59, 0.55)' : 'rgba(255, 255, 255, 0.65)',
    border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.2)'}`,
    boxShadow: '0 8px 32px rgba(31, 38, 135, 0.15)'
  }));

  /** 降级样式（不支持 backdrop-filter 时，用半透明纯色替代） */
  const glassFallbackStyle = computed<CSSProperties>(() => ({
    background: isDark ? 'rgba(30, 41, 59, 0.88)' : 'rgba(255, 255, 255, 0.88)',
    border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.1)'
  }));

  /** 最终样式：支持毛玻璃时用玻璃效果，否则降级 */
  const glassStyle = computed(() => (isBackdropSupported ? glassSupportedStyle.value : glassFallbackStyle.value));

  /** CSS 类名，方便在 scoped style 中做额外样式控制 */
  const glassClass = computed(() => (isBackdropSupported ? 'glass-supported' : 'glass-fallback'));

  return {
    glassStyle,
    glassClass,
    isSupported: isBackdropSupported
  };
}
