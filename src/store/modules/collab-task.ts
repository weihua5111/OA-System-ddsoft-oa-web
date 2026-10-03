/**
 * 协同任务管理系统 - Pinia 状态
 *
 * 职责（§8.1 / §13.7）：
 * - 维护跨视图共享的查询条件与视图偏好；
 * - 记录最近访问任务（个人工作台「最近访问」数据源）；
 * - 维护变更版本号：任何视图写入数据后 bump()，其余视图 watch 后自动刷新（多视图同源）。
 */
import { ref } from 'vue';
import { defineStore } from 'pinia';
import { getLocale } from '@/utils/format';
import type { Task, TaskQuery } from '@/types/api/collab-task';

export const useCollabTaskStore = defineStore('collab-task', () => {
  /** 当前查询条件（列表/看板/甘特等视图共享） */
  const query = ref<TaskQuery>({ page: 1, pageSize: 50 });

  /** 最近访问任务（个人工作台用） */
  const recentVisits = ref<{ id: string; title: string; time: string }[]>([]);

  /** 数据变更版本号：写入后 +1，视图 watch 刷新 */
  const version = ref(0);

  /** 记录一次任务访问（去重置顶，最多 10 条） */
  function visit(task: Pick<Task, 'id' | 'title'>) {
    recentVisits.value = [
      { id: task.id, title: task.title, time: new Date().toLocaleString(getLocale()) },
      ...recentVisits.value.filter(v => v.id !== task.id)
    ].slice(0, 10);
  }

  /** 通知各视图数据已变更 */
  function bump() {
    version.value += 1;
  }

  /** 重置查询条件 */
  function resetQuery() {
    query.value = { page: 1, pageSize: 50 };
  }

  return { query, recentVisits, version, visit, bump, resetQuery };
});
