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
 * 20260410-前端优化-移除 Loading 插件（带渐变动画）
 * 调用时机：setupApp 初始化完成后，app.mount() 之前
 * @returns Promise - 动画完成后再 resolve，300ms 安全保障（CSS transition 250ms，足够覆盖）
 */
export function removeLoading(): Promise<void> {
  const appEl = document.getElementById('app');
  const loadingEl = appEl?.querySelector<HTMLElement>('#app-loading');

  if (!loadingEl) return Promise.resolve();

  return new Promise<void>(resolve => {
    // 触发渐隐
    loadingEl.style.opacity = '0';
    loadingEl.style.transition = 'opacity 0.25s ease';

    const cleanup = () => {
      loadingEl.remove();
      // 清理临时样式属性
      loadingEl.style.opacity = '';
      loadingEl.style.transition = '';
      resolve();
    };

    // 动画结束后移出 DOM
    loadingEl.addEventListener('transitionend', cleanup, { once: true });

    // 安全保障，300ms 后强制完成（CSS transition 250ms，足够覆盖）
    setTimeout(cleanup, 300);
  });
}
