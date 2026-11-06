/**
 * 20261101-chenweihua
 * 综合应用（biz-appsHub）配置类型与默认值。
 *
 * 事实源：`src/views/wecom/components/wecom-apps.vue`（/wecom 的【应用】模块）。
 * 20261106-chenweihua（T6）：wecom-apps.vue 已改接真实接口（sys/appClassify），不再依赖演示数据。
 * 没有任何页面级配置项，所以这里只保留 `type`：拖进画布即渲染真实模块。
 *
 * ⚠️ 将来若给它加设置项，务必在这里补字段并在 ConfigBlock 里回显，
 * 不要直接往 Viewer 里塞写死的常量 —— 素材初值 / Viewer / 设置面板必须共用本文件。
 */
import type { BusinessComponentConfig } from './index';

export interface AppsHubConfig extends BusinessComponentConfig {
  /** 组件类型标识（与 material.type、viewerRegistry 键、biz- 前缀的 ComponentType 三处一致） */
  type: 'appsHub';
}

/** 拖入画布的初始配置 */
export const DEFAULT_APPS_HUB_CONFIG: AppsHubConfig = {
  type: 'appsHub'
};
