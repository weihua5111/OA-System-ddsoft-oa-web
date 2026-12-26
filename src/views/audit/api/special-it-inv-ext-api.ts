/**
 * 20261225-chenweihua：W13 专项审计（IT / 投资后评价 / 境外 / 迎检）数据出口。
 * 演示态走 ../demo/ext/special-it-inv 内存库；后台态走 /audit/v1/special/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/special-it-inv';
import type {
  AccountSnapshot,
  ControlType,
  InspInspector,
  InspStatus,
  InspectionTask,
  InvProject,
  ItConclusion,
  ItSysStatus,
  ItSystem,
  ItTest,
  OverseasEntity,
  OvsStatus
} from '../demo/ext/special-it-inv';
import type { PageData } from '../types';

registerNumericKeys([
  'added',
  'removed',
  'changed',
  'submitRate',
  'remediationProgress',
  'issueCount',
  'findings',
  'investWan',
  'postYear',
  'onlineYear',
  'target',
  'actual',
  'deviationPct'
]);

export const specialItInvApi = {
  it: {
    systemPage: (params: { status?: ItSysStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.itSystemPage(params),
        () => http<PageData<ItSystem>>({ url: `${BASE}/special/it/system/page`, method: 'get', params })
      ),
    testList: (params: {
      systemId?: string;
      controlType?: ControlType | null;
      conclusion?: ItConclusion | null;
      keyword?: string;
    }) =>
      via(
        () => demo.itTestList(params),
        () => http<ItTest[]>({ url: `${BASE}/special/it/test/list`, method: 'get', params })
      ),
    testConclusion: (id: string, conclusion: ItConclusion) =>
      via(
        () => demo.itTestConclusion(id, conclusion),
        () => http({ url: `${BASE}/special/it/test/${id}/conclusion`, method: 'post', data: { conclusion } })
      ),
    snapshots: (systemId?: string) =>
      via(
        () => demo.snapshotList(systemId),
        () => http<AccountSnapshot[]>({ url: `${BASE}/special/it/snapshot/list`, method: 'get', params: { systemId } })
      ),
    snapshotDetail: (id: string) =>
      via(
        () => demo.snapshotDetail(id),
        () => http<AccountSnapshot>({ url: `${BASE}/special/it/snapshot/${id}`, method: 'get' })
      )
  },

  inv: {
    page: (params: { postYear?: number | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.invProjectPage(params),
        () => http<PageData<InvProject>>({ url: `${BASE}/special/inv/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.invProjectDetail(id),
        () => http<InvProject>({ url: `${BASE}/special/inv/${id}`, method: 'get' })
      ),
    recalc: (id: string) =>
      via(
        () => demo.invRecalc(id),
        () => http<InvProject>({ url: `${BASE}/special/inv/${id}/recalc`, method: 'post' })
      )
  },

  overseas: {
    page: (params: {
      country?: string | null;
      status?: OvsStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.overseasPage(params),
        () => http<PageData<OverseasEntity>>({ url: `${BASE}/special/overseas/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.overseasDetail(id),
        () => http<OverseasEntity>({ url: `${BASE}/special/overseas/${id}`, method: 'get' })
      ),
    collect: (id: string) =>
      via(
        () => demo.overseasCollect(id),
        () => http<OverseasEntity>({ url: `${BASE}/special/overseas/${id}/collect`, method: 'post' })
      )
  },

  inspection: {
    page: (params: {
      inspector?: InspInspector | null;
      status?: InspStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.inspectionPage(params),
        () => http<PageData<InspectionTask>>({ url: `${BASE}/special/inspection/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.inspectionDetail(id),
        () => http<InspectionTask>({ url: `${BASE}/special/inspection/${id}`, method: 'get' })
      )
  }
};
