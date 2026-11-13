// @unocss-include
import { getRgb } from '@sa/color';
import { DARK_CLASS } from '@/constants/app';
import { localStg } from '@/utils/storage';
import { toggleHtmlClass } from '@/utils/common';
import { $t } from '@/locales';

/**
 * 20260410-前端优化-重构 Loading 机制
 * 说明：HTML 中已内嵌 loading 插件，setupLoading() 只负责主体颜色覆盖和暗黑模式切换
 *       移除 CSS 导入，由 index.html 直接管理 loading 样式
 */

/** 主题颜色变量 */
function getThemeColorVars() {
  const themeColor = localStg.get('themeColor') || '#2080f0';
  const darkMode = localStg.get('darkMode') || false;
  const { r, g, b } = getRgb(themeColor);

  return { themeColor, darkMode, rgb: `${r} ${g} ${b}` };
}

/** 应用基础主题样式到 HTML */
export function setupLoading() {
  // 20261022-chenweihua：登录界面一律浅色，首屏骨架屏不能闪一下深色再切回来。
  // App.vue 挂载后才会设置 loginScene，这里提前读一次路由把骨架屏的深浅定对。
  const isLoginPage = window.location.hash.includes('/login') || window.location.pathname.includes('/login');
  if (isLoginPage) {
    return;
  }
  // 应用暗黑 class
  const { darkMode } = getThemeColorVars();
  if (darkMode) {
    toggleHtmlClass(DARK_CLASS).add();
  }
}

/**
 * 20261112-chenweihua：移除首屏骨架层（渐隐 250ms）。
 * 骨架层已独立于 #app（见 index.html），app.mount 不必再等它消失，
 * 因此不再返回 Promise：调用方 fire-and-forget，挂载与渐隐并行。
 */
export function removeLoading(): void {
  const loadingEl = document.getElementById('app-loading');
  if (!loadingEl) return;

  loadingEl.style.opacity = '0';
  loadingEl.style.transition = 'opacity 0.25s ease';

  const cleanup = () => {
    loadingEl.remove();
  };

  // 子元素的 transitionend 会冒泡上来，只认骨架层自身的过渡结束
  const onTransitionEnd = (event: TransitionEvent) => {
    if (event.target !== loadingEl) return;
    loadingEl.removeEventListener('transitionend', onTransitionEnd);
    cleanup();
  };
  loadingEl.addEventListener('transitionend', onTransitionEnd);

  // 300ms 兜底：transition 未触发（如 prefers-reduced-motion）时也能移除
  window.setTimeout(cleanup, 300);
}
