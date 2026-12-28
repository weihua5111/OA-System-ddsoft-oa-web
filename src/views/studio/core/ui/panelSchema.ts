/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 常用组件属性面板的字段模型（BasicUiPanel 的数据源）。
 *
 * 字段 kind：
 *   text / textarea  文本
 *   number           数字（min/max/step 钳制）
 *   bool             布尔（面板用 chip 切换）
 *   select           枚举
 *   lines            字符串数组（每行一项）
 *   kvLines          {label,value}[]（每行 label=value）
 *   rows2            {title,description}[]（每行 标题|描述）
 */
import {
  AFFIX_MODES,
  ALERT_TYPES,
  ANCHOR_TYPES,
  type B2UiType,
  type BasicUiType,
  CAROUSEL_EFFECTS,
  DESCRIPTIONS_LABEL_PLACEMENTS,
  FLOAT_BUTTON_PLACEMENTS,
  FLOAT_BUTTON_SHAPES,
  FLOAT_BUTTON_TYPES,
  MENU_MODES,
  QRCODE_EC_LEVELS,
  QRCODE_RENDER_TYPES,
  RESULT_STATUSES,
  SPACE_ALIGNS,
  SPACE_JUSTIFIES,
  SPLIT_DIRECTIONS,
  TAG_TONES,
  UI_CONTROL_SIZES,
  UI_EXTENDED_SIZES,
  UI_PLACEMENTS
} from './types';

export type UiFieldKind = 'text' | 'textarea' | 'number' | 'bool' | 'select' | 'lines' | 'kvLines' | 'rows2';

export interface UiFieldDef {
  key: string;
  label: string;
  kind: UiFieldKind;
  options?: readonly { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}

export interface UiParseResult {
  ok: boolean;
  value?: unknown;
  error?: string;
}

function optionsOf(values: readonly string[]): { value: string; label: string }[] {
  return values.map(value => ({ value, label: value }));
}

const SIZE_OPTIONS = optionsOf(UI_CONTROL_SIZES);
const EXTENDED_SIZE_OPTIONS = optionsOf(UI_EXTENDED_SIZES);
const ALERT_TYPE_OPTIONS = optionsOf(ALERT_TYPES);
const RESULT_STATUS_OPTIONS = optionsOf(RESULT_STATUSES);
const PLACEMENT_OPTIONS = optionsOf(UI_PLACEMENTS);
const ALIGN_OPTIONS = optionsOf(SPACE_ALIGNS);
const JUSTIFY_OPTIONS = optionsOf(SPACE_JUSTIFIES);
const TAG_TONE_OPTIONS = optionsOf(TAG_TONES);
const LABEL_PLACEMENT_OPTIONS = optionsOf(DESCRIPTIONS_LABEL_PLACEMENTS);
const SPLIT_DIRECTION_OPTIONS = optionsOf(SPLIT_DIRECTIONS);

const FIELDS: Readonly<Record<BasicUiType, readonly UiFieldDef[]>> = {
  pagination: [
    { key: 'page', label: '当前页', kind: 'number', min: 1, max: 9999, step: 1 },
    { key: 'pageCount', label: '总页数', kind: 'number', min: 1, max: 999, step: 1 },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'showQuickJumper', label: '快速跳转', kind: 'bool' },
    { key: 'simple', label: '简洁模式', kind: 'bool' },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  breadcrumb: [
    { key: 'items', label: '路径项', kind: 'lines', placeholder: '每行一项' },
    { key: 'separator', label: '分隔符', kind: 'text', placeholder: '/' }
  ],
  descriptions: [
    { key: 'title', label: '标题', kind: 'text' },
    { key: 'columns', label: '列数', kind: 'number', min: 1, max: 6, step: 1 },
    { key: 'bordered', label: '带边框', kind: 'bool' },
    { key: 'labelPlacement', label: '标签位置', kind: 'select', options: LABEL_PLACEMENT_OPTIONS },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'items', label: '条目', kind: 'kvLines', placeholder: '每行 label=value' }
  ],
  empty: [
    { key: 'description', label: '描述文案', kind: 'text' },
    { key: 'size', label: '尺寸', kind: 'select', options: EXTENDED_SIZE_OPTIONS },
    { key: 'showIcon', label: '显示图标', kind: 'bool' }
  ],
  result: [
    { key: 'status', label: '状态', kind: 'select', options: RESULT_STATUS_OPTIONS },
    { key: 'title', label: '标题', kind: 'text' },
    { key: 'description', label: '描述', kind: 'textarea' },
    { key: 'size', label: '尺寸', kind: 'select', options: EXTENDED_SIZE_OPTIONS }
  ],
  skeleton: [
    { key: 'text', label: '文本占位', kind: 'bool' },
    { key: 'round', label: '圆角', kind: 'bool' },
    { key: 'circle', label: '圆形', kind: 'bool' },
    { key: 'count', label: '条数', kind: 'number', min: 1, max: 12, step: 1 },
    { key: 'width', label: '宽度(0=自适应)', kind: 'number', min: 0, max: 2000, step: 1 },
    { key: 'height', label: '高度', kind: 'number', min: 8, max: 400, step: 1 }
  ],
  alert: [
    { key: 'type', label: '类型', kind: 'select', options: ALERT_TYPE_OPTIONS },
    { key: 'title', label: '标题', kind: 'text' },
    { key: 'content', label: '内容', kind: 'textarea' },
    { key: 'showIcon', label: '显示图标', kind: 'bool' },
    { key: 'closable', label: '可关闭', kind: 'bool' },
    { key: 'bordered', label: '显示边框', kind: 'bool' }
  ],
  statistic: [
    { key: 'label', label: '标签', kind: 'text' },
    { key: 'value', label: '数值', kind: 'text' },
    { key: 'prefix', label: '前缀', kind: 'text' },
    { key: 'suffix', label: '后缀', kind: 'text' }
  ],
  list: [
    { key: 'title', label: '标题', kind: 'text' },
    { key: 'bordered', label: '带边框', kind: 'bool' },
    { key: 'showDivider', label: '显示分割线', kind: 'bool' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'items', label: '条目', kind: 'rows2', placeholder: '每行 标题|描述' }
  ],
  pageHeader: [
    { key: 'title', label: '标题', kind: 'text' },
    { key: 'subtitle', label: '副标题', kind: 'text' },
    { key: 'showBack', label: '返回按钮', kind: 'bool' },
    { key: 'extra', label: '右侧文案', kind: 'text' }
  ],
  popconfirm: [
    { key: 'triggerText', label: '触发器文案', kind: 'text' },
    { key: 'title', label: '确认标题', kind: 'text' },
    { key: 'content', label: '确认内容', kind: 'textarea' },
    { key: 'positiveText', label: '确认按钮', kind: 'text' },
    { key: 'negativeText', label: '取消按钮', kind: 'text' },
    { key: 'placement', label: '弹出方向', kind: 'select', options: PLACEMENT_OPTIONS }
  ],
  spin: [
    { key: 'text', label: '提示文案', kind: 'text' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS }
  ],
  tooltip: [
    { key: 'triggerText', label: '触发器文案', kind: 'text' },
    { key: 'content', label: '提示内容', kind: 'textarea' },
    { key: 'placement', label: '弹出方向', kind: 'select', options: PLACEMENT_OPTIONS }
  ],
  inputNumber: [
    { key: 'value', label: '数值', kind: 'number', min: -1e6, max: 1e6, step: 1 },
    { key: 'min', label: '最小值', kind: 'number', min: -1e6, max: 1e6, step: 1 },
    { key: 'max', label: '最大值', kind: 'number', min: -1e6, max: 1e6, step: 1 },
    { key: 'step', label: '步长', kind: 'number', min: 0.0001, max: 1e6, step: 0.1 },
    { key: 'placeholder', label: '占位文案', kind: 'text' },
    { key: 'showButton', label: '显示按钮', kind: 'bool' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  colorPicker: [
    { key: 'value', label: '颜色值', kind: 'text', placeholder: '#2563eb' },
    { key: 'showAlpha', label: '透明度', kind: 'bool' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  time: [
    { key: 'value', label: '时间值', kind: 'text', placeholder: 'HH:mm:ss' },
    { key: 'format', label: '格式', kind: 'text', placeholder: 'HH:mm:ss' },
    { key: 'placeholder', label: '占位文案', kind: 'text' },
    { key: 'clearable', label: '可清空', kind: 'bool' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  dateRange: [
    { key: 'start', label: '开始日期', kind: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'end', label: '结束日期', kind: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'separator', label: '分隔符', kind: 'text' },
    { key: 'clearable', label: '可清空', kind: 'bool' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  autoComplete: [
    { key: 'value', label: '当前值', kind: 'text' },
    { key: 'options', label: '候选项', kind: 'lines', placeholder: '每行一项' },
    { key: 'placeholder', label: '占位文案', kind: 'text' },
    { key: 'clearable', label: '可清空', kind: 'bool' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  dynamicInput: [
    { key: 'value', label: '条目', kind: 'lines', placeholder: '每行一项' },
    { key: 'min', label: '最少条数', kind: 'number', min: 0, max: 20, step: 1 },
    { key: 'max', label: '最多条数', kind: 'number', min: 1, max: 50, step: 1 },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  dynamicTags: [
    { key: 'value', label: '标签', kind: 'lines', placeholder: '每行一个标签' },
    { key: 'max', label: '最多标签数', kind: 'number', min: 1, max: 100, step: 1 },
    { key: 'type', label: '标签类型', kind: 'select', options: TAG_TONE_OPTIONS },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  dropdown: [
    { key: 'triggerText', label: '触发器文案', kind: 'text' },
    { key: 'options', label: '菜单项', kind: 'lines', placeholder: '每行一项' },
    { key: 'placement', label: '弹出方向', kind: 'select', options: optionsOf(['top', 'bottom']) },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  segmented: [
    { key: 'value', label: '当前值', kind: 'text' },
    { key: 'options', label: '选项', kind: 'lines', placeholder: '每行一项' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  grid: [
    { key: 'columns', label: '列数', kind: 'number', min: 1, max: 12, step: 1 },
    { key: 'xGap', label: '横向间距', kind: 'number', min: 0, max: 64, step: 1 },
    { key: 'yGap', label: '纵向间距', kind: 'number', min: 0, max: 64, step: 1 },
    { key: 'items', label: '单元格', kind: 'lines', placeholder: '每行一项' }
  ],
  space: [
    { key: 'vertical', label: '纵向排列', kind: 'bool' },
    { key: 'size', label: '间距', kind: 'select', options: SIZE_OPTIONS },
    { key: 'align', label: '交叉轴对齐', kind: 'select', options: ALIGN_OPTIONS },
    { key: 'justify', label: '主轴对齐', kind: 'select', options: JUSTIFY_OPTIONS },
    { key: 'wrap', label: '自动换行', kind: 'bool' },
    { key: 'items', label: '内容项', kind: 'lines', placeholder: '每行一项' }
  ],
  flex: [
    { key: 'vertical', label: '纵向排列', kind: 'bool' },
    { key: 'justify', label: '主轴对齐', kind: 'select', options: JUSTIFY_OPTIONS },
    { key: 'align', label: '交叉轴对齐', kind: 'select', options: ALIGN_OPTIONS },
    { key: 'gap', label: '间距', kind: 'number', min: 0, max: 64, step: 1 },
    { key: 'wrap', label: '自动换行', kind: 'bool' },
    { key: 'items', label: '内容项', kind: 'lines', placeholder: '每行一项' }
  ],
  split: [
    { key: 'direction', label: '分割方向', kind: 'select', options: SPLIT_DIRECTION_OPTIONS },
    { key: 'defaultSize', label: '首栏比例(0-1)', kind: 'number', min: 0.1, max: 0.9, step: 0.05 },
    { key: 'firstTitle', label: '首栏文案', kind: 'text' },
    { key: 'secondTitle', label: '次栏文案', kind: 'text' },
    { key: 'disabled', label: '禁用拖拽', kind: 'bool' }
  ],
  codeBlock: [
    { key: 'language', label: '语言', kind: 'text', placeholder: 'typescript' },
    { key: 'code', label: '代码', kind: 'textarea' },
    { key: 'showHeader', label: '显示语言栏', kind: 'bool' },
    { key: 'wordWrap', label: '自动换行', kind: 'bool' }
  ],
  markdown: [{ key: 'content', label: 'Markdown 内容', kind: 'textarea' }]
};

export function uiPanelFields(type: BasicUiType): readonly UiFieldDef[] {
  return FIELDS[type] ?? [];
}

/* ==========================================================================
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：B2 剩余 Naive UI 缺件属性字段
 * ========================================================================== */

const FIELDS_B2: Readonly<Record<B2UiType, readonly UiFieldDef[]>> = {
  popselect: [
    { key: 'triggerText', label: '触发器文案', kind: 'text' },
    { key: 'options', label: '选项', kind: 'lines', placeholder: '每行一项' },
    { key: 'value', label: '当前值', kind: 'text' },
    { key: 'placement', label: '弹出方向', kind: 'select', options: PLACEMENT_OPTIONS },
    { key: 'width', label: '弹层宽度', kind: 'number', min: 80, max: 600, step: 10 },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  scrollbar: [
    { key: 'items', label: '内容行', kind: 'lines', placeholder: '每行一项' },
    { key: 'maxHeight', label: '最大高度', kind: 'number', min: 40, max: 800, step: 10 },
    { key: 'horizontal', label: '横向滚动', kind: 'bool' }
  ],
  ellipsis: [
    { key: 'text', label: '文本内容', kind: 'textarea' },
    { key: 'lineClamp', label: '最大行数', kind: 'number', min: 1, max: 10, step: 1 },
    { key: 'tooltip', label: '悬浮提示', kind: 'bool' }
  ],
  qrcode: [
    { key: 'value', label: '二维码内容', kind: 'text', placeholder: '文本或链接' },
    { key: 'size', label: '尺寸', kind: 'number', min: 48, max: 1024, step: 8 },
    { key: 'color', label: '前景色', kind: 'text', placeholder: '#111827' },
    { key: 'backgroundColor', label: '背景色', kind: 'text', placeholder: '#ffffff' },
    { key: 'padding', label: '内边距', kind: 'number', min: 0, max: 64, step: 2 },
    {
      key: 'errorCorrectionLevel',
      label: '纠错等级',
      kind: 'select',
      options: optionsOf(QRCODE_EC_LEVELS)
    },
    { key: 'type', label: '渲染方式', kind: 'select', options: optionsOf(QRCODE_RENDER_TYPES) }
  ],
  watermark: [
    { key: 'content', label: '水印文案', kind: 'text' },
    { key: 'text', label: '内容区文案', kind: 'textarea' },
    { key: 'fontSize', label: '字号', kind: 'number', min: 8, max: 72, step: 1 },
    { key: 'fontColor', label: '文字颜色', kind: 'text', placeholder: 'rgba(...)' },
    { key: 'rotate', label: '旋转角度', kind: 'number', min: -90, max: 90, step: 1 },
    { key: 'width', label: '水印宽', kind: 'number', min: 40, max: 600, step: 4 },
    { key: 'height', label: '水印高', kind: 'number', min: 40, max: 600, step: 4 },
    { key: 'cross', label: '交叉排布', kind: 'bool' },
    { key: 'fullscreen', label: '全屏水印', kind: 'bool' }
  ],
  anchor: [
    { key: 'items', label: '锚点项', kind: 'lines', placeholder: '每行一项' },
    { key: 'type', label: '样式类型', kind: 'select', options: optionsOf(ANCHOR_TYPES) },
    { key: 'showRail', label: '显示导轨', kind: 'bool' },
    { key: 'showBackground', label: '显示背景', kind: 'bool' },
    { key: 'bound', label: '吸顶偏移', kind: 'number', min: 0, max: 200, step: 1 }
  ],
  backTop: [
    { key: 'text', label: '按钮文案', kind: 'text' },
    { key: 'show', label: '常显', kind: 'bool' },
    { key: 'right', label: '右边距', kind: 'number', min: 0, max: 400, step: 1 },
    { key: 'bottom', label: '下边距', kind: 'number', min: 0, max: 400, step: 1 },
    { key: 'visibilityHeight', label: '显示阈值', kind: 'number', min: 0, max: 2000, step: 10 }
  ],
  floatButton: [
    { key: 'label', label: '按钮文案', kind: 'text' },
    { key: 'shape', label: '形状', kind: 'select', options: optionsOf(FLOAT_BUTTON_SHAPES) },
    { key: 'type', label: '类型', kind: 'select', options: optionsOf(FLOAT_BUTTON_TYPES) },
    { key: 'placement', label: '停靠位置', kind: 'select', options: optionsOf(FLOAT_BUTTON_PLACEMENTS) },
    { key: 'width', label: '宽度', kind: 'number', min: 32, max: 160, step: 2 },
    { key: 'height', label: '高度', kind: 'number', min: 32, max: 160, step: 2 }
  ],
  affix: [
    { key: 'text', label: '内容文案', kind: 'text' },
    { key: 'mode', label: '固钉方向', kind: 'select', options: optionsOf(AFFIX_MODES) },
    { key: 'top', label: '顶部阈值', kind: 'number', min: 0, max: 400, step: 1 },
    { key: 'bottom', label: '底部阈值', kind: 'number', min: 0, max: 400, step: 1 }
  ],
  mention: [
    { key: 'value', label: '当前值', kind: 'text' },
    { key: 'options', label: '候选项', kind: 'lines', placeholder: '每行一项' },
    { key: 'prefix', label: '触发前缀', kind: 'text', placeholder: '@' },
    { key: 'separator', label: '分隔符', kind: 'text', placeholder: '空格' },
    { key: 'placeholder', label: '占位文案', kind: 'text' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  inputOtp: [
    { key: 'value', label: '默认值', kind: 'text' },
    { key: 'length', label: '位数', kind: 'number', min: 1, max: 12, step: 1 },
    { key: 'mask', label: '掩码显示', kind: 'bool' },
    { key: 'gap', label: '格子间距', kind: 'number', min: 0, max: 32, step: 1 },
    { key: 'placeholder', label: '占位文案', kind: 'text' },
    { key: 'size', label: '尺寸', kind: 'select', options: SIZE_OPTIONS },
    { key: 'disabled', label: '禁用', kind: 'bool' }
  ],
  menu: [
    { key: 'items', label: '菜单项', kind: 'lines', placeholder: '每行一项' },
    { key: 'value', label: '选中项 key', kind: 'text', placeholder: 'menu-1' },
    { key: 'mode', label: '方向', kind: 'select', options: optionsOf(MENU_MODES) },
    { key: 'collapsed', label: '折叠', kind: 'bool' },
    { key: 'indent', label: '缩进', kind: 'number', min: 8, max: 64, step: 4 }
  ],
  carousel: [
    { key: 'items', label: '轮播项', kind: 'lines', placeholder: '每行一项' },
    { key: 'autoplay', label: '自动播放', kind: 'bool' },
    { key: 'interval', label: '间隔(ms)', kind: 'number', min: 500, max: 20000, step: 100 },
    { key: 'showArrow', label: '显示箭头', kind: 'bool' },
    { key: 'showDots', label: '显示指示点', kind: 'bool' },
    { key: 'dotPlacement', label: '指示点位置', kind: 'select', options: PLACEMENT_OPTIONS },
    { key: 'effect', label: '切换效果', kind: 'select', options: optionsOf(CAROUSEL_EFFECTS) },
    { key: 'loop', label: '循环播放', kind: 'bool' }
  ]
};

export function b2PanelFields(type: B2UiType): readonly UiFieldDef[] {
  return FIELDS_B2[type] ?? [];
}

/** 面板字段回显（把 props 中原始值格式化为控件可读值） */
export function formatFieldValue(field: UiFieldDef, rawValue: unknown): string | number | boolean {
  switch (field.kind) {
    case 'bool':
      return typeof rawValue === 'boolean' ? rawValue : false;
    case 'number': {
      const n = typeof rawValue === 'number' ? rawValue : Number(rawValue);
      return Number.isFinite(n) ? n : '';
    }
    case 'select': {
      const value = typeof rawValue === 'string' ? rawValue : '';
      const allowed = field.options?.map(opt => opt.value) ?? [];
      return allowed.includes(value) ? value : (field.options?.[0]?.value ?? '');
    }
    case 'lines': {
      const list = Array.isArray(rawValue) ? rawValue : [];
      return list
        .filter((item): item is string => typeof item === 'string')
        .map(item => item.trim())
        .filter(Boolean)
        .join('\n');
    }
    case 'kvLines': {
      const list = Array.isArray(rawValue) ? rawValue : [];
      return list
        .map(item => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) return '';
          const record = item as Record<string, unknown>;
          const label = typeof record.label === 'string' ? record.label : '';
          const value = typeof record.value === 'string' ? record.value : '';
          return label || value ? `${label}=${value}` : '';
        })
        .filter(Boolean)
        .join('\n');
    }
    case 'rows2': {
      const list = Array.isArray(rawValue) ? rawValue : [];
      return list
        .map(item => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) return '';
          const record = item as Record<string, unknown>;
          const title = typeof record.title === 'string' ? record.title : '';
          const description = typeof record.description === 'string' ? record.description : '';
          return description ? `${title}|${description}` : title;
        })
        .filter(Boolean)
        .join('\n');
    }
    default:
      return typeof rawValue === 'string' ? rawValue : '';
  }
}

/** 面板输入 → 写回 props 的值（带校验与钳制；返回 ok=false 时面板显示错误，不写文档） */
export function parseFieldInput(field: UiFieldDef, rawInput: string): UiParseResult {
  if (field.kind === 'number') {
    const trimmed = rawInput.trim();
    if (!trimmed) return { ok: false, error: '请输入数字' };
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return { ok: false, error: '请输入合法数字' };
    const min = field.min ?? -Infinity;
    const max = field.max ?? Infinity;
    return { ok: true, value: Math.min(max, Math.max(min, n)) };
  }
  if (field.kind === 'lines') {
    const items = rawInput
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .slice(0, 100)
      .map(line => line.slice(0, 500));
    return { ok: true, value: items };
  }
  if (field.kind === 'kvLines') {
    const items: { label: string; value: string }[] = [];
    for (const line of rawInput.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const at = line.indexOf('=');
      if (at < 0) return { ok: false, error: '每行格式应为 label=value' };
      items.push({
        label: line.slice(0, at).trim().slice(0, 120),
        value: line
          .slice(at + 1)
          .trim()
          .slice(0, 500)
      });
      if (items.length >= 100) break;
    }
    return { ok: true, value: items };
  }
  if (field.kind === 'rows2') {
    const items: { title: string; description: string }[] = [];
    for (const line of rawInput.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const at = line.indexOf('|');
      const title = (at < 0 ? line : line.slice(0, at)).trim().slice(0, 200);
      const description =
        at < 0
          ? ''
          : line
              .slice(at + 1)
              .trim()
              .slice(0, 500);
      if (!title) return { ok: false, error: '每行格式应为 标题|描述' };
      items.push({ title, description });
      if (items.length >= 100) break;
    }
    return { ok: true, value: items };
  }
  if (field.kind === 'select') {
    const value = rawInput.trim();
    const allowed = field.options?.map(opt => opt.value) ?? [];
    if (!allowed.includes(value)) return { ok: false, error: '选项无效' };
    return { ok: true, value };
  }
  return { ok: true, value: rawInput.slice(0, field.kind === 'textarea' ? 20000 : 2000) };
}
