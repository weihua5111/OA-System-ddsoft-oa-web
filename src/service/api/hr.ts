// 20261115-chenweihua：人事模块后台 API（演示开关关闭后的真实数据出口）。
// 依赖：@/service/request（统一请求层，规范 §1.2 不新建 axios 实例）。被依赖：demo/source。
// 约束：后端未就绪时错误原样冒出，由 source 层显示空态，不静默回退假数据。
import { request } from '@/service/request';

function unwrap(resp: any): any {
  return resp?.data ?? resp;
}
export async function hrList(resource: string): Promise<any[]> {
  const resp = await request({ url: `/hr/${resource}/list`, method: 'get', params: { pageNum: 1, pageSize: 500 } });
  const d = unwrap(resp);
  if (Array.isArray(d)) return d;
  return d?.rows ?? d?.records ?? [];
}
export async function hrCreate(resource: string, data: any): Promise<any> {
  return unwrap(await request({ url: `/hr/${resource}`, method: 'post', data }));
}
export async function hrUpdate(resource: string, data: any): Promise<any> {
  return unwrap(await request({ url: `/hr/${resource}`, method: 'put', data }));
}
export async function hrRemove(resource: string, ids: string[]): Promise<any> {
  return unwrap(await request({ url: `/hr/${resource}/${ids.join(',')}`, method: 'delete' }));
}
