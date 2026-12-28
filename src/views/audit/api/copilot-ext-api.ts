/**
 * 20261225-chenweihua：FE-W12 AI Copilot（建议中心 / 轨迹 / EvalOps 评测）数据出口。
 * 演示态走 ../demo/ext/copilot-ext 内存库（同步、无网络）；后台态走 /audit/v1/copilot/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/copilot-ext';
import type {
  AiSuggestion,
  AiTrace,
  EvalBatch,
  EvalSet,
  FailureCase,
  GateCheck,
  ModifiedAdoptCmd,
  RedTeamSet,
  SuggestionQuery,
  TraceQuery
} from '../demo/ext/copilot-ext';
import type { PageData } from '../types';

registerNumericKeys(['confidence', 'latencyMs', 'inputTokens', 'outputTokens', 'sampleCount', 'passRate']);

const base = `${BASE}/copilot`;

export const copilotApi = {
  suggestion: {
    page: (query: SuggestionQuery) =>
      via(
        () => demo.suggestionPage(query),
        () => http<PageData<AiSuggestion>>({ url: `${base}/suggestion/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.suggestionDetail(id),
        () => http<AiSuggestion>({ url: `${base}/suggestion/${id}`, method: 'get' })
      ),
    adopt: (id: string) =>
      via(
        () => demo.suggestionAdopt(id),
        () => http({ url: `${base}/suggestion/${id}/adopt`, method: 'post' })
      ),
    modifiedAdopt: (id: string, cmd: ModifiedAdoptCmd) =>
      via(
        () => demo.suggestionModifiedAdopt(id, cmd),
        () => http({ url: `${base}/suggestion/${id}/modified-adopt`, method: 'post', data: cmd })
      ),
    reject: (id: string, reason: string) =>
      via(
        () => demo.suggestionReject(id, reason),
        () => http({ url: `${base}/suggestion/${id}/reject`, method: 'post', data: { reason } })
      ),
    create: (cmd: demo.SuggestionCreateCmd) =>
      via(
        () => demo.suggestionCreate(cmd),
        () => http<AiSuggestion>({ url: `${base}/suggestion`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.suggestionRemove(id),
        () => http({ url: `${base}/suggestion/${id}`, method: 'delete' })
      )
  },

  trace: {
    page: (query: TraceQuery) =>
      via(
        () => demo.tracePage(query),
        () => http<PageData<AiTrace>>({ url: `${base}/trace/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.traceDetail(id),
        () => http<AiTrace>({ url: `${base}/trace/${id}`, method: 'get' })
      )
  },

  eval: {
    sets: () =>
      via(
        () => demo.evalSetList(),
        () => http<EvalSet[]>({ url: `${base}/eval/sets`, method: 'get' })
      ),
    batches: () =>
      via(
        () => demo.evalBatchList(),
        () => http<EvalBatch[]>({ url: `${base}/eval/batches`, method: 'get' })
      ),
    failures: (batchCode: string) =>
      via(
        () => demo.evalFailures(batchCode),
        () => http<FailureCase[]>({ url: `${base}/eval/${batchCode}/failures`, method: 'get' })
      ),
    redTeams: () =>
      via(
        () => demo.redTeamList(),
        () => http<RedTeamSet[]>({ url: `${base}/eval/red-team`, method: 'get' })
      ),
    gates: () =>
      via(
        () => demo.gateList(),
        () => http<GateCheck[]>({ url: `${base}/eval/gates`, method: 'get' })
      ),
    run: (evalSetId: string) =>
      via(
        () => demo.runEval(evalSetId),
        () => http<EvalBatch>({ url: `${base}/eval/run`, method: 'post', data: { evalSetId } })
      ),
    setCreate: (cmd: demo.EvalSetCmd) =>
      via(
        () => demo.evalSetCreate(cmd),
        () => http<EvalSet>({ url: `${base}/eval/sets`, method: 'post', data: cmd })
      ),
    setUpdate: (id: string, cmd: Partial<demo.EvalSetCmd>) =>
      via(
        () => demo.evalSetUpdate(id, cmd),
        () => http<EvalSet>({ url: `${base}/eval/sets/${id}`, method: 'put', data: cmd })
      ),
    setRemove: (id: string) =>
      via(
        () => demo.evalSetRemove(id),
        () => http({ url: `${base}/eval/sets/${id}`, method: 'delete' })
      ),
    batchRemove: (id: string) =>
      via(
        () => demo.evalBatchRemove(id),
        () => http({ url: `${base}/eval/batches/${id}`, method: 'delete' })
      ),
    failureCreate: (batchCode: string, cmd: demo.FailureCmd) =>
      via(
        () => demo.failureCreate(batchCode, cmd),
        () => http<FailureCase>({ url: `${base}/eval/batches/${batchCode}/failures`, method: 'post', data: cmd })
      ),
    failureRemove: (batchCode: string, failureId: string) =>
      via(
        () => demo.failureRemove(batchCode, failureId),
        () => http({ url: `${base}/eval/batches/${batchCode}/failures/${failureId}`, method: 'delete' })
      ),
    failureHandle: (batchCode: string, failureId: string, cmd: demo.FailureHandleCmd) =>
      via(
        () => demo.failureHandle(batchCode, failureId, cmd),
        () =>
          http<FailureCase>({
            url: `${base}/eval/batches/${batchCode}/failures/${failureId}/handle`,
            method: 'post',
            data: cmd
          })
      ),
    rerunGate: () =>
      via(
        () => demo.rerunGate(),
        () => http<GateCheck[]>({ url: `${base}/eval/gates/rerun`, method: 'post' })
      ),
    adoptionTrend: () =>
      via(
        () => demo.adoptionTrend(),
        () =>
          http<{ code: string; adoptionRate: number; accuracy: number }[]>({
            url: `${base}/eval/adoption-trend`,
            method: 'get'
          })
      )
  }
};

export default copilotApi;
