/**
 * 20261225-chenweihua：W18 治理审计（新兴风险雷达）数据出口。
 * 演示态走 ../demo/ext/gov-emerging 内存库（同步、无网络）；后台态走 /audit/v1/gov/** 接口；
 * 两态返回形状一致（types 见 demo/ext/gov-emerging.ts）。
 */
import { AUDIT_BASE as BASE, http, via } from '../http-client';
import * as demo from '../demo/ext/gov-emerging';
import type { PageData } from '../types';
import type { EmergingRisk, ResponseStatus, Trend } from '../demo/ext/gov-emerging';

export const govEmergingApi = {
  page: (params: {
    domain?: string | null;
    trend?: Trend | null;
    responseStatus?: ResponseStatus | null;
    keyword?: string;
    pageNum?: number;
    pageSize?: number;
  }) =>
    via(
      () => demo.emergingPage(params),
      () => http<PageData<EmergingRisk>>({ url: `${BASE}/gov/emerging/page`, method: 'get', params })
    ),
  detail: (id: string) =>
    via(
      () => demo.emergingDetail(id),
      () => http<EmergingRisk>({ url: `${BASE}/gov/emerging/${id}`, method: 'get' })
    ),
  domains: () =>
    via(
      () => demo.emergingDomains(),
      () => http<string[]>({ url: `${BASE}/gov/emerging/domains`, method: 'get' })
    ),
  register: (cmd: {
    name: string;
    domain: string;
    impact: number;
    uncertainty: number;
    ownerName: string;
    desc: string;
  }) =>
    via(
      () => demo.emergingRegister(cmd),
      () => http<string>({ url: `${BASE}/gov/emerging/register`, method: 'post', data: cmd })
    )
};

export default govEmergingApi;
