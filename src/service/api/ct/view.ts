/**
 * ct 视图 API（20261116 T0-08，对接 /oa/ct/view/*）
 * 甘特 CPM 关键路径/浮动时间由服务端真实计算下发。
 */
import { request as flatRequest } from '@/service/request';
import type { CtGanttView, CtGanttViewVO } from '@/types/api/ct';
import { mapCtGanttView } from '@/types/api/ct';

async function ctReq<T>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

export function fetchCtGantt(setId: string): Promise<CtGanttView> {
  return ctReq<CtGanttViewVO>({ url: '/oa/ct/view/gantt', method: 'get', params: { setId } }).then(mapCtGanttView);
}
