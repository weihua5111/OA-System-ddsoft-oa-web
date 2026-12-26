/**
 * 20261225-chenweihua：内控审计 W1 后半（流程库 / 制度库 / 授权矩阵 / SoD）唯一数据出口。
 * 演示态走 ../demo/process-sod 内存库；后台态走 /audit/v1/**（解包与数值归一化在 ../http-client，两态返回形状一致）。
 * 接口路径 / 方法 / 入参严格按 w1-process-policy-sod.md 契约；契约未覆盖的聚合只读视图由既有分页接口组合，不自造后端路径。
 */
import { AUDIT_BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/process-sod';
import type {
  AuthorityItem,
  AuthorityItemCmd,
  AuthorityMatrix,
  AuthorityMatrixCmd,
  AuthorityMatrixDetail,
  AuthorityMatrixPage,
  AuthorityQuery,
  ChainView,
  ConflictDetail,
  ConflictHandleCmd,
  ConflictPage,
  ConflictQuery,
  ConflictWaiveCmd,
  NarrativeSaveCmd,
  OrgProcess,
  PolicyCmd,
  PolicyDetail,
  PolicyDoc,
  PolicyPage,
  PolicyQuery,
  ProcessBrief,
  ProcessCmd,
  ProcessDetail,
  ProcessNarrative,
  ProcessPage,
  ProcessQuery,
  ScanLogPage,
  ScanResult,
  SodConflict,
  SodRule,
  SodRuleCmd,
  SodRuleDetail,
  SodRulePage,
  SodRuleQuery
} from '../types/process-sod';

// 20261225-chenweihua：本域数值字段字符串→数字归一化（后端 Jackson 把 Integer/Long 序列化为字符串）
registerNumericKeys([
  'versionNo',
  'seq',
  'sort',
  'allowWaive',
  'countersign',
  'approvalDays',
  'amountMin',
  'amountMax',
  'totalGrants',
  'scannedRoles',
  'conflictCount',
  'newConflictCount',
  'ruleCount',
  'scanCount',
  'cnt',
  'coverCount'
]);

export const processSodApi = {
  process: {
    page: (params: ProcessQuery): Promise<ProcessPage> =>
      via(
        () => demo.processPage(params),
        () => http<ProcessPage>({ url: `${AUDIT_BASE}/process/page`, method: 'get', params })
      ),
    options: (): Promise<OrgProcess[]> =>
      via(
        () => demo.processOptions(),
        () => http<OrgProcess[]>({ url: `${AUDIT_BASE}/process/options`, method: 'get' })
      ),
    detail: (id: string): Promise<ProcessDetail> =>
      via(
        () => demo.processDetail(id),
        () => http<ProcessDetail>({ url: `${AUDIT_BASE}/process/${id}`, method: 'get' })
      ),
    narratives: (id: string): Promise<ProcessNarrative[]> =>
      via(
        () => demo.processNarratives(id),
        () => http<ProcessNarrative[]>({ url: `${AUDIT_BASE}/process/${id}/narratives`, method: 'get' })
      ),
    saveNarratives: (id: string, cmd: NarrativeSaveCmd): Promise<ProcessNarrative[]> =>
      via(
        () => demo.saveNarratives(id, cmd),
        () => http<ProcessNarrative[]>({ url: `${AUDIT_BASE}/process/${id}/narratives`, method: 'post', data: cmd })
      ),
    chain: (id: string): Promise<ChainView> =>
      via(
        () => demo.processChain(id),
        () => http<ChainView>({ url: `${AUDIT_BASE}/process/${id}/chain`, method: 'get' })
      ),
    policyList: (id: string): Promise<ProcessBrief[]> =>
      via(
        () => demo.processPolicyList(id),
        () => http<ProcessBrief[]>({ url: `${AUDIT_BASE}/process/${id}/policy-list`, method: 'get' })
      ),
    create: (data: ProcessCmd): Promise<OrgProcess> =>
      via(
        () => demo.createProcess(data),
        () => http<OrgProcess>({ url: `${AUDIT_BASE}/process/create`, method: 'post', data })
      ),
    update: (id: string, data: ProcessCmd): Promise<void> =>
      via(
        () => demo.updateProcess(id, data),
        () => http({ url: `${AUDIT_BASE}/process/${id}/update`, method: 'post', data })
      ),
    changeStatus: (id: string, status: string, reason?: string): Promise<void> =>
      via(
        () => demo.changeProcessStatus(id, status, reason),
        () => http({ url: `${AUDIT_BASE}/process/${id}/status`, method: 'post', data: { status, reason } })
      ),
    remove: (id: string): Promise<void> =>
      via(
        () => demo.deleteProcess(id),
        () => http({ url: `${AUDIT_BASE}/process/${id}`, method: 'delete' })
      )
  },

  policy: {
    page: (params: PolicyQuery): Promise<PolicyPage> =>
      via(
        () => demo.policyPage(params),
        () => http<PolicyPage>({ url: `${AUDIT_BASE}/policy/page`, method: 'get', params })
      ),
    expiring: (days = 30): Promise<PolicyDoc[]> =>
      via(
        () => demo.policyExpiring(days),
        () => http<PolicyDoc[]>({ url: `${AUDIT_BASE}/policy/expiring`, method: 'get', params: { days } })
      ),
    detail: (id: string): Promise<PolicyDetail> =>
      via(
        () => demo.policyDetail(id),
        () => http<PolicyDetail>({ url: `${AUDIT_BASE}/policy/${id}`, method: 'get' })
      ),
    processList: (id: string): Promise<ProcessBrief[]> =>
      via(
        () => demo.policyProcessList(id),
        () => http<ProcessBrief[]>({ url: `${AUDIT_BASE}/policy/${id}/process-list`, method: 'get' })
      ),
    create: (data: PolicyCmd): Promise<PolicyDoc> =>
      via(
        () => demo.createPolicy(data),
        () => http<PolicyDoc>({ url: `${AUDIT_BASE}/policy/create`, method: 'post', data })
      ),
    update: (id: string, data: PolicyCmd): Promise<void> =>
      via(
        () => demo.updatePolicy(id, data),
        () => http({ url: `${AUDIT_BASE}/policy/${id}/update`, method: 'post', data })
      ),
    changeStatus: (id: string, status: string): Promise<void> =>
      via(
        () => demo.changePolicyStatus(id, status),
        () => http({ url: `${AUDIT_BASE}/policy/${id}/status`, method: 'post', data: { status } })
      ),
    remove: (id: string): Promise<void> =>
      via(
        () => demo.deletePolicy(id),
        () => http({ url: `${AUDIT_BASE}/policy/${id}`, method: 'delete' })
      )
  },

  authority: {
    matrixPage: (params: AuthorityQuery): Promise<AuthorityMatrixPage> =>
      via(
        () => demo.matrixPage(params),
        () => http<AuthorityMatrixPage>({ url: `${AUDIT_BASE}/authority/matrix/page`, method: 'get', params })
      ),
    matrixDetail: (id: string): Promise<AuthorityMatrixDetail> =>
      via(
        () => demo.matrixDetail(id),
        () => http<AuthorityMatrixDetail>({ url: `${AUDIT_BASE}/authority/matrix/${id}`, method: 'get' })
      ),
    items: (id: string): Promise<AuthorityItem[]> =>
      via(
        () => demo.matrixItems(id),
        () => http<AuthorityItem[]>({ url: `${AUDIT_BASE}/authority/matrix/${id}/items`, method: 'get' })
      ),
    createMatrix: (data: AuthorityMatrixCmd): Promise<AuthorityMatrix> =>
      via(
        () => demo.createMatrix(data),
        () => http<AuthorityMatrix>({ url: `${AUDIT_BASE}/authority/matrix/create`, method: 'post', data })
      ),
    updateMatrix: (id: string, data: AuthorityMatrixCmd): Promise<void> =>
      via(
        () => demo.updateMatrix(id, data),
        () => http({ url: `${AUDIT_BASE}/authority/matrix/${id}/update`, method: 'post', data })
      ),
    removeMatrix: (id: string): Promise<void> =>
      via(
        () => demo.deleteMatrix(id),
        () => http({ url: `${AUDIT_BASE}/authority/matrix/${id}`, method: 'delete' })
      ),
    saveItem: (matrixId: string, data: AuthorityItemCmd): Promise<AuthorityItem> =>
      via(
        () => demo.saveItem(matrixId, data),
        () => http<AuthorityItem>({ url: `${AUDIT_BASE}/authority/matrix/${matrixId}/items`, method: 'post', data })
      ),
    removeItem: (itemId: string): Promise<void> =>
      via(
        () => demo.removeItem(itemId),
        () => http({ url: `${AUDIT_BASE}/authority/items/${itemId}`, method: 'delete' })
      ),
    resolve: (amount?: number | null, orgLevel?: string | null): Promise<AuthorityItem[]> =>
      via(
        () => demo.resolveAuthority(amount, orgLevel),
        () =>
          http<AuthorityItem[]>({ url: `${AUDIT_BASE}/authority/resolve`, method: 'get', params: { amount, orgLevel } })
      )
  },

  sod: {
    rulePage: (params: SodRuleQuery): Promise<SodRulePage> =>
      via(
        () => demo.rulePage(params),
        () => http<SodRulePage>({ url: `${AUDIT_BASE}/sod/rule/page`, method: 'get', params })
      ),
    ruleDetail: (id: string): Promise<SodRuleDetail> =>
      via(
        () => demo.ruleDetail(id),
        () => http<SodRuleDetail>({ url: `${AUDIT_BASE}/sod/rule/${id}`, method: 'get' })
      ),
    createRule: (data: SodRuleCmd): Promise<SodRule> =>
      via(
        () => demo.createRule(data),
        () => http<SodRule>({ url: `${AUDIT_BASE}/sod/rule/create`, method: 'post', data })
      ),
    updateRule: (id: string, data: SodRuleCmd): Promise<void> =>
      via(
        () => demo.updateRule(id, data),
        () => http({ url: `${AUDIT_BASE}/sod/rule/${id}/update`, method: 'post', data })
      ),
    removeRule: (id: string): Promise<void> =>
      via(
        () => demo.deleteRule(id),
        () => http({ url: `${AUDIT_BASE}/sod/rule/${id}`, method: 'delete' })
      ),
    scan: (): Promise<ScanResult> =>
      via(
        () => demo.runScan(),
        () => http<ScanResult>({ url: `${AUDIT_BASE}/sod/scan`, method: 'post' })
      ),
    scanLogPage: (pageNum: number, pageSize: number): Promise<ScanLogPage> =>
      via(
        () => demo.scanLogPage({ pageNum, pageSize }),
        () => http<ScanLogPage>({ url: `${AUDIT_BASE}/sod/scan/log`, method: 'get', params: { pageNum, pageSize } })
      ),
    conflictPage: (params: ConflictQuery): Promise<ConflictPage> =>
      via(
        () => demo.conflictPage(params),
        () => http<ConflictPage>({ url: `${AUDIT_BASE}/sod/conflict/page`, method: 'get', params })
      ),
    conflictDetail: (id: string): Promise<ConflictDetail> =>
      via(
        () => demo.conflictDetail(id),
        () => http<ConflictDetail>({ url: `${AUDIT_BASE}/sod/conflict/${id}`, method: 'get' })
      ),
    handle: (id: string, cmd: ConflictHandleCmd): Promise<void> =>
      via(
        () => demo.handleConflict(id, cmd),
        () => http({ url: `${AUDIT_BASE}/sod/conflict/${id}/handle`, method: 'post', data: cmd })
      ),
    waive: (id: string, cmd: ConflictWaiveCmd): Promise<void> =>
      via(
        () => demo.waiveConflict(id, cmd),
        () => http({ url: `${AUDIT_BASE}/sod/conflict/${id}/waive`, method: 'post', data: cmd })
      ),
    exportConflicts: (params: ConflictQuery): Promise<SodConflict[]> =>
      via(
        () => demo.exportConflicts(params),
        () => http<SodConflict[]>({ url: `${AUDIT_BASE}/sod/conflict/export`, method: 'get', params })
      )
  }
};

export default processSodApi;
