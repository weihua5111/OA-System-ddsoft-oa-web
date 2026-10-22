/**
 * 20261022-chenweihua：Studio 的「跟随宿主应用深浅色」
 *
 * 背景（改造前的两个真问题）：
 *   1. Studio 自带 data-theme 体系（prefs store 的 resolvedTheme：light / dark / auto），
 *      其中 auto 只听 `window.matchMedia('(prefers-color-scheme: dark)')` —— 即只认操作系统偏好，
 *      **不认 OA 应用内的主题设置**。于是用户把 OA 主题设成暗色，Studio 仍然是白底。
 *   2. 更严重的是列表页（views/studio/index.vue）根本没订阅 matchMedia，
 *      systemDark 永远是初始值 false ⇒ 列表页连 auto 都恒为亮色。
 *
 * 改法：
 *   「宿主应用当前是不是暗色」直接取 OA 主题 store 的 darkMode ——
 *   它已经把「显式 light/dark」与「auto → 跟随操作系统」两条路径都算完了，
 *   还额外含登录页强制浅色（loginScene）。Studio 跟随它，等于「全应用外观一致」。
 *
 * 为什么不把订阅放在 prefs store 里：
 *   媒体查询订阅属于组件生命周期，放在 store 里没有卸载时机。
 *   这里改成 watch 一个已有的 computed（themeStore.darkMode），
 *   watch 由组件作用域托管，随页面卸载自动停止 —— 没有额外的清理代码。
 *
 * 语义边界（勿误读为「强制跟随」）：
 *   Studio 自己仍有独立的主题偏好（light / dark / auto，存在后台偏好里）。
 *   resolvedTheme 里 light/dark 优先级最高，只有选 auto 时才落到本 composable 提供的值。
 *   用户在 Studio 内显式选了 dark，即使 OA 是亮色，Studio 依然是暗色。
 */
import { watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useThemeStore } from '@/store/modules/theme';
import { usePrefsStore } from '../stores';

/**
 * 把宿主应用（OA 后台）的深浅色同步给 Studio 偏好 store。
 *
 * 必须在 setup 同步阶段调用（watch 随组件作用域卸载而自动停止）。
 * @returns 立即停止同步的函数；正常由组件卸载自动完成，这里只是便于测试与手动调用。
 */
export function useHostTheme() {
  const themeStore = useThemeStore();
  const prefs = usePrefsStore();
  const { darkMode } = storeToRefs(themeStore);

  // 先同步一次：首帧渲染前就要拿到正确的深浅色，
  // 否则会先按 light 渲染一帧再跳到 dark（闪一下）。
  prefs.setSystemDark(darkMode.value);

  return watch(darkMode, val => {
    prefs.setSystemDark(val);
  });
}
