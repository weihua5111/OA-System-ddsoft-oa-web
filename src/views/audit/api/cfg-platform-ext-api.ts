/**
 * 20261225-chenweihua：W11 配置中心 · AI 配置 / 监控运维 / 租户与国际化数据出口。
 * 演示态走 ../demo/ext/cfg-platform 内存库；后台态走 /audit/v1/cfg/** 接口。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/cfg-platform';
import type { PageData } from '../types';
import type {
  AiAgent,
  AiProvider,
  BackupRecord,
  EvalSet,
  HealthService,
  I18nSetting,
  MetricRow,
  ReleaseRecord,
  Tenant,
  UsageRow
} from '../demo/ext/cfg-platform';

registerNumericKeys(['latency', 'caseCount', 'passRate', 'calls', 'tokens', 'cost', 'userCount', 'threshold']);

export const cfgPlatformApi = {
  ai: {
    providers: () =>
      via(
        () => demo.providerList(),
        () => http<AiProvider[]>({ url: `${BASE}/cfg/ai/provider/list`, method: 'get' })
      ),
    providerSave: (cmd: {
      id?: string;
      name: string;
      vendorType: AiProvider['vendorType'];
      model: string;
      endpoint: string;
      description: string;
    }) =>
      via(
        () => demo.providerSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/ai/provider/save`, method: 'post', data: cmd })
      ),
    providerToggle: (id: string) =>
      via(
        () => demo.providerToggle(id),
        () => http({ url: `${BASE}/cfg/ai/provider/${id}/toggle`, method: 'post' })
      ),
    providerTest: (id: string) =>
      via(
        () => demo.providerTest(id),
        () =>
          http<{ success: boolean; latency: number; message: string }>({
            url: `${BASE}/cfg/ai/provider/${id}/test`,
            method: 'post'
          })
      ),
    providerRemove: (id: string) =>
      via(
        () => demo.providerRemove(id),
        () => http({ url: `${BASE}/cfg/ai/provider/${id}`, method: 'delete' })
      ),
    agents: () =>
      via(
        () => demo.agentList(),
        () => http<AiAgent[]>({ url: `${BASE}/cfg/ai/agent/list`, method: 'get' })
      ),
    agentToggle: (id: string) =>
      via(
        () => demo.agentToggle(id),
        () => http({ url: `${BASE}/cfg/ai/agent/${id}/toggle`, method: 'post' })
      ),
    agentSave: (cmd: { id: string; threshold: number; promptSummary: string; enabled: boolean }) =>
      via(
        () => demo.agentSave(cmd),
        () => http({ url: `${BASE}/cfg/ai/agent/save`, method: 'post', data: cmd })
      ),
    evalSets: () =>
      via(
        () => demo.evalList(),
        () => http<EvalSet[]>({ url: `${BASE}/cfg/ai/eval/list`, method: 'get' })
      ),
    usageRows: () =>
      via(
        () => demo.usageRows(),
        () => http<UsageRow[]>({ url: `${BASE}/cfg/ai/usage/rows`, method: 'get' })
      ),
    usageSummary: () =>
      via(
        () => demo.usageCostSummary(),
        () =>
          http<{ totalCalls: number; totalTokens: number; totalCost: number }>({
            url: `${BASE}/cfg/ai/usage/summary`,
            method: 'get'
          })
      )
  },
  monitor: {
    health: () =>
      via(
        () => demo.healthList(),
        () => http<HealthService[]>({ url: `${BASE}/cfg/monitor/health`, method: 'get' })
      ),
    metrics: () =>
      via(
        () => demo.metricList(),
        () => http<MetricRow[]>({ url: `${BASE}/cfg/monitor/metrics`, method: 'get' })
      ),
    backups: () =>
      via(
        () => demo.backupList(),
        () => http<BackupRecord[]>({ url: `${BASE}/cfg/monitor/backups`, method: 'get' })
      ),
    releases: () =>
      via(
        () => demo.releaseList(),
        () => http<ReleaseRecord[]>({ url: `${BASE}/cfg/monitor/releases`, method: 'get' })
      ),
    healthProbe: (id: string) =>
      via(
        () => demo.healthProbe(id),
        () =>
          http<{ latency: number; status: string; message: string }>({
            url: `${BASE}/cfg/monitor/health/${id}/probe`,
            method: 'post'
          })
      ),
    healthRestart: (id: string) =>
      via(
        () => demo.healthRestart(id),
        () => http<{ message: string }>({ url: `${BASE}/cfg/monitor/health/${id}/restart`, method: 'post' })
      ),
    backupCreate: (cmd: { type: '全量备份' | '增量备份'; name?: string }) =>
      via(
        () => demo.backupCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/monitor/backup/create`, method: 'post', data: cmd })
      ),
    backupRemove: (id: string) =>
      via(
        () => demo.backupRemove(id),
        () => http({ url: `${BASE}/cfg/monitor/backup/${id}`, method: 'delete' })
      ),
    backupUpdate: (id: string, cmd: { type: '全量备份' | '增量备份'; name?: string }) =>
      via(
        () => demo.backupUpdate(id, cmd),
        () => http({ url: `${BASE}/cfg/monitor/backup/${id}/update`, method: 'post', data: cmd })
      ),
    releaseCreate: (cmd: { version: string; title: string; note: string; by: string }) =>
      via(
        () => demo.releaseCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/monitor/release/create`, method: 'post', data: cmd })
      ),
    releaseRemove: (id: string) =>
      via(
        () => demo.releaseRemove(id),
        () => http({ url: `${BASE}/cfg/monitor/release/${id}`, method: 'delete' })
      ),
    releaseUpdate: (id: string, cmd: { version: string; title: string; note: string; by: string }) =>
      via(
        () => demo.releaseUpdate(id, cmd),
        () => http({ url: `${BASE}/cfg/monitor/release/${id}/update`, method: 'post', data: cmd })
      )
  },
  tenant: {
    page: (params: { status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.tenantPage(params),
        () => http<PageData<Tenant>>({ url: `${BASE}/cfg/tenant/page`, method: 'get', params })
      ),
    create: (cmd: { name: string; code: string; package: string; expireAt: string; ownerName: string }) =>
      via(
        () => demo.tenantCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/tenant/create`, method: 'post', data: cmd })
      ),
    toggle: (id: string) =>
      via(
        () => demo.tenantToggle(id),
        () => http({ url: `${BASE}/cfg/tenant/${id}/toggle`, method: 'post' })
      ),
    update: (cmd: { id: string; name: string; package: string; expireAt: string; ownerName: string }) =>
      via(
        () => demo.tenantUpdate(cmd),
        () => http({ url: `${BASE}/cfg/tenant/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.tenantRemove(id),
        () => http({ url: `${BASE}/cfg/tenant/${id}`, method: 'delete' })
      ),
    renew: (id: string, expireAt: string) =>
      via(
        () => demo.tenantRenew(id, expireAt),
        () => http({ url: `${BASE}/cfg/tenant/${id}/renew`, method: 'post', data: { expireAt } })
      ),
    i18nGet: () =>
      via(
        () => demo.i18nGet(),
        () => http<I18nSetting>({ url: `${BASE}/cfg/tenant/i18n`, method: 'get' })
      ),
    i18nSave: (cmd: I18nSetting) =>
      via(
        () => demo.i18nSave(cmd),
        () => http({ url: `${BASE}/cfg/tenant/i18n`, method: 'post', data: cmd })
      )
  }
};

export default cfgPlatformApi;
