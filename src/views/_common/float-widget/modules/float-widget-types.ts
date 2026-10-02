/**
 * 悬浮组件配置 - 类型定义
 *
 * 一个 FloatWidgetConfig 代表一组浮动按钮，包含若干按钮项。
 * 通过 pageScope（生效页面）控制其在哪些页面显示。
 *
 * 设计原则（前端预研，后续会替换为后端 API）：
 * 1. 整组配置：以 position / movable / hideable 控制"主按钮组"的整体行为
 * 2. 内容项：dataSource=menu 时从菜单数据拉取项；dataSource=custom 时使用自定义项
 * 3. 每条数据项都包含 icon/text/url 三个字段，渲染为悬浮按钮
 */

export type FloatWidgetPosition = 'left-center' | 'right-center' | 'bottom-center';

export type FloatWidgetScopeMode = 'all' | 'specified';

export type FloatWidgetDataSourceType = 'menu' | 'custom';

export type FloatWidgetMenuTier = string; // 一套菜单的标识，如 'admin'

/** 一条悬浮按钮项（无论是菜单来源还是自定义，都最终归一为该结构） */
export interface FloatWidgetItem {
  /** 唯一 ID */
  id: string;
  /** 图标 URL 或 base64 文本（自定义来源）或 menuIcon（菜单来源时直接用菜单 icon） */
  icon: string;
  /** 文案 */
  text: string;
  /** 访问 URL */
  url: string;
  /** 来源类型（冗余存储，便于表格展示） */
  sourceType: FloatWidgetDataSourceType;
}

/** "生效页面" 配置 */
export interface FloatWidgetPageScope {
  /** 全部页面 / 指定页面 */
  mode: FloatWidgetScopeMode;
  /** 指定页面下生效的页面（自由输入的 URL，支持多条） */
  urls: string[];
  /** 指定菜单来源时对应的菜单套（与 /menu-admin/home 一致），如 'admin' */
  menuTier?: FloatWidgetMenuTier;
  /** 指定菜单来源时对应的节点菜单 id 列表 */
  menuNodeIds: (string | number)[];
}

/** 悬浮内容来源 - 自定义 */
export interface FloatWidgetCustomSource {
  type: 'custom';
  items: FloatWidgetItem[];
}

/** 悬浮内容来源 - 来自菜单（菜单数据通过 menu-admin API 实时取） */
export interface FloatWidgetMenuSource {
  type: 'menu';
  menuTier: FloatWidgetMenuTier;
  menuNodeIds: (string | number)[];
}

/** 悬浮内容来源的并集类型 */
export type FloatWidgetDataSource = FloatWidgetCustomSource | FloatWidgetMenuSource;

/** 单条悬浮组件配置 */
export interface FloatWidgetConfig {
  /** 本地唯一 ID（前端预研期间前端生成 uuid，后端会替换为自增 id） */
  id: string;
  /** 名称：用于在表格中识别；非必填，但建议设置（默认取首项 text 或 URL） */
  name: string;
  /** 是否启动：开启即在生效页面中渲染浮动按钮 */
  enabled: boolean;
  /** 是否可移动：开启时用户可拖动整个按钮组 */
  movable: boolean;
  /** 是否可隐藏：开启时显示一个"隐藏"按钮可临时关闭（不持久化） */
  hideable: boolean;
  /** 默认位置 */
  position: FloatWidgetPosition;
  /** 用户拖动后的自定义位置（随配置一并持久化到后端，刷新/换设备保持一致） */
  customPosition?: { top: string; left: string; right: string; bottom: string };
  /** 生效页面 */
  pageScope: FloatWidgetPageScope;
  /** 悬浮内容来源（菜单 / 自定义） */
  dataSource: FloatWidgetDataSource;
  /** 创建时间戳 */
  createdAt: number;
  /** 更新时间戳 */
  updatedAt: number;
}

/** 创建一条空白配置 */
export function createEmptyFloatWidgetConfig(): FloatWidgetConfig {
  const now = Date.now();
  return {
    id: `fw_${now}_${Math.floor(Math.random() * 100000)}`,
    name: '',
    enabled: true,
    movable: true,
    hideable: true,
    position: 'right-center',
    pageScope: {
      mode: 'all',
      urls: [],
      menuTier: '',
      menuNodeIds: []
    },
    dataSource: {
      type: 'custom',
      items: []
    },
    createdAt: now,
    updatedAt: now
  };
}

/** 位置枚举对应的样式枚举 */
export const POSITION_OPTIONS: { label: string; value: FloatWidgetPosition }[] = [
  { label: '左中', value: 'left-center' },
  { label: '右中', value: 'right-center' },
  { label: '下中', value: 'bottom-center' }
];

export const SCOPE_MODE_OPTIONS: { label: string; value: FloatWidgetScopeMode }[] = [
  { label: '全部页面', value: 'all' },
  { label: '指定页面', value: 'specified' }
];

export const DATA_SOURCE_TYPE_OPTIONS: { label: string; value: FloatWidgetDataSourceType }[] = [
  { label: '来自菜单', value: 'menu' },
  { label: '自定义', value: 'custom' }
];

/** 复制对象（深拷贝，剥除 ref/proxy） */
export function cloneConfig(config: FloatWidgetConfig): FloatWidgetConfig {
  return JSON.parse(JSON.stringify(config));
}
