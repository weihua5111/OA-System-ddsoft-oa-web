/**
 * 流程实例列表（/workflow/workflow/monitor、/workflow/workflow/mine）的展示值归一化。
 *
 * 20261107-修复：这两个页面沿用了旧前端的列字段名（startuser / urgency / curhandler /
 * curstep / startdate），但后端给的是「原始存储值」与「新 VO 字段名」：
 *   - startuser = fe_wf_inst_info.starter（userId / 登录名，不是姓名）
 *   - curhandler = fe_wf_inst_step.deal_user（逗号分隔的 userId）
 *   - urgency = general / urgent / very_urgent（英文枚举，不是中文）
 *   - InstInfoVO 用 startime / currentStepName，旧列读 startdate / curstep
 *
 * 口径对齐站内已有实现：
 *   - approval/index.vue 的 urgencyMap（general/urgent/very_urgent -> 一般/紧急/非常紧急）
 *   - tableFlowData.ts 的 normalizeUrgency（兼容中文旧值）与 adaptTaskToApproval 的字段兜底链
 *   - definition/columns.ts 的 creatorName：后端已 join 出姓名时直接用，不再反查
 *
 * 姓名反查走 /admin/userselector/list（仅登录即可，普通成员不会被 403），
 * 模块级缓存让监控页与我的流程页在一次会话里只发一次全量请求；
 * 失败时回落原始值，绝不阻断列表渲染。
 */
import { request } from '@/service/request';

/* 紧急程度 */

export interface UrgencyDisplay {
  label: string;
  type: 'default' | 'warning' | 'error';
}

const GENERAL_URGENCY: UrgencyDisplay = { label: '一般', type: 'default' };

/** 英文枚举 + 旧系统中文值 -> 中文标签与 NTag 颜色 */
const URGENCY_DISPLAY: Record<string, UrgencyDisplay> = {
  general: GENERAL_URGENCY,
  normal: GENERAL_URGENCY,
  一般: GENERAL_URGENCY,
  普通: GENERAL_URGENCY,
  urgent: { label: '紧急', type: 'warning' },
  紧急: { label: '紧急', type: 'warning' },
  very_urgent: { label: '非常紧急', type: 'error' },
  非常紧急: { label: '非常紧急', type: 'error' },
  加急: { label: '非常紧急', type: 'error' },
  特急: { label: '非常紧急', type: 'error' }
};

export function urgencyDisplay(raw?: string | null): UrgencyDisplay {
  const key = String(raw ?? '').trim();
  if (!key) return GENERAL_URGENCY;
  // 未知值原样显示但按「非紧急」着色，避免把编码值染成红色
  return URGENCY_DISPLAY[key] || { label: key, type: 'default' };
}

/* 详情页入口 */

/** 各列表页的字段名不统一（procId/procid、instId/instid），这里按同一份契约收口 */
export interface FlowDetailUrlParams {
  instId?: string | number | null;
  procId?: string | number | null;
  stepId?: string | number | null;
  taskId?: string | number | null;
  formId?: string | number | null;
  frmVer?: string | number | null;
}

/**
 * 生成流程详情页 URL。
 *
 * 20261202-修复：旧代码跳 `/flow/task/detail?...`，但路由表里从来没有 `/flow` 前缀，
 * 点击必然 404。现行唯一入口是 builtin.ts 的 `/workflow/form-detail/:instanceId/:definitionId(.*)`，
 * detail.vue 只从路径参数（或 query 的 instId/procId）取实例与定义 ID，
 * stepId/taskId/formId/frmVer 仍走 query。start/readOnly/stepName 已不再被详情页读取，不再透传。
 */
function hasQueryValue(value: string | number | null | undefined): boolean {
  return value !== undefined && value !== null && value !== '';
}

export function buildFlowDetailUrl(params: FlowDetailUrlParams): string {
  const instId = String(params.instId ?? '');
  const procId = String(params.procId ?? '');
  const query = new URLSearchParams();
  const pairs: [string, string | number | null | undefined][] = [
    ['stepId', params.stepId],
    ['taskId', params.taskId],
    ['formId', params.formId],
    ['frmVer', params.frmVer]
  ];
  for (const [key, value] of pairs) {
    if (hasQueryValue(value)) query.set(key, String(value));
  }
  const path = `/workflow/form-detail/${encodeURIComponent(instId)}/${encodeURIComponent(procId)}`;
  return query.toString() ? `${path}?${query}` : path;
}

/* 行字段兜底 */

/** 已完成 / 已取消 / 已结束 / 已作废：终态不再显示残留办理人 */
export function isEndedFlow(row: any): boolean {
  if (Number(row?.isEnd) === 1) return true;
  const status = Number(row?.status);
  // 20261130-chenweihua：4=已取消也是终态，漏掉会让取消的流程继续显示残留步骤办理人
  return status === 3 || status === 4 || status === 9 || status === 99;
}

/** 发起人：优先用后端已经 join 出的真实姓名，最后才用原始 ID/登录名 */
export function flowStarterOf(row: any): string {
  const value = row?.starterName || row?.startuserName || row?.startuser || row?.starter || '';
  return String(value ?? '').trim();
}

/** 当前办理人：TaskVO.currentHandler 与旧兼容接口 curhandler 都可能出现 */
export function flowCurrentHandlerOf(row: any): string {
  const value = row?.currentHandler || row?.curhandler || '';
  return String(value ?? '').trim();
}

/** 当前步骤：兼容 curstep / currentStepName / stepName */
export function flowCurrentStepOf(row: any): string {
  const value = row?.curstep || row?.currentStepName || row?.stepName || '';
  return String(value ?? '').trim() || '-';
}

/** 发起日期：兼容 startdate / startime / createTime，统一成 YYYY-MM-DD HH:mm:ss 形态 */
export function flowStartDateOf(row: any): string {
  const value = row?.startdate || row?.startime || row?.createTime || '';
  const text = String(value ?? '')
    .trim()
    .replace('T', ' ');
  return text ? text.slice(0, 19) : '-';
}

/**
 * 标题：兼容 name / instName / processName
 *
 * 20261127-chenweihua：顺序按「实例标题优先」排 ——
 * name（InstInfoVO，来自 fe_wf_inst_info.name）→ instName（TaskVO，后端同样取 name）
 * → processName（流程定义名，仅两者都缺失时兜底）。
 * 原实现把 processName 排在 instName 前面：行里只有 TaskVO 字段时会显示流程定义名，
 * 与流程详情页的实例标题不一致。
 */
export function flowTitleOf(row: any): string {
  const value = row?.name || row?.instName || row?.processName || '';
  return String(value ?? '').trim() || '-';
}

/* userId / 登录名 -> 姓名 */

interface UserSelectorRow {
  id?: string | number;
  userId?: string | number;
  name?: string;
  nickname?: string;
  username?: string;
}

/** 接口返回 R<{total, data: 数组}>，经 transform 后是 {total, data} 本体 */
interface UserSelectorPayload {
  total?: number;
  data?: unknown;
  rows?: unknown;
  list?: unknown;
}

/**
 * 兼容几种返回形状：数组本体、{total,data}、{rows}、{list}，
 * 以及 transform 未命中时的整个 R 对象 {code, msg, data:{total,data}}。
 */
function extractUserRows(payload: unknown): UserSelectorRow[] {
  if (Array.isArray(payload)) return payload as UserSelectorRow[];
  if (!payload || typeof payload !== 'object') return [];
  const value = payload as UserSelectorPayload;
  const candidates = [value.data, value.rows, value.list];
  for (const item of candidates) {
    if (Array.isArray(item)) return item as UserSelectorRow[];
  }
  const inner = value.data as { data?: unknown } | null;
  if (inner && Array.isArray(inner.data)) return inner.data as UserSelectorRow[];
  return [];
}

/** userId、id、登录名三种 key 都登记，starter / deal_user 两种存储形态都能命中 */
function buildUserDisplayNames(users: UserSelectorRow[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const user of users) {
    const name = String(user.name || user.nickname || user.username || '').trim();
    if (name) {
      [user.userId, user.id, user.username]
        .filter(key => key !== undefined && key !== null && String(key).trim() !== '')
        .forEach(key => {
          map[String(key)] = name;
        });
    }
  }
  return map;
}

let userDisplayNames: Record<string, string> = {};
let userDisplayNamesLoaded = false;
let userDisplayNamesAttempted = false;
let userDisplayNamesInflight: Promise<void> | null = null;

/** 拉取一次全量用户映射；并发调用共享同一个在途请求，失败不阻断列表 */
export async function ensureFlowUserDisplayNames(): Promise<void> {
  if (userDisplayNamesInflight) {
    await userDisplayNamesInflight;
    return;
  }
  if (userDisplayNamesLoaded || userDisplayNamesAttempted) return;

  userDisplayNamesInflight = (async () => {
    userDisplayNamesAttempted = true;
    try {
      const res = await request<UserSelectorPayload>({
        url: '/admin/userselector/list',
        method: 'get',
        params: { pageNum: 1, pageSize: 1000 }
      });
      if (res?.error) return;
      const map = buildUserDisplayNames(extractUserRows(res?.data));
      if (Object.keys(map).length > 0) {
        userDisplayNames = map;
        userDisplayNamesLoaded = true;
      }
    } catch {
      // 姓名映射失败：回落显示原始值，不抛错、不阻断监控/我的流程列表
    } finally {
      userDisplayNamesInflight = null;
    }
  })();

  await userDisplayNamesInflight;
}

function isRawUserId(part: string): boolean {
  return part !== '-' && !/[\u4E00-\u9FA5]/.test(part) && !userDisplayNames[part];
}

/** 该值是否还含有需要反查的 ID/登录名（按分隔后的每一段判断，混合值也能发现） */
export function needsFlowUserNameLookup(raw?: string | null): boolean {
  return String(raw ?? '')
    .split(/[,，;；\s]+/)
    .filter(Boolean)
    .some(isRawUserId);
}

/** 把单个或多个 userId/登录名转成中文姓名；已是中文姓名则原样保留 */
export function formatFlowUserNames(raw?: string | null): string {
  const value = String(raw ?? '').trim();
  if (!value) return '-';
  return value
    .split(/[,，;；\s]+/)
    .filter(Boolean)
    .map(part => {
      if (/[\u4E00-\u9FA5]/.test(part)) return part;
      return userDisplayNames[part] || part;
    })
    .join('、');
}
