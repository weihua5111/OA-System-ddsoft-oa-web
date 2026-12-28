/**
 * 20261225-chenweihua：W38 SoD 补充演示内存库（不相容岗位清单库 + 年度自评 / 抽查 / HR 抄送台账）。
 * 既有 sod/conflict、sod/rule、sod/authority 页面与 process-sod 数据不在本文件范围内。
 * 演示态编辑、变更申请、自评提交、报告出具实时改写本内存库，resetSodxDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';
// 20261227-chenweihua：不相容岗位清单种子数据来自附表（12 个一级业务、50 条清单条目）
import catalogSeed from '../data/sod-catalog.json';

/** 演示态写操作时间戳统一取真实当前时间（种子数据保持不变） */
function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export type CatalogStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type SelfEvalStatus = 'DRAFT' | 'SUBMITTED' | 'REPORTED';
export type SampleStatus = 'DONE' | 'RUNNING';

export interface SodGroup {
  id: string;
  name: string;
  code: string;
}

export interface CatalogEntry {
  id: string;
  serial: string;
  groupId: string;
  bizItem: string;
  requirement: string;
  duties: string[];
  clauseRef: string;
  riskLevel: RiskLevel;
  status: CatalogStatus;
  updatedAt: string;
  owner: string;
  remark: string;
}

export interface SelfEval {
  id: string;
  unit: string;
  coverage: number;
  designValid: number;
  conflictCount: number;
  closedCount: number;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  status: SelfEvalStatus;
  owner: string;
  updatedAt: string;
  note: string;
}

export interface SampleTask {
  id: string;
  name: string;
  rule: string;
  units: string;
  issues: number;
  score: number;
  owner: string;
  status: SampleStatus;
  updatedAt: string;
}

export interface HrCopy {
  id: string;
  unit: string;
  score: number;
  grade: string;
  copiedAt: string;
  receiver: string;
  channel: string;
}

export const sodxState = reactive({
  version: { year: 2026, versionNo: 'V3.1', status: 'PUBLISHED' as CatalogStatus, updatedAt: '2026-11-30' },
  groups: [] as SodGroup[],
  entries: [] as CatalogEntry[],
  selfEvals: [] as SelfEval[],
  samples: [] as SampleTask[],
  hrCopies: [] as HrCopy[]
});

function seedGroups(): SodGroup[] {
  // 20261227-chenweihua：返回浅拷贝，避免演示态修改污染静态种子
  return catalogSeed.groups.map(g => ({ ...g }));
}

function seedEntries(): CatalogEntry[] {
  // 20261227-chenweihua：清单条目按附表顺序生成，duties 复制为独立数组，状态/等级收窄为联合类型
  return catalogSeed.entries.map(e => ({
    ...e,
    duties: [...e.duties],
    riskLevel: e.riskLevel as RiskLevel,
    status: e.status as CatalogStatus
  }));
}

function seedSelfEvals(): SelfEval[] {
  return [
    {
      id: 'se-01',
      unit: '集团总部机关',
      coverage: 96.2,
      designValid: 94.5,
      conflictCount: 12,
      closedCount: 11,
      score: 92.4,
      grade: 'A',
      status: 'SUBMITTED',
      owner: '陈志远',
      updatedAt: '2026-11-28',
      note: '剩余 1 项冲突已制定整改计划'
    },
    {
      id: 'se-02',
      unit: '华南区域公司',
      coverage: 93.8,
      designValid: 91.2,
      conflictCount: 18,
      closedCount: 16,
      score: 88.7,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '林晓梅',
      updatedAt: '2026-11-27',
      note: '采购岗位分离问题待四季度闭环'
    },
    {
      id: 'se-03',
      unit: '华东区域公司',
      coverage: 95.1,
      designValid: 93.6,
      conflictCount: 9,
      closedCount: 9,
      score: 91.2,
      grade: 'A',
      status: 'SUBMITTED',
      owner: '王建国',
      updatedAt: '2026-11-26',
      note: '冲突项已全部闭环'
    },
    {
      id: 'se-04',
      unit: '华北区域公司',
      coverage: 89.4,
      designValid: 86.8,
      conflictCount: 22,
      closedCount: 17,
      score: 82.5,
      grade: 'C',
      status: 'DRAFT',
      owner: '赵雪',
      updatedAt: '2026-11-25',
      note: '自评表尚未提交，需补全冲突整改台账'
    },
    {
      id: 'se-05',
      unit: '西南区域公司',
      coverage: 91.7,
      designValid: 89.3,
      conflictCount: 14,
      closedCount: 13,
      score: 86.9,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '刘一帆',
      updatedAt: '2026-11-24',
      note: '工程项目岗位分离待抽查复核'
    },
    {
      id: 'se-06',
      unit: '直属装备制造公司',
      coverage: 88.6,
      designValid: 85.1,
      conflictCount: 26,
      closedCount: 19,
      score: 79.8,
      grade: 'C',
      status: 'DRAFT',
      owner: '黄慧',
      updatedAt: '2026-11-23',
      note: '仓储与验收岗位兼任问题集中'
    },
    {
      id: 'se-07',
      unit: '贸易发展公司',
      coverage: 94.5,
      designValid: 92.4,
      conflictCount: 11,
      closedCount: 11,
      score: 90.6,
      grade: 'A',
      status: 'REPORTED',
      owner: '周明',
      updatedAt: '2026-11-22',
      note: '体检报告已出具并抄送人力资源部'
    },
    {
      id: 'se-08',
      unit: '工程建设公司',
      coverage: 90.2,
      designValid: 87.9,
      conflictCount: 17,
      closedCount: 14,
      score: 84.3,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '吴倩',
      updatedAt: '2026-11-21',
      note: '变更与结算岗位分离待强化'
    },
    {
      id: 'se-09',
      unit: '物流运输公司',
      coverage: 87.9,
      designValid: 84.6,
      conflictCount: 20,
      closedCount: 15,
      score: 78.9,
      grade: 'D',
      status: 'DRAFT',
      owner: '陈志远',
      updatedAt: '2026-11-20',
      note: '车队调度与费用核算兼任问题突出'
    },
    {
      id: 'se-10',
      unit: '新能源投资公司',
      coverage: 92.8,
      designValid: 90.5,
      conflictCount: 10,
      closedCount: 10,
      score: 89.5,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '林晓梅',
      updatedAt: '2026-11-19',
      note: '投后管理岗位分离已复核'
    }
  ];
}

function seedSamples(): SampleTask[] {
  return [
    {
      id: 'st-01',
      name: '总部机关授权矩阵抽查',
      rule: '按权限层级分层抽取 120 项审批事项',
      units: '集团总部机关',
      issues: 5,
      score: 91.2,
      owner: '陈志远',
      status: 'DONE',
      updatedAt: '2026-12-08'
    },
    {
      id: 'st-02',
      name: '采购付款不相容岗位抽查',
      rule: '按供应商与岗位配对抽取 80 项付款记录',
      units: '采购供应部',
      issues: 7,
      score: 86.4,
      owner: '林晓梅',
      status: 'DONE',
      updatedAt: '2026-12-06'
    },
    {
      id: 'st-03',
      name: '销售收款职责分离抽查',
      rule: '按区域抽取 60 项销售与收款记录',
      units: '销售体系',
      issues: 4,
      score: 89.7,
      owner: '王建国',
      status: 'RUNNING',
      updatedAt: '2026-12-09'
    },
    {
      id: 'st-04',
      name: '工程项目审批权限抽查',
      rule: '按项目金额分层抽取 40 个工程项目',
      units: '工程建设公司',
      issues: 9,
      score: 81.5,
      owner: '赵雪',
      status: 'DONE',
      updatedAt: '2026-12-05'
    },
    {
      id: 'st-05',
      name: '信息系统权限抽查',
      rule: '按岗位角色抽取 100 个系统账号核对权限',
      units: '信息化部',
      issues: 6,
      score: 87.8,
      owner: '刘一帆',
      status: 'DONE',
      updatedAt: '2026-12-04'
    },
    {
      id: 'st-06',
      name: '筹资投资决策分离抽查',
      rule: '按决策事项抽取 30 项投融资事项',
      units: '风险管控部',
      issues: 3,
      score: 93.1,
      owner: '黄慧',
      status: 'RUNNING',
      updatedAt: '2026-12-09'
    },
    {
      id: 'st-07',
      name: '固定资产处置职责抽查',
      rule: '按处置批次抽取 50 项资产处置记录',
      units: '资产管理部',
      issues: 8,
      score: 79.6,
      owner: '周明',
      status: 'DONE',
      updatedAt: '2026-12-03'
    },
    {
      id: 'st-08',
      name: '薪酬考核执行分离抽查',
      rule: '按考核周期抽取 45 项考核与薪酬记录',
      units: '人力资源部',
      issues: 5,
      score: 85.2,
      owner: '吴倩',
      status: 'RUNNING',
      updatedAt: '2026-12-08'
    }
  ];
}

function seedHrCopies(): HrCopy[] {
  return [
    {
      id: 'hc-01',
      unit: '集团总部机关',
      score: 92.4,
      grade: 'A',
      copiedAt: '2026-12-05',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-02',
      unit: '华南区域公司',
      score: 88.7,
      grade: 'B',
      copiedAt: '2026-12-05',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-03',
      unit: '华东区域公司',
      score: 91.2,
      grade: 'A',
      copiedAt: '2026-12-06',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-04',
      unit: '西南区域公司',
      score: 86.9,
      grade: 'B',
      copiedAt: '2026-12-06',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-05',
      unit: '贸易发展公司',
      score: 90.6,
      grade: 'A',
      copiedAt: '2026-12-07',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-06',
      unit: '工程建设公司',
      score: 84.3,
      grade: 'B',
      copiedAt: '2026-12-07',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-07',
      unit: '新能源投资公司',
      score: 89.5,
      grade: 'B',
      copiedAt: '2026-12-08',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-08',
      unit: '华北区域公司',
      score: 82.5,
      grade: 'C',
      copiedAt: '2026-12-08',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    }
  ];
}

export function resetSodxDemo(): void {
  sodxState.version = { year: 2026, versionNo: 'V3.1', status: 'PUBLISHED', updatedAt: '2026-11-30' };
  sodxState.groups = seedGroups();
  sodxState.entries = seedEntries();
  sodxState.selfEvals = seedSelfEvals();
  sodxState.samples = seedSamples();
  sodxState.hrCopies = seedHrCopies();
}

resetSodxDemo();

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 清单库 ----------------

export function catalogGroups(): Array<SodGroup & { count: number }> {
  return sodxState.groups.map(g => ({
    ...g,
    count: sodxState.entries.filter(e => e.groupId === g.id).length
  }));
}

export interface CatalogQuery {
  groupId?: string | null;
  keyword?: string;
  status?: CatalogStatus | null;
  riskLevel?: RiskLevel | null;
  pageNum?: number;
  pageSize?: number;
}

export function catalogPage(query: CatalogQuery): PageData<CatalogEntry> {
  const text = kw(query.keyword);
  const list = sodxState.entries.filter(e => {
    if (query.groupId && e.groupId !== query.groupId) return false;
    if (query.status && e.status !== query.status) return false;
    if (query.riskLevel && e.riskLevel !== query.riskLevel) return false;
    if (text && ![e.bizItem, e.requirement, e.serial, e.clauseRef, e.owner].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function catalogDetail(id: string): CatalogEntry {
  const e = sodxState.entries.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 清单条目不存在');
  return { ...e };
}

export interface CatalogCmd {
  bizItem: string;
  requirement: string;
  duties: string[];
  clauseRef: string;
  riskLevel: RiskLevel;
  remark: string;
}

export function catalogUpdate(id: string, cmd: CatalogCmd): void {
  const e = sodxState.entries.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 清单条目不存在');
  if (e.status === 'PUBLISHED') throw new Error('AUD-SODX-409 已发布条目需走变更申请流程');
  if (!cmd.bizItem.trim()) throw new Error('AUD-SODX-400 业务事项不能为空');
  e.bizItem = cmd.bizItem.trim();
  e.requirement = cmd.requirement;
  e.duties = cmd.duties.filter(Boolean);
  e.clauseRef = cmd.clauseRef;
  e.riskLevel = cmd.riskLevel;
  e.remark = cmd.remark;
  e.updatedAt = nowText();
}

export function catalogApplyChange(id: string, reason: string): void {
  const e = sodxState.entries.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 清单条目不存在');
  if (!reason.trim()) throw new Error('AUD-SODX-400 变更原因不能为空');
  e.status = 'DRAFT';
  e.remark = `${e.remark}；变更申请：${reason}`;
  e.updatedAt = nowText();
}

/** 清单版本信息（页面版本条与发布操作共用同一内存数据源） */
export function catalogVersion(): { year: number; versionNo: string; status: CatalogStatus; updatedAt: string } {
  return { ...sodxState.version };
}

/** 发布清单版本：草稿条目随版本生效，发布时间取真实当前时间并留痕 */
export function catalogPublish(): { year: number; versionNo: string; status: CatalogStatus; updatedAt: string } {
  const draftCount = sodxState.entries.filter(e => e.status === 'DRAFT').length;
  sodxState.entries.forEach(e => {
    if (e.status === 'DRAFT') e.status = 'PUBLISHED';
  });
  sodxState.version.status = 'PUBLISHED';
  sodxState.version.updatedAt = nowText();
  if (draftCount) {
    sodxState.version.versionNo = bumpVersion(sodxState.version.versionNo);
  }
  return { ...sodxState.version };
}

function bumpVersion(v: string): string {
  const m = /^V(\d+)\.(\d+)$/.exec(v);
  if (!m) return v;
  return `V${m[1]}.${Number(m[2]) + 1}`;
}

// ---------------- 自评 / 抽查 / 抄送 ----------------

export function selfEvalList(): SelfEval[] {
  return [...sodxState.selfEvals];
}

export function selfEvalSubmit(id: string): void {
  const e = sodxState.selfEvals.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 自评记录不存在');
  if (e.status !== 'DRAFT') throw new Error('AUD-SODX-409 仅未提交自评可提交');
  e.status = 'SUBMITTED';
  e.updatedAt = nowText();
}

export function selfEvalReport(id: string): void {
  const e = sodxState.selfEvals.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 自评记录不存在');
  if (e.status !== 'SUBMITTED') throw new Error('AUD-SODX-409 已提交自评方可出具报告');
  e.status = 'REPORTED';
  e.updatedAt = nowText();
}

export function sampleTaskList(): SampleTask[] {
  return [...sodxState.samples];
}

export function hrCopyList(): HrCopy[] {
  return [...sodxState.hrCopies];
}

export function selfEvalSummary(): {
  units: number;
  submitted: number;
  reported: number;
  avgScore: number;
  openConflict: number;
  closedConflict: number;
} {
  const units = sodxState.selfEvals.length;
  const submitted = sodxState.selfEvals.filter(e => e.status !== 'DRAFT').length;
  const reported = sodxState.selfEvals.filter(e => e.status === 'REPORTED').length;
  const avgScore = units ? sodxState.selfEvals.reduce((s, e) => s + e.score, 0) / units : 0;
  const openConflict = sodxState.selfEvals.reduce((s, e) => s + (e.conflictCount - e.closedCount), 0);
  const closedConflict = sodxState.selfEvals.reduce((s, e) => s + e.closedCount, 0);
  return { units, submitted, reported, avgScore, openConflict, closedConflict };
}
