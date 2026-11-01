/**
 * 20261101-chenweihua
 * 办事平台（biz-affairsHall）配置类型与默认值。
 *
 * 事实源：`src/views/wecom/components/wecom-hall.vue` 的 `HallConfig`（该接口是组件内
 * `<script setup>` 的局部类型、不可 import，故在此按同一契约重写一份）。
 * 素材工厂（拖入画布的初值）与 Viewer / 设置面板共用本文件，
 * 避免「渲染用一套默认值、设置面板回显另一套」的漂移。
 *
 * ⚠️ 默认值只写 `type`：大厅未配置的字段由 wecom-hall 自己回退到文案/多语言默认值
 * （如 `$t('wecom.hallWelcome')`）。若在这里写死中文默认，会把多语言与默认样式覆盖掉。
 */
import type { BusinessComponentConfig } from './index';

/** 顶部通栏右侧链接 */
export interface AffairsHallHeaderLink {
  name: string;
  url: string;
}

/** 内容区一行区块（kind=app 应用区 / kind=info 资讯区） */
export interface AffairsHallContentRow {
  kind: 'app' | 'info';
  title: string;
  /** 绑定的应用 ID */
  app?: string;
  /** 绑定的通知公告栏目 ID */
  column?: string;
  /** 「更多」跳转地址 */
  moreUrl?: string;
  /** 卡片样式（正方形 / 长方形 / 卡片） */
  style?: string;
  repeatable?: boolean;
  /** tab 分组标签 */
  label?: string;
  appPlaceholder?: string;
  columnPlaceholder?: string;
  titlePlaceholder?: string;
}

export interface AffairsHallConfig extends BusinessComponentConfig {
  type: 'affairsHall';
  /** 顶部通栏欢迎语 */
  welcomeText?: string;
  /** 政府头部系统名称 */
  systemName?: string;
  /** 政府头部系统副标题 */
  systemSubtitle?: string;
  /** 主题色（写入 --hall-primary） */
  themeColor?: string;
  /** Logo 图片地址（为空时用 🏛️ 兜底） */
  logoUrl?: string;
  /** 顶部导航绑定的菜单管理 ID */
  menuBinding?: string;
  /** 是否显示数据统计看板 */
  dynamicData?: boolean;
  /** Banner 绑定的轮播图 ID */
  bannerCarousel?: string;
  /** Banner 右侧绑定的应用 ID */
  bannerApp?: string;
  /** Banner 右侧绑定的通知公告栏目 ID */
  bannerNoticeColumn?: string;
  /** 顶部通栏链接（为空时用默认 5 个链接） */
  headerLinks?: AffairsHallHeaderLink[];
  /** 内容区 5 个区块的配置（按顺序覆盖默认区块） */
  contentRows?: AffairsHallContentRow[];
}

/** 拖入画布的初始配置：其余字段一律交给大厅自身兜底 */
export const DEFAULT_AFFAIRS_HALL_CONFIG: AffairsHallConfig = {
  type: 'affairsHall',
  dynamicData: true
};
