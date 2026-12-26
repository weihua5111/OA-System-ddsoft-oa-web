import { addAPIProvider, addCollection } from '@iconify/vue';
import { bumpIconifyBundleVersion } from '@/utils/iconify-bundle';
import localIconBundle from '@/assets/iconify/local-icon-bundle.json';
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
// 2) 已知缺口：候选集里的 ph / ri / bi / heroicons 四套没有对应的
//    @iconify-json 包，扫不出数据也不进离线包，内网下这几套仍显示不出来。
//
// 20261214-性能优化：离线包拆成两份（见 scripts/gen-local-icons.mjs）
//   - local-icon-bundle.json      源码里真实引用到的图标（约 1.5k 个 / 474KB），启动同步注册；
//   - local-icon-candidates.json  只在「菜单管理图标选择器」候选清单里出现的图标
//     （约 3.5k 个 / 1.16MB），改为 ensureIconifyCandidates() 按需异步注册。
// 拆分前这两份是同一个 1.6MB 的包，**每个入口**（含只读预览深链、登录页）首屏都要背它。
// 核心包仍然同步一次性注册 —— 这是硬约束：addCollection 不会唤醒已经渲染过空白的组件，
// 首帧就要用到的图标必须在挂载前到位。
// 候选包异步注册后，由 bumpIconifyBundleVersion() 触发 SvgIcon 整体重渲染补齐（见 src/utils/iconify-bundle.ts），
// 因此「用户从选择器里挑了一个只存在于候选清单的图标并配到菜单上」这种场景不会退回空白。
// 菜单/路由图标有新增时执行 `pnpm gen:icons` 重新生成。

/** 候选包注册 Promise（幂等，失败后可重试） */
let candidatesReady: Promise<void> | null = null;

/** Setup the local icon bundle (offline, no network) */
function setupLocalIconBundle() {
  for (const collection of localIconBundle) {
    // addCollection 幂等：同名 prefix 重复注册以最新数据为准。
    // JSON 导入的 icons 字面量含可选 undefined 键，与 IconifyJSON 索引签名不直接重叠，经 unknown 断言。
    addCollection(collection as unknown as Parameters<typeof addCollection>[0]);
  }
}

/**
 * 按需注册「图标选择器候选包」。
 *
 * 调用方：
 *   1) MenuIconUploader —— 渲染候选网格之前必须 await，否则候选图标一片空白；
 *   2) 主应用 mount 之后的空闲窗口 —— 覆盖「菜单图标是用选择器挑的」这种首帧不在核心包里的情况
 *      （只读预览深链不会调用，它没有菜单也没有选择器）。
 *
 * 幂等：并发调用共用同一个 Promise；加载失败会清空缓存，允许下次重试。
 */
export function ensureIconifyCandidates(): Promise<void> {
  if (candidatesReady) return candidatesReady;

  candidatesReady = import('@/assets/iconify/local-icon-candidates.json')
    .then(mod => {
      const list = (mod.default ?? mod) as unknown as Parameters<typeof addCollection>[0][];
      for (const collection of list) {
        addCollection(collection);
      }
      // 通知已挂载的 SvgIcon 重渲染：addCollection 不会唤醒已经渲染成空白的组件
      bumpIconifyBundleVersion();
    })
    .catch(e => {
      candidatesReady = null;
      console.warn('[iconify] 候选图标包加载失败，仅影响图标选择器候选与非常规菜单图标:', e);
    });

  return candidatesReady;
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
