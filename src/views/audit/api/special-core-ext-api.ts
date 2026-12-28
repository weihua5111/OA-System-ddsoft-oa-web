/**
 * 20261225-chenweihua：W13 专项审计（经责 / 工程 / 合同采购 / 费用资金）数据出口。
 * 演示态走 ../demo/ext/special-core 内存库；后台态走 /audit/v1/special/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/special-core';
import type {
  BankAccount,
  ContractAudit,
  ContractStatus,
  ContractType,
  EconReport,
  EconResp,
  EconStatus,
  EngProject,
  EngStatus,
  ExpenseRule,
  ReconcileBatch,
  RiskLevel,
  Severity
} from '../demo/ext/special-core';
import type { PageData } from '../types';

registerNumericKeys([
  'investWan',
  'budgetWan',
  'actualWan',
  'overPct',
  'progress',
  'amountWan',
  'hitCount',
  'diffCount',
  'diffAmountWan',
  'findings',
  'issueCount',
  'auditYear',
  'contractWan'
]);

export const specialCoreApi = {
  econResp: {
    page: (params: {
      status?: EconStatus | null;
      auditYear?: number | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.econRespPage(params),
        () => http<PageData<EconResp>>({ url: `${BASE}/special/econ-resp/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.econRespDetail(id),
        () => http<EconResp>({ url: `${BASE}/special/econ-resp/${id}`, method: 'get' })
      ),
    reports: (keyword?: string) =>
      via(
        () => demo.econReportList(keyword),
        () => http<EconReport[]>({ url: `${BASE}/special/econ-resp/reports`, method: 'get', params: { keyword } })
      ),
    create: (cmd: {
      leaderName: string;
      orgName: string;
      position: string;
      tenureStart: string;
      tenureEnd: string;
      auditYear: number;
    }) =>
      via(
        () => demo.econRespCreate(cmd),
        () => http<string>({ url: `${BASE}/special/econ-resp/create`, method: 'post', data: cmd })
      ),
    generateReport: (id: string) =>
      via(
        () => demo.econRespGenerateReport(id),
        () => http<string>({ url: `${BASE}/special/econ-resp/${id}/generate-report`, method: 'post' })
      )
  },

  eng: {
    page: (params: { status?: EngStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.engProjectPage(params),
        () => http<PageData<EngProject>>({ url: `${BASE}/special/eng/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.engProjectDetail(id),
        () => http<EngProject>({ url: `${BASE}/special/eng/${id}`, method: 'get' })
      )
  },

  contract: {
    page: (params: {
      type?: ContractType | null;
      riskLevel?: RiskLevel | null;
      status?: ContractStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.contractPage(params),
        () => http<PageData<ContractAudit>>({ url: `${BASE}/special/contract/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.contractDetail(id),
        () => http<ContractAudit>({ url: `${BASE}/special/contract/${id}`, method: 'get' })
      ),
    opinion: (id: string, status: ContractStatus, opinion: string) =>
      via(
        () => demo.contractOpinion(id, status, opinion),
        () => http({ url: `${BASE}/special/contract/${id}/opinion`, method: 'post', data: { status, opinion } })
      )
  },

  expense: {
    rulePage: (params: { severity?: Severity | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.expenseRulePage(params),
        () => http<PageData<ExpenseRule>>({ url: `${BASE}/special/expense/rule/page`, method: 'get', params })
      ),
    ruleDetail: (id: string) =>
      via(
        () => demo.expenseRuleDetail(id),
        () => http<ExpenseRule>({ url: `${BASE}/special/expense/rule/${id}`, method: 'get' })
      ),
    bankAccounts: () =>
      via(
        () => demo.bankAccountList(),
        () => http<BankAccount[]>({ url: `${BASE}/special/expense/bank-account/list`, method: 'get' })
      ),
    reconcilePage: (params: {
      status?: ReconcileBatch['status'] | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.reconcileBatchPage(params),
        () => http<PageData<ReconcileBatch>>({ url: `${BASE}/special/expense/reconcile/page`, method: 'get', params })
      ),
    reconcileRetry: (id: string) =>
      via(
        () => demo.reconcileRetry(id),
        () => http<ReconcileBatch>({ url: `${BASE}/special/expense/reconcile/${id}/retry`, method: 'post' })
      )
  }
};

// 20261227-C10：专项审计深度维护（独立命名导出，不改动既有 default 对象契约）
export const c10SpecialCoreApi = {
  econ: {
    update: (id: string, cmd: Parameters<typeof demo.econRespUpdate>[1]) =>
      via(
        () => demo.econRespUpdate(id, cmd),
        () => http({ url: `${BASE}/special/econ-resp/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.econRespRemove(id),
        () => http({ url: `${BASE}/special/econ-resp/${id}/remove`, method: 'post' })
      ),
    status: (id: string, status: EconStatus) =>
      via(
        () => demo.econRespStatus(id, status),
        () => http({ url: `${BASE}/special/econ-resp/${id}/status`, method: 'post', data: { status } })
      ),
    scoreSave: (id: string, cmd: Parameters<typeof demo.econScoreSave>[1]) =>
      via(
        () => demo.econScoreSave(id, cmd),
        () => http({ url: `${BASE}/special/econ-resp/${id}/score`, method: 'post', data: cmd })
      ),
    findingAdd: (id: string, cmd: Parameters<typeof demo.econFindingAdd>[1]) =>
      via(
        () => demo.econFindingAdd(id, cmd),
        () => http<string>({ url: `${BASE}/special/econ-resp/${id}/finding`, method: 'post', data: cmd })
      ),
    findingUpdate: (id: string, findingId: string, patch: Parameters<typeof demo.econFindingUpdate>[2]) =>
      via(
        () => demo.econFindingUpdate(id, findingId, patch),
        () => http({ url: `${BASE}/special/econ-resp/${id}/finding/${findingId}`, method: 'post', data: patch })
      ),
    findingRemove: (id: string, findingId: string) =>
      via(
        () => demo.econFindingRemove(id, findingId),
        () => http({ url: `${BASE}/special/econ-resp/${id}/finding/${findingId}/remove`, method: 'post' })
      )
  },
  eng: {
    create: (cmd: Parameters<typeof demo.engProjectCreate>[0]) =>
      via(
        () => demo.engProjectCreate(cmd),
        () => http<string>({ url: `${BASE}/special/eng/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Parameters<typeof demo.engProjectUpdate>[1]) =>
      via(
        () => demo.engProjectUpdate(id, cmd),
        () => http({ url: `${BASE}/special/eng/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.engProjectRemove(id),
        () => http({ url: `${BASE}/special/eng/${id}/remove`, method: 'post' })
      ),
    status: (id: string, status: EngStatus) =>
      via(
        () => demo.engProjectStatus(id, status),
        () => http({ url: `${BASE}/special/eng/${id}/status`, method: 'post', data: { status } })
      ),
    nodeAdd: (id: string, node: Parameters<typeof demo.engNodeAdd>[1]) =>
      via(
        () => demo.engNodeAdd(id, node),
        () => http({ url: `${BASE}/special/eng/${id}/node`, method: 'post', data: node })
      ),
    nodeRemove: (id: string, index: number) =>
      via(
        () => demo.engNodeRemove(id, index),
        () => http({ url: `${BASE}/special/eng/${id}/node/${index}/remove`, method: 'post' })
      ),
    reviewerAdd: (id: string, reviewer: Parameters<typeof demo.engReviewerAdd>[1]) =>
      via(
        () => demo.engReviewerAdd(id, reviewer),
        () => http({ url: `${BASE}/special/eng/${id}/reviewer`, method: 'post', data: reviewer })
      ),
    reviewerRemove: (id: string, index: number) =>
      via(
        () => demo.engReviewerRemove(id, index),
        () => http({ url: `${BASE}/special/eng/${id}/reviewer/${index}/remove`, method: 'post' })
      )
  },
  contract: {
    create: (cmd: Parameters<typeof demo.contractCreate>[0]) =>
      via(
        () => demo.contractCreate(cmd),
        () => http<string>({ url: `${BASE}/special/contract/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Parameters<typeof demo.contractUpdate>[1]) =>
      via(
        () => demo.contractUpdate(id, cmd),
        () => http({ url: `${BASE}/special/contract/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.contractRemove(id),
        () => http({ url: `${BASE}/special/contract/${id}/remove`, method: 'post' })
      )
  },
  expense: {
    ruleCreate: (cmd: Parameters<typeof demo.expenseRuleCreate>[0]) =>
      via(
        () => demo.expenseRuleCreate(cmd),
        () => http<string>({ url: `${BASE}/special/expense/rule/create`, method: 'post', data: cmd })
      ),
    ruleUpdate: (id: string, cmd: Parameters<typeof demo.expenseRuleUpdate>[1]) =>
      via(
        () => demo.expenseRuleUpdate(id, cmd),
        () => http({ url: `${BASE}/special/expense/rule/${id}/update`, method: 'post', data: cmd })
      ),
    ruleRemove: (id: string) =>
      via(
        () => demo.expenseRuleRemove(id),
        () => http({ url: `${BASE}/special/expense/rule/${id}/remove`, method: 'post' })
      ),
    hitAdd: (ruleId: string, hit: Parameters<typeof demo.expenseHitAdd>[1]) =>
      via(
        () => demo.expenseHitAdd(ruleId, hit),
        () => http({ url: `${BASE}/special/expense/rule/${ruleId}/hit`, method: 'post', data: hit })
      ),
    hitRemove: (ruleId: string, index: number) =>
      via(
        () => demo.expenseHitRemove(ruleId, index),
        () => http({ url: `${BASE}/special/expense/rule/${ruleId}/hit/${index}/remove`, method: 'post' })
      ),
    bankStatus: (id: string, status: BankAccount['status']) =>
      via(
        () => demo.bankAccountStatus(id, status),
        () => http({ url: `${BASE}/special/expense/bank-account/${id}/status`, method: 'post', data: { status } })
      ),
    reconcileCreate: (cmd: Parameters<typeof demo.reconcileCreate>[0]) =>
      via(
        () => demo.reconcileCreate(cmd),
        () => http<string>({ url: `${BASE}/special/expense/reconcile/create`, method: 'post', data: cmd })
      ),
    reconcileRemove: (id: string) =>
      via(
        () => demo.reconcileRemove(id),
        () => http({ url: `${BASE}/special/expense/reconcile/${id}/remove`, method: 'post' })
      )
  }
};
