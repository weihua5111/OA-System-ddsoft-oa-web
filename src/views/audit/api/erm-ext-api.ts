/**
 * 20261225-chenweihua：D 组 全面风险管理 ERM 数据出口。
 * 演示态走 ../demo/ext/erm 内存库（同步、无网络）；后台态走 /audit/v1/erm/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/erm';
import type {
  ControlEffectiveness,
  ErmAppetite,
  ErmEvent,
  ErmKri,
  ErmLimit,
  ErmReport,
  EventGrade,
  PortfolioRow,
  RcsaDefect,
  RcsaTask
} from '../demo/ext/erm';
import type { PageData } from '../types';

registerNumericKeys([
  'thresholdValue',
  'thresholdNormal',
  'thresholdWatch',
  'thresholdWarn',
  'currentValue',
  'lossAmount',
  'exposure',
  'limitUsed',
  'limitCap',
  'critical',
  'high',
  'medium',
  'low',
  'limitValue',
  'usedValue',
  'warnLine',
  'redLine',
  'value',
  'inherentLikelihood',
  'inherentImpact',
  'residualLikelihood',
  'residualImpact'
]);

export const ermApi = {
  appetite: {
    page: (params: {
      keyword?: string;
      level1Category?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.appetitePage(params),
        () => http<PageData<ErmAppetite>>({ url: `${BASE}/erm/appetite/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.appetiteDetail(id),
        () => http<ErmAppetite>({ url: `${BASE}/erm/appetite/${id}`, method: 'get' })
      ),
    categories: () =>
      via(
        () => demo.appetiteCategories(),
        () => http<string[]>({ url: `${BASE}/erm/appetite/categories`, method: 'get' })
      ),
    create: (cmd: Parameters<typeof demo.appetiteCreate>[0]) =>
      via(
        () => demo.appetiteCreate(cmd),
        () => http<ErmAppetite>({ url: `${BASE}/erm/appetite/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Partial<ErmAppetite>) =>
      via(
        () => demo.appetiteUpdate(id, cmd),
        () => http({ url: `${BASE}/erm/appetite/${id}/update`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.appetiteSubmit(id),
        () => http<ErmAppetite>({ url: `${BASE}/erm/appetite/${id}/submit`, method: 'post' })
      ),
    approve: (id: string) =>
      via(
        () => demo.appetiteApprove(id),
        () => http<ErmAppetite>({ url: `${BASE}/erm/appetite/${id}/approve`, method: 'post' })
      ),
    publish: (id: string) =>
      via(
        () => demo.appetitePublish(id),
        () => http<ErmAppetite>({ url: `${BASE}/erm/appetite/${id}/publish`, method: 'post' })
      )
  },

  rcsa: {
    page: (params: {
      keyword?: string;
      status?: string | null;
      unitName?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.rcsaPage(params),
        () => http<PageData<RcsaTask>>({ url: `${BASE}/erm/rcsa/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.rcsaDetail(id),
        () => http<RcsaTask>({ url: `${BASE}/erm/rcsa/${id}`, method: 'get' })
      ),
    units: () =>
      via(
        () => demo.rcsaUnits(),
        () => http<string[]>({ url: `${BASE}/erm/rcsa/units`, method: 'get' })
      ),
    create: (cmd: Parameters<typeof demo.rcsaCreate>[0]) =>
      via(
        () => demo.rcsaCreate(cmd),
        () => http<RcsaTask>({ url: `${BASE}/erm/rcsa/create`, method: 'post', data: cmd })
      ),
    recordScore: (
      taskId: string,
      itemId: string,
      scores: {
        inherentLikelihood: number;
        inherentImpact: number;
        residualLikelihood: number;
        residualImpact: number;
        controlEffectiveness: ControlEffectiveness;
      }
    ) =>
      via(
        () => demo.rcsaRecordScore(taskId, itemId, scores),
        () => http<RcsaTask>({ url: `${BASE}/erm/rcsa/${taskId}/item/${itemId}/score`, method: 'post', data: scores })
      ),
    submit: (taskId: string) =>
      via(
        () => demo.rcsaSubmit(taskId),
        () => http<RcsaTask>({ url: `${BASE}/erm/rcsa/${taskId}/submit`, method: 'post' })
      ),
    reviewPass: (taskId: string) =>
      via(
        () => demo.rcsaReviewPass(taskId),
        () => http<RcsaTask>({ url: `${BASE}/erm/rcsa/${taskId}/review-pass`, method: 'post' })
      ),
    generateDefect: (taskId: string, itemId: string, desc: string) =>
      via(
        () => demo.rcsaGenerateDefect(taskId, itemId, desc),
        () => http<RcsaDefect>({ url: `${BASE}/erm/rcsa/${taskId}/defect`, method: 'post', data: { itemId, desc } })
      ),
    defects: () =>
      via(
        () => demo.rcsaDefectList(),
        () => http<RcsaDefect[]>({ url: `${BASE}/erm/rcsa/defects`, method: 'get' })
      )
  },

  kri: {
    page: (params: {
      keyword?: string;
      status?: string | null;
      sourceDept?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.kriPage(params),
        () => http<PageData<ErmKri>>({ url: `${BASE}/erm/kri/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.kriDetail(id),
        () => http<ErmKri>({ url: `${BASE}/erm/kri/${id}`, method: 'get' })
      ),
    depts: () =>
      via(
        () => demo.kriDepts(),
        () => http<string[]>({ url: `${BASE}/erm/kri/depts`, method: 'get' })
      ),
    create: (cmd: Parameters<typeof demo.kriCreate>[0]) =>
      via(
        () => demo.kriCreate(cmd),
        () => http<ErmKri>({ url: `${BASE}/erm/kri/create`, method: 'post', data: cmd })
      ),
    recordValue: (id: string, value: number) =>
      via(
        () => demo.kriRecordValue(id, value),
        () => http<ErmKri>({ url: `${BASE}/erm/kri/${id}/value`, method: 'post', data: { value } })
      )
  },

  event: {
    page: (params: {
      keyword?: string;
      status?: string | null;
      grade?: string | null;
      category?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.eventPage(params),
        () => http<PageData<ErmEvent>>({ url: `${BASE}/erm/event/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.eventDetail(id),
        () => http<ErmEvent>({ url: `${BASE}/erm/event/${id}`, method: 'get' })
      ),
    categories: () =>
      via(
        () => demo.eventCategories(),
        () => http<string[]>({ url: `${BASE}/erm/event/categories`, method: 'get' })
      ),
    create: (cmd: Parameters<typeof demo.eventCreate>[0]) =>
      via(
        () => demo.eventCreate(cmd),
        () => http<ErmEvent>({ url: `${BASE}/erm/event/create`, method: 'post', data: cmd })
      ),
    grade: (id: string, grade: EventGrade, opinion: string) =>
      via(
        () => demo.eventGrade(id, grade, opinion),
        () => http<ErmEvent>({ url: `${BASE}/erm/event/${id}/grade`, method: 'post', data: { grade, opinion } })
      ),
    close: (id: string, opinion: string) =>
      via(
        () => demo.eventClose(id, opinion),
        () => http<ErmEvent>({ url: `${BASE}/erm/event/${id}/close`, method: 'post', data: { opinion } })
      )
  },

  portfolio: {
    list: (params: { dimType?: string | null; keyword?: string; year?: string | null }) =>
      via(
        () => demo.portfolioList(params),
        () => http<PortfolioRow[]>({ url: `${BASE}/erm/portfolio/list`, method: 'get', params })
      ),
    dimensions: () =>
      via(
        () => demo.portfolioDimensions(),
        () => http<Array<{ label: string; value: string }>>({ url: `${BASE}/erm/portfolio/dimensions`, method: 'get' })
      )
  },

  limit: {
    page: (params: {
      keyword?: string;
      type?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.limitPage(params),
        () => http<PageData<ErmLimit>>({ url: `${BASE}/erm/limit/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.limitDetail(id),
        () => http<ErmLimit>({ url: `${BASE}/erm/limit/${id}`, method: 'get' })
      ),
    refreshUsage: (id: string) =>
      via(
        () => demo.limitRefreshUsage(id),
        () => http<ErmLimit>({ url: `${BASE}/erm/limit/${id}/refresh`, method: 'post' })
      ),
    dispose: (id: string, opinion: string) =>
      via(
        () => demo.limitDispose(id, opinion),
        () => http<ErmLimit>({ url: `${BASE}/erm/limit/${id}/dispose`, method: 'post', data: { opinion } })
      )
  },

  report: {
    page: (params: {
      keyword?: string;
      status?: string | null;
      period?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.reportPage(params),
        () => http<PageData<ErmReport>>({ url: `${BASE}/erm/report/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.reportDetail(id),
        () => http<ErmReport>({ url: `${BASE}/erm/report/${id}`, method: 'get' })
      ),
    generate: (cmd: { period: string; title: string; compiler: string }) =>
      via(
        () => demo.reportGenerate(cmd),
        () => http<ErmReport>({ url: `${BASE}/erm/report/generate`, method: 'post', data: cmd })
      ),
    submitReview: (id: string) =>
      via(
        () => demo.reportSubmitReview(id),
        () => http<ErmReport>({ url: `${BASE}/erm/report/${id}/submit-review`, method: 'post' })
      ),
    publish: (id: string) =>
      via(
        () => demo.reportPublish(id),
        () => http<ErmReport>({ url: `${BASE}/erm/report/${id}/publish`, method: 'post' })
      ),
    archive: (id: string) =>
      via(
        () => demo.reportArchive(id),
        () => http<ErmReport>({ url: `${BASE}/erm/report/${id}/archive`, method: 'post' })
      )
  }
};

export default ermApi;
