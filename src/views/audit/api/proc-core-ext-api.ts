/**
 * 20261225-chenweihua：W17 流程挖掘 / CCM / RPA / 编排核心数据出口。
 * 演示态走 ../demo/ext/proc-core 内存库（同步、无网络）；后台态走 /audit/v1/proc/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/proc-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/proc-core';
import type {
  CcmAlert,
  CcmAlertQuery,
  CcmRule,
  CcmRuleQuery,
  CcmStatus,
  FlowOption,
  MiningQuery,
  OrchFlow,
  OrchQuery,
  OrchStatus,
  ProcDeviation,
  ProcNode,
  ProcVariant,
  RpaBot,
  RpaQuery
} from '../demo/ext/proc-core';

registerNumericKeys([
  'caseCount',
  'ratio',
  'avgDurationMin',
  'impactedCases',
  'successRate',
  'stepCount',
  'frequency',
  'count',
  'durationMin',
  'cases',
  'checked',
  'hit'
]);

export const procCoreApi = {
  mining: {
    flowOptions: () =>
      via(
        () => demo.miningFlowOptions(),
        () => http<FlowOption[]>({ url: `${BASE}/proc/mining/flows`, method: 'get' })
      ),
    nodes: (flowCode: demo.FlowCode) =>
      via(
        () => demo.miningNodes(flowCode),
        () => http<ProcNode[]>({ url: `${BASE}/proc/mining/nodes`, method: 'get', params: { flowCode } })
      ),
    variants: (query?: MiningQuery) =>
      via(
        () => demo.miningVariantList(query),
        () => http<ProcVariant[]>({ url: `${BASE}/proc/mining/variants`, method: 'get', params: query })
      ),
    variant: (id: string) =>
      via(
        () => demo.miningVariantDetail(id),
        () => http<ProcVariant>({ url: `${BASE}/proc/mining/variant/${id}`, method: 'get' })
      ),
    deviations: (flowCode?: string | null) =>
      via(
        () => demo.miningDeviationList(flowCode),
        () => http<ProcDeviation[]>({ url: `${BASE}/proc/mining/deviations`, method: 'get', params: { flowCode } })
      )
  },

  ccm: {
    rules: (query?: CcmRuleQuery) =>
      via(
        () => demo.ccmRuleList(query),
        () => http<CcmRule[]>({ url: `${BASE}/proc/ccm/rules`, method: 'get', params: query })
      ),
    alerts: (query?: CcmAlertQuery) =>
      via(
        () => demo.ccmAlertList(query),
        () => http<CcmAlert[]>({ url: `${BASE}/proc/ccm/alerts`, method: 'get', params: query })
      ),
    toggle: (id: string, status: CcmStatus) =>
      via(
        () => demo.ccmToggleRule(id, status),
        () => http({ url: `${BASE}/proc/ccm/rule/${id}/toggle`, method: 'post', data: { status } })
      ),
    runCheck: () =>
      via(
        () => demo.ccmRunCheck(),
        () =>
          http<{ checked: number; hit: number; time: string }>({ url: `${BASE}/proc/ccm/run-check`, method: 'post' })
      )
  },

  rpa: {
    list: (query?: RpaQuery) =>
      via(
        () => demo.rpaList(query),
        () => http<RpaBot[]>({ url: `${BASE}/proc/rpa/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.rpaGet(id),
        () => http<RpaBot>({ url: `${BASE}/proc/rpa/${id}`, method: 'get' })
      ),
    run: (id: string) =>
      via(
        () => demo.rpaRun(id),
        () => http({ url: `${BASE}/proc/rpa/${id}/run`, method: 'post' })
      ),
    create: (cmd: demo.RpaCreateCmd) =>
      via(
        () => demo.rpaCreate(cmd),
        () => http<string>({ url: `${BASE}/proc/rpa/create`, method: 'post', data: cmd })
      )
  },

  orch: {
    list: (query?: OrchQuery) =>
      via(
        () => demo.orchList(query),
        () => http<OrchFlow[]>({ url: `${BASE}/proc/orch/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.orchGet(id),
        () => http<OrchFlow>({ url: `${BASE}/proc/orch/${id}`, method: 'get' })
      ),
    run: (id: string) =>
      via(
        () => demo.orchRun(id),
        () => http({ url: `${BASE}/proc/orch/${id}/run`, method: 'post' })
      ),
    toggle: (id: string, status: OrchStatus) =>
      via(
        () => demo.orchToggle(id, status),
        () => http({ url: `${BASE}/proc/orch/${id}/toggle`, method: 'post', data: { status } })
      )
  }
};

export default procCoreApi;
