/**
 * 20261225-chenweihua：内控审计演示数据内存库（reactive）。
 * 数据源：./demo-data.json（超大型中央企业口径：7 维度 / 39 个二级 / 110 个三级分类，后端种子迁移后续按本文件同步）。
 * 口径与后端应用服务保持一致：风险分值 = 可能性 × 影响，等级阈值走 constants.calcLevel；
 * 演示模式下的新增/编辑/评估/发布都会实时改写本内存库，并写入操作留痕；刷新页面或 resetAuditDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import {
  CONTROL_MODE_MAP,
  CONTROL_STATUS_MAP,
  DIMENSION_MAP,
  EFFECTIVENESS_MAP,
  RCM_STATUS_MAP,
  RISK_LEVEL_MAP,
  RISK_STATUS_MAP,
  calcLevel,
  calcScore
} from '../constants';
import type {
  AuditOperationLog,
  Control,
  ControlCmd,
  ControlQuery,
  DashboardOverview,
  HeatmapCell,
  NameValue,
  PageData,
  Rcm,
  RcmCmd,
  RcmCoverage,
  RcmDetail,
  RcmItem,
  RcmItemCmd,
  RcmQuery,
  RcmVersion,
  Risk,
  RiskAssessCmd,
  RiskAssessment,
  RiskBrief,
  RiskCategory,
  RiskCategoryCmd,
  RiskCategoryNode,
  RiskCmd,
  RiskDetail,
  RiskDimension,
  RiskQuery
} from '../types';
import seed from './demo-data.json';
// 20261225-chenweihua：W26 标准库 / W1 后半各演示内存库复位钩子（各模块互不引用本文件，静态引入无循环依赖）。
import { resetStdDemo } from './std';
import { resetProcessSodDemo } from './process-sod';
import { resetCsaTestDemo } from './csa-test';
import { resetDefEvalExtDemo } from './def-eval-ext';
import { resetControlDashboardDemo } from './control-dashboard';

interface SeedShape {
  categories: Array<Record<string, any>>;
  risks: Array<Record<string, any>>;
  controls: Array<Record<string, any>>;
  rcms: Array<Record<string, any>>;
  rcmItems: Array<Record<string, any>>;
  assessments: Array<Record<string, any>>;
  logs: Array<Record<string, any>>;
}

const SRC = seed as unknown as SeedShape;

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

export const state = reactive({
  categories: [] as RiskCategory[],
  risks: [] as Risk[],
  controls: [] as Control[],
  rcms: [] as Rcm[],
  rcmItems: [] as RcmItem[],
  versions: [] as RcmVersion[],
  assessments: [] as RiskAssessment[],
  logs: [] as AuditOperationLog[]
});

// ---------------- 播种 / 复位 ----------------

function computeCategoryMeta(list: RiskCategory[]): void {
  const map = new Map(list.map(c => [c.id, c]));
  const walk = (c: RiskCategory): void => {
    if (c.parentId === '0') {
      c.path = `/${c.id}`;
      c.level = 1;
    } else {
      const p = map.get(c.parentId);
      c.path = p ? `${p.path}/${c.id}` : `/${c.id}`;
      c.level = p ? p.level + 1 : 1;
    }
  };
  // 先算父再算子：按 parentId 链深度迭代
  const done = new Set<string>();
  const visit = (c: RiskCategory): void => {
    if (done.has(c.id)) return;
    if (c.parentId !== '0' && map.has(c.parentId)) visit(map.get(c.parentId)!);
    walk(c);
    done.add(c.id);
  };
  list.forEach(visit);
}

export function resetAuditDemo(): void {
  // 20261225-chenweihua：W26 + W1 后半演示内存库同步复位（各自模块自行重新播种 JSON 种子）。
  resetStdDemo();
  resetProcessSodDemo();
  resetCsaTestDemo();
  resetDefEvalExtDemo();
  resetControlDashboardDemo();
  // 20261225-chenweihua：演示 JSON 中分类省略 status 字段，播种时统一补 ENABLE，避免页面误显「停用」
  state.categories = SRC.categories.map(c => ({ ...c, status: c.status || 'ENABLE' })) as RiskCategory[];
  computeCategoryMeta(state.categories);

  const catMap = new Map(state.categories.map(c => [c.id, c]));
  state.risks = SRC.risks.map(r => {
    const cat = catMap.get(r.categoryId);
    const iS = calcScore(r.iL, r.iI);
    const rS = calcScore(r.rL, r.rI);
    return {
      id: r.id,
      orgName: r.orgName || '集团总部',
      code: r.code,
      name: r.name,
      categoryId: r.categoryId,
      categoryName: cat?.name || '',
      dimension: cat?.dimension || 'OPERATION',
      description: r.description || `「${r.name}」相关风险。主要成因：${r.cause}；可能后果：${r.consequence}。`,
      cause: r.cause,
      consequence: r.consequence,
      impactObject: r.impactObject,
      inherentLikelihood: r.iL,
      inherentImpact: r.iI,
      inherentScore: iS,
      residualLikelihood: r.rL,
      residualImpact: r.rI,
      residualScore: r.rS ?? rS,
      riskLevel: calcLevel(rS),
      strategy: r.strategy,
      status: r.status,
      isKey: r.isKey,
      ownerName: r.ownerName,
      sourceType: r.status === 'DRAFT' ? 'MANUAL' : 'ANNUAL_ASSESS',
      reviewCycle: r.cycle,
      nextReviewAt: r.nextReviewAt,
      lastAssessAt: null
    } as Risk;
  });

  state.controls = SRC.controls.map(c => ({
    id: c.id,
    orgName: c.orgName || '集团总部',
    code: c.code,
    name: c.name,
    objective: c.objective,
    description: c.description,
    controlType: c.controlType,
    controlMode: c.controlMode,
    frequency: c.frequency,
    ownerName: c.ownerName,
    systemName: c.systemName || '',
    isKey: c.isKey,
    designEffectiveness: c.designEffectiveness,
    operatingEffectiveness: c.operatingEffectiveness,
    status: c.status,
    lastTestAt: c.lastTestAt || null,
    nextTestAt: c.lastTestAt ? dayjs(c.lastTestAt).add(6, 'month').format('YYYY-MM-DD') : null,
    remark: c.status === 'INVALID' ? '已由 ERP 系统控制替代，2026-04 起停用' : null
  })) as Control[];

  state.rcms = SRC.rcms.map(r => ({
    id: r.id,
    orgId: r.orgId,
    orgName: r.orgName,
    rcmYear: r.rcmYear,
    name: r.name,
    status: r.status,
    versionNo: r.versionNo,
    itemCount: 0,
    riskCount: 0,
    publishedAt: r.publishedAt || null,
    publishedBy: r.publishedBy || null,
    remark: r.remark || null
  })) as Rcm[];

  state.rcmItems = SRC.rcmItems.map(it => buildItem({ ...it } as RcmItemCmd & { id: string }));
  // 2025 归档口径：复制 2026 已发布矩阵的前 96 条作为历史留存
  const y2026 = state.rcmItems.filter(i => i.rcmId === 'rcm-2026').slice(0, 96);
  y2026.forEach((it, idx) => {
    state.rcmItems.push({ ...it, id: `item-${101 + idx}`, rcmId: 'rcm-2025', sort: idx + 1 });
  });
  recountRcms();

  state.assessments = SRC.assessments.map(a => {
    const r = state.risks.find(x => x.id === a.riskId)!;
    return {
      id: a.id,
      riskId: a.riskId,
      riskCode: r.code,
      riskName: r.name,
      assessPeriod: a.assessPeriod,
      assessor: 'admin',
      assessorName: '系统管理员',
      likelihood: r.inherentLikelihood,
      impact: r.inherentImpact,
      inherentScore: r.inherentScore,
      residualLikelihood: r.residualLikelihood,
      residualImpact: r.residualImpact,
      residualScore: r.residualScore,
      riskLevel: r.riskLevel,
      conclusion: a.conclusion,
      suggestion: a.suggestion,
      assessedAt: a.assessedAt,
      snapshotJson: JSON.stringify({
        assessPeriod: a.assessPeriod,
        inherentScore: r.inherentScore,
        residualScore: r.residualScore,
        riskLevel: r.riskLevel
      })
    } as RiskAssessment;
  });

  const cnt2026 = state.rcmItems.filter(i => i.rcmId === 'rcm-2026').length;
  const cnt2025 = state.rcmItems.filter(i => i.rcmId === 'rcm-2025').length;
  state.versions = [
    {
      id: 'ver-rcm-2026-1',
      rcmId: 'rcm-2026',
      versionNo: 1,
      itemCount: cnt2026,
      publishedBy: 'admin',
      publishedAt: '2026-01-15 10:00:00',
      snapshotJson: '{}'
    },
    {
      id: 'ver-rcm-2025-1',
      rcmId: 'rcm-2025',
      versionNo: 1,
      itemCount: cnt2025,
      publishedBy: 'admin',
      publishedAt: '2025-02-10 09:30:00',
      snapshotJson: '{}'
    }
  ];

  state.logs = SRC.logs.map((l, i) => ({
    id: `log-demo-${String(i + 1).padStart(2, '0')}`,
    module: l.module,
    action: l.action,
    bizId: null,
    bizCode: l.bizCode,
    summary: l.summary,
    operator: l.operator,
    operatorName: l.operator === 'admin' ? '系统管理员' : l.operator,
    createdAt: l.createdAt
  })) as AuditOperationLog[];
}

resetAuditDemo();

// ---------------- 通用工具 ----------------

// eslint-disable-next-line max-params -- 留痕调用点遍布全文件，保持 (模块,动作,业务码,摘要,业务ID) 的直读签名
function log(module: string, action: string, bizCode: string | undefined, summary: string, bizId?: string): void {
  state.logs.unshift({
    id: uid('log'),
    module,
    action,
    bizId: bizId || null,
    bizCode: bizCode || '',
    summary,
    operator: 'admin',
    operatorName: '系统管理员',
    createdAt: now()
  });
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function nextCode(prefix: string, year: string, codes: string[]): string {
  const head = `${prefix}-${year}-`;
  let max = 0;
  codes.forEach(c => {
    if (c && c.startsWith(head)) {
      const n = Number(c.slice(head.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  });
  return `${head}${String(max + 1).padStart(4, '0')}`;
}

// ---------------- 风险分类 ----------------

function descendantsOf(categoryId: string): Set<string> {
  const ids = new Set<string>([categoryId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of state.categories) {
      if (!ids.has(c.id) && ids.has(c.parentId)) {
        ids.add(c.id);
        changed = true;
      }
    }
  }
  return ids;
}

export function categoryTree(): RiskCategoryNode[] {
  const nodes = new Map<string, RiskCategoryNode>();
  state.categories.forEach(c => {
    nodes.set(c.id, {
      ...c,
      dimensionName: DIMENSION_MAP[c.dimension] || c.dimension,
      riskCount: state.risks.filter(r => r.categoryId === c.id && r.status !== 'CANCELLED').length,
      children: []
    });
  });
  const roots: RiskCategoryNode[] = [];
  nodes.forEach(n => {
    if (n.parentId === '0') roots.push(n);
    else nodes.get(n.parentId)?.children.push(n);
  });
  const sortRec = (arr: RiskCategoryNode[]): void => {
    arr.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    arr.forEach(n => {
      sortRec(n.children);
      // 风险数按子树汇总
      n.riskCount += n.children.reduce((s, c) => s + c.riskCount, 0);
    });
  };
  sortRec(roots);
  return roots;
}

export function createCategory(cmd: RiskCategoryCmd): RiskCategory {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CAT-400 分类名称不能为空');
  const parentId = cmd.parentId || '0';
  const parent = state.categories.find(c => c.id === parentId);
  if (parentId !== '0' && !parent) throw new Error('AUD-CAT-404 父分类不存在');
  if (parent && parent.level >= 3) throw new Error('AUD-CAT-422 分类层级最多 3 级');
  if (state.categories.some(c => c.parentId === parentId && c.name === name)) {
    throw new Error('AUD-CAT-409 同一父分类下已存在同名分类');
  }
  const dimension: RiskDimension = parent
    ? parent.dimension
    : (cmd.dimension as RiskDimension | undefined) || 'OPERATION';
  const id = uid('cat');
  const c = state.categories.filter(x => x.parentId === parentId).length;
  const item: RiskCategory = {
    id,
    code: cmd.code?.trim() || `RC-${String(state.categories.length + 1).padStart(2, '0')}`,
    name,
    dimension,
    parentId,
    path: '',
    level: parent ? parent.level + 1 : 1,
    sort: cmd.sort ?? c + 1,
    status: 'ENABLE',
    remark: cmd.remark || ''
  };
  state.categories.push(item);
  computeCategoryMeta(state.categories);
  log('CATEGORY', 'CREATE', item.code, `新增风险分类：${item.name}`);
  return item;
}

export function updateCategory(id: string, cmd: RiskCategoryCmd): void {
  const c = state.categories.find(x => x.id === id);
  if (!c) throw new Error('AUD-CAT-404 分类不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CAT-400 分类名称不能为空');
  if (state.categories.some(x => x.id !== id && x.parentId === c.parentId && x.name === name)) {
    throw new Error('AUD-CAT-409 同一父分类下已存在同名分类');
  }
  c.name = name;
  if (cmd.sort !== undefined && cmd.sort !== null) c.sort = cmd.sort;
  if (cmd.remark !== undefined) c.remark = cmd.remark;
  if (cmd.code && cmd.code.trim()) c.code = cmd.code.trim();
  log('CATEGORY', 'UPDATE', c.code, `修改风险分类：${c.name}`);
}

export function changeCategoryStatus(id: string, status: string): void {
  const c = state.categories.find(x => x.id === id);
  if (!c) throw new Error('AUD-CAT-404 分类不存在');
  c.status = status === 'DISABLE' ? 'DISABLE' : 'ENABLE';
  log('CATEGORY', 'STATUS', c.code, `分类「${c.name}」状态调整为${c.status === 'ENABLE' ? '启用' : '停用'}`);
}

export function moveCategory(id: string, parentId: string): void {
  const c = state.categories.find(x => x.id === id);
  if (!c) throw new Error('AUD-CAT-404 分类不存在');
  if (id === parentId || descendantsOf(id).has(parentId)) throw new Error('AUD-CAT-422 不能移动到自身或子孙分类下');
  const parent = parentId === '0' ? null : state.categories.find(x => x.id === parentId);
  if (parentId !== '0' && !parent) throw new Error('AUD-CAT-404 父分类不存在');
  c.parentId = parentId || '0';
  computeCategoryMeta(state.categories);
  log('CATEGORY', 'MOVE', c.code, `调整分类「${c.name}」的上级`);
}

export function deleteCategory(id: string): void {
  const c = state.categories.find(x => x.id === id);
  if (!c) throw new Error('AUD-CAT-404 分类不存在');
  if (state.categories.some(x => x.parentId === id)) throw new Error('AUD-CAT-409 存在子分类，不能删除');
  if (state.risks.some(r => r.categoryId === id && r.status !== 'CANCELLED')) {
    throw new Error('AUD-CAT-409 分类下仍有风险，不能删除');
  }
  state.categories = state.categories.filter(x => x.id !== id);
  log('CATEGORY', 'DELETE', c.code, `删除风险分类：${c.name}`);
}

// ---------------- 风险库 ----------------

function applyRiskScores(r: Risk, score: { iL: number; iI: number; rL: number; rI: number }): void {
  const { iL, iI, rL, rI } = score;
  for (const v of [iL, iI, rL, rI]) {
    if (!Number.isInteger(v) || v < 1 || v > 5) throw new Error('AUD-RISK-422 可能性与影响取值须为 1~5 的整数');
  }
  r.inherentLikelihood = iL;
  r.inherentImpact = iI;
  r.inherentScore = calcScore(iL, iI);
  r.residualLikelihood = rL;
  r.residualImpact = rI;
  r.residualScore = calcScore(rL, rI);
  r.riskLevel = calcLevel(r.residualScore);
}

export function riskPage(q: RiskQuery): PageData<Risk> {
  const kwText = kw(q.keyword);
  let list = state.risks.filter(r => {
    if (q.dimension && r.dimension !== q.dimension) return false;
    if (q.categoryId) {
      const ids = descendantsOf(q.categoryId);
      if (!ids.has(r.categoryId)) return false;
    }
    if (q.riskLevel && r.riskLevel !== q.riskLevel) return false;
    if (q.status && r.status !== q.status) return false;
    if (q.isKey !== null && q.isKey !== undefined && q.isKey !== ('' as any) && Number(r.isKey) !== Number(q.isKey)) return false;
    if (q.ownerName && !kw(r.ownerName).includes(kw(q.ownerName))) return false;
    if (kwText) {
      const hit = [r.code, r.name, r.ownerName, r.categoryName, r.impactObject].some(v => kw(v).includes(kwText));
      if (!hit) return false;
    }
    return true;
  });
  list = [...list].sort((a, b) => b.residualScore - a.residualScore || b.inherentScore - a.inherentScore);
  return paginate(list, q.pageNum, q.pageSize);
}

export function riskDetail(id: string): RiskDetail {
  const risk = state.risks.find(r => r.id === id);
  if (!risk) throw new Error('AUD-RISK-404 风险不存在');
  const assessments = state.assessments
    .filter(a => a.riskId === id)
    .sort((a, b) => (a.assessedAt < b.assessedAt ? 1 : -1));
  return { risk, assessments };
}

export function riskHeatmap(): HeatmapCell[] {
  const m = new Map<string, number>();
  state.risks
    .filter(r => r.status !== 'CANCELLED')
    .forEach(r => {
      const k = `${r.residualLikelihood}-${r.residualImpact}`;
      m.set(k, (m.get(k) || 0) + 1);
    });
  return Array.from(m.entries()).map(([k, cnt]) => {
    const [likelihood, impact] = k.split('-').map(Number);
    return { likelihood, impact, cnt };
  });
}

export function recentAssessments(limit = 8): RiskAssessment[] {
  return [...state.assessments]
    .sort((a, b) => (a.assessedAt < b.assessedAt ? 1 : -1))
    .slice(0, Math.max(1, Number(limit) || 8));
}

function resolveCategory(categoryId: string): RiskCategory {
  const cat = state.categories.find(c => c.id === categoryId);
  if (!cat) throw new Error('AUD-RISK-404 风险分类不存在');
  if (state.categories.some(c => c.parentId === categoryId)) throw new Error('AUD-RISK-422 风险必须挂在叶子分类下');
  if (cat.status === 'DISABLE') throw new Error('AUD-RISK-422 分类已停用，不能挂接风险');
  return cat;
}

export function createRisk(cmd: RiskCmd): Risk {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-RISK-400 风险名称不能为空');
  const cat = resolveCategory(cmd.categoryId);
  const id = uid('rsk');
  const r: Risk = {
    id,
    orgName: '集团总部',
    code: cmd.code?.trim() || nextCode('RSK', String(dayjs().year()), state.risks.map(x => x.code)),
    name,
    categoryId: cat.id,
    categoryName: cat.name,
    dimension: cat.dimension,
    description: cmd.description || '',
    cause: cmd.cause || '',
    consequence: cmd.consequence || '',
    impactObject: cmd.impactObject || '',
    inherentLikelihood: 1,
    inherentImpact: 1,
    inherentScore: 1,
    residualLikelihood: 1,
    residualImpact: 1,
    residualScore: 1,
    riskLevel: 'LOW',
    strategy: cmd.strategy || 'REDUCE',
    status: 'DRAFT',
    isKey: Number(cmd.isKey) ? 1 : 0,
    ownerName: cmd.ownerName || '',
    sourceType: cmd.sourceType || 'MANUAL',
    reviewCycle: cmd.reviewCycle || 'QUARTERLY',
    nextReviewAt: null,
    lastAssessAt: null
  };
  applyRiskScores(r, {
    iL: Number(cmd.inherentLikelihood),
    iI: Number(cmd.inherentImpact),
    rL: Number(cmd.residualLikelihood),
    rI: Number(cmd.residualImpact)
  });
  state.risks.push(r);
  log('RISK', 'CREATE', r.code, `新增风险：${r.name}`, r.id);
  return r;
}

export function updateRisk(id: string, cmd: RiskCmd): Risk {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-RISK-404 风险不存在');
  if (r.status === 'CLOSED' || r.status === 'CANCELLED') throw new Error('AUD-RISK-409 已关闭或已取消的风险不可编辑');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-RISK-400 风险名称不能为空');
  if (cmd.categoryId && cmd.categoryId !== r.categoryId) {
    const cat = resolveCategory(cmd.categoryId);
    r.categoryId = cat.id;
    r.categoryName = cat.name;
    r.dimension = cat.dimension;
  }
  r.name = name;
  if (cmd.code && cmd.code.trim()) r.code = cmd.code.trim();
  r.description = cmd.description ?? r.description;
  r.cause = cmd.cause ?? r.cause;
  r.consequence = cmd.consequence ?? r.consequence;
  r.impactObject = cmd.impactObject ?? r.impactObject;
  r.strategy = cmd.strategy ?? r.strategy;
  r.isKey = Number(cmd.isKey) ? 1 : 0;
  r.ownerName = cmd.ownerName ?? r.ownerName;
  r.reviewCycle = cmd.reviewCycle ?? r.reviewCycle;
  applyRiskScores(r, {
    iL: Number(cmd.inherentLikelihood),
    iI: Number(cmd.inherentImpact),
    rL: Number(cmd.residualLikelihood),
    rI: Number(cmd.residualImpact)
  });
  log('RISK', 'UPDATE', r.code, `修改风险：${r.name}`, r.id);
  return r;
}

export function assessRisk(id: string, cmd: RiskAssessCmd): RiskAssessment {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-RISK-404 风险不存在');
  if (!cmd.assessPeriod || !cmd.assessPeriod.trim()) throw new Error('AUD-RISK-400 评估周期不能为空');
  if (r.status === 'CLOSED' || r.status === 'CANCELLED') throw new Error('AUD-RISK-409 已关闭或已取消的风险不可评估');
  applyRiskScores(r, {
    iL: Number(cmd.likelihood),
    iI: Number(cmd.impact),
    rL: Number(cmd.residualLikelihood),
    rI: Number(cmd.residualImpact)
  });
  if (r.status === 'DRAFT') r.status = 'ASSESSED';
  const ts = now();
  r.lastAssessAt = ts;
  const a: RiskAssessment = {
    id: uid('asm'),
    riskId: r.id,
    riskCode: r.code,
    riskName: r.name,
    assessPeriod: cmd.assessPeriod.trim(),
    assessor: 'admin',
    assessorName: '系统管理员',
    likelihood: r.inherentLikelihood,
    impact: r.inherentImpact,
    inherentScore: r.inherentScore,
    residualLikelihood: r.residualLikelihood,
    residualImpact: r.residualImpact,
    residualScore: r.residualScore,
    riskLevel: r.riskLevel,
    conclusion: cmd.conclusion || '',
    suggestion: cmd.suggestion || '',
    assessedAt: ts,
    snapshotJson: JSON.stringify({
      assessPeriod: cmd.assessPeriod.trim(),
      inherentScore: r.inherentScore,
      residualScore: r.residualScore,
      riskLevel: r.riskLevel
    })
  };
  state.assessments.unshift(a);
  log('RISK', 'ASSESS', r.code, `风险评估：${r.name}（剩余分值 ${r.residualScore} / ${RISK_LEVEL_MAP[r.riskLevel]}）`, r.id);
  return a;
}

/** 状态流转与后端 RiskStateRule 一致：DRAFT→ASSESSED/CANCELLED；ASSESSED→ACTIVE/CANCELLED；ACTIVE→CLOSED；CLOSED 终态 */
export function changeRiskStatus(id: string, status: string, reason?: string): Risk {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-RISK-404 风险不存在');
  const from = r.status;
  const allowed: Record<string, string[]> = {
    DRAFT: ['ASSESSED', 'CANCELLED'],
    ASSESSED: ['ACTIVE', 'CANCELLED'],
    ACTIVE: ['CLOSED'],
    CLOSED: [],
    CANCELLED: []
  };
  if (!allowed[from]?.includes(status)) {
    throw new Error(`AUD-RISK-409 非法状态流转：${RISK_STATUS_MAP[from] || from} → ${RISK_STATUS_MAP[status] || status}`);
  }
  if (status === 'ACTIVE' && !r.lastAssessAt) throw new Error('AUD-RISK-422 风险须完成评估后才能生效');
  r.status = status as Risk['status'];
  log('RISK', 'STATUS', r.code, `风险状态 ${from} -> ${status}（${r.name}）${reason ? `：${reason}` : ''}`, r.id);
  return r;
}

export function deleteRisk(id: string): void {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-RISK-404 风险不存在');
  if (r.status === 'ACTIVE' || r.status === 'ASSESSED') throw new Error('AUD-RISK-409 生效或已评估的风险不可删除，请先取消');
  if (state.rcmItems.some(it => it.riskId === id)) throw new Error('AUD-RISK-409 风险已被 RCM 矩阵引用，不能删除');
  state.risks = state.risks.filter(x => x.id !== id);
  log('RISK', 'DELETE', r.code, `删除风险：${r.name}`, r.id);
}

// ---------------- 控制库 ----------------

export function controlPage(q: ControlQuery): PageData<Control> {
  const kwText = kw(q.keyword);
  const list = state.controls.filter(c => {
    if (q.controlType && c.controlType !== q.controlType) return false;
    if (q.controlMode && c.controlMode !== q.controlMode) return false;
    if (q.frequency && c.frequency !== q.frequency) return false;
    if (q.status && c.status !== q.status) return false;
    if (q.isKey !== null && q.isKey !== undefined && q.isKey !== ('' as any) && Number(c.isKey) !== Number(q.isKey)) return false;
    if (q.ownerName && !kw(c.ownerName).includes(kw(q.ownerName))) return false;
    if (kwText) {
      const hit = [c.code, c.name, c.objective, c.description, c.ownerName, c.systemName].some(v => kw(v).includes(kwText));
      if (!hit) return false;
    }
    return true;
  });
  // 生效在前，关键控制优先，编码升序
  const sorted = [...list].sort((a, b) => {
    if ((a.status === 'INVALID' ? 1 : 0) !== (b.status === 'INVALID' ? 1 : 0)) return a.status === 'INVALID' ? 1 : -1;
    if (b.isKey !== a.isKey) return b.isKey - a.isKey;
    return a.code < b.code ? -1 : 1;
  });
  return paginate(sorted, q.pageNum, q.pageSize);
}

export function controlOptions(): Array<{ id: string; code: string; name: string; isKey: number }> {
  return state.controls
    .filter(c => c.status === 'ACTIVE')
    .map(c => ({ id: c.id, code: c.code, name: c.name, isKey: c.isKey }));
}

export function controlDetail(id: string): Control {
  const c = state.controls.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTL-404 控制不存在');
  return c;
}

function validateControl(cmd: ControlCmd): void {
  if (!(cmd.name || '').trim()) throw new Error('AUD-CTL-400 控制名称不能为空');
  if (cmd.controlMode === 'AUTO' && !(cmd.systemName || '').trim()) {
    throw new Error('AUD-CTL-422 自动控制必须填写系统名称');
  }
}

export function createControl(cmd: ControlCmd): Control {
  validateControl(cmd);
  const id = uid('ctl');
  const c: Control = {
    id,
    orgName: cmd.orgName || '集团总部',
    code: cmd.code?.trim() || nextCode('CTL', String(dayjs().year()), state.controls.map(x => x.code)),
    name: cmd.name.trim(),
    objective: cmd.objective || '',
    description: cmd.description || '',
    controlType: (cmd.controlType || 'PREVENT') as Control['controlType'],
    controlMode: (cmd.controlMode || 'MANUAL') as Control['controlMode'],
    frequency: cmd.frequency || 'EACH',
    ownerName: cmd.ownerName || '',
    systemName: cmd.systemName || '',
    isKey: Number(cmd.isKey) ? 1 : 0,
    designEffectiveness: (cmd.designEffectiveness || 'NONE') as Control['designEffectiveness'],
    operatingEffectiveness: (cmd.operatingEffectiveness || 'NONE') as Control['operatingEffectiveness'],
    status: 'ACTIVE',
    lastTestAt: null,
    nextTestAt: null,
    remark: cmd.remark || null
  };
  state.controls.push(c);
  log('CONTROL', 'CREATE', c.code, `新增控制：${c.name}`, c.id);
  return c;
}

export function updateControl(id: string, cmd: ControlCmd): Control {
  const c = state.controls.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTL-404 控制不存在');
  if (c.status === 'INVALID') throw new Error('AUD-CTL-409 已失效的控制不可编辑');
  validateControl(cmd);
  if (cmd.code && cmd.code.trim()) c.code = cmd.code.trim();
  c.name = cmd.name.trim();
  c.objective = cmd.objective ?? c.objective;
  c.description = cmd.description ?? c.description;
  c.controlType = (cmd.controlType || c.controlType) as Control['controlType'];
  c.controlMode = (cmd.controlMode || c.controlMode) as Control['controlMode'];
  c.frequency = cmd.frequency || c.frequency;
  c.ownerName = cmd.ownerName ?? c.ownerName;
  c.systemName = cmd.systemName ?? c.systemName;
  c.isKey = Number(cmd.isKey) ? 1 : 0;
  c.designEffectiveness = (cmd.designEffectiveness || c.designEffectiveness) as Control['designEffectiveness'];
  c.operatingEffectiveness = (cmd.operatingEffectiveness || c.operatingEffectiveness) as Control['operatingEffectiveness'];
  c.remark = cmd.remark ?? c.remark;
  log('CONTROL', 'UPDATE', c.code, `修改控制：${c.name}`, c.id);
  return c;
}

export function changeControlStatus(id: string, status: string): void {
  const c = state.controls.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTL-404 控制不存在');
  if (!['ACTIVE', 'INACTIVE', 'INVALID'].includes(status)) throw new Error('AUD-CTL-400 非法控制状态');
  if (c.isKey && status === 'INVALID') throw new Error('AUD-CTL-409 关键控制不可置为失效');
  const from = c.status;
  c.status = status as Control['status'];
  log('CONTROL', 'STATUS', c.code, `控制状态 ${from} -> ${status}（${c.name}）`, c.id);
}

export function deleteControl(id: string): void {
  const c = state.controls.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTL-404 控制不存在');
  if (c.isKey) throw new Error('AUD-CTL-409 关键控制不可删除');
  if (state.rcmItems.some(it => it.controlId === id)) throw new Error('AUD-CTL-409 控制已被 RCM 矩阵引用，不能删除');
  state.controls = state.controls.filter(x => x.id !== id);
  log('CONTROL', 'DELETE', c.code, `删除控制：${c.name}`, c.id);
}

// ---------------- RCM 矩阵 ----------------

// eslint-disable-next-line complexity -- 明细构建需按后端同一口径逐字段补全（编码/名称/目标/频率等快照），顺序判断比拆分更可读
function buildItem(cmd: RcmItemCmd & { id?: string }): RcmItem {
  const risk = state.risks.find(r => r.id === cmd.riskId);
  const ctl = state.controls.find(c => c.id === cmd.controlId);
  return {
    id: cmd.id || uid('item'),
    rcmId: cmd.rcmId,
    riskId: cmd.riskId,
    riskCode: risk?.code || '',
    riskName: risk?.name || '',
    controlId: cmd.controlId,
    controlCode: ctl?.code || '',
    controlName: ctl?.name || '',
    controlObjective: ctl?.objective || '',
    controlActivity: ctl?.description || '',
    frequency: ctl?.frequency || '',
    keyControl: ctl?.isKey || 0,
    testProcedure: cmd.testProcedure || '',
    testMethod: cmd.testMethod || 'INSPECTION',
    ownerDept: cmd.ownerDept || '',
    ownerPost: cmd.ownerPost || '',
    systemName: ctl?.systemName || '',
    walkthroughRequired: Number(cmd.walkthroughRequired) ? 1 : 0,
    sort: Number(cmd.sort) || 0
  };
}

function recountRcms(): void {
  state.rcms.forEach(rcm => {
    const items = state.rcmItems.filter(i => i.rcmId === rcm.id);
    rcm.itemCount = items.length;
    rcm.riskCount = new Set(items.map(i => i.riskId)).size;
  });
}

export function rcmCoverage(rcmId: string): RcmCoverage {
  const risks = state.risks.filter(r => r.status !== 'CANCELLED');
  const items = state.rcmItems.filter(i => i.rcmId === rcmId);
  const validCtl = new Set(state.controls.filter(c => c.status !== 'INVALID').map(c => c.id));
  const validItems = items.filter(i => validCtl.has(i.controlId));
  const coveredMap = new Map<string, number>();
  validItems.forEach(i => coveredMap.set(i.riskId, (coveredMap.get(i.riskId) || 0) + 1));
  const coveredRisks = risks.filter(r => coveredMap.has(r.id)).length;
  const keyRisks = risks.filter(r => r.isKey === 1).length;
  const keyCovered = risks.filter(r => r.isKey === 1 && coveredMap.has(r.id)).length;
  const duplicatedRisks = Array.from(coveredMap.values()).filter(v => v > 1).length;
  const uncovered: RiskBrief[] = risks
    .filter(r => !coveredMap.has(r.id))
    .map(r => ({ id: r.id, code: r.code, name: r.name, dimension: r.dimension, riskLevel: r.riskLevel, isKey: r.isKey, status: r.status }));
  return {
    rcmId,
    totalRisks: risks.length,
    coveredRisks,
    keyRisks,
    keyCovered,
    coverageRate: risks.length ? Math.round((coveredRisks / risks.length) * 1000) / 10 : 100,
    keyCoverageRate: keyRisks ? Math.round((keyCovered / keyRisks) * 1000) / 10 : 100,
    itemCount: items.length,
    duplicatedRisks,
    uncovered
  };
}

export function rcmPage(q: RcmQuery): PageData<Rcm> {
  const kwText = kw(q.keyword);
  const list = state.rcms
    .filter(r => {
      if (q.rcmYear && Number(r.rcmYear) !== Number(q.rcmYear)) return false;
      if (q.status && r.status !== q.status) return false;
      if (kwText && ![r.name, r.orgName].some(v => kw(v).includes(kwText))) return false;
      return true;
    })
    .sort((a, b) => b.rcmYear - a.rcmYear);
  return paginate(list, q.pageNum, q.pageSize);
}

export function rcmDetail(id: string): RcmDetail {
  const rcm = state.rcms.find(r => r.id === id);
  if (!rcm) throw new Error('AUD-RCM-404 矩阵不存在');
  const items = state.rcmItems.filter(i => i.rcmId === id).sort((a, b) => (a.sort || 0) - (b.sort || 0));
  return { rcm, items, coverage: rcmCoverage(id) };
}

export function rcmVersions(id: string): RcmVersion[] {
  return state.versions.filter(v => v.rcmId === id).sort((a, b) => b.versionNo - a.versionNo);
}

export function createRcm(cmd: RcmCmd): Rcm {
  if (!(cmd.name || '').trim()) throw new Error('AUD-RCM-400 矩阵名称不能为空');
  if (!cmd.rcmYear) throw new Error('AUD-RCM-400 矩阵年度不能为空');
  const r: Rcm = {
    id: uid('rcm'),
    orgId: cmd.orgId || 'org-hq',
    orgName: cmd.orgName || '集团总部',
    rcmYear: Number(cmd.rcmYear),
    name: cmd.name.trim(),
    status: 'DRAFT',
    versionNo: 0,
    itemCount: 0,
    riskCount: 0,
    publishedAt: null,
    publishedBy: null,
    remark: cmd.remark || null
  };
  state.rcms.push(r);
  log('RCM', 'CREATE', r.name, `新建控制矩阵（${r.rcmYear} 年度）`, r.id);
  return r;
}

export function saveRcmItem(cmd: RcmItemCmd): RcmItem {
  const rcm = state.rcms.find(r => r.id === cmd.rcmId);
  if (!rcm) throw new Error('AUD-RCM-404 矩阵不存在');
  if (rcm.status === 'ARCHIVED') throw new Error('AUD-RCM-409 已归档矩阵不可编辑');
  const risk = state.risks.find(r => r.id === cmd.riskId);
  if (!risk) throw new Error('AUD-RCM-404 风险不存在');
  const ctl = state.controls.find(c => c.id === cmd.controlId);
  if (!ctl) throw new Error('AUD-RCM-404 控制不存在');
  if (ctl.status === 'INVALID') throw new Error('AUD-RCM-422 已失效的控制不能纳入矩阵');
  if (!(cmd.testProcedure || '').trim()) throw new Error('AUD-RCM-422 测试程序不能为空');
  const dup = state.rcmItems.some(i => i.rcmId === cmd.rcmId && i.riskId === cmd.riskId && i.controlId === cmd.controlId && i.id !== cmd.id);
  if (dup) throw new Error('AUD-RCM-409 该风险-控制组合已存在');
  if (cmd.id) {
    const idx = state.rcmItems.findIndex(i => i.id === cmd.id);
    if (idx < 0) throw new Error('AUD-RCM-404 矩阵明细不存在');
    state.rcmItems[idx] = buildItem({ ...cmd, id: cmd.id, rcmId: cmd.rcmId, sort: cmd.sort ?? state.rcmItems[idx].sort });
    log('RCM', 'ITEM_UPDATE', risk.code, `修改 RCM 明细：${risk.code} → ${ctl.code}`, cmd.id);
    recountRcms();
    return state.rcmItems[idx];
  }
  const item = buildItem({
    ...cmd,
    rcmId: cmd.rcmId,
    sort: cmd.sort ?? state.rcmItems.filter(i => i.rcmId === cmd.rcmId).length + 1
  });
  state.rcmItems.push(item);
  if (rcm.status === 'PUBLISHED') rcm.status = 'DRAFT';
  recountRcms();
  log('RCM', 'ITEM_CREATE', risk.code, `新增 RCM 明细：${risk.code} → ${ctl.code}`, item.id);
  return item;
}

export function removeRcmItem(itemId: string): void {
  const item = state.rcmItems.find(i => i.id === itemId);
  if (!item) throw new Error('AUD-RCM-404 矩阵明细不存在');
  const rcm = state.rcms.find(r => r.id === item.rcmId);
  if (rcm?.status === 'ARCHIVED') throw new Error('AUD-RCM-409 已归档矩阵不可编辑');
  state.rcmItems = state.rcmItems.filter(i => i.id !== itemId);
  if (rcm && rcm.status === 'PUBLISHED') rcm.status = 'DRAFT';
  recountRcms();
  log('RCM', 'ITEM_DELETE', item.riskCode, `移除 RCM 明细：${item.riskCode} → ${item.controlCode}`);
}

export function publishRcm(id: string): Rcm {
  const rcm = state.rcms.find(r => r.id === id);
  if (!rcm) throw new Error('AUD-RCM-404 矩阵不存在');
  if (rcm.status === 'ARCHIVED') throw new Error('AUD-RCM-409 已归档矩阵不可发布');
  const items = state.rcmItems.filter(i => i.rcmId === id);
  if (!items.length) throw new Error('AUD-RCM-422 矩阵无明细，不能发布');
  const invalidCtl = items.filter(i => state.controls.find(c => c.id === i.controlId)?.status === 'INVALID');
  if (invalidCtl.length) throw new Error('AUD-RCM-422 矩阵引用了已失效控制，请先移除');
  const ts = now();
  rcm.status = 'PUBLISHED';
  rcm.versionNo += 1;
  rcm.publishedAt = ts;
  rcm.publishedBy = 'admin';
  recountRcms();
  const ver: RcmVersion = {
    id: uid('ver'),
    rcmId: rcm.id,
    versionNo: rcm.versionNo,
    itemCount: items.length,
    publishedBy: 'admin',
    publishedAt: ts,
    snapshotJson: JSON.stringify({
      rcmId: rcm.id,
      name: rcm.name,
      rcmYear: rcm.rcmYear,
      versionNo: rcm.versionNo,
      itemCount: items.length,
      publishedAt: ts,
      publishedBy: 'admin'
    })
  };
  state.versions.unshift(ver);
  log('RCM', 'PUBLISH', rcm.name, `发布控制矩阵 V${rcm.versionNo}（${items.length} 条明细）`, rcm.id);
  return rcm;
}

export function archiveRcm(id: string): Rcm {
  const rcm = state.rcms.find(r => r.id === id);
  if (!rcm) throw new Error('AUD-RCM-404 矩阵不存在');
  if (rcm.status !== 'PUBLISHED') throw new Error('AUD-RCM-409 仅已发布的矩阵可归档');
  rcm.status = 'ARCHIVED';
  log('RCM', 'ARCHIVE', rcm.name, `归档控制矩阵 V${rcm.versionNo}`, rcm.id);
  return rcm;
}

export function deleteRcm(id: string): void {
  const rcm = state.rcms.find(r => r.id === id);
  if (!rcm) throw new Error('AUD-RCM-404 矩阵不存在');
  if (rcm.status === 'PUBLISHED' || rcm.status === 'ARCHIVED') throw new Error('AUD-RCM-409 已发布或已归档的矩阵不可删除');
  state.rcms = state.rcms.filter(r => r.id !== id);
  state.rcmItems = state.rcmItems.filter(i => i.rcmId !== id);
  log('RCM', 'DELETE', rcm.name, `删除控制矩阵：${rcm.name}`, rcm.id);
}

// ---------------- 驾驶舱 ----------------

function dist<T>(list: T[], key: (x: T) => string, dict: Record<string, string>): NameValue[] {
  const m = new Map<string, number>();
  list.forEach(x => {
    const k = key(x);
    m.set(k, (m.get(k) || 0) + 1);
  });
  return Array.from(m.entries()).map(([code, value]) => ({ code, label: dict[code] || code, value }));
}

export function overview(): DashboardOverview {
  const risks = state.risks.filter(r => r.status !== 'CANCELLED');
  const ctls = state.controls.filter(c => c.status !== 'INVALID');
  const tested = ctls.filter(c => c.operatingEffectiveness !== 'NONE' || Boolean(c.lastTestAt)).length;
  const effective = ctls.filter(c => c.operatingEffectiveness === 'EFFECTIVE').length;
  const published = state.rcms.filter(r => r.status === 'PUBLISHED').sort((a, b) => b.rcmYear - a.rcmYear);
  const latest = published[0] || null;
  const cov = latest ? rcmCoverage(latest.id) : null;
  return {
    riskTotal: risks.length,
    keyRiskTotal: risks.filter(r => r.isKey === 1).length,
    criticalRiskCount: risks.filter(r => r.riskLevel === 'CRITICAL').length,
    highRiskCount: risks.filter(r => r.riskLevel === 'HIGH').length,
    activeRiskCount: risks.filter(r => r.status === 'ACTIVE').length,
    draftRiskCount: risks.filter(r => r.status === 'DRAFT').length,
    assessCount: state.assessments.length,
    riskLevelDist: dist(risks, r => r.riskLevel, RISK_LEVEL_MAP),
    dimensionDist: dist(risks, r => r.dimension, DIMENSION_MAP),
    riskStatusDist: dist(risks, r => r.status, RISK_STATUS_MAP),
    heatmap: riskHeatmap(),
    topRisks: [...risks].sort((a, b) => b.residualScore - a.residualScore || b.inherentScore - a.inherentScore).slice(0, 8),
    controlTotal: ctls.length,
    keyControlTotal: ctls.filter(c => c.isKey).length,
    controlTested: tested,
    controlEffective: effective,
    controlTestRate: ctls.length ? Math.round((tested / ctls.length) * 1000) / 10 : 0,
    controlEffectiveRate: tested ? Math.round((effective / tested) * 1000) / 10 : 0,
    controlModeDist: dist(ctls, c => c.controlMode, CONTROL_MODE_MAP),
    controlEffectivenessDist: dist(ctls, c => c.operatingEffectiveness, EFFECTIVENESS_MAP),
    rcmTotal: state.rcms.length,
    publishedRcmCount: published.length,
    latestRcmId: latest?.id || null,
    latestRcmName: latest?.name || null,
    latestRcmStatus: latest?.status || null,
    latestRcmYear: latest?.rcmYear || null,
    latestRcmVersion: latest?.versionNo || null,
    coverageRate: cov?.coverageRate || 0,
    keyCoverageRate: cov?.keyCoverageRate || 0,
    rcmStatusDist: dist(state.rcms, r => r.status, RCM_STATUS_MAP),
    recentLogs: [...state.logs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 8)
  };
}

export function operationLogs(pageNum = 1, pageSize = 10): PageData<AuditOperationLog> {
  const list = [...state.logs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return paginate(list, pageNum, pageSize);
}

// 供控制状态分布等页面复用（避免未使用告警）
export const controlStatusMap = CONTROL_STATUS_MAP;