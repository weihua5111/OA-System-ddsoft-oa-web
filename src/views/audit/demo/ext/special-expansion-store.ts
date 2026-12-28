/**
 * 20261227：专项审计 2.0 演示内存库（46 类专项共享，按类型键隔离）。
 * - 种子来自 special-catalog.ts（special-data-a…e.ts 的静态数据）；
 * - 项目台账、问题清单、程序执行状态、评价指标在模块级 reactive 单例中维护，刷新页面复位；
 * - 所有写操作做前置校验与状态机阻断，非法流转直接 throw（由 api 的 via/local 转为 reject）；
 * - 不修改、不删除任何既有演示种子 ID 与跨模块引用（既有 8 个专项页仍使用各自原有内存库）。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import { SPECIAL_TYPES, getSpecialType } from './special-catalog';
import {
  type SpecialCategoryStat,
  type SpecialFindingRow,
  type SpecialOverview,
  type SpecialProjectRow,
  type SpecialTrendRow,
  type SpecialTypeStats,
  metricsAggregateTrend,
  metricsAllFindings,
  metricsAllProjects,
  metricsCategoryStats,
  metricsFindingStatusStats,
  metricsOverview,
  metricsSeverityStats,
  metricsTypeStats,
  registerSpecialMetricsSource,
  seedSpecialPrograms
} from './special-metrics';
import {
  SPECIAL_FINDING_NEXT,
  SPECIAL_PROJECT_NEXT,
  type SpecialFinding,
  type SpecialFindingCmd,
  type SpecialFindingStatus,
  type SpecialIndicatorDef,
  type SpecialProgramState,
  type SpecialProject,
  type SpecialProjectCmd,
  type SpecialProjectPatch,
  type SpecialProjectStatus,
  type SpecialTypeDef,
  specialScoreGrade
} from './special-expansion-types';

// 20261227 L4：聚合口径全部收口到 special-metrics.ts；以下类型从 metrics 再导出，
// 保持 center.vue / api 等既有 `import type { SpecialOverview } from './special-expansion-store'` 不变。
export type {
  SpecialCategoryStat,
  SpecialFindingRow,
  SpecialOverview,
  SpecialProjectRow,
  SpecialTrendRow,
  SpecialTypeStats
} from './special-metrics';

export interface TypeRuntimeState {
  projects: SpecialProject[];
  findings: SpecialFinding[];
  programs: Record<string, SpecialProgramState>;
  indicators: SpecialIndicatorDef[];
}

const EXECUTORS = ['陈伟华', '林晓峰', '周若彤', '黄志强', '苏敏', '何嘉怡'];

const state = reactive<Record<string, TypeRuntimeState>>({});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function buildTypeState(def: SpecialTypeDef): TypeRuntimeState {
  return {
    projects: clone(def.projects),
    findings: clone(def.findings),
    programs: seedSpecialPrograms(def),
    indicators: clone(def.indicators)
  };
}

function ensureState(): Record<string, TypeRuntimeState> {
  if (Object.keys(state).length) return state;
  for (const def of SPECIAL_TYPES) state[def.key] = buildTypeState(def);
  return state;
}

/** 复位为种子（不删除任何静态定义，仅重置内存态） */
export function resetSpecialExpansionDemo(): void {
  for (const def of SPECIAL_TYPES) state[def.key] = buildTypeState(def);
}

function needType(typeKey: string): { def: SpecialTypeDef; bucket: TypeRuntimeState } {
  const def = getSpecialType(typeKey);
  if (!def) throw new Error(`未知专项类型：${typeKey}`);
  const all = ensureState();
  if (!all[typeKey]) all[typeKey] = buildTypeState(def);
  return { def, bucket: all[typeKey] };
}

function nextCode(prefix: string, existing: string[]): string {
  const year = dayjs().format('YYYY');
  const head = `${prefix}-${year}-`;
  const max = existing.reduce((m, c) => {
    if (!c.startsWith(head)) return m;
    const n = Number(c.slice(head.length));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `${head}${String(max + 1).padStart(3, '0')}`;
}

// ---------------- 项目台账 ----------------

export function spListProjects(typeKey: string): SpecialProject[] {
  return needType(typeKey).bucket.projects.slice();
}

export function spGetProject(typeKey: string, id: string): SpecialProject {
  const { bucket } = needType(typeKey);
  const hit = bucket.projects.find(p => p.id === id);
  if (!hit) throw new Error('专项项目不存在或已删除');
  return hit;
}

export function spCreateProject(typeKey: string, cmd: SpecialProjectCmd): SpecialProject {
  const { bucket } = needType(typeKey);
  const name = (cmd.name || '').trim();
  const org = (cmd.org || '').trim();
  const leader = (cmd.leader || '').trim();
  const period = (cmd.period || '').trim();
  if (!name || !org || !leader || !period) throw new Error('项目名称、被审计单位、审计组长、审计期间均为必填');
  if (!cmd.planEnd) throw new Error('计划完成日期不能为空');
  if (!(Number(cmd.teamSize) >= 1)) throw new Error('审计组人数至少为 1 人');
  const code =
    (cmd.code || '').trim() ||
    nextCode(
      'ZX',
      bucket.projects.map(p => p.code)
    );
  if (bucket.projects.some(p => p.code === code)) throw new Error(`项目编号已存在：${code}`);
  const row: SpecialProject = {
    id: `sp-${typeKey.replace(/[^a-zA-Z0-9]+/g, '-')}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`,
    code,
    name,
    org,
    leader,
    period,
    status: 'PLANNED',
    progress: 0,
    riskLevel: cmd.riskLevel || 'MID',
    findings: 0,
    amountWan: 0,
    rectRate: 0,
    planEnd: cmd.planEnd,
    teamSize: Math.round(Number(cmd.teamSize) || 1),
    scope: (cmd.scope || '').trim()
  };
  bucket.projects.unshift(row);
  return row;
}

function requireText(v: string | undefined, emptyMsg: string): string | undefined {
  if (v === undefined) return undefined;
  const t = v.trim();
  if (!t) throw new Error(emptyMsg);
  return t;
}

function percent100(v: number | undefined, rangeMsg: string): number | undefined {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(rangeMsg);
  return Math.round(n);
}

export function spUpdateProject(typeKey: string, id: string, patch: SpecialProjectPatch): SpecialProject {
  const p = spGetProject(typeKey, id);
  if (p.status === 'CLOSED') throw new Error('已归档项目为只读，不允许编辑');
  const name = requireText(patch.name, '项目名称不能为空');
  const org = requireText(patch.org, '被审计单位不能为空');
  const leader = requireText(patch.leader, '审计组长不能为空');
  if (patch.teamSize !== undefined && !(Number(patch.teamSize) >= 1)) throw new Error('审计组人数至少为 1 人');
  const progress = percent100(patch.progress, '审计进度须在 0–100 之间');
  const rectRate = percent100(patch.rectRate, '整改率须在 0–100 之间');
  if (name !== undefined) p.name = name;
  if (org !== undefined) p.org = org;
  if (leader !== undefined) p.leader = leader;
  if (progress !== undefined) p.progress = progress;
  if (rectRate !== undefined) p.rectRate = rectRate;
  if (patch.period !== undefined) p.period = patch.period;
  if (patch.riskLevel !== undefined) p.riskLevel = patch.riskLevel;
  if (patch.planEnd !== undefined) p.planEnd = patch.planEnd;
  if (patch.teamSize !== undefined) p.teamSize = Math.round(Number(patch.teamSize));
  if (patch.scope !== undefined) p.scope = patch.scope.trim();
  return p;
}

export function spTransitionProject(typeKey: string, id: string, next: SpecialProjectStatus): SpecialProject {
  const p = spGetProject(typeKey, id);
  const allowed = SPECIAL_PROJECT_NEXT[p.status].some(a => a.value === next);
  if (!allowed) throw new Error(`项目状态流转非法：${p.status} → ${next}`);
  p.status = next;
  if (next === 'ONGOING' && p.progress === 0) p.progress = 10;
  if (next === 'REPORTING' && p.progress < 80) p.progress = 80;
  if (next === 'RECTIFYING' && p.progress < 90) p.progress = 90;
  if (next === 'CLOSED') {
    p.progress = 100;
    p.rectRate = 100;
  }
  return p;
}

export function spRemoveProject(typeKey: string, id: string): void {
  const { bucket } = needType(typeKey);
  const idx = bucket.projects.findIndex(p => p.id === id);
  if (idx < 0) throw new Error('专项项目不存在或已删除');
  if (bucket.projects[idx].status === 'CLOSED') throw new Error('已归档项目不允许删除');
  bucket.projects.splice(idx, 1);
}

// ---------------- 问题清单 ----------------

export function spListFindings(typeKey: string): SpecialFinding[] {
  return needType(typeKey).bucket.findings.slice();
}

export function spCreateFinding(typeKey: string, cmd: SpecialFindingCmd): SpecialFinding {
  const { bucket } = needType(typeKey);
  const title = (cmd.title || '').trim();
  const basis = (cmd.basis || '').trim();
  const owner = (cmd.owner || '').trim();
  if (!title || !basis || !owner) throw new Error('问题描述、定性依据、责任单位均为必填');
  if (!cmd.projectId) throw new Error('请选择所属专项项目');
  const project = bucket.projects.find(p => p.id === cmd.projectId);
  if (!project) throw new Error('所属专项项目不存在');
  if (!cmd.dueDate) throw new Error('整改期限不能为空');
  if (Number(cmd.amountWan) < 0 || !Number.isFinite(Number(cmd.amountWan))) throw new Error('涉及金额不能为负数');
  const row: SpecialFinding = {
    id: `sf-${typeKey.replace(/[^a-zA-Z0-9]+/g, '-')}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`,
    code: nextCode(
      'WT',
      bucket.findings.map(f => f.code)
    ),
    projectId: project.id,
    projectName: project.name,
    title,
    basis,
    amountWan: Math.round(Number(cmd.amountWan) * 100) / 100,
    severity: cmd.severity || 'MID',
    owner,
    dueDate: cmd.dueDate,
    status: 'OPEN'
  };
  bucket.findings.unshift(row);
  project.findings += 1;
  project.amountWan = Math.round((project.amountWan + row.amountWan) * 100) / 100;
  return row;
}

export function spUpdateFinding(
  typeKey: string,
  id: string,
  patch: Partial<SpecialFindingCmd> & { status?: SpecialFindingStatus }
): SpecialFinding {
  const { bucket } = needType(typeKey);
  const f = bucket.findings.find(x => x.id === id);
  if (!f) throw new Error('问题记录不存在或已删除');
  if (f.status === 'CLOSED') throw new Error('已闭环问题为只读，不允许编辑');
  if (patch.title !== undefined) {
    if (!patch.title.trim()) throw new Error('问题描述不能为空');
    f.title = patch.title.trim();
  }
  if (patch.basis !== undefined) {
    if (!patch.basis.trim()) throw new Error('定性依据不能为空');
    f.basis = patch.basis.trim();
  }
  if (patch.owner !== undefined) {
    if (!patch.owner.trim()) throw new Error('责任单位不能为空');
    f.owner = patch.owner.trim();
  }
  if (patch.amountWan !== undefined) {
    const v = Number(patch.amountWan);
    if (!Number.isFinite(v) || v < 0) throw new Error('涉及金额不能为负数');
    f.amountWan = Math.round(v * 100) / 100;
  }
  if (patch.severity !== undefined) f.severity = patch.severity;
  if (patch.dueDate !== undefined) {
    if (!patch.dueDate) throw new Error('整改期限不能为空');
    f.dueDate = patch.dueDate;
  }
  return f;
}

export function spTransitionFinding(typeKey: string, id: string, next: SpecialFindingStatus): SpecialFinding {
  const { bucket } = needType(typeKey);
  const f = bucket.findings.find(x => x.id === id);
  if (!f) throw new Error('问题记录不存在或已删除');
  const allowed = SPECIAL_FINDING_NEXT[f.status].some(a => a.value === next);
  if (!allowed) throw new Error(`问题整改流转非法：${f.status} → ${next}`);
  f.status = next;
  return f;
}

export function spRemoveFinding(typeKey: string, id: string): void {
  const { bucket } = needType(typeKey);
  const idx = bucket.findings.findIndex(f => f.id === id);
  if (idx < 0) throw new Error('问题记录不存在或已删除');
  const f = bucket.findings[idx];
  if (f.status === 'CLOSED') throw new Error('已闭环问题不允许删除');
  bucket.findings.splice(idx, 1);
  const p = bucket.projects.find(x => x.id === f.projectId);
  if (p) {
    p.findings = Math.max(0, p.findings - 1);
    p.amountWan = Math.max(0, Math.round((p.amountWan - f.amountWan) * 100) / 100);
  }
}

// ---------------- 审计程序执行 ----------------

export function spGetProgramStates(typeKey: string): Record<string, SpecialProgramState> {
  return needType(typeKey).bucket.programs;
}

export function spUpdateProgram(
  typeKey: string,
  code: string,
  patch: Partial<SpecialProgramState>
): SpecialProgramState {
  const { def, bucket } = needType(typeKey);
  if (!def.programs.some(p => p.code === code)) throw new Error(`审计程序不存在：${code}`);
  const cur = bucket.programs[code];
  if (patch.status !== undefined) {
    if (!['NOT_STARTED', 'IN_PROGRESS', 'DONE', 'EXCEPTION'].includes(patch.status)) throw new Error('程序状态非法');
    cur.status = patch.status;
    if (cur.status !== 'NOT_STARTED' && !cur.executor.trim()) cur.executor = EXECUTORS[0];
    if (cur.status === 'NOT_STARTED') {
      cur.executor = '';
      cur.conclusion = '';
      cur.evidenceCount = 0;
    }
  }
  if (patch.executor !== undefined) cur.executor = patch.executor.trim();
  if (patch.conclusion !== undefined) cur.conclusion = patch.conclusion.trim();
  if (patch.evidenceCount !== undefined) {
    const v = Number(patch.evidenceCount);
    if (!Number.isFinite(v) || v < 0) throw new Error('证据数量不能为负数');
    cur.evidenceCount = Math.round(v);
  }
  if (cur.status === 'DONE' && cur.evidenceCount < 1) throw new Error('程序标记完成前至少需归档 1 份审计证据');
  if ((cur.status === 'EXCEPTION' || cur.status === 'DONE') && !cur.conclusion)
    throw new Error('请填写审计程序执行结论');
  return cur;
}

// ---------------- 评价指标 ----------------

export function spGetIndicators(typeKey: string): SpecialIndicatorDef[] {
  return needType(typeKey).bucket.indicators.slice();
}

export function spUpdateIndicator(
  typeKey: string,
  code: string,
  patch: { actual?: string; score?: number }
): SpecialIndicatorDef {
  const { bucket } = needType(typeKey);
  const ind = bucket.indicators.find(i => i.code === code);
  if (!ind) throw new Error(`评价指标不存在：${code}`);
  if (patch.actual !== undefined) ind.actual = String(patch.actual).trim();
  if (patch.score !== undefined) {
    const v = Number(patch.score);
    if (!Number.isFinite(v) || v < 0 || v > 100) throw new Error('指标得分须在 0–100 之间');
    ind.score = Math.round(v * 10) / 10;
    ind.level = specialScoreGrade(ind.score);
  }
  return ind;
}

// ---------------- 汇总裁剪（20261227 L4：全部委托 special-metrics 唯一口径源） ----------------
// 以下函数保留既有导出名与返回类型（special-expansion-api.ts 与中心页 / 工作台按旧名调用），
// 实现仅做转发；口径定义、两套金额、状态守恒与不变量校验统一在 special-metrics.ts。

export function spTypeStats(typeKey: string): SpecialTypeStats {
  return metricsTypeStats(typeKey);
}

export function spOverview(): SpecialOverview {
  return metricsOverview();
}

export function spAllProjects(): SpecialProjectRow[] {
  return metricsAllProjects();
}

export function spAllFindings(): SpecialFindingRow[] {
  return metricsAllFindings();
}

export function spCategoryStats(): SpecialCategoryStat[] {
  return metricsCategoryStats();
}

export function spAggregateTrend(): SpecialTrendRow[] {
  return metricsAggregateTrend();
}

/** 风险等级分布（按问题严重度） */
export function spSeverityStats(): ReturnType<typeof metricsSeverityStats> {
  return metricsSeverityStats();
}

/** 问题整改状态分布 */
export function spFindingStatusStats(): ReturnType<typeof metricsFindingStatusStats> {
  return metricsFindingStatusStats();
}

// 向 metrics 注册运行态 bucket 数据源（metrics 不反向依赖 store，避免循环引用）。
registerSpecialMetricsSource(() => {
  const all = ensureState();
  return SPECIAL_TYPES.map(def => ({
    key: def.key,
    name: def.name,
    category: def.category,
    def,
    bucket: all[def.key]
  }));
});
