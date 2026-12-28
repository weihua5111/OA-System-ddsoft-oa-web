/**
 * STUDIO-AI-04-WP1：内置页面骨架 block（布局 DSL 预设，不写入 templates/ 或 materials/）。
 *
 * 提供 PageShell / Header / Sidebar / Content / FilterBar / FormGrid / StatsRow / TwoColumn 等
 * 语义骨架，全部为纯 DSL 对象（可序列化），由 compileDsl 编译为 ComponentSchema；
 * 骨架只使用 Catalog 已有可生成组件类型（frame / card / tabs / text / button / input / select /
 * date / textarea / avatar 等），不依赖任何不存在或不可生成的组件类型。
 *
 * 20261227-chenweihua
 */

import type {
  DslCardNode,
  DslGridNode,
  DslLeafNode,
  DslNode,
  DslPaddingInput,
  DslPageNode,
  DslRowNode,
  DslSplitNode,
  DslStackNode,
  DslTabsNode
} from './types';

/** 文本叶子快捷构造 */
function textLeaf(text: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return {
    type: 'text',
    text,
    ...extra
  };
}

/** 按钮叶子快捷构造 */
function buttonLeaf(text: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return {
    type: 'button',
    text,
    ...extra
  };
}

/** 表单输入叶子快捷构造 */
function inputLeaf(label: string, placeholder: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return {
    type: 'input',
    props: { label, placeholder },
    ...extra
  };
}

/** 下拉选择叶子快捷构造 */
function selectLeaf(label: string, placeholder: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return {
    type: 'select',
    props: { label, placeholder },
    ...extra
  };
}

/** 日期选择叶子快捷构造 */
function dateLeaf(placeholder: string, extra: Partial<DslLeafNode> = {}): DslLeafNode {
  return {
    type: 'date',
    props: { placeholder },
    ...extra
  };
}

/** PageShell 选项 */
export interface PageShellOptions {
  children?: DslNode[];
  width?: number;
  height?: number;
  padding?: DslPaddingInput;
  gap?: number;
  background?: string;
  name?: string;
}

/**
 * PageShell：页面外壳骨架。
 * 默认 1440×900，纵向 autoLayout（交叉轴 stretch），内边距 24、子项间距 16，浅灰背景。
 */
export function PageShell(options: PageShellOptions = {}): DslPageNode {
  return {
    type: 'page',
    name: options.name ?? 'PageShell',
    width: options.width ?? 1440,
    height: options.height ?? 900,
    padding: options.padding ?? 24,
    gap: options.gap ?? 16,
    background: options.background ?? '#f5f7fa',
    children: options.children ?? []
  };
}

/** Header 选项 */
export interface HeaderOptions {
  title?: string;
  subtitle?: string;
  userName?: string;
  showAvatar?: boolean;
  actions?: DslNode[];
  name?: string;
}

/** Header：页头骨架（标题区 grow 填满 + 可选操作区按钮 + 用户头像/姓名） */
export function Header(options: HeaderOptions = {}): DslRowNode {
  const titleStack: DslStackNode = {
    type: 'stack',
    name: '标题区',
    grow: true,
    gap: 4,
    children: [
      textLeaf(options.title ?? '页面标题', {
        name: '页面标题',
        style: { fontSize: 20, fontWeight: 600, color: '#111827' }
      }),
      ...(options.subtitle
        ? [textLeaf(options.subtitle, { name: '页面副标题', style: { fontSize: 12, color: '#6b7280' } })]
        : [])
    ]
  };
  const children: DslNode[] = [titleStack, ...(options.actions ?? [])];
  if (options.showAvatar !== false) {
    const userName = options.userName ?? '张三';
    children.push({
      type: 'avatar',
      name: '用户头像',
      props: { text: userName.slice(0, 1) || '用' }
    });
    children.push(textLeaf(userName, { name: '用户名' }));
  }
  return {
    type: 'row',
    name: options.name ?? 'Header',
    gap: 12,
    cross: 'center',
    children
  };
}

/** Sidebar 选项 */
export interface SidebarOptions {
  title?: string;
  items?: string[];
  width?: number;
  children?: DslNode[];
  name?: string;
}

const DEFAULT_SIDEBAR_ITEMS = ['工作台', '审批中心', '报表中心', '系统设置'];

/** Sidebar：侧边导航骨架（固定宽卡片：标题 + 菜单项文本列表，或自定义 children） */
export function Sidebar(options: SidebarOptions = {}): DslStackNode {
  const items = options.items ?? DEFAULT_SIDEBAR_ITEMS;
  const children: DslNode[] =
    options.children ??
    items.map((item, index) => ({
      type: 'text' as const,
      text: item,
      name: `菜单-${item}`,
      height: 36,
      style: index === 0 ? { fontSize: 14, fontWeight: 600, color: '#2563eb' } : { fontSize: 14, color: '#374151' }
    }));
  return {
    type: 'stack',
    name: options.name ?? 'Sidebar',
    width: options.width ?? 220,
    padding: 16,
    gap: 8,
    background: '#ffffff',
    stroke: { color: '#e5e7eb', width: 1 },
    radius: 8,
    children: [
      textLeaf(options.title ?? '导航菜单', {
        name: '侧栏标题',
        style: { fontSize: 14, fontWeight: 600, color: '#111827' }
      }),
      ...children
    ]
  };
}

/** Content 选项 */
export interface ContentOptions {
  children?: DslNode[];
  gap?: number;
  padding?: DslPaddingInput;
  name?: string;
}

/** Content：主内容区骨架（grow 占满剩余宽度的纵向堆叠） */
export function Content(options: ContentOptions = {}): DslStackNode {
  return {
    type: 'stack',
    name: options.name ?? 'Content',
    grow: true,
    gap: options.gap ?? 16,
    padding: options.padding ?? 0,
    children: options.children ?? []
  };
}

/** FilterBar 选项 */
export interface FilterBarOptions {
  fields?: DslNode[];
  actions?: DslNode[];
  name?: string;
}

/** FilterBar：筛选栏骨架（白底圆角行：筛选字段 + 查询/重置按钮） */
export function FilterBar(options: FilterBarOptions = {}): DslRowNode {
  const fields: DslNode[] = options.fields ?? [
    inputLeaf('关键字', '请输入关键字', { width: 220 }),
    selectLeaf('状态', '请选择状态', { width: 180 }),
    dateLeaf('选择日期')
  ];
  const actions: DslNode[] = options.actions ?? [
    buttonLeaf('查询'),
    buttonLeaf('重置', { props: { text: '重置', tone: 'default', size: 'md' } })
  ];
  return {
    type: 'row',
    name: options.name ?? 'FilterBar',
    padding: 12,
    gap: 12,
    cross: 'center',
    background: '#ffffff',
    stroke: { color: '#e5e7eb', width: 1 },
    radius: 8,
    children: [...fields, ...actions]
  };
}

/** FormGrid 选项 */
export interface FormGridOptions {
  fields?: DslNode[];
  columns?: number;
  gap?: number;
  name?: string;
}

/** FormGrid：表单栅格骨架（默认 2 列，常用输入控件） */
export function FormGrid(options: FormGridOptions = {}): DslGridNode {
  const fields: DslNode[] = options.fields ?? [
    inputLeaf('姓名', '请输入姓名'),
    inputLeaf('手机号', '请输入手机号'),
    selectLeaf('部门', '请选择部门'),
    dateLeaf('选择日期'),
    { type: 'textarea', props: { label: '备注', placeholder: '请输入备注' }, height: 72 }
  ];
  return {
    type: 'grid',
    name: options.name ?? 'FormGrid',
    columns: options.columns ?? 2,
    gap: options.gap ?? 12,
    children: fields
  };
}

/** 统计卡数据项 */
export interface StatItem {
  label: string;
  value: string;
}

/** StatsRow 选项 */
export interface StatsRowOptions {
  items?: StatItem[];
  gap?: number;
  name?: string;
}

const DEFAULT_STATS: StatItem[] = [
  { label: '今日访问', value: '1,280' },
  { label: '待办事项', value: '12' },
  { label: '进行中项目', value: '8' },
  { label: '完成率', value: '96%' }
];

/** StatsRow：统计指标卡行（每项一个 grow 卡片，等宽填满） */
export function StatsRow(options: StatsRowOptions = {}): DslRowNode {
  const items = options.items ?? DEFAULT_STATS;
  const cards: DslNode[] = items.map(item => ({
    type: 'card',
    name: `统计卡-${item.label}`,
    grow: true,
    padding: 16,
    gap: 8,
    title: item.label,
    children: [
      textLeaf(item.value, {
        name: '指标值',
        style: { fontSize: 24, fontWeight: 600, color: '#111827' }
      }),
      textLeaf(item.label, {
        name: '指标名',
        style: { fontSize: 12, color: '#6b7280' }
      })
    ]
  }));
  return {
    type: 'row',
    name: options.name ?? 'StatsRow',
    gap: options.gap ?? 12,
    cross: 'stretch',
    children: cards
  };
}

/** TwoColumn 选项 */
export interface TwoColumnOptions {
  left?: DslNode;
  right?: DslNode;
  ratio?: number;
  gap?: number;
  name?: string;
}

/** TwoColumn：两栏骨架（左主内容按 ratio 固定，右栏 fill 占满剩余） */
export function TwoColumn(options: TwoColumnOptions = {}): DslSplitNode {
  const left: DslNode =
    options.left ??
    ({
      type: 'card',
      title: '主内容',
      children: [textLeaf('主内容区域')]
    } as DslCardNode);
  const right: DslNode =
    options.right ??
    ({
      type: 'card',
      title: '侧栏',
      children: [textLeaf('侧栏区域')]
    } as DslCardNode);
  return {
    type: 'split',
    name: options.name ?? 'TwoColumn',
    ratio: options.ratio ?? 0.65,
    gap: options.gap ?? 16,
    children: [left, right]
  };
}

/** TabsSection 选项（附加骨架：页签内容区） */
export interface TabsSectionOptions {
  items?: Array<Record<string, unknown>>;
  active?: number;
  children?: DslNode[];
  name?: string;
}

/** TabsSection：页签区骨架（tabs 容器 + 内容子节点） */
export function TabsSection(options: TabsSectionOptions = {}): DslTabsNode {
  return {
    type: 'tabs',
    name: options.name ?? 'TabsSection',
    items: options.items ?? [{ text: '页签一' }, { text: '页签二' }, { text: '页签三' }],
    active: options.active ?? 0,
    children: options.children ?? []
  };
}

/** 内置 block 名称清单 */
export const BUILTIN_BLOCK_NAMES = [
  'PageShell',
  'Header',
  'Sidebar',
  'Content',
  'FilterBar',
  'FormGrid',
  'StatsRow',
  'TwoColumn',
  'TabsSection'
] as const;

export type BuiltinBlockName = (typeof BUILTIN_BLOCK_NAMES)[number];

/** 内置 block 工厂表（按名称取用） */
export const BLOCK_FACTORIES: Record<BuiltinBlockName, (...args: never[]) => DslNode> = {
  PageShell: PageShell as unknown as (...args: never[]) => DslNode,
  Header: Header as unknown as (...args: never[]) => DslNode,
  Sidebar: Sidebar as unknown as (...args: never[]) => DslNode,
  Content: Content as unknown as (...args: never[]) => DslNode,
  FilterBar: FilterBar as unknown as (...args: never[]) => DslNode,
  FormGrid: FormGrid as unknown as (...args: never[]) => DslNode,
  StatsRow: StatsRow as unknown as (...args: never[]) => DslNode,
  TwoColumn: TwoColumn as unknown as (...args: never[]) => DslNode,
  TabsSection: TabsSection as unknown as (...args: never[]) => DslNode
};
