import { addAPIProvider, addCollection } from '@iconify/vue';
// 20260822-性能优化-菜单/路由图标本地化：
// 项目里菜单与路由图标名来自配置数据，原先由 @iconify/vue 在运行时逐批请求
// /iconify-api（公网 Iconify API）拉取，实测每批 0.6~3.2 秒，登录后图标迟迟
// 不显示且逐批触发重渲染，是界面卡顿的重要原因。
// 现通过 scripts/gen-local-icons.mjs 扫描源码 + 实测运行时用到的图标，
// 从 @iconify-json 生成精简离线包，启动时一次性注册 → 这些图标即时渲染、零网络请求。
// 图标包中不存在的新配置图标仍走下方 API provider 远程兜底。
//
// 20261030-chenweihua：
// 1) 菜单里 RuoYi 风格的裸名（不含集合前缀）不再依赖本文件，改由 svg-icon.vue
//    映射到 src/assets/svg-icon 的本地雪碧图；本文件只负责标准「集合:图标」名。
// 2) 重新执行 pnpm gen:icons 后离线包覆盖到 5000+ 图标（约 1.6MB，gzip 约 370KB），
//    体积明显变大是因为菜单管理图标选择器的候选集（iconify-icons-data.ts）也被
//    扫进来了。这是内网/离线部署能「配置什么图标就显示什么图标」的代价，
//    且必须在此处一次性同步注册：@iconify/vue 的 addCollection 不会唤醒已经
//    渲染过空白的组件（见 iconify.mjs 中 addCollection 未触发 loadedNewIcons），
//    所以不能改成登录后再懒加载，否则先渲染出来的菜单图标会永久空白。
// 3) 已知缺口：候选集里的 ph / ri / bi / heroicons 四套没有对应的
//    @iconify-json 包，扫不出数据也不进离线包，内网下这几套仍显示不出来。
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
