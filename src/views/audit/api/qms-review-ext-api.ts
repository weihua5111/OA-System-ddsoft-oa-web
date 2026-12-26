/**
 * 20261225-chenweihua：W21 质量管理体系（评审与工具域）数据出口。
 * 演示态走 ../demo/ext/qms-review 内存库；后台态走 /audit/v1/qms/** 接口；解包与数值归一化在 ../http-client。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/qms-review';
import type {
  KpiCategory,
  MethodCategory,
  PostReviewConclusion,
  PostReviewDimension,
  QmsEqa,
  QmsKpi,
  QmsMethod,
  QmsPostReview
} from '../demo/ext/qms-review';
import type { PageData } from '../types';

registerNumericKeys(['target', 'actual', 'achieveRate', 'yoy', 'refCount', 'score']);

export const qmsReviewApi = {
  postReview: {
    list: (query: {
      keyword?: string;
      year?: number | null;
      conclusion?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.postReviewList(query),
        () => http<PageData<QmsPostReview>>({ url: `${BASE}/qms/post-review/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.postReviewGet(id),
        () => http<QmsPostReview>({ url: `${BASE}/qms/post-review/${id}`, method: 'get' })
      ),
    create: (cmd: { projectCode: string; projectName: string; closeDate: string; reviewer: string }) =>
      via(
        () => demo.postReviewCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/post-review/create`, method: 'post', data: cmd })
      ),
    complete: (cmd: {
      id: string;
      dims: PostReviewDimension;
      conclusion: PostReviewConclusion;
      conclusionText: string;
    }) =>
      via(
        () => demo.postReviewComplete(cmd),
        () =>
          http({
            url: `${BASE}/qms/post-review/${cmd.id}/complete`,
            method: 'post',
            data: { dims: cmd.dims, conclusion: cmd.conclusion, conclusionText: cmd.conclusionText }
          })
      )
  },

  kpi: {
    list: (query: { keyword?: string; category?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.kpiList(query),
        () => http<PageData<QmsKpi>>({ url: `${BASE}/qms/kpi/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.kpiGet(id),
        () => http<QmsKpi>({ url: `${BASE}/qms/kpi/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      category: KpiCategory;
      target: number;
      actual: number;
      unit: string;
      owner: string;
    }) =>
      via(
        () => demo.kpiCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/kpi/create`, method: 'post', data: cmd })
      )
  },

  eqa: {
    list: (query: { keyword?: string; status?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.eqaList(query),
        () => http<PageData<QmsEqa>>({ url: `${BASE}/qms/eqa/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.eqaGet(id),
        () => http<QmsEqa>({ url: `${BASE}/qms/eqa/${id}`, method: 'get' })
      ),
    create: (cmd: { firm: string; scope: string; assessor: string; period: string }) =>
      via(
        () => demo.eqaCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/eqa/create`, method: 'post', data: cmd })
      ),
    complete: (cmd: { id: string; score: number; grade: string; summary: string }) =>
      via(
        () => demo.eqaComplete(cmd),
        () =>
          http({
            url: `${BASE}/qms/eqa/${cmd.id}/complete`,
            method: 'post',
            data: { score: cmd.score, grade: cmd.grade, summary: cmd.summary }
          })
      )
  },

  method: {
    list: (query: { keyword?: string; category?: string | null }) =>
      via(
        () => demo.methodList(query),
        () => http<QmsMethod[]>({ url: `${BASE}/qms/method/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.methodGet(id),
        () => http<QmsMethod>({ url: `${BASE}/qms/method/${id}`, method: 'get' })
      ),
    create: (cmd: { name: string; category: MethodCategory; purpose: string; scenario: string; owner: string }) =>
      via(
        () => demo.methodCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/method/create`, method: 'post', data: cmd })
      ),
    publishVersion: (id: string, note: string) =>
      via(
        () => demo.methodPublishVersion(id, note),
        () => http({ url: `${BASE}/qms/method/${id}/publish-version`, method: 'post', data: { note } })
      ),
    deprecate: (id: string) =>
      via(
        () => demo.methodDeprecate(id),
        () => http({ url: `${BASE}/qms/method/${id}/deprecate`, method: 'post' })
      )
  }
};

export default qmsReviewApi;
