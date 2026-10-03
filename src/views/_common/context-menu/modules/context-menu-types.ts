/**
 * 右键菜单配置 - 类型定义
 *
 * 一个 ContextMenuConfig 代表一组右键菜单项，包含若干按钮项。
 * 通过 pageScope（生效页面）控制其在哪些页面显示。
 *
 * 设计原则（前端预研，后续会替换为后端 API）：
 * 1. 整组配置：以 enabled 控制是否启用，movable 控制是否可拖动（浮动按钮遗留，右键模式不生效）
 * 2. 默认菜单：defaultMenu.enabled 时展示浏览器标准功能项（主页/刷新/前进/后退等）
 * 3. 内容项：dataSource=menu 时从菜单数据拉取项；dataSource=custom 时使用自定义项
 * 4. 每条数据项都包含 icon/text/url 三个字段，渲染为右键菜单按钮
 */
export type ContextMenuScopeMode = 'all' | 'specified';

export type ContextMenuDataSourceType = 'menu' | 'custom';

export type ContextMenuMenuTier = string; // 一套菜单的标识，如 'admin'

/** 默认菜单项功能键 */
export type DefaultMenuItemKey = 'home' | 'refresh' | 'forward' | 'back' | 'lock' | 'copy' | 'paste' | 'exit';

/** 一条右键菜单项（无论是菜单来源还是自定义，都最终归一为该结构） */
export interface ContextMenuItem {
  /** 唯一 ID */
  id: string;
  /** 图标 URL 或 base64 文本（自定义来源）或 menuIcon（菜单来源时直接用菜单 icon） */
  icon: string;
  /** 文案 */
  text: string;
  /** 访问 URL */
  url: string;
  /** 来源类型（冗余存储，便于表格展示） */
  sourceType: ContextMenuDataSourceType;
}

/** "生效页面" 配置 */
export interface ContextMenuPageScope {
  /** 全部页面 / 指定页面 */
  mode: ContextMenuScopeMode;
  /** 指定页面下生效的页面（自由输入的 URL，支持多条） */
  urls: string[];
  /** 指定菜单来源时对应的菜单套（与 /menu-admin/home 一致），如 'admin' */
  menuTier?: ContextMenuMenuTier;
  /** 指定菜单来源时对应的节点菜单 id 列表 */
  menuNodeIds: (string | number)[];
}

/** 右键内容来源 - 自定义 */
export interface ContextMenuCustomSource {
  type: 'custom';
  items: ContextMenuItem[];
}

/** 右键内容来源 - 来自菜单（菜单数据通过 menu-admin API 实时取） */
export interface ContextMenuMenuSource {
  type: 'menu';
  menuTier: ContextMenuMenuTier;
  menuNodeIds: (string | number)[];
}

/** 右键内容来源的并集类型 */
export type ContextMenuDataSource = ContextMenuCustomSource | ContextMenuMenuSource;

/** 默认菜单项（浏览器标准功能） */
export interface DefaultMenuItem {
  /** 功能键 */
  key: DefaultMenuItemKey;
  /** 菜单名称（可修改） */
  label: string;
  /** 是否启用该项 */
  enabled: boolean;
  /** 自定义图标（base64/URL，为空则使用默认 SVG 图标） */
  icon: string;
}

/** 默认菜单配置 */
export interface DefaultMenuConfig {
  /** 是否启动默认菜单 */
  enabled: boolean;
  /** 默认菜单项列表 */
  items: DefaultMenuItem[];
}

/** 单条右键菜单配置 */
export interface ContextMenuConfig {
  /** 本地唯一 ID（前端预研期间前端生成 uuid，后端会替换为自增 id） */
  id: string;
  /** 名称：用于在表格中识别；非必填，但建议设置（默认取首项 text 或 URL） */
  name: string;
  /** 是否启动：开启即在生效页面中渲染右键菜单（同时控制默认菜单是否展示） */
  enabled: boolean;
  /** 是否可移动（浮动按钮遗留字段，右键模式不生效，保留兼容） */
  movable: boolean;
  /** 默认菜单配置 */
  defaultMenu: DefaultMenuConfig;
  /** 生效页面 */
  pageScope: ContextMenuPageScope;
  /** 右键内容来源（菜单 / 自定义） */
  dataSource: ContextMenuDataSource;
  /** 创建时间戳 */
  createdAt: number;
  /** 更新时间戳 */
  updatedAt: number;
}

/** 默认菜单项的 SVG 图标（内联 SVG 字符串，用于未上传自定义图标时的渲染） */
export const DEFAULT_MENU_ICONS: Record<DefaultMenuItemKey, string> = {
  home: '<path d="M3 12l9-9 9 9"/><path d="M5 10v10h14V10"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  forward: '<polyline points="9 18 15 12 9 6"/>',
  back: '<polyline points="15 18 9 12 15 6"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  paste:
    '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  exit: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>'
};

/** 创建默认菜单项列表（8 项标准功能） */
export function createDefaultMenuItems(): DefaultMenuItem[] {
  return [
    { key: 'home', label: '主页', enabled: true, icon: '' },
    { key: 'refresh', label: '刷新', enabled: true, icon: '' },
    { key: 'forward', label: '前进', enabled: true, icon: '' },
    { key: 'back', label: '后退', enabled: true, icon: '' },
    { key: 'lock', label: '锁屏', enabled: true, icon: '' },
    { key: 'copy', label: '复制', enabled: true, icon: '' },
    { key: 'paste', label: '粘贴', enabled: true, icon: '' },
    { key: 'exit', label: '退出', enabled: true, icon: '' }
  ];
}

/** 创建一条空白配置 */
export function createEmptyContextMenuConfig(): ContextMenuConfig {
  const now = Date.now();
  return {
    id: `cm_${now}_${Math.floor(Math.random() * 100000)}`,
    name: '',
    enabled: true,
    movable: true,
    defaultMenu: {
      enabled: true,
      items: createDefaultMenuItems()
    },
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

export const SCOPE_MODE_OPTIONS: { label: string; value: ContextMenuScopeMode }[] = [
  { label: '全部页面', value: 'all' },
  { label: '指定页面', value: 'specified' }
];

export const DATA_SOURCE_TYPE_OPTIONS: { label: string; value: ContextMenuDataSourceType }[] = [
  { label: '来自菜单', value: 'menu' },
  { label: '自定义', value: 'custom' }
];

/** 复制对象（深拷贝，剥除 ref/proxy） */
export function cloneConfig(config: ContextMenuConfig): ContextMenuConfig {
  return JSON.parse(JSON.stringify(config));
}

/** 确保旧数据兼容：若 defaultMenu 字段缺失则补全 */
export function ensureDefaultMenu(cfg: ContextMenuConfig): ContextMenuConfig {
  if (!cfg.defaultMenu) {
    cfg.defaultMenu = { enabled: true, items: createDefaultMenuItems() };
  } else if (!cfg.defaultMenu.items || cfg.defaultMenu.items.length === 0) {
    cfg.defaultMenu.items = createDefaultMenuItems();
  }
  return cfg;
}
