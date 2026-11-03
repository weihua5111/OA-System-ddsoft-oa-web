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
 * 角色仍保留 setDemoRole 演示开关（后端尚未下发任务侧角色），默认 LEADER；
 * 但「本人是谁、本部门是哪个」一律取登录态（见 composables/currentUser.ts）。
 * 原先这两项取自 Mock 用户（id=u1、部门名=研发部），对接真实后端后会让数据范围过滤
 * 把真实任务全部滤掉（真实 userId 是数字、deptId 也是数字，永远不等于 u1/研发部）。
 */
import { computed, ref } from 'vue';
import type { GanttNode, PermAction, Role, RolePerm, Task } from '@/types/api/collab-task';
import { ROLE_PERM } from '@/types/api/collab-task';
import { getCurrentUserDeptId, getCurrentUserId } from './currentUser';

/** 当前生效角色（全局单例，便于跨组件共享同一判定结果） */
const roleRef = ref<Role>('LEADER');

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
   *
   * 注意：这里比对的是 deptId（数字串）而不是部门名——任务 VO 上的字段就是 deptId，
   * 早前拿后端不存在的部门名去比，DEPT 范围下等于「只看自己」，与权限配置不符。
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

  return { role, perm, can, canField, canSeeExternalComment, canSeeExternalFile, scopeTasks, scopeGantt, setDemoRole };
}
