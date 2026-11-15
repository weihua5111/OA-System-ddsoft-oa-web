// 20261115-chenweihua：人事模块后台 API（演示开关关闭后的真实数据出口）。
// 依赖：@/service/request（统一请求层，规范 §1.2 不新建 axios 实例）。被依赖：demo/source。
// 约束：后端未就绪时错误原样冒出，由 source 层显示空态，不静默回退假数据。
import { request } from '@/service/request';

// 20261115-chenweihua：R14——统一请求层对网络/超时/HTTP 错误是 flat-resolve {data:null,error}，
// 仅业务码错误 re-throw（见 packages/axios/src/index.ts:201-208）。flat 契约下传输类失败不抛错，
// 若不在此检测，unwrap 会把它吞成空数组/null 返回，调用方误判失败为成功，故解包前必须原样抛出。
function assertNoTransportError(resp: any): void {
  if (resp && typeof resp === 'object' && 'error' in resp && resp.error) throw resp.error;
}

function unwrap(resp: any): any {
  return resp?.data ?? resp;
}
export async function hrList(resource: string): Promise<any[]> {
  const resp = await request({ url: `/hr/${resource}/list`, method: 'get', params: { pageNum: 1, pageSize: 500 } });
  assertNoTransportError(resp);
  const d = unwrap(resp);
  if (Array.isArray(d)) return d;
  return d?.rows ?? d?.records ?? [];
}
export async function hrCreate(resource: string, data: any): Promise<any> {
  const resp = await request({ url: `/hr/${resource}`, method: 'post', data });
  assertNoTransportError(resp);
  return unwrap(resp);
}
export async function hrUpdate(resource: string, data: any): Promise<any> {
  const resp = await request({ url: `/hr/${resource}`, method: 'put', data });
  assertNoTransportError(resp);
  return unwrap(resp);
}
export async function hrRemove(resource: string, ids: string[]): Promise<any> {
  const resp = await request({ url: `/hr/${resource}/${ids.join(',')}`, method: 'delete' });
  assertNoTransportError(resp);
  return unwrap(resp);
}
