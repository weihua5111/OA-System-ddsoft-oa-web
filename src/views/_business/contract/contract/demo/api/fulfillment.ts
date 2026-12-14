import { genSid, mockDb } from '../mock/db';
import { fuzzyMatch, pageSlice, request } from '../utils/request';
import type { FollowupRecord, FulfillmentTask, PageQuery, PageResult, TaskStatus } from '../types';

export interface TaskQuery extends PageQuery {
  keyword?: string;
  status?: TaskStatus;
  assignee?: string;
  overdue?: boolean;
}

export function getTaskLedger(
  query: TaskQuery
): Promise<PageResult<FulfillmentTask & { contractNo: string; contractName: string }>> {
  return request(() => {
    let list = mockDb.tasks.map(t => {
      const c = mockDb.contracts.find(x => x.id === t.contractId);
      return { ...t, contractNo: c?.contractNo ?? '', contractName: c?.name ?? '' };
    });
    if (query.keyword) list = fuzzyMatch(list, query.keyword, t => `${t.title} ${t.contractNo} ${t.contractName}`);
    if (query.status) list = list.filter(t => t.status === query.status);
    if (query.assignee) list = list.filter(t => t.assignee === query.assignee);
    if (query.overdue) list = list.filter(t => t.status === 'overdue');
    list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return pageSlice(list, query);
  });
}

export function getTaskSummary(): Promise<{
  todo: number;
  doing: number;
  done: number;
  overdue: number;
  total: number;
}> {
  return request(() => {
    const list = mockDb.tasks;
    return {
      todo: list.filter(t => t.status === 'todo').length,
      doing: list.filter(t => t.status === 'doing').length,
      done: list.filter(t => t.status === 'done').length,
      overdue: list.filter(t => t.status === 'overdue').length,
      total: list.length
    };
  });
}

export function addTask(input: Partial<FulfillmentTask> & { contractId: string }): Promise<FulfillmentTask> {
  return request(() => {
    const task: FulfillmentTask = {
      id: genSid('task'),
      contractId: input.contractId,
      title: input.title ?? '',
      type: input.type ?? 'other',
      assignee: input.assignee ?? '未分配',
      dueDate: input.dueDate ?? new Date().toISOString().slice(0, 10),
      status: input.status ?? 'todo',
      priority: input.priority ?? 'medium',
      progress: input.progress ?? 0,
      followupCount: 0,
      description: input.description
    };
    mockDb.tasks.push(task);
    return task;
  });
}

export function getFollowups(taskId: string): Promise<FollowupRecord[]> {
  return request(() => mockDb.followups.filter(f => f.taskId === taskId).sort((a, b) => a.time.localeCompare(b.time)));
}

export function addFollowupRecord(taskId: string, content: string): Promise<FollowupRecord> {
  return request(() => {
    const rec: FollowupRecord = {
      id: genSid('fol'),
      taskId,
      content,
      operator: '当前用户',
      time: new Date().toISOString().slice(0, 10)
    };
    mockDb.followups.push(rec);
    const t = mockDb.findById(mockDb.tasks, taskId);
    if (t) t.followupCount = (t.followupCount ?? 0) + 1;
    return rec;
  });
}
