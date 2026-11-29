/**
 * OKR 通用关联 —— 业务对象类型的前后端词汇翻译 + 展示信息补全
 *
 * 20261110-chenweihua：为什么单独一个文件
 * 「关联业务对象」这条链路上有三件事在 KR 详情页和目标详情页完全一样，
 * 但后端和前端各用一套词汇、且都只有一半信息：
 *
 * 1. 类型码两套写法。落库的 `target_type` 是下划线口径（`key_result` / `flow_instance`），
 *    选择器组件的 `RelateType` 是驼峰口径（`keyResult` / `flowInstance`）。
 *    映射表只在这里写一份：两边各抄一份的话，将来后端加一档，漏改的那半会静默把
 *    `keyResult` 存成 `undefined`，接口照样 200，只是那条关联永远查不出来。
 * 2. 关联表只存 id，不存标题。后端 `fe_okr_relation` 是纯关系表，
 *    页面要显示「关联了什么」必须按 id 现取业务域详情 —— 取不到就退化成
 *    「类型 · #尾号」，绝不为标题去调列表接口做 N+1（详见 `loadRelateTitles`）。
 * 3. 哪些对象能跳回原详情页。任务/项目/合同/客户/目标/KR 有按 id 的详情路由，
 *    日程与流程实例没有，这里返回 null，页面据此不渲染链接。
 *
 * 中文标签直接读 `RELATE_MODULE_MAP[].label`，不再本地维护第二份字典：
 * 同一个 `contract` 在选择器里叫「合同」、在关联列表里叫「合约」，用户会以为是两种东西。
 */
import type { RouteLocationRaw } from 'vue-router';
import { fetchKeyResultById, fetchObjectiveById } from '@/service/api/okr';
import { fetchTaskDetail } from '@/service/api/collab-task';
import { fetchProjectDetail } from '@/service/api/project';
import { fetchContractDetail } from '@/service/api/oa';
import { fetchInstanceDetail } from '@/service/api/workflow/instance';
import { crmCustomerApi } from '@/service/api/crms';
import { RELATE_MODULE_MAP, type RelateType } from '@/components/relate-picker/modules';
import type { OkrRelationTargetCode } from '@/types/api/okr';

/**
 * 驼峰 → 下划线：八个类型全部枚举（Record 而非 Partial），
 * `RelateType` 少配一档就直接编译不过，比运行时兜底可靠。
 */
const TARGET_CODE_BY_TYPE: Record<RelateType, OkrRelationTargetCode> = {
  task: 'task',
  project: 'project',
  schedule: 'schedule',
  flowInstance: 'flow_instance',
  contract: 'contract',
  customer: 'customer',
  objective: 'objective',
  keyResult: 'key_result'
};

/** 下划线 → 驼峰：由上表反向生成，两张表永远同步 */
const RELATE_TYPE_BY_CODE = Object.fromEntries(
  Object.entries(TARGET_CODE_BY_TYPE).map(([type, code]) => [code, type as RelateType])
) as Record<OkrRelationTargetCode, RelateType>;

/** 后端不认识的类型码：返回 null，由调用方跳过，绝不退回 `task` 把脏数据写成合法关联 */
export function fromRelateTargetCode(code: string): RelateType | null {
  return (RELATE_TYPE_BY_CODE as Partial<Record<string, RelateType>>)[code] ?? null;
}

/** 前端类型码转落库值；同理未知值返回 null，不兜底成任意一档 */
export function toRelateTargetCode(type: RelateType): OkrRelationTargetCode | null {
  return TARGET_CODE_BY_TYPE[type] ?? null;
}

/** 关联列表项的中文标签 */
export function relateTypeLabel(type: RelateType): string {
  return RELATE_MODULE_MAP[type].label;
}

/** 八类全选（KR 详情页用：任务在面板里分流回老的 `fe_okr_task_link` 表） */
export const RELATE_ALL_TYPES: RelateType[] = [
  'task',
  'project',
  'schedule',
  'flowInstance',
  'contract',
  'customer',
  'objective',
  'keyResult'
];

/**
 * 去掉任务的七类（目标详情页用）。
 * 目标侧没有任务关联表可用（`fe_okr_task_link` 挂的是 keyResultId），
 * 给任务入口就等于「选了存不下」，故这里直接不开。
 */
export const OKR_RELATE_MODULES: RelateType[] = RELATE_ALL_TYPES.filter(type => type !== 'task');

/**
 * 关联对象 → 原详情页路由；null = 该类型没有按 id 的详情路由，不渲染链接。
 *
 * 20261110-chenweihua：地址逐条取自 `okr/graph` 已在用的那套映射（同一需求、同一口径，
 * 图谱能跳对的页面这里就能跳对）；客户详情走 query 而不是 path，与 CRM 现有实现一致。
 *  日程与流程实例刻意返回 null：
 * - 流程实例的详情页要 `dataId` + `formId` 两个参数，关联表里只有 instanceId，硬跳会白屏；
 * - 日程后端没有按 id 的查询端点，连标题都取不到，跳到列表页等于没跳。
 */
export function relateTargetRoute(type: RelateType, id: string): RouteLocationRaw | null {
  switch (type) {
    case 'task':
      return { path: `/collab-task/report/detail/${id}` };
    case 'project':
      // 20261128-chenweihua：旧项目详情页随模块下线，改跳新 PM 项目详情
      return { path: `/pm/projects/detail/${id}` };
    case 'contract':
      return { path: `/oa/contract/detail/${id}` };
    case 'customer':
      return { path: '/crms/customer/detail', query: { id } };
    case 'objective':
      return { path: '/okr/objective/detail', query: { id } };
    case 'keyResult':
      return { path: '/okr/key-result/detail', query: { id } };
    default:
      return null;
  }
}

/**
 * 取不到标题时的兜底文案：类型标签 + id 尾号，让用户至少知道这是一条什么东西、能去后台找。
 * 入参是标签文本而不是类型码，因为后端若加了第 9 档，这里要能原样显示后端码，
 * 绝不能用「未知类型」把一行真实存在的关联糊掉。
 */
export function relateFallbackTitle(label: string, id: string): string {
  return `${label} · #${id.slice(-6)}`;
}

/** 各业务域「按 id 取详情」的端点 + 标题字段优先级（后端字段名不统一，这里逐域声明） */
const TITLE_READERS: Record<RelateType, { load: (id: string) => Promise<unknown>; keys: string[] }> = {
  task: { load: fetchTaskDetail, keys: ['title'] },
  project: { load: fetchProjectDetail, keys: ['title', 'name'] },
  keyResult: { load: fetchKeyResultById, keys: ['title'] },
  objective: { load: fetchObjectiveById, keys: ['title'] },
  // 日程无按 id 的端点：永远走兜底文案，这里不调任何接口
  schedule: { load: () => Promise.resolve(null), keys: [] },
  flowInstance: { load: fetchInstanceDetail, keys: ['title'] },
  contract: { load: fetchContractDetail, keys: ['title', 'name'] },
  // crm 的 request 在服务层已剥过一层 data，返回体本身就是客户对象
  customer: { load: id => crmCustomerApi.detail(id), keys: ['customerName'] }
};

/**
 * 从「ApiResult / flat 请求结果 / 已剥壳对象」三种返回里取第一个有值的文本字段。
 *
 * 三个域各用一种壳，写死 `.data` 会有一半的类型永远取不到标题（界面全是兜底文案），
 * 所以先认 `data`、再认本体。字段名用名单而不是固定一个，同理：
 * 项目与合同是 name、其余是 title，部分对象两个都有。
 */
function firstText(payload: unknown, keys: string[]): string {
  const shell = (payload ?? {}) as Record<string, unknown>;
  const body = (('data' in shell ? shell.data : shell) ?? {}) as Record<string, unknown>;
  for (const key of keys) {
    const value = body[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

/** 关联行的身份键：同一 id 在不同类型下是两个对象，必须带上类型 */
export function relateKey(type: RelateType, id: string): string {
  return `${type}:${id}`;
}

export interface RelateTitleRef {
  type: RelateType;
  id: string;
}

/**
 * 批量补标题，返回 `relateKey(类型, id) → 标题` 的映射（取不到的键不会出现在结果里）。
 *
 * 取舍（改动前请先读）：
 * - 按 distinct 键并发，不串行。串行会让 N 条关联变成 N 个来回；这里用 map 内部自带
 *   try/catch，`Promise.all` 不会因单个失败整体 reject，等价于 allSettled 但不依赖 ES2020 lib。
 * - 失败只吞不报。被删除的对象、无权限的对象都会 404/403，弹一排错误提示是骚扰；
 *   页面显示兜底文案，用户要确认就去原模块看。
 * - 不为标题做任何列表接口兜底。按列表翻页找一个 id 是 N+1 的另一种写法，
 *   数据量一大就把详情页拖死，收益只是把「#尾号」换成标题，不值。
 */
export async function loadRelateTitles(refs: RelateTitleRef[]): Promise<Map<string, string>> {
  const distinct = new Map<string, RelateTitleRef>();
  // 空 id 是脏数据（关系表不该出现空 targetId），发出去只会多一个 404，这里直接丢掉；
  // 同 (类型, id) 的重复项靠 Map 的键天然合并，不需要先 has 再 set
  refs.filter(ref => ref.id).forEach(ref => distinct.set(relateKey(ref.type, ref.id), ref));
  const entries = await Promise.all(
    [...distinct].map(async ([key, ref]) => {
      const reader = TITLE_READERS[ref.type];
      if (!reader || !reader.keys.length) return null;
      try {
        const title = firstText(await reader.load(ref.id), reader.keys);
        return title ? ([key, title] as const) : null;
      } catch {
        return null;
      }
    })
  );
  const titles = new Map<string, string>();
  for (const entry of entries) {
    if (entry) titles.set(entry[0], entry[1]);
  }
  return titles;
}
