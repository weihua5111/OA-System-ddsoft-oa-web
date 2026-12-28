/**
 * ECharts option 安全白名单校验器（STUDIO-AI-02-B1-WP1 核心安全要求）。
 *
 * 策略：
 *   1. 先 preclone：只接受纯数据（字符串/有限数/布尔/null/数组/纯对象），
 *      函数、Symbol、BigInt、undefined、非有限数、非纯对象（类实例/Date/Map）、循环引用一律拒绝；
 *   2. 再按声明式白名单逐层校验：未知字段直接拒绝（只允许数据/样式类字段）；
 *   3. 所有字符串值统一做危险内容检查：函数字符串（function ... / 箭头函数）、
 *      HTML 标签/内联事件属性、javascript:/vbscript:/data:text/html URL、CSS expression；
 *   4. 任何拒绝都返回错误列表（路径 + 原因），不抛给渲染层；渲染层降级为空态且不调用 echarts。
 *
 * 导出：validateChartOption / sanitizeChartOption / assertSafeChartOption / ChartOptionSecurityError。
 */
import { CHART_SERIES_TYPES } from './types';

export const MAX_CHART_OPTION_ERRORS = 32;

export class ChartOptionSecurityError extends Error {
  readonly errors: string[];

  constructor(errors: string[]) {
    super(`ECharts option 未通过安全白名单：${errors.slice(0, 5).join('；')}${errors.length > 5 ? ' …' : ''}`);
    this.name = 'ChartOptionSecurityError';
    this.errors = [...errors];
  }
}

interface Ctx {
  errors: string[];
}

interface Rule {
  validate(value: unknown, path: string, ctx: Ctx): boolean;
}

function fail(ctx: Ctx, message: string): false {
  if (ctx.errors.length < MAX_CHART_OPTION_ERRORS) ctx.errors.push(message);
  return false;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/* ------------------------------------------------------------------ */
/* 字符串危险内容检查                                                   */
/* ------------------------------------------------------------------ */

const DANGEROUS_STRINGS: ReadonlyArray<{ re: RegExp; reason: string }> = [
  { re: /^\s*(?:async\s+)?function\b/i, reason: '禁止函数字符串（以 function 开头）' },
  { re: /^\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/, reason: '禁止箭头函数字符串' },
  { re: /<\/?[a-zA-Z!/?]/, reason: '禁止 HTML 标签/内容' },
  { re: /\bon[a-z]+\s*=/i, reason: '禁止内联事件属性（on*=）' },
  { re: /(?:javascript|vbscript)\s*:/i, reason: '禁止脚本 URL（javascript:/vbscript:）' },
  { re: /data\s*:\s*text\/html/i, reason: '禁止 HTML data URL' },
  { re: /expression\s*\(/i, reason: '禁止 CSS expression' },
  { re: /\bnew\s+Function\b/i, reason: '禁止动态构造函数' }
];

/** 返回危险原因；安全返回 null */
export function unsafeChartStringReason(value: string): string | null {
  for (const item of DANGEROUS_STRINGS) {
    if (item.re.test(value)) return item.reason;
  }
  return null;
}

function checkSafeString(value: string, path: string, ctx: Ctx): boolean {
  const reason = unsafeChartStringReason(value);
  if (reason) return fail(ctx, `${path}: ${reason}`);
  return true;
}

/* ------------------------------------------------------------------ */
/* 基础规则构造器                                                       */
/* ------------------------------------------------------------------ */

function stringRule(): Rule {
  return {
    validate(value, path, ctx) {
      if (typeof value !== 'string') return fail(ctx, `${path}: 必须是字符串`);
      return checkSafeString(value, path, ctx);
    }
  };
}

function patternStringRule(re: RegExp, label: string): Rule {
  return {
    validate(value, path, ctx) {
      if (typeof value !== 'string') return fail(ctx, `${path}: 必须是${label}`);
      if (!checkSafeString(value, path, ctx)) return false;
      if (!re.test(value)) return fail(ctx, `${path}: 不符合${label}格式`);
      return true;
    }
  };
}

function numberRule(): Rule {
  return {
    validate(value, path, ctx) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return fail(ctx, `${path}: 必须是有限数值`);
      return true;
    }
  };
}

function booleanRule(): Rule {
  return {
    validate(value, path, ctx) {
      if (typeof value !== 'boolean') return fail(ctx, `${path}: 必须是布尔值`);
      return true;
    }
  };
}

function nullRule(): Rule {
  return {
    validate(value, path, ctx) {
      if (value !== null) return fail(ctx, `${path}: 必须为 null`);
      return true;
    }
  };
}

function enumRule(values: readonly string[]): Rule {
  const set = new Set(values);
  return {
    validate(value, path, ctx) {
      if (typeof value !== 'string') return fail(ctx, `${path}: 必须是字符串枚举值`);
      if (!checkSafeString(value, path, ctx)) return false;
      if (!set.has(value)) return fail(ctx, `${path}: 不在允许枚举内（${value}）`);
      return true;
    }
  };
}

function unionRule(...rules: Rule[]): Rule {
  return {
    validate(value, path, ctx) {
      for (const rule of rules) {
        const trial: Ctx = { errors: [] };
        if (rule.validate(value, path, trial)) return true;
      }
      const first = rules[0];
      const trial: Ctx = { errors: [] };
      if (first) first.validate(value, path, trial);
      return fail(ctx, trial.errors[0] ?? `${path}: 字段值不符合允许的类型`);
    }
  };
}

function arrayRule(item: Rule, maxLength: number): Rule {
  return {
    validate(value, path, ctx) {
      if (!Array.isArray(value)) return fail(ctx, `${path}: 必须是数组`);
      if (value.length > maxLength) return fail(ctx, `${path}: 数组长度超过上限 ${maxLength}`);
      let ok = true;
      for (let i = 0; i < value.length; i += 1) {
        if (!item.validate(value[i], `${path}[${i}]`, ctx)) ok = false;
      }
      return ok;
    }
  };
}

function objectRule(fields: Readonly<Record<string, Rule>>, options: { requireOneOf?: readonly string[] } = {}): Rule {
  return {
    validate(value, path, ctx) {
      if (!isPlainObject(value)) return fail(ctx, `${path}: 必须是纯对象`);
      let ok = true;
      for (const key of Object.keys(value)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
          ok = fail(ctx, `${path}.${key}: 禁止的字段名`);
          continue;
        }
        const rule = fields[key];
        if (!rule) {
          ok = fail(ctx, `${path}.${key}: 不在白名单字段内`);
          continue;
        }
        if (!rule.validate(value[key], `${path}.${key}`, ctx)) ok = false;
      }
      if (options.requireOneOf && options.requireOneOf.every(key => !(key in value))) {
        ok = fail(ctx, `${path}: 至少需要以下字段之一（${options.requireOneOf.join(', ')}）`);
      }
      return ok;
    }
  };
}

/* ------------------------------------------------------------------ */
/* 样式类复用规则                                                       */
/* ------------------------------------------------------------------ */

const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNC_COLOR = /^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.%,\s/+-]+\)$/i;
const NAMED_COLOR = /^[a-z]{3,20}$/i;

const colorRule: Rule = {
  validate(value, path, ctx) {
    if (typeof value !== 'string') return fail(ctx, `${path}: 颜色必须是字符串`);
    if (!checkSafeString(value, path, ctx)) return false;
    if (!HEX_COLOR.test(value) && !FUNC_COLOR.test(value) && !NAMED_COLOR.test(value)) {
      return fail(ctx, `${path}: 颜色格式不在允许范围（hex/rgb/hsl/颜色名）`);
    }
    return true;
  }
};

const positionRule = unionRule(
  numberRule(),
  patternStringRule(/^(?:left|center|right|top|middle|bottom|auto)$/i, '位置关键字'),
  patternStringRule(/^-?\d+(?:\.\d+)?%$/, '百分比位置')
);

const fontWeightRule = unionRule(numberRule(), enumRule(['normal', 'bold', 'bolder', 'lighter']));

const textStyleRule = objectRule({
  color: colorRule,
  fontSize: numberRule(),
  fontWeight: fontWeightRule,
  fontFamily: stringRule(),
  lineHeight: numberRule()
});

const lineStyleRule = objectRule({
  color: colorRule,
  width: numberRule(),
  type: enumRule(['solid', 'dashed', 'dotted']),
  opacity: numberRule(),
  curveness: numberRule()
});

const colorStopRule: Rule = {
  validate(value, path, ctx) {
    if (!Array.isArray(value) || value.length !== 2) return fail(ctx, `${path}: 需为 [比例, 颜色]`);
    const a = numberRule().validate(value[0], `${path}[0]`, ctx);
    const b = colorRule.validate(value[1], `${path}[1]`, ctx);
    return a && b;
  }
};

const colorStopsRule = arrayRule(colorStopRule, 8);

const gaugeLineStyleRule = objectRule({
  color: unionRule(colorRule, colorStopsRule),
  width: numberRule(),
  type: enumRule(['solid', 'dashed', 'dotted']),
  opacity: numberRule()
});

const itemStyleRule = objectRule({
  color: colorRule,
  borderColor: colorRule,
  borderWidth: numberRule(),
  borderRadius: unionRule(numberRule(), arrayRule(numberRule(), 4)),
  opacity: numberRule()
});

const labelRule = objectRule({
  show: booleanRule(),
  position: enumRule([
    'inside',
    'outside',
    'top',
    'left',
    'right',
    'bottom',
    'insideLeft',
    'insideRight',
    'insideTop',
    'insideBottom',
    'center'
  ]),
  color: colorRule,
  fontSize: numberRule(),
  fontWeight: fontWeightRule,
  formatter: stringRule(),
  rotate: numberRule(),
  distance: numberRule()
});

const axisPointerRule = objectRule({
  type: enumRule(['line', 'shadow', 'none']),
  lineStyle: lineStyleRule
});

/* ------------------------------------------------------------------ */
/* 数据项 / 连线规则（递归）                                             */
/* ------------------------------------------------------------------ */

function dataItemRule(depth: number): Rule {
  return {
    validate(value, path, ctx) {
      if (depth > 6) return fail(ctx, `${path}: 数据嵌套过深（超过 6 层）`);
      if (value === null || typeof value === 'boolean') return true;
      if (typeof value === 'number') {
        if (!Number.isFinite(value)) return fail(ctx, `${path}: 禁止非有限数值`);
        return true;
      }
      if (typeof value === 'string') return checkSafeString(value, path, ctx);
      if (Array.isArray(value)) {
        if (value.length > 2000) return fail(ctx, `${path}: 数据数组过长`);
        let ok = true;
        for (let i = 0; i < value.length; i += 1) {
          if (!dataItemRule(depth + 1).validate(value[i], `${path}[${i}]`, ctx)) ok = false;
        }
        return ok;
      }
      if (isPlainObject(value)) {
        const childrenRule: Rule = {
          validate: (v, p, c) => arrayRule(dataItemRule(depth + 1), 1000).validate(v, p, c)
        };
        return objectRule({
          name: stringRule(),
          value: unionRule(numberRule(), stringRule(), arrayRule(numberRule(), 10), nullRule()),
          children: childrenRule,
          itemStyle: itemStyleRule,
          label: labelRule,
          areaStyle: objectRule({ color: colorRule, opacity: numberRule() }),
          lineStyle: lineStyleRule,
          category: unionRule(stringRule(), numberRule()),
          symbolSize: numberRule(),
          id: stringRule(),
          source: unionRule(stringRule(), numberRule()),
          target: unionRule(stringRule(), numberRule())
        }).validate(value, path, ctx);
      }
      return fail(ctx, `${path}: 不支持的数据项类型`);
    }
  };
}

const linkItemRule = objectRule({
  source: unionRule(stringRule(), numberRule()),
  target: unionRule(stringRule(), numberRule()),
  value: numberRule(),
  lineStyle: objectRule({
    color: colorRule,
    width: numberRule(),
    type: enumRule(['solid', 'dashed', 'dotted']),
    opacity: numberRule(),
    curveness: numberRule()
  })
});

/* ------------------------------------------------------------------ */
/* 顶层组件规则                                                         */
/* ------------------------------------------------------------------ */

const titleRule = objectRule({
  text: stringRule(),
  subtext: stringRule(),
  left: positionRule,
  right: positionRule,
  top: positionRule,
  bottom: positionRule,
  textAlign: enumRule(['auto', 'left', 'center', 'right']),
  textStyle: textStyleRule,
  subtextStyle: textStyleRule
});

const tooltipRule = objectRule({
  show: booleanRule(),
  trigger: enumRule(['item', 'axis', 'none']),
  confine: booleanRule(),
  renderMode: enumRule(['richText']),
  backgroundColor: colorRule,
  borderColor: colorRule,
  borderWidth: numberRule(),
  formatter: stringRule(),
  textStyle: textStyleRule,
  axisPointer: axisPointerRule
});

const legendRule = objectRule({
  show: booleanRule(),
  type: enumRule(['plain', 'scroll']),
  orient: enumRule(['horizontal', 'vertical']),
  left: positionRule,
  right: positionRule,
  top: positionRule,
  bottom: positionRule,
  itemWidth: numberRule(),
  itemHeight: numberRule(),
  itemGap: numberRule(),
  selectedMode: unionRule(booleanRule(), enumRule(['single', 'multiple'])),
  data: arrayRule(unionRule(stringRule(), numberRule()), 200),
  textStyle: textStyleRule
});

const gridRule = objectRule({
  show: booleanRule(),
  left: positionRule,
  right: positionRule,
  top: positionRule,
  bottom: positionRule,
  containLabel: booleanRule(),
  backgroundColor: colorRule,
  borderColor: colorRule,
  borderWidth: numberRule()
});

const axisRule = objectRule({
  show: booleanRule(),
  type: enumRule(['category', 'value', 'time', 'log']),
  name: stringRule(),
  nameLocation: enumRule(['end', 'middle', 'start', 'center']),
  boundaryGap: unionRule(booleanRule(), arrayRule(unionRule(numberRule(), stringRule()), 2)),
  inverse: booleanRule(),
  min: unionRule(numberRule(), enumRule(['dataMin'])),
  max: unionRule(numberRule(), enumRule(['dataMax'])),
  interval: numberRule(),
  data: arrayRule(unionRule(stringRule(), numberRule()), 1000),
  axisLine: objectRule({ show: booleanRule(), lineStyle: lineStyleRule }),
  axisTick: objectRule({ show: booleanRule(), length: numberRule(), lineStyle: lineStyleRule }),
  axisLabel: objectRule({
    show: booleanRule(),
    color: colorRule,
    fontSize: numberRule(),
    rotate: numberRule(),
    interval: numberRule(),
    margin: numberRule(),
    fontWeight: fontWeightRule
  }),
  splitLine: objectRule({ show: booleanRule(), lineStyle: lineStyleRule }),
  splitArea: objectRule({ show: booleanRule(), areaStyle: objectRule({ color: arrayRule(colorRule, 8) }) }),
  nameTextStyle: textStyleRule
});

const radarRule = objectRule({
  indicator: arrayRule(objectRule({ name: stringRule(), max: numberRule(), min: numberRule() }), 50),
  shape: enumRule(['polygon', 'circle']),
  splitNumber: numberRule(),
  axisName: objectRule({ color: colorRule, fontSize: numberRule() }),
  splitLine: objectRule({ lineStyle: lineStyleRule }),
  splitArea: objectRule({ show: booleanRule(), areaStyle: objectRule({ color: arrayRule(colorRule, 8) }) }),
  axisLine: objectRule({ show: booleanRule(), lineStyle: lineStyleRule })
});

const visualMapRule = objectRule({
  min: numberRule(),
  max: numberRule(),
  calculable: booleanRule(),
  orient: enumRule(['horizontal', 'vertical']),
  left: positionRule,
  right: positionRule,
  top: positionRule,
  bottom: positionRule,
  itemWidth: numberRule(),
  itemHeight: numberRule(),
  seriesIndex: numberRule(),
  inRange: objectRule({ color: arrayRule(colorRule, 16) }),
  textStyle: textStyleRule
});

const primitiveRule = unionRule(stringRule(), numberRule(), booleanRule(), nullRule());

const recordRule = (valueRule: Rule, maxKeys: number): Rule => ({
  validate(value, path, ctx) {
    if (!isPlainObject(value)) return fail(ctx, `${path}: 必须是纯对象`);
    const keys = Object.keys(value);
    if (keys.length > maxKeys) return fail(ctx, `${path}: 字段数量超过上限 ${maxKeys}`);
    let ok = true;
    for (const key of keys) {
      if (!checkSafeString(key, `${path}.${key}`, ctx)) ok = false;
      if (!valueRule.validate(value[key], `${path}.${key}`, ctx)) ok = false;
    }
    return ok;
  }
});

const datasetRule = objectRule({
  dimensions: arrayRule(unionRule(stringRule(), numberRule()), 100),
  source: arrayRule(unionRule(arrayRule(primitiveRule, 200), recordRule(primitiveRule, 100)), 5000),
  seriesLayoutBy: enumRule(['column', 'row'])
});

const seriesRule = objectRule({
  type: enumRule(CHART_SERIES_TYPES),
  name: stringRule(),
  data: arrayRule(dataItemRule(0), 5000),
  itemStyle: itemStyleRule,
  lineStyle: lineStyleRule,
  label: labelRule,
  areaStyle: objectRule({ color: colorRule, opacity: numberRule() }),
  smooth: booleanRule(),
  stack: stringRule(),
  symbol: stringRule(),
  symbolSize: numberRule(),
  barWidth: numberRule(),
  barMaxWidth: numberRule(),
  radius: unionRule(stringRule(), arrayRule(unionRule(stringRule(), numberRule()), 4)),
  center: arrayRule(unionRule(stringRule(), numberRule()), 2),
  roseType: enumRule(['radius', 'area']),
  min: numberRule(),
  max: numberRule(),
  splitNumber: numberRule(),
  startAngle: numberRule(),
  endAngle: numberRule(),
  clockwise: booleanRule(),
  progress: objectRule({ show: booleanRule(), width: numberRule(), itemStyle: itemStyleRule }),
  axisLine: objectRule({ show: booleanRule(), lineStyle: gaugeLineStyleRule }),
  axisTick: objectRule({ show: booleanRule(), length: numberRule(), lineStyle: lineStyleRule }),
  axisLabel: objectRule({
    show: booleanRule(),
    color: colorRule,
    fontSize: numberRule(),
    rotate: numberRule(),
    interval: numberRule(),
    fontWeight: fontWeightRule
  }),
  splitLine: objectRule({ show: booleanRule(), lineStyle: lineStyleRule }),
  splitArea: objectRule({ show: booleanRule(), areaStyle: objectRule({ color: arrayRule(colorRule, 8) }) }),
  pointer: objectRule({ show: booleanRule(), width: numberRule() }),
  detail: objectRule({
    show: booleanRule(),
    color: colorRule,
    fontSize: numberRule(),
    fontWeight: fontWeightRule,
    formatter: stringRule(),
    offsetCenter: arrayRule(unionRule(stringRule(), numberRule()), 2)
  }),
  sort: enumRule(['ascending', 'descending', 'none']),
  gap: numberRule(),
  funnelAlign: enumRule(['center', 'left', 'right']),
  left: positionRule,
  right: positionRule,
  top: positionRule,
  bottom: positionRule,
  width: positionRule,
  height: positionRule,
  roam: booleanRule(),
  breadcrumb: objectRule({ show: booleanRule() }),
  layout: enumRule(['none', 'circular', 'force']),
  categories: arrayRule(objectRule({ name: stringRule() }), 100),
  links: arrayRule(linkItemRule, 2000)
});

/** 顶层 option 白名单 */
export const CHART_OPTION_RULE: Rule = objectRule(
  {
    color: arrayRule(colorRule, 32),
    backgroundColor: colorRule,
    title: titleRule,
    tooltip: tooltipRule,
    legend: legendRule,
    grid: gridRule,
    xAxis: unionRule(axisRule, arrayRule(axisRule, 4)),
    yAxis: unionRule(axisRule, arrayRule(axisRule, 4)),
    radar: radarRule,
    visualMap: visualMapRule,
    dataset: datasetRule,
    series: arrayRule(seriesRule, 24)
  },
  {
    requireOneOf: [
      'series',
      'dataset',
      'title',
      'tooltip',
      'legend',
      'grid',
      'xAxis',
      'yAxis',
      'radar',
      'visualMap',
      'color',
      'backgroundColor'
    ]
  }
);

/** 顶层允许的字段名（供单测/文档断言） */
export const CHART_OPTION_ALLOWED_KEYS: readonly string[] = [
  'color',
  'backgroundColor',
  'title',
  'tooltip',
  'legend',
  'grid',
  'xAxis',
  'yAxis',
  'radar',
  'visualMap',
  'dataset',
  'series'
];

/* ------------------------------------------------------------------ */
/* 预克隆：拒绝不可序列化/非纯数据值                                     */
/* ------------------------------------------------------------------ */

function preclone(value: unknown, path: string, errors: string[], depth: number): unknown {
  if (errors.length >= MAX_CHART_OPTION_ERRORS) return null;
  if (value === null) return null;
  const kind = typeof value;
  if (kind === 'string' || kind === 'boolean') return value;
  if (kind === 'number') {
    if (!Number.isFinite(value as number)) {
      errors.push(`${path}: 禁止非有限数值`);
      return null;
    }
    return value;
  }
  if (kind === 'function') {
    errors.push(`${path}: 禁止函数值`);
    return null;
  }
  if (kind !== 'object') {
    errors.push(`${path}: 不可序列化值（${kind}）`);
    return null;
  }
  if (depth > 14) {
    errors.push(`${path}: 嵌套层数超过上限`);
    return null;
  }
  if (Array.isArray(value)) {
    if (value.length > 50000) {
      errors.push(`${path}: 数组长度超过上限`);
      return null;
    }
    return value.map((item, index) => preclone(item, `${path}[${index}]`, errors, depth + 1));
  }
  if (!isPlainObject(value)) {
    errors.push(`${path}: 仅允许纯数据对象`);
    return null;
  }
  const keys = Object.keys(value);
  if (keys.length > 500) {
    errors.push(`${path}: 对象字段数量超过上限`);
    return null;
  }
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const cloned = preclone(value[key], `${path}.${key}`, errors, depth + 1);
    // defineProperty：避免 key 为 __proto__ 时触发原型 setter（随后由白名单拒绝）
    Object.defineProperty(out, key, { value: cloned, enumerable: true, writable: true, configurable: true });
  }
  return out;
}

export interface ChartOptionValidationResult {
  ok: boolean;
  /** 通过时返回经预克隆的纯数据 option；拒绝时为 null */
  option: Record<string, unknown> | null;
  errors: string[];
}

/**
 * 安全白名单入口：校验 + 返回深拷贝后的安全 option。
 * 不抛错；调用方据 ok 决定是否 setOption，拒绝时必须降级为空态。
 */
export function sanitizeChartOption(raw: unknown): ChartOptionValidationResult {
  const cloneErrors: string[] = [];
  const cloned = preclone(raw, 'option', cloneErrors, 0);
  if (cloneErrors.length > 0) return { ok: false, option: null, errors: cloneErrors };
  if (!isPlainObject(cloned)) return { ok: false, option: null, errors: ['option: 顶层必须是纯对象'] };
  const ctx: Ctx = { errors: [] };
  CHART_OPTION_RULE.validate(cloned, 'option', ctx);
  if (ctx.errors.length > 0) return { ok: false, option: null, errors: ctx.errors };
  return { ok: true, option: cloned, errors: [] };
}

/** 只返回错误列表（空数组=通过） */
export function validateChartOption(raw: unknown): string[] {
  return sanitizeChartOption(raw).errors;
}

/** 断言版本：不通过直接抛 ChartOptionSecurityError */
export function assertSafeChartOption(raw: unknown): Record<string, unknown> {
  const result = sanitizeChartOption(raw);
  if (!result.ok || !result.option) throw new ChartOptionSecurityError(result.errors);
  return result.option;
}
