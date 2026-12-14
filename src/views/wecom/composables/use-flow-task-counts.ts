/**
 * 20261214-chenweihua：流程任务计数（GET /workflow/task/counts）的唯一取数与映射口径。
 *
 * 同一份计数有两个消费方，口径必须一致，故从 wecom-workbench.vue 抽到这里共用：
 *  1. wecom-workbench.vue —— 顶部问候/轮播/统计卡的「待办 N 项」，与卡片显示开关无关，页面挂载即取；
 *  2. wecom-calendar-todo.vue —— 待办/已办/抄送三个一级 tab 的角标 + 待办占比饼图的三类归属数。
 *
 * 两个宿主各自 onMounted 调一次 loadFlowTabCounts()，并不会多发一次请求：
 * fetchApprovalCountsShared 带 5s TTL 的在途去重（见 ./shared-request），同一时间窗内只落一次真实请求。
 */
import { ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import type { TodoOrigin } from '../data';
import { fetchApprovalCountsShared } from './shared-request';

/** 一级 tab：待办 / 已办 / 抄送（内部 key 沿用 'read'/'notify'，改 key 会牵动饼图口径） */
export type TodoReadFilter = 'todo' | 'read' | 'notify';

/** 一级 tab → /workflow/task/counts 的角标字段（与审批页 tab 角标同源同字段） */
const FLOW_TAB_COUNT_KEY: Record<TodoReadFilter, 'todoCount' | 'doneCount' | 'ccCount'> = {
  todo: 'todoCount',
  read: 'doneCount',
  notify: 'ccCount'
};

export function useFlowTaskCounts() {
  const authStore = useAuthStore();

  /** 一级 tab 角标数量（来自 /workflow/task/counts，与审批页一致） */
  const flowTabCounts = ref<Record<TodoReadFilter, number>>({ todo: 0, read: 0, notify: 0 });

  /**
   * 待办占比饼图的三类归属数，与角标同一次 /workflow/task/counts 请求取齐：
   * created=myApplyCount，handle=todoCount，cc=ccCount。
   */
  const todoOriginCounts = ref<Record<TodoOrigin, number>>({ created: 0, handle: 0, cc: 0 });

  /** 一次请求拿齐角标与饼图归属数（counts 接口本身就聚合了全部 tab，不必按 tab 发多次） */
  async function loadFlowTabCounts() {
    const userId = authStore.userInfo?.user?.userId;
    try {
      const { data, error } = await fetchApprovalCountsShared(userId ? String(userId) : undefined);
      if (error || !data) return;
      flowTabCounts.value = {
        todo: Number(data[FLOW_TAB_COUNT_KEY.todo]) || 0,
        read: Number(data[FLOW_TAB_COUNT_KEY.read]) || 0,
        notify: Number(data[FLOW_TAB_COUNT_KEY.notify]) || 0
      };
      todoOriginCounts.value = {
        created: Number(data.myApplyCount) || 0,
        handle: Number(data.todoCount) || 0,
        cc: Number(data.ccCount) || 0
      };
    } catch (err) {
      console.error('[Workbench] 流程任务角标加载失败:', err);
    }
  }

  return { flowTabCounts, todoOriginCounts, loadFlowTabCounts };
}
