/**
 * 20261101-chenweihua
 * 综合应用（biz-appsHub）配置类型与默认值。
 *
 * 事实源：`src/views/wecom/components/wecom-apps.vue`（/wecom 的【应用】模块）。
 * 20261106-chenweihua（T6）：wecom-apps.vue 已改接真实接口（sys/appClassify），不再依赖演示数据。
 *
 * 20261214-chenweihua：Viewer 改传 use-app-admin-source，画布默认数据与 /wecom/apps-standalone
 * 完全同源（分类树 /sys/appAdminClassify/getTree + 应用 /sys/form/app/list + appGroup 归组）；
 * 并按用户要求补两项绑定：后台轮播图（顶部宣传图）与 /app-admin 的应用分类（只显示所选分类下的应用）。
 * 两者都不设默认值 = 不绑定，素材维持独立页原有表现。
 *
 * 20261216-chenweihua：按用户要求再加两个显隐开关（showBanners / showAppsHeader），
 * 分别控制素材顶部的宣传图区与「分类标题」顶部栏是否渲染；默认显示，缺字段按 true 处理。
 */
import type { BusinessComponentConfig } from './index';

export interface AppsHubConfig extends BusinessComponentConfig {
  /** 组件类型标识（与 material.type、viewerRegistry 键、biz- 前缀的 ComponentType 三处一致） */
  type: 'appsHub';
  /** 绑定的后台轮播图 id；null / 缺省 = 顶部宣传图用内置 4 张办公场景图 */
  bannerCarouselId?: string | number | null;
  /**
   * 绑定轮播图的图片地址，由设置面板调 fetchCarouselById 取好后写回，Viewer 只读、不再请求接口。
   * 存地址而不是只存 id 的原因同本目录其它素材：设计器要支持离线导出与快照回放，取数必须留在面板侧。
   */
  bannerImages?: string[];
  /**
   * 选定的应用分类 id（/app-admin 独立表 sys_app_admin_classify）。
   * 后端雪花 ID 经 ToStringSerializer 出来，必须按字符串存，Number() 会丢精度导致归组匹配不上。
   * 空 = 按分类表单「应用页面显示」开关取全部分类（即 /wecom/apps-standalone 的口径）。
   */
  appCategoryIds?: string[];
  /**
   * 20261216-chenweihua：是否显示顶部宣传图区（wecom-apps.vue 的 `.apps-banners`）。
   * 只有显式存了 false 才隐藏 —— 存量文档没有这个键，读值一律 `?? true` 兜底，
   * 否则改版前拖入的节点打开设置就凭空少了 4 张图。
   */
  showBanners?: boolean;
  /**
   * 20261216-chenweihua：是否显示顶部栏（wecom-apps.vue 的 `.apps-header`，
   * 即「全部应用 + 分类标签 + 应用数 + 搜索框」那一行，用户口径叫「分类标题」）。
   * 兜底规则同上。
   */
  showAppsHeader?: boolean;
}

/** 拖入画布的初始配置 */
export const DEFAULT_APPS_HUB_CONFIG: AppsHubConfig = {
  type: 'appsHub',
  bannerCarouselId: null,
  bannerImages: [],
  appCategoryIds: [],
  // 20261216-chenweihua：两个显隐开关默认开，与独立页 /wecom/apps-standalone 表现一致
  showBanners: true,
  showAppsHeader: true
};
