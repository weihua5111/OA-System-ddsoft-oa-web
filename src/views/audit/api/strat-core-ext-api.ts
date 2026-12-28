/**
 * 20261225-chenweihua：W19 战略审计核心域数据出口（战略举措 / 经营绩效 / 管理审计 / 价值审计）。
 * 演示态走 ../demo/ext/strat-core 内存库（同步、无网络）；后台态走 /audit/v1/strat/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/strat-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/strat-core';
import type {
  ActionStatus,
  DefectPriority,
  DefectStatus,
  MgmtDefect,
  MgmtPhase,
  MgmtProject,
  MgmtStatus,
  PerfIndicator,
  StrategyAction,
  StrategyGoal,
  ValueItem,
  ValueStatus,
  ValueType
} from '../demo/ext/strat-core';
import type { PageData } from '../types';

registerNumericKeys([
  'year',
  'progress',
  'target',
  'actual',
  'attainment',
  'deviation',
  'budget',
  'contribution',
  'strategyScore',
  'opsScore',
  'totalScore',
  'score'
]);

export const stratCoreApi = {
  action: {
    page: (params: {
      status?: ActionStatus | null;
      year?: number | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.actionPage(params),
        () => http<PageData<StrategyAction>>({ url: `${BASE}/strat/action/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.actionDetail(id),
        () => http<StrategyAction>({ url: `${BASE}/strat/action/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      ownerDept: string;
      ownerName: string;
      year: number;
      milestone: string;
      targetDesc: string;
      dueAt: string;
      riskNote: string;
    }) =>
      via(
        () => demo.actionCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/action/create`, method: 'post', data: cmd })
      ),
    goals: () =>
      via(
        () => demo.goalSummary(),
        () => http<StrategyGoal[]>({ url: `${BASE}/strat/action/goals`, method: 'get' })
      )
  },

  perf: {
    page: (params: {
      unit?: string | null;
      year?: number | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.perfPage(params),
        () => http<PageData<PerfIndicator>>({ url: `${BASE}/strat/perf/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.perfDetail(id),
        () => http<PerfIndicator>({ url: `${BASE}/strat/perf/${id}`, method: 'get' })
      ),
    create: (cmd: {
      unit: string;
      year: number;
      indicator: string;
      unitLabel: string;
      target: number;
      actual: number;
      note: string;
    }) =>
      via(
        () => demo.perfCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/perf/create`, method: 'post', data: cmd })
      )
  },

  mgmt: {
    projectPage: (params: {
      status?: MgmtStatus | null;
      phase?: MgmtPhase | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.mgmtProjectPage(params),
        () => http<PageData<MgmtProject>>({ url: `${BASE}/strat/mgmt/project/page`, method: 'get', params })
      ),
    projectDetail: (id: string) =>
      via(
        () => demo.mgmtProjectDetail(id),
        () => http<MgmtProject>({ url: `${BASE}/strat/mgmt/project/${id}`, method: 'get' })
      ),
    projectCreate: (cmd: {
      name: string;
      targetUnit: string;
      scope: string;
      ownerName: string;
      startAt: string;
      endAt: string;
    }) =>
      via(
        () => demo.mgmtProjectCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/mgmt/project/create`, method: 'post', data: cmd })
      ),
    defectPage: (params: {
      projectId?: string | null;
      priority?: DefectPriority | null;
      status?: DefectStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.defectPage(params),
        () => http<PageData<MgmtDefect>>({ url: `${BASE}/strat/mgmt/defect/page`, method: 'get', params })
      ),
    defectDetail: (id: string) =>
      via(
        () => demo.defectDetail(id),
        () => http<MgmtDefect>({ url: `${BASE}/strat/mgmt/defect/${id}`, method: 'get' })
      ),
    defectCreate: (cmd: {
      projectId: string;
      title: string;
      rootCause: string;
      suggestion: string;
      priority: DefectPriority;
    }) =>
      via(
        () => demo.defectCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/mgmt/defect/create`, method: 'post', data: cmd })
      ),
    defectStatus: (id: string, status: DefectStatus) =>
      via(
        () => demo.defectStatus(id, status),
        () => http({ url: `${BASE}/strat/mgmt/defect/${id}/status`, method: 'post', data: { status } })
      )
  },

  value: {
    summary: () =>
      via(
        () => demo.valueSummary(),
        () =>
          http<{ eva: number; economicAdded: number; costDown: number; mgmtItems: number; confirmed: number }>({
            url: `${BASE}/strat/value/summary`,
            method: 'get'
          })
      ),
    page: (params: {
      type?: ValueType | null;
      status?: ValueStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.valuePage(params),
        () => http<PageData<ValueItem>>({ url: `${BASE}/strat/value/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.valueDetail(id),
        () => http<ValueItem>({ url: `${BASE}/strat/value/${id}`, method: 'get' })
      ),
    recognize: (id: string, status: ValueStatus) =>
      via(
        () => demo.valueRecognize(id, status),
        () => http({ url: `${BASE}/strat/value/${id}/recognize`, method: 'post', data: { status } })
      )
  }
};

export default stratCoreApi;

// 20261227-C10 深度补齐：增改删 / 流转包装（演示内存态 + 后台契约双态）。
export const c10StratCoreApi = {
  goal: {
    create: (cmd: demo.GoalCmd) =>
      via(
        () => demo.goalCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/goal/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.GoalCmd) =>
      via(
        () => demo.goalUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/goal/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.goalRemove(id),
        () => http({ url: `${BASE}/strat/goal/${id}/remove`, method: 'post' })
      )
  },
  action: {
    update: (id: string, cmd: demo.ActionUpdateCmd) =>
      via(
        () => demo.actionUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/action/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.actionRemove(id),
        () => http({ url: `${BASE}/strat/action/${id}/remove`, method: 'post' })
      ),
    progress: (id: string, progress: number, status?: ActionStatus) =>
      via(
        () => demo.actionProgress(id, progress, status),
        () => http({ url: `${BASE}/strat/action/${id}/progress`, method: 'post', data: { progress, status } })
      )
  },
  perf: {
    update: (id: string, cmd: demo.PerfUpdateCmd) =>
      via(
        () => demo.perfUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/perf/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.perfRemove(id),
        () => http({ url: `${BASE}/strat/perf/${id}/remove`, method: 'post' })
      )
  },
  mgmt: {
    projectUpdate: (id: string, cmd: demo.MgmtProjectUpdateCmd) =>
      via(
        () => demo.mgmtProjectUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/mgmt/project/${id}/update`, method: 'post', data: cmd })
      ),
    projectRemove: (id: string) =>
      via(
        () => demo.mgmtProjectRemove(id),
        () => http({ url: `${BASE}/strat/mgmt/project/${id}/remove`, method: 'post' })
      ),
    defectUpdate: (id: string, cmd: demo.DefectUpdateCmd) =>
      via(
        () => demo.defectUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/mgmt/defect/${id}/update`, method: 'post', data: cmd })
      ),
    defectRemove: (id: string) =>
      via(
        () => demo.defectRemove(id),
        () => http({ url: `${BASE}/strat/mgmt/defect/${id}/remove`, method: 'post' })
      )
  },
  value: {
    create: (cmd: demo.ValueCmd) =>
      via(
        () => demo.valueCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/value/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.ValueCmd) =>
      via(
        () => demo.valueUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/value/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.valueRemove(id),
        () => http({ url: `${BASE}/strat/value/${id}/remove`, method: 'post' })
      )
  }
};
