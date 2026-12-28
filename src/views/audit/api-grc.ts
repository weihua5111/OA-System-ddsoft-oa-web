/**
 * 20261225-chenweihua：V3.1（W32–W36）+ 指标×风险联动 + 穿透式监管 数据出口。
 * 约束：与 api.ts 同手法——演示态走 ./demo/grc-store（同步内存库），后台态走 /audit/v1/** 接口，形状一致；
 *      接口报错原样抛出（页面展示「加载失败」），不静默回退演示数据；写动作返回布尔或更新后的实体。
 */
import * as demo from './demo/grc-store';
import { AUDIT_BASE as BASE, http, local, registerNumericKeys, via } from './http-client';
import type {
  EnterpriseProfile,
  IndicatorRiskLink,
  IntelEvent,
  LetterRow,
  PartnerCredit,
  PatrolTicket,
  PenetrationNode,
  ReportRow,
  ThresholdRow
} from './types-grc';

// 20261225-chenweihua：后台态这些字段可能是字符串数字，统一归一化后页面按 number 使用
registerNumericKeys([
  'value',
  'yellowAt',
  'redAt',
  'riskScore',
  'impactScore',
  'aiConfidence',
  'confidence',
  'classifyConfidence',
  'principal',
  'rate',
  'riskWeight',
  'assetLiabilityRatio',
  'totalScore',
  'limit',
  'used',
  'inTransit',
  'prob',
  'similarity',
  'p50',
  'p90',
  'riskIndex',
  'contributionPct',
  'sensitivity',
  'targetMin',
  'targetMax',
  'baseline',
  'shocked',
  'deltaPct',
  'weight',
  'iterations',
  'costMs',
  'total',
  'prev',
  'score',
  'max',
  'npv',
  'irr',
  'riskLoss',
  'adjustedValue',
  'delayDays',
  'progress',
  'planProgress',
  'totalInvest',
  'target',
  'forecastP50',
  'boundaryMin',
  'boundaryMax',
  'evalScore',
  'selfScore',
  'superiorScore',
  'finalScore',
  'ratio',
  'warnLine',
  'volatilityPct',
  'volatilityLimit',
  'latest',
  'investmentScore'
]);

/**
 * 20261225-chenweihua：W32–W36、指标×风险联动、穿透式监管 的后端接口按 v1.3 清单尚未实现，本轮先不做后端。
 * 在 GRC_BACKEND_READY 置 true 之前，本模块统一走演示内存库（不受顶栏「演示数据」开关影响），
 * 避免关闭开关后整页显示「加载失败」；后端接口上线后把该开关改 true，即恢复 via() 的演示/接口双态分流。
 */
export const GRC_BACKEND_READY: boolean = false;

// 演示 store 写函数多为同步 void（或返回实体），后端 http 写接口统一返回 boolean/实体，
// 这里把演示侧 D 与接口侧 H 分开推断；当前 GRC_BACKEND_READY=false，运行时只走 local 分支。
function grcVia<D, H = D>(demoFn: () => D, httpFn: () => Promise<H>): Promise<H> {
  if (!GRC_BACKEND_READY) return local(demoFn) as unknown as Promise<H>;
  return via(demoFn as unknown as () => H, httpFn);
}

export const grcApi = {
  linkage: {
    list: () =>
      grcVia<IndicatorRiskLink[]>(
        () => demo.grcState.indicatorLinks,
        () => http<IndicatorRiskLink[]>({ url: `${BASE}/warn/indicator-risk-link/list`, method: 'get' })
      ),
    create: (cmd: demo.LinkCmd) =>
      grcVia(
        () => demo.linkageCreate(cmd),
        () => http<IndicatorRiskLink>({ url: `${BASE}/warn/indicator-risk-link`, method: 'post', data: cmd })
      ),
    update: (id: string, patch: Partial<demo.LinkCmd>) =>
      grcVia(
        () => demo.linkageUpdate(id, patch),
        () => http<boolean>({ url: `${BASE}/warn/indicator-risk-link/${id}`, method: 'put', data: patch })
      ),
    remove: (id: string) =>
      grcVia(
        () => demo.linkageRemove(id),
        () => http<boolean>({ url: `${BASE}/warn/indicator-risk-link/${id}`, method: 'delete' })
      )
  },

  penetration: {
    tree: () =>
      grcVia<PenetrationNode>(
        () => demo.grcState.penetrationTree,
        () => http<PenetrationNode>({ url: `${BASE}/supervision/penetration/tree`, method: 'get' })
      ),
    rules: () =>
      grcVia(
        () => demo.grcState.penRules,
        () => http<demo.PenRule[]>({ url: `${BASE}/supervision/penetration/rules`, method: 'get' })
      ),
    saveRule: (cmd: Partial<demo.PenRule> & { name: string }) =>
      grcVia(
        () => demo.penRuleSave(cmd),
        () => http<demo.PenRule>({ url: `${BASE}/supervision/penetration/rule`, method: 'post', data: cmd })
      ),
    toggleRule: (id: string, enabled: boolean) =>
      grcVia(
        () => demo.penRuleToggle(id, enabled),
        () =>
          http<boolean>({ url: `${BASE}/supervision/penetration/rule/${id}/toggle`, method: 'post', data: { enabled } })
      ),
    removeRule: (id: string) =>
      grcVia(
        () => demo.penRuleRemove(id),
        () => http<boolean>({ url: `${BASE}/supervision/penetration/rule/${id}`, method: 'delete' })
      ),
    addNode: (parentId: string | null, cmd: { name: string; level: PenetrationNode['level']; orgName: string }) =>
      grcVia(
        () => demo.penAddNode(parentId, cmd),
        () =>
          http<PenetrationNode>({
            url: `${BASE}/supervision/penetration/node`,
            method: 'post',
            data: { parentId, ...cmd }
          })
      ),
    updateNode: (id: string, patch: Partial<Pick<PenetrationNode, 'name' | 'level' | 'orgName'>>) =>
      grcVia(
        () => demo.penUpdateNode(id, patch),
        () => http<boolean>({ url: `${BASE}/supervision/penetration/node/${id}`, method: 'put', data: patch })
      ),
    removeNode: (id: string) =>
      grcVia(
        () => demo.penRemoveNode(id),
        () => http<boolean>({ url: `${BASE}/supervision/penetration/node/${id}`, method: 'delete' })
      ),
    addIssue: (
      nodeId: string,
      cmd: { title: string; severity: PenetrationNode['issues'][number]['severity']; owner: string; due: string }
    ) =>
      grcVia(
        () => demo.penAddIssue(nodeId, cmd),
        () => http<boolean>({ url: `${BASE}/supervision/penetration/node/${nodeId}/issue`, method: 'post', data: cmd })
      ),
    updateIssueStatus: (nodeId: string, issueId: string, status: string) =>
      grcVia(
        () => demo.penUpdateIssueStatus(nodeId, issueId, status),
        () =>
          http<boolean>({
            url: `${BASE}/supervision/penetration/node/${nodeId}/issue/${issueId}/status`,
            method: 'post',
            data: { status }
          })
      ),
    removeIssue: (nodeId: string, issueId: string) =>
      grcVia(
        () => demo.penRemoveIssue(nodeId, issueId),
        () =>
          http<boolean>({ url: `${BASE}/supervision/penetration/node/${nodeId}/issue/${issueId}`, method: 'delete' })
      )
  },

  profile: {
    enterprises: () =>
      grcVia<EnterpriseProfile[]>(
        () => demo.grcState.enterpriseProfiles,
        () => http<EnterpriseProfile[]>({ url: `${BASE}/profile2/enterprise/list`, method: 'get' })
      ),
    thresholds: () =>
      grcVia<ThresholdRow[]>(
        () => demo.grcState.healthThresholds,
        () => http<ThresholdRow[]>({ url: `${BASE}/profile2/health-threshold/page`, method: 'get' })
      ),
    addTag: (entId: string, leaderName: string, tag: { dim: string; tag: string; score: number }) =>
      grcVia(
        () => demo.entTagAdd(entId, leaderName, tag),
        () =>
          http<boolean>({
            url: `${BASE}/profile2/enterprise/${entId}/leader/${encodeURIComponent(leaderName)}/tag`,
            method: 'post',
            data: tag
          })
      ),
    removeTag: (entId: string, leaderName: string, tagIndex: number) =>
      grcVia(
        () => demo.entTagRemove(entId, leaderName, tagIndex),
        () =>
          http<boolean>({
            url: `${BASE}/profile2/enterprise/${entId}/leader/${encodeURIComponent(leaderName)}/tag/${tagIndex}`,
            method: 'delete'
          })
      ),
    addConcern: (entId: string, text: string) =>
      grcVia(
        () => demo.entConcernAdd(entId, text),
        () => http<boolean>({ url: `${BASE}/profile2/enterprise/${entId}/concern`, method: 'post', data: { text } })
      ),
    removeConcern: (entId: string, index: number) =>
      grcVia(
        () => demo.entConcernRemove(entId, index),
        () => http<boolean>({ url: `${BASE}/profile2/enterprise/${entId}/concern/${index}`, method: 'delete' })
      ),
    updateThreshold: (id: string, patch: Partial<ThresholdRow>) =>
      grcVia(
        () => demo.thresholdUpdate(id, patch),
        () => http<boolean>({ url: `${BASE}/profile2/health-threshold/${id}`, method: 'put', data: patch })
      )
  },

  intel: {
    events: () =>
      grcVia<IntelEvent[]>(
        () => demo.grcState.intelEvents,
        () => http<IntelEvent[]>({ url: `${BASE}/intel/event/page`, method: 'get' })
      ),
    verify: (id: string, valid: boolean) =>
      grcVia(
        () => {
          demo.verifyIntel(id, valid);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/intel/event/${id}/verify`, method: 'post', data: { valid } })
      ),
    create: (cmd: demo.IntelCmd) =>
      grcVia(
        () => demo.intelCreate(cmd),
        () => http<IntelEvent>({ url: `${BASE}/intel/event`, method: 'post', data: cmd })
      ),
    update: (id: string, patch: Partial<demo.IntelCmd>) =>
      grcVia(
        () => demo.intelUpdate(id, patch),
        () => http<boolean>({ url: `${BASE}/intel/event/${id}`, method: 'put', data: patch })
      ),
    remove: (id: string) =>
      grcVia(
        () => demo.intelRemove(id),
        () => http<boolean>({ url: `${BASE}/intel/event/${id}`, method: 'delete' })
      ),
    toWarning: (id: string) =>
      grcVia(
        () => demo.intelToWarning(id),
        () => http<string>({ url: `${BASE}/intel/event/${id}/warning`, method: 'post' })
      )
  },

  debt: {
    items: () =>
      grcVia(
        () => demo.grcState.debtItems,
        () => http<typeof demo.grcState.debtItems>({ url: `${BASE}/debt/item/page`, method: 'get' })
      ),
    index: () =>
      grcVia(
        () => demo.grcState.debtIndex,
        () => http<typeof demo.grcState.debtIndex>({ url: `${BASE}/debt/index/page`, method: 'get' })
      ),
    create: (cmd: demo.DebtCmd) =>
      grcVia(
        () => demo.debtCreate(cmd),
        () => http<(typeof demo.grcState.debtItems)[number]>({ url: `${BASE}/debt/item`, method: 'post', data: cmd })
      ),
    update: (id: string, patch: Partial<demo.DebtCmd>) =>
      grcVia(
        () => demo.debtUpdate(id, patch),
        () => http<boolean>({ url: `${BASE}/debt/item/${id}`, method: 'put', data: patch })
      ),
    remove: (id: string) =>
      grcVia(
        () => demo.debtRemove(id),
        () => http<boolean>({ url: `${BASE}/debt/item/${id}`, method: 'delete' })
      )
  },

  docai: {
    docs: () =>
      grcVia(
        () => demo.grcState.documents,
        () => http<typeof demo.grcState.documents>({ url: `${BASE}/docai/doc/page`, method: 'get' })
      ),
    scenes: () =>
      grcVia(
        () => demo.grcState.docScenes,
        () => http<demo.DocScene[]>({ url: `${BASE}/docai/scene/list`, method: 'get' })
      ),
    toggleScene: (key: string, enabled: boolean) =>
      grcVia(
        () => demo.docSceneToggle(key, enabled),
        () => http<boolean>({ url: `${BASE}/docai/scene/${key}/toggle`, method: 'post', data: { enabled } })
      ),
    create: (cmd: { name: string; docType: string; scene: string }) =>
      grcVia(
        () => demo.docCreate(cmd),
        () => http<(typeof demo.grcState.documents)[number]>({ url: `${BASE}/docai/doc`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      grcVia(
        () => demo.docRemove(id),
        () => http<boolean>({ url: `${BASE}/docai/doc/${id}`, method: 'delete' })
      ),
    updateField: (docId: string, key: string, value: string) =>
      grcVia(
        () => demo.docFieldUpdate(docId, key, value),
        () => http<boolean>({ url: `${BASE}/docai/doc/${docId}/field/${key}`, method: 'put', data: { value } })
      ),
    confirmField: (docId: string, key: string) =>
      grcVia(
        () => {
          demo.confirmDocField(docId, key);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/docai/doc/${docId}/field/${key}/confirm`, method: 'post' })
      ),
    disposeReview: (docId: string, code: string) =>
      grcVia(
        () => {
          demo.disposeReview(docId, code);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/docai/doc/${docId}/review/${code}/dispose`, method: 'post' })
      ),
    confirmDoc: (docId: string) =>
      grcVia(
        () => demo.confirmDoc(docId),
        () => http<boolean>({ url: `${BASE}/docai/doc/${docId}/confirm`, method: 'post' })
      )
  },

  partner: {
    list: () =>
      grcVia<PartnerCredit[]>(
        () => demo.grcState.partners,
        () => http<PartnerCredit[]>({ url: `${BASE}/partner2/rating/page`, method: 'get' })
      ),
    create: (cmd: demo.PartnerCmd) =>
      grcVia(
        () => demo.partnerCreate(cmd),
        () => http<PartnerCredit>({ url: `${BASE}/partner2/rating`, method: 'post', data: cmd })
      ),
    update: (id: string, patch: Partial<demo.PartnerCmd>) =>
      grcVia(
        () => demo.partnerUpdate(id, patch),
        () => http<boolean>({ url: `${BASE}/partner2/rating/${id}`, method: 'put', data: patch })
      ),
    remove: (id: string) =>
      grcVia(
        () => demo.partnerRemove(id),
        () => http<boolean>({ url: `${BASE}/partner2/rating/${id}`, method: 'delete' })
      ),
    advanceStep: (id: string) =>
      grcVia(
        () => demo.partnerAdvanceStep(id),
        () => http<boolean>({ url: `${BASE}/partner2/rating/${id}/step/advance`, method: 'post' })
      )
  },

  inventory: {
    detail: () =>
      grcVia(
        () => demo.grcState.inventoryData,
        () => http<typeof demo.grcState.inventoryData>({ url: `${BASE}/inventory2/forecast/page`, method: 'get' })
      ),
    addScenario: (cmd: { name: string; baseline: number; shocked: number }) =>
      grcVia(
        () => demo.inventoryScenarioAdd(cmd),
        () => http<boolean>({ url: `${BASE}/inventory2/scenario`, method: 'post', data: cmd })
      ),
    removeScenario: (index: number) =>
      grcVia(
        () => demo.inventoryScenarioRemove(index),
        () => http<boolean>({ url: `${BASE}/inventory2/scenario/${index}`, method: 'delete' })
      )
  },

  strategy: {
    eva: () =>
      grcVia(
        () => demo.grcState.evaRun,
        () => http<typeof demo.grcState.evaRun>({ url: `${BASE}/strategy/eva/page`, method: 'get' })
      ),
    targets: () =>
      grcVia(
        () => demo.grcState.strategyTargets,
        () => http<typeof demo.grcState.strategyTargets>({ url: `${BASE}/strategy/objective/page`, method: 'get' })
      ),
    invest: () =>
      grcVia(
        () => demo.grcState.investProjects,
        () => http<typeof demo.grcState.investProjects>({ url: `${BASE}/invest/project/page`, method: 'get' })
      ),
    budget: () =>
      grcVia(
        () => demo.grcState.budgetRows,
        () => http<typeof demo.grcState.budgetRows>({ url: `${BASE}/budget/forecast/page`, method: 'get' })
      ),
    createInvest: (cmd: demo.InvestCmd) =>
      grcVia(
        () => demo.investCreate(cmd),
        () =>
          http<(typeof demo.grcState.investProjects)[number]>({
            url: `${BASE}/invest/project`,
            method: 'post',
            data: cmd
          })
      ),
    updateInvest: (id: string, patch: Partial<demo.InvestCmd>) =>
      grcVia(
        () => demo.investUpdate(id, patch),
        () => http<boolean>({ url: `${BASE}/invest/project/${id}`, method: 'put', data: patch })
      ),
    removeInvest: (id: string) =>
      grcVia(
        () => demo.investRemove(id),
        () => http<boolean>({ url: `${BASE}/invest/project/${id}`, method: 'delete' })
      ),
    updateThreshold: (name: string, patch: { value?: number; suggestion?: string }) =>
      grcVia(
        () => demo.evaThresholdUpdate(name, patch),
        () => http<boolean>({ url: `${BASE}/strategy/forecast/threshold`, method: 'put', data: { name, ...patch } })
      ),
    approveThreshold: (name: string) =>
      grcVia(
        () => {
          demo.approveThreshold(name);
          return true;
        },
        () =>
          http<boolean>({
            url: `${BASE}/strategy/forecast/calibrate`,
            method: 'post',
            data: { thresholdName: name, approved: true }
          })
      )
  },

  platform: {
    reports: () =>
      grcVia(
        () => demo.grcState.reports,
        () => http<typeof demo.grcState.reports>({ url: `${BASE}/platform/report-center/page`, method: 'get' })
      ),
    createReport: (cmd: Omit<ReportRow, 'id' | 'no' | 'updatedAt'>) =>
      grcVia(
        () => demo.reportCreate(cmd),
        () => http<ReportRow>({ url: `${BASE}/platform/report-center`, method: 'post', data: cmd })
      ),
    publishReport: (id: string) =>
      grcVia(
        () => {
          demo.publishReport(id);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/platform/report-center/${id}/publish`, method: 'post' })
      ),
    letters: () =>
      grcVia(
        () => demo.grcState.letters,
        () => http<typeof demo.grcState.letters>({ url: `${BASE}/platform/letter/page`, method: 'get' })
      ),
    createLetter: (cmd: Omit<LetterRow, 'id' | 'no'>) =>
      grcVia(
        () => demo.letterCreate(cmd),
        () => http<LetterRow>({ url: `${BASE}/platform/letter`, method: 'post', data: cmd })
      ),
    sendLetter: (id: string) =>
      grcVia(
        () => {
          demo.sendLetter(id);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/platform/letter/${id}/send`, method: 'post' })
      ),
    advanceLetter: (id: string) =>
      grcVia(
        () => {
          demo.advanceLetter(id);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/platform/letter/${id}/advance`, method: 'post' })
      ),
    tickets: () =>
      grcVia(
        () => demo.grcState.patrolTickets,
        () => http<typeof demo.grcState.patrolTickets>({ url: `${BASE}/platform/patrol/ticket/page`, method: 'get' })
      ),
    createTicket: (cmd: Omit<PatrolTicket, 'id' | 'no' | 'runAt'>) =>
      grcVia(
        () => demo.ticketCreate(cmd),
        () => http<PatrolTicket>({ url: `${BASE}/platform/patrol/ticket`, method: 'post', data: cmd })
      ),
    dispatchTicket: (id: string) =>
      grcVia(
        () => {
          demo.dispatchTicket(id);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/platform/patrol/ticket/${id}/assign`, method: 'post' })
      ),
    verifyTicket: (id: string) =>
      grcVia(
        () => {
          demo.verifyTicket(id);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/platform/patrol/ticket/${id}/verify`, method: 'post' })
      ),
    closeTicket: (id: string) =>
      grcVia(
        () => {
          demo.closeTicket(id);
          return true;
        },
        () => http<boolean>({ url: `${BASE}/platform/patrol/ticket/${id}/close`, method: 'post' })
      ),
    appraises: () =>
      grcVia(
        () => demo.grcState.appraiseRows,
        () => http<typeof demo.grcState.appraiseRows>({ url: `${BASE}/appraise/eval/page`, method: 'get' })
      ),
    plugins: () =>
      grcVia(
        () => demo.grcState.platformPlugins,
        () => http<demo.PlatformPlugin[]>({ url: `${BASE}/platform/plugin/list`, method: 'get' })
      ),
    savePlugin: (cmd: Partial<demo.PlatformPlugin> & { name: string }) =>
      grcVia(
        () => demo.pluginSave(cmd),
        () => http<demo.PlatformPlugin>({ url: `${BASE}/platform/plugin`, method: 'post', data: cmd })
      ),
    togglePlugin: (id: string, enabled: boolean) =>
      grcVia(
        () => demo.pluginToggle(id, enabled),
        () => http<boolean>({ url: `${BASE}/platform/plugin/${id}/toggle`, method: 'post', data: { enabled } })
      ),
    removePlugin: (id: string) =>
      grcVia(
        () => demo.pluginRemove(id),
        () => http<boolean>({ url: `${BASE}/platform/plugin/${id}`, method: 'delete' })
      ),
    models: () =>
      grcVia(
        () => demo.grcState.platformModels,
        () => http<demo.PlatformModel[]>({ url: `${BASE}/platform/model/list`, method: 'get' })
      ),
    saveModel: (cmd: Partial<demo.PlatformModel> & { name: string; model: string }) =>
      grcVia(
        () => demo.modelSave(cmd),
        () => http<demo.PlatformModel>({ url: `${BASE}/platform/model`, method: 'post', data: cmd })
      ),
    toggleModel: (id: string, enabled: boolean) =>
      grcVia(
        () => demo.modelToggle(id, enabled),
        () => http<boolean>({ url: `${BASE}/platform/model/${id}/toggle`, method: 'post', data: { enabled } })
      ),
    removeModel: (id: string) =>
      grcVia(
        () => demo.modelRemove(id),
        () => http<boolean>({ url: `${BASE}/platform/model/${id}`, method: 'delete' })
      ),
    testModel: (id: string) =>
      grcVia(
        () => demo.modelTest(id),
        () => http<string>({ url: `${BASE}/platform/model/${id}/test`, method: 'post' })
      )
  }
};

export default grcApi;
