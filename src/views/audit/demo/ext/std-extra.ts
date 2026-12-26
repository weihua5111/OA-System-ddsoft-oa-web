/**
 * 20261225-chenweihua：W26 标准库增量演示内存库（reactive，模块级单例）。
 * 覆盖：标准覆盖看板（覆盖指标 / 领域覆盖率 / 缺口记录）、业务领域门户（领域卡片 + 条目/风险/控制/缺陷明细）、
 * 内控手册版本管理（版本列表 + 字段级 diff）、六维贯通关联视图（主对象链路 + 关联清单）。
 * 演示态派单 / 关闭 / 建版 / 提交审批 / 审批发布 / 重建链路实时改写本内存库，resetStdExtraDemo() 复位；
 * 校验 throw new Error('中文原因')，由 http-client local 转 reject。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type GapDim = 'POLICY' | 'GUIDELINE' | 'OBLIGATION' | 'RISK' | 'CONTROL' | 'RCM';
export type GapStatus = 'TODO' | 'DISPATCHED' | 'CLOSED';
export type VersionStatus = 'DRAFT' | 'REVIEWING' | 'PUBLISHED' | 'ARCHIVED';
export type MainType = 'HANDBOOK' | 'RISK' | 'CONTROL' | 'POLICY' | 'OBLIGATION';
export type DimKey = 'POLICY' | 'OBLIGATION' | 'HANDBOOK' | 'RISK' | 'CONTROL' | 'RCM';
export type DiffChangeType = 'ADD' | 'MODIFY' | 'DELETE';

export interface CoverageOverview {
  policyRate: number;
  guidelineRate: number;
  obligationRate: number;
  riskRate: number;
  controlRate: number;
  rcmPairs: number;
  totalItems: number;
  totalGaps: number;
}

export interface DomainCoverage {
  id: string;
  code: string;
  name: string;
  dept: string;
  ownerName: string;
  itemCount: number;
  riskCount: number;
  controlCount: number;
  gapCount: number;
  coverageRate: number;
  rates: Record<DimKey, number>;
}

export interface GapRecord {
  id: string;
  code: string;
  objectCode: string;
  objectName: string;
  domainCode: string;
  domainName: string;
  missingDim: GapDim;
  suggestion: string;
  status: GapStatus;
  ownerName: string;
  createdAt: string;
}

export interface PortalEntry {
  code: string;
  name: string;
  grade: string;
  status: string;
  ownerName: string;
}

export interface PortalDomain {
  id: string;
  code: string;
  name: string;
  dept: string;
  ownerName: string;
  itemCount: number;
  riskCount: number;
  controlCount: number;
  defectCount: number;
  coverageRate: number;
  items: PortalEntry[];
  risks: PortalEntry[];
  controls: PortalEntry[];
  defects: PortalEntry[];
}

export interface StdVersion {
  id: string;
  code: string;
  name: string;
  publishDate: string;
  authorName: string;
  approverName: string;
  itemCount: number;
  status: VersionStatus;
  changeSummary: string;
}

export interface DiffItem {
  id: string;
  itemCode: string;
  field: string;
  oldValue: string;
  newValue: string;
  changeType: DiffChangeType;
}

export interface TraceNode {
  code: string;
  name: string;
  linked: boolean;
}

export interface TraceRelation {
  dimension: DimKey;
  objectCode: string;
  objectName: string;
  relation: string;
  note: string;
  linked: boolean;
}

export interface TraceGroup {
  mainType: MainType;
  mainCode: string;
  mainName: string;
  columns: Record<DimKey, TraceNode[]>;
  relations: TraceRelation[];
}

export interface TraceOption {
  mainType: MainType;
  mainCode: string;
  mainName: string;
}

export interface VersionCreateCmd {
  code: string;
  name: string;
  changeSummary: string;
}

// ---------------- 枚举映射（页面直出中文） ----------------

export const GAP_DIM_MAP: Record<GapDim, string> = {
  POLICY: '无制度',
  GUIDELINE: '无指引',
  OBLIGATION: '无义务',
  RISK: '无风险',
  CONTROL: '无控制',
  RCM: '无 RCM 覆盖'
};

export const GAP_DIM_OPTIONS: Array<{ label: string; value: GapDim }> = (Object.keys(GAP_DIM_MAP) as GapDim[]).map(
  k => ({ label: GAP_DIM_MAP[k], value: k })
);

export const GAP_STATUS_MAP: Record<GapStatus, string> = {
  TODO: '待补建',
  DISPATCHED: '已派单',
  CLOSED: '已关闭'
};

export const VERSION_STATUS_MAP: Record<VersionStatus, string> = {
  DRAFT: '草稿',
  REVIEWING: '审批中',
  PUBLISHED: '已发布',
  ARCHIVED: '已归档'
};

export const VERSION_STATUS_OPTIONS: Array<{ label: string; value: VersionStatus }> = (
  Object.keys(VERSION_STATUS_MAP) as VersionStatus[]
).map(k => ({ label: VERSION_STATUS_MAP[k], value: k }));

export const MAIN_TYPE_MAP: Record<MainType, string> = {
  HANDBOOK: '手册条目',
  RISK: '风险',
  CONTROL: '控制',
  POLICY: '制度',
  OBLIGATION: '合规义务'
};

export const DIMENSION_MAP: Record<DimKey, string> = {
  POLICY: '制度',
  OBLIGATION: '合规义务',
  HANDBOOK: '手册条目',
  RISK: '风险',
  CONTROL: '控制',
  RCM: 'RCM 矩阵'
};

export const DIFF_TYPE_MAP: Record<DiffChangeType, string> = {
  ADD: '新增',
  MODIFY: '修改',
  DELETE: '删除'
};

// ---------------- 种子数据 ----------------

const DOMAIN_SEED: Array<{
  code: string;
  name: string;
  dept: string;
  ownerName: string;
  itemCount: number;
  riskCount: number;
  controlCount: number;
  gapCount: number;
  coverageRate: number;
  rates: Record<DimKey, number>;
}> = [
  {
    code: 'DOM-01',
    name: '党的建设',
    dept: '党委办公室',
    ownerName: '陈国栋',
    itemCount: 18,
    riskCount: 6,
    controlCount: 9,
    gapCount: 2,
    coverageRate: 92,
    rates: { POLICY: 95, OBLIGATION: 88, HANDBOOK: 100, RISK: 83, CONTROL: 90, RCM: 86 }
  },
  {
    code: 'DOM-02',
    name: '公司治理',
    dept: '董事会办公室',
    ownerName: '林静怡',
    itemCount: 24,
    riskCount: 9,
    controlCount: 14,
    gapCount: 3,
    coverageRate: 88,
    rates: { POLICY: 90, OBLIGATION: 85, HANDBOOK: 100, RISK: 78, CONTROL: 86, RCM: 82 }
  },
  {
    code: 'DOM-03',
    name: '战略规划',
    dept: '战略发展部',
    ownerName: '赵启明',
    itemCount: 15,
    riskCount: 7,
    controlCount: 8,
    gapCount: 3,
    coverageRate: 80,
    rates: { POLICY: 82, OBLIGATION: 70, HANDBOOK: 93, RISK: 72, CONTROL: 75, RCM: 70 }
  },
  {
    code: 'DOM-04',
    name: '财务资金',
    dept: '财务管理部',
    ownerName: '孙雅琴',
    itemCount: 32,
    riskCount: 12,
    controlCount: 22,
    gapCount: 4,
    coverageRate: 90,
    rates: { POLICY: 94, OBLIGATION: 90, HANDBOOK: 100, RISK: 85, CONTROL: 92, RCM: 88 }
  },
  {
    code: 'DOM-05',
    name: '采购与供应链',
    dept: '采购管理部',
    ownerName: '周文斌',
    itemCount: 26,
    riskCount: 11,
    controlCount: 17,
    gapCount: 4,
    coverageRate: 85,
    rates: { POLICY: 88, OBLIGATION: 80, HANDBOOK: 96, RISK: 78, CONTROL: 84, RCM: 79 }
  },
  {
    code: 'DOM-06',
    name: '生产运营',
    dept: '生产运营部',
    ownerName: '吴建军',
    itemCount: 28,
    riskCount: 10,
    controlCount: 16,
    gapCount: 5,
    coverageRate: 82,
    rates: { POLICY: 84, OBLIGATION: 76, HANDBOOK: 93, RISK: 74, CONTROL: 80, RCM: 75 }
  },
  {
    code: 'DOM-07',
    name: '市场营销',
    dept: '市场销售部',
    ownerName: '郑晓梅',
    itemCount: 17,
    riskCount: 6,
    controlCount: 9,
    gapCount: 3,
    coverageRate: 79,
    rates: { POLICY: 76, OBLIGATION: 72, HANDBOOK: 88, RISK: 70, CONTROL: 74, RCM: 68 }
  },
  {
    code: 'DOM-08',
    name: '人力资源',
    dept: '人力资源部',
    ownerName: '黄丽娟',
    itemCount: 21,
    riskCount: 8,
    controlCount: 12,
    gapCount: 3,
    coverageRate: 87,
    rates: { POLICY: 90, OBLIGATION: 84, HANDBOOK: 95, RISK: 80, CONTROL: 86, RCM: 81 }
  },
  {
    code: 'DOM-09',
    name: '信息系统',
    dept: '信息技术部',
    ownerName: '何志强',
    itemCount: 19,
    riskCount: 9,
    controlCount: 13,
    gapCount: 4,
    coverageRate: 81,
    rates: { POLICY: 80, OBLIGATION: 74, HANDBOOK: 90, RISK: 76, CONTROL: 82, RCM: 73 }
  },
  {
    code: 'DOM-10',
    name: '合规与法务',
    dept: '法务合规部',
    ownerName: '罗海燕',
    itemCount: 23,
    riskCount: 10,
    controlCount: 15,
    gapCount: 2,
    coverageRate: 91,
    rates: { POLICY: 93, OBLIGATION: 95, HANDBOOK: 96, RISK: 86, CONTROL: 88, RCM: 87 }
  },
  {
    code: 'DOM-11',
    name: '安全生产',
    dept: '安全环保部',
    ownerName: '梁国平',
    itemCount: 20,
    riskCount: 11,
    controlCount: 14,
    gapCount: 4,
    coverageRate: 83,
    rates: { POLICY: 86, OBLIGATION: 82, HANDBOOK: 90, RISK: 82, CONTROL: 80, RCM: 76 }
  },
  {
    code: 'DOM-12',
    name: '投资管理',
    dept: '投资发展部',
    ownerName: '许文轩',
    itemCount: 14,
    riskCount: 7,
    controlCount: 8,
    gapCount: 3,
    coverageRate: 78,
    rates: { POLICY: 75, OBLIGATION: 70, HANDBOOK: 86, RISK: 72, CONTROL: 72, RCM: 66 }
  },
  {
    code: 'DOM-13',
    name: '工程项目',
    dept: '工程管理部',
    ownerName: '高建军',
    itemCount: 22,
    riskCount: 9,
    controlCount: 13,
    gapCount: 5,
    coverageRate: 80,
    rates: { POLICY: 82, OBLIGATION: 74, HANDBOOK: 91, RISK: 73, CONTROL: 78, RCM: 72 }
  },
  {
    code: 'DOM-14',
    name: '资金税务',
    dept: '财务管理部',
    ownerName: '马晓琳',
    itemCount: 16,
    riskCount: 6,
    controlCount: 10,
    gapCount: 2,
    coverageRate: 89,
    rates: { POLICY: 91, OBLIGATION: 87, HANDBOOK: 94, RISK: 82, CONTROL: 85, RCM: 84 }
  }
];

const GAP_SUGGESTION: Record<GapDim, string[]> = {
  POLICY: [
    '补充对应业务制度并完成审批发布',
    '引用上级单位制度细则，细化本单位执行条款',
    '修订现行制度，补齐业务事项条款缺口'
  ],
  GUIDELINE: [
    '编制岗位操作指引，明确步骤与权限',
    '将内控指引拆分为岗位可执行的操作步骤',
    '补充指引模板、表单与审批节点说明'
  ],
  OBLIGATION: [
    '梳理适用法律法规与监管要求，映射合规义务条目',
    '将外部法规条款转化为内部合规义务清单',
    '对照合规义务清单补全义务映射关系'
  ],
  RISK: ['识别业务事项固有风险并纳入风险库', '补充风险成因、影响与风险等级评估', '将风险地图节点同步纳入风险评估库'],
  CONTROL: [
    '设计预防性/检查性控制措施并指定责任人',
    '补充控制活动描述、执行频率与系统支撑',
    '完善关键控制认定与穿行测试记录'
  ],
  RCM: [
    '在 RCM 矩阵中补全风险与控制的对应关系',
    '将未覆盖风险纳入本年度 RCM 编制范围',
    '核对控制与风险映射，消除重复控制与遗漏风险'
  ]
};

const GAP_OBJECTS: Array<{ code: string; name: string; domainIdx: number; dim: GapDim }> = [
  { code: 'HB-2026-001', name: '董事会议事决策管理', domainIdx: 1, dim: 'POLICY' },
  { code: 'HB-2026-004', name: '重大投资决策审批', domainIdx: 11, dim: 'POLICY' },
  { code: 'HB-2026-007', name: '采购供应商准入评审', domainIdx: 4, dim: 'POLICY' },
  { code: 'HB-2026-011', name: '生产排程与调度', domainIdx: 5, dim: 'POLICY' },
  { code: 'HB-2026-015', name: '营销合同评审', domainIdx: 6, dim: 'POLICY' },
  { code: 'HB-2026-002', name: '资金支付审批流程', domainIdx: 3, dim: 'GUIDELINE' },
  { code: 'HB-2026-005', name: '员工招聘录用流程', domainIdx: 7, dim: 'GUIDELINE' },
  { code: 'HB-2026-009', name: '信息系统权限开通', domainIdx: 8, dim: 'GUIDELINE' },
  { code: 'HB-2026-013', name: '工程变更签证审核', domainIdx: 12, dim: 'GUIDELINE' },
  { code: 'HB-2026-017', name: '税务申报与发票管理', domainIdx: 13, dim: 'GUIDELINE' },
  { code: 'HB-2026-003', name: '关联交易识别与披露', domainIdx: 1, dim: 'OBLIGATION' },
  { code: 'HB-2026-008', name: '合同合规条款审查', domainIdx: 9, dim: 'OBLIGATION' },
  { code: 'HB-2026-012', name: '安全生产合规检查', domainIdx: 10, dim: 'OBLIGATION' },
  { code: 'HB-2026-016', name: '数据安全合规义务', domainIdx: 8, dim: 'OBLIGATION' },
  { code: 'HB-2026-020', name: '环保排放合规管理', domainIdx: 10, dim: 'OBLIGATION' },
  { code: 'HB-2026-006', name: '研发项目立项评审', domainIdx: 2, dim: 'RISK' },
  { code: 'HB-2026-010', name: '存货跌价与呆滞风险', domainIdx: 3, dim: 'RISK' },
  { code: 'HB-2026-014', name: '客户信用额度管理', domainIdx: 6, dim: 'RISK' },
  { code: 'HB-2026-018', name: '工程分包商资质风险', domainIdx: 12, dim: 'RISK' },
  { code: 'HB-2026-021', name: '汇率波动对资金影响', domainIdx: 13, dim: 'RISK' },
  { code: 'HB-2026-019', name: '供应商考核与淘汰', domainIdx: 4, dim: 'CONTROL' },
  { code: 'HB-2026-022', name: '生产质量检验流程', domainIdx: 5, dim: 'CONTROL' },
  { code: 'HB-2026-023', name: '绩效薪酬核算复核', domainIdx: 7, dim: 'CONTROL' },
  { code: 'HB-2026-024', name: '系统日志定期审计', domainIdx: 8, dim: 'CONTROL' },
  { code: 'HB-2026-025', name: '投资可行性复核', domainIdx: 11, dim: 'CONTROL' },
  { code: 'HB-2026-026', name: '采购招标流程覆盖', domainIdx: 4, dim: 'RCM' },
  { code: 'HB-2026-027', name: '生产成本控制覆盖', domainIdx: 5, dim: 'RCM' },
  { code: 'HB-2026-028', name: '销售回款风险覆盖', domainIdx: 6, dim: 'RCM' },
  { code: 'HB-2026-029', name: '用工合规风险覆盖', domainIdx: 7, dim: 'RCM' },
  { code: 'HB-2026-030', name: '工程质量风险覆盖', domainIdx: 12, dim: 'RCM' }
];

const VERSION_SEED: StdVersion[] = [
  {
    id: 'VER-006',
    code: 'V2026.1',
    name: '2026 版内控手册（试行）',
    publishDate: '2026-01-15',
    authorName: '孙雅琴',
    approverName: '陈国栋',
    itemCount: 184,
    status: 'PUBLISHED',
    changeSummary: '依据 2025 年度内控评价结果修订，新增工程项目与信息系统两个领域条目。'
  },
  {
    id: 'VER-005',
    code: 'V2025.4',
    name: '2025 版内控手册（第四版）',
    publishDate: '2025-11-20',
    authorName: '林静怡',
    approverName: '陈国栋',
    itemCount: 176,
    status: 'PUBLISHED',
    changeSummary: '补充合规义务映射条目，调整采购与供应链领域控制活动。'
  },
  {
    id: 'VER-004',
    code: 'V2025.3',
    name: '2025 版内控手册（第三版）',
    publishDate: '2025-08-08',
    authorName: '林静怡',
    approverName: '林静怡',
    itemCount: 171,
    status: 'ARCHIVED',
    changeSummary: '评审反馈修订，完善风险分类与控制频率描述。'
  },
  {
    id: 'VER-003',
    code: 'V2025.2',
    name: '2025 版内控手册（第二版）',
    publishDate: '2025-04-16',
    authorName: '黄丽娟',
    approverName: '陈国栋',
    itemCount: 168,
    status: 'ARCHIVED',
    changeSummary: '人力资源领域条目细化，补充岗位不相容职责分离说明。'
  },
  {
    id: 'VER-002',
    code: 'V2025.1',
    name: '2025 版内控手册（第一版）',
    publishDate: '2025-01-22',
    authorName: '黄丽娟',
    approverName: '林静怡',
    itemCount: 162,
    status: 'ARCHIVED',
    changeSummary: '年度全面修订，完成六维口径对齐。'
  },
  {
    id: 'VER-001',
    code: 'V2026.2',
    name: '2026 版内控手册（修订稿）',
    publishDate: '',
    authorName: '孙雅琴',
    approverName: '',
    itemCount: 184,
    status: 'REVIEWING',
    changeSummary: '拟新增投资管理与资金税务领域条目，调整风险等级认定标准。'
  }
];

const DIFF_SEED: DiffItem[] = [
  {
    id: 'DF-01',
    itemCode: 'HB-2026-031',
    field: '业务事项名称',
    oldValue: '',
    newValue: '境外投资合规审查',
    changeType: 'ADD'
  },
  {
    id: 'DF-02',
    itemCode: 'HB-2026-032',
    field: '业务事项名称',
    oldValue: '',
    newValue: '跨境资金集中支付复核',
    changeType: 'ADD'
  },
  {
    id: 'DF-03',
    itemCode: 'HB-2026-004',
    field: '内控合规要求',
    oldValue: '重大投资须经总经理办公会审议',
    newValue: '重大投资须经董事会审议并出具法律意见',
    changeType: 'MODIFY'
  },
  {
    id: 'DF-04',
    itemCode: 'HB-2026-007',
    field: '合规义务',
    oldValue: '参照采购管理办法执行',
    newValue: '映射《政府采购法》及供应商廉洁从业要求',
    changeType: 'MODIFY'
  },
  {
    id: 'DF-05',
    itemCode: 'HB-2026-011',
    field: '风险分类',
    oldValue: '运营风险',
    newValue: '运营风险 / 安全生产风险',
    changeType: 'MODIFY'
  },
  {
    id: 'DF-06',
    itemCode: 'HB-2026-019',
    field: '控制频率',
    oldValue: '年度考核',
    newValue: '季度考核 + 年度复核',
    changeType: 'MODIFY'
  },
  {
    id: 'DF-07',
    itemCode: 'HB-2025-118',
    field: '业务事项名称',
    oldValue: '临时采购询价',
    newValue: '',
    changeType: 'DELETE'
  },
  {
    id: 'DF-08',
    itemCode: 'HB-2025-120',
    field: '内控指引',
    oldValue: '参照旧版采购指引执行',
    newValue: '',
    changeType: 'DELETE'
  },
  { id: 'DF-09', itemCode: 'HB-2026-026', field: '关键控制标识', oldValue: '否', newValue: '是', changeType: 'MODIFY' },
  {
    id: 'DF-10',
    itemCode: 'HB-2026-033',
    field: '合规义务',
    oldValue: '',
    newValue: '映射数据安全法及个人信息保护要求',
    changeType: 'ADD'
  }
];

function buildGapSeeds(): GapRecord[] {
  const rows: GapRecord[] = [];
  GAP_OBJECTS.forEach((g, i) => {
    const domain = DOMAIN_SEED[g.domainIdx];
    let status: GapStatus = 'TODO';
    if (i % 7 === 0) status = 'DISPATCHED';
    else if (i % 11 === 0) status = 'CLOSED';
    const suggestion = GAP_SUGGESTION[g.dim][i % GAP_SUGGESTION[g.dim].length];
    rows.push({
      id: `GAP-${String(i + 1).padStart(3, '0')}`,
      code: `GAP-${String(i + 1).padStart(3, '0')}`,
      objectCode: g.code,
      objectName: g.name,
      domainCode: domain.code,
      domainName: domain.name,
      missingDim: g.dim,
      suggestion,
      status,
      ownerName: domain.ownerName,
      createdAt: `2026-12-${String((i % 20) + 1).padStart(2, '0')}`
    });
  });
  return rows;
}

function buildPortalSeeds(): PortalDomain[] {
  const levelMap = ['高', '中', '低'];
  const statusMap = ['生效中', '生效中', '整改中', '复核中'];
  const riskStatusMap = ['已评估', '已评估', '复核中', '监控中', '已关闭'];
  const defectStatusMap = ['整改中', '待整改', '已关闭', '整改中', '待复核'];
  const kindOf: Record<string, string> = { HB: '条目', RSK: '风险', CTL: '控制', DEF: '缺陷' };
  return DOMAIN_SEED.map((d, idx) => {
    const build = (prefix: string, statusPool: string[], base: number): PortalEntry[] =>
      [1, 2, 3, 4, 5].map((n, k) => ({
        code: `${prefix}-2026-${String(base + n).padStart(prefix === 'HB' ? 3 : 4, '0')}`,
        name: `${d.name}${kindOf[prefix]}事项${n}`,
        grade: levelMap[(idx + k) % 3],
        status: statusPool[k % statusPool.length],
        ownerName: d.ownerName
      }));
    const items = build('HB', '条目', statusMap, idx * 5);
    const risks = build('RSK', '风险', riskStatusMap, idx * 5);
    const controls = build('CTL', '控制', statusMap, idx * 5);
    const defects = build('DEF', '缺陷', defectStatusMap, idx * 5);
    return {
      id: d.code,
      code: d.code,
      name: d.name,
      dept: d.dept,
      ownerName: d.ownerName,
      itemCount: d.itemCount,
      riskCount: d.riskCount,
      controlCount: d.controlCount,
      defectCount: defects.length,
      coverageRate: d.coverageRate,
      items,
      risks,
      controls,
      defects
    };
  });
}

const TRACE_GROUPS: TraceGroup[] = [
  {
    mainType: 'HANDBOOK',
    mainCode: 'HB-2026-001',
    mainName: '董事会议事决策管理',
    columns: {
      POLICY: [
        { code: 'ZD-2026-001', name: '董事会议事规则', linked: true },
        { code: 'ZD-2026-002', name: '三重一大决策制度', linked: true }
      ],
      OBLIGATION: [
        { code: 'CMP-OBL-001', name: '公司法治理义务', linked: true },
        { code: 'CMP-OBL-002', name: '信息披露义务', linked: true }
      ],
      HANDBOOK: [{ code: 'HB-2026-001', name: '董事会议事决策管理', linked: true }],
      RISK: [
        { code: 'RSK-2026-0001', name: '决策程序不合规风险', linked: true },
        { code: 'RSK-2026-0002', name: '重大事项漏报风险', linked: false }
      ],
      CONTROL: [
        { code: 'CTL-2026-0001', name: '会议议题会前审核', linked: true },
        { code: 'CTL-2026-0002', name: '决议事项复核归档', linked: true }
      ],
      RCM: [{ code: 'RCM-2026-001', name: '治理与决策控制矩阵', linked: true }]
    },
    relations: [
      {
        dimension: 'POLICY',
        objectCode: 'ZD-2026-001',
        objectName: '董事会议事规则',
        relation: '依据制度',
        note: '条目条款源自议事规则第三章',
        linked: true
      },
      {
        dimension: 'OBLIGATION',
        objectCode: 'CMP-OBL-001',
        objectName: '公司法治理义务',
        relation: '合规映射',
        note: '对应股东会/董事会法定职权',
        linked: true
      },
      {
        dimension: 'RISK',
        objectCode: 'RSK-2026-0001',
        objectName: '决策程序不合规风险',
        relation: '对应风险',
        note: '固有风险等级高',
        linked: true
      },
      {
        dimension: 'RISK',
        objectCode: 'RSK-2026-0002',
        objectName: '重大事项漏报风险',
        relation: '对应风险',
        note: '尚未建立控制映射',
        linked: false
      },
      {
        dimension: 'CONTROL',
        objectCode: 'CTL-2026-0001',
        objectName: '会议议题会前审核',
        relation: '配套控制',
        note: '关键控制，季度穿行测试',
        linked: true
      },
      {
        dimension: 'RCM',
        objectCode: 'RCM-2026-001',
        objectName: '治理与决策控制矩阵',
        relation: '纳入 RCM',
        note: '2026 版矩阵第 12 行',
        linked: true
      }
    ]
  },
  {
    mainType: 'HANDBOOK',
    mainCode: 'HB-2026-002',
    mainName: '资金支付审批流程',
    columns: {
      POLICY: [{ code: 'ZD-2026-003', name: '资金支付管理办法', linked: true }],
      OBLIGATION: [{ code: 'CMP-OBL-003', name: '资金监管要求', linked: false }],
      HANDBOOK: [{ code: 'HB-2026-002', name: '资金支付审批流程', linked: true }],
      RISK: [{ code: 'RSK-2026-0003', name: '越权支付风险', linked: true }],
      CONTROL: [{ code: 'CTL-2026-0003', name: '支付分级审批复核', linked: true }],
      RCM: [{ code: 'RCM-2026-002', name: '资金循环控制矩阵', linked: true }]
    },
    relations: [
      {
        dimension: 'POLICY',
        objectCode: 'ZD-2026-003',
        objectName: '资金支付管理办法',
        relation: '依据制度',
        note: '支付分级权限表',
        linked: true
      },
      {
        dimension: 'OBLIGATION',
        objectCode: 'CMP-OBL-003',
        objectName: '资金监管要求',
        relation: '合规映射',
        note: '待补充法规条款映射',
        linked: false
      },
      {
        dimension: 'RISK',
        objectCode: 'RSK-2026-0003',
        objectName: '越权支付风险',
        relation: '对应风险',
        note: '关键风险',
        linked: true
      },
      {
        dimension: 'CONTROL',
        objectCode: 'CTL-2026-0003',
        objectName: '支付分级审批复核',
        relation: '配套控制',
        note: '系统刚性校验',
        linked: true
      }
    ]
  },
  {
    mainType: 'RISK',
    mainCode: 'RSK-2026-0001',
    mainName: '决策程序不合规风险',
    columns: {
      POLICY: [{ code: 'ZD-2026-001', name: '董事会议事规则', linked: true }],
      OBLIGATION: [{ code: 'CMP-OBL-001', name: '公司法治理义务', linked: true }],
      HANDBOOK: [{ code: 'HB-2026-001', name: '董事会议事决策管理', linked: true }],
      RISK: [{ code: 'RSK-2026-0001', name: '决策程序不合规风险', linked: true }],
      CONTROL: [{ code: 'CTL-2026-0001', name: '会议议题会前审核', linked: true }],
      RCM: [{ code: 'RCM-2026-001', name: '治理与决策控制矩阵', linked: true }]
    },
    relations: [
      {
        dimension: 'HANDBOOK',
        objectCode: 'HB-2026-001',
        objectName: '董事会议事决策管理',
        relation: '来源条目',
        note: '风险由条目识别',
        linked: true
      },
      {
        dimension: 'CONTROL',
        objectCode: 'CTL-2026-0001',
        objectName: '会议议题会前审核',
        relation: '缓释控制',
        note: '残余风险中',
        linked: true
      }
    ]
  },
  {
    mainType: 'CONTROL',
    mainCode: 'CTL-2026-0001',
    mainName: '会议议题会前审核',
    columns: {
      POLICY: [{ code: 'ZD-2026-001', name: '董事会议事规则', linked: true }],
      OBLIGATION: [],
      HANDBOOK: [{ code: 'HB-2026-001', name: '董事会议事决策管理', linked: true }],
      RISK: [{ code: 'RSK-2026-0001', name: '决策程序不合规风险', linked: true }],
      CONTROL: [{ code: 'CTL-2026-0001', name: '会议议题会前审核', linked: true }],
      RCM: [{ code: 'RCM-2026-001', name: '治理与决策控制矩阵', linked: true }]
    },
    relations: [
      {
        dimension: 'RISK',
        objectCode: 'RSK-2026-0001',
        objectName: '决策程序不合规风险',
        relation: '缓释风险',
        note: '关键控制',
        linked: true
      },
      {
        dimension: 'OBLIGATION',
        objectCode: 'CMP-OBL-001',
        objectName: '公司法治理义务',
        relation: '合规支撑',
        note: '义务映射待补全',
        linked: false
      }
    ]
  },
  {
    mainType: 'POLICY',
    mainCode: 'ZD-2026-003',
    mainName: '资金支付管理办法',
    columns: {
      POLICY: [{ code: 'ZD-2026-003', name: '资金支付管理办法', linked: true }],
      OBLIGATION: [{ code: 'CMP-OBL-003', name: '资金监管要求', linked: false }],
      HANDBOOK: [{ code: 'HB-2026-002', name: '资金支付审批流程', linked: true }],
      RISK: [{ code: 'RSK-2026-0003', name: '越权支付风险', linked: true }],
      CONTROL: [{ code: 'CTL-2026-0003', name: '支付分级审批复核', linked: true }],
      RCM: [{ code: 'RCM-2026-002', name: '资金循环控制矩阵', linked: true }]
    },
    relations: [
      {
        dimension: 'HANDBOOK',
        objectCode: 'HB-2026-002',
        objectName: '资金支付审批流程',
        relation: '制度落地条目',
        note: '办法条款分解到条目',
        linked: true
      }
    ]
  },
  {
    mainType: 'OBLIGATION',
    mainCode: 'CMP-OBL-001',
    mainName: '公司法治理义务',
    columns: {
      POLICY: [{ code: 'ZD-2026-001', name: '董事会议事规则', linked: true }],
      OBLIGATION: [{ code: 'CMP-OBL-001', name: '公司法治理义务', linked: true }],
      HANDBOOK: [{ code: 'HB-2026-001', name: '董事会议事决策管理', linked: true }],
      RISK: [{ code: 'RSK-2026-0001', name: '决策程序不合规风险', linked: true }],
      CONTROL: [{ code: 'CTL-2026-0001', name: '会议议题会前审核', linked: true }],
      RCM: []
    },
    relations: [
      {
        dimension: 'POLICY',
        objectCode: 'ZD-2026-001',
        objectName: '董事会议事规则',
        relation: '内部制度承接',
        note: '义务转化为内部规则',
        linked: true
      },
      {
        dimension: 'RCM',
        objectCode: 'RCM-2026-001',
        objectName: '治理与决策控制矩阵',
        relation: 'RCM 覆盖',
        note: '矩阵行待补齐',
        linked: false
      }
    ]
  }
];

const TRACE_OPTIONS: TraceOption[] = [
  { mainType: 'HANDBOOK', mainCode: 'HB-2026-001', mainName: '董事会议事决策管理' },
  { mainType: 'HANDBOOK', mainCode: 'HB-2026-002', mainName: '资金支付审批流程' },
  { mainType: 'HANDBOOK', mainCode: 'HB-2026-003', mainName: '关联交易识别与披露' },
  { mainType: 'HANDBOOK', mainCode: 'HB-2026-004', mainName: '重大投资决策审批' },
  { mainType: 'HANDBOOK', mainCode: 'HB-2026-005', mainName: '员工招聘录用流程' },
  { mainType: 'HANDBOOK', mainCode: 'HB-2026-006', mainName: '研发项目立项评审' },
  { mainType: 'RISK', mainCode: 'RSK-2026-0001', mainName: '决策程序不合规风险' },
  { mainType: 'RISK', mainCode: 'RSK-2026-0002', mainName: '重大事项漏报风险' },
  { mainType: 'RISK', mainCode: 'RSK-2026-0003', mainName: '越权支付风险' },
  { mainType: 'RISK', mainCode: 'RSK-2026-0004', mainName: '存货跌价与呆滞风险' },
  { mainType: 'RISK', mainCode: 'RSK-2026-0005', mainName: '客户信用额度风险' },
  { mainType: 'RISK', mainCode: 'RSK-2026-0006', mainName: '工程分包商资质风险' },
  { mainType: 'CONTROL', mainCode: 'CTL-2026-0001', mainName: '会议议题会前审核' },
  { mainType: 'CONTROL', mainCode: 'CTL-2026-0002', mainName: '决议事项复核归档' },
  { mainType: 'CONTROL', mainCode: 'CTL-2026-0003', mainName: '支付分级审批复核' },
  { mainType: 'CONTROL', mainCode: 'CTL-2026-0004', mainName: '供应商考核与淘汰' },
  { mainType: 'CONTROL', mainCode: 'CTL-2026-0005', mainName: '生产质量检验流程' },
  { mainType: 'CONTROL', mainCode: 'CTL-2026-0006', mainName: '系统日志定期审计' },
  { mainType: 'POLICY', mainCode: 'ZD-2026-001', mainName: '董事会议事规则' },
  { mainType: 'POLICY', mainCode: 'ZD-2026-002', mainName: '三重一大决策制度' },
  { mainType: 'POLICY', mainCode: 'ZD-2026-003', mainName: '资金支付管理办法' },
  { mainType: 'POLICY', mainCode: 'ZD-2026-004', mainName: '采购管理办法' },
  { mainType: 'POLICY', mainCode: 'ZD-2026-005', mainName: '信息系统权限管理办法' },
  { mainType: 'POLICY', mainCode: 'ZD-2026-006', mainName: '安全生产管理制度' },
  { mainType: 'OBLIGATION', mainCode: 'CMP-OBL-001', mainName: '公司法治理义务' },
  { mainType: 'OBLIGATION', mainCode: 'CMP-OBL-002', mainName: '信息披露义务' },
  { mainType: 'OBLIGATION', mainCode: 'CMP-OBL-003', mainName: '资金监管要求' },
  { mainType: 'OBLIGATION', mainCode: 'CMP-OBL-004', mainName: '数据安全合规义务' },
  { mainType: 'OBLIGATION', mainCode: 'CMP-OBL-005', mainName: '环保排放合规义务' },
  { mainType: 'OBLIGATION', mainCode: 'CMP-OBL-006', mainName: '劳动用工合规义务' }
];

// ---------------- 内存状态 ----------------

export const stdExtraState = reactive({
  coverage: {
    policyRate: 88,
    guidelineRate: 82,
    obligationRate: 85,
    riskRate: 80,
    controlRate: 84,
    rcmPairs: 426,
    totalItems: 295,
    totalGaps: 30
  } as CoverageOverview,
  domains: buildPortalSeeds() as PortalDomain[],
  gaps: buildGapSeeds() as GapRecord[],
  versions: VERSION_SEED.map(v => ({ ...v })) as StdVersion[],
  traceGroups: TRACE_GROUPS.map(g => JSON.parse(JSON.stringify(g)) as TraceGroup)
});

export function resetStdExtraDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  stdExtraState.domains = clone(buildPortalSeeds());
  stdExtraState.gaps = clone(buildGapSeeds());
  stdExtraState.versions = clone(VERSION_SEED);
  stdExtraState.traceGroups = clone(TRACE_GROUPS);
  stdExtraState.coverage = {
    policyRate: 88,
    guidelineRate: 82,
    obligationRate: 85,
    riskRate: 80,
    controlRate: 84,
    rcmPairs: 426,
    totalItems: 295,
    totalGaps: 30
  };
}

resetStdExtraDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 覆盖看板 ----------------

export function coverageOverview(): CoverageOverview {
  return { ...stdExtraState.coverage };
}

export function domainCoverageList(): DomainCoverage[] {
  return DOMAIN_SEED.map(d => ({
    id: d.code,
    code: d.code,
    name: d.name,
    dept: d.dept,
    ownerName: d.ownerName,
    itemCount: d.itemCount,
    riskCount: d.riskCount,
    controlCount: d.controlCount,
    gapCount: d.gapCount,
    coverageRate: d.coverageRate,
    rates: { ...d.rates }
  }));
}

export function gapPage(params: {
  domainCode?: string | null;
  missingDim?: GapDim | null;
  status?: GapStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<GapRecord> {
  const text = kw(params.keyword);
  const list = stdExtraState.gaps.filter(g => {
    if (params.domainCode && g.domainCode !== params.domainCode) return false;
    if (params.missingDim && g.missingDim !== params.missingDim) return false;
    if (params.status && g.status !== params.status) return false;
    if (text && ![g.objectCode, g.objectName, g.domainName, g.suggestion].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

function findGap(id: string): GapRecord {
  const g = stdExtraState.gaps.find(x => x.id === id);
  if (!g) throw new Error('AUD-STD-404 缺口记录不存在');
  return g;
}

export function gapDispatch(id: string): void {
  const g = findGap(id);
  if (g.status === 'CLOSED') throw new Error('AUD-STD-409 已关闭缺口不可再派单');
  g.status = 'DISPATCHED';
}

export function gapClose(id: string): void {
  const g = findGap(id);
  if (g.status === 'TODO') throw new Error('AUD-STD-409 待补建缺口须先派单再关闭');
  g.status = 'CLOSED';
}

// ---------------- 业务领域门户 ----------------

export function portalList(params: { keyword?: string; dept?: string | null }): PortalDomain[] {
  const text = kw(params.keyword);
  return stdExtraState.domains.filter(d => {
    if (params.dept && d.dept !== params.dept) return false;
    if (text && ![d.code, d.name, d.ownerName, d.dept].some(v => kw(v).includes(text))) return false;
    return true;
  });
}

export function portalDetail(id: string): PortalDomain {
  const d = stdExtraState.domains.find(x => x.id === id);
  if (!d) throw new Error('AUD-STD-404 业务领域不存在');
  return JSON.parse(JSON.stringify(d)) as PortalDomain;
}

export function portalDepts(): string[] {
  return [...new Set(stdExtraState.domains.map(d => d.dept))];
}

// ---------------- 手册版本管理 ----------------

export function versionPage(params: {
  status?: VersionStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<StdVersion> {
  const text = kw(params.keyword);
  const list = stdExtraState.versions.filter(v => {
    if (params.status && v.status !== params.status) return false;
    if (text && ![v.code, v.name, v.authorName, v.changeSummary].some(x => kw(x).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function versionStats(): {
  versionCount: number;
  publishedCount: number;
  reviewingCount: number;
  totalItems: number;
} {
  return {
    versionCount: stdExtraState.versions.length,
    publishedCount: stdExtraState.versions.filter(v => v.status === 'PUBLISHED').length,
    reviewingCount: stdExtraState.versions.filter(v => v.status === 'REVIEWING').length,
    totalItems: stdExtraState.versions.reduce((s, v) => s + v.itemCount, 0)
  };
}

function findVersion(id: string): StdVersion {
  const v = stdExtraState.versions.find(x => x.id === id);
  if (!v) throw new Error('AUD-STD-404 手册版本不存在');
  return v;
}

export function versionCreate(cmd: VersionCreateCmd): string {
  const code = (cmd.code || '').trim();
  const name = (cmd.name || '').trim();
  if (!code) throw new Error('AUD-STD-400 版本号不能为空');
  if (!name) throw new Error('AUD-STD-400 版本名称不能为空');
  if (stdExtraState.versions.some(v => v.code === code)) throw new Error('AUD-STD-409 版本号已存在');
  const id = `VER-${String(stdExtraState.versions.length + 1).padStart(3, '0')}`;
  stdExtraState.versions.unshift({
    id,
    code,
    name,
    publishDate: '',
    authorName: '当前用户',
    approverName: '',
    itemCount: 0,
    status: 'DRAFT',
    changeSummary: (cmd.changeSummary || '').trim()
  });
  return id;
}

export function versionSubmit(id: string): void {
  const v = findVersion(id);
  if (v.status !== 'DRAFT') throw new Error('AUD-STD-409 仅草稿版本可提交审批');
  v.status = 'REVIEWING';
}

export function versionApprove(id: string): void {
  const v = findVersion(id);
  if (v.status !== 'REVIEWING') throw new Error('AUD-STD-409 仅审批中版本可审批发布');
  v.status = 'PUBLISHED';
  v.publishDate = '2026-12-25';
  v.approverName = '当前用户';
}

export function versionDiff(oldId: string, newId: string): DiffItem[] {
  const old = findVersion(oldId);
  const next = findVersion(newId);
  if (old.id === next.id) throw new Error('AUD-STD-400 请选择两个不同版本进行对比');
  return JSON.parse(JSON.stringify(DIFF_SEED)) as DiffItem[];
}

// ---------------- 六维贯通 ----------------

export function traceOptions(): TraceOption[] {
  return JSON.parse(JSON.stringify(TRACE_OPTIONS)) as TraceOption[];
}

export function traceBuild(mainCode: string): TraceGroup {
  const g = stdExtraState.traceGroups.find(x => x.mainCode === mainCode);
  if (g) return JSON.parse(JSON.stringify(g)) as TraceGroup;
  const opt = TRACE_OPTIONS.find(o => o.mainCode === mainCode);
  if (!opt) throw new Error('AUD-STD-404 未找到该主对象的贯通链路');
  const template = stdExtraState.traceGroups[0];
  const typeDim: Record<MainType, DimKey> = {
    HANDBOOK: 'HANDBOOK',
    RISK: 'RISK',
    CONTROL: 'CONTROL',
    POLICY: 'POLICY',
    OBLIGATION: 'OBLIGATION'
  };
  const fallback = JSON.parse(JSON.stringify(template)) as TraceGroup;
  fallback.mainType = opt.mainType;
  fallback.mainCode = opt.mainCode;
  fallback.mainName = opt.mainName;
  fallback.relations = fallback.relations.filter(r => r.dimension === typeDim[opt.mainType]);
  return fallback;
}
