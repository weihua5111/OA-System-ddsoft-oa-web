/**
 * 20261225-chenweihua：W38 SoD 补充数据出口（清单库 + 年度自评 / 抽查 / HR 抄送）。
 * 演示态走 ../demo/ext/sodx-core 内存库；后台态走 /audit/v1/sodx/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/sodx-core';
import type {
  CatalogCmd,
  CatalogEntry,
  CatalogQuery,
  HrCopy,
  SampleTask,
  SelfEval,
  SodGroup
} from '../demo/ext/sodx-core';
import type { PageData } from '../types';

registerNumericKeys([
  'coverage',
  'designValid',
  'conflictCount',
  'closedCount',
  'score',
  'issues',
  'size',
  'total',
  'count'
]);

export const sodxApi = {
  catalog: {
    groups: () =>
      via(
        () => demo.catalogGroups(),
        () => http<Array<SodGroup & { count: number }>>({ url: `${BASE}/sodx/catalog/groups`, method: 'get' })
      ),
    page: (query: CatalogQuery) =>
      via(
        () => demo.catalogPage(query),
        () => http<PageData<CatalogEntry>>({ url: `${BASE}/sodx/catalog/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.catalogDetail(id),
        () => http<CatalogEntry>({ url: `${BASE}/sodx/catalog/${id}`, method: 'get' })
      ),
    update: (id: string, cmd: CatalogCmd) =>
      via(
        () => demo.catalogUpdate(id, cmd),
        () => http({ url: `${BASE}/sodx/catalog/${id}/update`, method: 'post', data: cmd })
      ),
    applyChange: (id: string, reason: string) =>
      via(
        () => demo.catalogApplyChange(id, reason),
        () => http({ url: `${BASE}/sodx/catalog/${id}/change-request`, method: 'post', data: { reason } })
      )
  },

  assess: {
    selfEval: () =>
      via(
        () => demo.selfEvalList(),
        () => http<SelfEval[]>({ url: `${BASE}/sodx/assess/self-eval`, method: 'get' })
      ),
    submit: (id: string) =>
      via(
        () => demo.selfEvalSubmit(id),
        () => http({ url: `${BASE}/sodx/assess/self-eval/${id}/submit`, method: 'post' })
      ),
    report: (id: string) =>
      via(
        () => demo.selfEvalReport(id),
        () => http({ url: `${BASE}/sodx/assess/self-eval/${id}/report`, method: 'post' })
      ),
    samples: () =>
      via(
        () => demo.sampleTaskList(),
        () => http<SampleTask[]>({ url: `${BASE}/sodx/assess/samples`, method: 'get' })
      ),
    hrCopies: () =>
      via(
        () => demo.hrCopyList(),
        () => http<HrCopy[]>({ url: `${BASE}/sodx/assess/hr-copies`, method: 'get' })
      ),
    summary: () =>
      via(
        () => demo.selfEvalSummary(),
        () =>
          http<{
            units: number;
            submitted: number;
            reported: number;
            avgScore: number;
            openConflict: number;
            closedConflict: number;
          }>({
            url: `${BASE}/sodx/assess/summary`,
            method: 'get'
          })
      )
  }
};

export default sodxApi;
