/**
 * 任务簇共享工具（20261127-chenweihua）
 * 状态/跃迁/错误口径统一放这里：列表行内编辑与抽屉必须用同一套工作流过滤，
 * 否则两处会出现「列表能转、抽屉不能转」的分裂。
 */
import { pmMemberApi } from '@/service/api/pm';
import { useAuthStore } from '@/store/modules/auth';
import type { PmConfig, PmTask, PmTransitionDef } from '@/types/api/pm';

export const PRIORITY_OPTIONS = [
  { label: 'P0 紧急', value: 'P0' },
  { label: 'P1 高', value: 'P1' },
  { label: 'P2 中', value: 'P2' },
  { label: 'P3 低', value: 'P3' }
];

export const STATUS_CATEGORY_OPTIONS = [
  { label: '待处理', value: 'todo' },
  { label: '进行中', value: 'doing' },
  { label: '已完成', value: 'done' },
  { label: '已关闭', value: 'closed' }
];

export const DEP_TYPE_OPTIONS = [
  { label: 'FS 完成-开始', value: 'FS' },
  { label: 'SS 开始-开始', value: 'SS' },
  { label: 'FF 完成-完成', value: 'FF' },
  { label: 'SF 开始-完成', value: 'SF' }
];

export const WORK_TYPE_OPTIONS = [
  { label: '开发', value: 'dev' },
  { label: '测试', value: 'test' },
  { label: '会议', value: 'meeting' },
  { label: '差旅', value: 'travel' },
  { label: '其他', value: 'other' }
];

/** 工作项类型选项（来自项目配置，缺配置时兜底 task） */
export function itemTypeOptions(config: PmConfig | null) {
  const types = config?.itemTypes?.length ? config.itemTypes : [{ key: 'task', name: '任务' }];
  return types.map(t => ({ label: t.name, value: t.key }));
}

export function statusName(config: PmConfig | null, itemType: string | undefined, key: string | undefined): string {
  if (!key) return '待处理';
  const statuses = config?.workflow?.[itemType || 'task']?.statuses;
  return statuses?.find(s => s.key === key)?.name || key;
}

export function statusCategory(config: PmConfig | null, itemType: string | undefined, key: string | undefined): string {
  const statuses = config?.workflow?.[itemType || 'task']?.statuses;
  return statuses?.find(s => s.key === key)?.category || 'todo';
}

/**
 * 合法跃迁：源状态匹配 + 角色过滤。
 * roles 为空表示不限角色；系统超管放行（与 useAuth.hasRole 的超管判定对齐）。
 */
export function legalTransitions(ctx: {
  config: PmConfig | null;
  itemType?: string;
  from?: string;
  roleCodes: string[];
  isSuper: boolean;
}): PmTransitionDef[] {
  const transitions = ctx.config?.workflow?.[ctx.itemType || 'task']?.transitions || [];
  return transitions.filter(t => {
    if (String(t.from) !== String(ctx.from || '')) return false;
    if (ctx.isSuper || !t.roles?.length) return true;
    return t.roles.some(r => ctx.roleCodes.includes(r));
  });
}

export function transitionOptions(ctx: {
  config: PmConfig | null;
  itemType?: string;
  from?: string;
  roleCodes: string[];
  isSuper: boolean;
}) {
  return legalTransitions(ctx).map(t => ({
    label: statusName(ctx.config, ctx.itemType, t.to),
    value: t.to
  }));
}

/** 当前用户在本项目的角色 + 是否系统超管（跃迁角色过滤用） */
export async function loadMyRoles(projectId: string): Promise<{ roleCodes: string[]; isSuper: boolean }> {
  const auth = useAuthStore();
  const roles = auth.userInfo.roles || [];
  const isSuper = roles.includes('superadmin') || roles.includes('admin');
  const uid = String(auth.userInfo.user?.userId ?? '');
  try {
    const members = (await pmMemberApi.list(projectId)) || [];
    const mine = members.filter(m => String(m.userId) === uid && m.roleCode);
    return { roleCodes: mine.map(m => String(m.roleCode)), isSuper };
  } catch {
    // 成员接口失败不阻塞页面：按无项目角色处理，后端仍会兜底校验
    return { roleCodes: [], isSuper };
  }
}

/** 已关闭任务禁编辑（FR-3.4，除 reopen 跃迁）；摘要任务日期禁直接编辑（FR-4.1） */
export function taskEditable(task: PmTask): boolean {
  return task.statusCategory !== 'closed';
}

export function isSummary(task: PmTask): boolean {
  return Boolean(task.children?.length);
}

interface HttpErrorLike {
  response?: { status?: number; data?: { code?: unknown; msg?: string } };
  message?: string;
}

function asHttpError(e: unknown): HttpErrorLike {
  return (e ?? {}) as HttpErrorLike;
}

/** 后端错误原文（环检测等业务错误要原样展示，不做二次翻译） */
export function errMsg(e: unknown): string {
  const err = asHttpError(e);
  return err.response?.data?.msg || err.message || '请求失败';
}

/** 乐观锁冲突：契约约定 code=409（HTTP 409 或业务码 409 都认） */
export function isConflict(e: unknown): boolean {
  const err = asHttpError(e);
  return err.response?.status === 409 || String(err.response?.data?.code ?? '') === '409';
}

export function flattenTasks(tasks: PmTask[]): PmTask[] {
  const out: PmTask[] = [];
  const walk = (list: PmTask[]) => {
    list.forEach(t => {
      out.push(t);
      if (t.children?.length) walk(t.children);
    });
  };
  walk(tasks);
  return out;
}

export interface TaskFilters {
  keyword: string;
  statusCategory: string | null;
  assigneeId: string | null;
  priority: string | null;
  iterationId: string | null;
  itemType: string | null;
}

export function emptyFilters(): TaskFilters {
  return { keyword: '', statusCategory: null, assigneeId: null, priority: null, iterationId: null, itemType: null };
}

/**
 * 树模式客户端过滤：/pm/task/tree 只收 projectId+iterationId，
 * 其余条件在前端裁剪——保留命中节点及其祖先，否则子任务命中时父链断裂。
 */
export function filterTree(tasks: PmTask[], f: TaskFilters): PmTask[] {
  const kw = f.keyword.trim().toLowerCase();
  const match = (t: PmTask): boolean => {
    if (kw && !`${t.title}${t.taskCode || ''}`.toLowerCase().includes(kw)) return false;
    if (f.statusCategory && t.statusCategory !== f.statusCategory) return false;
    if (f.assigneeId && String(t.assigneeId ?? '') !== String(f.assigneeId)) return false;
    if (f.priority && t.priority !== f.priority) return false;
    if (f.itemType && t.itemType !== f.itemType) return false;
    return true;
  };
  const hasFilter = Boolean(kw || f.statusCategory || f.assigneeId || f.priority || f.itemType);
  if (!hasFilter) return tasks;
  const walk = (list: PmTask[]): PmTask[] => {
    const out: PmTask[] = [];
    for (const t of list) {
      const children = t.children?.length ? walk(t.children) : [];
      if (match(t) || children.length) {
        // 显式标注 PmTask，避免对象字面量把可选 children 变必选导致谓词收窄失败
        const node: PmTask = { ...t };
        node.children = children.length ? children : t.children;
        out.push(node);
      }
    }
    return out;
  };
  return walk(tasks);
}

/** 批量结果逐条口径：契约 BatchResultVO 字段未在前端类型中定义，做防御性收窄 */
export function batchOutcome(item: Record<string, unknown>): { ok: boolean; label: string; msg: string } {
  const label = String(item.taskCode ?? item.title ?? item.id ?? '');
  const msg = String(item.message ?? item.msg ?? item.error ?? '');
  const ok = item.success !== false && !item.error;
  return { ok, label, msg };
}
