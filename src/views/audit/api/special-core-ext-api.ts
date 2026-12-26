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
