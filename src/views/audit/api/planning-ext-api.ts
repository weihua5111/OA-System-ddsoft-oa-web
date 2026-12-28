/**
 * 20261225-chenweihua：W2 审计计划域数据出口（对象库 / 风险评估 / 年度计划 / 编辑器 / 调整 / 监控 / 滚动计划）。
 * 演示态走 ../demo/ext/planning-ext 内存库；后台态走 /audit/v1/planning/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/planning-ext';
import type {
  AdjustCmd,
  AdjustDiffField,
  AssessRow,
  AssessWeight,
  AuditObject,
  AuditPlan,
  EntryCmd,
  MonitorRow,
  MonitorSummary,
  ObjectCmd,
  ObjectPageQuery,
  PlanAdjust,
  PlanCmd,
  RollingCell,
  RollingRow,
  RollingSummary
} from '../demo/ext/planning-ext';
import type { PageData } from '../types';

registerNumericKeys([
  'riskScore',
  'grade',
  'weight',
  'planHours',
  'actualHours',
  'progress',
  'deviationHours',
  'deviationRate',
  'budgetHours',
  'versionNo',
  'year',
  'completionRate',
  'coverageRate',
  'threeYear',
  'required',
  'requiredCovered'
]);

export const planningApi = {
  object: {
    tree: () =>
      via(
        () => demo.objectTree(),
        () =>
          http<Array<{ category: string; label: string; count: number }>>({
            url: `${BASE}/planning/object/tree`,
            method: 'get'
          })
      ),
    page: (query: ObjectPageQuery) =>
      via(
        () => demo.objectPage(query),
        () => http<PageData<AuditObject>>({ url: `${BASE}/planning/object/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.objectGet(id),
        () => http<AuditObject>({ url: `${BASE}/planning/object/${id}`, method: 'get' })
      ),
    create: (cmd: ObjectCmd) =>
      via(
        () => demo.objectCreate(cmd),
        () => http<string>({ url: `${BASE}/planning/object/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: ObjectCmd) =>
      via(
        () => demo.objectUpdate(id, cmd),
        () => http({ url: `${BASE}/planning/object/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.objectRemove(id),
        () => http({ url: `${BASE}/planning/object/${id}`, method: 'delete' })
      ),
    syncHr: () =>
      via(
        () => demo.syncHr(),
        () =>
          http<{ synced: number; skipped: number; message: string }>({
            url: `${BASE}/planning/object/sync-hr`,
            method: 'post'
          })
      )
  },

  assess: {
    weights: () =>
      via(
        () => demo.assessWeights(),
        () => http<AssessWeight[]>({ url: `${BASE}/planning/assess/weights`, method: 'get' })
      ),
    saveWeights: (weights: AssessWeight[]) =>
      via(
        () => demo.assessSaveWeights(weights),
        () => http({ url: `${BASE}/planning/assess/weights`, method: 'post', data: { weights } })
      ),
    rows: () =>
      via(
        () => demo.assessRows(),
        () => http<AssessRow[]>({ url: `${BASE}/planning/assess/rows`, method: 'get' })
      ),
    setFactor: (objectId: string, index: number, value: number) =>
      via(
        () => demo.assessSetFactor(objectId, index, value),
        () => http({ url: `${BASE}/planning/assess/factor`, method: 'post', data: { objectId, index, value } })
      ),
    applyAdjust: (objectId: string, reason: string) =>
      via(
        () => demo.assessApplyAdjust(objectId, reason),
        () => http({ url: `${BASE}/planning/assess/adjust`, method: 'post', data: { objectId, reason } })
      ),
    finalize: () =>
      via(
        () => demo.assessFinalize(),
        () => http({ url: `${BASE}/planning/assess/finalize`, method: 'post' })
      ),
    pushPool: (objectId: string) =>
      via(
        () => demo.assessPushPool(objectId),
        () =>
          http<{ pushed: number; message: string }>({
            url: `${BASE}/planning/assess/push-pool`,
            method: 'post',
            data: { objectId }
          })
      )
  },

  plan: {
    page: (query: { year?: number | null; status?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.planPage(query),
        () => http<PageData<AuditPlan>>({ url: `${BASE}/planning/plan/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.planGet(id),
        () => http<AuditPlan>({ url: `${BASE}/planning/plan/${id}`, method: 'get' })
      ),
    create: (cmd: PlanCmd) =>
      via(
        () => demo.planCreate(cmd),
        () => http<string>({ url: `${BASE}/planning/plan/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: PlanCmd) =>
      via(
        () => demo.planUpdate(id, cmd),
        () => http({ url: `${BASE}/planning/plan/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.planRemove(id),
        () => http({ url: `${BASE}/planning/plan/${id}`, method: 'delete' })
      ),
    submitReview: (id: string) =>
      via(
        () => demo.planSubmitReview(id),
        () => http({ url: `${BASE}/planning/plan/${id}/submit-review`, method: 'post' })
      ),
    publish: (id: string) =>
      via(
        () => demo.planPublish(id),
        () => http({ url: `${BASE}/planning/plan/${id}/publish`, method: 'post' })
      ),
    entries: (planId: string) =>
      via(
        () => demo.planEntries(planId),
        () => http({ url: `${BASE}/planning/plan/${planId}/entries`, method: 'get' })
      ),
    editorPool: (planId: string) =>
      via(
        () => demo.editorPool(planId),
        () =>
          http<Array<{ objectId: string; objectName: string; riskScore: number; grade: string; inPlan: boolean }>>({
            url: `${BASE}/planning/plan/${planId}/editor-pool`,
            method: 'get'
          })
      ),
    saveEntries: (planId: string, entries: EntryCmd[]) =>
      via(
        () => demo.editorSaveEntries(planId, entries),
        () => http({ url: `${BASE}/planning/plan/${planId}/entries`, method: 'post', data: { entries } })
      )
  },

  adjust: {
    list: () =>
      via(
        () => demo.adjustList(),
        () => http<PlanAdjust[]>({ url: `${BASE}/planning/adjust/list`, method: 'get' })
      ),
    create: (cmd: AdjustCmd) =>
      via(
        () => demo.adjustCreate(cmd),
        () => http<string>({ url: `${BASE}/planning/adjust/create`, method: 'post', data: cmd })
      ),
    approve: (id: string, opinion: string) =>
      via(
        () => demo.adjustApprove(id, opinion),
        () => http({ url: `${BASE}/planning/adjust/${id}/approve`, method: 'post', data: { opinion } })
      ),
    reject: (id: string, opinion: string) =>
      via(
        () => demo.adjustReject(id, opinion),
        () => http({ url: `${BASE}/planning/adjust/${id}/reject`, method: 'post', data: { opinion } })
      ),
    remove: (id: string) =>
      via(
        () => demo.adjustRemove(id),
        () => http({ url: `${BASE}/planning/adjust/${id}`, method: 'delete' })
      )
  },

  monitor: {
    rows: () =>
      via(
        () => demo.monitorRows(),
        () => http<MonitorRow[]>({ url: `${BASE}/planning/monitor/rows`, method: 'get' })
      ),
    summary: () =>
      via(
        () => demo.monitorSummary(),
        () => http<MonitorSummary>({ url: `${BASE}/planning/monitor/summary`, method: 'get' })
      )
  },

  rolling: {
    rows: () =>
      via(
        () => demo.rollingRows(),
        () =>
          http<Array<RollingRow & { objectName: string; category: string; required: boolean; riskScore: number }>>({
            url: `${BASE}/planning/rolling/rows`,
            method: 'get'
          })
      ),
    toggle: (objectId: string, year: string) =>
      via(
        () => demo.rollingToggle(objectId, year),
        () =>
          http<RollingCell>({ url: `${BASE}/planning/rolling/toggle`, method: 'post', data: { objectId, year } })
      ),
    summary: () =>
      via(
        () => demo.rollingSummary(),
        () => http<RollingSummary>({ url: `${BASE}/planning/rolling/summary`, method: 'get' })
      )
  }
};

export default planningApi;
export type { AdjustDiffField };
