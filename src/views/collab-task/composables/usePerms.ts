/**
 * 权限 composable（§4 权限细化，F-P4-05）
 *
 * 集中承载「功能 / 数据 / 字段 / 评论 / 文件」五类权限的判定：
 * - 功能权限：按操作位（PermAction）控制按钮显隐；
 * - 数据权限：按范围（本人/本部门/全部）过滤任务列表；
 * - 字段权限：控制成本/工时/项目等敏感字段列显隐；
 * - 评论可见范围：控制能否查看/发布外部评论；
 * - 文件权限：控制能否查看外部文件。
 *
 * Mock 阶段当前角色取自 CURRENT_USER.role，并提供 setDemoRole 便于无后端演示差异；
 * 对接真实登录态后，仅需将 role 改由后端会话下发即可，判定逻辑不变。
 */
import { computed, ref } from 'vue';
import type { GanttNode, PermAction, Role, RolePerm, Task } from '@/types/api/collab-task';
import { ROLE_PERM } from '@/types/api/collab-task';
import { CURRENT_USER } from '@/views/collab-task/mock/store';

/** 当前生效角色（全局单例，便于跨组件共享同一判定结果） */
const roleRef = ref<Role>(CURRENT_USER.role || 'MEMBER');

/** 切换演示角色（用于无后端时演示权限差异，真实环境由登录态决定） */
export function setDemoRole(role: Role) {
  roleRef.value = role;
}

/** 读取当前演示角色 */
export function getCurrentRole(): Role {
  return roleRef.value;
}

export function usePerms() {
  const role = computed<Role>(() => roleRef.value);
  const perm = computed<RolePerm>(() => ROLE_PERM[role.value] || ROLE_PERM.MEMBER);

  /** 功能权限：是否允许执行某操作 */
  const can = (action: PermAction): boolean => perm.value.actions.includes(action);

  /** 字段权限：是否可见某字段（成本/工时/项目） */
  const canField = (field: keyof RolePerm['fields']): boolean => perm.value.fields[field];

  /** 评论可见范围：是否可见/可发布外部评论 */
  const canSeeExternalComment = (): boolean => perm.value.externalComment;

  /** 文件权限：是否可见外部文件 */
  const canSeeExternalFile = (): boolean => perm.value.externalFile;

  /**
   * 数据权限：按范围过滤任务（本人 SELF / 本部门 DEPT / 全部 ALL）。
   * 无 deptId 关联的任务，在 DEPT 范围下仅保留本人负责/创建/参与的记录。
   */
  const scopeTasks = (tasks: Task[], currentUserId = CURRENT_USER.id, dept = CURRENT_USER.deptName): Task[] => {
    if (perm.value.dataScope === 'ALL') return tasks;
    if (perm.value.dataScope === 'DEPT' && dept) {
      return tasks.filter(
        t =>
          t.assigneeId === currentUserId ||
          t.creatorId === currentUserId ||
          t.participantIds.includes(currentUserId) ||
          t.deptId === dept
      );
    }
    return tasks.filter(
      t => t.assigneeId === currentUserId || t.creatorId === currentUserId || t.participantIds.includes(currentUserId)
    );
  };

  /** 数据权限（树形版）：按范围过滤甘特/结构图/思维导图的层级树 */
  const scopeGantt = (
    nodes: GanttNode[],
    currentUserId = CURRENT_USER.id,
    dept = CURRENT_USER.deptName
  ): GanttNode[] => {
    if (perm.value.dataScope === 'ALL') return nodes;
    const keep = (t: Task): boolean => {
      if (perm.value.dataScope === 'DEPT' && dept) {
        return (
          t.assigneeId === currentUserId ||
          t.creatorId === currentUserId ||
          t.participantIds.includes(currentUserId) ||
          t.deptId === dept
        );
      }
      return (
        t.assigneeId === currentUserId || t.creatorId === currentUserId || t.participantIds.includes(currentUserId)
      );
    };
    return nodes
      .map(n => ({ ...n, children: n.children?.length ? scopeGantt(n.children, currentUserId, dept) : n.children }))
      .filter(n => keep(n) || (n.children?.length || 0) > 0);
  };

  return { role, perm, can, canField, canSeeExternalComment, canSeeExternalFile, scopeTasks, scopeGantt, setDemoRole };
}
