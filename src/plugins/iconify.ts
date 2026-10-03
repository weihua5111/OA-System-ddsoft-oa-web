import { addAPIProvider, addCollection } from '@iconify/vue';
// 20260822-性能优化-菜单/路由图标本地化：
// 项目里菜单与路由图标名来自配置数据，原先由 @iconify/vue 在运行时逐批请求
// /iconify-api（公网 Iconify API）拉取，实测每批 0.6~3.2 秒，登录后图标迟迟
// 不显示且逐批触发重渲染，是界面卡顿的重要原因。
// 现通过 scripts/gen-local-icons.mjs 扫描源码 + 实测运行时用到的图标，
// 从 @iconify-json 生成精简离线包（812 个图标，约 294KB，gzip 后更小），
// 启动时一次性注册 → 这些图标即时渲染、零网络请求。
// 图标包中不存在的新配置图标仍走下方 API provider 远程兜底。
// 菜单/路由图标有新增时执行 `pnpm gen:icons` 重新生成。
import localIconBundle from '@/assets/iconify/local-icon-bundle.json';

/** Setup the local icon bundle (offline, no network) */
function setupLocalIconBundle() {
  for (const collection of localIconBundle) {
    // addCollection 幂等：同名 prefix 重复注册以最新数据为准
    addCollection(collection as Parameters<typeof addCollection>[0]);
  }
}

/** Setup the iconify offline */
export function setupIconifyOffline() {
  // 优先注册本地图标包（同步、无网络）
  setupLocalIconBundle();

  const { VITE_ICONIFY_URL } = import.meta.env;

  if (VITE_ICONIFY_URL) {
    addAPIProvider('', { resources: [VITE_ICONIFY_URL] });
  } else {
    // 默认使用本地代理的 Iconify API（解决 api.unisvg.com 国内无法访问的问题）
    addAPIProvider('', {
      resources: [`${window.location.origin}/iconify-api`]
    });
  }
}
