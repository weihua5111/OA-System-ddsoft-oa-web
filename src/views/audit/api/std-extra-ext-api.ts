/**
 * 20261225-chenweihua：W26 标准库增量数据出口（覆盖看板 / 领域门户 / 手册版本 / 六维贯通）。
 * 演示态走 ../demo/ext/std-extra 内存库（同步、无网络）；后台态走 /audit/v1/std/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/std-extra.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/std-extra';
import type {
  CoverageOverview,
  DiffItem,
  DomainCoverage,
  GapDim,
  GapRecord,
  GapStatus,
  PortalDomain,
  StdVersion,
  TraceGroup,
  TraceOption,
  VersionCreateCmd,
  VersionStatus
} from '../demo/ext/std-extra';
import type { PageData } from '../types';

registerNumericKeys([
  'itemCount',
  'riskCount',
  'controlCount',
  'defectCount',
  'gapCount',
  'coverageRate',
  'rcmPairs',
  'versionNo'
]);

export const stdExtraApi = {
  coverage: {
    overview: () =>
      via(
        () => demo.coverageOverview(),
        () => http<CoverageOverview>({ url: `${BASE}/std/coverage/overview`, method: 'get' })
      ),
    domains: () =>
      via(
        () => demo.domainCoverageList(),
        () => http<DomainCoverage[]>({ url: `${BASE}/std/coverage/domains`, method: 'get' })
      ),
    gapPage: (params: {
      domainCode?: string | null;
      missingDim?: GapDim | null;
      status?: GapStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.gapPage(params),
        () => http<PageData<GapRecord>>({ url: `${BASE}/std/coverage/gap/page`, method: 'get', params })
      ),
    dispatchGap: (id: string) =>
      via(
        () => demo.gapDispatch(id),
        () => http({ url: `${BASE}/std/coverage/gap/${id}/dispatch`, method: 'post' })
      ),
    closeGap: (id: string) =>
      via(
        () => demo.gapClose(id),
        () => http({ url: `${BASE}/std/coverage/gap/${id}/close`, method: 'post' })
      )
  },

  portal: {
    list: (params: { keyword?: string; dept?: string | null }) =>
      via(
        () => demo.portalList(params),
        () => http<PortalDomain[]>({ url: `${BASE}/std/portal/list`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.portalDetail(id),
        () => http<PortalDomain>({ url: `${BASE}/std/portal/${id}`, method: 'get' })
      ),
    depts: () =>
      via(
        () => demo.portalDepts(),
        () => http<string[]>({ url: `${BASE}/std/portal/depts`, method: 'get' })
      )
  },

  version: {
    page: (params: { status?: VersionStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.versionPage(params),
        () => http<PageData<StdVersion>>({ url: `${BASE}/std/version/page`, method: 'get', params })
      ),
    stats: () =>
      via(
        () => demo.versionStats(),
        () =>
          http<{ versionCount: number; publishedCount: number; reviewingCount: number; totalItems: number }>({
            url: `${BASE}/std/version/stats`,
            method: 'get'
          })
      ),
    create: (cmd: VersionCreateCmd) =>
      via(
        () => demo.versionCreate(cmd),
        () => http<string>({ url: `${BASE}/std/version/create`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.versionSubmit(id),
        () => http({ url: `${BASE}/std/version/${id}/submit`, method: 'post' })
      ),
    approve: (id: string) =>
      via(
        () => demo.versionApprove(id),
        () => http({ url: `${BASE}/std/version/${id}/approve`, method: 'post' })
      ),
    diff: (oldId: string, newId: string) =>
      via(
        () => demo.versionDiff(oldId, newId),
        () => http<DiffItem[]>({ url: `${BASE}/std/version/diff`, method: 'get', params: { oldId, newId } })
      )
  },

  trace: {
    options: () =>
      via(
        () => demo.traceOptions(),
        () => http<TraceOption[]>({ url: `${BASE}/std/trace/options`, method: 'get' })
      ),
    build: (mainCode: string) =>
      via(
        () => demo.traceBuild(mainCode),
        () => http<TraceGroup>({ url: `${BASE}/std/trace/build`, method: 'get', params: { mainCode } })
      )
  }
};

export default stdExtraApi;
