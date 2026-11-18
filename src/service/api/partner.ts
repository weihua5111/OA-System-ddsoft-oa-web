// 20261113-chenweihua：伙伴模块后台 API（演示开关关闭后的真实数据出口）。
// 依赖：@/service/request（统一请求层，不新建 axios 实例，规范 §1.2）。被依赖：demo/source、PvCrud/PvEntity。
// 约束：接口路径与《20261113-伙伴管理模块-规划方案.md》及 P0 契约对齐（/partner/<resource>）；
//   后端未就绪时错误原样冒出，由 source 层显示空态，不静默回退假数据。
import { request } from '@/service/request';

function unwrap(resp: any): any {
  const d = resp?.data ?? resp;
  return d;
}

// 20261117-mavis：资源名 → 后台 URL 路径段映射。
// 绝大多数资源名即路径段（/partner/<resource>）；激励域三资源例外——后端按契约 04 卷 §4.2
// 钉住族路径 /partner/incentive/{policy,txn,accrual}（控制器 javadoc 明示「契约 04 卷 §4.2」），
// 而附录 B 按前端资源名自动生成的是通用路径 /partner/incentivePolicy（契约内部不一致，以域卷为准）。
// 此处只改 URL 路径段、不改资源名：getDatasets/resourceOf/附录 B 资源列均不受影响，写操作 CRUD 动词不变。
const RESOURCE_PATH: Record<string, string> = {
  incentivePolicy: 'incentive/policy',
  incentiveTxn: 'incentive/txn',
  incentiveAccrual: 'incentive/accrual'
};
function resourcePath(resource: string): string {
  return RESOURCE_PATH[resource] ?? resource;
}

export async function partnerList(resource: string): Promise<any[]> {
  const resp = await request({
    url: `/partner/${resourcePath(resource)}/list`,
    method: 'get',
    // 20261117-mavis：scope=all 对齐演示态「显示全部」语义。后端默认 mine（契约 01 §1.6 fail-closed），
    // 种子主档 owner_id 为空 ⇒ 不传 scope 时超管也看不到数据；all 仅超管生效，非超管由后端降级为 mine。
    // company 档资源（category/tag/incentive 等）无 scope 字段，Spring 绑定时忽略该参数，无副作用。
    params: { pageNum: 1, pageSize: 500, scope: 'all' }
  });
  const d = unwrap(resp);
  if (Array.isArray(d)) return d;
  return d?.rows ?? d?.records ?? [];
}
export async function partnerCreate(resource: string, data: any): Promise<any> {
  return unwrap(await request({ url: `/partner/${resourcePath(resource)}`, method: 'post', data }));
}
export async function partnerUpdate(resource: string, data: any): Promise<any> {
  return unwrap(await request({ url: `/partner/${resourcePath(resource)}`, method: 'put', data }));
}
export async function partnerRemove(resource: string, ids: string[]): Promise<any> {
  return unwrap(await request({ url: `/partner/${resourcePath(resource)}/${ids.join(',')}`, method: 'delete' }));
}
