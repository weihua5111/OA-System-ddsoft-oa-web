/**
 * 列表页的「归属页签」与「人员多选」取数口径
 *
 * 20261027-chenweihua：CRM 里有一批列表页长得几乎一样 —— 一层页签
 * （全部记录 / 我的记录 / 下属记录）+ 一行筛选 + 一张表 + 一条底栏，
 * 差别只在「人」这一列落到后端哪个字段：
 * - 记录域的通话记录：后端表里没有 owner_id，查询对象里的 ownerId 也不参与过滤 ⇒ 只能前端当前页过滤；
 * - 记录域的短信 / 导入 / 导出记录、群发任务：后端有 creator_id 且入参生效 ⇒ 单选可精确下发给后端。
 *
 * <p>页签定义与「多选人员 → 后端单值 / 前端当前页」的判断收在这一处，各域共用，
 * 免得各写一遍后口径不一致（同一份代码在几个页面上得出几种结论）。
 *
 * <p>「只能前端过滤」这件事必须**写给用户看**：只过滤已加载的这一页，
 * 翻页后筛选不再生效 —— 不写清楚就等于骗人。
 */
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';

/** 页签取值 */
export type ScopeTabKey = 'all' | 'mine' | 'subordinate';

/** 页签定义（顺序与原型截图一致：全部记录 / 我的记录 / 下属记录） */
export const SCOPE_TABS: { key: ScopeTabKey; label: string }[] = [
  { key: 'all', label: '全部记录' },
  { key: 'mine', label: '我的记录' },
  { key: 'subordinate', label: '下属记录' }
];

/** 页签取数口径 */
export interface ScopePlan {
  /** 下发给后端的操作人 id（creator_id） */
  creatorId?: string;
  /** 下发给后端的部门 id（dept_id） */
  deptId?: string;
  /** 是否只能在前端对已加载的这一页过滤 */
  clientOnly: boolean;
  /** 口径说明（写给用户看；clientOnly 时必须有） */
  note: string;
}

/**
 * 计算当前页签的取数口径。
 *
 * @param tab 当前页签
 * @param options 当前登录人 id / 部门 id，以及该域是否支持按操作人 id 过滤
 */
export function resolveScope(
  tab: ScopeTabKey,
  options: { currentUserId: string; currentDeptId: string; supportsCreatorId: boolean }
): ScopePlan {
  if (tab === 'all') {
    return { clientOnly: false, note: '' };
  }
  if (!options.supportsCreatorId) {
    return {
      clientOnly: true,
      note: '后端该模块的查询没有开放「操作人」入参（表里没有 owner_id），本页签当前只对已加载的这一页生效。'
    };
  }
  if (tab === 'mine') {
    if (!options.currentUserId) {
      return { clientOnly: true, note: '取不到当前登录人 id，「我的记录」当前只对已加载的这一页生效。' };
    }
    return { creatorId: options.currentUserId, clientOnly: false, note: '' };
  }
  if (!options.currentDeptId) {
    return { clientOnly: true, note: '取不到当前登录人部门，「下属记录」当前只对已加载的这一页生效。' };
  }
  return {
    deptId: options.currentDeptId,
    clientOnly: false,
    note: '「下属记录」按本部门可见口径取数 —— 后端没有部门树端口，下属范围降级为同部门。'
  };
}

/** 人员多选 → 查询条件 */
export interface PersonPlan {
  /** 单选且后端支持时可精确下发的操作人 id */
  creatorId?: string;
  /** 需要在前端过滤的姓名（多选或后端不支持时） */
  clientNames: string[];
  /** 口径说明 */
  note: string;
}

/**
 * 多选人员 → 查询条件。
 *
 * 20261027-chenweihua：后端查询入参只有**单个人员 id**（creator_id），
 * 原型的「人员选择组件/多选」能选多个：
 * - 选 0 个 → 不下发；
 * - 选 1 个且后端支持 → 下发，后端精确过滤；
 * - 选多个（或该域后端不支持）→ 改为前端对已加载的这一页过滤，并写明。
 */
export function resolvePerson(selected: CrmPickerOption[], supportsCreatorId: boolean): PersonPlan {
  if (!selected.length) return { clientNames: [], note: '' };
  if (supportsCreatorId && selected.length === 1) {
    return { creatorId: selected[0].value, clientNames: [], note: '' };
  }
  return {
    clientNames: selected.map(item => item.name ?? item.label),
    note: supportsCreatorId
      ? '后端「操作人」过滤入参只接受一个人，多选时改为对已加载的这一页过滤。'
      : '后端该模块的查询没有开放「操作人」入参，当前只对已加载的这一页生效。'
  };
}

/** 行上「人」的取值器 */
export interface RowGetters<T> {
  /** 操作人 id */
  userId: (row: T) => string | null | undefined;
  /** 部门 id */
  deptId: (row: T) => string | null | undefined;
}

/**
 * 按页签口径过滤当前页的行（后端表达不了时用）。
 *
 * 20261027-chenweihua：只过滤**已加载的这一页**，不假装是全量 ——
 * 页面上会把这句话写出来，用户才知道翻页后筛选不再生效。
 */
export function filterRowsByScope<T>(
  rows: T[],
  tab: ScopeTabKey,
  options: {
    getters: RowGetters<T>;
    currentUserId: string;
    currentDeptId: string;
  }
): T[] {
  if (tab === 'all') return rows;
  if (tab === 'mine') {
    if (!options.currentUserId) return rows;
    return rows.filter(row => String(options.getters.userId(row) ?? '') === options.currentUserId);
  }
  if (!options.currentDeptId) return rows;
  return rows.filter(row => String(options.getters.deptId(row) ?? '') === options.currentDeptId);
}

/** 按姓名过滤当前页的行（多选人员的后端口径） */
export function filterRowsByPersonName<T>(
  rows: T[],
  names: string[],
  getter: (row: T) => string | null | undefined
): T[] {
  if (!names.length) return rows;
  const set = new Set(names);
  return rows.filter(row => set.has(String(getter(row) ?? '')));
}
