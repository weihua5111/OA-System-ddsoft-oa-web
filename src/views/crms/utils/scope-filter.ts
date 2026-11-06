/**
 * 列表页的「归属页签」与「人员多选」取数口径
 *
 * 20261027-chenweihua：CRM 里有一批列表页长得几乎一样 —— 一层页签
 * （全部记录 / 我的记录 / 下属记录）+ 一行筛选 + 一张表 + 一条底栏，
 * 差别只在「人」这一列落到后端哪个字段。
 *
 * <p>20261106-chenweihua（审计 C-2）：页签这一档**改由后端算**。
 * 原先各页拿登录人在前端挑当前页，是因为那几张表的查询没有归属入参；
 * 现在 creator_id / caller_id / owner_id 都接进了 CrmDataScopeResolver，
 * 「谁的数据」由后端按登录人 + 部门判定，比前端从人员目录反查自己的部门可靠。
 * 所以页签只剩「翻译成契约里的 scope 发出去」这一件事 ——
 * 前端那套「只对已加载的这一页生效」的页签过滤整个删掉，不留半截口径。
 *
 * <p>**仍然要前端过滤的只剩一件事**：原型的「人员选择」是多选，
 * 后端的归属入参是单值。这条必须在页面上写给用户看 ——
 * 只过滤已加载的这一页，翻页后筛选不再生效；不写清楚就等于骗人。
 */
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmDataScope } from '@/types/api/crms';

/** 页签取值 */
export type ScopeTabKey = 'all' | 'mine' | 'subordinate';

/** 页签定义（顺序与原型截图一致：全部记录 / 我的记录 / 下属记录） */
export const SCOPE_TABS: { key: ScopeTabKey; label: string }[] = [
  { key: 'all', label: '全部记录' },
  { key: 'mine', label: '我的记录' },
  { key: 'subordinate', label: '下属记录' }
];

/**
 * 页签 → 契约 §2.2 的 scope。
 *
 * - `all` 只有超管真的拿到全量，其余由后端降级为「我的」（不是前端装看不见）；
 * - `subordinate` 后端降级为本部门可见（没有部门树端口）。
 */
const SCOPE_TAB_TO_DATA_SCOPE: Record<ScopeTabKey, CrmDataScope> = {
  all: 'all',
  mine: 'mine',
  subordinate: 'subordinate'
};

/** 页签 → 下发给后端的 scope */
export function scopeTabToDataScope(tab: ScopeTabKey): CrmDataScope {
  return SCOPE_TAB_TO_DATA_SCOPE[tab];
}

/** 人员多选 → 查询条件 */
export interface PersonPlan {
  /** 单选时可精确下发的操作人 id */
  creatorId?: string;
  /** 需要在前端过滤的姓名（多选时） */
  clientNames: string[];
  /** 口径说明 */
  note: string;
}

/**
 * 多选人员 → 查询条件。
 *
 * 20261027-chenweihua：后端查询入参只有**单个人员 id**，
 * 原型的「人员选择组件/多选」能选多个：
 * - 选 0 个 → 不下发；
 * - 选 1 个 → 下发，后端精确过滤；
 * - 选多个 → 改为前端对已加载的这一页过滤，并写明。
 */
export function resolvePerson(selected: CrmPickerOption[]): PersonPlan {
  if (!selected.length) return { clientNames: [], note: '' };
  if (selected.length === 1) {
    return { creatorId: selected[0].value, clientNames: [], note: '' };
  }
  return {
    clientNames: selected.map(item => item.name ?? item.label),
    note: '后端「操作人」过滤入参只接受一个人，多选时改为对已加载的这一页过滤。'
  };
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
