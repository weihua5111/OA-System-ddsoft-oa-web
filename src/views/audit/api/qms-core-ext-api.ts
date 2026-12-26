/**
 * 20261225-chenweihua：W21 质量管理体系（核心域）数据出口。
 * 演示态走 ../demo/ext/qms-core 内存库；后台态走 /audit/v1/qms/** 接口；解包与数值归一化在 ../http-client。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/qms-core';
import type {
  BackcheckType,
  IaqDimension,
  QaipActivity,
  QaipActivityType,
  QaipImprovement,
  QmsBackcheckTask,
  QmsCharter,
  QmsCqmManual,
  QmsCqmReview,
  QmsIaqAssessment,
  QmsQaipPlan
} from '../demo/ext/qms-core';
import type { PageData } from '../types';

registerNumericKeys(['activityTotal', 'activityDone', 'completionRate', 'progress', 'problemCount', 'score', 'year']);

export const qmsCoreApi = {
  charter: {
    list: (query: { keyword?: string; status?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.charterList(query),
        () => http<PageData<QmsCharter>>({ url: `${BASE}/qms/charter/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.charterGet(id),
        () => http<QmsCharter>({ url: `${BASE}/qms/charter/${id}`, method: 'get' })
      ),
    createRevision: (baseId: string, cmd: { title: string; scope: string; note: string }) =>
      via(
        () => demo.charterCreateRevision(baseId, cmd),
        () => http<string>({ url: `${BASE}/qms/charter/${baseId}/revision`, method: 'post', data: cmd })
      ),
    approve: (id: string) =>
      via(
        () => demo.charterApprove(id),
        () => http({ url: `${BASE}/qms/charter/${id}/approve`, method: 'post' })
      )
  },

  qaip: {
    plans: () =>
      via(
        () => demo.qaipPlanList(),
        () => http<QmsQaipPlan[]>({ url: `${BASE}/qms/qaip/plans`, method: 'get' })
      ),
    activities: (query: {
      keyword?: string;
      type?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.qaipActivityList(query),
        () => http<PageData<QaipActivity>>({ url: `${BASE}/qms/qaip/activity/page`, method: 'get', params: query })
      ),
    activityGet: (id: string) =>
      via(
        () => demo.qaipActivityGet(id),
        () => http<QaipActivity>({ url: `${BASE}/qms/qaip/activity/${id}`, method: 'get' })
      ),
    activityCreate: (cmd: {
      name: string;
      type: QaipActivityType;
      owner: string;
      dept: string;
      plannedDate: string;
      linkedProject: string;
    }) =>
      via(
        () => demo.qaipActivityCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/qaip/activity/create`, method: 'post', data: cmd })
      ),
    improvements: (query: { keyword?: string; status?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.qaipImprovementList(query),
        () =>
          http<PageData<QaipImprovement>>({ url: `${BASE}/qms/qaip/improvement/page`, method: 'get', params: query })
      ),
    improvementGet: (id: string) =>
      via(
        () => demo.qaipImprovementGet(id),
        () => http<QaipImprovement>({ url: `${BASE}/qms/qaip/improvement/${id}`, method: 'get' })
      ),
    improvementCreate: (cmd: {
      description: string;
      owner: string;
      dueDate: string;
      priority: 'HIGH' | 'MEDIUM' | 'LOW';
      sourceActivity: string;
    }) =>
      via(
        () => demo.qaipImprovementCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/qaip/improvement/create`, method: 'post', data: cmd })
      ),
    improvementClose: (id: string, opinion: string) =>
      via(
        () => demo.qaipImprovementClose(id, opinion),
        () => http({ url: `${BASE}/qms/qaip/improvement/${id}/close`, method: 'post', data: { opinion } })
      )
  },

  cqm: {
    manuals: () =>
      via(
        () => demo.cqmManualList(),
        () => http<QmsCqmManual[]>({ url: `${BASE}/qms/cqm/manuals`, method: 'get' })
      ),
    get: (id: string) =>
      via(
        () => demo.cqmGet(id),
        () => http<QmsCqmManual>({ url: `${BASE}/qms/cqm/manual/${id}`, method: 'get' })
      ),
    reviews: (query: {
      keyword?: string;
      status?: string | null;
      manualId?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.cqmReviewList(query),
        () => http<PageData<QmsCqmReview>>({ url: `${BASE}/qms/cqm/review/page`, method: 'get', params: query })
      ),
    reviewGet: (id: string) =>
      via(
        () => demo.cqmReviewGet(id),
        () => http<QmsCqmReview>({ url: `${BASE}/qms/cqm/review/${id}`, method: 'get' })
      )
  },

  iaq: {
    list: (query: {
      keyword?: string;
      year?: number | null;
      grade?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.iaqList(query),
        () => http<PageData<QmsIaqAssessment>>({ url: `${BASE}/qms/iaq/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.iaqGet(id),
        () => http<QmsIaqAssessment>({ url: `${BASE}/qms/iaq/${id}`, method: 'get' })
      ),
    create: (cmd: { projectName: string; dept: string; evaluator: string; year: number }) =>
      via(
        () => demo.iaqCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/iaq/create`, method: 'post', data: cmd })
      ),
    complete: (id: string, dimensions: IaqDimension, conclusion: string) =>
      via(
        () => demo.iaqComplete(id, dimensions, conclusion),
        () => http({ url: `${BASE}/qms/iaq/${id}/complete`, method: 'post', data: { dimensions, conclusion } })
      )
  },

  backcheck: {
    list: (query: {
      keyword?: string;
      type?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.backcheckList(query),
        () => http<PageData<QmsBackcheckTask>>({ url: `${BASE}/qms/backcheck/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.backcheckGet(id),
        () => http<QmsBackcheckTask>({ url: `${BASE}/qms/backcheck/${id}`, method: 'get' })
      ),
    create: (cmd: {
      projectCode: string;
      projectName: string;
      type: BackcheckType;
      backchecker: string;
      summary: string;
    }) =>
      via(
        () => demo.backcheckCreate(cmd),
        () => http<string>({ url: `${BASE}/qms/backcheck/create`, method: 'post', data: cmd })
      ),
    close: (id: string, problemCount: number, summary: string) =>
      via(
        () => demo.backcheckClose(id, problemCount, summary),
        () => http({ url: `${BASE}/qms/backcheck/${id}/close`, method: 'post', data: { problemCount, summary } })
      )
  }
};

export default qmsCoreApi;
