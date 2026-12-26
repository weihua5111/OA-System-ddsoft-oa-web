/**
 * 20261225-chenweihua：W10 质量与档案演示内存库（reactive，模块级单例）。
 * 覆盖：审计质量体系（目标 / 程序文件 / 检查计划 / 检查底稿 / 检查发现）、质量评分（项目 / 部门 / 人员）、
 * 档案借阅与保管、操作日志检索与链校验、保密与密级配置、合规检查。演示态新增 / 审批 / 鉴定 / 校验 /
 * 保存走内存实时改写，resetQaCoreDemo() 复位；返回形状与后台接口一致。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type QaStatus = 'ACTIVE' | 'DONE' | 'PENDING';

export interface QualityObjective {
  id: string;
  code: string;
  title: string;
  year: number;
  owner: string;
  target: string;
  progress: number;
  status: QaStatus;
}

export type DocStatus = 'DRAFT' | 'EFFECTIVE' | 'RETIRED';

export interface ProcedureDoc {
  id: string;
  code: string;
  title: string;
  owner: string;
  version: string;
  status: DocStatus;
  updatedAt: string;
}

export type PlanStatus = 'PLANNED' | 'RUNNING' | 'DONE';

export interface InspectionPlan {
  id: string;
  code: string;
  title: string;
  year: number;
  scope: string;
  owner: string;
  plannedAt: string;
  status: PlanStatus;
}

export type WpStatus = 'DRAFT' | 'REVIEWED' | 'ARCHIVED';

export interface Workpaper {
  id: string;
  code: string;
  title: string;
  planId: string;
  author: string;
  updatedAt: string;
  status: WpStatus;
}

export type FindingLevel = 'MAJOR' | 'IMPORTANT' | 'GENERAL';
export type FindingStatus = 'OPEN' | 'RECTIFYING' | 'CLOSED';

export interface QualityFinding {
  id: string;
  code: string;
  title: string;
  source: string;
  level: FindingLevel;
  owner: string;
  status: FindingStatus;
  date: string;
  amount: number;
}

export type ScoreKind = 'PROJECT' | 'DEPT' | 'PERSON';

export interface ScoreRow {
  id: string;
  name: string;
  org: string;
  plan: number;
  execute: number;
  workpaper: number;
  report: number;
  rectify: number;
  total: number;
  year: number;
  count: number;
}

export type Classify = 'PUBLIC' | 'INTERNAL' | 'SECRET' | 'CONFIDENTIAL';
export type ArchiveStatus = 'IN_LIBRARY' | 'BORROWED' | 'PENDING_BORROW' | 'DESTROYED';

export interface ArchiveItem {
  id: string;
  code: string;
  title: string;
  classify: Classify;
  retention: string;
  location: string;
  status: ArchiveStatus;
  owner: string;
  createdAt: string;
}

export type BorrowStatus = 'APPROVING' | 'APPROVED' | 'REJECTED' | 'RETURNED';

export interface BorrowRecord {
  id: string;
  archiveId: string;
  archiveCode: string;
  borrower: string;
  dept: string;
  purpose: string;
  applyAt: string;
  expectedReturn: string;
  status: BorrowStatus;
  approver: string | null;
  approvedAt: string | null;
  opinion: string | null;
}

export interface AuditLog {
  id: string;
  time: string;
  operator: string;
  operatorName: string;
  action: string;
  objectType: string;
  objectCode: string;
  ip: string;
  result: 'SUCCESS' | 'FAIL';
  detail: string;
  hash: string;
}

export interface SecrecyClass {
  code: Classify;
  name: string;
  desc: string;
  editable: boolean;
}

export interface WatermarkPolicy {
  enabled: boolean;
  template: string;
}

export interface ClassifiedProject {
  id: string;
  code: string;
  name: string;
  classify: Classify;
  owner: string;
  status: 'ACTIVE' | 'ARCHIVED';
}

export interface AbnormalAccess {
  id: string;
  time: string;
  operator: string;
  object: string;
  reason: string;
  result: 'ALLOWED' | 'DENIED';
  level: '提示' | '预警' | '严重';
}

export type CheckCategory = 'POLICY' | 'PROCESS' | 'PERMISSION' | 'LOG';
export type CheckStatus = 'PASS' | 'FAIL' | 'WARN';

export interface ComplianceItem {
  id: string;
  category: CheckCategory;
  name: string;
  checkType: string;
  status: CheckStatus;
  detail: string;
  lastRunAt: string;
  suggestion: string;
}

// ---------------- 枚举映射 ----------------

export const DOC_STATUS_MAP: Record<DocStatus, string> = {
  DRAFT: '草稿',
  EFFECTIVE: '有效',
  RETIRED: '废止'
};

export const PLAN_STATUS_MAP: Record<PlanStatus, string> = {
  PLANNED: '已计划',
  RUNNING: '检查中',
  DONE: '已完成'
};

export const WP_STATUS_MAP: Record<WpStatus, string> = {
  DRAFT: '草稿',
  REVIEWED: '已复核',
  ARCHIVED: '已归档'
};

export const FINDING_LEVEL_MAP: Record<FindingLevel, string> = {
  MAJOR: '重大',
  IMPORTANT: '重要',
  GENERAL: '一般'
};

export const FINDING_STATUS_MAP: Record<FindingStatus, string> = {
  OPEN: '待整改',
  RECTIFYING: '整改中',
  CLOSED: '已闭环'
};

export const CLASSIFY_MAP: Record<Classify, string> = {
  PUBLIC: '公开',
  INTERNAL: '内部',
  SECRET: '秘密',
  CONFIDENTIAL: '机密'
};

export const ARCHIVE_STATUS_MAP: Record<ArchiveStatus, string> = {
  IN_LIBRARY: '在库',
  BORROWED: '已借出',
  PENDING_BORROW: '待借阅',
  DESTROYED: '已销毁'
};

export const BORROW_STATUS_MAP: Record<BorrowStatus, string> = {
  APPROVING: '审批中',
  APPROVED: '已批准',
  REJECTED: '已驳回',
  RETURNED: '已归还'
};

export const CHECK_STATUS_MAP: Record<CheckStatus, string> = {
  PASS: '通过',
  FAIL: '不通过',
  WARN: '提示'
};

export const CHECK_CATEGORY_MAP: Record<CheckCategory, string> = {
  POLICY: '制度',
  PROCESS: '流程',
  PERMISSION: '权限',
  LOG: '日志'
};

// ---------------- 内存状态 ----------------

const state = reactive({
  objectives: [] as QualityObjective[],
  docs: [] as ProcedureDoc[],
  plans: [] as InspectionPlan[],
  workpapers: [] as Workpaper[],
  findings: [] as QualityFinding[],
  scoreProjects: [] as ScoreRow[],
  scoreDepts: [] as ScoreRow[],
  scorePersons: [] as ScoreRow[],
  archives: [] as ArchiveItem[],
  borrows: [] as BorrowRecord[],
  logs: [] as AuditLog[],
  classes: [] as SecrecyClass[],
  watermark: { enabled: true, template: '{用户} · {部门} · {时间}' } as WatermarkPolicy,
  classifiedProjects: [] as ClassifiedProject[],
  abnormalAccess: [] as AbnormalAccess[],
  complianceItems: [] as ComplianceItem[]
});

// ---------------- 播种 / 复位 ----------------

function seedObjectives(): QualityObjective[] {
  return [
    {
      id: 'OBJ-01',
      code: 'QO-2026-01',
      title: '审计项目底稿复核覆盖率',
      year: 2026,
      owner: '审计与风控部',
      target: '底稿复核覆盖率 100%，三级复核留痕完整',
      progress: 92,
      status: 'ACTIVE'
    },
    {
      id: 'OBJ-02',
      code: 'QO-2026-02',
      title: '审计报告一次通过率',
      year: 2026,
      owner: '审计与风控部',
      target: '报告评审一次通过率不低于 90%',
      progress: 84,
      status: 'ACTIVE'
    },
    {
      id: 'OBJ-03',
      code: 'QO-2026-03',
      title: '问题整改闭环跟踪',
      year: 2026,
      owner: '审计与风控部',
      target: '在跟踪问题闭环率不低于 80%',
      progress: 78,
      status: 'ACTIVE'
    },
    {
      id: 'OBJ-04',
      code: 'QO-2026-04',
      title: '审计质量检查计划完成率',
      year: 2026,
      owner: '质量控制岗',
      target: '年度质量检查计划完成率 100%',
      progress: 66,
      status: 'ACTIVE'
    },
    {
      id: 'OBJ-05',
      code: 'QO-2025-01',
      title: '历史问题回头看整改成效',
      year: 2025,
      owner: '审计与风控部',
      target: '上年度遗留问题全部闭环',
      progress: 100,
      status: 'DONE'
    },
    {
      id: 'OBJ-06',
      code: 'QO-2026-05',
      title: '审计档案归档及时率',
      year: 2026,
      owner: '综合档案室',
      target: '项目结束后 30 日内归档',
      progress: 58,
      status: 'PENDING'
    }
  ];
}

function seedDocs(): ProcedureDoc[] {
  return [
    {
      id: 'DOC-01',
      code: 'QP-2026-01',
      title: '内部审计质量控制办法',
      owner: '审计与风控部',
      version: 'V3.2',
      status: 'EFFECTIVE',
      updatedAt: '2026-03-12'
    },
    {
      id: 'DOC-02',
      code: 'QP-2026-02',
      title: '审计项目底稿编制规范',
      owner: '质量控制岗',
      version: 'V2.8',
      status: 'EFFECTIVE',
      updatedAt: '2026-04-20'
    },
    {
      id: 'DOC-03',
      code: 'QP-2026-03',
      title: '审计报告评审与签发规程',
      owner: '审计与风控部',
      version: 'V1.9',
      status: 'EFFECTIVE',
      updatedAt: '2026-05-08'
    },
    {
      id: 'DOC-04',
      code: 'QP-2026-04',
      title: '审计发现问题分级标准',
      owner: '质量控制岗',
      version: 'V2.1',
      status: 'EFFECTIVE',
      updatedAt: '2026-06-15'
    },
    {
      id: 'DOC-05',
      code: 'QP-2026-05',
      title: '审计档案管理细则',
      owner: '综合档案室',
      version: 'V1.4',
      status: 'DRAFT',
      updatedAt: '2026-11-28'
    },
    {
      id: 'DOC-06',
      code: 'QP-2025-03',
      title: '外审与内审协作规程',
      owner: '审计与风控部',
      version: 'V1.2',
      status: 'RETIRED',
      updatedAt: '2025-12-30'
    }
  ];
}

function seedPlans(): InspectionPlan[] {
  return [
    {
      id: 'PLN-01',
      code: 'QIP-2026-01',
      title: '2026 年上半年审计项目质量抽查',
      year: 2026,
      scope: '总部本部及 5 家区域分公司在审项目',
      owner: '质量控制岗',
      plannedAt: '2026-07-10',
      status: 'DONE'
    },
    {
      id: 'PLN-02',
      code: 'QIP-2026-02',
      title: '采购专项审计项目质量检查',
      year: 2026,
      scope: '采购与招投标专项审计项目 6 个',
      owner: '质量控制岗',
      plannedAt: '2026-09-18',
      status: 'DONE'
    },
    {
      id: 'PLN-03',
      code: 'QIP-2026-03',
      title: '工程投资项目底稿质量复核',
      year: 2026,
      scope: '在建工程投资项目审计底稿 9 份',
      owner: '审计与风控部',
      plannedAt: '2026-11-20',
      status: 'RUNNING'
    },
    {
      id: 'PLN-04',
      code: 'QIP-2026-04',
      title: '信息系统专项审计质量检查',
      year: 2026,
      scope: '信息化与系统权限专项项目 4 个',
      owner: '质量控制岗',
      plannedAt: '2026-12-22',
      status: 'RUNNING'
    },
    {
      id: 'PLN-05',
      code: 'QIP-2027-01',
      title: '2027 年一季度审计质量计划预审',
      year: 2027,
      scope: '下年度质量检查方案与样本安排',
      owner: '质量控制岗',
      plannedAt: '2027-01-15',
      status: 'PLANNED'
    }
  ];
}

function seedWorkpapers(): Workpaper[] {
  return [
    {
      id: 'WP-Q01',
      code: 'QW-2026-001',
      title: '采购专项审计底稿 · 询价记录抽查',
      planId: 'PLN-02',
      author: '陈志远',
      updatedAt: '2026-09-20',
      status: 'REVIEWED'
    },
    {
      id: 'WP-Q02',
      code: 'QW-2026-002',
      title: '工程投资项目变更签证复核底稿',
      planId: 'PLN-03',
      author: '林淑华',
      updatedAt: '2026-11-22',
      status: 'REVIEWED'
    },
    {
      id: 'WP-Q03',
      code: 'QW-2026-003',
      title: '费用报销合规性抽查底稿',
      planId: 'PLN-01',
      author: '赵启铭',
      updatedAt: '2026-07-12',
      status: 'ARCHIVED'
    },
    {
      id: 'WP-Q04',
      code: 'QW-2026-004',
      title: '系统权限职责分离检查底稿',
      planId: 'PLN-04',
      author: '黄雅琴',
      updatedAt: '2026-12-20',
      status: 'DRAFT'
    },
    {
      id: 'WP-Q05',
      code: 'QW-2026-005',
      title: '合同履约跟踪抽样复核底稿',
      planId: 'PLN-04',
      author: '周建国',
      updatedAt: '2026-12-18',
      status: 'DRAFT'
    },
    {
      id: 'WP-Q06',
      code: 'QW-2026-006',
      title: '财务共享中心报销抽样底稿',
      planId: 'PLN-01',
      author: '陈志远',
      updatedAt: '2026-07-15',
      status: 'ARCHIVED'
    }
  ];
}

function seedFindings(): QualityFinding[] {
  return [
    {
      id: 'QF-01',
      code: 'QFD-2026-01',
      title: '个别底稿审计证据与结论对应关系不充分',
      source: '项目质量抽查',
      level: 'IMPORTANT',
      owner: '采购中心审计组',
      status: 'RECTIFYING',
      date: '2026-09-25',
      amount: 0
    },
    {
      id: 'QF-02',
      code: 'QFD-2026-02',
      title: '报告问题定性依据引用不够规范',
      source: '报告评审',
      level: 'GENERAL',
      owner: '工程投资审计组',
      status: 'CLOSED',
      date: '2026-07-18',
      amount: 0
    },
    {
      id: 'QF-03',
      code: 'QFD-2026-03',
      title: '部分工作底稿三级复核记录缺失',
      source: '项目质量抽查',
      level: 'IMPORTANT',
      owner: '信息技术审计组',
      status: 'OPEN',
      date: '2026-12-10',
      amount: 0
    },
    {
      id: 'QF-04',
      code: 'QFD-2026-04',
      title: '审计方案与现场实施内容衔接不够紧密',
      source: '质量检查',
      level: 'GENERAL',
      owner: '供应链审计组',
      status: 'OPEN',
      date: '2026-12-08',
      amount: 0
    },
    {
      id: 'QF-05',
      code: 'QFD-2026-05',
      title: '底稿索引与证据附件归档不一致',
      source: '档案归档检查',
      level: 'GENERAL',
      owner: '综合档案室',
      status: 'RECTIFYING',
      date: '2026-11-30',
      amount: 0
    },
    {
      id: 'QF-06',
      code: 'QFD-2025-07',
      title: '上年度遗留：抽样样本说明不完整',
      source: '回头看检查',
      level: 'GENERAL',
      owner: '财务收支审计组',
      status: 'CLOSED',
      date: '2026-03-14',
      amount: 0
    }
  ];
}

function seedScores(): { projects: ScoreRow[]; depts: ScoreRow[]; persons: ScoreRow[] } {
  const projects: ScoreRow[] = [
    {
      id: 'SC-P01',
      name: '采购与招投标专项审计',
      org: '采购中心审计组',
      plan: 92,
      execute: 88,
      workpaper: 90,
      report: 86,
      rectify: 84,
      total: 88,
      year: 2026,
      count: 6
    },
    {
      id: 'SC-P02',
      name: '工程投资项目后评价',
      org: '工程投资审计组',
      plan: 86,
      execute: 84,
      workpaper: 82,
      report: 85,
      rectify: 80,
      total: 83,
      year: 2026,
      count: 5
    },
    {
      id: 'SC-P03',
      name: '财务收支专项审计',
      org: '财务收支审计组',
      plan: 90,
      execute: 87,
      workpaper: 89,
      report: 88,
      rectify: 86,
      total: 88,
      year: 2026,
      count: 7
    },
    {
      id: 'SC-P04',
      name: '信息系统权限专项审计',
      org: '信息技术审计组',
      plan: 78,
      execute: 80,
      workpaper: 76,
      report: 79,
      rectify: 74,
      total: 77,
      year: 2026,
      count: 4
    },
    {
      id: 'SC-P05',
      name: '合同履约专项检查',
      org: '法务合规审计组',
      plan: 82,
      execute: 81,
      workpaper: 80,
      report: 83,
      rectify: 78,
      total: 81,
      year: 2026,
      count: 3
    }
  ];
  const depts: ScoreRow[] = [
    {
      id: 'SC-D01',
      name: '采购中心审计组',
      org: '审计与风控部',
      plan: 90,
      execute: 87,
      workpaper: 88,
      report: 86,
      rectify: 83,
      total: 87,
      year: 2026,
      count: 12
    },
    {
      id: 'SC-D02',
      name: '工程投资审计组',
      org: '审计与风控部',
      plan: 85,
      execute: 83,
      workpaper: 81,
      report: 84,
      rectify: 79,
      total: 82,
      year: 2026,
      count: 9
    },
    {
      id: 'SC-D03',
      name: '财务收支审计组',
      org: '审计与风控部',
      plan: 89,
      execute: 86,
      workpaper: 88,
      report: 87,
      rectify: 85,
      total: 87,
      year: 2026,
      count: 11
    },
    {
      id: 'SC-D04',
      name: '信息技术审计组',
      org: '审计与风控部',
      plan: 77,
      execute: 79,
      workpaper: 75,
      report: 78,
      rectify: 73,
      total: 76,
      year: 2026,
      count: 6
    },
    {
      id: 'SC-D05',
      name: '法务合规审计组',
      org: '审计与风控部',
      plan: 81,
      execute: 80,
      workpaper: 79,
      report: 82,
      rectify: 77,
      total: 80,
      year: 2026,
      count: 5
    }
  ];
  const persons: ScoreRow[] = [
    {
      id: 'SC-E01',
      name: '陈志远',
      org: '审计与风控部',
      plan: 91,
      execute: 89,
      workpaper: 90,
      report: 88,
      rectify: 86,
      total: 89,
      year: 2026,
      count: 8
    },
    {
      id: 'SC-E02',
      name: '林淑华',
      org: '采购中心审计组',
      plan: 84,
      execute: 82,
      workpaper: 83,
      report: 81,
      rectify: 80,
      total: 82,
      year: 2026,
      count: 7
    },
    {
      id: 'SC-E03',
      name: '赵启铭',
      org: '财务收支审计组',
      plan: 88,
      execute: 86,
      workpaper: 87,
      report: 85,
      rectify: 84,
      total: 86,
      year: 2026,
      count: 9
    },
    {
      id: 'SC-E04',
      name: '周建国',
      org: '法务合规审计组',
      plan: 83,
      execute: 81,
      workpaper: 80,
      report: 84,
      rectify: 79,
      total: 81,
      year: 2026,
      count: 5
    },
    {
      id: 'SC-E05',
      name: '黄雅琴',
      org: '信息技术审计组',
      plan: 76,
      execute: 78,
      workpaper: 74,
      report: 77,
      rectify: 72,
      total: 75,
      year: 2026,
      count: 4
    }
  ];
  return { projects, depts, persons };
}

function seedArchives(): ArchiveItem[] {
  return [
    {
      id: 'ARC-01',
      code: 'ARC-2026-01',
      title: '2025 年度财务收支审计档案',
      classify: 'INTERNAL',
      retention: '长期',
      location: 'A 区 -01-03',
      status: 'IN_LIBRARY',
      owner: '综合档案室',
      createdAt: '2026-01-18'
    },
    {
      id: 'ARC-02',
      code: 'ARC-2026-02',
      title: '采购招投标专项审计底稿卷宗',
      classify: 'INTERNAL',
      retention: '30 年',
      location: 'A 区 -02-11',
      status: 'BORROWED',
      owner: '综合档案室',
      createdAt: '2026-04-22'
    },
    {
      id: 'ARC-03',
      code: 'ARC-2026-03',
      title: '工程投资项目后评价报告',
      classify: 'SECRET',
      retention: '长期',
      location: 'B 区 -01-05',
      status: 'PENDING_BORROW',
      owner: '工程投资审计组',
      createdAt: '2026-06-30'
    },
    {
      id: 'ARC-04',
      code: 'ARC-2026-04',
      title: '海外业务合规专项核查卷宗',
      classify: 'CONFIDENTIAL',
      retention: '永久',
      location: 'B 区 -02-01',
      status: 'IN_LIBRARY',
      owner: '法务合规审计组',
      createdAt: '2026-08-14'
    },
    {
      id: 'ARC-05',
      code: 'ARC-2026-05',
      title: '信息系统权限检查记录汇编',
      classify: 'INTERNAL',
      retention: '10 年',
      location: 'A 区 -03-08',
      status: 'IN_LIBRARY',
      owner: '信息技术审计组',
      createdAt: '2026-09-05'
    },
    {
      id: 'ARC-06',
      code: 'ARC-2026-06',
      title: '合同履约跟踪抽样复核底稿',
      classify: 'PUBLIC',
      retention: '10 年',
      location: 'C 区 -01-02',
      status: 'BORROWED',
      owner: '法务合规审计组',
      createdAt: '2026-10-19'
    },
    {
      id: 'ARC-07',
      code: 'ARC-2025-09',
      title: '上年度经济责任审计档案',
      classify: 'SECRET',
      retention: '长期',
      location: 'B 区 -01-09',
      status: 'DESTROYED',
      owner: '综合档案室',
      createdAt: '2025-12-20'
    },
    {
      id: 'ARC-08',
      code: 'ARC-2026-07',
      title: '审计质量检查底稿与评审记录',
      classify: 'INTERNAL',
      retention: '30 年',
      location: 'A 区 -04-06',
      status: 'IN_LIBRARY',
      owner: '质量控制岗',
      createdAt: '2026-11-25'
    }
  ];
}

function seedBorrows(): BorrowRecord[] {
  return [
    {
      id: 'BRW-01',
      archiveId: 'ARC-02',
      archiveCode: 'ARC-2026-02',
      borrower: '林淑华',
      dept: '采购中心审计组',
      purpose: '补充采购专项复核底稿',
      applyAt: '2026-12-18',
      expectedReturn: '2026-12-30',
      status: 'APPROVED',
      approver: '陈志远',
      approvedAt: '2026-12-19',
      opinion: '同意借阅，按期归还。'
    },
    {
      id: 'BRW-02',
      archiveId: 'ARC-03',
      archiveCode: 'ARC-2026-03',
      borrower: '周建国',
      dept: '法务合规审计组',
      purpose: '核对工程后评价结论引用依据',
      applyAt: '2026-12-23',
      expectedReturn: '2027-01-06',
      status: 'APPROVING',
      approver: null,
      approvedAt: null,
      opinion: null
    },
    {
      id: 'BRW-03',
      archiveId: 'ARC-06',
      archiveCode: 'ARC-2026-06',
      borrower: '黄雅琴',
      dept: '信息技术审计组',
      purpose: '对照复核合同履约检查记录',
      applyAt: '2026-12-10',
      expectedReturn: '2026-12-24',
      status: 'APPROVED',
      approver: '周建国',
      approvedAt: '2026-12-11',
      opinion: '同意，仅限内部查阅。'
    },
    {
      id: 'BRW-04',
      archiveId: 'ARC-04',
      archiveCode: 'ARC-2026-04',
      borrower: '王海涛',
      dept: '供应链中心',
      purpose: '业务侧配合说明境外业务背景',
      applyAt: '2026-11-28',
      expectedReturn: '2026-12-08',
      status: 'REJECTED',
      approver: '陈志远',
      approvedAt: '2026-11-29',
      opinion: '机密卷宗非工作需要，不予借阅。'
    },
    {
      id: 'BRW-05',
      archiveId: 'ARC-01',
      archiveCode: 'ARC-2026-01',
      borrower: '赵启铭',
      dept: '财务收支审计组',
      purpose: '年度审计报告归档复核',
      applyAt: '2026-06-12',
      expectedReturn: '2026-06-22',
      status: 'RETURNED',
      approver: '陈志远',
      approvedAt: '2026-06-12',
      opinion: '同意借阅。'
    }
  ];
}

function seedLogs(): AuditLog[] {
  const rows: Array<[string, string, string, string, string, string, string, string, string]> = [
    [
      '2026-12-25 09:12:34',
      '陈志远',
      'audit_chen',
      '查看',
      '审计报告',
      'RPT-2026-118',
      '10.12.8.21',
      'SUCCESS',
      '打开审计报告详情并导出 PDF'
    ],
    [
      '2026-12-25 08:58:07',
      '林淑华',
      'audit_lin',
      '编辑',
      '检查底稿',
      'QW-2026-004',
      '10.12.8.35',
      'SUCCESS',
      '更新底稿复核记录'
    ],
    [
      '2026-12-24 17:41:52',
      '黄雅琴',
      'audit_huang',
      '导出',
      '问题清单',
      'FD-2026-112',
      '10.12.9.18',
      'SUCCESS',
      '按单位导出问题台账'
    ],
    [
      '2026-12-24 16:20:18',
      '赵启铭',
      'audit_zhao',
      '登录',
      '账号',
      'audit_zhao',
      '10.12.8.44',
      'SUCCESS',
      '账号密码登录成功'
    ],
    [
      '2026-12-24 15:03:46',
      '王海涛',
      'audit_wang',
      '查看',
      '涉密卷宗',
      'ARC-2026-04',
      '10.12.10.7',
      'FAIL',
      '无权限访问机密卷宗，操作被拦截'
    ],
    [
      '2026-12-23 14:36:29',
      '周建国',
      'audit_zhou',
      '签发',
      '要情专报',
      'YB-2026-017',
      '10.12.9.22',
      'SUCCESS',
      '专报签发并登记批示'
    ],
    [
      '2026-12-23 11:15:03',
      '陈志远',
      'audit_chen',
      '审批',
      '借阅申请',
      'BRW-01',
      '10.12.8.21',
      'SUCCESS',
      '批准档案借阅申请'
    ],
    [
      '2026-12-22 10:47:55',
      '林淑华',
      'audit_lin',
      '删除',
      '质量发现',
      'QFD-2026-04',
      '10.12.8.35',
      'FAIL',
      '非当前记录责任人，删除被拒绝'
    ],
    [
      '2026-12-22 09:30:11',
      '赵启铭',
      'audit_zhao',
      '下载',
      '审计档案',
      'ARC-2026-01',
      '10.12.8.44',
      'SUCCESS',
      '下载档案归档复核清单'
    ],
    [
      '2026-12-21 18:05:40',
      '黄雅琴',
      'audit_huang',
      '配置',
      '权限角色',
      'ROLE-AUDIT-03',
      '10.12.9.18',
      'SUCCESS',
      '调整系统审计组角色权限'
    ]
  ];
  let prevHash = 'GENESIS';
  return rows.map((r, i) => {
    const item: Omit<AuditLog, 'hash'> = {
      id: `LOG-${String(i + 1).padStart(3, '0')}`,
      time: r[0],
      operator: r[1],
      operatorName: r[2],
      action: r[3],
      objectType: r[4],
      objectCode: r[5],
      ip: r[6],
      result: r[7] as 'SUCCESS' | 'FAIL',
      detail: r[8]
    };
    const hash = demoHash(`${prevHash}|${logPayload(item)}`);
    prevHash = hash;
    return { ...item, hash };
  });
}

/** 日志链规范化载荷（字段顺序固定，供播种与校验共用） */
function logPayload(log: Omit<AuditLog, 'hash'>): string {
  return JSON.stringify({
    id: log.id,
    time: log.time,
    operator: log.operator,
    operatorName: log.operatorName,
    action: log.action,
    objectType: log.objectType,
    objectCode: log.objectCode,
    ip: log.ip,
    result: log.result,
    detail: log.detail
  });
}

/** 演示态同步哈希（双趟滚动哈希，输出 40 位十六进制；仅用于内存演示链完整性校验） */
function demoHash(input: string): string {
  const MOD = 4294967296;
  const roll = (text: string, seed: number, factor: number): number => {
    let h = seed % MOD;
    for (let i = 0; i < text.length; i += 1) {
      const product = Math.imul(h + text.charCodeAt(i), factor);
      h = ((product % MOD) + MOD) % MOD;
    }
    return h;
  };
  const a = roll(input, 2166136261, 16777619).toString(16).padStart(8, '0');
  const reversed = input.split('').reverse().join('');
  const b = roll(reversed, 2654435769, 2246822519).toString(16).padStart(8, '0');
  return `${a}${b}${a}${b}${a}`;
}

function seedClasses(): SecrecyClass[] {
  return [
    { code: 'PUBLIC', name: '公开', desc: '可对外公开的一般性审计信息', editable: true },
    { code: 'INTERNAL', name: '内部', desc: '仅限公司内部使用的过程性资料', editable: true },
    { code: 'SECRET', name: '秘密', desc: '涉及敏感经营与人员信息，限授权范围查阅', editable: true },
    { code: 'CONFIDENTIAL', name: '机密', desc: '核心敏感事项，须经审批并全程留痕', editable: false }
  ];
}

function seedClassifiedProjects(): ClassifiedProject[] {
  return [
    {
      id: 'CP-01',
      code: 'CMP-2026-01',
      name: '海外业务合规专项核查',
      classify: 'CONFIDENTIAL',
      owner: '法务合规审计组',
      status: 'ACTIVE'
    },
    {
      id: 'CP-02',
      code: 'CMP-2026-02',
      name: '经济责任审计项目',
      classify: 'SECRET',
      owner: '审计与风控部',
      status: 'ACTIVE'
    },
    {
      id: 'CP-03',
      code: 'CMP-2026-03',
      name: '重大投资后评价专项',
      classify: 'SECRET',
      owner: '工程投资审计组',
      status: 'ACTIVE'
    },
    {
      id: 'CP-04',
      code: 'CMP-2026-04',
      name: '供应商集中度专项调研',
      classify: 'INTERNAL',
      owner: '供应链审计组',
      status: 'ARCHIVED'
    },
    {
      id: 'CP-05',
      code: 'CMP-2025-06',
      name: '上年度离任交接核查卷宗',
      classify: 'CONFIDENTIAL',
      owner: '综合档案室',
      status: 'ARCHIVED'
    }
  ];
}

function seedAbnormal(): AbnormalAccess[] {
  return [
    {
      id: 'AB-01',
      time: '2026-12-24 15:03:46',
      operator: '王海涛',
      object: 'ARC-2026-04 海外业务合规专项核查卷宗',
      reason: '无机密卷宗访问权限',
      result: 'DENIED',
      level: '严重'
    },
    {
      id: 'AB-02',
      time: '2026-12-22 11:15:03',
      operator: '林淑华',
      object: 'QFD-2026-04 质量发现记录',
      reason: '非记录责任人尝试删除',
      result: 'DENIED',
      level: '预警'
    },
    {
      id: 'AB-03',
      time: '2026-12-21 18:05:40',
      operator: '黄雅琴',
      object: 'ROLE-AUDIT-03 角色权限',
      reason: '非管理员调整权限配置',
      result: 'ALLOWED',
      level: '提示'
    },
    {
      id: 'AB-04',
      time: '2026-12-18 10:22:19',
      operator: '赵启铭',
      object: 'ARC-2026-07 审计质量检查底稿',
      reason: '非工作时间批量下载',
      result: 'ALLOWED',
      level: '预警'
    },
    {
      id: 'AB-05',
      time: '2026-12-15 09:48:30',
      operator: '周建国',
      object: 'CMP-2026-01 海外业务合规专项',
      reason: '跨部门查阅涉密项目',
      result: 'ALLOWED',
      level: '提示'
    }
  ];
}

function seedCompliance(): ComplianceItem[] {
  return [
    {
      id: 'CC-01',
      category: 'POLICY',
      name: '审计制度是否现行有效',
      checkType: '制度有效性比对',
      status: 'PASS',
      detail: '在册程序文件均为有效版本，废止版本已归档隔离。',
      lastRunAt: '2026-12-25 09:00',
      suggestion: '保持年度制度版本复核节奏。'
    },
    {
      id: 'CC-02',
      category: 'PROCESS',
      name: '审计方案与现场实施衔接',
      checkType: '流程节点完整性',
      status: 'WARN',
      detail: '抽查 4 个项目，1 个项目方案调整未在底稿中留痕。',
      lastRunAt: '2026-12-25 09:00',
      suggestion: '补充方案变更审批与底稿记录。'
    },
    {
      id: 'CC-03',
      category: 'PERMISSION',
      name: '账号职责分离与离岗回收',
      checkType: '权限矩阵比对',
      status: 'FAIL',
      detail: '发现 2 个岗位录入与复核权限未分离，3 个离岗账号未回收。',
      lastRunAt: '2026-12-25 09:00',
      suggestion: '按职责分离规则调整权限并回收离岗账号。'
    },
    {
      id: 'CC-04',
      category: 'LOG',
      name: '操作日志留痕完整性',
      checkType: '日志链哈希校验',
      status: 'PASS',
      detail: '近 30 日操作日志链哈希连续，未发现断链或篡改。',
      lastRunAt: '2026-12-25 09:00',
      suggestion: '维持日志定期链校验。'
    },
    {
      id: 'CC-05',
      category: 'POLICY',
      name: '问题分级标准执行一致性',
      checkType: '分级标准抽样比对',
      status: 'WARN',
      detail: '抽查问题定性，2 项分级与标准口径存在偏差。',
      lastRunAt: '2026-12-25 09:00',
      suggestion: '组织分级标准口径复训。'
    },
    {
      id: 'CC-06',
      category: 'PROCESS',
      name: '报告评审与签发流程',
      checkType: '流程节点完整性',
      status: 'PASS',
      detail: '报告三级复核与签发记录完整，节点时限符合规程。',
      lastRunAt: '2026-12-25 09:00',
      suggestion: '保持现有评审流程。'
    },
    {
      id: 'CC-07',
      category: 'LOG',
      name: '敏感操作二次确认',
      checkType: '敏感操作审计',
      status: 'FAIL',
      detail: '删除与导出操作存在 2 例未要求二次确认的记录。',
      lastRunAt: '2026-12-25 09:00',
      suggestion: '敏感操作补充确认环节与审批留痕。'
    }
  ];
}

export function resetQaCoreDemo(): void {
  state.objectives = seedObjectives();
  state.docs = seedDocs();
  state.plans = seedPlans();
  state.workpapers = seedWorkpapers();
  state.findings = seedFindings();
  const s = seedScores();
  state.scoreProjects = s.projects;
  state.scoreDepts = s.depts;
  state.scorePersons = s.persons;
  state.archives = seedArchives();
  state.borrows = seedBorrows();
  state.logs = seedLogs();
  state.classes = seedClasses();
  state.watermark = { enabled: true, template: '{用户} · {部门} · {时间}' };
  state.classifiedProjects = seedClassifiedProjects();
  state.abnormalAccess = seedAbnormal();
  state.complianceItems = seedCompliance();
}

resetQaCoreDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 8): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 8);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 质量体系 ----------------

export function programObjectives(): QualityObjective[] {
  return [...state.objectives];
}

export function programDocs(params: { status?: DocStatus | null; keyword?: string }): ProcedureDoc[] {
  let list = [...state.docs];
  if (params.status) list = list.filter(d => d.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(d => kw(d.title).includes(text) || kw(d.code).includes(text) || kw(d.owner).includes(text));
  return list;
}

export function programPlans(params: { status?: PlanStatus | null; keyword?: string }): InspectionPlan[] {
  let list = [...state.plans];
  if (params.status) list = list.filter(p => p.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(p => kw(p.title).includes(text) || kw(p.code).includes(text) || kw(p.owner).includes(text));
  return list;
}

export function programWorkpapers(params: { planId?: string; keyword?: string }): Workpaper[] {
  let list = [...state.workpapers];
  if (params.planId) list = list.filter(w => w.planId === params.planId);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(w => kw(w.title).includes(text) || kw(w.code).includes(text) || kw(w.author).includes(text));
  return list;
}

export function programFindings(params: {
  level?: FindingLevel | null;
  status?: FindingStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<QualityFinding> {
  let list = [...state.findings];
  if (params.level) list = list.filter(f => f.level === params.level);
  if (params.status) list = list.filter(f => f.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(f => kw(f.title).includes(text) || kw(f.code).includes(text) || kw(f.owner).includes(text));
  list.sort((a, b) => b.date.localeCompare(a.date));
  return paginate(list, params.pageNum, params.pageSize);
}

export function planCreate(cmd: { title: string; scope: string; owner: string; plannedAt: string }): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-QA-400 检查计划标题不能为空');
  const id = `PLN-${String(state.plans.length + 1).padStart(2, '0')}`;
  state.plans.unshift({
    id,
    code: `QIP-2026-${String(state.plans.length + 1).padStart(2, '0')}`,
    title,
    year: 2026,
    scope: cmd.scope || '未界定范围',
    owner: cmd.owner || '未登记部门',
    plannedAt: cmd.plannedAt || '2026-12-25',
    status: 'PLANNED'
  });
  return id;
}

export function findingRegister(cmd: { title: string; source: string; level: FindingLevel; owner: string }): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-QA-400 发现事项标题不能为空');
  const id = `QF-${String(state.findings.length + 1).padStart(2, '0')}`;
  state.findings.unshift({
    id,
    code: `QFD-2026-${String(state.findings.length + 1).padStart(2, '0')}`,
    title,
    source: cmd.source || '质量检查',
    level: cmd.level,
    owner: cmd.owner || '未登记部门',
    status: 'OPEN',
    date: '2026-12-25',
    amount: 0
  });
  return id;
}

// ---------------- 质量评分 ----------------

function scoreSource(kind: ScoreKind): ScoreRow[] {
  if (kind === 'PROJECT') return state.scoreProjects;
  if (kind === 'DEPT') return state.scoreDepts;
  return state.scorePersons;
}

export function scoreRows(kind: ScoreKind, year?: number): ScoreRow[] {
  const source = scoreSource(kind);
  return source
    .filter(r => !year || r.year === year)
    .map((r, idx) => ({ ...r, total: r.total, rank: idx + 1 }))
    .sort((a, b) => b.total - a.total);
}

// ---------------- 档案借阅与保管 ----------------

export function archivePage(params: {
  classify?: Classify | null;
  status?: ArchiveStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ArchiveItem> {
  let list = [...state.archives];
  if (params.classify) list = list.filter(a => a.classify === params.classify);
  if (params.status) list = list.filter(a => a.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(a => kw(a.title).includes(text) || kw(a.code).includes(text) || kw(a.owner).includes(text));
  return paginate(list, params.pageNum, params.pageSize);
}

export function archiveDetail(id: string): ArchiveItem {
  const a = state.archives.find(x => x.id === id);
  if (!a) throw new Error('AUD-QA-404 档案不存在');
  return { ...a };
}

export function borrowList(archiveId?: string): BorrowRecord[] {
  let list = [...state.borrows];
  if (archiveId) list = list.filter(b => b.archiveId === archiveId);
  return list.sort((a, b) => b.applyAt.localeCompare(a.applyAt));
}

export function borrowApply(cmd: {
  archiveId: string;
  borrower: string;
  dept: string;
  purpose: string;
  expectedReturn: string;
}): string {
  const a = state.archives.find(x => x.id === cmd.archiveId);
  if (!a) throw new Error('AUD-QA-404 档案不存在');
  if (a.status === 'DESTROYED') throw new Error('AUD-QA-409 已销毁档案不可借阅');
  if (!cmd.borrower.trim()) throw new Error('AUD-QA-400 借阅人不能为空');
  const id = `BRW-${String(state.borrows.length + 1).padStart(2, '0')}`;
  state.borrows.unshift({
    id,
    archiveId: a.id,
    archiveCode: a.code,
    borrower: cmd.borrower.trim(),
    dept: cmd.dept || '未登记部门',
    purpose: cmd.purpose || '工作查阅',
    applyAt: '2026-12-25',
    expectedReturn: cmd.expectedReturn || '2027-01-10',
    status: 'APPROVING',
    approver: null,
    approvedAt: null,
    opinion: null
  });
  a.status = 'PENDING_BORROW';
  return id;
}

export function borrowApprove(id: string, decision: 'APPROVED' | 'REJECTED', opinion: string): void {
  const b = state.borrows.find(x => x.id === id);
  if (!b) throw new Error('AUD-QA-404 借阅申请不存在');
  if (b.status !== 'APPROVING') throw new Error('AUD-QA-409 当前状态不可审批');
  b.status = decision;
  b.approver = '陈志远';
  b.approvedAt = '2026-12-25';
  b.opinion = opinion || (decision === 'APPROVED' ? '同意借阅。' : '不予借阅。');
  const a = state.archives.find(x => x.id === b.archiveId);
  if (a) a.status = decision === 'APPROVED' ? 'BORROWED' : 'IN_LIBRARY';
}

export function borrowReturn(id: string): void {
  const b = state.borrows.find(x => x.id === id);
  if (!b) throw new Error('AUD-QA-404 借阅记录不存在');
  if (b.status !== 'APPROVED') throw new Error('AUD-QA-409 仅已批准借阅可登记归还');
  b.status = 'RETURNED';
  const a = state.archives.find(x => x.id === b.archiveId);
  if (a) a.status = 'IN_LIBRARY';
}

export function destroyAppraisal(id: string): void {
  const a = state.archives.find(x => x.id === id);
  if (!a) throw new Error('AUD-QA-404 档案不存在');
  if (a.status === 'DESTROYED') throw new Error('AUD-QA-409 档案已鉴定销毁');
  if (a.classify === 'CONFIDENTIAL') throw new Error('AUD-QA-409 机密档案须经专项审批，不可直接鉴定销毁');
  a.status = 'DESTROYED';
}

// ---------------- 操作日志 ----------------

export function logPage(params: {
  operator?: string;
  action?: string;
  objectType?: string;
  result?: 'SUCCESS' | 'FAIL' | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditLog> {
  let list = [...state.logs];
  if (params.operator)
    list = list.filter(
      l => kw(l.operatorName).includes(kw(params.operator!)) || kw(l.operator).includes(kw(params.operator!))
    );
  if (params.action) list = list.filter(l => l.action === params.action);
  if (params.objectType) list = list.filter(l => l.objectType === params.objectType);
  if (params.result) list = list.filter(l => l.result === params.result);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(
      l => kw(l.objectCode).includes(text) || kw(l.detail).includes(text) || kw(l.operatorName).includes(text)
    );
  return paginate(list, params.pageNum, params.pageSize);
}

export function logDetail(id: string): AuditLog {
  const l = state.logs.find(x => x.id === id);
  if (!l) throw new Error('AUD-QA-404 日志记录不存在');
  return { ...l };
}

export function logVerify(): { hash: string; count: number; ok: boolean } {
  let prevHash = 'GENESIS';
  let ok = state.logs.length > 0;
  let lastHash = '';
  for (const log of state.logs) {
    const expect = demoHash(`${prevHash}|${logPayload(log)}`);
    if (log.hash !== expect) ok = false;
    prevHash = log.hash;
    lastHash = log.hash;
  }
  return { hash: lastHash || demoHash('EMPTY'), count: state.logs.length, ok };
}

// ---------------- 保密与密级 ----------------

export function secrecyClasses(): SecrecyClass[] {
  return [...state.classes];
}

export function secrecyWatermark(): WatermarkPolicy {
  return { ...state.watermark };
}

export function secrecyProjects(params: { classify?: Classify | null; keyword?: string }): ClassifiedProject[] {
  let list = [...state.classifiedProjects];
  if (params.classify) list = list.filter(p => p.classify === params.classify);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(p => kw(p.name).includes(text) || kw(p.code).includes(text) || kw(p.owner).includes(text));
  return list;
}

export function secrecyAbnormal(): AbnormalAccess[] {
  return [...state.abnormalAccess];
}

export function secrecySaveClasses(cmd: Array<{ code: Classify; name: string; desc: string }>): void {
  cmd.forEach(c => {
    const target = state.classes.find(x => x.code === c.code);
    if (!target || !target.editable) return;
    target.name = c.name || target.name;
    target.desc = c.desc || target.desc;
  });
}

export function secrecySaveWatermark(cmd: WatermarkPolicy): void {
  state.watermark = { enabled: cmd.enabled, template: cmd.template || state.watermark.template };
}

// ---------------- 合规检查 ----------------

export function complianceItems(): ComplianceItem[] {
  return [...state.complianceItems];
}

export function complianceDetail(id: string): ComplianceItem {
  const it = state.complianceItems.find(x => x.id === id);
  if (!it) throw new Error('AUD-QA-404 检查项不存在');
  return { ...it };
}

export function complianceRun(): { runAt: string; pass: number; fail: number; warn: number } {
  let pass = 0;
  let fail = 0;
  let warn = 0;
  state.complianceItems.forEach(it => {
    if (it.status === 'PASS') pass += 1;
    else if (it.status === 'FAIL') fail += 1;
    else warn += 1;
    it.lastRunAt = '2026-12-25 09:00';
  });
  return { runAt: '2026-12-25 09:00', pass, fail, warn };
}

export function complianceCreateRemediation(id: string): void {
  const it = state.complianceItems.find(x => x.id === id);
  if (!it) throw new Error('AUD-QA-404 检查项不存在');
  if (it.status === 'PASS') throw new Error('AUD-QA-409 检查通过事项无需生成整改');
  it.suggestion = `${it.suggestion}（已生成整改事项，待跟踪闭环）`;
}
