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
      ),
    update: (id: string, cmd: demo.IssueUpdateCmd) =>
      via(
        () => demo.issueUpdate(id, cmd),
        () => http({ url: `${BASE}/assurance/issue/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.issueRemove(id),
        () => http({ url: `${BASE}/assurance/issue/${id}/remove`, method: 'post' })
      ),
    timelineAdd: (id: string, action: string, operator: string) =>
      via(
        () => demo.issueTimelineAdd(id, action, operator),
        () => http({ url: `${BASE}/assurance/issue/${id}/timeline`, method: 'post', data: { action, operator } })
      ),
    relatedAdd: (id: string, code: string) =>
      via(
        () => demo.issueRelatedAdd(id, code),
        () => http({ url: `${BASE}/assurance/issue/${id}/related`, method: 'post', data: { code } })
      ),
    relatedRemove: (id: string, code: string) =>
      via(
        () => demo.issueRelatedRemove(id, code),
        () => http({ url: `${BASE}/assurance/issue/${id}/related/remove`, method: 'post', data: { code } })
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
      ),
    mechanismCreate: (cmd: demo.MechanismCmd) =>
      via(
        () => demo.mechanismCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/synergy/mechanism/create`, method: 'post', data: cmd })
      ),
    mechanismUpdate: (id: string, cmd: demo.MechanismCmd) =>
      via(
        () => demo.mechanismUpdate(id, cmd),
        () => http({ url: `${BASE}/assurance/synergy/mechanism/${id}/update`, method: 'post', data: cmd })
      ),
    mechanismRemove: (id: string) =>
      via(
        () => demo.mechanismRemove(id),
        () => http({ url: `${BASE}/assurance/synergy/mechanism/${id}/remove`, method: 'post' })
      ),
    clueRemove: (id: string) =>
      via(
        () => demo.clueRemove(id),
        () => http({ url: `${BASE}/assurance/synergy/clue/${id}/remove`, method: 'post' })
      ),
    jointCreate: (cmd: demo.JointCmd) =>
      via(
        () => demo.jointCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/synergy/joint/create`, method: 'post', data: cmd })
      ),
    jointRemove: (id: string) =>
      via(
        () => demo.jointRemove(id),
        () => http({ url: `${BASE}/assurance/synergy/joint/${id}/remove`, method: 'post' })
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
      ),
    create: (cmd: demo.InspectionCmd) =>
      via(
        () => demo.inspectionCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/inspection/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.InspectionCmd) =>
      via(
        () => demo.inspectionUpdate(id, cmd),
        () => http({ url: `${BASE}/assurance/inspection/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.inspectionRemove(id),
        () => http({ url: `${BASE}/assurance/inspection/${id}/remove`, method: 'post' })
      ),
    orderRemove: (id: string, orderId: string) =>
      via(
        () => demo.inspectionOrderRemove(id, orderId),
        () => http({ url: `${BASE}/assurance/inspection/${id}/order/${orderId}/remove`, method: 'post' })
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
      ),
    create: (cmd: demo.ReportCmd) =>
      via(
        () => demo.reportCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/report/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.ReportCmd) =>
      via(
        () => demo.reportUpdate(id, cmd),
        () => http({ url: `${BASE}/assurance/report/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.reportRemove(id),
        () => http({ url: `${BASE}/assurance/report/${id}/remove`, method: 'post' })
      ),
    sectionRemove: (id: string, sectionId: string) =>
      via(
        () => demo.reportSectionRemove(id, sectionId),
        () => http({ url: `${BASE}/assurance/report/${id}/section/${sectionId}/remove`, method: 'post' })
      ),
    blockRemove: (id: string, blockId: string) =>
      via(
        () => demo.reportBlockRemove(id, blockId),
        () => http({ url: `${BASE}/assurance/report/${id}/block/${blockId}/remove`, method: 'post' })
      )
  }
};

export default assuranceOpsApi;
