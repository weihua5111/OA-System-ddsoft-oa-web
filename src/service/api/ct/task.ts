/**
 * ct 任务 API（20261116 T0-08，对接 /oa/ct/task/*）
 * 失败一律上抛（全局拦截器报错），无 mock 兜底；数值转换只在 types/api/ct 的 map 层。
 */
import { request as flatRequest } from '@/service/request';
import type {
  CtDependency,
  CtDependencyVO,
  CtPage,
  CtPageVO,
  CtStats,
  CtStatsVO,
  CtTask,
  CtTaskCreateCmd,
  CtTaskQuery,
  CtTaskUpdateCmd,
  CtTaskVO
} from '@/types/api/ct';
import { mapCtDependency, mapCtPage, mapCtStats, mapCtTask } from '@/types/api/ct';

async function ctReq<T>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/** 查询参数序列化：数组转逗号串（Spring List 绑定口径），空值剔除 */
function toParams(query: CtTaskQuery): Record<string, string | number | boolean> {
  const p: Record<string, string | number | boolean> = {
    pageNum: query.pageNum ?? 1,
    pageSize: query.pageSize ?? 20
  };
  const optional: Array<[keyof CtTaskQuery, string | number | boolean | undefined]> = [
    ['keyword', query.keyword],
    ['ownerId', query.ownerId],
    ['creatorId', query.creatorId],
    ['setId', query.setId],
    ['projectId', query.projectId],
    ['parentId', query.parentId],
    ['typeCode', query.typeCode],
    ['involvedUserId', query.involvedUserId],
    ['dueFrom', query.dueFrom],
    ['dueTo', query.dueTo],
    ['orderBy', query.orderBy],
    ['orderAsc', query.orderAsc],
    ['rootOnly', query.rootOnly || undefined],
    ['overdueOnly', query.overdueOnly || undefined],
    ['blockedOnly', query.blockedOnly || undefined],
    ['statusCodes', query.statusCodes?.length ? query.statusCodes.join(',') : undefined],
    ['priorities', query.priorities?.length ? query.priorities.join(',') : undefined]
  ];
  for (const [key, value] of optional) {
    if (value !== undefined && value !== '') p[key] = value;
  }
  return p;
}

export function fetchCtTaskPage(query: CtTaskQuery): Promise<CtPage<CtTask>> {
  return ctReq<CtPageVO<CtTaskVO>>({ url: '/oa/ct/task/page', method: 'get', params: toParams(query) }).then(vo =>
    mapCtPage(vo, mapCtTask)
  );
}

export function fetchCtTaskStatistics(query: CtTaskQuery): Promise<CtStats> {
  return ctReq<CtStatsVO>({ url: '/oa/ct/task/statistics', method: 'get', params: toParams(query) }).then(mapCtStats);
}

export function fetchCtTaskDetail(id: string): Promise<CtTask> {
  return ctReq<CtTaskVO>({ url: `/oa/ct/task/detail/${id}`, method: 'get' }).then(mapCtTask);
}

export function fetchCtTaskDetailByNo(taskNo: string): Promise<CtTask> {
  return ctReq<CtTaskVO>({ url: `/oa/ct/task/detail/no/${taskNo}`, method: 'get' }).then(mapCtTask);
}

export function fetchCtChildren(parentId: string): Promise<CtTask[]> {
  return ctReq<CtTaskVO[]>({ url: `/oa/ct/task/children/${parentId}`, method: 'get' }).then(list =>
    (list || []).map(mapCtTask)
  );
}

export function createCtTask(cmd: CtTaskCreateCmd): Promise<string> {
  return ctReq<string>({ url: '/oa/ct/task/create', method: 'post', data: cmd });
}

export function updateCtTask(cmd: CtTaskUpdateCmd): Promise<void> {
  return ctReq<null>({ url: '/oa/ct/task/update', method: 'put', data: cmd });
}

export function deleteCtTasks(ids: string[]): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/delete/${ids.join(',')}`, method: 'delete' });
}

export function copyCtTask(id: string): Promise<string> {
  return ctReq<string>({ url: `/oa/ct/task/copy/${id}`, method: 'post' });
}

export function assignCtTask(id: string, newOwnerId: string): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/assign/${id}`, method: 'put', params: { newOwnerId } });
}

/** 状态流转唯一入口（守卫服务端装配，拒绝原因由后端 msg 给出） */
export function transitCtTask(id: string, toCode: string): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/transit/${id}`, method: 'put', params: { toCode } });
}

export function updateCtProgress(id: string, value: number): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/progress/${id}`, method: 'put', params: { value } });
}

export function blockCtTask(id: string, reason?: string): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/block/${id}`, method: 'put', params: { reason } });
}

export function unblockCtTask(id: string): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/unblock/${id}`, method: 'put' });
}

export function moveCtTask(id: string, parentId?: string): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/move/${id}`, method: 'put', params: { parentId } });
}

export function fetchCtLayer(setId?: string, parentId?: string): Promise<CtTask[]> {
  return ctReq<CtTaskVO[]>({ url: '/oa/ct/task/layer', method: 'get', params: { setId, parentId } }).then(list =>
    (list || []).map(mapCtTask)
  );
}

export function addCtDependency(params: {
  taskId: string;
  targetTaskId: string;
  depType?: string;
  lagDays?: number;
}): Promise<string> {
  return ctReq<string>({
    url: '/oa/ct/task/dependency',
    method: 'post',
    params: { depType: 'FS', lagDays: 0, ...params }
  });
}

export function removeCtDependency(id: string): Promise<void> {
  return ctReq<null>({ url: `/oa/ct/task/dependency/${id}`, method: 'delete' });
}

export function fetchCtPredecessors(taskId: string): Promise<CtDependency[]> {
  return ctReq<CtDependencyVO[]>({ url: `/oa/ct/task/dependency/predecessors/${taskId}`, method: 'get' }).then(list =>
    (list || []).map(mapCtDependency)
  );
}

export function fetchCtSuccessors(taskId: string): Promise<CtDependency[]> {
  return ctReq<CtDependencyVO[]>({ url: `/oa/ct/task/dependency/successors/${taskId}`, method: 'get' }).then(list =>
    (list || []).map(mapCtDependency)
  );
}
