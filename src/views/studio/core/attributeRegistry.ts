/**
 * 属性分组注册表：由选中对象的「能力」推导右面板该显示哪些分组。
 *
 * 意图：
 *   文档 10 §4.3 要求 `core/attributeRegistry.ts` 是分组可见性的唯一真源，
 *   面板壳按 `sectionsForSelection` 的返回值渲染，不再散落类型/形态判断。
 *   本表的分组 id 与 `components/panels/` 下的面板一一对应；
 *   每个分组声明触发能力（并集语义），`sectionsForSelection` 据此过滤。
 *
 *   恒显口径（20260922 对齐现状，避免回归）：
 *   - `style` / `autoLayout` / `constraint` 的外壳在现状实现里对任何选中对象都渲染
 *     （autoLayout 有开关行、constraint 无父时呈禁用态、style 恒在外观），
 *     故注册表标为空能力（永远显示），面板内部再按自身状态细粒度显隐。
 *   - `inspector` 的 componentized 是运行时能力（选中对象是否挂在组件定义上），
 *     静态类型映射表达不了，面板内部已有 `view.empty` 兜底，外壳按恒显渲染。
 *   - `specific`（组件属性）与 `text`/`connector`/`table` 由能力驱动，
 *     `specific` 恒显但内部按 KINDS 细粒度过滤（现状行为）；
 *     text/connector/table 挂载即走注册表能力过滤，内部自判兜底。
 * 20260922-chenweihua
 */
import type { ComponentType } from '../types/schema';
import { type CapabilityId, type SelectionCapabilityId, capabilitiesOf } from './capabilities';
import { B2_UI_TYPES, BASIC_UI_TYPES } from './ui/types';

/**
 * 单个属性分组的注册项
 */
export interface AttrSectionMeta {
  /** 分组 id，与 components/panels/ 下的文件名一一对应 */
  id: AttrSectionId;
  /** 面板标题（中文） */
  title: string;
  /**
   * 触发能力：任一满足即显示（并集语义）。
   * 空数组 = 永远显示（如对象头）。
   */
  capabilities: (CapabilityId | SelectionCapabilityId)[];
  /**
   * 硬性类型限制（可选）。仅当能力不足以表达时使用，
   * 例如 V1 形状参数虽然能力同为 parametric，但多边形与星形的字段不同。
   * 留空 = 不限。
   */
  types?: ComponentType[];
  /** 默认折叠（低频分组默认收起，减少视觉噪音） */
  collapsedByDefault?: boolean;
  /** 面板顺序，数字越小越靠上 */
  order: number;
  /** 归属段位：通用组在前，类型特有组在后 */
  tier: 'common' | 'specific';
}

/**
 * 分组 id 全集。与 components/panels/ 下的实际面板文件一一对应
 * （唯一例外：`link` 不占独立分组位，见 ATTR_SECTIONS 末尾的说明）。
 */
export type AttrSectionId =
  | 'inspector' // ComponentInspector.vue：组件/实例
  | 'specific' // SpecificPanel.vue：类型特有属性（线型/形状参数/进度/表单/卡片/页签等）
  | 'basicUi' // BasicUiPanel.vue：B1 Naive UI 常用组件（20261227 STUDIO-AI-02-B1-WP2）
  | 'b2Ui' // B2UiPanel.vue：B2 Naive UI 缺件（20261227 STUDIO-AI-02-B2-WP3）
  | 'chart' // ChartPanel.vue：图表统一组件（12 类 chartType）
  | 'data' // DataPanel.vue：数据源/绑定/条件/校验（低代码）
  | 'text' // TextPanel.vue：文本排版
  | 'connector' // ConnectorPanel.vue：连线 / 画笔（linear）
  | 'sticky' // StickySection.vue：白板便签（stickyOwned）
  | 'table' // TablePanel.vue：表格专属
  | 'autoLayout' // AutoLayoutPanel.vue：容器自动布局
  | 'layoutGrid' // LayoutGridPanel.vue：布局网格 / 基线网格
  | 'constraint' // ConstraintPanel.vue：父容器约束
  | 'style'; // StylePanel.vue：共用外观（填充/外观/描边/尺寸/位置/超链接/效果/混合模式）

/**
 * 分组注册表（唯一真源）。
 * 注意：本表只声明「哪些面板存在、各自需要什么能力」，
 * 具体字段的读写仍由各自面板文件负责，二者不重复。
 * order：inspector → specific → data → text → … → style → autoLayout → … → constraint。
 * 20260923-chenweihua：补 sticky（文档 10 §9.1 / T28-07）；layoutGrid（P2-T31-01）；data（P2-T33-01）
 * 20261007-chenweihua：移除 biz 分组。业务组件设置/标题表单项多，交互回归 design 弹窗
 * （BizConfigDialog），不再挤在右栏外观 Tab。
 * 20261030-chenweihua（用户指定纵向顺序）：
 *   - `style` 整体提到 `autoLayout` 之前：外观面板（含其内部分组）比容器布局高频。
 *   - `link` 不再独立成组：超链接由 PanelRight 经 StylePanel 的 `link` 插槽渲染，
 *     固定落在外观面板的「位置之后、效果之前」。它原本就是空能力（恒显），
 *     与 `style` 的可见集完全一致，并入后不存在「该显示却没显示」的漏网场景。
 */
export const ATTR_SECTIONS: readonly AttrSectionMeta[] = [
  { id: 'inspector', title: '组件实例', capabilities: [], order: 10, tier: 'common' },
  { id: 'specific', title: '组件属性', capabilities: [], order: 20, tier: 'common' },
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：B1 Naive UI 常用组件的专属属性面板
  {
    id: 'basicUi',
    title: '通用组件',
    capabilities: [],
    types: [...BASIC_UI_TYPES] as ComponentType[],
    order: 21,
    tier: 'specific'
  },
  // 20261227 STUDIO-AI-02：硬性类型限制为 chart（能力不足以区分图表专属配置）
  { id: 'chart', title: '图表', capabilities: [], types: ['chart'], order: 22, tier: 'specific' },
  // 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：B2 Naive UI 缺件专属属性面板
  {
    id: 'b2Ui',
    title: '扩展组件',
    capabilities: [],
    types: [...B2_UI_TYPES] as ComponentType[],
    order: 23,
    tier: 'specific'
  },
  { id: 'data', title: '数据', capabilities: ['bindable'], order: 25, tier: 'common', collapsedByDefault: true },
  { id: 'text', title: '文本', capabilities: ['textual'], order: 30, tier: 'specific' },
  { id: 'connector', title: '连线', capabilities: ['linear'], order: 40, tier: 'specific' },
  { id: 'sticky', title: '便签', capabilities: ['stickyOwned'], order: 45, tier: 'specific' },
  { id: 'table', title: '表格', capabilities: ['tabular'], order: 50, tier: 'specific' },
  { id: 'style', title: '外观', capabilities: [], order: 55, tier: 'common' },
  { id: 'autoLayout', title: '自动布局', capabilities: [], order: 60, tier: 'common' },
  {
    id: 'layoutGrid',
    title: '布局网格',
    capabilities: ['container'],
    order: 65,
    tier: 'common',
    collapsedByDefault: true
  },
  { id: 'constraint', title: '约束', capabilities: [], order: 70, tier: 'common' }
];

/** 注册表索引：id → 元信息。启动构建一次，避免每次遍历 */
const BY_ID = new Map<AttrSectionId, AttrSectionMeta>(ATTR_SECTIONS.map(s => [s.id, s]));

/** 多选专用能力（选中 ≥2 时追加） */
const MULTI_CAP: SelectionCapabilityId = 'multiSelection';

// 位掩码求值器（性能关键路径 · 文档 33 §10：20 选中 ≤ 0.05ms）
// 能力判定退化为「位与」：能力名 → 位、类型 → 位掩码、分组 → 求值器，
// 三者都在首次使用时构建并缓存，之后的每次推导只做查表 + 位运算，
// 不再为每个选中对象分配 Set / 标记表。
// 20260922-chenweihua

/* eslint-disable no-bitwise, no-continue, no-plusplus -- 位掩码求值器（性能关键路径，见上方文件头注释）：位运算 / continue / 自增为刻意实现。20261007 */

/** 能力名 → 位（惰性分配，仅覆盖实际出现的能力） */
const CAP_BIT = new Map<string, number>();
let capBitCursor = 0;
function capBitOf(cap: string): number {
  let bit = CAP_BIT.get(cap);
  if (bit === undefined) {
    bit = 1 << capBitCursor++;
    CAP_BIT.set(cap, bit);
  }
  return bit;
}

/** 类型 → 固有能力位掩码（含隐含基础能力；惰性构建，全生命周期只算一次） */
const TYPE_MASK = new Map<ComponentType, number>();
function typeMaskOf(type: ComponentType): number {
  let mask = TYPE_MASK.get(type);
  if (mask === undefined) {
    mask = 0;
    for (const cap of capabilitiesOf(type)) mask |= capBitOf(cap);
    TYPE_MASK.set(type, mask);
  }
  return mask;
}

/** 分组求值器：capMask=0 表示恒显；types 为空表示不限类型 */
interface SectionEvaluator {
  id: AttrSectionId;
  capMask: number;
  types: Set<ComponentType> | null;
}

/** 注册表 → 求值器列表（按注册表引用缓存，迷你注册表单测同样受益） */
const EVAL_CACHE = new WeakMap<readonly AttrSectionMeta[], SectionEvaluator[]>();
function evaluatorsOf(sections: readonly AttrSectionMeta[]): SectionEvaluator[] {
  let list = EVAL_CACHE.get(sections);
  if (!list) {
    list = sections.map(section => ({
      id: section.id,
      capMask: section.capabilities.reduce((mask, cap) => mask | capBitOf(cap), 0),
      types: section.types ? new Set(section.types) : null
    }));
    EVAL_CACHE.set(sections, list);
  }
  return list;
}

/**
 * 分组过滤核心（可注入注册表，供单测以迷你注册表驱动 types 分支）。
 * 由指定注册表推导「该显示哪些分组」，语义与 sectionsForSelection 完全一致。
 * 位掩码路径：多选并集 = 各选中对象类型掩码按位或；
 * 分组命中 = 「恒显」或「分组能力掩码 ∩ 并集掩码 ≠ 0」。
 * 20260922-chenweihua
 */
export function resolveSections(
  sections: readonly AttrSectionMeta[],
  types: readonly ComponentType[],
  flags: { lowcode?: boolean; hasParent?: boolean } = {}
): AttrSectionId[] {
  // 并集位掩码：选中类型的固有能力 | 多选 | 低代码开关 | 父容器标记
  let bits = 0;
  const seen = new Set<ComponentType>();
  for (const type of types) {
    if (seen.has(type)) continue;
    seen.add(type);
    bits |= typeMaskOf(type);
  }
  if (seen.size >= 2) bits |= capBitOf(MULTI_CAP);
  if (flags.lowcode) bits |= capBitOf('bindable');
  if (flags.hasParent) bits |= capBitOf('childOfContainer');

  const out: AttrSectionId[] = [];
  for (const ev of evaluatorsOf(sections)) {
    if (ev.capMask !== 0 && (bits & ev.capMask) === 0) continue;
    // types 硬性限制：任一选中类型命中即可（文档 10 §4.3.2）
    if (ev.types) {
      let hit = false;
      for (const type of seen) {
        if (ev.types.has(type)) {
          hit = true;
          break;
        }
      }
      if (!hit) continue;
    }
    out.push(ev.id);
  }
  return out;
}

/**
 * 由当前选中集推导「面板该显示哪些分组」。
 *
 * 语义（文档 10 §4.3.4）：多选并集 —— 任一选中对象满足某分组能力即显示该组；
 * 选中 ≥2 自动追加 multiSelection（批量编辑条专属能力）。
 * 性能：位掩码求值（O(选中数) 查表 + 位运算，与文档规模无关），
 * 复用缓存满足文档 33 §10 的 0.05ms 预算。
 * 20260922-chenweihua
 */
export function sectionsForSelection(
  types: readonly ComponentType[],
  flags: { lowcode?: boolean; hasParent?: boolean } = {}
): AttrSectionId[] {
  return resolveSections(ATTR_SECTIONS, types, flags);
}

/** 分组 id → 标题，供面板壳渲染小标题 / 异常兜底。20260922-chenweihua */
export function sectionTitle(id: AttrSectionId): string {
  return BY_ID.get(id)?.title ?? '';
}
