/**
 * 20261225-chenweihua：FE-W27 实施细则领域库（领域 / 授权矩阵 / 检查表题库 / 草稿 / CSA 问卷）数据出口。
 * 演示态走 ../demo/ext/rulebook-ext 内存库（同步、无网络）；后台态走 /audit/v1/rulebook/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/rulebook-ext';
import type {
  AuthCmd,
  AuthMatrixRow,
  AuthQuery,
  AuthTrialResult,
  AuthViolation,
  ChecklistCmd,
  ChecklistItem,
  ChecklistQuery,
  CsaQuestionnaire,
  DomainCmd,
  DomainQuery,
  GeneratedDraft,
  RulebookDomain
} from '../demo/ext/rulebook-ext';
import type { PageData } from '../types';

registerNumericKeys([
  'amountMin',
  'amountMax',
  'itemCount',
  'controlCount',
  'riskCount',
  'authCount',
  'checklistCount'
]);

const base = `${BASE}/rulebook`;

export const rulebookApi = {
  domain: {
    page: (query: DomainQuery) =>
      via(
        () => demo.domainList(query),
        () => http<PageData<RulebookDomain>>({ url: `${base}/domain/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.domainDetail(id),
        () => http<RulebookDomain>({ url: `${base}/domain/${id}`, method: 'get' })
      ),
    create: (cmd: DomainCmd) =>
      via(
        () => demo.domainCreate(cmd),
        () => http<string>({ url: `${base}/domain/create`, method: 'post', data: cmd })
      )
  },

  auth: {
    list: (query: AuthQuery) =>
      via(
        () => demo.authList(query),
        () => http<AuthMatrixRow[]>({ url: `${base}/auth/list`, method: 'get', params: query })
      ),
    validate: () =>
      via(
        () => demo.authValidate(),
        () => http<AuthViolation[]>({ url: `${base}/auth/validate`, method: 'get' })
      ),
    create: (cmd: AuthCmd) =>
      via(
        () => demo.authCreate(cmd),
        () => http<string>({ url: `${base}/auth/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: AuthCmd) =>
      via(
        () => demo.authUpdate(id, cmd),
        () => http({ url: `${base}/auth/${id}/update`, method: 'post', data: cmd })
      ),
    trial: (keyword: string, amount: number) =>
      via(
        () => demo.authTrial(keyword, amount),
        () => http<AuthTrialResult>({ url: `${base}/auth/trial`, method: 'get', params: { keyword, amount } })
      )
  },

  checklist: {
    page: (query: ChecklistQuery) =>
      via(
        () => demo.checklistPage(query),
        () => http<PageData<ChecklistItem>>({ url: `${base}/checklist/page`, method: 'get', params: query })
      ),
    create: (cmd: ChecklistCmd) =>
      via(
        () => demo.checklistCreate(cmd),
        () => http<string>({ url: `${base}/checklist/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: ChecklistCmd) =>
      via(
        () => demo.checklistUpdate(id, cmd),
        () => http({ url: `${base}/checklist/${id}/update`, method: 'post', data: cmd })
      ),
    toggle: (id: string) =>
      via(
        () => demo.checklistToggle(id),
        () => http({ url: `${base}/checklist/${id}/toggle`, method: 'post' })
      ),
    questionnaires: () =>
      via(
        () => demo.questionnaireList(),
        () => http<CsaQuestionnaire[]>({ url: `${base}/checklist/questionnaires`, method: 'get' })
      ),
    generateQuestionnaire: (name: string, questionIds: string[]) =>
      via(
        () => demo.generateQuestionnaire(name, questionIds),
        () =>
          http<CsaQuestionnaire>({
            url: `${base}/checklist/questionnaire`,
            method: 'post',
            data: { name, questionIds }
          })
      )
  },

  draft: {
    list: (domainId?: string) =>
      via(
        () => demo.draftList(domainId),
        () => http<GeneratedDraft[]>({ url: `${base}/draft/list`, method: 'get', params: { domainId } })
      ),
    generate: (domainId: string, type: string) =>
      via(
        () => demo.draftGenerate(domainId, type),
        () => http<GeneratedDraft>({ url: `${base}/draft/generate`, method: 'post', data: { domainId, type } })
      )
  }
};

export default rulebookApi;
