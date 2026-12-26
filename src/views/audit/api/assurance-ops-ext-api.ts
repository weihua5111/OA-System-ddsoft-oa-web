/**
 * 20261225-chenweihua：W16 保证协同运营数据出口（问题一本账 / 监督协同 / 检查督查 / 综合监督报告）。
 * 演示态走 ../demo/ext/assurance-ops 内存库（同步、无网络）；后台态走 /audit/v1/assurance/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/assurance-ops.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/assurance-ops';
import type {
  AssuranceReport,
  ClueTransfer,
  InspectionTask,
  IssueCmd,
  OneIssue,
  SynergyMechanism
} from '../demo/ext/assurance-ops';
import type { PageData } from '../types';

registerNumericKeys(['progress', 'amount', 'deadline', 'confidence']);

export const assuranceOpsApi = {
  issue: {
    page: (query?: demo.IssueQuery) =>
      via(
        () => demo.issueList(query),
        () => http<PageData<OneIssue>>({ url: `${BASE}/assurance/issue/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.issueGet(id),
        () => http<OneIssue>({ url: `${BASE}/assurance/issue/${id}`, method: 'get' })
      ),
    status: (id: string, status: OneIssue['status']) =>
      via(
        () => demo.issueStatus(id, status),
        () => http({ url: `${BASE}/assurance/issue/${id}/status`, method: 'post', data: { status } })
      ),
    create: (cmd: IssueCmd) =>
      via(
        () => demo.issueCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/issue/create`, method: 'post', data: cmd })
      )
  },

  synergy: {
    mechanisms: () =>
      via(
        () => demo.mechanismList(),
        () => http<SynergyMechanism[]>({ url: `${BASE}/assurance/synergy/mechanism/list`, method: 'get' })
      ),
    clues: (query?: { status?: string | null; keyword?: string }) =>
      via(
        () => demo.clueList(query),
        () => http<ClueTransfer[]>({ url: `${BASE}/assurance/synergy/clue/list`, method: 'get', params: query })
      ),
    joints: () =>
      via(
        () => demo.jointList(),
        () => http<demo.JointInspection[]>({ url: `${BASE}/assurance/synergy/joint/list`, method: 'get' })
      ),
    clueCreate: (cmd: demo.ClueCmd) =>
      via(
        () => demo.clueCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/synergy/clue/create`, method: 'post', data: cmd })
      ),
    clueStatus: (id: string, status: ClueTransfer['status']) =>
      via(
        () => demo.clueStatus(id, status),
        () => http({ url: `${BASE}/assurance/synergy/clue/${id}/status`, method: 'post', data: { status } })
      )
  },

  inspection: {
    page: (query?: demo.InspectionQuery) =>
      via(
        () => demo.inspectionList(query),
        () => http<PageData<InspectionTask>>({ url: `${BASE}/assurance/inspection/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.inspectionGet(id),
        () => http<InspectionTask>({ url: `${BASE}/assurance/inspection/${id}`, method: 'get' })
      ),
    orderAdd: (id: string, cmd: demo.OrderCmd) =>
      via(
        () => demo.inspectionOrderAdd(id, cmd),
        () => http({ url: `${BASE}/assurance/inspection/${id}/order`, method: 'post', data: cmd })
      ),
    orderDone: (id: string, orderId: string) =>
      via(
        () => demo.inspectionOrderDone(id, orderId),
        () => http({ url: `${BASE}/assurance/inspection/${id}/order/${orderId}/done`, method: 'post' })
      )
  },

  report: {
    page: (query?: demo.ReportQuery) =>
      via(
        () => demo.reportList(query),
        () => http<PageData<AssuranceReport>>({ url: `${BASE}/assurance/report/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.reportGet(id),
        () => http<AssuranceReport>({ url: `${BASE}/assurance/report/${id}`, method: 'get' })
      ),
    submit: (id: string) =>
      via(
        () => demo.reportSubmit(id),
        () => http({ url: `${BASE}/assurance/report/${id}/submit`, method: 'post' })
      ),
    issue: (id: string) =>
      via(
        () => demo.reportIssue(id),
        () => http({ url: `${BASE}/assurance/report/${id}/issue`, method: 'post' })
      ),
    sectionAdd: (id: string, title: string, content: string) =>
      via(
        () => demo.reportSectionAdd(id, title, content),
        () => http({ url: `${BASE}/assurance/report/${id}/section`, method: 'post', data: { title, content } })
      ),
    blockAdd: (id: string, label: string, value: string) =>
      via(
        () => demo.reportBlockAdd(id, label, value),
        () => http({ url: `${BASE}/assurance/report/${id}/block`, method: 'post', data: { label, value } })
      )
  }
};

export default assuranceOpsApi;
