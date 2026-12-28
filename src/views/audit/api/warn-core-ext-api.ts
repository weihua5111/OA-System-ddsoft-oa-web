/**
 * 20261225-chenweihua：W28 预警指标字典 + 预警规则配置 数据出口。
 * 演示态走 ../demo/ext/warn-core 内存库（同步、无网络）；后台态走 /audit/v1/warn/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/warn-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/warn-core';
import type {
  IndicatorCmd,
  IndicatorStatus,
  RuleCmd,
  RuleSeverity,
  RuleStatus,
  RuleTestResult,
  RuleType,
  WarnCategory,
  WarnIndicator,
  WarnRule
} from '../demo/ext/warn-core';
import type { PageData } from '../types';

registerNumericKeys(['thresholdMin', 'thresholdMax', 'warnValue', 'currentValue', 'dedupWindowMinutes']);

export const warnCoreApi = {
  indicator: {
    page: (params: {
      category?: WarnCategory | null;
      keyword?: string;
      status?: IndicatorStatus | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.indicatorPage(params),
        () => http<PageData<WarnIndicator>>({ url: `${BASE}/warn/indicator/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.indicatorDetail(id),
        () => http<WarnIndicator>({ url: `${BASE}/warn/indicator/${id}`, method: 'get' })
      ),
    create: (cmd: IndicatorCmd) =>
      via(
        () => demo.indicatorCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/indicator/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: IndicatorCmd) =>
      via(
        () => demo.indicatorUpdate(id, cmd),
        () => http({ url: `${BASE}/warn/indicator/${id}/update`, method: 'post', data: cmd })
      ),
    status: (id: string, status: IndicatorStatus) =>
      via(
        () => demo.indicatorStatus(id, status),
        () => http({ url: `${BASE}/warn/indicator/${id}/status`, method: 'post', data: { status } })
      ),
    remove: (id: string) =>
      via(
        () => demo.indicatorRemove(id),
        () => http({ url: `${BASE}/warn/indicator/${id}/remove`, method: 'post' })
      )
  },

  rule: {
    page: (params: {
      indicatorId?: string;
      ruleType?: RuleType | null;
      severity?: RuleSeverity | null;
      status?: RuleStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.rulePage(params),
        () => http<PageData<WarnRule>>({ url: `${BASE}/warn/rule/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.ruleDetail(id),
        () => http<WarnRule>({ url: `${BASE}/warn/rule/${id}`, method: 'get' })
      ),
    create: (cmd: RuleCmd) =>
      via(
        () => demo.ruleCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/rule/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: RuleCmd) =>
      via(
        () => demo.ruleUpdate(id, cmd),
        () => http({ url: `${BASE}/warn/rule/${id}/update`, method: 'post', data: cmd })
      ),
    status: (id: string, status: RuleStatus) =>
      via(
        () => demo.ruleStatus(id, status),
        () => http({ url: `${BASE}/warn/rule/${id}/status`, method: 'post', data: { status } })
      ),
    testRun: (id: string) =>
      via(
        () => demo.ruleTestRun(id),
        () => http<RuleTestResult>({ url: `${BASE}/warn/rule/${id}/test-run`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.ruleRemove(id),
        () => http({ url: `${BASE}/warn/rule/${id}/remove`, method: 'post' })
      )
  }
};

export default warnCoreApi;
