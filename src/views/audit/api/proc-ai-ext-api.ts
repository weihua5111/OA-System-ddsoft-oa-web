/**
 * 20261225-chenweihua：W17 智能体测试 / IDP / 连接器 / 自动化治理数据出口。
 * 演示态走 ../demo/ext/proc-ai 内存库（同步、无网络）；后台态走 /audit/v1/proc/ai/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/proc-ai.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/proc-ai';
import type {
  AgentCase,
  AgentQuery,
  ChangeApproval,
  ConnLog,
  ConnQuery,
  Connector,
  GovAsset,
  GovQuery,
  IdpDoc,
  IdpQuery
} from '../demo/ext/proc-ai';

registerNumericKeys([
  'durationMs',
  'fieldCount',
  'accuracy',
  'confidence',
  'complianceScore',
  'total',
  'pass',
  'fail',
  'passRate'
]);

export const procAiApi = {
  agent: {
    list: (query?: AgentQuery) =>
      via(
        () => demo.agentList(query),
        () => http<AgentCase[]>({ url: `${BASE}/proc/ai/agent/cases`, method: 'get', params: query })
      ),
    agents: () =>
      via(
        () => demo.agentAgents(),
        () =>
          http<Array<{ name: string; total: number; pass: number; fail: number; passRate: number }>>({
            url: `${BASE}/proc/ai/agent/sets`,
            method: 'get'
          })
      ),
    get: (id: string) =>
      via(
        () => demo.agentGet(id),
        () => http<AgentCase>({ url: `${BASE}/proc/ai/agent/case/${id}`, method: 'get' })
      ),
    run: (id: string) =>
      via(
        () => demo.agentRun(id),
        () => http({ url: `${BASE}/proc/ai/agent/case/${id}/run`, method: 'post' })
      )
  },

  idp: {
    list: (query?: IdpQuery) =>
      via(
        () => demo.idpList(query),
        () => http<IdpDoc[]>({ url: `${BASE}/proc/ai/idp/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.idpGet(id),
        () => http<IdpDoc>({ url: `${BASE}/proc/ai/idp/${id}`, method: 'get' })
      ),
    recognize: (id: string) =>
      via(
        () => demo.idpRecognize(id),
        () => http({ url: `${BASE}/proc/ai/idp/${id}/recognize`, method: 'post' })
      )
  },

  conn: {
    list: (query?: ConnQuery) =>
      via(
        () => demo.connList(query),
        () => http<Connector[]>({ url: `${BASE}/proc/ai/connector/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.connGet(id),
        () => http<Connector>({ url: `${BASE}/proc/ai/connector/${id}`, method: 'get' })
      ),
    create: (cmd: demo.ConnCreateCmd) =>
      via(
        () => demo.connCreate(cmd),
        () => http<string>({ url: `${BASE}/proc/ai/connector/create`, method: 'post', data: cmd })
      ),
    test: (id: string) =>
      via(
        () => demo.connTest(id),
        () =>
          http<{ status: string; message: string }>({
            url: `${BASE}/proc/ai/connector/${id}/test`,
            method: 'post'
          })
      ),
    sync: (id: string) =>
      via(
        () => demo.connSync(id),
        () => http({ url: `${BASE}/proc/ai/connector/${id}/sync`, method: 'post' })
      ),
    logs: (id: string) =>
      via(
        () => demo.connGet(id).logs,
        () => http<ConnLog[]>({ url: `${BASE}/proc/ai/connector/${id}/logs`, method: 'get' })
      )
  },

  gov: {
    list: (query?: GovQuery) =>
      via(
        () => demo.govList(query),
        () => http<GovAsset[]>({ url: `${BASE}/proc/ai/gov/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.govGet(id),
        () => http<GovAsset>({ url: `${BASE}/proc/ai/gov/${id}`, method: 'get' })
      ),
    approvals: () =>
      via(
        () => demo.govApprovals(),
        () => http<ChangeApproval[]>({ url: `${BASE}/proc/ai/gov/approvals`, method: 'get' })
      ),
    retire: (id: string) =>
      via(
        () => demo.govRetire(id),
        () => http({ url: `${BASE}/proc/ai/gov/${id}/retire`, method: 'post' })
      )
  }
};

export default procAiApi;
