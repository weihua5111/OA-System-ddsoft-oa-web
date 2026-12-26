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
  PartnerCredit,
  PenetrationNode,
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

function grcVia<T>(demoFn: () => T, httpFn: () => Promise<T>): Promise<T> {
  if (!GRC_BACKEND_READY) return local(demoFn);
  return via(demoFn, httpFn);
}

export const grcApi = {
  linkage: {
    list: () =>
      grcVia<IndicatorRiskLink[]>(
        () => demo.grcState.indicatorLinks,
        () => http<IndicatorRiskLink[]>({ url: `${BASE}/warn/indicator-risk-link/list`, method: 'get' })
      )
  },

  penetration: {
    tree: () =>
      grcVia<PenetrationNode>(
        () => demo.grcState.penetrationTree,
        () => http<PenetrationNode>({ url: `${BASE}/supervision/penetration/tree`, method: 'get' })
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
      )
  },

  docai: {
    docs: () =>
      grcVia(
        () => demo.grcState.documents,
        () => http<typeof demo.grcState.documents>({ url: `${BASE}/docai/doc/page`, method: 'get' })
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
      )
  },

  inventory: {
    detail: () =>
      grcVia(
        () => demo.grcState.inventoryData,
        () => http<typeof demo.grcState.inventoryData>({ url: `${BASE}/inventory2/forecast/page`, method: 'get' })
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
      )
  }
};

export default grcApi;
