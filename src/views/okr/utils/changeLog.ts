/**
 * OKR · 变更留痕视图合成（纯函数，不碰 store / 不发请求）
 *
 * 20261106-chenweihua：从页面里抽出来的原因有三个，每一个都会在页面上出错：
 *
 * 1. **前后值有两条完全不同的编码**。`OkrChangeRecorder.recordFieldChanges` 是
 *    「改了几个字段就写几条」，每条只放那个字段的标量 JSON（`8500` / `"标题"`），
 *    `fieldName` 非空；而 `recordCreate` / `recordDelete` 放的是**整对象快照**
 *    （`{"title":"…","weight":30,…}`），`fieldName` 为 null。
 *    旧页面对两者都用同一个正则去扫顶层键值，字段级的裸标量（`8500`）压根没有键，
 *    于是「改了目标值」这类最需要看的记录在界面上是空的。
 * 2. **jsonb 到前端是字符串**。Java 侧 `before_value` 声明成 `String` 且没挂 typeHandler，
 *    收到的永远是 JSON 文本，解析统一走 `parseChangeValue()`（解不出就原样返回，不改写）。
 * 3. **判据要落在 code 上，不是中文文案上**。动作是封闭枚举 `ChangeActionEnum`，
 *    旧页面用 `action.includes('目标值')` 这种字符串匹配来计数与配色 ——
 *    `action` 里根本没有中文（中文在 `changeReason`），于是四个统计卡恒为 0。
 *
 * 「不做深解析」这条老约束在这里仍然成立，但含义要说清楚：不深解析指的是
 * **不把快照 parse 成对象再回写**（留痕是事实，事实不改），展示时该 parse 就得 parse，
 * 否则界面上只剩一坨转义文本。
 */
import type { ChangeAction, OkrChangeLog } from '@/types/api/okr';
import { CHANGE_ACTION_LABEL, CHANGE_TARGET_LABEL } from '@/types/api/okr';
import { OKR_ACCENT, OKR_SEMANTIC } from '@/views/okr/tokens';
import { PLACEHOLDER } from './format';

/**
 * 把留痕的 jsonb 文本还原成可展示的值。
 *
 * 后端 `before_value` 是 jsonb 列、Java 侧声明为 `String` 且没挂 typeHandler，
 * 因此收到的是 **JSON 原文字符串**（整对象变更为 `{"progress":30}`，字段级为 `30`）。
 * 解得出对象就交给调用方渲染，解不出（本来就是个裸值）原样返回，不做改写。
 *
 * 20261106-chenweihua:实现放在纯函数层而不是 service/api ——
 * 留痕展示只吃字符串、不发请求，放进 service 就等于让每个用到它的页面都拖上 axios 依赖图。
 */
export function parseChangeValue(raw: string | null): unknown {
  if (raw === null || raw === '') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** 既不是字段级、也拆不出键时的行标签（手动补记的裸值会走到这里） */
const WHOLE_VALUE_FIELD = '整段值';

/** 一条留痕拆出来的单个字段对比 */
export interface ChangeDiff {
  /** 字段名（Java 实体属性名，camelCase），整对象快照里就是快照的键 */
  field: string;
  /** 字段中文名；字典没登记时等于 field 本身，让「后端加了字段而前端码表没跟上」在界面上可见 */
  label: string;
  before: string;
  after: string;
}

/**
 * 字段名 → 中文名。
 *
 * 键取自 `OkrChangeRecorder.trace()` 实际会遍历到的实体属性（审计列与
 * `NOT_TRACED` 里的 progress / currentValue / score 不会出现）。
 * 🔴 没登记的字段返回原始字段名而不是空 —— 留痕页上「变更了什么」是检索入口，
 * 显示成空白等于把这条记录变成无法检索。
 */
export const CHANGE_FIELD_LABEL: Record<string, string> = {
  // 周期
  cycleName: '周期名称',
  cycleCode: '周期编码',
  cycleType: '周期类型',
  startDate: '开始日期',
  endDate: '结束日期',
  weekCount: '总周数',
  status: '状态',
  isCurrent: '当前周期',
  remark: '备注',
  // 目标
  objectiveNo: '目标编号',
  title: '标题',
  description: '描述',
  parentId: '上级目标',
  level: '层级',
  objectiveType: '目标类型',
  weight: '权重(%)',
  ownerId: '负责人',
  deptId: '归属部门',
  projectId: '关联项目',
  projectNo: '项目编号',
  isPublic: '是否公开',
  visibility: '可见性',
  abandonReason: '放弃原因',
  sortOrder: '排序',
  // 关键结果
  krNo: 'KR 编号',
  cycleId: '所属周期',
  objectiveId: '所属目标',
  keyResultId: '所属 KR',
  metricType: '指标类型',
  krType: 'KR 类型',
  direction: '计分方向',
  unit: '单位',
  startValue: '起始值',
  targetValue: '目标值',
  confidence: '信心度',
  // 评分
  targetType: '评分对象类型',
  suggestScore: '建议分',
  finalScore: '最终分',
  scoreLevel: '达成档位',
  scoreBasis: '评分依据',
  adjustReason: '定稿理由',
  lockedFlag: '锁定标记',
  lockTime: '锁定时间',
  scorerId: '评分人',
  scoreTime: '评分时间',
  // 阻塞
  blockerType: '阻塞类型',
  severity: '严重程度',
  escalated: '是否升级',
  escalateTo: '升级给',
  escalateTime: '升级时间',
  resolveDesc: '解决方案',
  dueDate: '截止日期'
};

/** 动作 → 色点（PRD 的 create 绿 / update 蓝 / status 紫 / 退场红 / lock 深） */
const ACTION_COLOR: Record<ChangeAction, string> = {
  create: OKR_SEMANTIC.success,
  update: OKR_ACCENT.primary,
  delete: OKR_SEMANTIC.danger,
  abandon: OKR_SEMANTIC.danger,
  status_change: OKR_ACCENT.chart2,
  lock: OKR_ACCENT.primaryHover,
  link: OKR_SEMANTIC.info,
  unlink: OKR_SEMANTIC.info
};

/** 字典外的动作码回中性灰，而不是 undefined（undefined 会让整条 style 绑定失效） */
export function changeActionColor(action: ChangeAction | string): string {
  return ACTION_COLOR[action as ChangeAction] ?? OKR_SEMANTIC.info;
}

/** 动作中文文案；未登记的动作码原样显示 */
export function changeActionLabel(action: ChangeAction | string): string {
  return CHANGE_ACTION_LABEL[action as ChangeAction] ?? action;
}

/** 变更对象类型中文文案 */
export function changeTargetLabel(targetType: OkrChangeLog['targetType']): string {
  return CHANGE_TARGET_LABEL[targetType] ?? targetType;
}

/**
 * 快照值 → 展示文本。
 *
 * 与后端 `OkrChangeRecorder.formatValue()` 同口径的三个分支：
 * null 是「这一侧没有值」（新建时 before 恒为 null），空串是「改成了空」，
 * 两者在审计上是不同的事实，不能都显示成 `--`。
 */
export function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined) return PLACEHOLDER;
  if (typeof value === 'string') return value === '' ? '（空）' : value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value) ?? PLACEHOLDER;
  } catch {
    // 循环引用理论上到不了这里（快照来自数据库 JSON），保留兜底只为不抛穿渲染
    return String(value);
  }
}

/** 只有对象才拆得出键：解析后仍是标量文本时没有键可拆，只能原样展示 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 把一条留痕拆成「字段 / 变更前 / 变更后」若干行。
 *
 * - 字段级（`fieldName` 非空）：一行，两侧是标量 JSON；
 * - 整对象（新建 / 删除）：按快照的键展开，🔴 两侧都解析不出对象时退化为
 *   「整段原文各显示一行」，宁可把原始 JSON 摆出来，也不给一个空区块让人以为没改。
 */
export function buildChangeDiff(log: OkrChangeLog): ChangeDiff[] {
  const before = parseChangeValue(log.beforeValue);
  const after = parseChangeValue(log.afterValue);

  if (log.fieldName) {
    return [toDiff(log.fieldName, before, after)];
  }

  if (!isPlainObject(before) && !isPlainObject(after)) {
    const text = log.afterValue ?? log.beforeValue ?? '';
    if (!text) return [];
    return [toDiff(WHOLE_VALUE_FIELD, before, after)];
  }

  const keys = Array.from(new Set([...objectKeys(before), ...objectKeys(after)]));
  const diffs = keys
    .map(key => toDiff(key, objectValue(before, key), objectValue(after, key)))
    // 新建/删除快照里两侧都为空的键是「没填」，不是「变更」；列出来只会把真正有值的字段埋掉
    .filter(diff => !(diff.before === PLACEHOLDER && diff.after === PLACEHOLDER));
  if (diffs.length) return diffs;
  return [toDiff(WHOLE_VALUE_FIELD, before, after)];
}

/** 字段中文名 + 前后值 */
function toDiff(field: string, before: unknown, after: unknown): ChangeDiff {
  return {
    field,
    label: CHANGE_FIELD_LABEL[field] ?? field,
    before: formatChangeValue(before),
    after: formatChangeValue(after)
  };
}

function objectKeys(value: unknown): string[] {
  return isPlainObject(value) ? Object.keys(value) : [];
}

function objectValue(value: unknown, key: string): unknown {
  return isPlainObject(value) ? value[key] : undefined;
}

/**
 * 实体名称：字典命中的业务名称 → 快照里的标题 → ID。
 *
 * `nameById` 是一张跨类型的全局 ID 表（目标标题 / KR 标题 / 周期名放在一起即可）——
 * 这些 id 都是雪花 ID，天然不撞号，按类型分表只是把一次查表拆成三次分支。
 *
 * 🔴 查不到时显示 ID 而不是空串：「哪个对象被改了」是留痕页的主语。
 * 三级回落尤其为删除类留痕而设——被删的实体早已不在字典里，只有快照还留着名字，
 * 而「被删的是什么」正是那条记录唯一要看的东西。
 */
export function changeEntityName(log: OkrChangeLog, nameById: Map<string, string>): string {
  return nameById.get(log.targetId) ?? titleFromSnapshot(log) ?? `ID ${log.targetId}`;
}

/** 整对象快照里可当标题用的键（阻塞项有 title，评分记录没有 → 回落到 ID） */
function titleFromSnapshot(log: OkrChangeLog): string | null {
  const after = parseChangeValue(log.afterValue);
  const source = isPlainObject(after) ? after : parseChangeValue(log.beforeValue);
  if (!isPlainObject(source)) return null;
  const title = source.title ?? source.cycleName;
  return typeof title === 'string' && title.trim() ? title : null;
}

/** 统计：改过目标值的条数（`targetValue` 是 KR 三值基线里唯一由人工编辑的字段） */
export function countTargetValueChanges(logs: OkrChangeLog[]): number {
  return logs.filter(log => log.fieldName === 'targetValue').length;
}

const STATUS_ACTIONS: ChangeAction[] = ['status_change', 'abandon', 'lock', 'delete'];

/** 统计：状态类变更（状态流转 / 放弃 / 锁定 / 删除都算实体状态机上的移动） */
export function countStatusChanges(logs: OkrChangeLog[]): number {
  return logs.filter(log => STATUS_ACTIONS.includes(log.action)).length;
}

/** 统计：去重后的操作人（`operatorName` 可空，空的不算一个人） */
export function uniqueOperators(logs: OkrChangeLog[]): string[] {
  return Array.from(new Set(logs.map(log => log.operatorName).filter((name): name is string => Boolean(name))));
}

/** 变更原因（`changeReason`，后端为空时自己按字段生成描述，因此一般非空） */
export function changeReasonText(log: OkrChangeLog): string {
  return log.changeReason?.trim() ? log.changeReason : PLACEHOLDER;
}

/** 可搜索文本：动作 + 字段 + 原因 + 实体 + 前后值，一次算好供筛选与表格共用 */
export function changeSearchText(log: OkrChangeLog, entityName: string): string {
  const parts = [
    changeActionLabel(log.action),
    changeTargetLabel(log.targetType),
    log.fieldName ?? '',
    changeReasonText(log),
    entityName
  ];
  buildChangeDiff(log).forEach(diff => {
    parts.push(diff.label, diff.before, diff.after);
  });
  return parts.filter(part => Boolean(part) && part !== PLACEHOLDER).join(' ');
}
