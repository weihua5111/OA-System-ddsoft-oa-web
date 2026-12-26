/**
 * 20261225-chenweihua：W29 量化风险核心数据出口（偏好声明 / 限额 / 传导链 / 情景压力测试 / 蒙特卡洛模拟）。
 * 演示态走 ../demo/ext/quant-core 内存库（同步、无网络）；后台态走 /audit/v1/quant/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/quant-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/quant-core';
import type {
  ChainNode,
  ConductionChain,
  ConductionResultRow,
  LimitQuery,
  PrefStatement,
  RiskLimit,
  RiskScenario,
  ScenarioCmd,
  ScenarioResultRow,
  SimInput,
  SimPreset,
  SimResult
} from '../demo/ext/quant-core';

registerNumericKeys([
  'limitValue',
  'usedValue',
  'usageRate',
  'probability',
  'shockPct',
  'baselineValue',
  'currentValue',
  'weight',
  'elasticity',
  'mean',
  'stdDev',
  'min',
  'max',
  'iterations',
  'confidence',
  'p5',
  'p50',
  'p95',
  'varValue',
  'cvarValue',
  'elapsedMs',
  'count'
]);

export const quantCoreApi = {
  preference: {
    list: () =>
      via(
        () => demo.preferenceList(),
        () => http<PrefStatement[]>({ url: `${BASE}/quant/preference/list`, method: 'get' })
      ),
    get: (id: string) =>
      via(
        () => demo.preferenceGet(id),
        () => http<PrefStatement>({ url: `${BASE}/quant/preference/${id}`, method: 'get' })
      )
  },

  limit: {
    list: (query?: LimitQuery) =>
      via(
        () => demo.limitList(query),
        () => http<RiskLimit[]>({ url: `${BASE}/quant/limit/list`, method: 'get', params: query })
      ),
    disposition: (id: string, measure: string) =>
      via(
        () => demo.limitDisposition(id, measure),
        () => http({ url: `${BASE}/quant/limit/${id}/disposition`, method: 'post', data: { measure } })
      ),
    adjust: (id: string, newLimit: number) =>
      via(
        () => demo.limitAdjust(id, newLimit),
        () => http({ url: `${BASE}/quant/limit/${id}/adjust`, method: 'post', data: { newLimit } })
      )
  },

  conduction: {
    list: () =>
      via(
        () => demo.chainList(),
        () => http<ConductionChain[]>({ url: `${BASE}/quant/conduction/list`, method: 'get' })
      ),
    get: (id: string) =>
      via(
        () => demo.chainGet(id),
        () => http<ConductionChain>({ url: `${BASE}/quant/conduction/${id}`, method: 'get' })
      ),
    updateNode: (
      chainId: string,
      nodeId: string,
      patch: { weight: number; elasticity: number; currentValue: number }
    ) =>
      via(
        () => demo.chainUpdateNode(chainId, nodeId, patch),
        () => http({ url: `${BASE}/quant/conduction/${chainId}/node/${nodeId}/update`, method: 'post', data: patch })
      ),
    compute: (chainId: string, shockPct: number) =>
      via(
        () => demo.chainCompute(chainId, shockPct),
        () =>
          http<ConductionResultRow[]>({
            url: `${BASE}/quant/conduction/${chainId}/compute`,
            method: 'post',
            data: { shockPct }
          })
      )
  },

  scenario: {
    list: () =>
      via(
        () => demo.scenarioList(),
        () => http<RiskScenario[]>({ url: `${BASE}/quant/scenario/list`, method: 'get' })
      ),
    get: (id: string) =>
      via(
        () => demo.scenarioGet(id),
        () => http<RiskScenario>({ url: `${BASE}/quant/scenario/${id}`, method: 'get' })
      ),
    create: (cmd: ScenarioCmd) =>
      via(
        () => demo.scenarioCreate(cmd),
        () => http<string>({ url: `${BASE}/quant/scenario/create`, method: 'post', data: cmd })
      ),
    run: (id: string) =>
      via(
        () => demo.scenarioRun(id),
        () => http<ScenarioResultRow[]>({ url: `${BASE}/quant/scenario/${id}/run`, method: 'post' })
      )
  },

  sim: {
    presets: () =>
      via(
        () => demo.presetList(),
        () => http<SimPreset[]>({ url: `${BASE}/quant/sim/preset/list`, method: 'get' })
      ),
    run: (input: SimInput) =>
      via(
        () => demo.simRun(input),
        () => http<SimResult>({ url: `${BASE}/quant/sim/run`, method: 'post', data: input })
      )
  }
};

export type { ChainNode };

export default quantCoreApi;
