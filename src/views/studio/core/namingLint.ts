/**
 * 命名规范扫描：未命名 / 素材默认名 / 类型 slug / 带序号默认名（P1-T27-06 / §7.14 16.5）。
 *
 * 20260923-chenweihua
 * 依赖：materials/MATERIALS、framePresets（设备预设名不算「未命名」）
 * 被依赖：NamingLintPanel.vue、namingLint.spec.ts
 */

import { MATERIALS } from '../materials';
import { FRAME_SIZE_PRESETS } from './framePresets';

/** 工厂/工具额外默认名（不在 MATERIALS.label 里） */
const EXTRA_DEFAULT_NAMES: readonly string[] = [
  '画板',
  '路径',
  '子主题',
  '组件',
  '圆形', // SHAPE_LABELS.ellipse，与素材「椭圆」并存
  '文字内容'
];

/** Figma 风格「矩形 1」：捕获组 1 为基名 */
const NUMBERED_DEFAULT = /^(.+?)\s+(\d+)$/;

export type NamingIssueReason = 'empty' | 'default' | 'type-slug' | 'numbered-default';

export interface NamingIssue {
  pageId: string;
  pageName: string;
  nodeId: string;
  /** 节点 type */
  type: string;
  /** 原始 name（可能为空） */
  name: string;
  reason: NamingIssueReason;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NamingScanPage {
  id: string;
  name: string;
  components: readonly {
    id: string;
    type: string;
    name?: string;
    left: number;
    top: number;
    width: number;
    height: number;
  }[];
}

let cachedDefaults: ReadonlySet<string> | null = null;
let cachedPresets: ReadonlySet<string> | null = null;

/** 素材 + 额外默认名集合（懒建一次） */
export function defaultNameSet(): ReadonlySet<string> {
  if (cachedDefaults) return cachedDefaults;
  const set = new Set<string>(EXTRA_DEFAULT_NAMES);
  for (const item of MATERIALS) {
    const label = item.label?.trim();
    if (label) set.add(label);
  }
  cachedDefaults = set;
  return set;
}

/** 设备预设标签：交付时视为有意命名，不计入未命名 */
export function framePresetNameSet(): ReadonlySet<string> {
  if (cachedPresets) return cachedPresets;
  cachedPresets = new Set(FRAME_SIZE_PRESETS.map(item => item.label));
  return cachedPresets;
}

/**
 * 是否视为「未自定义命名」。
 * 设备预设名（iPhone 16 等）返回 false。
 */
export function isAutoNamed(
  name: string | undefined,
  type: string,
  defaults: ReadonlySet<string> = defaultNameSet(),
  presets: ReadonlySet<string> = framePresetNameSet()
): NamingIssueReason | null {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return 'empty';
  if (presets.has(trimmed)) return null;
  if (trimmed === type) return 'type-slug';
  if (defaults.has(trimmed)) return 'default';
  const numbered = NUMBERED_DEFAULT.exec(trimmed);
  if (numbered && defaults.has(numbered[1]!)) return 'numbered-default';
  return null;
}

/** 扫描文档全部页；顺序：页序 → 节点数组序 */
export function scanNaming(pages: readonly NamingScanPage[]): NamingIssue[] {
  const defaults = defaultNameSet();
  const presets = framePresetNameSet();
  const out: NamingIssue[] = [];
  for (const page of pages) {
    for (const node of page.components) {
      const reason = isAutoNamed(node.name, node.type, defaults, presets);
      if (!reason) continue;
      out.push({
        pageId: page.id,
        pageName: page.name,
        nodeId: node.id,
        type: node.type,
        name: node.name ?? '',
        reason,
        left: node.left,
        top: node.top,
        width: node.width,
        height: node.height
      });
    }
  }
  return out;
}

/** 测试用：清缓存 */
export function resetNamingLintCacheForTest(): void {
  cachedDefaults = null;
  cachedPresets = null;
}

export const NAMING_REASON_LABEL: Record<NamingIssueReason, string> = {
  empty: '空名称',
  default: '默认名',
  'type-slug': '类型 slug',
  'numbered-default': '默认名+序号'
};
