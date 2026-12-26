/**
 * 20261225-chenweihua：W31 GRC 架构模块（扩展组）数据出口。
 * 演示态走 ../demo/ext/grc-arch-extend 内存库（同步、无网络）；后台态走 /audit/v1/grc/arch/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/grc-arch-extend';
import type {
  ActivityStatus,
  ActivityType,
  CapDomain,
  CapLevel,
  CapabilityItem,
  CultureActivity,
  EnvFactorType,
  EnvImpact,
  EnvRecord,
  ImproveItem,
  ImprovePriority,
  ImproveSource,
  ImproveStatus,
  OverseasEntity,
  PilotProject,
  PilotStage,
  PilotStatus
} from '../demo/ext/grc-arch-extend';
import type { PageData } from '../types';

registerNumericKeys(['progress', 'maturity', 'score', 'participants', 'satisfaction', 'level']);

export const grcArchExtendApi = {
  env: {
    page: (params: {
      factor?: EnvFactorType;
      impact?: EnvImpact;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.envPage(params),
        () => http<PageData<EnvRecord>>({ url: `${BASE}/grc/arch/env/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.envDetail(id),
        () => http<EnvRecord>({ url: `${BASE}/grc/arch/env/${id}`, method: 'get' })
      ),
    scan: (cmd: { factor: EnvFactorType; name: string; changeNote: string; impact: EnvImpact }) =>
      via(
        () => demo.envScan(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/env/scan`, method: 'post', data: cmd })
      )
  },

  capability: {
    domains: () =>
      via(
        () => demo.capDomains(),
        () => http<CapDomain[]>({ url: `${BASE}/grc/arch/capability/domains`, method: 'get' })
      ),
    itemPage: (params: { domain?: string; level?: CapLevel; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.capItemPage(params),
        () => http<PageData<CapabilityItem>>({ url: `${BASE}/grc/arch/capability/item/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.capItemDetail(id),
        () => http<CapabilityItem>({ url: `${BASE}/grc/arch/capability/item/${id}`, method: 'get' })
      )
  },

  pilot: {
    page: (params: {
      stage?: PilotStage;
      status?: PilotStatus;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.pilotPage(params),
        () => http<PageData<PilotProject>>({ url: `${BASE}/grc/arch/pilot/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.pilotDetail(id),
        () => http<PilotProject>({ url: `${BASE}/grc/arch/pilot/${id}`, method: 'get' })
      ),
    create: (cmd: { name: string; pilotUnit: string; scope: string }) =>
      via(
        () => demo.pilotCreate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/pilot/create`, method: 'post', data: cmd })
      )
  },

  improve: {
    page: (params: {
      source?: ImproveSource;
      status?: ImproveStatus;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.improvePage(params),
        () => http<PageData<ImproveItem>>({ url: `${BASE}/grc/arch/improve/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.improveDetail(id),
        () => http<ImproveItem>({ url: `${BASE}/grc/arch/improve/${id}`, method: 'get' })
      ),
    advance: (id: string, progress: number) =>
      via(
        () => demo.improveAdvance(id, progress),
        () => http({ url: `${BASE}/grc/arch/improve/${id}/advance`, method: 'post', data: { progress } })
      ),
    create: (cmd: { name: string; source: ImproveSource; dept: string; priority: ImprovePriority; plan: string }) =>
      via(
        () => demo.improveCreate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/improve/create`, method: 'post', data: cmd })
      )
  },

  overseas: {
    page: (params: { region?: string; level?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.overseasPage(params),
        () => http<PageData<OverseasEntity>>({ url: `${BASE}/grc/arch/overseas/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.overseasDetail(id),
        () => http<OverseasEntity>({ url: `${BASE}/grc/arch/overseas/${id}`, method: 'get' })
      ),
    create: (cmd: { region: string; country: string; orgName: string; note: string }) =>
      via(
        () => demo.overseasCreate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/overseas/create`, method: 'post', data: cmd })
      )
  },

  activity: {
    page: (params: {
      type?: ActivityType;
      status?: ActivityStatus;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.activityPage(params),
        () => http<PageData<CultureActivity>>({ url: `${BASE}/grc/arch/activity/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.activityDetail(id),
        () => http<CultureActivity>({ url: `${BASE}/grc/arch/activity/${id}`, method: 'get' })
      ),
    archive: (id: string, status: ActivityStatus) =>
      via(
        () => demo.activityArchive(id, status),
        () => http({ url: `${BASE}/grc/arch/activity/${id}/archive`, method: 'post', data: { status } })
      ),
    create: (cmd: { name: string; type: ActivityType; date: string; organizer: string; desc: string }) =>
      via(
        () => demo.activityCreate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/activity/create`, method: 'post', data: cmd })
      )
  }
};

export default grcArchExtendApi;
