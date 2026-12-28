/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 常用组件 props 的缺省、钳制与视图模型（渲染器与面板共用，纯函数可单测）。
 *
 * 约束：
 *   1. 非合法值一律回落默认值，数字越界钳制，字符串截断；
 *   2. 不读取文档/不依赖 Vue，输入 props 对象输出可渲染的纯数据视图。
 */
import {
  AFFIX_MODES,
  ALERT_TYPES,
  ANCHOR_TYPES,
  type AlertType,
  CAROUSEL_EFFECTS,
  DESCRIPTIONS_LABEL_PLACEMENTS,
  FLOAT_BUTTON_PLACEMENTS,
  FLOAT_BUTTON_SHAPES,
  FLOAT_BUTTON_TYPES,
  MENU_MODES,
  QRCODE_EC_LEVELS,
  QRCODE_RENDER_TYPES,
  RESULT_STATUSES,
  type ResultStatus,
  SPACE_ALIGNS,
  SPACE_JUSTIFIES,
  SPLIT_DIRECTIONS,
  TAG_TONES,
  type TagTone,
  UI_CONTROL_SIZES,
  UI_EXTENDED_SIZES,
  UI_PLACEMENTS
} from './types';

type UiProps = Record<string, unknown> | null | undefined;

export function readUiString(value: unknown, fallback = '', maxLength = 4000): string {
  if (typeof value !== 'string') return fallback;
  const text = value.length > maxLength ? value.slice(0, maxLength) : value;
  return text;
}

export function readUiBool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function readUiNumber(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function readUiInt(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  return Math.round(readUiNumber(value, fallback, min, max));
}

export function readUiSelect<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function readUiStringList(value: unknown, fallback: readonly string[], max = 100): string[] {
  const source = Array.isArray(value) ? value : fallback;
  const out: string[] = [];
  for (const item of source) {
    if (out.length >= max) break;
    if (typeof item === 'string') out.push(item.slice(0, 500));
    else if (typeof item === 'number' && Number.isFinite(item)) out.push(String(item));
  }
  return out;
}

function readUiRecords<T>(
  value: unknown,
  fallback: readonly T[],
  walk: (record: Record<string, unknown>) => T | null,
  max = 100
): T[] {
  const source = Array.isArray(value) ? value : fallback;
  const out: T[] = [];
  for (const item of source) {
    if (out.length >= max) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const parsed = walk(item as Record<string, unknown>);
    if (parsed) out.push(parsed);
  }
  return out;
}

function readLabelPairs(value: unknown, fallback: readonly { label: string; value: string }[]) {
  return readUiRecords(value, fallback, item => ({
    label: readUiString(item.label, '', 120),
    value: readUiString(item.value, '', 500)
  }));
}

function readTitlePairs(value: unknown, fallback: readonly { title: string; description: string }[]) {
  return readUiRecords(value, fallback, item => ({
    title: readUiString(item.title, '', 200),
    description: readUiString(item.description, '', 500)
  }));
}

/* ---------- 展示 / 反馈 ---------- */

export interface PaginationView {
  page: number;
  pageCount: number;
  size: (typeof UI_CONTROL_SIZES)[number];
  disabled: boolean;
  showQuickJumper: boolean;
  simple: boolean;
}

export function paginationView(props: UiProps): PaginationView {
  const pageCount = readUiInt(props?.pageCount, 5, 1, 999);
  const page = readUiInt(props?.page, 1, 1, pageCount);
  return {
    page,
    pageCount,
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium'),
    disabled: readUiBool(props?.disabled, false),
    showQuickJumper: readUiBool(props?.showQuickJumper, false),
    simple: readUiBool(props?.simple, false)
  };
}

export function breadcrumbView(props: UiProps): { items: string[]; separator: string } {
  return {
    items: readUiStringList(props?.items, ['首页', '组件', '面包屑'], 20),
    separator: readUiString(props?.separator, '/', 8) || '/'
  };
}

export interface DescriptionsView {
  title: string;
  columns: number;
  bordered: boolean;
  labelPlacement: (typeof DESCRIPTIONS_LABEL_PLACEMENTS)[number];
  size: (typeof UI_CONTROL_SIZES)[number];
  items: { label: string; value: string }[];
}

export function descriptionsView(props: UiProps): DescriptionsView {
  return {
    title: readUiString(props?.title, '描述列表', 120),
    columns: readUiInt(props?.columns, 2, 1, 6),
    bordered: readUiBool(props?.bordered, true),
    labelPlacement: readUiSelect(props?.labelPlacement, DESCRIPTIONS_LABEL_PLACEMENTS, 'left'),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium'),
    items: readLabelPairs(props?.items, [
      { label: '姓名', value: '张三' },
      { label: '部门', value: '研发部' },
      { label: '角色', value: '管理员' },
      { label: '状态', value: '启用' }
    ])
  };
}

export function emptyView(props: UiProps): {
  description: string;
  size: (typeof UI_EXTENDED_SIZES)[number];
  showIcon: boolean;
} {
  return {
    description: readUiString(props?.description, '暂无数据', 200),
    size: readUiSelect(props?.size, UI_EXTENDED_SIZES, 'medium'),
    showIcon: readUiBool(props?.showIcon, true)
  };
}

export function resultView(props: UiProps): {
  status: ResultStatus;
  title: string;
  description: string;
  size: (typeof UI_EXTENDED_SIZES)[number];
} {
  return {
    status: readUiSelect(props?.status, RESULT_STATUSES, 'info'),
    title: readUiString(props?.title, '操作成功', 120),
    description: readUiString(props?.description, '请根据提示进行后续操作', 500),
    size: readUiSelect(props?.size, UI_EXTENDED_SIZES, 'medium')
  };
}

export interface SkeletonView {
  text: boolean;
  round: boolean;
  circle: boolean;
  width: number;
  height: number;
  count: number;
}

export function skeletonView(props: UiProps): SkeletonView {
  return {
    text: readUiBool(props?.text, true),
    round: readUiBool(props?.round, false),
    circle: readUiBool(props?.circle, false),
    width: readUiInt(props?.width, 0, 0, 2000),
    height: readUiInt(props?.height, 24, 8, 400),
    count: readUiInt(props?.count, 3, 1, 12)
  };
}

export function alertView(props: UiProps): {
  type: AlertType;
  title: string;
  content: string;
  showIcon: boolean;
  closable: boolean;
  bordered: boolean;
} {
  return {
    type: readUiSelect(props?.type, ALERT_TYPES, 'info'),
    title: readUiString(props?.title, '提示', 120),
    content: readUiString(props?.content, '这是一条提示信息', 1000),
    showIcon: readUiBool(props?.showIcon, true),
    closable: readUiBool(props?.closable, false),
    bordered: readUiBool(props?.bordered, true)
  };
}

export function statisticView(props: UiProps): { label: string; value: string; prefix: string; suffix: string } {
  const rawValue = props?.value;
  return {
    label: readUiString(props?.label, '用户总数', 120),
    value:
      typeof rawValue === 'number' && Number.isFinite(rawValue)
        ? String(rawValue)
        : readUiString(rawValue, '128,456', 120),
    prefix: readUiString(props?.prefix, '', 32),
    suffix: readUiString(props?.suffix, '', 32)
  };
}

export interface ListView {
  title: string;
  bordered: boolean;
  showDivider: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
  items: { title: string; description: string }[];
}

export function listView(props: UiProps): ListView {
  return {
    title: readUiString(props?.title, '列表', 120),
    bordered: readUiBool(props?.bordered, true),
    showDivider: readUiBool(props?.showDivider, true),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium'),
    items: readTitlePairs(props?.items, [
      { title: '待办事项一', description: '处理人：张三' },
      { title: '待办事项二', description: '处理人：李四' },
      { title: '待办事项三', description: '处理人：王五' }
    ])
  };
}

export function pageHeaderView(props: UiProps): { title: string; subtitle: string; showBack: boolean; extra: string } {
  return {
    title: readUiString(props?.title, '页面标题', 120),
    subtitle: readUiString(props?.subtitle, '这里是页面副标题或说明文字', 300),
    showBack: readUiBool(props?.showBack, false),
    extra: readUiString(props?.extra, '', 60)
  };
}

export function popconfirmView(props: UiProps): {
  triggerText: string;
  title: string;
  content: string;
  positiveText: string;
  negativeText: string;
  placement: (typeof UI_PLACEMENTS)[number];
} {
  return {
    triggerText: readUiString(props?.triggerText, '删除', 40),
    title: readUiString(props?.title, '确认删除吗？', 120),
    content: readUiString(props?.content, '删除后将无法恢复。', 300),
    positiveText: readUiString(props?.positiveText, '确认', 20),
    negativeText: readUiString(props?.negativeText, '取消', 20),
    placement: readUiSelect(props?.placement, UI_PLACEMENTS, 'bottom')
  };
}

export function spinView(props: UiProps): {
  text: string;
  size: (typeof UI_CONTROL_SIZES)[number];
} {
  return {
    text: readUiString(props?.text, '加载中…', 80),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

export function tooltipView(props: UiProps): {
  triggerText: string;
  content: string;
  placement: (typeof UI_PLACEMENTS)[number];
} {
  return {
    triggerText: readUiString(props?.triggerText, '悬停查看', 40),
    content: readUiString(props?.content, '这里是提示内容', 300),
    placement: readUiSelect(props?.placement, UI_PLACEMENTS, 'top')
  };
}

/* ---------- 表单 / 输入 ---------- */

export interface InputNumberView {
  value: number;
  min: number;
  max: number;
  step: number;
  placeholder: string;
  disabled: boolean;
  showButton: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
}

export function inputNumberView(props: UiProps): InputNumberView {
  const min = readUiNumber(props?.min, 0, -1e9, 1e9);
  const max = readUiNumber(props?.max, 100, min, 1e9);
  const step = readUiNumber(props?.step, 1, 0.0001, 1e6);
  return {
    value: readUiNumber(props?.value, 1, min, max),
    min,
    max,
    step,
    placeholder: readUiString(props?.placeholder, '请输入数字', 60),
    disabled: readUiBool(props?.disabled, false),
    showButton: readUiBool(props?.showButton, true),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

export function colorPickerView(props: UiProps): {
  value: string;
  showAlpha: boolean;
  disabled: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
} {
  const raw = readUiString(props?.value, '#2563eb', 64).trim();
  return {
    value: raw || '#2563eb',
    showAlpha: readUiBool(props?.showAlpha, false),
    disabled: readUiBool(props?.disabled, false),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

/** 'HH:mm[:ss]' → 固定基准日的毫秒时间戳；非法返回 null */
export function timeStringToTimestamp(value: string): number | null {
  const match = TIME_PATTERN.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] === undefined ? 0 : Number(match[3]);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  return new Date(2000, 0, 1, hours, minutes, seconds).getTime();
}

/** 毫秒时间戳 → 'HH:mm:ss'（保留补零） */
export function timestampToTimeString(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 按 format 中的 HH/mm/ss 令牌格式化时间（不支持的字符原样保留） */
export function formatTimeWithPattern(hhmmss: string, format: string): string {
  const [hh = '00', mm = '00', ss = '00'] = hhmmss.split(':');
  return format.replace(/HH/g, hh).replace(/mm/g, mm).replace(/ss/g, ss);
}

export function timeView(props: UiProps): {
  value: string;
  format: string;
  placeholder: string;
  disabled: boolean;
  clearable: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
} {
  const format = readUiString(props?.format, 'HH:mm:ss', 24) || 'HH:mm:ss';
  const raw = readUiString(props?.value, '09:30:00', 24).trim();
  const timestamp = timeStringToTimestamp(raw);
  return {
    value: timestamp === null ? '09:30:00' : formatTimeWithPattern(timestampToTimeString(timestamp), format),
    format,
    placeholder: readUiString(props?.placeholder, '选择时间', 60),
    disabled: readUiBool(props?.disabled, false),
    clearable: readUiBool(props?.clearable, true),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 'YYYY-MM-DD' → 本地零点毫秒时间戳；非法返回 null */
export function dateStringToTimestamp(value: string): number | null {
  const match = DATE_PATTERN.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date.getTime();
}

/** 毫秒时间戳 → 'YYYY-MM-DD'（本地时区） */
export function timestampToDateString(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dateRangeView(props: UiProps): {
  start: string;
  end: string;
  separator: string;
  disabled: boolean;
  clearable: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
} {
  const rawStart = readUiString(props?.start, '2026-12-01', 24).trim();
  const rawEnd = readUiString(props?.end, '2026-12-31', 24).trim();
  const startTs = dateStringToTimestamp(rawStart);
  const endTs = dateStringToTimestamp(rawEnd);
  const start = startTs === null ? '2026-12-01' : timestampToDateString(startTs);
  const end = endTs === null ? '2026-12-31' : timestampToDateString(endTs);
  return {
    start: startTs !== null && endTs !== null && startTs > endTs ? end : start,
    end: startTs !== null && endTs !== null && startTs > endTs ? start : end,
    separator: readUiString(props?.separator, '至', 8) || '至',
    disabled: readUiBool(props?.disabled, false),
    clearable: readUiBool(props?.clearable, true),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

export function autoCompleteView(props: UiProps): {
  value: string;
  options: string[];
  placeholder: string;
  disabled: boolean;
  clearable: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
} {
  return {
    value: readUiString(props?.value, '', 200),
    options: readUiStringList(props?.options, ['北京', '上海', '广州', '深圳'], 50),
    placeholder: readUiString(props?.placeholder, '请输入关键词', 60),
    disabled: readUiBool(props?.disabled, false),
    clearable: readUiBool(props?.clearable, true),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

export function dynamicInputView(props: UiProps): {
  value: string[];
  min: number;
  max: number;
  disabled: boolean;
} {
  const min = readUiInt(props?.min, 1, 0, 20);
  const max = readUiInt(props?.max, 5, Math.max(1, min), 50);
  return {
    value: readUiStringList(props?.value, ['第一项', '第二项'], 50),
    min,
    max,
    disabled: readUiBool(props?.disabled, false)
  };
}

export function dynamicTagsView(props: UiProps): {
  value: string[];
  max: number;
  disabled: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
  type: TagTone;
} {
  return {
    value: readUiStringList(props?.value, ['标签一', '标签二'], 50),
    max: readUiInt(props?.max, 10, 1, 100),
    disabled: readUiBool(props?.disabled, false),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium'),
    type: readUiSelect(props?.type, TAG_TONES, 'default')
  };
}

/* ---------- 布局 / 导航 ---------- */

export function dropdownView(props: UiProps): {
  triggerText: string;
  options: { label: string; key: string }[];
  placement: 'top' | 'bottom';
  disabled: boolean;
} {
  const labels = readUiStringList(props?.options, ['选项一', '选项二', '选项三'], 30);
  return {
    triggerText: readUiString(props?.triggerText, '更多操作', 40),
    options: labels.map((label, index) => ({ label, key: `opt-${index + 1}` })),
    placement: readUiSelect(props?.placement, ['top', 'bottom'] as const, 'bottom'),
    disabled: readUiBool(props?.disabled, false)
  };
}

export function segmentedView(props: UiProps): {
  value: string;
  options: string[];
  disabled: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
} {
  const options = readUiStringList(props?.options, ['日', '周', '月', '年'], 12);
  const rawValue = readUiString(props?.value, options[0] ?? '日', 60);
  return {
    value: options.includes(rawValue) ? rawValue : (options[0] ?? ''),
    options,
    disabled: readUiBool(props?.disabled, false),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

export function gridView(props: UiProps): { columns: number; xGap: number; yGap: number; items: string[] } {
  return {
    columns: readUiInt(props?.columns, 3, 1, 12),
    xGap: readUiInt(props?.xGap, 8, 0, 64),
    yGap: readUiInt(props?.yGap, 8, 0, 64),
    items: readUiStringList(props?.items, ['单元格 1', '单元格 2', '单元格 3', '单元格 4', '单元格 5', '单元格 6'], 48)
  };
}

export function spaceView(props: UiProps): {
  vertical: boolean;
  size: 'small' | 'medium' | 'large';
  align: (typeof SPACE_ALIGNS)[number];
  justify: (typeof SPACE_JUSTIFIES)[number];
  wrap: boolean;
  items: string[];
} {
  return {
    vertical: readUiBool(props?.vertical, false),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium'),
    align: readUiSelect(props?.align, SPACE_ALIGNS, 'center'),
    justify: readUiSelect(props?.justify, SPACE_JUSTIFIES, 'start'),
    wrap: readUiBool(props?.wrap, true),
    items: readUiStringList(props?.items, ['标签一', '标签二', '标签三'], 48)
  };
}

export function flexView(props: UiProps): {
  vertical: boolean;
  justify: (typeof SPACE_JUSTIFIES)[number];
  align: (typeof SPACE_ALIGNS)[number];
  gap: number;
  wrap: boolean;
  items: string[];
} {
  return {
    vertical: readUiBool(props?.vertical, false),
    justify: readUiSelect(props?.justify, SPACE_JUSTIFIES, 'start'),
    align: readUiSelect(props?.align, SPACE_ALIGNS, 'center'),
    gap: readUiInt(props?.gap, 8, 0, 64),
    wrap: readUiBool(props?.wrap, true),
    items: readUiStringList(props?.items, ['A', 'B', 'C'], 48)
  };
}

export function splitView(props: UiProps): {
  direction: (typeof SPLIT_DIRECTIONS)[number];
  defaultSize: number;
  disabled: boolean;
  firstTitle: string;
  secondTitle: string;
} {
  return {
    direction: readUiSelect(props?.direction, SPLIT_DIRECTIONS, 'horizontal'),
    defaultSize: readUiNumber(props?.defaultSize, 0.5, 0.1, 0.9),
    disabled: readUiBool(props?.disabled, false),
    firstTitle: readUiString(props?.firstTitle, '左侧面板', 60),
    secondTitle: readUiString(props?.secondTitle, '右侧面板', 60)
  };
}

/* ---------- 代码 / 文档 ---------- */

export function codeBlockView(props: UiProps): {
  code: string;
  language: string;
  showHeader: boolean;
  wordWrap: boolean;
} {
  const rawCode = readUiString(props?.code, '', 20000);
  return {
    code: rawCode || 'function greet(name: string): string {\n  return "Hello, " + name;\n}',
    language: (readUiString(props?.language, 'typescript', 40) || 'typescript').trim().toLowerCase(),
    showHeader: readUiBool(props?.showHeader, true),
    wordWrap: readUiBool(props?.wordWrap, false)
  };
}

export function markdownView(props: UiProps): { content: string } {
  const raw = readUiString(props?.content, '', 20000);
  return { content: raw || '# Markdown 标题\n\n支持**加粗**、列表与代码块。' };
}

/* ==========================================================================
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：B2 剩余 Naive UI 缺件视图模型
 * ========================================================================== */

export function popselectView(props: UiProps): {
  triggerText: string;
  options: { label: string; value: string }[];
  value: string;
  placement: (typeof UI_PLACEMENTS)[number];
  disabled: boolean;
  width: number;
} {
  const labels = readUiStringList(props?.options, ['选项一', '选项二', '选项三'], 50);
  const options = labels.map(label => ({ label, value: label }));
  const rawValue = readUiString(props?.value, labels[0] ?? '', 120);
  return {
    triggerText: readUiString(props?.triggerText, '请选择', 60),
    options,
    value: labels.includes(rawValue) ? rawValue : (labels[0] ?? ''),
    placement: readUiSelect(props?.placement, UI_PLACEMENTS, 'bottom'),
    disabled: readUiBool(props?.disabled, false),
    width: readUiInt(props?.width, 160, 80, 600)
  };
}

export function scrollbarView(props: UiProps): {
  items: string[];
  maxHeight: number;
  horizontal: boolean;
} {
  return {
    items: readUiStringList(
      props?.items,
      ['第一行内容', '第二行内容', '第三行内容', '第四行内容', '第五行内容', '第六行内容'],
      100
    ),
    maxHeight: readUiInt(props?.maxHeight, 120, 40, 800),
    horizontal: readUiBool(props?.horizontal, false)
  };
}

export function ellipsisView(props: UiProps): { text: string; lineClamp: number; tooltip: boolean } {
  return {
    text:
      readUiString(props?.text, '', 2000) ||
      '这是一段较长的文本内容，用于演示超出最大行数时的省略效果，支持悬停或点击展开查看完整内容。',
    lineClamp: readUiInt(props?.lineClamp, 2, 1, 10),
    tooltip: readUiBool(props?.tooltip, true)
  };
}

export function qrcodeView(props: UiProps): {
  value: string;
  size: number;
  color: string;
  backgroundColor: string;
  padding: number;
  errorCorrectionLevel: (typeof QRCODE_EC_LEVELS)[number];
  type: (typeof QRCODE_RENDER_TYPES)[number];
} {
  const value = readUiString(props?.value, 'https://example.com/studio', 1024).trim();
  return {
    value: value || 'https://example.com/studio',
    size: readUiInt(props?.size, 128, 48, 1024),
    color: readUiString(props?.color, '#111827', 64).trim() || '#111827',
    backgroundColor: readUiString(props?.backgroundColor, '#ffffff', 64).trim() || '#ffffff',
    padding: readUiInt(props?.padding, 8, 0, 64),
    errorCorrectionLevel: readUiSelect(props?.errorCorrectionLevel, QRCODE_EC_LEVELS, 'M'),
    type: readUiSelect(props?.type, QRCODE_RENDER_TYPES, 'svg')
  };
}

export function watermarkView(props: UiProps): {
  content: string;
  text: string;
  fontSize: number;
  fontColor: string;
  rotate: number;
  width: number;
  height: number;
  cross: boolean;
  fullscreen: boolean;
} {
  const content = readUiString(props?.content, '内部资料', 120).trim();
  return {
    content: content || '内部资料',
    text: readUiString(props?.text, '受保护内容区域', 400),
    fontSize: readUiInt(props?.fontSize, 14, 8, 72),
    fontColor: readUiString(props?.fontColor, 'rgba(15, 23, 42, 0.15)', 64).trim() || 'rgba(15, 23, 42, 0.15)',
    rotate: readUiInt(props?.rotate, -22, -90, 90),
    width: readUiInt(props?.width, 120, 40, 600),
    height: readUiInt(props?.height, 96, 40, 600),
    cross: readUiBool(props?.cross, false),
    fullscreen: readUiBool(props?.fullscreen, false)
  };
}

export function anchorView(props: UiProps): {
  items: { title: string; href: string }[];
  type: (typeof ANCHOR_TYPES)[number];
  showRail: boolean;
  showBackground: boolean;
  bound: number;
} {
  const titles = readUiStringList(props?.items, ['基础信息', '扩展配置', '权限设置'], 30);
  return {
    items: titles.map((title, index) => ({ title, href: `#studio-anchor-${index + 1}` })),
    type: readUiSelect(props?.type, ANCHOR_TYPES, 'block'),
    showRail: readUiBool(props?.showRail, true),
    showBackground: readUiBool(props?.showBackground, true),
    bound: readUiInt(props?.bound, 12, 0, 200)
  };
}

export function backTopView(props: UiProps): {
  text: string;
  show: boolean;
  right: number;
  bottom: number;
  visibilityHeight: number;
} {
  return {
    text: readUiString(props?.text, '回到顶部', 40),
    show: readUiBool(props?.show, true),
    right: readUiInt(props?.right, 8, 0, 400),
    bottom: readUiInt(props?.bottom, 8, 0, 400),
    visibilityHeight: readUiInt(props?.visibilityHeight, 180, 0, 2000)
  };
}

export function floatButtonView(props: UiProps): {
  label: string;
  shape: (typeof FLOAT_BUTTON_SHAPES)[number];
  type: (typeof FLOAT_BUTTON_TYPES)[number];
  placement: (typeof FLOAT_BUTTON_PLACEMENTS)[number];
  width: number;
  height: number;
  position: { left?: number; right?: number; top?: number; bottom?: number };
} {
  const placement = readUiSelect(props?.placement, FLOAT_BUTTON_PLACEMENTS, 'bottom-right');
  const position: { left?: number; right?: number; top?: number; bottom?: number } = {};
  if (placement === 'top-left') setNumericProp(position, 'left', 8, 'top', 8);
  else if (placement === 'top-right') setNumericProp(position, 'right', 8, 'top', 8);
  else if (placement === 'bottom-left') setNumericProp(position, 'left', 8, 'bottom', 8);
  else setNumericProp(position, 'right', 8, 'bottom', 8);
  return {
    label: readUiString(props?.label, '新建', 20),
    shape: readUiSelect(props?.shape, FLOAT_BUTTON_SHAPES, 'square'),
    type: readUiSelect(props?.type, FLOAT_BUTTON_TYPES, 'primary'),
    placement,
    width: readUiInt(props?.width, 64, 32, 160),
    height: readUiInt(props?.height, 64, 32, 160),
    position
  };
}

/** 辅助：给位置对象写入两个轴（避免三元里重复赋值） */
function setNumericProp<K extends 'left' | 'right' | 'top' | 'bottom'>(
  target: Partial<Record<K, number>>,
  keyA: K,
  valueA: number,
  keyB: K,
  valueB: number
): void {
  target[keyA] = valueA;
  target[keyB] = valueB;
}

export function affixView(props: UiProps): {
  text: string;
  mode: (typeof AFFIX_MODES)[number];
  top: number;
  bottom: number;
} {
  return {
    text: readUiString(props?.text, '固顶内容', 40),
    mode: readUiSelect(props?.mode, AFFIX_MODES, 'top'),
    top: readUiInt(props?.top, 12, 0, 400),
    bottom: readUiInt(props?.bottom, 12, 0, 400)
  };
}

export function mentionView(props: UiProps): {
  value: string;
  options: { label: string; value: string }[];
  prefix: string;
  separator: string;
  placeholder: string;
  disabled: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
} {
  const labels = readUiStringList(props?.options, ['张三', '李四', '王五'], 50);
  return {
    value: readUiString(props?.value, '', 500),
    options: labels.map(label => ({ label, value: label })),
    prefix: readUiString(props?.prefix, '@', 4) || '@',
    separator: readUiString(props?.separator, ' ', 4) || ' ',
    placeholder: readUiString(props?.placeholder, '输入 @ 提及成员', 60),
    disabled: readUiBool(props?.disabled, false),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium')
  };
}

export function inputOtpView(props: UiProps): {
  value: string;
  length: number;
  mask: boolean;
  disabled: boolean;
  size: (typeof UI_CONTROL_SIZES)[number];
  gap: number;
  placeholder: string;
} {
  const length = readUiInt(props?.length, 4, 1, 12);
  const raw = readUiString(props?.value, '', 32).replace(/\s+/g, '');
  return {
    value: raw.slice(0, length),
    length,
    mask: readUiBool(props?.mask, false),
    disabled: readUiBool(props?.disabled, false),
    size: readUiSelect(props?.size, UI_CONTROL_SIZES, 'medium'),
    gap: readUiInt(props?.gap, 8, 0, 32),
    placeholder: readUiString(props?.placeholder, '请输入验证码', 20)
  };
}

export function menuView(props: UiProps): {
  options: { label: string; key: string }[];
  value: string;
  mode: (typeof MENU_MODES)[number];
  collapsed: boolean;
  indent: number;
} {
  const labels = readUiStringList(props?.items, ['工作台', '项目管理', '系统设置'], 50);
  const options = labels.map((label, index) => ({ label, key: `menu-${index + 1}` }));
  const rawValue = readUiString(props?.value, options[0]?.key ?? '', 60);
  return {
    options,
    value: options.some(option => option.key === rawValue) ? rawValue : (options[0]?.key ?? ''),
    mode: readUiSelect(props?.mode, MENU_MODES, 'vertical'),
    collapsed: readUiBool(props?.collapsed, false),
    indent: readUiInt(props?.indent, 24, 8, 64)
  };
}

export function carouselView(props: UiProps): {
  items: string[];
  autoplay: boolean;
  interval: number;
  showArrow: boolean;
  showDots: boolean;
  dotPlacement: (typeof UI_PLACEMENTS)[number];
  effect: (typeof CAROUSEL_EFFECTS)[number];
  loop: boolean;
} {
  return {
    items: readUiStringList(props?.items, ['轮播图 1', '轮播图 2', '轮播图 3'], 30),
    autoplay: readUiBool(props?.autoplay, false),
    interval: readUiInt(props?.interval, 3000, 500, 20000),
    showArrow: readUiBool(props?.showArrow, true),
    showDots: readUiBool(props?.showDots, true),
    dotPlacement: readUiSelect(props?.dotPlacement, UI_PLACEMENTS, 'bottom'),
    effect: readUiSelect(props?.effect, CAROUSEL_EFFECTS, 'slide'),
    loop: readUiBool(props?.loop, true)
  };
}
