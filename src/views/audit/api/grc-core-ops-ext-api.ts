/**
 * 20261225-chenweihua：FE-W30 内控运营（评价报告 / 工作台 / 培训 / 风险报告 / 内控文化 / 内控检查）数据出口。
 * 演示态走 ../demo/ext/grc-core-ops 内存库（同步、无网络）；后台态走 /audit/v1/grc/ops/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/grc-core-ops';
import type {
  CultureActivity,
  CultureActivityCmd,
  CultureMaterial,
  CultureQuery,
  EvalReport,
  EvalReportCmd,
  EvalReportQuery,
  InspectIssue,
  InspectIssueCmd,
  InspectQuery,
  InspectTask,
  InspectTaskCmd,
  RiskReport,
  RiskReportCmd,
  RiskReportQuery,
  TrainingCmd,
  TrainingQuery,
  TrainingSession,
  WorkAnnouncement,
  WorkCalendarEvent,
  WorkTaskQuery,
  WorkTodo
} from '../demo/ext/grc-core-ops';
import type { PageData } from '../types';

registerNumericKeys([
  'enrolled',
  'capacity',
  'completionRate',
  'participants',
  'views',
  'score',
  'hours',
  'points',
  'major',
  'general',
  'minor',
  'rank',
  'level'
]);

const base = `${BASE}/grc/ops`;

export const grcOpsApi = {
  evalReport: {
    page: (query: EvalReportQuery) =>
      via(
        () => demo.evalReportPage(query),
        () => http<PageData<EvalReport>>({ url: `${base}/eval-report/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.evalReportDetail(id),
        () => http<EvalReport>({ url: `${base}/eval-report/${id}`, method: 'get' })
      ),
    create: (cmd: EvalReportCmd) =>
      via(
        () => demo.evalReportCreate(cmd),
        () => http<string>({ url: `${base}/eval-report/create`, method: 'post', data: cmd })
      ),
    submitReview: (id: string) =>
      via(
        () => demo.evalReportSubmitReview(id),
        () => http({ url: `${base}/eval-report/${id}/submit`, method: 'post' })
      ),
    issue: (id: string) =>
      via(
        () => demo.evalReportIssue(id),
        () => http({ url: `${base}/eval-report/${id}/issue`, method: 'post' })
      )
  },

  workbench: {
    todos: () =>
      via(
        () => demo.workTodos(),
        () => http<WorkTodo[]>({ url: `${base}/workbench/todos`, method: 'get' })
      ),
    tasks: (query: WorkTaskQuery) =>
      via(
        () => demo.workTaskPage(query),
        () => http<PageData<WorkTodo>>({ url: `${base}/workbench/tasks`, method: 'get', params: query })
      ),
    announcements: () =>
      via(
        () => demo.workAnnouncements(),
        () => http<WorkAnnouncement[]>({ url: `${base}/workbench/announcements`, method: 'get' })
      ),
    calendar: () =>
      via(
        () => demo.workCalendar(),
        () => http<WorkCalendarEvent[]>({ url: `${base}/workbench/calendar`, method: 'get' })
      ),
    toggleDone: (id: string) =>
      via(
        () => demo.workTodoDone(id),
        () => http({ url: `${base}/workbench/todo/${id}/toggle`, method: 'post' })
      )
  },

  training: {
    page: (query: TrainingQuery) =>
      via(
        () => demo.trainingPage(query),
        () => http<PageData<TrainingSession>>({ url: `${base}/training/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.trainingDetail(id),
        () => http<TrainingSession>({ url: `${base}/training/${id}`, method: 'get' })
      ),
    audienceOptions: () =>
      via(
        () => demo.trainingAudienceOptions(),
        () => http<string[]>({ url: `${base}/training/audiences`, method: 'get' })
      ),
    create: (cmd: TrainingCmd) =>
      via(
        () => demo.trainingCreate(cmd),
        () => http<string>({ url: `${base}/training/create`, method: 'post', data: cmd })
      ),
    enroll: (id: string) =>
      via(
        () => demo.trainingEnroll(id),
        () => http({ url: `${base}/training/${id}/enroll`, method: 'post' })
      ),
    close: (id: string) =>
      via(
        () => demo.trainingClose(id),
        () => http({ url: `${base}/training/${id}/close`, method: 'post' })
      )
  },

  riskReport: {
    page: (query: RiskReportQuery) =>
      via(
        () => demo.riskReportPage(query),
        () => http<PageData<RiskReport>>({ url: `${base}/risk-report/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.riskReportDetail(id),
        () => http<RiskReport>({ url: `${base}/risk-report/${id}`, method: 'get' })
      ),
    categoryOptions: () =>
      via(
        () => demo.riskReportCategoryOptions(),
        () => http<string[]>({ url: `${base}/risk-report/categories`, method: 'get' })
      ),
    create: (cmd: RiskReportCmd) =>
      via(
        () => demo.riskReportCreate(cmd),
        () => http<string>({ url: `${base}/risk-report/create`, method: 'post', data: cmd })
      ),
    review: (id: string) =>
      via(
        () => demo.riskReportReview(id),
        () => http({ url: `${base}/risk-report/${id}/review`, method: 'post' })
      ),
    issue: (id: string) =>
      via(
        () => demo.riskReportIssue(id),
        () => http({ url: `${base}/risk-report/${id}/issue`, method: 'post' })
      )
  },

  culture: {
    activityPage: (query: CultureQuery) =>
      via(
        () => demo.cultureActivityPage(query),
        () => http<PageData<CultureActivity>>({ url: `${base}/culture/activity/page`, method: 'get', params: query })
      ),
    activityDetail: (id: string) =>
      via(
        () => demo.cultureActivityDetail(id),
        () => http<CultureActivity>({ url: `${base}/culture/activity/${id}`, method: 'get' })
      ),
    materials: () =>
      via(
        () => demo.cultureMaterials(),
        () => http<CultureMaterial[]>({ url: `${base}/culture/materials`, method: 'get' })
      ),
    assess: () =>
      via(
        () => demo.cultureAssess(),
        () => http({ url: `${base}/culture/assess`, method: 'get' })
      ),
    createActivity: (cmd: CultureActivityCmd) =>
      via(
        () => demo.cultureActivityCreate(cmd),
        () => http<string>({ url: `${base}/culture/activity/create`, method: 'post', data: cmd })
      )
  },

  inspect: {
    page: (query: InspectQuery) =>
      via(
        () => demo.inspectTaskPage(query),
        () => http<PageData<InspectTask>>({ url: `${base}/inspect/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.inspectTaskDetail(id),
        () => http<InspectTask>({ url: `${base}/inspect/${id}`, method: 'get' })
      ),
    create: (cmd: InspectTaskCmd) =>
      via(
        () => demo.inspectTaskCreate(cmd),
        () => http<string>({ url: `${base}/inspect/create`, method: 'post', data: cmd })
      ),
    registerIssue: (taskId: string, cmd: InspectIssueCmd) =>
      via(
        () => demo.inspectRegisterIssue(taskId, cmd),
        () => http({ url: `${base}/inspect/${taskId}/issue`, method: 'post', data: cmd })
      ),
    issueAdvance: (taskId: string, issueId: string, status: InspectIssue['status']) =>
      via(
        () => demo.inspectIssueAdvance(taskId, issueId, status),
        () => http({ url: `${base}/inspect/${taskId}/issue/${issueId}/advance`, method: 'post', data: { status } })
      ),
    advance: (taskId: string, status: InspectTask['status']) =>
      via(
        () => demo.inspectTaskAdvance(taskId, status),
        () => http({ url: `${base}/inspect/${taskId}/advance`, method: 'post', data: { status } })
      )
  }
};
