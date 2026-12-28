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

// 20261227-C10：IT / 投资 / 境外 / 迎检深度维护（独立命名导出，不改动既有 default 对象契约）
export const c10SpecialItInvApi = {
  it: {
    systemCreate: (cmd: Parameters<typeof demo.itSystemCreate>[0]) =>
      via(
        () => demo.itSystemCreate(cmd),
        () => http<string>({ url: `${BASE}/special/it/system/create`, method: 'post', data: cmd })
      ),
    systemUpdate: (id: string, cmd: Parameters<typeof demo.itSystemUpdate>[1]) =>
      via(
        () => demo.itSystemUpdate(id, cmd),
        () => http({ url: `${BASE}/special/it/system/${id}/update`, method: 'post', data: cmd })
      ),
    systemRemove: (id: string) =>
      via(
        () => demo.itSystemRemove(id),
        () => http({ url: `${BASE}/special/it/system/${id}/remove`, method: 'post' })
      ),
    testCreate: (cmd: Parameters<typeof demo.itTestCreate>[0]) =>
      via(
        () => demo.itTestCreate(cmd),
        () => http<string>({ url: `${BASE}/special/it/test/create`, method: 'post', data: cmd })
      ),
    testUpdate: (id: string, cmd: Parameters<typeof demo.itTestUpdate>[1]) =>
      via(
        () => demo.itTestUpdate(id, cmd),
        () => http({ url: `${BASE}/special/it/test/${id}/update`, method: 'post', data: cmd })
      ),
    testRemove: (id: string) =>
      via(
        () => demo.itTestRemove(id),
        () => http({ url: `${BASE}/special/it/test/${id}/remove`, method: 'post' })
      ),
    snapshotRemove: (id: string) =>
      via(
        () => demo.snapshotRemove(id),
        () => http({ url: `${BASE}/special/it/snapshot/${id}/remove`, method: 'post' })
      ),
    diffAdd: (id: string, diff: Parameters<typeof demo.snapshotDiffAdd>[1]) =>
      via(
        () => demo.snapshotDiffAdd(id, diff),
        () => http({ url: `${BASE}/special/it/snapshot/${id}/diff`, method: 'post', data: diff })
      ),
    diffRemove: (id: string, index: number) =>
      via(
        () => demo.snapshotDiffRemove(id, index),
        () => http({ url: `${BASE}/special/it/snapshot/${id}/diff/${index}/remove`, method: 'post' })
      )
  },
  inv: {
    create: (cmd: Parameters<typeof demo.invProjectCreate>[0]) =>
      via(
        () => demo.invProjectCreate(cmd),
        () => http<string>({ url: `${BASE}/special/inv/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Parameters<typeof demo.invProjectUpdate>[1]) =>
      via(
        () => demo.invProjectUpdate(id, cmd),
        () => http({ url: `${BASE}/special/inv/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.invProjectRemove(id),
        () => http({ url: `${BASE}/special/inv/${id}/remove`, method: 'post' })
      ),
    status: (id: string, status: Parameters<typeof demo.invProjectStatus>[1]) =>
      via(
        () => demo.invProjectStatus(id, status),
        () => http({ url: `${BASE}/special/inv/${id}/status`, method: 'post', data: { status } })
      ),
    indicatorSave: (id: string, indicator: Parameters<typeof demo.invIndicatorSave>[1]) =>
      via(
        () => demo.invIndicatorSave(id, indicator),
        () => http({ url: `${BASE}/special/inv/${id}/indicator`, method: 'post', data: indicator })
      ),
    indicatorRemove: (id: string, key: string) =>
      via(
        () => demo.invIndicatorRemove(id, key),
        () => http({ url: `${BASE}/special/inv/${id}/indicator/${key}/remove`, method: 'post' })
      )
  },
  overseas: {
    create: (cmd: Parameters<typeof demo.overseasCreate>[0]) =>
      via(
        () => demo.overseasCreate(cmd),
        () => http<string>({ url: `${BASE}/special/overseas/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Parameters<typeof demo.overseasUpdate>[1]) =>
      via(
        () => demo.overseasUpdate(id, cmd),
        () => http({ url: `${BASE}/special/overseas/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.overseasRemove(id),
        () => http({ url: `${BASE}/special/overseas/${id}/remove`, method: 'post' })
      ),
    status: (id: string, status: OvsStatus) =>
      via(
        () => demo.overseasStatus(id, status),
        () => http({ url: `${BASE}/special/overseas/${id}/status`, method: 'post', data: { status } })
      ),
    issueSave: (id: string, issue: Parameters<typeof demo.ovsIssueSave>[1]) =>
      via(
        () => demo.ovsIssueSave(id, issue),
        () => http({ url: `${BASE}/special/overseas/${id}/issue`, method: 'post', data: issue })
      ),
    issueRemove: (id: string, issueId: string) =>
      via(
        () => demo.ovsIssueRemove(id, issueId),
        () => http({ url: `${BASE}/special/overseas/${id}/issue/${issueId}/remove`, method: 'post' })
      )
  },
  inspection: {
    create: (cmd: Parameters<typeof demo.inspectionCreate>[0]) =>
      via(
        () => demo.inspectionCreate(cmd),
        () => http<string>({ url: `${BASE}/special/inspection/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Parameters<typeof demo.inspectionUpdate>[1]) =>
      via(
        () => demo.inspectionUpdate(id, cmd),
        () => http({ url: `${BASE}/special/inspection/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.inspectionRemove(id),
        () => http({ url: `${BASE}/special/inspection/${id}/remove`, method: 'post' })
      ),
    status: (id: string, status: InspStatus) =>
      via(
        () => demo.inspectionStatus(id, status),
        () => http({ url: `${BASE}/special/inspection/${id}/status`, method: 'post', data: { status } })
      ),
    docAdd: (id: string, doc: Parameters<typeof demo.inspDocAdd>[1]) =>
      via(
        () => demo.inspDocAdd(id, doc),
        () => http({ url: `${BASE}/special/inspection/${id}/doc`, method: 'post', data: doc })
      ),
    docUpdate: (id: string, index: number, patch: Parameters<typeof demo.inspDocUpdate>[2]) =>
      via(
        () => demo.inspDocUpdate(id, index, patch),
        () => http({ url: `${BASE}/special/inspection/${id}/doc/${index}`, method: 'post', data: patch })
      ),
    docRemove: (id: string, index: number) =>
      via(
        () => demo.inspDocRemove(id, index),
        () => http({ url: `${BASE}/special/inspection/${id}/doc/${index}/remove`, method: 'post' })
      ),
    progress: (id: string, progress: number, issueCount?: number) =>
      via(
        () => demo.inspectionProgress(id, progress, issueCount),
        () => http({ url: `${BASE}/special/inspection/${id}/progress`, method: 'post', data: { progress, issueCount } })
      )
  }
};
