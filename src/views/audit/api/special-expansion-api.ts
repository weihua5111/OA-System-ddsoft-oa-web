/**
 * 20261227：专项审计 2.0 数据出口（46 类专项的台账 / 问题 / 程序 / 指标 / 汇总）。
 * 演示态走 ../demo/ext/special-expansion-store 内存库；后台态按 /audit/v1/special/expand/** 约定预留，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as store from '../demo/ext/special-expansion-store';
import type {
  SpecialFinding,
  SpecialFindingCmd,
  SpecialFindingStatus,
  SpecialIndicatorDef,
  SpecialProgramState,
  SpecialProject,
  SpecialProjectCmd,
  SpecialProjectPatch,
  SpecialProjectStatus
} from '../demo/ext/special-expansion-types';

registerNumericKeys([
  'amountWan',
  'rectRate',
  'progress',
  'teamSize',
  'hits',
  'weight',
  'score',
  'findings',
  'programsTotal',
  'programsDone',
  'programRate',
  'overallScore',
  'avgScore',
  'highRisk',
  'highRiskProjects',
  'openFindings',
  'rectRate',
  'evidenceCount'
]);

const enc = (typeKey: string): string => encodeURIComponent(typeKey);

export const specialExpansionApi = {
  overview: () =>
    via(
      () => store.spOverview(),
      () => http<ReturnType<typeof store.spOverview>>({ url: `${BASE}/special/expand/overview`, method: 'get' })
    ),
  categoryStats: () =>
    via(
      () => store.spCategoryStats(),
      () =>
        http<ReturnType<typeof store.spCategoryStats>>({ url: `${BASE}/special/expand/category-stats`, method: 'get' })
    ),
  aggregateTrend: () =>
    via(
      () => store.spAggregateTrend(),
      () => http<ReturnType<typeof store.spAggregateTrend>>({ url: `${BASE}/special/expand/trend`, method: 'get' })
    ),
  severityStats: () =>
    via(
      () => store.spSeverityStats(),
      () =>
        http<ReturnType<typeof store.spSeverityStats>>({ url: `${BASE}/special/expand/severity-stats`, method: 'get' })
    ),
  findingStatusStats: () =>
    via(
      () => store.spFindingStatusStats(),
      () =>
        http<ReturnType<typeof store.spFindingStatusStats>>({
          url: `${BASE}/special/expand/finding-status-stats`,
          method: 'get'
        })
    ),
  allProjects: () =>
    via(
      () => store.spAllProjects(),
      () => http<ReturnType<typeof store.spAllProjects>>({ url: `${BASE}/special/expand/projects`, method: 'get' })
    ),
  allFindings: () =>
    via(
      () => store.spAllFindings(),
      () => http<ReturnType<typeof store.spAllFindings>>({ url: `${BASE}/special/expand/findings`, method: 'get' })
    ),
  typeStats: (typeKey: string) =>
    via(
      () => store.spTypeStats(typeKey),
      () =>
        http<ReturnType<typeof store.spTypeStats>>({
          url: `${BASE}/special/expand/${enc(typeKey)}/stats`,
          method: 'get'
        })
    ),
  resetDemo: (): void => {
    store.resetSpecialExpansionDemo();
  },
  projects: {
    list: (typeKey: string) =>
      via(
        () => store.spListProjects(typeKey),
        () => http<SpecialProject[]>({ url: `${BASE}/special/expand/${enc(typeKey)}/projects`, method: 'get' })
      ),
    detail: (typeKey: string, id: string) =>
      via(
        () => store.spGetProject(typeKey, id),
        () =>
          http<SpecialProject>({
            url: `${BASE}/special/expand/${enc(typeKey)}/projects/${encodeURIComponent(id)}`,
            method: 'get'
          })
      ),
    create: (typeKey: string, cmd: SpecialProjectCmd) =>
      via(
        () => store.spCreateProject(typeKey, cmd),
        () =>
          http<SpecialProject>({
            url: `${BASE}/special/expand/${enc(typeKey)}/projects/create`,
            method: 'post',
            data: cmd
          })
      ),
    update: (typeKey: string, id: string, patch: SpecialProjectPatch) =>
      via(
        () => store.spUpdateProject(typeKey, id, patch),
        () =>
          http<SpecialProject>({
            url: `${BASE}/special/expand/${enc(typeKey)}/projects/${encodeURIComponent(id)}/update`,
            method: 'post',
            data: patch
          })
      ),
    transition: (typeKey: string, id: string, status: SpecialProjectStatus) =>
      via(
        () => store.spTransitionProject(typeKey, id, status),
        () =>
          http<SpecialProject>({
            url: `${BASE}/special/expand/${enc(typeKey)}/projects/${encodeURIComponent(id)}/status`,
            method: 'post',
            data: { status }
          })
      ),
    remove: (typeKey: string, id: string) =>
      via(
        () => store.spRemoveProject(typeKey, id),
        () =>
          http<unknown>({
            url: `${BASE}/special/expand/${enc(typeKey)}/projects/${encodeURIComponent(id)}/remove`,
            method: 'post'
          })
      )
  },
  findings: {
    list: (typeKey: string) =>
      via(
        () => store.spListFindings(typeKey),
        () => http<SpecialFinding[]>({ url: `${BASE}/special/expand/${enc(typeKey)}/findings`, method: 'get' })
      ),
    create: (typeKey: string, cmd: SpecialFindingCmd) =>
      via(
        () => store.spCreateFinding(typeKey, cmd),
        () =>
          http<SpecialFinding>({
            url: `${BASE}/special/expand/${enc(typeKey)}/findings/create`,
            method: 'post',
            data: cmd
          })
      ),
    update: (typeKey: string, id: string, patch: Partial<SpecialFindingCmd>) =>
      via(
        () => store.spUpdateFinding(typeKey, id, patch),
        () =>
          http<SpecialFinding>({
            url: `${BASE}/special/expand/${enc(typeKey)}/findings/${encodeURIComponent(id)}/update`,
            method: 'post',
            data: patch
          })
      ),
    transition: (typeKey: string, id: string, status: SpecialFindingStatus) =>
      via(
        () => store.spTransitionFinding(typeKey, id, status),
        () =>
          http<SpecialFinding>({
            url: `${BASE}/special/expand/${enc(typeKey)}/findings/${encodeURIComponent(id)}/status`,
            method: 'post',
            data: { status }
          })
      ),
    remove: (typeKey: string, id: string) =>
      via(
        () => store.spRemoveFinding(typeKey, id),
        () =>
          http<unknown>({
            url: `${BASE}/special/expand/${enc(typeKey)}/findings/${encodeURIComponent(id)}/remove`,
            method: 'post'
          })
      )
  },
  programs: {
    states: (typeKey: string) =>
      via(
        () => store.spGetProgramStates(typeKey),
        () =>
          http<Record<string, SpecialProgramState>>({
            url: `${BASE}/special/expand/${enc(typeKey)}/programs`,
            method: 'get'
          })
      ),
    update: (typeKey: string, code: string, patch: Partial<SpecialProgramState>) =>
      via(
        () => store.spUpdateProgram(typeKey, code, patch),
        () =>
          http<SpecialProgramState>({
            url: `${BASE}/special/expand/${enc(typeKey)}/programs/${encodeURIComponent(code)}/update`,
            method: 'post',
            data: patch
          })
      )
  },
  indicators: {
    list: (typeKey: string) =>
      via(
        () => store.spGetIndicators(typeKey),
        () => http<SpecialIndicatorDef[]>({ url: `${BASE}/special/expand/${enc(typeKey)}/indicators`, method: 'get' })
      ),
    update: (typeKey: string, code: string, patch: { actual?: string; score?: number }) =>
      via(
        () => store.spUpdateIndicator(typeKey, code, patch),
        () =>
          http<SpecialIndicatorDef>({
            url: `${BASE}/special/expand/${enc(typeKey)}/indicators/${encodeURIComponent(code)}/update`,
            method: 'post',
            data: patch
          })
      )
  }
};
