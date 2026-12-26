/**
 * 20261225-chenweihua：FE-W29-03/06 量化分析（企业健康度 / 企业风险画像 / 流程挖掘 / 审计模型运算中心）演示内存库。
 * 模块级 reactive 单例，切页回来数据保留；演示态新增 / 转疑点 / 模型运行 / 权重保存等操作实时改写本内存库，
 * resetQuantAnalyticsDemo() 复位。类型与校验口径在此复述，页面层不直接做口径计算。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 2000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 类型定义 ----------------

export type HealthGrade = 'A' | 'B' | 'C' | 'D';

export interface HealthDimension {
  id: string;
  code: string;
  name: string;
  weight: number; // 维度权重（%），全部维度合计 = 100
  indicators: Array<{ id: string; name: string; weight: number }>;
}

export interface HealthUnit {
  id: string;
  orgCode: string;
  orgName: string;
  industry: string;
  grade: HealthGrade;
  totalScore: number;
  dimensionScores: Record<string, number>;
  trend: number[]; // 近 6 期综合得分
  riskCount: number;
  controlCount: number;
  owner: string;
  evaluateDate: string;
  comment: string;
}

export interface ProfileDimension {
  code: string;
  name: string;
  score: number; // 0-100，分越高表示该维度风险/短板越突出
}

export interface ProfileEntry {
  id: string;
  title: string;
  level: string;
  score: number;
  note: string;
}

export interface ProfileSnapshot {
  id: string;
  orgId: string;
  period: string;
  dimensions: ProfileDimension[];
  entries: Record<string, ProfileEntry[]>;
}

export interface ProfileOrg {
  id: string;
  code: string;
  name: string;
  industry: string;
  periods: string[];
}

export interface MiningLog {
  id: string;
  name: string;
  source: string;
  caseCount: number;
  eventCount: number;
  owner: string;
  importedAt: string;
}

export interface MiningNode {
  id: string;
  activity: string;
  freq: number;
  avgDurationMin: number;
  x: number;
  y: number;
}

export interface MiningEdge {
  source: string;
  target: string;
  freq: number;
}

export interface MiningConsistency {
  fitness: number;
  precision: number;
  sampleCount: number;
  analyzedAt: string;
}

export type DeviationSeverity = 'HIGH' | 'MEDIUM' | 'LOW';
export type DeviationStatus = 'OPEN' | 'FLAGGED';

export interface MiningDeviation {
  id: string;
  caseId: string;
  activity: string;
  deviationType: string;
  severity: DeviationSeverity;
  description: string;
  durationMin: number;
  status: DeviationStatus;
  flaggedIssueId: string | null;
}

export interface MiningBottleneck {
  id: string;
  activity: string;
  freq: number;
  avgDurationMin: number;
  waitDurationMin: number;
  rank: number;
}

export type ModelStatus = 'ENABLE' | 'DISABLE';
export type ModelRunStatus = 'SUCCESS' | 'FAILED' | 'RUNNING';

export interface AuditModel {
  id: string;
  code: string;
  name: string;
  type: string;
  version: string;
  status: ModelStatus;
  hitCount: number;
  description: string;
  lastRunAt: string | null;
}

export interface ModelRun {
  id: string;
  modelId: string;
  ranAt: string;
  durationSec: number;
  hitCount: number;
  status: ModelRunStatus;
  remark: string;
}

export interface ModelHit {
  id: string;
  runId: string;
  modelId: string;
  objectType: string;
  objectName: string;
  amount: number;
  score: number;
  ruleHit: string;
  note: string;
  flaggedIssueId: string | null;
}

export interface ModelIssue {
  id: string;
  sourceType: 'MODEL' | 'MINING';
  sourceId: string;
  title: string;
  level: DeviationSeverity;
  createdAt: string;
  status: 'OPEN';
}

// ---------------- 内存状态 ----------------

export const state = reactive({
  dimensions: [] as HealthDimension[],
  units: [] as HealthUnit[],
  profileOrgs: [] as ProfileOrg[],
  snapshots: [] as ProfileSnapshot[],
  miningLogs: [] as MiningLog[],
  miningNodes: [] as MiningNode[],
  miningEdges: [] as MiningEdge[],
  consistency: null as MiningConsistency | null,
  deviations: [] as MiningDeviation[],
  bottlenecks: [] as MiningBottleneck[],
  models: [] as AuditModel[],
  runs: [] as ModelRun[],
  hits: [] as ModelHit[],
  issues: [] as ModelIssue[]
});

// ---------------- 播种 / 复位 ----------------

const DIM_SEED: Array<{ code: string; name: string; weight: number; indicators: Array<[string, string, number]> }> = [
  {
    code: 'STRATEGY',
    name: '战略与市场',
    weight: 20,
    indicators: [
      ['STRATEGY-I1', '战略目标一致性', 50],
      ['STRATEGY-I2', '市场地位变化', 50]
    ]
  },
  {
    code: 'FINANCE',
    name: '财务健康',
    weight: 25,
    indicators: [
      ['FINANCE-I1', '盈利质量', 40],
      ['FINANCE-I2', '现金流充裕度', 35],
      ['FINANCE-I3', '资产质量', 25]
    ]
  },
  {
    code: 'CONTROL',
    name: '内控有效性',
    weight: 20,
    indicators: [
      ['CONTROL-I1', '关键控制覆盖率', 55],
      ['CONTROL-I2', '控制测试有效率', 45]
    ]
  },
  {
    code: 'COMPLIANCE',
    name: '合规履约',
    weight: 15,
    indicators: [
      ['COMPLIANCE-I1', '合规义务覆盖率', 60],
      ['COMPLIANCE-I2', '处罚与诉讼记录', 40]
    ]
  },
  {
    code: 'OPERATION',
    name: '运营效率',
    weight: 12,
    indicators: [
      ['OPERATION-I1', '流程时效', 50],
      ['OPERATION-I2', '运营成本控制', 50]
    ]
  },
  {
    code: 'DEBT',
    name: '债务结构',
    weight: 8,
    indicators: [['DEBT-I1', '负债与偿债压力', 100]]
  }
];

const UNIT_SEED: Array<{
  orgCode: string;
  orgName: string;
  industry: string;
  grade: HealthGrade;
  totalScore: number;
  dims: number[];
  trend: number[];
  riskCount: number;
  controlCount: number;
  owner: string;
  comment: string;
}> = [
  {
    orgCode: 'GRP-001',
    orgName: '集团本部',
    industry: '综合管理',
    grade: 'A',
    totalScore: 88,
    dims: [86, 90, 89, 92, 85, 84],
    trend: [82, 84, 83, 86, 87, 88],
    riskCount: 3,
    controlCount: 42,
    owner: '王建国',
    comment: '战略执行到位，关键控制运行有效，现金流充裕，继续保持。'
  },
  {
    orgCode: 'GRP-002',
    orgName: '华南投资发展有限公司',
    industry: '投资运营',
    grade: 'B',
    totalScore: 78,
    dims: [76, 80, 77, 81, 75, 74],
    trend: [74, 75, 77, 76, 78, 78],
    riskCount: 7,
    controlCount: 35,
    owner: '李晓梅',
    comment: '投资项目回报周期偏长，建议按季复核重大项目进度与收益。'
  },
  {
    orgCode: 'GRP-003',
    orgName: '华东供应链有限公司',
    industry: '供应链',
    grade: 'B',
    totalScore: 74,
    dims: [72, 75, 73, 76, 77, 71],
    trend: [70, 71, 73, 72, 74, 74],
    riskCount: 6,
    controlCount: 31,
    owner: '张伟',
    comment: '供应商集中度偏高，库存周转处于行业中位水平。'
  },
  {
    orgCode: 'GRP-004',
    orgName: '西部工程建设有限公司',
    industry: '工程建设',
    grade: 'C',
    totalScore: 62,
    dims: [60, 58, 64, 61, 63, 57],
    trend: [66, 64, 63, 61, 62, 62],
    riskCount: 12,
    controlCount: 28,
    owner: '赵德柱',
    comment: '项目回款滞后，现场安全与分包管理存在短板，需重点跟踪。'
  },
  {
    orgCode: 'GRP-005',
    orgName: '北方能源装备有限公司',
    industry: '装备制造',
    grade: 'B',
    totalScore: 71,
    dims: [70, 72, 70, 73, 71, 69],
    trend: [68, 69, 70, 70, 71, 71],
    riskCount: 8,
    controlCount: 30,
    owner: '陈立新',
    comment: '订单结构稳定，应收账款账期略有拉长，需加强账龄管理。'
  },
  {
    orgCode: 'GRP-006',
    orgName: '中南房地产开发有限公司',
    industry: '房地产开发',
    grade: 'C',
    totalScore: 58,
    dims: [55, 52, 60, 57, 59, 54],
    trend: [63, 61, 59, 58, 57, 58],
    riskCount: 15,
    controlCount: 26,
    owner: '刘海燕',
    comment: '去化压力较大，存货跌价风险上升，建议计提并压降有息负债。'
  },
  {
    orgCode: 'GRP-007',
    orgName: '海外工程分公司',
    industry: '境外工程',
    grade: 'D',
    totalScore: 49,
    dims: [46, 48, 50, 45, 52, 43],
    trend: [55, 53, 51, 50, 48, 49],
    riskCount: 18,
    controlCount: 22,
    owner: '周远征',
    comment: '汇率与地缘风险叠加，项目进度与合规手续滞后，列入重点关注名单。'
  },
  {
    orgCode: 'GRP-008',
    orgName: '金融控股有限公司',
    industry: '金融服务',
    grade: 'A',
    totalScore: 85,
    dims: [84, 87, 83, 86, 82, 86],
    trend: [80, 81, 83, 84, 84, 85],
    riskCount: 4,
    controlCount: 38,
    owner: '孙明',
    comment: '风控体系健全，资产质量稳定，监管指标全部达标。'
  },
  {
    orgCode: 'GRP-009',
    orgName: '数字科技有限公司',
    industry: '信息技术',
    grade: 'B',
    totalScore: 76,
    dims: [78, 74, 75, 77, 78, 73],
    trend: [72, 73, 75, 75, 76, 76],
    riskCount: 5,
    controlCount: 29,
    owner: '吴晨曦',
    comment: '技术投入持续加大，盈利尚未完全释放，数据安全控制需持续加固。'
  },
  {
    orgCode: 'GRP-010',
    orgName: '物流运输有限公司',
    industry: '物流运输',
    grade: 'C',
    totalScore: 65,
    dims: [63, 64, 66, 65, 67, 61],
    trend: [67, 66, 66, 65, 65, 65],
    riskCount: 9,
    controlCount: 27,
    owner: '郑国强',
    comment: '运费价格波动影响毛利，车辆与油耗管理存在优化空间。'
  }
];

const PROFILE_ORG_SEED: Array<{ code: string; name: string; industry: string }> = [
  { code: 'GRP-001', name: '集团本部', industry: '综合管理' },
  { code: 'GRP-002', name: '华南投资发展有限公司', industry: '投资运营' },
  { code: 'GRP-003', name: '华东供应链有限公司', industry: '供应链' },
  { code: 'GRP-004', name: '西部工程建设有限公司', industry: '工程建设' },
  { code: 'GRP-005', name: '北方能源装备有限公司', industry: '装备制造' },
  { code: 'GRP-006', name: '中南房地产开发有限公司', industry: '房地产开发' },
  { code: 'GRP-007', name: '海外工程分公司', industry: '境外工程' },
  { code: 'GRP-009', name: '数字科技有限公司', industry: '信息技术' }
];

const PROFILE_DIM_CODE = ['RISK', 'CONTROL', 'COMPLIANCE', 'AUDIT', 'DEBT', 'OPERATION'];
const PROFILE_DIM_NAME: Record<string, string> = {
  RISK: '风险水平',
  CONTROL: '内控有效',
  COMPLIANCE: '合规履约',
  AUDIT: '审计发现',
  DEBT: '债务压力',
  OPERATION: '运营效率'
};

const MINING_NODE_SEED: Array<[string, string, number, number, number, number]> = [
  ['N1', '提交申请', 1280, 4.2, 90, 100],
  ['N2', '部门审批', 1210, 18.6, 230, 60],
  ['N3', '财务复核', 1086, 32.4, 370, 110],
  ['N4', '合同拟定', 962, 26.8, 510, 60],
  ['N5', '法务审查', 884, 41.5, 650, 120],
  ['N6', '分管领导审批', 795, 22.1, 790, 70],
  ['N7', '付款执行', 742, 9.7, 930, 120],
  ['N8', '档案归档', 701, 12.3, 1070, 70],
  ['N9', '退回修改', 312, 15.9, 510, 170]
];

const MINING_EDGE_SEED: Array<[string, string, number]> = [
  ['N1', 'N2', 1210],
  ['N2', 'N3', 1086],
  ['N2', 'N9', 246],
  ['N3', 'N4', 962],
  ['N4', 'N5', 884],
  ['N5', 'N6', 795],
  ['N5', 'N9', 66],
  ['N6', 'N7', 742],
  ['N7', 'N8', 701],
  ['N9', 'N4', 288]
];

const MODEL_SEED: Array<{
  code: string;
  name: string;
  type: string;
  version: string;
  status: ModelStatus;
  hitCount: number;
  description: string;
  lastRunAt: string | null;
}> = [
  {
    code: 'MDL-001',
    name: '大额异常支出识别模型',
    type: '规则+异常检测',
    version: 'V2.3',
    status: 'ENABLE',
    hitCount: 47,
    description: '识别单笔超阈值、拆分报销、非常规对手方等异常支出。',
    lastRunAt: '2026-12-25 09:12:30'
  },
  {
    code: 'MDL-002',
    name: '采购围串标识别模型',
    type: '聚类分析',
    version: 'V1.8',
    status: 'ENABLE',
    hitCount: 23,
    description: '按投标文件相似度、报价分布与中标关联度识别围串标线索。',
    lastRunAt: '2026-12-24 17:40:11'
  },
  {
    code: 'MDL-003',
    name: '往来款长期挂账模型',
    type: '规则勾稽',
    version: 'V1.5',
    status: 'ENABLE',
    hitCount: 31,
    description: '扫描应收/应付/其他往来款账龄超 180 天且无发生额的明细。',
    lastRunAt: '2026-12-24 15:22:48'
  },
  {
    code: 'MDL-004',
    name: '收入成本配比模型',
    type: '回归比对',
    version: 'V2.0',
    status: 'ENABLE',
    hitCount: 18,
    description: '比对收入确认与成本结转节奏，识别跨期与配比偏差。',
    lastRunAt: '2026-12-23 11:05:56'
  },
  {
    code: 'MDL-005',
    name: '资金支付超权限模型',
    type: '规则校验',
    version: 'V1.2',
    status: 'ENABLE',
    hitCount: 12,
    description: '按授权矩阵校验支付审批层级与金额是否越权。',
    lastRunAt: '2026-12-23 09:48:20'
  },
  {
    code: 'MDL-006',
    name: '存货跌价预警模型',
    type: '趋势预测',
    version: 'V1.4',
    status: 'ENABLE',
    hitCount: 15,
    description: '结合库龄、周转与市价走势提示存货减值风险。',
    lastRunAt: '2026-12-22 16:31:09'
  },
  {
    code: 'MDL-007',
    name: '费用预算偏离模型',
    type: '回归比对',
    version: 'V1.1',
    status: 'ENABLE',
    hitCount: 26,
    description: '按费用科目对比预算执行率与同期同比，识别异常超支。',
    lastRunAt: '2026-12-22 10:14:37'
  },
  {
    code: 'MDL-008',
    name: '关联交易公允性模型',
    type: '规则+异常检测',
    version: 'V2.1',
    status: 'DISABLE',
    hitCount: 9,
    description: '比对关联交易价格与非关联第三方价格，提示公允性偏差。',
    lastRunAt: '2026-12-18 14:55:02'
  },
  {
    code: 'MDL-009',
    name: '合同履约逾期模型',
    type: '规则校验',
    version: 'V1.0',
    status: 'ENABLE',
    hitCount: 20,
    description: '跟踪合同付款、交付节点与履约状态，识别逾期未闭环事项。',
    lastRunAt: '2026-12-21 18:03:44'
  },
  {
    code: 'MDL-010',
    name: '税务风险勾稽模型',
    type: '规则勾稽',
    version: 'V1.3',
    status: 'DISABLE',
    hitCount: 11,
    description: '勾稽发票、申报与账面收入成本，提示涉税异常。',
    lastRunAt: '2026-12-15 08:40:19'
  }
];

function seedSnapshots(): void {
  const periods = ['2026-H1', '2025-H2'];
  PROFILE_ORG_SEED.forEach((org, oi) => {
    periods.forEach((period, pi) => {
      const base = [62, 70, 55, 48, 58, 66];
      const dims: ProfileDimension[] = PROFILE_DIM_CODE.map((code, di) => ({
        code,
        name: PROFILE_DIM_NAME[code],
        score: Math.min(96, Math.max(18, base[di] + (oi % 3) * 4 - pi * 6 + di))
      }));
      const entries: Record<string, ProfileEntry[]> = {
        RISK: [
          {
            id: `PS-${oi}-${pi}-R1`,
            title: '重大项目投资集中度偏高',
            level: 'HIGH',
            score: 78,
            note: '前三大项目占用资金占比较高，收益回收周期偏长。'
          },
          {
            id: `PS-${oi}-${pi}-R2`,
            title: '应收账款账龄结构老化',
            level: 'MEDIUM',
            score: 64,
            note: '一年以上应收占比上升，回款周期拉长。'
          },
          {
            id: `PS-${oi}-${pi}-R3`,
            title: '市场价格波动影响毛利',
            level: 'LOW',
            score: 41,
            note: '主要原材料与产品价格波动对毛利形成阶段性压力。'
          }
        ],
        CONTROL: [
          {
            id: `PS-${oi}-${pi}-C1`,
            title: '关键控制覆盖率',
            level: 'MEDIUM',
            score: 68,
            note: '部分新增业务事项尚未纳入控制矩阵，需补充控制点。'
          },
          {
            id: `PS-${oi}-${pi}-C2`,
            title: '控制测试有效率',
            level: 'LOW',
            score: 52,
            note: '抽样测试中个别控制未按规定频次执行，整改已闭环。'
          },
          {
            id: `PS-${oi}-${pi}-C3`,
            title: '岗位分离执行情况',
            level: 'LOW',
            score: 35,
            note: '不相容岗位分离总体到位，个别辅助岗位存在兼任。'
          }
        ],
        COMPLIANCE: [
          {
            id: `PS-${oi}-${pi}-L1`,
            title: '合规义务清单覆盖',
            level: 'MEDIUM',
            score: 59,
            note: '行业监管新规已识别并纳入清单，部分条款待落地制度。'
          },
          {
            id: `PS-${oi}-${pi}-L2`,
            title: '行政处罚与诉讼记录',
            level: 'LOW',
            score: 28,
            note: '报告期内无重大行政处罚，存量诉讼均按计划推进。'
          }
        ],
        AUDIT: [
          {
            id: `PS-${oi}-${pi}-A1`,
            title: '内审发现问题整改',
            level: 'MEDIUM',
            score: 57,
            note: '上年度审计发现问题整改完成率较高，剩余事项跨期推进。'
          },
          {
            id: `PS-${oi}-${pi}-A2`,
            title: '外审管理建议跟进',
            level: 'LOW',
            score: 33,
            note: '外部审计管理建议已分解到责任部门，按月跟踪。'
          }
        ],
        DEBT: [
          {
            id: `PS-${oi}-${pi}-D1`,
            title: '资产负债率水平',
            level: 'MEDIUM',
            score: 61,
            note: '资产负债率处于行业中位，有息负债结构以中长期为主。'
          },
          {
            id: `PS-${oi}-${pi}-D2`,
            title: '短期偿债能力',
            level: 'LOW',
            score: 44,
            note: '流动比率与速动比率基本达标，短期偿债压力可控。'
          }
        ],
        OPERATION: [
          {
            id: `PS-${oi}-${pi}-O1`,
            title: '业务流程时效',
            level: 'MEDIUM',
            score: 63,
            note: '审批环节平均时长偏长，存在环节等待与退回返工。'
          },
          {
            id: `PS-${oi}-${pi}-O2`,
            title: '运营成本控制',
            level: 'LOW',
            score: 47,
            note: '单位运营成本同比小幅上升，费用管控仍有优化空间。'
          }
        ]
      };
      state.snapshots.push({
        id: `PROF-SNAP-${String(oi + 1).padStart(2, '0')}-${pi + 1}`,
        orgId: org.code,
        period,
        dimensions: dims,
        entries
      });
    });
    state.profileOrgs.push({ id: org.code, code: org.code, name: org.name, industry: org.industry, periods });
  });
}

function seedDeviations(): void {
  const types = ['跳过审批节点', '重复执行活动', '环节超时等待', '回溯跳转', '并行顺序颠倒'];
  const severities: DeviationSeverity[] = ['HIGH', 'MEDIUM', 'MEDIUM', 'LOW', 'MEDIUM'];
  const acts = ['部门审批', '财务复核', '法务审查', '分管领导审批', '付款执行'];
  for (let i = 0; i < 10; i += 1) {
    const type = types[i % types.length];
    state.deviations.push({
      id: `DEV-2026-${String(i + 1).padStart(3, '0')}`,
      caseId: `CASE-${String(10241 + i)}`,
      activity: acts[i % acts.length],
      deviationType: type,
      severity: severities[i % severities.length],
      description: `流程实例 ${10241 + i} 在「${acts[i % acts.length]}」环节出现${type}，与标准流程模型不一致，需人工核实。`,
      durationMin: 12 + ((i * 7) % 46),
      status: i % 4 === 3 ? 'FLAGGED' : 'OPEN',
      flaggedIssueId: i % 4 === 3 ? `ISS-MIN-${String(i + 1).padStart(3, '0')}` : null
    });
  }
}

function seedBottlenecks(): void {
  const rows: Array<[string, number, number, number]> = [
    ['法务审查', 884, 41.5, 26.8],
    ['财务复核', 1086, 32.4, 18.2],
    ['合同拟定', 962, 26.8, 15.4],
    ['部门审批', 1210, 18.6, 11.0],
    ['分管领导审批', 795, 22.1, 9.6],
    ['退回修改', 312, 15.9, 8.4],
    ['档案归档', 701, 12.3, 6.1],
    ['付款执行', 742, 9.7, 4.2]
  ];
  rows.forEach((r, i) => {
    state.bottlenecks.push({
      id: `BN-${String(i + 1).padStart(2, '0')}`,
      activity: r[0],
      freq: r[1],
      avgDurationMin: r[2],
      waitDurationMin: r[3],
      rank: i + 1
    });
  });
}

function seedRunsAndHits(): void {
  MODEL_SEED.forEach((m, mi) => {
    for (let k = 0; k < 2; k += 1) {
      const runId = `RUN-${String(mi + 1).padStart(2, '0')}-${k + 1}`;
      const hitCount = Math.max(0, m.hitCount - k * 3);
      state.runs.push({
        id: runId,
        modelId: m.code,
        ranAt: dayjs()
          .subtract(mi * 3 + k, 'day')
          .format('YYYY-MM-DD HH:mm:ss'),
        durationSec: 18 + ((mi * 13 + k * 7) % 96),
        hitCount,
        status: m.status === 'DISABLE' ? 'FAILED' : 'SUCCESS',
        remark: m.status === 'DISABLE' ? '模型已停用，本次运行未执行规则计算' : '规则计算完成，命中明细已归档'
      });
      const hitN = Math.min(3, Math.max(1, hitCount));
      for (let h = 0; h < hitN; h += 1) {
        state.hits.push({
          id: `HIT-${runId}-${h + 1}`,
          runId,
          modelId: m.code,
          objectType: ['凭证', '合同', '采购订单', '报销单'][h % 4],
          objectName: `${m.name}命中条目 ${String(mi + 1).padStart(2, '0')}-${h + 1}`,
          amount: 12000 + ((mi * 17357 + h * 8921) % 480000),
          score: 62 + ((mi * 11 + h * 7) % 35),
          ruleHit: ['金额超阈值', '对手方异常', '账龄超期', '预算偏离'][h % 4],
          note: '命中规则后转入疑点复核，需结合业务实质判断是否构成缺陷。',
          flaggedIssueId: null
        });
      }
    }
  });
}

export function resetQuantAnalyticsDemo(): void {
  state.dimensions = DIM_SEED.map(d => ({
    id: d.code,
    code: d.code,
    name: d.name,
    weight: d.weight,
    indicators: d.indicators.map(([id, name, weight]) => ({ id, name, weight }))
  }));
  state.units = UNIT_SEED.map((u, i) => ({
    id: `HU-${String(i + 1).padStart(3, '0')}`,
    orgCode: u.orgCode,
    orgName: u.orgName,
    industry: u.industry,
    grade: u.grade,
    totalScore: u.totalScore,
    dimensionScores: Object.fromEntries(DIM_SEED.map((d, di) => [d.code, u.dims[di]])),
    trend: [...u.trend],
    riskCount: u.riskCount,
    controlCount: u.controlCount,
    owner: u.owner,
    evaluateDate: '2026-12-20',
    comment: u.comment
  }));
  state.profileOrgs = [];
  state.snapshots = [];
  seedSnapshots();
  state.miningLogs = [
    {
      id: 'LOG-001',
      name: '采购付款流程事件日志（2026Q4）',
      source: 'ERP 支付流水',
      caseCount: 1280,
      eventCount: 9864,
      owner: '财务共享中心',
      importedAt: '2026-12-24 10:12:00'
    },
    {
      id: 'LOG-002',
      name: '合同审批流程事件日志（2026Q4）',
      source: '合同管理系统',
      caseCount: 962,
      eventCount: 7218,
      owner: '法务合规部',
      importedAt: '2026-12-23 16:40:00'
    },
    {
      id: 'LOG-003',
      name: '费用报销流程事件日志（2026Q3）',
      source: '费控系统',
      caseCount: 2145,
      eventCount: 12630,
      owner: '财务共享中心',
      importedAt: '2026-12-20 09:05:00'
    },
    {
      id: 'LOG-004',
      name: '采购招标流程事件日志（2026Q3）',
      source: '采购平台',
      caseCount: 486,
      eventCount: 3522,
      owner: '采购管理部',
      importedAt: '2026-12-18 14:26:00'
    },
    {
      id: 'LOG-005',
      name: '工程项目立项流程事件日志（2026Q2）',
      source: '项目管理系统',
      caseCount: 214,
      eventCount: 1890,
      owner: '工程管理部',
      importedAt: '2026-12-15 11:38:00'
    },
    {
      id: 'LOG-006',
      name: '付款申请流程事件日志（2026Q2）',
      source: 'ERP 支付流水',
      caseCount: 1320,
      eventCount: 8946,
      owner: '财务共享中心',
      importedAt: '2026-12-12 15:52:00'
    },
    {
      id: 'LOG-007',
      name: '用印申请流程事件日志（2026Q1）',
      source: 'OA 流程引擎',
      caseCount: 874,
      eventCount: 5102,
      owner: '综合办公室',
      importedAt: '2026-12-08 10:20:00'
    },
    {
      id: 'LOG-008',
      name: '供应商准入流程事件日志（2026Q1）',
      source: '采购平台',
      caseCount: 358,
      eventCount: 2411,
      owner: '采购管理部',
      importedAt: '2026-12-05 09:44:00'
    }
  ];
  state.miningNodes = MINING_NODE_SEED.map(([id, activity, freq, avgDurationMin, x, y]) => ({
    id,
    activity,
    freq,
    avgDurationMin,
    x,
    y
  }));
  state.miningEdges = MINING_EDGE_SEED.map(([source, target, freq]) => ({ source, target, freq }));
  state.consistency = { fitness: 0.862, precision: 0.794, sampleCount: 1280, analyzedAt: '2026-12-24 10:18:36' };
  state.deviations = [];
  seedDeviations();
  state.bottlenecks = [];
  seedBottlenecks();
  state.models = MODEL_SEED.map(m => ({ ...m, id: m.code }));
  state.runs = [];
  state.hits = [];
  seedRunsAndHits();
  state.issues = [
    {
      id: 'ISS-MIN-001',
      sourceType: 'MINING',
      sourceId: 'DEV-2026-004',
      title: '流程实例 10244 跳过审批节点（转疑点）',
      level: 'HIGH',
      createdAt: '2026-12-23 14:10:00',
      status: 'OPEN'
    },
    {
      id: 'ISS-MIN-002',
      sourceType: 'MINING',
      sourceId: 'DEV-2026-008',
      title: '流程实例 10248 并行顺序颠倒（转疑点）',
      level: 'MEDIUM',
      createdAt: '2026-12-22 11:32:00',
      status: 'OPEN'
    },
    {
      id: 'ISS-MIN-003',
      sourceType: 'MINING',
      sourceId: 'DEV-2026-007',
      title: '流程实例 10247 环节超时等待（转疑点）',
      level: 'MEDIUM',
      createdAt: '2026-12-21 16:05:00',
      status: 'OPEN'
    },
    {
      id: 'ISS-MDL-001',
      sourceType: 'MODEL',
      sourceId: 'HIT-RUN-01-1-1',
      title: '大额异常支出识别模型命中条目（转疑点）',
      level: 'HIGH',
      createdAt: '2026-12-25 09:20:00',
      status: 'OPEN'
    },
    {
      id: 'ISS-MDL-002',
      sourceType: 'MODEL',
      sourceId: 'HIT-RUN-03-1-1',
      title: '往来款长期挂账模型命中条目（转疑点）',
      level: 'MEDIUM',
      createdAt: '2026-12-24 15:30:00',
      status: 'OPEN'
    },
    {
      id: 'ISS-MDL-003',
      sourceType: 'MODEL',
      sourceId: 'HIT-RUN-05-1-1',
      title: '资金支付超权限模型命中条目（转疑点）',
      level: 'HIGH',
      createdAt: '2026-12-23 10:02:00',
      status: 'OPEN'
    },
    {
      id: 'ISS-MIN-004',
      sourceType: 'MINING',
      sourceId: 'DEV-2026-010',
      title: '流程实例 10250 回溯跳转（转疑点）',
      level: 'LOW',
      createdAt: '2026-12-20 09:18:00',
      status: 'OPEN'
    },
    {
      id: 'ISS-MDL-004',
      sourceType: 'MODEL',
      sourceId: 'HIT-RUN-07-1-1',
      title: '费用预算偏离模型命中条目（转疑点）',
      level: 'MEDIUM',
      createdAt: '2026-12-19 15:44:00',
      status: 'OPEN'
    }
  ];
}

resetQuantAnalyticsDemo();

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

// ---------------- 企业健康度 ----------------

export function healthDimensions(): HealthDimension[] {
  return state.dimensions.map(d => ({ ...d, indicators: d.indicators.map(i => ({ ...i })) }));
}

export function healthWeightSummary(): { total: number; dimensions: HealthDimension[] } {
  return { total: state.dimensions.reduce((s, d) => s + d.weight, 0), dimensions: state.dimensions };
}

export function saveHealthWeightConfig(weights: Array<{ code: string; weight: number }>): void {
  const total = weights.reduce((s, w) => s + Number(w.weight), 0);
  if (Math.abs(total - 100) > 0.01) throw new Error(`AUD-QNT-422 维度权重合计为 ${total}%，须等于 100% 才能保存`);
  weights.forEach(w => {
    const dim = state.dimensions.find(d => d.code === w.code);
    if (!dim) throw new Error('AUD-QNT-404 健康度维度不存在');
    if (Number(w.weight) < 0 || Number(w.weight) > 100) throw new Error('AUD-QNT-400 权重取值须在 0-100 之间');
    dim.weight = Number(w.weight);
  });
}

export function healthOverview(): {
  distribution: Array<{ grade: HealthGrade; count: number }>;
  trend: number[];
  radar: Array<{ code: string; name: string; score: number }>;
  avgScore: number;
} {
  const dist: Record<HealthGrade, number> = { A: 0, B: 0, C: 0, D: 0 };
  state.units.forEach(u => {
    dist[u.grade] += 1;
  });
  const distribution = (['A', 'B', 'C', 'D'] as HealthGrade[]).map(g => ({ grade: g, count: dist[g] }));
  const periodCount = state.units[0]?.trend.length || 6;
  const trend = Array.from(
    { length: periodCount },
    (_, i) =>
      Math.round((state.units.reduce((s, u) => s + (u.trend[i] || 0), 0) / Math.max(1, state.units.length)) * 10) / 10
  );
  const radar = state.dimensions.map(d => ({
    code: d.code,
    name: d.name,
    score:
      Math.round(
        (state.units.reduce((s, u) => s + (u.dimensionScores[d.code] || 0), 0) / Math.max(1, state.units.length)) * 10
      ) / 10
  }));
  const avgScore =
    Math.round((state.units.reduce((s, u) => s + u.totalScore, 0) / Math.max(1, state.units.length)) * 10) / 10;
  return { distribution, trend, radar, avgScore };
}

export function healthUnitPage(params: {
  keyword?: string;
  grade?: HealthGrade | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<HealthUnit> {
  const text = kw(params.keyword);
  const list = state.units.filter(u => {
    if (params.grade && u.grade !== params.grade) return false;
    if (
      text &&
      !u.orgName.toLowerCase().includes(text) &&
      !u.orgCode.toLowerCase().includes(text) &&
      !u.industry.toLowerCase().includes(text)
    ) {
      return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function healthUnitDetail(id: string): HealthUnit {
  const u = state.units.find(x => x.id === id);
  if (!u) throw new Error('AUD-QNT-404 未找到对应单位评分记录');
  return { ...u, dimensionScores: { ...u.dimensionScores }, trend: [...u.trend] };
}

// ---------------- 企业风险画像 ----------------

export function profileOrgs(): ProfileOrg[] {
  return state.profileOrgs.map(o => ({ ...o }));
}

export function profilePeriods(): string[] {
  return Array.from(new Set(state.snapshots.map(s => s.period)))
    .sort()
    .reverse();
}

export function profileSnapshot(orgId: string, period: string): ProfileSnapshot {
  const snap =
    state.snapshots.find(s => s.orgId === orgId && s.period === period) || state.snapshots.find(s => s.orgId === orgId);
  if (!snap) throw new Error('AUD-QNT-404 未找到对应画像快照');
  return {
    ...snap,
    dimensions: snap.dimensions.map(d => ({ ...d })),
    entries: JSON.parse(JSON.stringify(snap.entries))
  };
}

export function profileCompare(
  orgId: string,
  periodA: string,
  periodB: string
): {
  orgId: string;
  periodA: string;
  periodB: string;
  rows: Array<{ code: string; name: string; a: number; b: number; delta: number }>;
} {
  const sa = state.snapshots.find(s => s.orgId === orgId && s.period === periodA);
  const sb = state.snapshots.find(s => s.orgId === orgId && s.period === periodB);
  if (!sa || !sb) throw new Error('AUD-QNT-404 对比期次快照不存在');
  const rows = sa.dimensions.map(d => {
    const b = sb.dimensions.find(x => x.code === d.code)?.score ?? d.score;
    return { code: d.code, name: d.name, a: d.score, b, delta: Math.round((d.score - b) * 10) / 10 };
  });
  return { orgId, periodA, periodB, rows };
}

// ---------------- 流程挖掘 ----------------

export function miningLogs(): MiningLog[] {
  return state.miningLogs.map(l => ({ ...l }));
}

export function miningDiscover(): { nodes: MiningNode[]; edges: MiningEdge[] } {
  return { nodes: state.miningNodes.map(n => ({ ...n })), edges: state.miningEdges.map(e => ({ ...e })) };
}

export function miningConsistency(): MiningConsistency {
  if (!state.consistency) throw new Error('AUD-QNT-404 一致性检测结果不存在');
  return { ...state.consistency };
}

export function miningDeviationPage(params: {
  keyword?: string;
  severity?: DeviationSeverity | null;
  status?: DeviationStatus | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<MiningDeviation> {
  const text = kw(params.keyword);
  const list = state.deviations.filter(d => {
    if (params.severity && d.severity !== params.severity) return false;
    if (params.status && d.status !== params.status) return false;
    if (
      text &&
      !d.caseId.toLowerCase().includes(text) &&
      !d.activity.toLowerCase().includes(text) &&
      !d.deviationType.toLowerCase().includes(text)
    ) {
      return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function miningBottlenecks(): MiningBottleneck[] {
  return [...state.bottlenecks].sort((a, b) => a.rank - b.rank).map(b => ({ ...b }));
}

export function miningImportLog(): {
  id: string;
  name: string;
  caseCount: number;
  eventCount: number;
  importedAt: string;
} {
  const id = `LOG-${String(state.miningLogs.length + 1).padStart(3, '0')}`;
  const name = `导入流程事件日志（${dayjs().format('YYYY-MM-DD')}）`;
  const caseCount = 300 + ((state.miningLogs.length * 137) % 900);
  const eventCount = caseCount * (6 + (state.miningLogs.length % 5));
  const importedAt = now();
  state.miningLogs.unshift({
    id,
    name,
    source: '本地上传（演示模拟）',
    caseCount,
    eventCount,
    owner: '审计分析岗',
    importedAt
  });
  return { id, name, caseCount, eventCount, importedAt };
}

export function miningFlagToIssue(id: string): ModelIssue {
  const d = state.deviations.find(x => x.id === id);
  if (!d) throw new Error('AUD-QNT-404 偏差记录不存在');
  if (d.status === 'FLAGGED') throw new Error('AUD-QNT-409 该偏差已转疑点，请勿重复操作');
  const issueId = uid('ISS-MIN');
  const issue: ModelIssue = {
    id: issueId,
    sourceType: 'MINING',
    sourceId: d.id,
    title: `流程实例 ${d.caseId}「${d.activity}」${d.deviationType}（转疑点）`,
    level: d.severity,
    createdAt: now(),
    status: 'OPEN'
  };
  state.issues.unshift(issue);
  d.status = 'FLAGGED';
  d.flaggedIssueId = issueId;
  return issue;
}

// ---------------- 审计模型运算中心 ----------------

export function auditModels(): AuditModel[] {
  return state.models.map(m => ({ ...m }));
}

export function modelRuns(modelId?: string): ModelRun[] {
  const list = modelId ? state.runs.filter(r => r.modelId === modelId) : state.runs;
  return [...list].sort((a, b) => b.ranAt.localeCompare(a.ranAt)).map(r => ({ ...r }));
}

export function modelHits(runId: string): ModelHit[] {
  return state.hits.filter(h => h.runId === runId).map(h => ({ ...h }));
}

export function modelIssues(): ModelIssue[] {
  return [...state.issues].map(i => ({ ...i }));
}

export function runModel(modelId: string): ModelRun {
  const model = state.models.find(m => m.code === modelId);
  if (!model) throw new Error('AUD-QNT-404 审计模型不存在');
  if (model.status === 'DISABLE') throw new Error('AUD-QNT-409 模型已停用，不能执行运行');
  const runId = uid('RUN');
  const hitCount = Math.max(0, model.hitCount - state.runs.filter(r => r.modelId === modelId).length * 2);
  const run: ModelRun = {
    id: runId,
    modelId,
    ranAt: now(),
    durationSec: 18 + ((state.runs.length * 13) % 80),
    hitCount,
    status: 'SUCCESS',
    remark: '规则计算完成，命中明细已归档'
  };
  state.runs.unshift(run);
  model.lastRunAt = run.ranAt;
  const hitN = Math.min(3, Math.max(1, hitCount));
  for (let h = 0; h < hitN; h += 1) {
    state.hits.unshift({
      id: `HIT-${runId}-${h + 1}`,
      runId,
      modelId,
      objectType: ['凭证', '合同', '采购订单', '报销单'][h % 4],
      objectName: `${model.name}命中条目 ${h + 1}`,
      amount: 12000 + ((state.hits.length * 17357 + h * 8921) % 480000),
      score: 62 + ((state.hits.length * 11 + h * 7) % 35),
      ruleHit: ['金额超阈值', '对手方异常', '账龄超期', '预算偏离'][h % 4],
      note: '命中规则后转入疑点复核，需结合业务实质判断是否构成缺陷。',
      flaggedIssueId: null
    });
  }
  return run;
}

export function modelHitFlagToIssue(hitId: string): ModelIssue {
  const hit = state.hits.find(x => x.id === hitId);
  if (!hit) throw new Error('AUD-QNT-404 命中明细不存在');
  if (hit.flaggedIssueId) throw new Error('AUD-QNT-409 该命中条目已转疑点，请勿重复操作');
  const model = state.models.find(m => m.code === hit.modelId);
  const issueId = uid('ISS-MDL');
  const issue: ModelIssue = {
    id: issueId,
    sourceType: 'MODEL',
    sourceId: hit.id,
    title: `${model?.name || '审计模型'}命中条目「${hit.objectName}」（转疑点）`,
    level: hitLevel(hit.score),
    createdAt: now(),
    status: 'OPEN'
  };
  state.issues.unshift(issue);
  hit.flaggedIssueId = issueId;
  return issue;
}

function hitLevel(score: number): ModelIssue['level'] {
  if (score >= 80) return 'HIGH';
  if (score >= 65) return 'MEDIUM';
  return 'LOW';
}
