/**
 * 20261225-chenweihua：W08 审计资源域数据出口（人员库 / 排期负荷 / 外聘申请考核 / 机构制度 / 绩效考核）。
 * 演示态走 ../demo/ext/res-core 内存库；后台态走 /audit/v1/res/** 接口；解包与数值归一化在 ../http-client。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/res-core';
import type {
  CharterCmd,
  CharterDoc,
  ExternalCmd,
  ExternalEval,
  ExternalHire,
  HeatRow,
  OrgUnit,
  OrgUnitCmd,
  PerfGrade,
  PerfReview,
  PerfReviewCmd,
  PerfScheme,
  PerfSchemeCmd,
  PerfScoreCmd,
  ResourceConflict,
  Staff,
  StaffCmd,
  StaffQuery,
  StaffStatus
} from '../demo/ext/res-core';
import type { PageData } from '../types';

registerNumericKeys([
  'availableRate',
  'days',
  'dailyFee',
  'memberCount',
  'load',
  'score',
  'weight',
  'year',
  'adoptionRate'
]);

export const resCoreApi = {
  staff: {
    tags: () =>
      via(
        () => demo.staffTags(),
        () => http<string[]>({ url: `${BASE}/res/staff/tags`, method: 'get' })
      ),
    titles: () =>
      via(
        () => demo.staffTitles(),
        () => http<string[]>({ url: `${BASE}/res/staff/titles`, method: 'get' })
      ),
    stats: () =>
      via(
        () => demo.staffStats(),
        () =>
          http<{ total: number; holder: number; nearExpiry: number; expired: number }>({
            url: `${BASE}/res/staff/stats`,
            method: 'get'
          })
      ),
    page: (query: StaffQuery) =>
      via(
        () => demo.staffPage(query),
        () => http<PageData<Staff>>({ url: `${BASE}/res/staff/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.staffGet(id),
        () => http<Staff>({ url: `${BASE}/res/staff/${id}`, method: 'get' })
      ),
    create: (cmd: StaffCmd) =>
      via(
        () => demo.staffCreate(cmd),
        () => http<string>({ url: `${BASE}/res/staff/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: StaffCmd) =>
      via(
        () => demo.staffUpdate(id, cmd),
        () => http({ url: `${BASE}/res/staff/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.staffRemove(id),
        () => http({ url: `${BASE}/res/staff/${id}`, method: 'delete' })
      ),
    setStatus: (id: string, status: StaffStatus) =>
      via(
        () => demo.staffStatus(id, status),
        () => http({ url: `${BASE}/res/staff/${id}/status`, method: 'post', data: { status } })
      )
  },

  plan: {
    heat: () =>
      via(
        () => demo.heatRows(),
        () => http<HeatRow[]>({ url: `${BASE}/res/plan/heat`, method: 'get' })
      ),
    conflicts: () =>
      via(
        () => demo.conflictList(),
        () => http<ResourceConflict[]>({ url: `${BASE}/res/plan/conflicts`, method: 'get' })
      ),
    externals: () =>
      via(
        () => demo.externalList(),
        () => http<ExternalHire[]>({ url: `${BASE}/res/plan/external/list`, method: 'get' })
      ),
    evals: (hireId?: string) =>
      via(
        () => demo.externalEvalList(hireId),
        () => http<ExternalEval[]>({ url: `${BASE}/res/plan/external/evals`, method: 'get', params: { hireId } })
      ),
    externalCreate: (cmd: ExternalCmd) =>
      via(
        () => demo.externalCreate(cmd),
        () => http<string>({ url: `${BASE}/res/plan/external/create`, method: 'post', data: cmd })
      ),
    externalApprove: (id: string, opinion: string) =>
      via(
        () => demo.externalApprove(id, opinion),
        () => http({ url: `${BASE}/res/plan/external/${id}/approve`, method: 'post', data: { opinion } })
      ),
    externalReject: (id: string, opinion: string) =>
      via(
        () => demo.externalReject(id, opinion),
        () => http({ url: `${BASE}/res/plan/external/${id}/reject`, method: 'post', data: { opinion } })
      ),
    externalUpdate: (id: string, cmd: ExternalCmd) =>
      via(
        () => demo.externalUpdate(id, cmd),
        () => http({ url: `${BASE}/res/plan/external/${id}/update`, method: 'post', data: cmd })
      ),
    externalRemove: (id: string) =>
      via(
        () => demo.externalRemove(id),
        () => http({ url: `${BASE}/res/plan/external/${id}`, method: 'delete' })
      ),
    evalCreate: (cmd: { hireId: string; score: number; conclusion: string; evaluator: string }) =>
      via(
        () => demo.externalEvalCreate(cmd),
        () => http<string>({ url: `${BASE}/res/plan/external/eval`, method: 'post', data: cmd })
      )
  },

  org: {
    units: () =>
      via(
        () => demo.orgUnits(),
        () => http<OrgUnit[]>({ url: `${BASE}/res/org/units`, method: 'get' })
      ),
    categories: () =>
      via(
        () => demo.charterCategories(),
        () => http<string[]>({ url: `${BASE}/res/org/charter/categories`, method: 'get' })
      ),
    charters: (query: { keyword?: string; category?: string | null; status?: string | null }) =>
      via(
        () => demo.charterList(query),
        () => http<CharterDoc[]>({ url: `${BASE}/res/org/charter/list`, method: 'get', params: query })
      ),
    charterGet: (id: string) =>
      via(
        () => demo.charterGet(id),
        () => http<CharterDoc>({ url: `${BASE}/res/org/charter/${id}`, method: 'get' })
      ),
    charterCreate: (cmd: CharterCmd) =>
      via(
        () => demo.charterCreate(cmd),
        () => http<string>({ url: `${BASE}/res/org/charter/create`, method: 'post', data: cmd })
      ),
    charterPublish: (id: string, note: string) =>
      via(
        () => demo.charterPublishVersion(id, note),
        () => http({ url: `${BASE}/res/org/charter/${id}/publish`, method: 'post', data: { note } })
      ),
    charterDeprecate: (id: string) =>
      via(
        () => demo.charterDeprecate(id),
        () => http({ url: `${BASE}/res/org/charter/${id}/deprecate`, method: 'post' })
      ),
    charterUpdate: (id: string, cmd: CharterCmd) =>
      via(
        () => demo.charterUpdate(id, cmd),
        () => http({ url: `${BASE}/res/org/charter/${id}/update`, method: 'post', data: cmd })
      ),
    charterRemove: (id: string) =>
      via(
        () => demo.charterRemove(id),
        () => http({ url: `${BASE}/res/org/charter/${id}`, method: 'delete' })
      ),
    unitSave: (cmd: OrgUnitCmd) =>
      via(
        () => demo.orgUnitSave(cmd),
        () => http<string>({ url: `${BASE}/res/org/unit/save`, method: 'post', data: cmd })
      ),
    unitRemove: (id: string) =>
      via(
        () => demo.orgUnitRemove(id),
        () => http({ url: `${BASE}/res/org/unit/${id}`, method: 'delete' })
      )
  },

  perf: {
    schemes: () =>
      via(
        () => demo.perfSchemes(),
        () => http<PerfScheme[]>({ url: `${BASE}/res/perf/schemes`, method: 'get' })
      ),
    depts: () =>
      via(
        () => demo.perfDepts(),
        () => http<string[]>({ url: `${BASE}/res/perf/depts`, method: 'get' })
      ),
    reviewPage: (query: {
      keyword?: string;
      dept?: string | null;
      year?: number | null;
      grade?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.perfReviewPage(query),
        () => http<PageData<PerfReview>>({ url: `${BASE}/res/perf/review/page`, method: 'get', params: query })
      ),
    gradeDist: () =>
      via(
        () => demo.perfGradeDist(),
        () =>
          http<Array<{ grade: PerfGrade; label: string; count: number }>>({
            url: `${BASE}/res/perf/grade-dist`,
            method: 'get'
          })
      ),
    score: (id: string, cmd: PerfScoreCmd) =>
      via(
        () => demo.perfScore(id, cmd),
        () => http({ url: `${BASE}/res/perf/${id}/score`, method: 'post', data: cmd })
      ),
    finalize: (id: string, grade: PerfGrade) =>
      via(
        () => demo.perfFinalize(id, grade),
        () => http({ url: `${BASE}/res/perf/${id}/finalize`, method: 'post', data: { grade } })
      ),
    reviewCreate: (cmd: PerfReviewCmd) =>
      via(
        () => demo.perfReviewCreate(cmd),
        () => http<string>({ url: `${BASE}/res/perf/review/create`, method: 'post', data: cmd })
      ),
    reviewRemove: (id: string) =>
      via(
        () => demo.perfReviewRemove(id),
        () => http({ url: `${BASE}/res/perf/review/${id}`, method: 'delete' })
      ),
    schemeSave: (cmd: PerfSchemeCmd) =>
      via(
        () => demo.perfSchemeSave(cmd),
        () => http<string>({ url: `${BASE}/res/perf/scheme/save`, method: 'post', data: cmd })
      ),
    schemeRemove: (id: string) =>
      via(
        () => demo.perfSchemeRemove(id),
        () => http({ url: `${BASE}/res/perf/scheme/${id}`, method: 'delete' })
      )
  }
};

export default resCoreApi;
