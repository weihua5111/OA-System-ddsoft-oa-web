/**
 * 权限 composable（§4 权限细化，F-P4-05 → 20261115-chenweihua 生产化接线 P0-03/04）
 *
 * - 功能权限 can()：hasAuth + perms.ts 常量（服务端真实权限集），不再由本地角色矩阵决定按钮显隐；
 * - 角色 / 数据范围：服务端 /oa/task/perm/scope 下发（模块级一次性懒加载缓存），
 *   加载完成前按 MEMBER 最低权限兜底（fail-closed），加载失败保持 MEMBER 并 console.warn；
 * - 字段可见性 / 评论文件范围：沿用角色矩阵（ROLE_PERM），角色取自服务端；
 * - 「本人是谁、本部门是哪个」一律取登录态（见 composables/currentUser.ts）。
 *
 * 原 setDemoRole 演示角色切换已移除：生产页面不允许前端伪造角色。
 */
import { computed, ref } from 'vue';
import { fetchTaskPermScope } from '@/service/api/collab-task';
import { useAuth } from '@/hooks/business/auth';
import type { DataScope, GanttNode, PermAction, Role, RolePerm, Task, TaskPermScope } from '@/types/api/collab-task';
import { ROLE_PERM } from '@/types/api/collab-task';
import { TASK_PERMS } from '../perms';
import { getCurrentUserDeptId, getCurrentUserId } from './currentUser';

/** 服务端作用域（模块级单例缓存；null=尚未加载，按 MEMBER 兜底） */
const serverScope = ref<TaskPermScope | null>(null);
let scopePromise: Promise<void> | null = null;

function ensureScope(): Promise<void> {
  if (!scopePromise) {
    scopePromise = fetchTaskPermScope()
      .then(res => {
        serverScope.value = res.data;
      })
      .catch(() => {
        console.warn('[collab-task] 权限作用域加载失败，按 MEMBER 最低权限处理');
      });
  }
  return scopePromise;
}

/** 操作位 → 服务端权限码（单一事实源 perms.ts，与后端 @SaCheckPermission 对齐） */
const ACTION_CODE: Record<PermAction, string> = {
  'task:create': TASK_PERMS.create.code,
  'task:update': TASK_PERMS.update.code,
  'task:delete': TASK_PERMS.remove.code,
  'task:assign': TASK_PERMS.assign.code,
  'task:batch': TASK_PERMS.update.code,
  'task:accept': TASK_PERMS.accept.code,
  'task:audit': TASK_PERMS.audit.code,
  'task:export': TASK_PERMS.export.code,
  'task:share': TASK_PERMS.share.code
};

const SCOPE_MAP: Record<TaskPermScope['dataScope'], DataScope> = {
  self: 'SELF',
  dept: 'DEPT',
  deptAndChild: 'DEPT',
  custom: 'DEPT',
  all: 'ALL'
};

export function usePerms() {
  ensureScope();
  const { hasAuth } = useAuth();

  const role = computed<Role>(() => serverScope.value?.role ?? 'MEMBER');
  const perm = computed<RolePerm>(() => {
    const base = ROLE_PERM[role.value] || ROLE_PERM.MEMBER;
    const scope = serverScope.value;
    return scope ? { ...base, dataScope: SCOPE_MAP[scope.dataScope] } : base;
  });

  /** 功能权限：服务端权限集判定（超管通配符由 hasAuth 内部处理） */
  const can = (action: PermAction): boolean => hasAuth(ACTION_CODE[action]);

  /** 字段权限：是否可见某字段（成本/工时/项目） */
  const canField = (field: keyof RolePerm['fields']): boolean => perm.value.fields[field];

  /** 评论可见范围：是否可见/可发布外部评论 */
  const canSeeExternalComment = (): boolean => perm.value.externalComment;

  /** 文件权限：是否可见外部文件 */
  const canSeeExternalFile = (): boolean => perm.value.externalFile;

  /**
   * 数据权限：按范围过滤任务（本人 SELF / 本部门 DEPT / 全部 ALL）。
   * 无 deptId 关联的任务，在 DEPT 范围下仅保留本人负责/创建/参与的记录。
   * 注意：服务端 applyDataScope 已强制本人/全部范围，这里只是展示层二次收敛。
   */
  const scopeTasks = (tasks: Task[], currentUserId = getCurrentUserId(), deptId = getCurrentUserDeptId()): Task[] => {
    if (perm.value.dataScope === 'ALL') return tasks;
    if (perm.value.dataScope === 'DEPT' && deptId) {
      return tasks.filter(
        t =>
          t.assigneeId === currentUserId ||
          t.creatorId === currentUserId ||
          t.participantIds.includes(currentUserId) ||
          t.deptId === deptId
      );
    }
    return tasks.filter(
      t => t.assigneeId === currentUserId || t.creatorId === currentUserId || t.participantIds.includes(currentUserId)
    );
  };

  /** 数据权限（树形版）：按范围过滤甘特/结构图/思维导图的层级树 */
  const scopeGantt = (
    nodes: GanttNode[],
    currentUserId = getCurrentUserId(),
    deptId = getCurrentUserDeptId()
  ): GanttNode[] => {
    if (perm.value.dataScope === 'ALL') return nodes;
    const keep = (t: Task): boolean => {
      if (perm.value.dataScope === 'DEPT' && deptId) {
        return (
          t.assigneeId === currentUserId ||
          t.creatorId === currentUserId ||
          t.participantIds.includes(currentUserId) ||
          t.deptId === deptId
        );
      }
      return (
        t.assigneeId === currentUserId || t.creatorId === currentUserId || t.participantIds.includes(currentUserId)
      );
    };
    return nodes
      .map(n => ({ ...n, children: n.children?.length ? scopeGantt(n.children, currentUserId, deptId) : n.children }))
      .filter(n => keep(n) || (n.children?.length || 0) > 0);
  };

  return { role, perm, can, canField, canSeeExternalComment, canSeeExternalFile, scopeTasks, scopeGantt };
}
