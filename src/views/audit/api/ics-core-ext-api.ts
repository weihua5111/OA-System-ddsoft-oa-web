/**
 * 20261225-chenweihua：W37 内控体系运营数据出口。
 * 演示态走 ../demo/ext/ics-core 内存库（同步、无网络）；后台态走 /audit/v1/ics/** 接口；
 * 两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/ics-core';
import type {
  Appraise,
  ControlMatrixRow,
  CoverageRow,
  CycleNode,
  DefectLevel,
  DispatchTarget,
  DutyMatrix,
  EmbedRule,
  EvalRow,
  IcsDefect,
  Interview,
  IsScan,
  Lamp,
  Nominee,
  PlanTask,
  QuarterTrack,
  SupervisionItem,
  Walkthrough
} from '../demo/ext/ics-core';
import type { PageData } from '../types';

registerNumericKeys(['progress', 'score', 'weight', 'rankNo', 'impact', 'likelihood', 'confidence', 'amount', 'total']);

const base = `${BASE}/ics`;

export const icsCoreApi = {
  cycleNodes: () =>
    via(
      () => demo.cycleNodes(),
      () => http<CycleNode[]>({ url: `${base}/cycle-nodes`, method: 'get' })
    ),
  planTask: {
    page: (query: Record<string, unknown>) =>
      via(
        () => demo.planTaskPage(query),
        () => http<PageData<PlanTask>>({ url: `${base}/plan-task/page`, method: 'get', params: query })
      ),
    urge: (id: string) =>
      via(
        () => demo.urgeTask(id),
        () => http({ url: `${base}/plan-task/${id}/urge`, method: 'post' })
      )
  },
  nominee: {
    list: () =>
      via(
        () => demo.nominees(),
        () => http<Nominee[]>({ url: `${base}/risk-nominee/list`, method: 'get' })
      ),
    rank: () =>
      via(
        () => demo.rankNominees(),
        () => http<Nominee[]>({ url: `${base}/risk-nominee/rank`, method: 'post' })
      )
  },
  supervision: {
    page: (query: Record<string, unknown>) =>
      via(
        () => demo.supervisionPage(query),
        () => http<SupervisionItem[]>({ url: `${base}/supervision/page`, method: 'get', params: query })
      ),
    dispatch: (id: string, target: DispatchTarget) =>
      via(
        () => demo.dispatchItem(id, target),
        () => http({ url: `${base}/supervision/${id}/dispatch`, method: 'post', data: { target } })
      ),
    dupGroups: () =>
      via(
        () => demo.duplicateGroups(),
        () => http<Array<{ group: string; count: number }>>({ url: `${base}/supervision/dup-groups`, method: 'get' })
      )
  },
  dutyMatrix: () =>
    via(
      () => demo.dutyMatrix(),
      () => http<DutyMatrix[]>({ url: `${base}/duty-matrix`, method: 'get' })
    ),
  defect: {
    page: (query: Record<string, unknown>) =>
      via(
        () => demo.defectPage(query),
        () => http<PageData<IcsDefect>>({ url: `${base}/defect/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.defectDetail(id),
        () => http<IcsDefect>({ url: `${base}/defect/${id}`, method: 'get' })
      ),
    confirm: (
      id: string,
      cmd: {
        confirmLevel: DefectLevel;
        deviationReason: string;
        meetingNo: string;
        meetingAt: string;
        meetingBy: string;
      }
    ) =>
      via(
        () => demo.confirmDefect(id, cmd),
        () => http({ url: `${base}/defect/${id}/confirm`, method: 'post', data: cmd })
      ),
    anchors: () =>
      via(
        () => demo.anchorStandards(),
        () => http({ url: `${base}/defect/anchors`, method: 'get' })
      )
  },
  walkthrough: {
    list: () =>
      via(
        () => demo.walkthroughList(),
        () => http<Walkthrough[]>({ url: `${base}/walkthrough/list`, method: 'get' })
      ),
    calcSample: (controlType: string, frequency: string, annualCount: number) =>
      via(
        () => demo.calcSample(controlType as 'AUTO' | 'MANUAL', frequency, annualCount),
        () =>
          http<{ samples: number; basis: string }>({
            url: `${base}/walkthrough/calc-sample`,
            method: 'post',
            data: { controlType, frequency, annualCount }
          })
      )
  },
  scan: {
    list: () =>
      via(
        () => demo.scanList(),
        () => http<IsScan[]>({ url: `${base}/is-scan/list`, method: 'get' })
      ),
    toggle: (id: string) =>
      via(
        () => demo.toggleScanResult(id),
        () => http({ url: `${base}/is-scan/${id}/toggle`, method: 'post' })
      )
  },
  controlMatrix: () =>
    via(
      () => demo.controlMatrix(),
      () => http<ControlMatrixRow[]>({ url: `${base}/control-measure/matrix`, method: 'get' })
    ),
  embedRule: {
    list: () =>
      via(
        () => demo.embedRules(),
        () => http<EmbedRule[]>({ url: `${base}/embed-rule/list`, method: 'get' })
      ),
    toggle: (id: string) =>
      via(
        () => demo.toggleRule(id),
        () => http({ url: `${base}/embed-rule/${id}/toggle`, method: 'post' })
      )
  },
  eval: {
    list: (type?: string) =>
      via(
        () => demo.evalList(type),
        () => http<EvalRow[]>({ url: `${base}/supervise/list`, method: 'get', params: { type } })
      ),
    approve: (id: string, meetingNo: string) =>
      via(
        () => demo.approveEval(id, meetingNo),
        () => http({ url: `${base}/supervise/${id}/approve`, method: 'post', data: { meetingNo } })
      ),
    file: (id: string, fileNo: string) =>
      via(
        () => demo.fileEval(id, fileNo),
        () => http({ url: `${base}/supervise/${id}/file`, method: 'post', data: { fileNo } })
      ),
    importDefects: (id: string) =>
      via(
        () => demo.importExtDefects(id),
        () =>
          http<{ created: number; skipped: number }>({ url: `${base}/supervise/${id}/import-defect`, method: 'post' })
      )
  },
  coverage: () =>
    via(
      () => demo.coverageLedger(),
      () => http<CoverageRow[]>({ url: `${base}/coverage/ledger`, method: 'get' })
    ),
  appraise: {
    list: () =>
      via(
        () => demo.appraiseList(),
        () => http<Appraise[]>({ url: `${base}/appraise/list`, method: 'get' })
      ),
    interviews: () =>
      via(
        () => demo.interviews(),
        () => http<Interview[]>({ url: `${base}/interview/list`, method: 'get' })
      ),
    closeInterview: (id: string) =>
      via(
        () => demo.closeInterview(id),
        () => http({ url: `${base}/interview/${id}/close`, method: 'post' })
      ),
    moveToPenalty: (id: string) =>
      via(
        () => demo.moveToPenalty(id),
        () => http({ url: `${base}/interview/${id}/move-penalty`, method: 'post' })
      )
  },
  quarterTrack: {
    page: (query: Record<string, unknown>) =>
      via(
        () => demo.quarterTrackPage(query),
        () => http<QuarterTrack[]>({ url: `${base}/quarter-track/page`, method: 'get', params: query })
      ),
    setLamp: (id: string, cmd: { lamp: Lamp; reason: string }) =>
      via(
        () => demo.setLamp(id, cmd),
        () => http({ url: `${base}/quarter-track/${id}/lamp`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.submitTrack(id),
        () => http({ url: `${base}/quarter-track/${id}/submit`, method: 'post' })
      ),
    urge: (id: string) =>
      via(
        () => demo.urgeTrack(id),
        () => http({ url: `${base}/quarter-track/${id}/urge`, method: 'post' })
      )
  }
};

export default icsCoreApi;
