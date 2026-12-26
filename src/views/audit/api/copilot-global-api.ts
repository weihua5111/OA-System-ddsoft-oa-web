/**
 * 20261225-chenweihua：全局 AuditCopilot + 审批闭环数据出口（与 copilot-ext-api.ts 同风格，独立文件不覆盖既有 API）。
 * 演示态走 ../demo/ext/copilot-global 内存库（同步、无网络）；后台态走 /audit/v1/copilot/global/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 * 注意：写操作（审批/驳回/执行）在后台态同样必须由服务端校验状态机与幂等，前端按钮禁用仅为交互约束。
 */
import { AUDIT_BASE as BASE, http, via } from '../http-client';
import * as demo from '../demo/ext/copilot-global';
import type {
  ApprovalTask,
  ApproveCmd,
  ChatCommand,
  ChatReply,
  CopilotSession,
  ExecuteTrace,
  TaskCreateCmd,
  TaskQuery,
  TraceQuery
} from '../demo/ext/copilot-global';
import type { PageData } from '../types';

const base = `${BASE}/copilot/global`;

export const copilotGlobalApi = {
  task: {
    page: (query: TaskQuery) =>
      via(
        () => demo.taskPage(query),
        () => http<PageData<ApprovalTask>>({ url: `${base}/task/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.taskDetail(id),
        () => http<ApprovalTask>({ url: `${base}/task/${id}`, method: 'get' })
      ),
    create: (cmd: TaskCreateCmd) =>
      via(
        () => demo.taskCreate(cmd),
        () => http<ApprovalTask>({ url: `${base}/task/create`, method: 'post', data: cmd })
      ),
    approve: (id: string, cmd: ApproveCmd) =>
      via(
        () => demo.taskApprove(id, cmd),
        () => http<ApprovalTask>({ url: `${base}/task/${id}/approve`, method: 'post', data: cmd })
      ),
    reject: (id: string, cmd: { approver: string; reason: string }) =>
      via(
        () => demo.taskReject(id, cmd),
        () => http<ApprovalTask>({ url: `${base}/task/${id}/reject`, method: 'post', data: cmd })
      ),
    execute: (id: string) =>
      via(
        () => demo.taskExecute(id),
        () => http<ExecuteTrace>({ url: `${base}/task/${id}/execute`, method: 'post' })
      )
  },

  trace: {
    page: (query: TraceQuery) =>
      via(
        () => demo.tracePage(query),
        () => http<PageData<ExecuteTrace>>({ url: `${base}/trace/page`, method: 'get', params: query })
      )
  },

  session: {
    list: () =>
      via(
        () => demo.sessionList(),
        () => http<CopilotSession[]>({ url: `${base}/session/list`, method: 'get' })
      ),
    create: (title?: string) =>
      via(
        () => demo.sessionCreate(title),
        () => http<CopilotSession>({ url: `${base}/session/create`, method: 'post', data: { title } })
      ),
    rename: (id: string, title: string) =>
      via(
        () => demo.sessionRename(id, title),
        () => http<CopilotSession>({ url: `${base}/session/${id}/rename`, method: 'post', data: { title } })
      ),
    remove: (id: string) =>
      via(
        () => demo.sessionRemove(id),
        () => http<null>({ url: `${base}/session/${id}`, method: 'delete' })
      ),
    append: (sessionId: string, message: Omit<demo.CopilotMessage, 'id' | 'createdAt'>) =>
      via(
        () => demo.sessionAppend(sessionId, message),
        () => http<demo.CopilotMessage>({ url: `${base}/session/${sessionId}/message`, method: 'post', data: message })
      ),
    update: (sessionId: string, messageId: string, patch: Partial<demo.CopilotMessage>) =>
      via(
        () => demo.sessionUpdate(sessionId, messageId, patch),
        () => http<null>({ url: `${base}/session/${sessionId}/message/${messageId}`, method: 'put', data: patch })
      )
  },

  chat: {
    reply: (cmd: ChatCommand) =>
      via(
        () => demo.chatReply(cmd),
        () => http<ChatReply>({ url: `${base}/chat/reply`, method: 'post', data: cmd })
      )
  }
};

export default copilotGlobalApi;
