/**
 * 20261226-chenweihua：审计作业规则引擎（W2–W5 演示态共用，纯函数、无状态、不 import 内存库）。
 *
 * 设计口径：
 * 1. 规则编号与《DDSOFT-OA-内控审计子系统-开发功能清单-v1.0》一致（R-PLN / R-SCH / R-PRJ / R-SMP /
 *    R-WP / R-EVD / R-REM），各演示内存库（planning / project / workpaper / finding-report /
 *    remediation-ext）在状态流转的关键节点调用本模块函数，校验不通过即 throw new Error('规则编号 中文原因')。
 * 2. 页面统一用 feedback.ts 的 errText/toastError 原样展示异常文本，用户能看到具体规则编号与原因。
 * 3. 本模块只放纯计算，不读写 reactive 状态；跨库汇总扫描见 ./rules-scan.ts。
 */
import dayjs from 'dayjs';

export type RuleStage = '计划' | '准备' | '实施' | '报告' | '归档' | '整改';
export type RuleLevel = '阻断' | '预警' | '校验';
/** enforced：block=内存库操作直接拦截；scan=只做扫描提示；catalog=口径已登记、演示态暂无可校验数据 */
export type RuleEnforced = 'block' | 'scan' | 'catalog';

export interface AuditRuleDef {
  code: string;
  stage: RuleStage;
  title: string;
  rule: string;
  level: RuleLevel;
  enforced: RuleEnforced;
}

export const AUDIT_RULE_CATALOG: AuditRuleDef[] = [
  // ---------------- W2 计划 ----------------
  {
    code: 'R-PLN-001',
    stage: '计划',
    title: '轮审频次（必审对象必入计划）',
    rule: '高风险（D）与中高风险（C）≤2 年、中低风险（B）≤3 年、低风险（A）≤5 年；到期的必审对象须纳入年度计划后才可送审',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-PLN-002',
    stage: '计划',
    title: '计划工时与起止日期校验',
    rule: '计划条目工时合计超过可用工时（计划预算工时）110% 阻断；条目起止日期须完整且开始不晚于结束',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-PLN-003',
    stage: '计划',
    title: '计划执行偏差预警',
    rule: '未启动且已过计划开始日，或工时偏差 ≥20% 判红；其余有偏差判黄',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-PLN-004',
    stage: '计划',
    title: '评估维度权重合计 100%',
    rule: '对象风险评估各维度权重之和必须为 100%，否则拒绝保存与定稿',
    level: '阻断',
    enforced: 'block'
  },
  // ---------------- W3/W4 准备与实施 ----------------
  {
    code: 'R-SCH-001',
    stage: '准备',
    title: '方案必填要素与程序关联风险',
    rule: '审计方案的目标、范围、重点、时间安排、人员分工缺一不可提交审批；新增审计程序必须关联风险',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-PRJ-001',
    stage: '准备',
    title: '独立性声明未签不得进场',
    rule: '项目组在册成员须完成独立性/回避声明签署并经复核（通过或已回避），否则不得进入现场实施',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-PRJ-002',
    stage: '实施',
    title: '里程碑超期阈值',
    rule: '里程碑逾期自动标记告警：逾期 ≥7 天提示、≥15 天警告、≥30 天严重；到期前 7 天内标近期待办',
    level: '预警',
    enforced: 'block'
  },
  {
    code: 'R-SMP-001',
    stage: '实施',
    title: '抽样参数合法性',
    rule: '总体规模>0、0<样本量≤总体、0<置信水平<100、重要性水平>0、可容忍误差>0 且不超过重要性水平',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-WP-001',
    stage: '实施',
    title: '底稿要素齐全',
    rule: '编制人、编制日期、审计结论、审计记录缺一不可提交复核；复核通过同样要求结论已填写',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-WP-002',
    stage: '实施',
    title: '空底稿校验',
    rule: '目标、审计过程、发现记录均为空且无审计记录的底稿不得提交复核',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-WP-003',
    stage: '实施',
    title: '底稿结论与记录矛盾',
    rule: '结论为「不满足」但无发现记录，或结论为「满足」但记录中出现例外/偏差描述，QA 扫描提示',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-WP-004',
    stage: '实施',
    title: '底稿索引重复/断号',
    rule: '同一项目内底稿索引号不得重复；索引号不得为空（"-" 视为未编索引）',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-WP-005',
    stage: '实施',
    title: '底稿日期逻辑',
    rule: '编制日期不得晚于当前日期，复核日期不得早于编制日期',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-WP-006',
    stage: '实施',
    title: '底稿未关联证据',
    rule: '未关联任何审计证据的底稿，QA 扫描提示补挂证据',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-WP-007',
    stage: '实施',
    title: '结构化公式合计一致',
    rule: '结构化底稿单元格公式重算结果须与申报合计一致（演示态底稿无公式单元格时跳过）',
    level: '预警',
    enforced: 'catalog'
  },
  {
    code: 'R-EVD-001',
    stage: '实施',
    title: '证据哈希完整性',
    rule: '证据登记时按编号/名称/类型/来源/收集人/日期生成指纹并写入证据链；确认入库前重算比对，不一致判为被篡改',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-EVD-002',
    stage: '实施',
    title: '证据与底稿/问题双向关联',
    rule: '状态为已入库（STORED）的证据应至少关联一份底稿或一个审计发现',
    level: '预警',
    enforced: 'scan'
  },
  // ---------------- W3/W5 报告、归档、整改 ----------------
  {
    code: 'R-PRJ-003',
    stage: '报告',
    title: '三级复核未全部通过不得签发',
    rule: '项目主审、部门负责人、总审计师三级均给出「通过」意见且检查清单全部勾选后，报告才可签发；终审环节不得再「转下一级」',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-PRJ-004',
    stage: '归档',
    title: '归档清单缺项不可归档',
    rule: '电子文件数>0、案卷数>0、关联项目审计报告已签发，缺项列出并阻断提交归档',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-PRJ-005',
    stage: '实施',
    title: '审计发现 5C 要素完整',
    rule: '确认审计发现前，事实（Condition）、依据（Criteria）、原因（Cause）、影响（Consequence）、建议（Corrective）必须填写完整',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-PRJ-006',
    stage: '报告',
    title: '报告与问题库对账基础',
    rule: '报告引用的审计发现（findingRefs）须全部存在于发现库、且正式阶段报告至少引用一条发现，保证问题金额可对账',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-REM-001',
    stage: '整改',
    title: '整改期限默认口径',
    rule: '未指定期限时按等级默认：重大 90 天、较大 60 天、一般 30 天；指定期限不得早于当日',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-REM-002',
    stage: '整改',
    title: '逾期分级督办',
    rule: '按逾期天数定级：逾期 1 天起一级催办、≥15 天二级督办、≥30 天三级约谈、≥60 天四级问责移交；人工指定级别不得低于系统定级',
    level: '预警',
    enforced: 'block'
  },
  {
    code: 'R-REM-003',
    stage: '整改',
    title: '整改销号标准',
    rule: '每条已填报的整改措施都须上传佐证材料，且问题至少有一条佐证，才可提交验收销号',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-REM-004',
    stage: '整改',
    title: '虚假整改重开并生成问责草稿',
    rule: '复核认定为「虚假整改」时重开问题（回到整改中），并自动生成一条拟问责记录',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-REM-005',
    stage: '整改',
    title: '重复问题 12 个月窗口',
    rule: '同单位、同类别问题在 12 个月内再次登记即判为重复问题，扫描提示并建议追责/举一反三',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-REM-006',
    stage: '整改',
    title: '问责触发条件',
    rule: '重大问题、重复问题、虚假整改、逾期 60 天四类情形触发问责建议',
    level: '预警',
    enforced: 'scan'
  },
  {
    code: 'R-REM-007',
    stage: '整改',
    title: '线索移送双人经办',
    rule: '线索转办前必须完成受理并明确承办人与承办部门，未受理线索不得直接移送',
    level: '阻断',
    enforced: 'block'
  },
  {
    code: 'R-REM-008',
    stage: '整改',
    title: '整改质量评分',
    rule: '质量评分 = 材料充分性 40% + 真实性 30% + 彻底性 30%，按措施佐证、验收结论与是否重复综合计算',
    level: '校验',
    enforced: 'scan'
  }
];

export function findRule(code: string): AuditRuleDef | undefined {
  return AUDIT_RULE_CATALOG.find(r => r.code === code);
}

// ---------------- 通用日期工具 ----------------

/** 两个日期（YYYY-MM-DD，可带时间）之间相差的自然日：to - from，可为负 */
export function dateDiffDays(from: string, to: string): number {
  if (!from || !to) return 0;
  return Math.round(dayjs(to).startOf('day').diff(dayjs(from).startOf('day'), 'day', true));
}

export function todayStr(): string {
  return dayjs().format('YYYY-MM-DD');
}

// ---------------- R-PLN 计划 ----------------

/** R-PLN-001 轮审周期（年）：D 高风险、C 中高风险 2 年，B 中低风险 3 年，A 低风险 5 年 */
export function rotationYears(grade: string): number {
  if (grade === 'D' || grade === 'C') return 2;
  if (grade === 'B') return 3;
  return 5;
}

export interface RotationObject {
  id: string;
  name: string;
  grade: string;
  lastAuditDate: string;
  required: boolean;
}

/** R-PLN-001 返回本年度轮审已到期、但尚未纳入计划的必审对象 */
export function rotationOverdueObjects<T extends RotationObject>(
  objects: T[],
  plannedObjectIds: string[],
  year: number
): T[] {
  const yearEnd = `${year}-12-31`;
  const planned = new Set(plannedObjectIds);
  return objects.filter(o => {
    if (!o.required || planned.has(o.id)) return false;
    // 从未审计过的必审对象视为立即到期
    if (!o.lastAuditDate) return true;
    return dateDiffDays(o.lastAuditDate, yearEnd) >= rotationYears(o.grade) * 365;
  });
}

export interface PlanEntriesLike {
  objectName?: string;
  planHours?: number;
  startDate?: string;
  endDate?: string;
}

/** R-PLN-002 计划条目起止日期问题清单 */
export function planEntryDateIssues(entries: PlanEntriesLike[]): string[] {
  const issues: string[] = [];
  entries.forEach((e, i) => {
    const label = e.objectName || `第 ${i + 1} 条`;
    if (!e.startDate || !e.endDate) {
      issues.push(`条目「${label}」缺少计划起止日期`);
      return;
    }
    if (dateDiffDays(e.startDate, e.endDate) < 0) {
      issues.push(`条目「${label}」计划结束日期早于开始日期`);
    }
  });
  return issues;
}

/** R-PLN-002 计划工时超限校验：合计超过可用工时 110% 阻断 */
export function planHoursExceeded(
  entries: PlanEntriesLike[],
  budgetHours: number
): { total: number; limit: number; exceeded: boolean } {
  const total = entries.reduce((acc, e) => acc + (Number(e.planHours) || 0), 0);
  const budget = Number(budgetHours) || 0;
  const limit = Math.floor(budget * 1.1);
  return { total, limit, exceeded: budget > 0 && total > limit };
}

// ---------------- R-SCH 方案 / 程序 ----------------

export const SCHEME_REQUIRED_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'objective', label: '审计目标' },
  { key: 'scope', label: '审计范围' },
  { key: 'focus', label: '审计重点' },
  { key: 'schedule', label: '时间安排' },
  { key: 'staffing', label: '人员分工' }
];

/** R-SCH-001 方案必填要素缺失清单 */
export function schemeMissing(fields: Record<string, string | undefined> | null | undefined): string[] {
  if (!fields) return SCHEME_REQUIRED_FIELDS.map(f => f.label);
  return SCHEME_REQUIRED_FIELDS.filter(f => !(fields[f.key] || '').trim()).map(f => f.label);
}

/** R-SCH-001 审计程序是否已关联风险 */
export function programMissingRisk(risk?: string | null): boolean {
  return !(risk || '').trim();
}

// ---------------- R-PRJ 项目 / 里程碑 / 归档 ----------------

export interface DeclarationLike {
  memberName: string;
  reviewStatus: string;
}

export interface MemberLike {
  name: string;
  role?: string;
  status: string;
}

/** R-PRJ-001 返回尚未完成独立性声明签署（通过/已回避）的在册成员姓名 */
export function independenceMissing(members: MemberLike[], declarations: DeclarationLike[]): string[] {
  const passed = new Set(
    declarations.filter(d => d.reviewStatus === 'PASSED' || d.reviewStatus === 'AVOIDED').map(d => d.memberName)
  );
  return members.filter(m => m.status === 'ACTIVE' && !passed.has(m.name)).map(m => m.name);
}

export type MilestoneAlertLevel = 'NONE' | 'NEAR' | 'OVER';

/** R-PRJ-002 里程碑告警自动判定 */
export function milestoneAlertOf(
  planDate: string,
  actualDate: string | null | undefined,
  today: string
): { alert: MilestoneAlertLevel; delayDays: number; level: '' | '提示' | '警告' | '严重' } {
  if (!planDate) return { alert: 'NONE', delayDays: 0, level: '' };
  if (actualDate) {
    const delay = dateDiffDays(planDate, actualDate);
    if (delay > 0) return { alert: 'OVER', delayDays: delay, level: milestoneLevel(delay) };
    return { alert: 'NONE', delayDays: 0, level: '' };
  }
  const passed = dateDiffDays(planDate, today);
  if (passed > 0) return { alert: 'OVER', delayDays: passed, level: milestoneLevel(passed) };
  if (passed >= -7) return { alert: 'NEAR', delayDays: 0, level: '' };
  return { alert: 'NONE', delayDays: 0, level: '' };
}

/** R-PRJ-002 逾期天数对应告警级别：≥7 提示、≥15 警告、≥30 严重 */
export function milestoneLevel(delayDays: number): '' | '提示' | '警告' | '严重' {
  if (delayDays >= 30) return '严重';
  if (delayDays >= 15) return '警告';
  if (delayDays >= 7) return '提示';
  if (delayDays > 0) return '提示';
  return '';
}

/** R-PRJ-005 审计发现 5C 要素 */
export const FINDING_5C_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'facts', label: '事实（Condition）' },
  { key: 'basis', label: '依据（Criteria）' },
  { key: 'cause', label: '原因（Cause）' },
  { key: 'impact', label: '影响（Consequence）' },
  { key: 'suggestion', label: '建议（Corrective）' }
];

/** R-PRJ-005 返回审计发现缺失的 5C 要素标签 */
export function findingC5Missing(f: Record<string, unknown> | null | undefined): string[] {
  if (!f) return FINDING_5C_FIELDS.map(x => x.label);
  return FINDING_5C_FIELDS.filter(item => !String(f[item.key] ?? '').trim()).map(item => item.label);
}

export interface ArchiveChecklistInput {
  fileCount: number;
  volumes: number;
  reportIssued: boolean;
}

/** R-PRJ-004 归档清单检查项（缺项即阻断提交归档） */
export function archiveChecklist(a: ArchiveChecklistInput): Array<{ key: string; label: string; pass: boolean }> {
  return [
    { key: 'fileCount', label: '电子文件数大于 0', pass: Number(a.fileCount) > 0 },
    { key: 'volumes', label: '案卷数大于 0', pass: Number(a.volumes) > 0 },
    { key: 'report', label: '关联项目审计报告已签发', pass: Boolean(a.reportIssued) }
  ];
}

// ---------------- R-SMP 抽样 ----------------

export interface SampleParamInput {
  popSize: number;
  sampleSize: number;
  confidence: number;
  materiality: number;
  tolerable: number;
}

/** R-SMP-001 抽样参数合法性校验 */
export function sampleParamIssues(p: SampleParamInput): string[] {
  const issues: string[] = [];
  if (!(Number(p.popSize) > 0)) issues.push('总体规模须大于 0');
  if (!(Number(p.sampleSize) > 0)) issues.push('样本量须大于 0');
  if (Number(p.popSize) > 0 && Number(p.sampleSize) > Number(p.popSize)) issues.push('样本量不得超过总体规模');
  if (!(Number(p.confidence) > 0 && Number(p.confidence) < 100)) issues.push('置信水平须在 0–100 之间');
  if (!(Number(p.materiality) > 0)) issues.push('重要性水平须大于 0');
  if (!(Number(p.tolerable) > 0)) issues.push('可容忍误差须大于 0');
  if (Number(p.materiality) > 0 && Number(p.tolerable) > Number(p.materiality)) {
    issues.push('可容忍误差不得超过重要性水平');
  }
  return issues;
}

// ---------------- R-WP / R-EVD 底稿与证据 ----------------

export interface WorkpaperLike {
  code?: string;
  name?: string;
  indexNo?: string;
  preparer?: string;
  prepareDate?: string;
  reviewer?: string;
  reviewStatus?: string;
  conclusion?: string;
  status?: string;
  objective?: string;
  procedureRecord?: string;
  findings?: string;
  conclusionText?: string;
  evidenceIds?: string[];
  records?: Array<{ content?: string }>;
}

/** R-WP-001 底稿要素缺失清单（编制人 / 编制日期 / 审计结论 / 审计记录） */
export function workpaperElementMissing(w: WorkpaperLike): string[] {
  const miss: string[] = [];
  if (!(w.preparer || '').trim()) miss.push('编制人');
  if (!(w.prepareDate || '').trim()) miss.push('编制日期');
  if (!(w.conclusionText || '').trim()) miss.push('审计结论');
  if (!w.records || !w.records.length) miss.push('审计记录');
  return miss;
}

/** R-WP-002 空底稿：目标 / 审计过程 / 发现记录均为空，且没有任何写了内容的审计记录 */
export function workpaperIsEmpty(w: WorkpaperLike): boolean {
  const hasText = [w.objective, w.procedureRecord, w.findings].some(v => (v || '').trim().length > 0);
  const hasRecord = (w.records || []).some(r => (r?.content || '').trim().length > 0);
  return !hasText && !hasRecord;
}

/** R-WP-003 底稿结论与记录矛盾，返回矛盾描述或 null */
export function workpaperContradiction(w: WorkpaperLike): string | null {
  const findings = (w.findings || '').trim();
  if (w.conclusion === 'UNSATISFIED' && !findings) {
    return '结论为「不满足」但未记录例外/发现事项';
  }
  if (w.conclusion === 'SATISFIED' && /例外|不符|偏差|错报|异常/.test(findings)) {
    return '结论为「满足」但发现记录中出现例外/偏差描述';
  }
  return null;
}

/** R-WP-004 索引号重复检测：返回重复的索引号列表 */
export function workpaperIndexDuplicates(wps: WorkpaperLike[]): string[] {
  const seen = new Map<string, number>();
  wps.forEach(w => {
    const idx = (w.indexNo || '').trim();
    if (!idx || idx === '-') return;
    seen.set(idx, (seen.get(idx) || 0) + 1);
  });
  return [...seen.entries()].filter(([, n]) => n > 1).map(([idx]) => idx);
}

/** R-WP-005 日期逻辑问题 */
export function workpaperDateIssue(w: WorkpaperLike, reviewDate?: string, today = todayStr()): string | null {
  if (w.prepareDate && dateDiffDays(w.prepareDate, today) < 0) return '编制日期晚于当前日期';
  if (w.prepareDate && reviewDate && dateDiffDays(w.prepareDate, reviewDate) < 0) return '复核日期早于编制日期';
  return null;
}

/** R-WP-006 底稿是否未关联任何证据 */
export function workpaperNoEvidence(w: WorkpaperLike): boolean {
  return !w.evidenceIds || w.evidenceIds.length === 0;
}

/** R-EVD-001 证据指纹（FNV-1a 32 位，确定性、同输入同结果） */
export function evidenceHash(parts: Array<string | number | null | undefined>): string {
  const text = parts.map(v => String(v ?? '')).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    // FNV-1a 32 位指纹算法本身依赖异或与无符号右移
    /* eslint-disable no-bitwise */
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
    /* eslint-enable no-bitwise */
  }
  return `EVDH-${h.toString(16).padStart(8, '0').toUpperCase()}`;
}

// ---------------- R-REM 整改与问责 ----------------

export const REMEDIATION_DEFAULT_DAYS: Record<string, number> = { MAJOR: 90, LARGER: 60, NORMAL: 30 };

/** R-REM-001 默认整改期限天数：重大 90 / 较大 60 / 一般 30 */
export function remediationDefaultDays(severity?: string): number {
  return REMEDIATION_DEFAULT_DAYS[severity || 'NORMAL'] || 30;
}

/** R-REM-002 逾期天数（未到期为 0） */
export function overdueDays(deadline: string, today = todayStr()): number {
  if (!deadline) return 0;
  return Math.max(0, dateDiffDays(deadline, today));
}

export type EscLevelCode = 'LEVEL1' | 'LEVEL2' | 'LEVEL3' | 'LEVEL4';
export const ESC_LEVEL_ORDER: EscLevelCode[] = ['LEVEL1', 'LEVEL2', 'LEVEL3', 'LEVEL4'];

/** R-REM-002 按逾期天数定级：≥60 四级、≥30 三级、≥15 二级、≥1 一级 */
export function escalationLevelByOverdue(days: number): EscLevelCode | null {
  if (days >= 60) return 'LEVEL4';
  if (days >= 30) return 'LEVEL3';
  if (days >= 15) return 'LEVEL2';
  if (days >= 1) return 'LEVEL1';
  return null;
}

/** 取更高（更严重）的督办理级别 */
export function higherEscLevel(a: EscLevelCode, b: EscLevelCode | null): EscLevelCode {
  if (!b) return a;
  return ESC_LEVEL_ORDER.indexOf(a) >= ESC_LEVEL_ORDER.indexOf(b) ? a : b;
}

export interface MeasureLike {
  measureText: string;
  attachments: string[];
}

/** R-REM-003 措施佐证缺失清单（已填报的措施必须带佐证） */
export function measureEvidenceIssues(measures: MeasureLike[]): string[] {
  const filled = measures.filter(m => (m.measureText || '').trim().length > 0);
  if (!filled.length) return ['尚未填报任何整改措施'];
  const issues: string[] = [];
  filled.forEach((m, i) => {
    if (!m.attachments || !m.attachments.length) {
      issues.push(`措施 ${i + 1}「${m.measureText.trim().slice(0, 16)}」尚无佐证材料`);
    }
  });
  return issues;
}

export interface IssueLike {
  id: string;
  unit: string;
  category: string;
  createdAt?: string;
  status?: string;
}

/** R-REM-005 12 个月内同单位同类别的重复问题候选（排除传入的自身 id） */
export function duplicateIssueCandidates<T extends IssueLike>(
  issues: T[],
  candidate: { id?: string; unit: string; category: string },
  today = todayStr()
): T[] {
  return issues.filter(i => {
    if (candidate.id && i.id === candidate.id) return false;
    if (i.unit !== candidate.unit || i.category !== candidate.category) return false;
    if (!i.createdAt) return true;
    return Math.abs(dateDiffDays(i.createdAt, today)) <= 365;
  });
}

export interface AccountabilityTriggerInput {
  severity: string;
  isDuplicate?: boolean;
  falseRectify?: boolean;
  overdueDays?: number;
}

/** R-REM-006 触发问责的情形说明（无触发返回空数组） */
export function accountabilityTriggers(input: AccountabilityTriggerInput): string[] {
  const reasons: string[] = [];
  if (input.severity === 'MAJOR') reasons.push('重大问题');
  if (input.isDuplicate) reasons.push('重复问题');
  if (input.falseRectify) reasons.push('虚假整改');
  if ((input.overdueDays || 0) >= 60) reasons.push('逾期 60 天');
  return reasons;
}

/** R-REM-008 整改质量评分（0–100）：材料充分性 40% + 真实性 30% + 彻底性 30% */
export function remediationQualityScore(input: {
  measureCount: number;
  measuresWithEvidence: number;
  accepted: boolean;
  isDuplicate?: boolean;
}): number {
  const materiality = input.measureCount > 0 ? Math.round((input.measuresWithEvidence / input.measureCount) * 40) : 0;
  const authenticity = input.accepted ? 30 : 10;
  const thorough = input.isDuplicate ? 5 : 30;
  return Math.max(0, Math.min(100, materiality + authenticity + thorough));
}
