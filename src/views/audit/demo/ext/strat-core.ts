/**
 * 20261225-chenweihua：W19 战略审计核心域演示内存库（reactive，模块级单例）。
 * 覆盖：战略举措与目标达成度、经营绩效指标、管理审计项目与管理缺陷、价值创造指标明细。
 * 演示态新增 / 登记 / 认定 / 闭环实时改写本内存库，resetStratCoreDemo() 复位；
 * 返回形状与契约一致（分页 { rows, total, pageNum, pageSize }）。
 * 口径：中央企业口径，金额单位万元，日期 2026-xx-xx，状态/等级均为中文标签映射。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

/** 演示态操作日期取浏览器真实当天（yyyy-MM-dd），新增/流转记录不写死日期 */
function demoToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function demoYearLater(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------------- 类型定义 ----------------

export type ActionStatus = 'ONGOING' | 'MILESTONE' | 'DELAYED' | 'DONE';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface StrategyGoal {
  id: string;
  code: string;
  name: string;
  target: number;
  actual: number;
  attainment: number;
  note: string;
}

export interface StrategyAction {
  id: string;
  code: string;
  name: string;
  ownerDept: string;
  ownerName: string;
  year: number;
  milestone: string;
  progress: number;
  status: ActionStatus;
  targetDesc: string;
  startedAt: string;
  dueAt: string;
  riskLevel: RiskLevel;
  riskNote: string;
}

export interface PerfIndicator {
  id: string;
  code: string;
  unit: string;
  year: number;
  indicator: string;
  unitLabel: string;
  target: number;
  actual: number;
  attainment: number;
  deviation: number;
  trend: number[];
  note: string;
}

export type MgmtPhase = 'PLAN' | 'FIELD' | 'REPORT' | 'CLOSED';
export type MgmtStatus = 'OPEN' | 'ONGOING' | 'COMPLETED' | 'PAUSED';
export type DefectPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type DefectStatus = 'OPEN' | 'RECTIFYING' | 'CLOSED';

export interface MgmtProject {
  id: string;
  code: string;
  name: string;
  targetUnit: string;
  scope: string;
  phase: MgmtPhase;
  status: MgmtStatus;
  ownerName: string;
  startAt: string;
  endAt: string;
  conclusion: string;
}

export interface MgmtDefect {
  id: string;
  code: string;
  projectId: string;
  projectName: string;
  unit: string;
  title: string;
  rootCause: string;
  suggestion: string;
  priority: DefectPriority;
  status: DefectStatus;
  foundAt: string;
}

export type ValueType = 'EVA' | 'COST_DOWN' | 'EFFICIENCY' | 'MANAGEMENT';
export type ValueStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';

export interface ValueItem {
  id: string;
  code: string;
  projectName: string;
  type: ValueType;
  contribution: number;
  status: ValueStatus;
  dept: string;
  ownerName: string;
  year: number;
  note: string;
  recognizedAt: string | null;
}

// ---------------- 枚举映射（页面直接复用，避免英文枚举直出） ----------------

export const ACTION_STATUS_MAP: Record<ActionStatus, string> = {
  ONGOING: '推进中',
  MILESTONE: '达里程碑',
  DELAYED: '进度滞后',
  DONE: '已完成'
};
export const ACTION_STATUS_OPTIONS = Object.entries(ACTION_STATUS_MAP).map(([value, label]) => ({
  label,
  value
}));

export const RISK_LEVEL_MAP: Record<RiskLevel, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};

export const MGMT_PHASE_MAP: Record<MgmtPhase, string> = {
  PLAN: '计划阶段',
  FIELD: '现场阶段',
  REPORT: '报告阶段',
  CLOSED: '归档阶段'
};
export const MGMT_PHASE_OPTIONS = Object.entries(MGMT_PHASE_MAP).map(([value, label]) => ({ label, value }));

export const MGMT_STATUS_MAP: Record<MgmtStatus, string> = {
  OPEN: '待启动',
  ONGOING: '实施中',
  COMPLETED: '已完成',
  PAUSED: '已暂停'
};
export const MGMT_STATUS_OPTIONS = Object.entries(MGMT_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const DEFECT_PRIORITY_MAP: Record<DefectPriority, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};
export const DEFECT_PRIORITY_OPTIONS = Object.entries(DEFECT_PRIORITY_MAP).map(([value, label]) => ({
  label,
  value
}));

export const DEFECT_STATUS_MAP: Record<DefectStatus, string> = {
  OPEN: '待整改',
  RECTIFYING: '整改中',
  CLOSED: '已闭环'
};

export const VALUE_TYPE_MAP: Record<ValueType, string> = {
  EVA: '价值增值',
  COST_DOWN: '降本增效',
  EFFICIENCY: '效率提升',
  MANAGEMENT: '管理提升'
};
export const VALUE_TYPE_OPTIONS = Object.entries(VALUE_TYPE_MAP).map(([value, label]) => ({ label, value }));

export const VALUE_STATUS_MAP: Record<ValueStatus, string> = {
  PENDING: '待认定',
  CONFIRMED: '已认定',
  REJECTED: '未通过'
};

// ---------------- 内存状态与播种 ----------------

export const stratCoreState = reactive({
  goals: [] as StrategyGoal[],
  actions: [] as StrategyAction[],
  perfIndicators: [] as PerfIndicator[],
  mgmtProjects: [] as MgmtProject[],
  defects: [] as MgmtDefect[],
  valueItems: [] as ValueItem[]
});

const SEED_GOALS: StrategyGoal[] = [
  {
    id: 'G-2026-01',
    code: 'STR-GOAL-01',
    name: '营业收入规模目标',
    target: 580,
    actual: 542,
    attainment: 93.4,
    note: '全年营收目标 580 亿元，截至目前完成 542 亿元'
  },
  {
    id: 'G-2026-02',
    code: 'STR-GOAL-02',
    name: '利润总额目标',
    target: 76,
    actual: 69.5,
    attainment: 91.4,
    note: '利润目标 76 亿元，受原材料价格波动影响略有滞后'
  },
  {
    id: 'G-2026-03',
    code: 'STR-GOAL-03',
    name: '新能源业务占比目标',
    target: 35,
    actual: 31.8,
    attainment: 90.9,
    note: '新能源板块收入占比目标 35%，当前 31.8%'
  },
  {
    id: 'G-2026-04',
    code: 'STR-GOAL-04',
    name: '数字化转型覆盖目标',
    target: 80,
    actual: 72,
    attainment: 90.0,
    note: '核心业务系统数字化覆盖率目标 80%，当前 72%'
  },
  {
    id: 'G-2026-05',
    code: 'STR-GOAL-05',
    name: '海外市场拓展目标',
    target: 12,
    actual: 10.6,
    attainment: 88.3,
    note: '海外收入占比目标 12%，当前 10.6%，重点市场拓展中'
  }
];

const SEED_ACTIONS: StrategyAction[] = [
  {
    id: 'ACT-2026-01',
    code: 'STR-2026-01',
    name: '新能源装机扩容与并网消纳提升',
    ownerDept: '新能源事业部',
    ownerName: '王建国',
    year: 2026,
    milestone: '三季度完成 3 个重点项目并网',
    progress: 68,
    status: 'ONGOING',
    targetDesc: '提升新能源业务收入占比至 35%',
    startedAt: '2026-01-12',
    dueAt: '2026-12-31',
    riskLevel: 'MEDIUM',
    riskNote: '部分项目并网节奏受电网接入审批影响，需跟踪消纳能力'
  },
  {
    id: 'ACT-2026-02',
    code: 'STR-2026-02',
    name: '智能制造产线升级改造',
    ownerDept: '智能制造事业部',
    ownerName: '李文静',
    year: 2026,
    milestone: '上半年完成两条主力产线改造',
    progress: 82,
    status: 'MILESTONE',
    targetDesc: '关键工序自动化率提升至 90%',
    startedAt: '2026-02-08',
    dueAt: '2026-11-30',
    riskLevel: 'LOW',
    riskNote: '改造设备交付按期到位，工艺验证进展顺利'
  },
  {
    id: 'ACT-2026-03',
    code: 'STR-2026-03',
    name: '供应链集中采购与库存压降',
    ownerDept: '供应链管理部',
    ownerName: '张伟民',
    year: 2026,
    milestone: '两金占用规模同比下降 15%',
    progress: 55,
    status: 'ONGOING',
    targetDesc: '降低两金占用，提升资产周转效率',
    startedAt: '2026-01-20',
    dueAt: '2026-12-20',
    riskLevel: 'HIGH',
    riskNote: '部分长周期物料库存偏高，去化进度滞后于计划'
  },
  {
    id: 'ACT-2026-04',
    code: 'STR-2026-04',
    name: '数字化转型平台建设',
    ownerDept: '数字化转型办公室',
    ownerName: '陈晓峰',
    year: 2026,
    milestone: '核心业务系统完成数据贯通',
    progress: 72,
    status: 'ONGOING',
    targetDesc: '核心业务系统数字化覆盖率达到 80%',
    startedAt: '2026-03-01',
    dueAt: '2026-12-15',
    riskLevel: 'MEDIUM',
    riskNote: '历史系统数据标准不统一，主数据治理工作量较大'
  },
  {
    id: 'ACT-2026-05',
    code: 'STR-2026-05',
    name: '海外重点市场渠道布局',
    ownerDept: '海外业务部',
    ownerName: '赵雪梅',
    year: 2026,
    milestone: '完成东南亚区域代理体系搭建',
    progress: 43,
    status: 'DELAYED',
    targetDesc: '海外收入占比提升至 12%',
    startedAt: '2026-02-18',
    dueAt: '2026-12-31',
    riskLevel: 'HIGH',
    riskNote: '当地合规审查与渠道谈判周期超预期，阶段性滞后'
  },
  {
    id: 'ACT-2026-06',
    code: 'STR-2026-06',
    name: '新材料研发与中试落地',
    ownerDept: '技术中心',
    ownerName: '刘志远',
    year: 2026,
    milestone: '完成中试线建设与样品验证',
    progress: 90,
    status: 'MILESTONE',
    targetDesc: '形成 2 项可产业化的新材料产品方案',
    startedAt: '2026-01-06',
    dueAt: '2026-10-31',
    riskLevel: 'LOW',
    riskNote: '中试样品性能指标达到设计预期，进入产业化论证'
  },
  {
    id: 'ACT-2026-07',
    code: 'STR-2026-07',
    name: '成本费用管控专项行动',
    ownerDept: '财务部',
    ownerName: '孙丽娟',
    year: 2026,
    milestone: '成本费用率同比下降 2 个百分点',
    progress: 61,
    status: 'ONGOING',
    targetDesc: '压降非生产性支出，提升投入产出效率',
    startedAt: '2026-03-10',
    dueAt: '2026-12-25',
    riskLevel: 'MEDIUM',
    riskNote: '人工与外包服务费用同比上升，需进一步细化预算约束'
  },
  {
    id: 'ACT-2026-08',
    code: 'STR-2026-08',
    name: '风险合规体系完善',
    ownerDept: '风险合规部',
    ownerName: '周国强',
    year: 2026,
    milestone: '完成三级风险分类目录修订',
    progress: 100,
    status: 'DONE',
    targetDesc: '健全战略风险识别、评估与应对机制',
    startedAt: '2026-01-08',
    dueAt: '2026-09-30',
    riskLevel: 'LOW',
    riskNote: '风险目录已发布并完成培训，转入常态化运行'
  },
  {
    id: 'ACT-2026-09',
    code: 'STR-2026-09',
    name: '人才梯队与核心岗位培养',
    ownerDept: '人力资源部',
    ownerName: '吴海燕',
    year: 2026,
    milestone: '完成关键岗位继任者储备',
    progress: 58,
    status: 'ONGOING',
    targetDesc: '核心岗位后备人才覆盖率达到 100%',
    startedAt: '2026-04-01',
    dueAt: '2026-12-31',
    riskLevel: 'MEDIUM',
    riskNote: '部分专业序列后备人选储备不足，需加快内部培养'
  },
  {
    id: 'ACT-2026-10',
    code: 'STR-2026-10',
    name: '绿色低碳与节能改造',
    ownerDept: '运营管理部',
    ownerName: '郑海涛',
    year: 2026,
    milestone: '重点用能单位完成节能改造',
    progress: 37,
    status: 'DELAYED',
    targetDesc: '单位产值能耗同比下降 5%',
    startedAt: '2026-03-22',
    dueAt: '2026-12-30',
    riskLevel: 'MEDIUM',
    riskNote: '节能改造设备选型周期较长，项目整体进度偏慢'
  }
];

const SEED_PERF: PerfIndicator[] = [
  {
    id: 'PERF-2026-01',
    code: 'PERF-2026-01',
    unit: '集团总部',
    year: 2026,
    indicator: '营业收入',
    unitLabel: '亿元',
    target: 580,
    actual: 542,
    attainment: 93.4,
    deviation: 6.6,
    trend: [420, 455, 488, 516, 542],
    note: '季度收入稳步增长，全年目标完成度 93.4%'
  },
  {
    id: 'PERF-2026-02',
    code: 'PERF-2026-02',
    unit: '集团总部',
    year: 2026,
    indicator: '利润总额',
    unitLabel: '亿元',
    target: 76,
    actual: 69.5,
    attainment: 91.4,
    deviation: 8.6,
    trend: [52, 58, 63, 67, 69.5],
    note: '利润受原材料成本上行影响，偏差处于可控区间'
  },
  {
    id: 'PERF-2026-03',
    code: 'PERF-2026-03',
    unit: '集团总部',
    year: 2026,
    indicator: '成本费用率',
    unitLabel: '%',
    target: 82,
    actual: 84.6,
    attainment: 96.8,
    deviation: 3.2,
    trend: [85.1, 84.8, 84.9, 84.7, 84.6],
    note: '成本费用率高于目标值 2.6 个百分点，需持续压降'
  },
  {
    id: 'PERF-2026-04',
    code: 'PERF-2026-04',
    unit: '集团总部',
    year: 2026,
    indicator: '两金占用',
    unitLabel: '亿元',
    target: 96,
    actual: 108.4,
    attainment: 88.3,
    deviation: 12.9,
    trend: [118, 114, 111, 109, 108.4],
    note: '两金占用高于目标值 12.4 亿元，去化进度偏慢，红标预警'
  },
  {
    id: 'PERF-2026-05',
    code: 'PERF-2026-05',
    unit: '集团总部',
    year: 2026,
    indicator: '净资产收益率',
    unitLabel: '%',
    target: 11.5,
    actual: 10.2,
    attainment: 88.7,
    deviation: 11.3,
    trend: [8.9, 9.2, 9.6, 9.9, 10.2],
    note: 'ROE 低于目标 1.3 个百分点，需提升资产回报水平'
  },
  {
    id: 'PERF-2026-06',
    code: 'PERF-2026-06',
    unit: '新能源事业部',
    year: 2026,
    indicator: '营业收入',
    unitLabel: '亿元',
    target: 168,
    actual: 159.2,
    attainment: 94.8,
    deviation: 5.2,
    trend: [118, 130, 141, 152, 159.2],
    note: '新能源板块收入增长良好，目标完成度 94.8%'
  },
  {
    id: 'PERF-2026-07',
    code: 'PERF-2026-07',
    unit: '新能源事业部',
    year: 2026,
    indicator: '利润总额',
    unitLabel: '亿元',
    target: 24,
    actual: 22.1,
    attainment: 92.1,
    deviation: 7.9,
    trend: [15, 17, 19, 21, 22.1],
    note: '板块盈利水平符合预期，电价政策变动需持续关注'
  },
  {
    id: 'PERF-2026-08',
    code: 'PERF-2026-08',
    unit: '智能制造事业部',
    year: 2026,
    indicator: '营业收入',
    unitLabel: '亿元',
    target: 142,
    actual: 121.6,
    attainment: 85.6,
    deviation: 14.4,
    trend: [98, 104, 110, 117, 121.6],
    note: '订单交付节奏滞后于计划，收入偏差 14.4%，红标预警'
  },
  {
    id: 'PERF-2026-09',
    code: 'PERF-2026-09',
    unit: '智能制造事业部',
    year: 2026,
    indicator: '成本费用率',
    unitLabel: '%',
    target: 83,
    actual: 87.2,
    attainment: 95.0,
    deviation: 5.1,
    trend: [88.4, 88.0, 87.8, 87.5, 87.2],
    note: '制造成本偏高，降本增效专项已启动'
  },
  {
    id: 'PERF-2026-10',
    code: 'PERF-2026-10',
    unit: '海外业务部',
    year: 2026,
    indicator: '营业收入',
    unitLabel: '亿元',
    target: 70,
    actual: 61.8,
    attainment: 88.3,
    deviation: 11.7,
    trend: [42, 47, 52, 57, 61.8],
    note: '海外拓展受渠道建设进度影响，收入偏差 11.7%，红标预警'
  }
];

const SEED_PROJECTS: MgmtProject[] = [
  {
    id: 'MGMT-2026-01',
    code: 'PRJ-2026-01',
    name: '总部职能部门履职管理审计',
    targetUnit: '集团总部机关',
    scope: '战略决策、预算执行、采购管控与部门履职情况',
    phase: 'REPORT',
    status: 'ONGOING',
    ownerName: '孙丽娟',
    startAt: '2026-03-02',
    endAt: '2026-07-31',
    conclusion: '总体履职规范，预算执行与采购管控存在改进空间，报告征求意见中'
  },
  {
    id: 'MGMT-2026-02',
    code: 'PRJ-2026-02',
    name: '新能源事业部经营管理审计',
    targetUnit: '新能源事业部',
    scope: '投资决策、项目运营、成本管控与团队管理',
    phase: 'FIELD',
    status: 'ONGOING',
    ownerName: '王建国',
    startAt: '2026-04-10',
    endAt: '2026-08-20',
    conclusion: '现场审计进行中，已识别项目进度管理与合同结算方面的薄弱环节'
  },
  {
    id: 'MGMT-2026-03',
    code: 'PRJ-2026-03',
    name: '智能制造事业部内控管理审计',
    targetUnit: '智能制造事业部',
    scope: '生产计划、质量管控、库存与设备管理',
    phase: 'FIELD',
    status: 'ONGOING',
    ownerName: '李文静',
    startAt: '2026-05-06',
    endAt: '2026-09-15',
    conclusion: '现场访谈与资料核查阶段，重点关注在制品库存与质量追溯'
  },
  {
    id: 'MGMT-2026-04',
    code: 'PRJ-2026-04',
    name: '海外业务合规管理审计',
    targetUnit: '海外业务部',
    scope: '境外合规、渠道管理、汇率与结算风险',
    phase: 'PLAN',
    status: 'OPEN',
    ownerName: '赵雪梅',
    startAt: '2026-06-15',
    endAt: '2026-10-30',
    conclusion: '审计方案已编制，待进场实施'
  },
  {
    id: 'MGMT-2026-05',
    code: 'PRJ-2026-05',
    name: '供应链采购管理专项审计',
    targetUnit: '供应链管理部',
    scope: '供应商准入、招议标过程、价格与合同执行',
    phase: 'CLOSED',
    status: 'COMPLETED',
    ownerName: '张伟民',
    startAt: '2026-01-15',
    endAt: '2026-05-20',
    conclusion: '采购制度执行总体规范，供应商评价与备选机制需完善，缺陷已闭环'
  },
  {
    id: 'MGMT-2026-06',
    code: 'PRJ-2026-06',
    name: '数字化转型项目管理审计',
    targetUnit: '数字化转型办公室',
    scope: '项目立项、供应商管理、验收与投用效果',
    phase: 'REPORT',
    status: 'ONGOING',
    ownerName: '陈晓峰',
    startAt: '2026-04-20',
    endAt: '2026-08-31',
    conclusion: '项目治理结构基本健全，需求变更与验收标准管理有待加强'
  },
  {
    id: 'MGMT-2026-07',
    code: 'PRJ-2026-07',
    name: '下属子公司经营管理审计（一期）',
    targetUnit: '区域子公司（华南）',
    scope: '经营决策、财务管控、人员与绩效考核',
    phase: 'PLAN',
    status: 'PAUSED',
    ownerName: '周国强',
    startAt: '2026-05-28',
    endAt: '2026-11-10',
    conclusion: '因子公司财务系统数据迁移暂缓，待数据稳定后恢复进场'
  },
  {
    id: 'MGMT-2026-08',
    code: 'PRJ-2026-08',
    name: '研发项目管理与成果转化审计',
    targetUnit: '技术中心',
    scope: '研发立项、预算使用、成果评审与产业化衔接',
    phase: 'FIELD',
    status: 'ONGOING',
    ownerName: '刘志远',
    startAt: '2026-05-12',
    endAt: '2026-09-30',
    conclusion: '研发流程基本规范，成果转化与知识产权管理存在改进项'
  }
];

const SEED_DEFECTS: MgmtDefect[] = [
  {
    id: 'DEF-2026-01',
    code: 'DEF-2026-01',
    projectId: 'MGMT-2026-01',
    projectName: '总部职能部门履职管理审计',
    unit: '集团总部机关',
    title: '部分部门年度预算执行进度不均衡',
    rootCause: '预算分解到季度的约束不足，年中滚动调整机制偏弱',
    suggestion: '建立季度预算执行通报与预警机制，强化预算刚性约束',
    priority: 'MEDIUM',
    status: 'RECTIFYING',
    foundAt: '2026-05-18'
  },
  {
    id: 'DEF-2026-02',
    code: 'DEF-2026-02',
    projectId: 'MGMT-2026-01',
    projectName: '总部职能部门履职管理审计',
    unit: '集团总部机关',
    title: '采购需求归集与审批环节留痕不完整',
    rootCause: '审批表单要素不统一，过程记录分散在多个系统',
    suggestion: '统一采购审批模板，关键节点线上留痕并定期抽查',
    priority: 'MEDIUM',
    status: 'OPEN',
    foundAt: '2026-05-22'
  },
  {
    id: 'DEF-2026-03',
    code: 'DEF-2026-03',
    projectId: 'MGMT-2026-02',
    projectName: '新能源事业部经营管理审计',
    unit: '新能源事业部',
    title: '部分在建项目进度里程碑更新不及时',
    rootCause: '项目周报与进度台账未联动，里程碑节点责任未压实',
    suggestion: '建立项目里程碑月度评审机制，进度偏差及时预警',
    priority: 'HIGH',
    status: 'OPEN',
    foundAt: '2026-06-10'
  },
  {
    id: 'DEF-2026-04',
    code: 'DEF-2026-04',
    projectId: 'MGMT-2026-02',
    projectName: '新能源事业部经营管理审计',
    unit: '新能源事业部',
    title: '工程合同结算资料归集滞后',
    rootCause: '结算流程与现场验收衔接不紧密，资料交接责任人不清',
    suggestion: '明确结算资料清单与交接责任人，纳入项目闭环考核',
    priority: 'MEDIUM',
    status: 'RECTIFYING',
    foundAt: '2026-06-18'
  },
  {
    id: 'DEF-2026-05',
    code: 'DEF-2026-05',
    projectId: 'MGMT-2026-03',
    projectName: '智能制造事业部内控管理审计',
    unit: '智能制造事业部',
    title: '在制品库存盘点周期偏长',
    rootCause: '生产批次与库存台账联动不足，盘点频次未按物料类别区分',
    suggestion: '按物料 ABC 分类确定盘点周期，提高高频物料盘点频次',
    priority: 'HIGH',
    status: 'OPEN',
    foundAt: '2026-06-25'
  },
  {
    id: 'DEF-2026-06',
    code: 'DEF-2026-06',
    projectId: 'MGMT-2026-03',
    projectName: '智能制造事业部内控管理审计',
    unit: '智能制造事业部',
    title: '质量异常追溯记录不完整',
    rootCause: '质量异常处理记录分散，未形成闭环台账',
    suggestion: '建立质量异常闭环台账，明确责任部门与复核时限',
    priority: 'MEDIUM',
    status: 'OPEN',
    foundAt: '2026-07-02'
  },
  {
    id: 'DEF-2026-07',
    code: 'DEF-2026-07',
    projectId: 'MGMT-2026-05',
    projectName: '供应链采购管理专项审计',
    unit: '供应链管理部',
    title: '供应商年度评价未覆盖全部在册供应商',
    rootCause: '评价标准与评分口径不统一，结果应用不足',
    suggestion: '完善供应商分级评价标准，评价结果与采购份额挂钩',
    priority: 'MEDIUM',
    status: 'CLOSED',
    foundAt: '2026-03-12'
  },
  {
    id: 'DEF-2026-08',
    code: 'DEF-2026-08',
    projectId: 'MGMT-2026-05',
    projectName: '供应链采购管理专项审计',
    unit: '供应链管理部',
    title: '备选供应商储备不足',
    rootCause: '新供应商开发计划与品类需求衔接不够',
    suggestion: '按品类制定备选供应商开发计划，定期更新合格供方名录',
    priority: 'LOW',
    status: 'CLOSED',
    foundAt: '2026-03-18'
  },
  {
    id: 'DEF-2026-09',
    code: 'DEF-2026-09',
    projectId: 'MGMT-2026-06',
    projectName: '数字化转型项目管理审计',
    unit: '数字化转型办公室',
    title: '需求变更审批记录不完整',
    rootCause: '变更分级审批标准不够细化，部分变更未留痕',
    suggestion: '细化需求变更分级标准，变更申请与审批全程线上留痕',
    priority: 'HIGH',
    status: 'RECTIFYING',
    foundAt: '2026-06-28'
  },
  {
    id: 'DEF-2026-10',
    code: 'DEF-2026-10',
    projectId: 'MGMT-2026-08',
    projectName: '研发项目管理与成果转化审计',
    unit: '技术中心',
    title: '研发成果产业化衔接评审偏弱',
    rootCause: '研发与产业化部门之间缺少固定的成果评审衔接机制',
    suggestion: '建立成果转化季度评审机制，明确产业化衔接责任部门',
    priority: 'MEDIUM',
    status: 'OPEN',
    foundAt: '2026-07-08'
  }
];

const SEED_VALUES: ValueItem[] = [
  {
    id: 'VAL-2026-01',
    code: 'VAL-2026-01',
    projectName: '新能源装机扩容项目价值评估',
    type: 'EVA',
    contribution: 12680,
    status: 'CONFIRMED',
    dept: '新能源事业部',
    ownerName: '王建国',
    year: 2026,
    note: '按税后净营业利润扣除资本成本测算，已通过价值认定',
    recognizedAt: '2026-06-20'
  },
  {
    id: 'VAL-2026-02',
    code: 'VAL-2026-02',
    projectName: '集中采购与长周期物料降本',
    type: 'COST_DOWN',
    contribution: 4320,
    status: 'CONFIRMED',
    dept: '供应链管理部',
    ownerName: '张伟民',
    year: 2026,
    note: '通过集中招标与价格谈判形成年度采购降本，已核实到位',
    recognizedAt: '2026-05-30'
  },
  {
    id: 'VAL-2026-03',
    code: 'VAL-2026-03',
    projectName: '产线自动化改造效率提升',
    type: 'EFFICIENCY',
    contribution: 3150,
    status: 'CONFIRMED',
    dept: '智能制造事业部',
    ownerName: '李文静',
    year: 2026,
    note: '关键工序自动化率提升带来人工与节拍效率改善，按测算口径认定',
    recognizedAt: '2026-07-05'
  },
  {
    id: 'VAL-2026-04',
    code: 'VAL-2026-04',
    projectName: '库存压降与资金占用节约',
    type: 'COST_DOWN',
    contribution: 2680,
    status: 'PENDING',
    dept: '供应链管理部',
    ownerName: '张伟民',
    year: 2026,
    note: '库存去化形成的资金占用节约待财务复核后认定',
    recognizedAt: null
  },
  {
    id: 'VAL-2026-05',
    code: 'VAL-2026-05',
    projectName: '数字化平台贯通管理提升',
    type: 'MANAGEMENT',
    contribution: 1860,
    status: 'PENDING',
    dept: '数字化转型办公室',
    ownerName: '陈晓峰',
    year: 2026,
    note: '数据贯通带来的流程效率提升待投用效果评估后认定',
    recognizedAt: null
  },
  {
    id: 'VAL-2026-06',
    code: 'VAL-2026-06',
    projectName: '新材料中试成果增值贡献',
    type: 'EVA',
    contribution: 5240,
    status: 'CONFIRMED',
    dept: '技术中心',
    ownerName: '刘志远',
    year: 2026,
    note: '中试成果预期产业化价值按评估口径计入，已通过评审',
    recognizedAt: '2026-06-28'
  },
  {
    id: 'VAL-2026-07',
    code: 'VAL-2026-07',
    projectName: '能耗管理与节能改造价值',
    type: 'COST_DOWN',
    contribution: 1420,
    status: 'PENDING',
    dept: '运营管理部',
    ownerName: '郑海涛',
    year: 2026,
    note: '节能改造尚在实施，节能效益待投用后测算认定',
    recognizedAt: null
  },
  {
    id: 'VAL-2026-08',
    code: 'VAL-2026-08',
    projectName: '海外渠道拓展增值贡献',
    type: 'EVA',
    contribution: 3580,
    status: 'REJECTED',
    dept: '海外业务部',
    ownerName: '赵雪梅',
    year: 2026,
    note: '渠道投入回收周期超出认定标准，本次未通过价值认定',
    recognizedAt: '2026-06-15'
  },
  {
    id: 'VAL-2026-09',
    code: 'VAL-2026-09',
    projectName: '质量追溯体系完善增效',
    type: 'EFFICIENCY',
    contribution: 980,
    status: 'CONFIRMED',
    dept: '智能制造事业部',
    ownerName: '郑海涛',
    year: 2026,
    note: '质量异常处理周期缩短带来的效率提升，已核实认定',
    recognizedAt: '2026-07-10'
  },
  {
    id: 'VAL-2026-10',
    code: 'VAL-2026-10',
    projectName: '财务共享与流程标准化管理提升',
    type: 'MANAGEMENT',
    contribution: 1240,
    status: 'CONFIRMED',
    dept: '财务部',
    ownerName: '孙丽娟',
    year: 2026,
    note: '财务流程标准化与共享处理带来的管理效能提升，已认定',
    recognizedAt: '2026-05-22'
  }
];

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

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

export function resetStratCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  stratCoreState.goals = clone(SEED_GOALS);
  stratCoreState.actions = clone(SEED_ACTIONS);
  stratCoreState.perfIndicators = clone(SEED_PERF);
  stratCoreState.mgmtProjects = clone(SEED_PROJECTS);
  stratCoreState.defects = clone(SEED_DEFECTS);
  stratCoreState.valueItems = clone(SEED_VALUES);
}

resetStratCoreDemo();

// ---------------- 战略举措 ----------------

export function actionPage(params: {
  status?: ActionStatus | null;
  year?: number | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<StrategyAction> {
  const text = kw(params.keyword);
  const list = stratCoreState.actions.filter(a => {
    if (params.status && a.status !== params.status) return false;
    if (params.year && Number(a.year) !== Number(params.year)) return false;
    if (text && ![a.name, a.ownerDept, a.ownerName, a.milestone, a.targetDesc].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function actionDetail(id: string): StrategyAction {
  const item = stratCoreState.actions.find(a => a.id === id);
  if (!item) throw new Error('AUD-STRAT-404 战略举措不存在');
  return { ...item };
}

export function actionCreate(cmd: {
  name: string;
  ownerDept: string;
  ownerName: string;
  year: number;
  milestone: string;
  targetDesc: string;
  dueAt: string;
  riskNote: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STRAT-400 举措名称不能为空');
  if (!cmd.ownerDept.trim()) throw new Error('AUD-STRAT-400 责任部门不能为空');
  const id = uid('act');
  const seqNo = String(stratCoreState.actions.length + 1).padStart(2, '0');
  stratCoreState.actions.unshift({
    id,
    code: `STR-2026-${seqNo}`,
    name,
    ownerDept: cmd.ownerDept.trim(),
    ownerName: cmd.ownerName.trim() || '未指定',
    year: Number(cmd.year) || 2026,
    milestone: cmd.milestone.trim() || '待明确里程碑',
    progress: 0,
    status: 'ONGOING',
    targetDesc: cmd.targetDesc.trim(),
    startedAt: demoToday(),
    dueAt: cmd.dueAt || demoYearLater(),
    riskLevel: 'MEDIUM',
    riskNote: cmd.riskNote.trim() || '暂未识别重大风险'
  });
  return id;
}

export function goalSummary(): StrategyGoal[] {
  return stratCoreState.goals.map(g => ({ ...g }));
}

// ---------------- 经营绩效 ----------------

export function perfPage(params: {
  unit?: string | null;
  year?: number | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PerfIndicator> {
  const text = kw(params.keyword);
  const list = stratCoreState.perfIndicators.filter(p => {
    if (params.unit && p.unit !== params.unit) return false;
    if (params.year && Number(p.year) !== Number(params.year)) return false;
    if (text && ![p.unit, p.indicator, p.note].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function perfDetail(id: string): PerfIndicator {
  const item = stratCoreState.perfIndicators.find(p => p.id === id);
  if (!item) throw new Error('AUD-STRAT-404 绩效指标不存在');
  return { ...item };
}

export function perfCreate(cmd: {
  unit: string;
  year: number;
  indicator: string;
  unitLabel: string;
  target: number;
  actual: number;
  note: string;
}): string {
  if (!cmd.unit.trim()) throw new Error('AUD-STRAT-400 单位不能为空');
  if (!cmd.indicator.trim()) throw new Error('AUD-STRAT-400 指标名称不能为空');
  const target = Number(cmd.target);
  const actual = Number(cmd.actual);
  if (Number.isNaN(target) || Number.isNaN(actual)) throw new Error('AUD-STRAT-400 目标值与实际值必须为数字');
  const attainment = target > 0 ? Math.round((actual / target) * 1000) / 10 : 0;
  const deviation = target > 0 ? Math.round((Math.abs(actual - target) / target) * 1000) / 10 : 0;
  const id = uid('perf');
  const seqNo = String(stratCoreState.perfIndicators.length + 1).padStart(2, '0');
  stratCoreState.perfIndicators.push({
    id,
    code: `PERF-2026-${seqNo}`,
    unit: cmd.unit.trim(),
    year: Number(cmd.year) || 2026,
    indicator: cmd.indicator.trim(),
    unitLabel: cmd.unitLabel.trim() || '亿元',
    target,
    actual,
    attainment,
    deviation,
    trend: [
      Math.round(actual * 0.8 * 10) / 10,
      Math.round(actual * 0.85 * 10) / 10,
      Math.round(actual * 0.9 * 10) / 10,
      Math.round(actual * 0.95 * 10) / 10,
      actual
    ],
    note: cmd.note.trim() || '新增指标待复核'
  });
  return id;
}

// ---------------- 管理审计项目与缺陷 ----------------

export function mgmtProjectPage(params: {
  status?: MgmtStatus | null;
  phase?: MgmtPhase | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<MgmtProject> {
  const text = kw(params.keyword);
  const list = stratCoreState.mgmtProjects.filter(p => {
    if (params.status && p.status !== params.status) return false;
    if (params.phase && p.phase !== params.phase) return false;
    if (text && ![p.name, p.targetUnit, p.scope, p.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function mgmtProjectDetail(id: string): MgmtProject {
  const item = stratCoreState.mgmtProjects.find(p => p.id === id);
  if (!item) throw new Error('AUD-STRAT-404 管理审计项目不存在');
  return { ...item };
}

export function mgmtProjectCreate(cmd: {
  name: string;
  targetUnit: string;
  scope: string;
  ownerName: string;
  startAt: string;
  endAt: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STRAT-400 项目名称不能为空');
  if (!cmd.targetUnit.trim()) throw new Error('AUD-STRAT-400 对象单位不能为空');
  const id = uid('mgmt');
  const seqNo = String(stratCoreState.mgmtProjects.length + 1).padStart(2, '0');
  stratCoreState.mgmtProjects.unshift({
    id,
    code: `PRJ-2026-${seqNo}`,
    name,
    targetUnit: cmd.targetUnit.trim(),
    scope: cmd.scope.trim() || '待明确审计范围',
    phase: 'PLAN',
    status: 'OPEN',
    ownerName: cmd.ownerName.trim() || '未指定',
    startAt: cmd.startAt || demoToday(),
    endAt: cmd.endAt || demoYearLater(),
    conclusion: '审计方案已编制，待进场实施'
  });
  return id;
}

export function defectPage(params: {
  projectId?: string | null;
  priority?: DefectPriority | null;
  status?: DefectStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<MgmtDefect> {
  const text = kw(params.keyword);
  const list = stratCoreState.defects.filter(d => {
    if (params.projectId && d.projectId !== params.projectId) return false;
    if (params.priority && d.priority !== params.priority) return false;
    if (params.status && d.status !== params.status) return false;
    if (text && ![d.title, d.projectName, d.unit, d.rootCause, d.suggestion].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function defectDetail(id: string): MgmtDefect {
  const item = stratCoreState.defects.find(d => d.id === id);
  if (!item) throw new Error('AUD-STRAT-404 管理缺陷不存在');
  return { ...item };
}

export function defectCreate(cmd: {
  projectId: string;
  title: string;
  rootCause: string;
  suggestion: string;
  priority: DefectPriority;
}): string {
  const project = stratCoreState.mgmtProjects.find(p => p.id === cmd.projectId);
  if (!project) throw new Error('AUD-STRAT-404 关联审计项目不存在');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-STRAT-400 缺陷事项不能为空');
  const id = uid('def');
  const seqNo = String(stratCoreState.defects.length + 1).padStart(2, '0');
  stratCoreState.defects.unshift({
    id,
    code: `DEF-2026-${seqNo}`,
    projectId: project.id,
    projectName: project.name,
    unit: project.targetUnit,
    title,
    rootCause: cmd.rootCause.trim() || '待进一步分析根因',
    suggestion: cmd.suggestion.trim() || '待提出整改建议',
    priority: cmd.priority || 'MEDIUM',
    status: 'OPEN',
    foundAt: demoToday()
  });
  return id;
}

export function defectStatus(id: string, status: DefectStatus): void {
  const item = stratCoreState.defects.find(d => d.id === id);
  if (!item) throw new Error('AUD-STRAT-404 管理缺陷不存在');
  if (!['OPEN', 'RECTIFYING', 'CLOSED'].includes(status)) throw new Error('AUD-STRAT-400 缺陷状态取值非法');
  item.status = status;
}

// ---------------- 价值审计 ----------------

export function valueSummary(): {
  eva: number;
  economicAdded: number;
  costDown: number;
  mgmtItems: number;
  confirmed: number;
} {
  const items = stratCoreState.valueItems;
  const confirmed = items.filter(v => v.status === 'CONFIRMED');
  const eva = confirmed.filter(v => v.type === 'EVA').reduce((s, v) => s + v.contribution, 0);
  const costDown = confirmed.filter(v => v.type === 'COST_DOWN').reduce((s, v) => s + v.contribution, 0);
  const eff = confirmed.filter(v => v.type === 'EFFICIENCY').reduce((s, v) => s + v.contribution, 0);
  const mgmtItems = confirmed.filter(v => v.type === 'MANAGEMENT').length;
  return {
    eva,
    economicAdded: eva + costDown + eff,
    costDown,
    mgmtItems,
    confirmed: confirmed.length
  };
}

export function valuePage(params: {
  type?: ValueType | null;
  status?: ValueStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ValueItem> {
  const text = kw(params.keyword);
  const list = stratCoreState.valueItems.filter(v => {
    if (params.type && v.type !== params.type) return false;
    if (params.status && v.status !== params.status) return false;
    if (text && ![v.projectName, v.dept, v.ownerName, v.note].some(x => kw(x).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function valueDetail(id: string): ValueItem {
  const item = stratCoreState.valueItems.find(v => v.id === id);
  if (!item) throw new Error('AUD-STRAT-404 价值贡献记录不存在');
  return { ...item };
}

export function valueRecognize(id: string, status: ValueStatus): void {
  const item = stratCoreState.valueItems.find(v => v.id === id);
  if (!item) throw new Error('AUD-STRAT-404 价值贡献记录不存在');
  if (!['PENDING', 'CONFIRMED', 'REJECTED'].includes(status)) throw new Error('AUD-STRAT-400 认定状态取值非法');
  item.status = status;
  item.recognizedAt = status === 'PENDING' ? null : demoToday();
}

// ============================================================================
// 20261227-C10 深度补齐：战略目标 / 举措 / 绩效 / 管理审计项目与缺陷 / 价值记录的增改删与流转。
// 仅改写前端演示内存库，刷新后由 resetStratCoreDemo 复位；新增 ID 使用 c10- 前缀，不动既有种子 ID。
// ============================================================================

function c10Id(prefix: string): string {
  return `${prefix}-c10-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

function recalcAttainment(target: number, actual: number): { attainment: number; deviation: number } {
  const t = Number(target);
  const a = Number(actual);
  if (!Number.isFinite(t) || !Number.isFinite(a) || t <= 0) return { attainment: 0, deviation: 0 };
  return {
    attainment: Math.round((a / t) * 1000) / 10,
    deviation: Math.round((Math.abs(a - t) / t) * 1000) / 10
  };
}

// ---- 战略目标 ----

export interface GoalCmd {
  name: string;
  target: number;
  actual: number;
  note: string;
}

export function goalCreate(cmd: GoalCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写目标名称');
  const id = c10Id('goal');
  const calc = recalcAttainment(cmd.target, cmd.actual);
  stratCoreState.goals.push({
    id,
    code: `STR-GOAL-C10-${String(stratCoreState.goals.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    target: Number(cmd.target) || 0,
    actual: Number(cmd.actual) || 0,
    attainment: calc.attainment,
    note: cmd.note.trim()
  });
  return id;
}

export function goalUpdate(id: string, cmd: GoalCmd): void {
  const g = stratCoreState.goals.find(x => x.id === id);
  if (!g) throw new Error('战略目标不存在');
  const calc = recalcAttainment(cmd.target, cmd.actual);
  Object.assign(g, {
    name: cmd.name.trim() || g.name,
    target: Number(cmd.target) || 0,
    actual: Number(cmd.actual) || 0,
    attainment: calc.attainment,
    note: cmd.note.trim()
  });
}

export function goalRemove(id: string): void {
  const idx = stratCoreState.goals.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('战略目标不存在');
  stratCoreState.goals.splice(idx, 1);
}

// ---- 战略举措 ----

export interface ActionUpdateCmd {
  name: string;
  ownerDept: string;
  ownerName: string;
  year: number;
  milestone: string;
  targetDesc: string;
  dueAt: string;
  riskLevel: RiskLevel;
  riskNote: string;
  progress: number;
  status: ActionStatus;
}

export function actionUpdate(id: string, cmd: ActionUpdateCmd): void {
  const a = stratCoreState.actions.find(x => x.id === id);
  if (!a) throw new Error('战略举措不存在');
  if (!cmd.name.trim()) throw new Error('举措名称不能为空');
  const progress = Math.min(100, Math.max(0, Number(cmd.progress) || 0));
  Object.assign(a, {
    name: cmd.name.trim(),
    ownerDept: cmd.ownerDept.trim() || a.ownerDept,
    ownerName: cmd.ownerName.trim() || a.ownerName,
    year: Number(cmd.year) || a.year,
    milestone: cmd.milestone.trim() || a.milestone,
    targetDesc: cmd.targetDesc.trim(),
    dueAt: cmd.dueAt || a.dueAt,
    riskLevel: cmd.riskLevel,
    riskNote: cmd.riskNote.trim(),
    progress,
    status: progress >= 100 ? 'DONE' : cmd.status
  });
}

export function actionRemove(id: string): void {
  const idx = stratCoreState.actions.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('战略举措不存在');
  stratCoreState.actions.splice(idx, 1);
}

export function actionProgress(id: string, progress: number, status?: ActionStatus): void {
  const a = stratCoreState.actions.find(x => x.id === id);
  if (!a) throw new Error('战略举措不存在');
  const p = Math.min(100, Math.max(0, Number(progress) || 0));
  a.progress = p;
  if (p >= 100) a.status = 'DONE';
  else if (status) a.status = status;
  else if (a.status === 'DONE') a.status = 'ONGOING';
}

// ---- 经营绩效指标 ----

export interface PerfUpdateCmd {
  unit: string;
  year: number;
  indicator: string;
  unitLabel: string;
  target: number;
  actual: number;
  note: string;
}

export function perfUpdate(id: string, cmd: PerfUpdateCmd): void {
  const p = stratCoreState.perfIndicators.find(x => x.id === id);
  if (!p) throw new Error('绩效指标不存在');
  if (!cmd.unit.trim() || !cmd.indicator.trim()) throw new Error('单位与指标名称不能为空');
  const calc = recalcAttainment(cmd.target, cmd.actual);
  Object.assign(p, {
    unit: cmd.unit.trim(),
    year: Number(cmd.year) || p.year,
    indicator: cmd.indicator.trim(),
    unitLabel: cmd.unitLabel.trim() || p.unitLabel,
    target: Number(cmd.target) || 0,
    actual: Number(cmd.actual) || 0,
    attainment: calc.attainment,
    deviation: calc.deviation,
    note: cmd.note.trim()
  });
}

export function perfRemove(id: string): void {
  const idx = stratCoreState.perfIndicators.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('绩效指标不存在');
  stratCoreState.perfIndicators.splice(idx, 1);
}

// ---- 管理审计项目 ----

export interface MgmtProjectUpdateCmd {
  name: string;
  targetUnit: string;
  scope: string;
  ownerName: string;
  startAt: string;
  endAt: string;
  phase: MgmtPhase;
  status: MgmtStatus;
  conclusion: string;
}

export function mgmtProjectUpdate(id: string, cmd: MgmtProjectUpdateCmd): void {
  const p = stratCoreState.mgmtProjects.find(x => x.id === id);
  if (!p) throw new Error('管理审计项目不存在');
  if (!cmd.name.trim()) throw new Error('项目名称不能为空');
  Object.assign(p, {
    name: cmd.name.trim(),
    targetUnit: cmd.targetUnit.trim() || p.targetUnit,
    scope: cmd.scope.trim(),
    ownerName: cmd.ownerName.trim() || p.ownerName,
    startAt: cmd.startAt || p.startAt,
    endAt: cmd.endAt || p.endAt,
    phase: cmd.phase,
    status: cmd.status,
    conclusion: cmd.conclusion.trim()
  });
}

export function mgmtProjectRemove(id: string): void {
  const idx = stratCoreState.mgmtProjects.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('管理审计项目不存在');
  stratCoreState.mgmtProjects.splice(idx, 1);
  stratCoreState.defects = stratCoreState.defects.filter(d => d.projectId !== id);
}

// ---- 管理缺陷 ----

export interface DefectUpdateCmd {
  projectId: string;
  title: string;
  unit: string;
  rootCause: string;
  suggestion: string;
  priority: DefectPriority;
  status: DefectStatus;
}

export function defectUpdate(id: string, cmd: DefectUpdateCmd): void {
  const d = stratCoreState.defects.find(x => x.id === id);
  if (!d) throw new Error('管理缺陷不存在');
  const project = stratCoreState.mgmtProjects.find(p => p.id === cmd.projectId);
  if (!project) throw new Error('关联审计项目不存在');
  if (!cmd.title.trim()) throw new Error('缺陷事项不能为空');
  Object.assign(d, {
    projectId: project.id,
    projectName: project.name,
    unit: cmd.unit.trim() || project.targetUnit,
    title: cmd.title.trim(),
    rootCause: cmd.rootCause.trim(),
    suggestion: cmd.suggestion.trim(),
    priority: cmd.priority,
    status: cmd.status
  });
}

export function defectRemove(id: string): void {
  const idx = stratCoreState.defects.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('管理缺陷不存在');
  stratCoreState.defects.splice(idx, 1);
}

// ---- 价值贡献 ----

export interface ValueCmd {
  projectName: string;
  type: ValueType;
  contribution: number;
  dept: string;
  ownerName: string;
  year: number;
  note: string;
}

export function valueCreate(cmd: ValueCmd): string {
  if (!cmd.projectName.trim()) throw new Error('请填写价值项目名称');
  const id = c10Id('val');
  stratCoreState.valueItems.unshift({
    id,
    code: `VAL-C10-${String(stratCoreState.valueItems.length + 1).padStart(2, '0')}`,
    projectName: cmd.projectName.trim(),
    type: cmd.type,
    contribution: Number(cmd.contribution) || 0,
    status: 'PENDING',
    dept: cmd.dept.trim() || '审计部',
    ownerName: cmd.ownerName.trim() || '未指定',
    year: Number(cmd.year) || 2026,
    note: cmd.note.trim(),
    recognizedAt: null
  });
  return id;
}

export function valueUpdate(id: string, cmd: ValueCmd): void {
  const v = stratCoreState.valueItems.find(x => x.id === id);
  if (!v) throw new Error('价值贡献记录不存在');
  if (v.status === 'CONFIRMED') throw new Error('已认定记录为只读，如需调整请先驳回');
  Object.assign(v, {
    projectName: cmd.projectName.trim() || v.projectName,
    type: cmd.type,
    contribution: Number(cmd.contribution) || 0,
    dept: cmd.dept.trim() || v.dept,
    ownerName: cmd.ownerName.trim() || v.ownerName,
    year: Number(cmd.year) || v.year,
    note: cmd.note.trim()
  });
}

export function valueRemove(id: string): void {
  const idx = stratCoreState.valueItems.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('价值贡献记录不存在');
  stratCoreState.valueItems.splice(idx, 1);
}
