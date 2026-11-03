/**
 * 预览轻量构建专用的 theme store 替身（vite.config.preview.mts 用 alias 替换
 * '@/store/modules/theme'）。主应用构建不会命中本文件。
 *
 * 【为什么替换】
 * 真 theme store 静态引 useAuthStore → auth store → @/service/api 全站 barrel →
 * router → 156KB 路由表 + 483 条视图 import。预览页只需要它一个 darkMode
 * （useHostTheme 同步深浅色），不值得把全站骨架拖进对外分享页的首屏。
 *
 * 【语义】
 * 真 store 的 darkMode = 「显式主题模式」优先、auto 时跟随操作系统。
 * 替身没有后端用户设置可读（匿名访客没有登录态），退化为纯 matchMedia ——
 * 与 Studio 自身 prefs（auto|light|dark，走 studio 偏好接口）叠加后，
 * 用户显式选过 light/dark 的仍以 Studio 偏好为准，只有 auto 才落到这里。
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export const useThemeStore = defineStore('theme-store', () => {
  const mq =
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const systemDark = ref(mq?.matches ?? false);
  if (mq) {
    const onChange = (e: MediaQueryListEvent) => {
      systemDark.value = e.matches;
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
  }

  const darkMode = computed(() => systemDark.value);

  return { darkMode, themeScheme: ref<'light' | 'dark' | 'auto'>('auto') };
});
