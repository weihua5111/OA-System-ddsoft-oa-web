/**
 * 20261225-chenweihua：W18 治理审计（数据治理 / 隐私保护 / AI 系统 / AI 审计 / 红队）数据出口。
 * 演示态走 ../demo/ext/gov-data-ai 内存库（同步、无网络）；后台态走 /audit/v1/gov/** 接口；
 * 两态返回形状一致（types 见 demo/ext/gov-data-ai.ts）。
 */
import { AUDIT_BASE as BASE, http, via } from '../http-client';
import * as demo from '../demo/ext/gov-data-ai';
import type { PageData } from '../types';
import type {
  AiAuditStatus,
  AiAuditTask,
  AiRedteamScenario,
  AiSystem,
  AiSystemStatus,
  DataDomain,
  DataQualityCheck,
  PrivacyScene,
  PrivacyStatus,
  QualityResult,
  RedteamCategory,
  RiskLevel
} from '../demo/ext/gov-data-ai';

export const govDataAiApi = {
  dataDomain: {
    list: () =>
      via(
        () => demo.dataDomainList(),
        () => http<DataDomain[]>({ url: `${BASE}/gov/data/domain/list`, method: 'get' })
      )
  },
  dataCheck: {
    page: (params: {
      domainId?: string | null;
      result?: QualityResult | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.dataCheckPage(params),
        () => http<PageData<DataQualityCheck>>({ url: `${BASE}/gov/data/check/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.dataCheckDetail(id),
        () => http<DataQualityCheck>({ url: `${BASE}/gov/data/check/${id}`, method: 'get' })
      ),
    launch: () =>
      via(
        () => demo.launchDataCheck(),
        () => http<string>({ url: `${BASE}/gov/data/check/launch`, method: 'post' })
      )
  },
  privacy: {
    page: (params: {
      riskLevel?: RiskLevel | null;
      status?: PrivacyStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.privacyPage(params),
        () => http<PageData<PrivacyScene>>({ url: `${BASE}/gov/privacy/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.privacyDetail(id),
        () => http<PrivacyScene>({ url: `${BASE}/gov/privacy/${id}`, method: 'get' })
      )
  },
  aiSystem: {
    page: (params: {
      riskLevel?: RiskLevel | null;
      status?: AiSystemStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.aiSystemPage(params),
        () => http<PageData<AiSystem>>({ url: `${BASE}/gov/ai/system/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.aiSystemDetail(id),
        () => http<AiSystem>({ url: `${BASE}/gov/ai/system/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      purpose: string;
      riskLevel: RiskLevel;
      ownerName: string;
      dept: string;
      desc: string;
    }) =>
      via(
        () => demo.aiSystemCreate(cmd),
        () => http<string>({ url: `${BASE}/gov/ai/system/create`, method: 'post', data: cmd })
      )
  },
  aiAudit: {
    page: (params: { status?: AiAuditStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.aiAuditPage(params),
        () => http<PageData<AiAuditTask>>({ url: `${BASE}/gov/ai/audit/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.aiAuditDetail(id),
        () => http<AiAuditTask>({ url: `${BASE}/gov/ai/audit/${id}`, method: 'get' })
      ),
    start: (cmd: { name: string; targetId: string; ownerName: string }) =>
      via(
        () => demo.aiAuditStart(cmd),
        () => http<string>({ url: `${BASE}/gov/ai/audit/start`, method: 'post', data: cmd })
      ),
    review: (id: string, conclusion: string) =>
      via(
        () => demo.aiAuditReview(id, conclusion),
        () => http({ url: `${BASE}/gov/ai/audit/${id}/review`, method: 'post', data: { conclusion } })
      )
  },
  redteam: {
    page: (params: {
      category?: RedteamCategory | null;
      riskLevel?: RiskLevel | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.redteamPage(params),
        () => http<PageData<AiRedteamScenario>>({ url: `${BASE}/gov/ai/redteam/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.redteamDetail(id),
        () => http<AiRedteamScenario>({ url: `${BASE}/gov/ai/redteam/${id}`, method: 'get' })
      ),
    launch: (cmd: { name: string; category: RedteamCategory; riskLevel: RiskLevel; ownerName: string }) =>
      via(
        () => demo.launchRedteam(cmd),
        () => http<string>({ url: `${BASE}/gov/ai/redteam/launch`, method: 'post', data: cmd })
      )
  }
};

export default govDataAiApi;
