/**
 * 20261225-chenweihua：D 组 全面风险管理 ERM 演示内存库（reactive）。
 * 覆盖：风险偏好声明 / RCSA 风险与控制自我评估 / 关键风险指标 KRI / 风险事件 /
 * 风险组合视图 / 限额监测 / 全面风险管理报告。
 * 演示态新增 / 提交审批 / 批准 / 发布 / 评分录入 / 缺陷生成 / 定级 / 关闭 /
 * 占用刷新 / 超限处置 / 报告生成与流转等操作实时改写本内存库，resetErmDemo() 复位。
 * 口径对齐后端 ERM 服务：状态机顺序、评分 5 分制、超阈值分级、限额占用率计算。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types'; // 20261226：原 '../types' 解析到不存在的 demo/types，修正为 audit/types.ts

// ---------------- 类型定义 ----------------

export type AppetiteStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'PUBLISHED';

export interface AppetiteTrail {
  action: string;
  operator: string;
  at: string;
  note?: string;
}

export interface ErmAppetite {
  id: string;
  code: string;
  year: number;
  level1Category: string;
  level2Category: string;
  statement: string;
  toleranceDesc: string;
  indicatorName: string;
  thresholdOp: '<=' | '>=';
  thresholdValue: number;
  thresholdUnit: string;
  status: AppetiteStatus;
  ownerDept: string;
  ownerName: string;
  approver: string;
  createdAt: string;
  updatedAt: string;
  /** 审批轨迹（演示态可选扩展，保留既有字段与 ID） */
  trail?: AppetiteTrail[];
}

export type RcsaStatus = 'TODO' | 'ASSESSING' | 'REVIEWING' | 'DONE';
export type ControlEffectiveness = 'EFFECTIVE' | 'PARTIAL' | 'INEFFECTIVE';

export interface RcsaItem {
  id: string;
  riskName: string;
  category: string;
  inherentLikelihood: number;
  inherentImpact: number;
  residualLikelihood: number;
  residualImpact: number;
  controlEffectiveness: ControlEffectiveness;
  controlName: string;
  defectNote: string;
}

export interface RcsaDefect {
  id: string;
  code: string;
  sourceRcsaId: string;
  riskName: string;
  desc: string;
  level: string;
  createdAt: string;
}

export interface RcsaTask {
  id: string;
  code: string;
  period: string;
  unitName: string;
  status: RcsaStatus;
  ownerName: string;
  reviewer: string;
  createdAt: string;
  items: RcsaItem[];
}

export type KriStatus = 'NORMAL' | 'WATCH' | 'WARN';

export interface ErmKri {
  id: string;
  code: string;
  name: string;
  caliber: string;
  sourceDept: string;
  thresholdNormal: number;
  thresholdWatch: number;
  thresholdWarn: number;
  unit: string;
  currentValue: number;
  trend: number[];
  status: KriStatus;
  ownerName: string;
  updatedAt: string;
}

export type EventStatus = 'REGISTER' | 'INVESTIGATING' | 'GRADED' | 'CLOSED';
export type EventGrade = 'GENERAL' | 'MAJOR' | 'CRITICAL' | 'EXTREME';

export interface ErmEvent {
  id: string;
  code: string;
  occurTime: string;
  unitName: string;
  category: string;
  lossAmount: number;
  desc: string;
  status: EventStatus;
  grade: EventGrade | null;
  ownerName: string;
  createdAt: string;
  opinion: string;
}

export interface PortfolioRow {
  id: string;
  dimType: '板块' | '业务线' | '风险类别';
  name: string;
  exposure: number;
  limitUsed: number;
  limitCap: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  trend: number[];
}

export type LimitType = 'EXPOSURE' | 'CONCENTRATION' | 'STOPLOSS' | 'LIQUIDITY';
export type LimitStatus = 'NORMAL' | 'NEAR' | 'EXCEED';

export interface ErmLimit {
  id: string;
  code: string;
  type: LimitType;
  name: string;
  limitValue: number;
  usedValue: number;
  warnLine: number;
  redLine: number;
  status: LimitStatus;
  ownerDept: string;
  ownerName: string;
  updatedAt: string;
  disposeOpinion: string;
}

export type ReportStatus = 'DRAFT' | 'REVIEWING' | 'PUBLISHED' | 'ARCHIVED';

export interface ReportIndicator {
  name: string;
  value: number;
  unit: string;
  status: string;
}

export interface ReportSection {
  title: string;
  points: string[];
}

export interface ErmReport {
  id: string;
  code: string;
  period: string;
  title: string;
  compiler: string;
  status: ReportStatus;
  summary: string;
  keyIndicators: ReportIndicator[];
  sections: ReportSection[];
  createdAt: string;
  publishedAt: string | null;
}

// ---------------- 工具 ----------------

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 播种 / 复位 ----------------

export const ermState = reactive({
  appetites: [] as ErmAppetite[],
  rcsaTasks: [] as RcsaTask[],
  rcsaDefects: [] as RcsaDefect[],
  kris: [] as ErmKri[],
  events: [] as ErmEvent[],
  portfolios: [] as PortfolioRow[],
  limits: [] as ErmLimit[],
  reports: [] as ErmReport[]
});

function seedAppetites(): ErmAppetite[] {
  return [
    {
      id: 'app-001',
      code: 'ERM-APP-001',
      year: 2026,
      level1Category: '财务风险',
      level2Category: '汇率风险',
      statement: '集团可接受外币净敞口折算后产生的年度汇兑损失不超过年度利润总额的 3%。',
      toleranceDesc: '汇率敞口超过限额 80% 时启动套保预案，超过红线必须提交风险管理委员会审议。',
      indicatorName: '年度汇兑损失率',
      thresholdOp: '<=',
      thresholdValue: 3,
      thresholdUnit: '%',
      status: 'PUBLISHED',
      ownerDept: '财务共享中心',
      ownerName: '吴倩',
      approver: '王雪梅',
      createdAt: '2026-01-12 09:20',
      updatedAt: '2026-03-18 14:00'
    },
    {
      id: 'app-002',
      code: 'ERM-APP-002',
      year: 2026,
      level1Category: '财务风险',
      level2Category: '信用风险',
      statement: '单一客户应收账款敞口不得超过集团净资产的 5%，逾期 90 天以上占比不超过 10%。',
      toleranceDesc: '单一客户敞口接近限额时收紧授信额度，逾期率上升至 8% 触发专项催收。',
      indicatorName: '大客户应收敞口占比',
      thresholdOp: '<=',
      thresholdValue: 5,
      thresholdUnit: '%',
      status: 'PUBLISHED',
      ownerDept: '财务共享中心',
      ownerName: '林晓东',
      approver: '王雪梅',
      createdAt: '2026-01-12 09:40',
      updatedAt: '2026-03-18 14:10'
    },
    {
      id: 'app-003',
      code: 'ERM-APP-003',
      year: 2026,
      level1Category: '运营风险',
      level2Category: '供应链风险',
      statement: '关键原材料单一供应商采购占比不超过 40%，核心物料须保持两家以上合格供应商。',
      toleranceDesc: '单一供应商占比超过 35% 启动备选供应商导入，断供预警须在 24 小时内响应。',
      indicatorName: '单一供应商采购集中度',
      thresholdOp: '<=',
      thresholdValue: 40,
      thresholdUnit: '%',
      status: 'APPROVED',
      ownerDept: '供应链中心',
      ownerName: '李伟',
      approver: '赵磊',
      createdAt: '2026-02-05 10:10',
      updatedAt: '2026-11-20 16:30'
    },
    {
      id: 'app-004',
      code: 'ERM-APP-004',
      year: 2026,
      level1Category: '运营风险',
      level2Category: '生产安全风险',
      statement: '年度安全生产责任事故起数为零，重伤及以上事故为零，隐患整改闭环率不低于 98%。',
      toleranceDesc: '一般隐患须在 15 个工作日内整改闭环，重大隐患挂牌督办并报安全生产委员会。',
      indicatorName: '隐患整改闭环率',
      thresholdOp: '>=',
      thresholdValue: 98,
      thresholdUnit: '%',
      status: 'PUBLISHED',
      ownerDept: '制造一部',
      ownerName: '陈志华',
      approver: '赵磊',
      createdAt: '2026-01-18 08:50',
      updatedAt: '2026-04-02 11:20'
    },
    {
      id: 'app-005',
      code: 'ERM-APP-005',
      year: 2026,
      level1Category: '合规风险',
      level2Category: '税务合规风险',
      statement: '重大税务稽查处罚为零，税务申报差错须在当期更正完毕，纳税信用等级保持 A 级。',
      toleranceDesc: '出现涉税争议事项须在 5 个工作日内上报法务合规部并启动应对预案。',
      indicatorName: '税务申报差错次数',
      thresholdOp: '<=',
      thresholdValue: 2,
      thresholdUnit: '次',
      status: 'SUBMITTED',
      ownerDept: '财务共享中心',
      ownerName: '王雪梅',
      approver: '',
      createdAt: '2026-12-10 14:30',
      updatedAt: '2026-12-22 09:15'
    },
    {
      id: 'app-006',
      code: 'ERM-APP-006',
      year: 2026,
      level1Category: '信息安全风险',
      level2Category: '数据安全风险',
      statement: '核心业务系统数据泄露事件为零，重大网络安全事件 7×24 小时内应急响应。',
      toleranceDesc: '敏感数据访问异常须实时告警，重大安全事件须同步上报董事会风险管理委员会。',
      indicatorName: '安全事件响应时长',
      thresholdOp: '<=',
      thresholdValue: 2,
      thresholdUnit: '小时',
      status: 'DRAFT',
      ownerDept: '信息技术部',
      ownerName: '赵磊',
      approver: '',
      createdAt: '2026-12-20 10:00',
      updatedAt: '2026-12-24 17:40'
    },
    {
      id: 'app-007',
      code: 'ERM-APP-007',
      year: 2026,
      level1Category: '战略风险',
      level2Category: '市场竞争风险',
      statement: '重点新业务收入占比不低于年度经营目标，重点产品市场份额下滑幅度控制在 5% 以内。',
      toleranceDesc: '重点业务连续两个季度未达进度须提交战略复盘与资源调整方案。',
      indicatorName: '重点新业务收入占比',
      thresholdOp: '>=',
      thresholdValue: 15,
      thresholdUnit: '%',
      status: 'PUBLISHED',
      ownerDept: '营销中心',
      ownerName: '张静',
      approver: '周涛',
      createdAt: '2026-01-22 13:30',
      updatedAt: '2026-05-11 10:05'
    },
    {
      id: 'app-008',
      code: 'ERM-APP-008',
      year: 2026,
      level1Category: '廉洁从业风险',
      level2Category: '采购舞弊风险',
      statement: '采购领域舞弊举报查实案件为零，关键岗位轮岗覆盖率不低于 90%。',
      toleranceDesc: '出现舞弊线索须移交纪检审计部门核查，查实后按制度追究责任并完善制衡措施。',
      indicatorName: '关键岗位轮岗覆盖率',
      thresholdOp: '>=',
      thresholdValue: 90,
      thresholdUnit: '%',
      status: 'APPROVED',
      ownerDept: '法务合规部',
      ownerName: '黄敏',
      approver: '周涛',
      createdAt: '2026-03-08 15:20',
      updatedAt: '2026-10-16 09:45'
    },
    {
      id: 'app-009',
      code: 'ERM-APP-009',
      year: 2026,
      level1Category: '运营风险',
      level2Category: '项目交付风险',
      statement: '重点交付项目延期超过 30 天的项目数不超过 2 个，客户重大投诉为零。',
      toleranceDesc: '项目里程碑滞后 10 天须预警，跨部门资源冲突须在项目周会上协调解决。',
      indicatorName: '重点项目按期交付率',
      thresholdOp: '>=',
      thresholdValue: 95,
      thresholdUnit: '%',
      status: 'SUBMITTED',
      ownerDept: '营销中心',
      ownerName: '刘洋',
      approver: '',
      createdAt: '2026-12-18 11:10',
      updatedAt: '2026-12-23 15:50'
    }
  ];
}

function rcsaItem(...args: unknown[]): RcsaItem {
  const [id, riskName, category, il, ii, rl, ri, eff, controlName, defectNote = ''] = args;
  return {
    id: id as string,
    riskName: riskName as string,
    category: category as string,
    inherentLikelihood: il as number,
    inherentImpact: ii as number,
    residualLikelihood: rl as number,
    residualImpact: ri as number,
    controlEffectiveness: eff as ControlEffectiveness,
    controlName: controlName as string,
    defectNote: defectNote as string
  };
}

function seedRcsaTasks(): RcsaTask[] {
  return [
    {
      id: 'rcsa-001',
      code: 'ERM-RCSA-001',
      period: '2026 年下半年',
      unitName: '财务共享中心',
      status: 'DONE',
      ownerName: '王雪梅',
      reviewer: '吴倩',
      createdAt: '2026-10-08 09:00',
      items: [
        rcsaItem('it-001', '大额付款审批越权风险', '资金支付', 3, 4, 2, 3, 'EFFECTIVE', '付款分级审批与复核'),
        rcsaItem('it-002', '应收坏账计提不足风险', '信用风险', 4, 3, 3, 2, 'PARTIAL', '账龄分析与坏账复核')
      ]
    },
    {
      id: 'rcsa-002',
      code: 'ERM-RCSA-002',
      period: '2026 年下半年',
      unitName: '供应链中心',
      status: 'DONE',
      ownerName: '李伟',
      reviewer: '陈志华',
      createdAt: '2026-10-08 09:20',
      items: [
        rcsaItem('it-003', '供应商准入资质失效风险', '采购管理', 3, 3, 2, 2, 'EFFECTIVE', '供应商资质台账与到期提醒'),
        rcsaItem('it-004', '采购价格偏离市场基准风险', '采购管理', 3, 4, 3, 3, 'PARTIAL', '询比价与价格复核'),
        rcsaItem('it-005', '关键物料断供风险', '供应链', 2, 5, 2, 4, 'EFFECTIVE', '安全库存与备选供应商')
      ]
    },
    {
      id: 'rcsa-003',
      code: 'ERM-RCSA-003',
      period: '2026 年下半年',
      unitName: '制造一部',
      status: 'REVIEWING',
      ownerName: '陈志华',
      reviewer: '赵磊',
      createdAt: '2026-11-12 14:00',
      items: [
        rcsaItem('it-006', '生产安全隐患漏检风险', '安全生产', 2, 5, 2, 3, 'PARTIAL', '日常巡检与隐患台账'),
        rcsaItem('it-007', '存货账实不符风险', '存货管理', 3, 3, 2, 2, 'EFFECTIVE', '定期盘点与库龄分析')
      ]
    },
    {
      id: 'rcsa-004',
      code: 'ERM-RCSA-004',
      period: '2026 年下半年',
      unitName: '海外事业部',
      status: 'ASSESSING',
      ownerName: '林晓东',
      reviewer: '张静',
      createdAt: '2026-11-20 10:30',
      items: [
        rcsaItem(
          'it-008',
          '海外回款逾期风险',
          '信用风险',
          4,
          4,
          3,
          3,
          'INEFFECTIVE',
          '回款跟踪与账期复核',
          '催收记录不完整，部分客户对账滞后'
        ),
        rcsaItem('it-009', '汇率波动损失风险', '汇率风险', 3, 3, 2, 2, 'PARTIAL', '外币敞口定期复核')
      ]
    },
    {
      id: 'rcsa-005',
      code: 'ERM-RCSA-005',
      period: '2026 年下半年',
      unitName: '营销中心',
      status: 'ASSESSING',
      ownerName: '张静',
      reviewer: '刘洋',
      createdAt: '2026-11-25 16:00',
      items: [
        rcsaItem('it-010', '销售合同条款不当风险', '合同合规', 3, 4, 2, 3, 'PARTIAL', '合同评审与法务会签'),
        rcsaItem('it-011', '客户投诉升级风险', '客户服务', 3, 2, 2, 2, 'EFFECTIVE', '投诉受理与回访闭环')
      ]
    },
    {
      id: 'rcsa-006',
      code: 'ERM-RCSA-006',
      period: '2026 年下半年',
      unitName: '信息技术部',
      status: 'TODO',
      ownerName: '赵磊',
      reviewer: '周涛',
      createdAt: '2026-12-05 09:40',
      items: [
        rcsaItem('it-012', '核心系统中断风险', '信息系统', 2, 5, 2, 3, 'PARTIAL', '备份与容灾切换演练'),
        rcsaItem('it-013', '账号权限越权风险', '访问控制', 2, 4, 2, 3, 'EFFECTIVE', '权限审批与定期复核')
      ]
    },
    {
      id: 'rcsa-007',
      code: 'ERM-RCSA-007',
      period: '2026 年下半年',
      unitName: '法务合规部',
      status: 'TODO',
      ownerName: '黄敏',
      reviewer: '王雪梅',
      createdAt: '2026-12-08 11:20',
      items: [
        rcsaItem('it-014', '监管义务变更漏跟风险', '合规义务', 3, 3, 2, 2, 'PARTIAL', '法规跟踪与义务清单复核'),
        rcsaItem('it-015', '知识产权侵权风险', '法律风险', 2, 3, 2, 2, 'EFFECTIVE', '合同知识产权条款审查')
      ]
    },
    {
      id: 'rcsa-008',
      code: 'ERM-RCSA-008',
      period: '2026 年下半年',
      unitName: '人力资源部',
      status: 'DONE',
      ownerName: '周涛',
      reviewer: '黄敏',
      createdAt: '2026-10-15 15:10',
      items: [
        rcsaItem('it-016', '关键岗位流失风险', '人力资源', 3, 3, 2, 2, 'PARTIAL', '岗位备份与保留措施'),
        rcsaItem('it-017', '用工合规争议风险', '劳动用工', 2, 3, 2, 2, 'EFFECTIVE', '劳动合同与用工合规复核')
      ]
    },
    {
      id: 'rcsa-009',
      code: 'ERM-RCSA-009',
      period: '2026 年下半年',
      unitName: '制造一部',
      status: 'REVIEWING',
      ownerName: '陈志华',
      reviewer: '赵磊',
      createdAt: '2026-12-12 10:50',
      items: [
        rcsaItem('it-018', '设备故障停机风险', '生产运行', 3, 3, 2, 2, 'EFFECTIVE', '设备点检与预防性维护'),
        rcsaItem('it-019', '质量返工风险', '质量管理', 3, 2, 2, 2, 'PARTIAL', '首件检验与过程抽检')
      ]
    }
  ];
}

function seedKris(): ErmKri[] {
  return [
    {
      id: 'kri-001',
      code: 'ERM-KRI-001',
      name: '应收账款逾期率',
      caliber: '逾期 30 天以上应收账款余额 / 应收账款总余额，按季度末口径统计。',
      sourceDept: '财务共享中心',
      thresholdNormal: 8,
      thresholdWatch: 12,
      thresholdWarn: 15,
      unit: '%',
      currentValue: 18.6,
      trend: [11.2, 12.4, 13.1, 14.5, 15.8, 17.2, 18.6],
      status: 'WARN',
      ownerName: '林晓东',
      updatedAt: '2026-12-25 08:40'
    },
    {
      id: 'kri-002',
      code: 'ERM-KRI-002',
      name: '存货周转率',
      caliber: '营业成本 / 平均存货余额，按年度滚动计算，次/年。',
      sourceDept: '制造一部',
      thresholdNormal: 35,
      thresholdWatch: 30,
      thresholdWarn: 25,
      unit: '次/年',
      currentValue: 32.4,
      trend: [38.0, 36.5, 35.8, 35.0, 34.1, 33.2, 32.4],
      status: 'WATCH',
      ownerName: '陈志华',
      updatedAt: '2026-12-25 08:42'
    },
    {
      id: 'kri-003',
      code: 'ERM-KRI-003',
      name: '单一供应商采购集中度',
      caliber: '最大单一供应商采购额 / 采购总额，按月度口径统计。',
      sourceDept: '供应链中心',
      thresholdNormal: 30,
      thresholdWatch: 35,
      thresholdWarn: 40,
      unit: '%',
      currentValue: 33.7,
      trend: [28.0, 29.5, 30.2, 31.6, 32.1, 33.0, 33.7],
      status: 'WATCH',
      ownerName: '李伟',
      updatedAt: '2026-12-25 08:45'
    },
    {
      id: 'kri-004',
      code: 'ERM-KRI-004',
      name: '核心系统可用率',
      caliber: '核心系统月度可用时长 / 计划服务时长，剔除计划停机窗口。',
      sourceDept: '信息技术部',
      thresholdNormal: 99.5,
      thresholdWatch: 99.0,
      thresholdWarn: 98.5,
      unit: '%',
      currentValue: 98.2,
      trend: [99.7, 99.5, 99.3, 99.0, 98.8, 98.5, 98.2],
      status: 'WARN',
      ownerName: '赵磊',
      updatedAt: '2026-12-25 08:50'
    },
    {
      id: 'kri-005',
      code: 'ERM-KRI-005',
      name: '采购价格偏差率',
      caliber: '（采购价 - 市场基准价）/ 市场基准价，按批次加权汇总。',
      sourceDept: '供应链中心',
      thresholdNormal: 3,
      thresholdWatch: 5,
      thresholdWarn: 7,
      unit: '%',
      currentValue: 5.8,
      trend: [2.6, 3.1, 3.8, 4.2, 4.9, 5.3, 5.8],
      status: 'WATCH',
      ownerName: '李伟',
      updatedAt: '2026-12-25 08:55'
    },
    {
      id: 'kri-006',
      code: 'ERM-KRI-006',
      name: '付款审批超时率',
      caliber: '超过审批时限的付款单数 / 付款单总数，按周统计。',
      sourceDept: '财务共享中心',
      thresholdNormal: 5,
      thresholdWatch: 8,
      thresholdWarn: 10,
      unit: '%',
      currentValue: 6.4,
      trend: [4.2, 4.8, 5.1, 5.5, 5.9, 6.1, 6.4],
      status: 'WATCH',
      ownerName: '王雪梅',
      updatedAt: '2026-12-25 09:00'
    },
    {
      id: 'kri-007',
      code: 'ERM-KRI-007',
      name: '客户投诉率',
      caliber: '有效投诉工单数 / 成交客户数，按月度统计。',
      sourceDept: '营销中心',
      thresholdNormal: 2.5,
      thresholdWatch: 3.5,
      thresholdWarn: 4.5,
      unit: '%',
      currentValue: 3.1,
      trend: [2.0, 2.3, 2.6, 2.8, 2.9, 3.0, 3.1],
      status: 'NORMAL',
      ownerName: '刘洋',
      updatedAt: '2026-12-25 09:05'
    },
    {
      id: 'kri-008',
      code: 'ERM-KRI-008',
      name: '关键岗位人员流失率',
      caliber: '关键岗位离职人数 / 关键岗位编制人数，按年度滚动。',
      sourceDept: '人力资源部',
      thresholdNormal: 8,
      thresholdWatch: 10,
      thresholdWarn: 12,
      unit: '%',
      currentValue: 9.6,
      trend: [7.2, 7.8, 8.1, 8.6, 9.0, 9.3, 9.6],
      status: 'WATCH',
      ownerName: '周涛',
      updatedAt: '2026-12-25 09:10'
    },
    {
      id: 'kri-009',
      code: 'ERM-KRI-009',
      name: '费用预算执行率',
      caliber: '累计发生费用 / 年度预算，按月度口径统计。',
      sourceDept: '营销中心',
      thresholdNormal: 95,
      thresholdWatch: 100,
      thresholdWarn: 105,
      unit: '%',
      currentValue: 97.8,
      trend: [88.0, 90.2, 91.5, 93.0, 94.6, 96.2, 97.8],
      status: 'NORMAL',
      ownerName: '张静',
      updatedAt: '2026-12-25 09:15'
    },
    {
      id: 'kri-010',
      code: 'ERM-KRI-010',
      name: '资金集中度',
      caliber: '纳入资金池管理账户存款 / 集团银行存款总额，按月末口径。',
      sourceDept: '财务共享中心',
      thresholdNormal: 80,
      thresholdWatch: 70,
      thresholdWarn: 60,
      unit: '%',
      currentValue: 66.4,
      trend: [78.0, 75.2, 73.5, 71.0, 69.2, 67.8, 66.4],
      status: 'WATCH',
      ownerName: '吴倩',
      updatedAt: '2026-12-25 09:20'
    },
    {
      id: 'kri-011',
      code: 'ERM-KRI-011',
      name: '合同合规率',
      caliber: '经法务评审通过的合同数 / 新签合同总数，按季度统计。',
      sourceDept: '法务合规部',
      thresholdNormal: 97,
      thresholdWatch: 95,
      thresholdWarn: 92,
      unit: '%',
      currentValue: 96.5,
      trend: [97.8, 97.2, 97.0, 96.8, 96.6, 96.5, 96.5],
      status: 'NORMAL',
      ownerName: '黄敏',
      updatedAt: '2026-12-25 09:25'
    }
  ];
}

function seedEvents(): ErmEvent[] {
  return [
    {
      id: 'evt-001',
      code: 'ERM-EVT-001',
      occurTime: '2026-12-18 10:20',
      unitName: '海外事业部',
      category: '信用风险',
      lossAmount: 320.5,
      desc: '欧洲区某客户两笔货款逾期 120 天，经多次催收未回款，需评估坏账计提与法律追偿。',
      status: 'GRADED',
      grade: 'MAJOR',
      ownerName: '林晓东',
      createdAt: '2026-12-18 11:00',
      opinion: '定级为较大风险，纳入专项催收并计提坏账准备。'
    },
    {
      id: 'evt-002',
      code: 'ERM-EVT-002',
      occurTime: '2026-12-15 14:05',
      unitName: '信息技术部',
      category: '信息安全风险',
      lossAmount: 15.0,
      desc: '生产环境数据库主从切换出现抖动，核心系统可用率短时下降，已启动应急预案。',
      status: 'INVESTIGATING',
      grade: null,
      ownerName: '赵磊',
      createdAt: '2026-12-15 14:40',
      opinion: ''
    },
    {
      id: 'evt-003',
      code: 'ERM-EVT-003',
      occurTime: '2026-12-12 09:30',
      unitName: '供应链中心',
      category: '供应链风险',
      lossAmount: 86.2,
      desc: '一批钢材到货延迟 6 天，影响生产排产，正在评估备选供应商与库存调配。',
      status: 'INVESTIGATING',
      grade: null,
      ownerName: '李伟',
      createdAt: '2026-12-12 10:10',
      opinion: ''
    },
    {
      id: 'evt-004',
      code: 'ERM-EVT-004',
      occurTime: '2026-12-08 16:40',
      unitName: '制造一部',
      category: '安全生产风险',
      lossAmount: 0,
      desc: '车间巡检发现一处消防通道堆放物料，已当场清理，未造成人员伤害。',
      status: 'CLOSED',
      grade: 'GENERAL',
      ownerName: '陈志华',
      createdAt: '2026-12-08 17:20',
      opinion: '一般隐患，已整改闭环并纳入班组安全培训。'
    },
    {
      id: 'evt-005',
      code: 'ERM-EVT-005',
      occurTime: '2026-12-05 11:15',
      unitName: '财务共享中心',
      category: '财务风险',
      lossAmount: 58.0,
      desc: '月末汇兑敞口未及时套保，人民币波动导致账面汇兑损失超出月度预算。',
      status: 'GRADED',
      grade: 'GENERAL',
      ownerName: '吴倩',
      createdAt: '2026-12-05 13:00',
      opinion: '一般风险，已补充套保预案并复核敞口限额。'
    },
    {
      id: 'evt-006',
      code: 'ERM-EVT-006',
      occurTime: '2026-11-28 15:50',
      unitName: '营销中心',
      category: '客户服务风险',
      lossAmount: 12.6,
      desc: '某重点客户因交付周期延迟提出投诉，要求赔偿延期损失，正在协商处理方案。',
      status: 'REGISTER',
      grade: null,
      ownerName: '刘洋',
      createdAt: '2026-11-28 16:30',
      opinion: ''
    },
    {
      id: 'evt-007',
      code: 'ERM-EVT-007',
      occurTime: '2026-11-22 10:00',
      unitName: '法务合规部',
      category: '合规风险',
      lossAmount: 200.0,
      desc: '某项业务合规义务发生变更，需排查存量合同与业务流程，评估整改范围与时限。',
      status: 'INVESTIGATING',
      grade: null,
      ownerName: '黄敏',
      createdAt: '2026-11-22 11:20',
      opinion: ''
    },
    {
      id: 'evt-008',
      code: 'ERM-EVT-008',
      occurTime: '2026-11-18 09:10',
      unitName: '制造一部',
      category: '质量风险',
      lossAmount: 45.8,
      desc: '一批产品抽检返工率偏高，已隔离在制品并追溯原材料与工序记录。',
      status: 'CLOSED',
      grade: 'MAJOR',
      ownerName: '陈志华',
      createdAt: '2026-11-18 10:00',
      opinion: '较大风险，返工批次已处置，完善首件检验与过程抽检。'
    },
    {
      id: 'evt-009',
      code: 'ERM-EVT-009',
      occurTime: '2026-11-10 13:30',
      unitName: '信息技术部',
      category: '信息安全风险',
      lossAmount: 0,
      desc: '检测到多次异常登录尝试，账号已锁定并重置口令，未发现数据外泄。',
      status: 'CLOSED',
      grade: 'GENERAL',
      ownerName: '赵磊',
      createdAt: '2026-11-10 14:10',
      opinion: '一般事件，加固登录策略并开启多因素认证。'
    },
    {
      id: 'evt-010',
      code: 'ERM-EVT-010',
      occurTime: '2026-11-05 17:20',
      unitName: '海外事业部',
      category: '汇率风险',
      lossAmount: 128.0,
      desc: '外币应收款汇率波动形成账面损失，需评估远期结售汇与结算币种安排。',
      status: 'GRADED',
      grade: 'MAJOR',
      ownerName: '林晓东',
      createdAt: '2026-11-05 18:00',
      opinion: '较大风险，已纳入套保方案并跟踪汇率走势。'
    },
    {
      id: 'evt-011',
      code: 'ERM-EVT-011',
      occurTime: '2026-10-28 08:50',
      unitName: '人力资源部',
      category: '人力资源风险',
      lossAmount: 6.5,
      desc: '关键岗位人员离职交接不充分，造成业务衔接空档，需补充岗位备份机制。',
      status: 'CLOSED',
      grade: 'GENERAL',
      ownerName: '周涛',
      createdAt: '2026-10-28 09:40',
      opinion: '一般风险，已完善交接清单与岗位备份。'
    }
  ];
}

function seedPortfolios(): PortfolioRow[] {
  return [
    {
      id: 'pf-001',
      dimType: '板块',
      name: '制造板块',
      exposure: 12600,
      limitUsed: 9800,
      limitCap: 14000,
      critical: 1,
      high: 5,
      medium: 12,
      low: 18,
      trend: [11200, 11500, 11800, 12100, 12400, 12600]
    },
    {
      id: 'pf-002',
      dimType: '板块',
      name: '贸易与供应链板块',
      exposure: 9800,
      limitUsed: 8600,
      limitCap: 12000,
      critical: 2,
      high: 6,
      medium: 10,
      low: 9,
      trend: [8900, 9100, 9350, 9500, 9650, 9800]
    },
    {
      id: 'pf-003',
      dimType: '板块',
      name: '海外业务板块',
      exposure: 8400,
      limitUsed: 7900,
      limitCap: 10000,
      critical: 2,
      high: 7,
      medium: 8,
      low: 6,
      trend: [7200, 7500, 7700, 8000, 8200, 8400]
    },
    {
      id: 'pf-004',
      dimType: '板块',
      name: '服务与职能板块',
      exposure: 3600,
      limitUsed: 2800,
      limitCap: 6000,
      critical: 0,
      high: 2,
      medium: 6,
      low: 11,
      trend: [3200, 3300, 3350, 3450, 3500, 3600]
    },
    {
      id: 'pf-005',
      dimType: '风险类别',
      name: '财务风险',
      exposure: 11200,
      limitUsed: 9600,
      limitCap: 13000,
      critical: 2,
      high: 6,
      medium: 11,
      low: 10,
      trend: [10200, 10400, 10600, 10800, 11000, 11200]
    },
    {
      id: 'pf-006',
      dimType: '风险类别',
      name: '运营风险',
      exposure: 10500,
      limitUsed: 8800,
      limitCap: 12000,
      critical: 1,
      high: 5,
      medium: 12,
      low: 15,
      trend: [9600, 9800, 10000, 10200, 10400, 10500]
    },
    {
      id: 'pf-007',
      dimType: '风险类别',
      name: '合规与信息安全风险',
      exposure: 5600,
      limitUsed: 3900,
      limitCap: 8000,
      critical: 0,
      high: 3,
      medium: 8,
      low: 10,
      trend: [5100, 5200, 5300, 5400, 5500, 5600]
    },
    {
      id: 'pf-008',
      dimType: '业务线',
      name: '出口业务线',
      exposure: 6200,
      limitUsed: 5800,
      limitCap: 7000,
      critical: 1,
      high: 4,
      medium: 6,
      low: 5,
      trend: [5400, 5600, 5700, 5900, 6000, 6200]
    }
  ];
}

function seedLimits(): ErmLimit[] {
  return [
    {
      id: 'lim-001',
      code: 'ERM-LIM-001',
      type: 'EXPOSURE',
      name: '单一客户应收敞口限额',
      limitValue: 5000,
      usedValue: 4620,
      warnLine: 80,
      redLine: 95,
      status: 'NEAR',
      ownerDept: '财务共享中心',
      ownerName: '林晓东',
      updatedAt: '2026-12-25 08:30',
      disposeOpinion: ''
    },
    {
      id: 'lim-002',
      code: 'ERM-LIM-002',
      type: 'CONCENTRATION',
      name: '单一供应商采购集中度限额',
      limitValue: 40,
      usedValue: 33.7,
      warnLine: 75,
      redLine: 90,
      status: 'NORMAL',
      ownerDept: '供应链中心',
      ownerName: '李伟',
      updatedAt: '2026-12-25 08:32',
      disposeOpinion: ''
    },
    {
      id: 'lim-003',
      code: 'ERM-LIM-003',
      type: 'STOPLOSS',
      name: '单项目单笔亏损止损限额',
      limitValue: 800,
      usedValue: 520,
      warnLine: 70,
      redLine: 90,
      status: 'NORMAL',
      ownerDept: '营销中心',
      ownerName: '张静',
      updatedAt: '2026-12-25 08:35',
      disposeOpinion: ''
    },
    {
      id: 'lim-004',
      code: 'ERM-LIM-004',
      type: 'LIQUIDITY',
      name: '集团流动性储备限额',
      limitValue: 12000,
      usedValue: 7800,
      warnLine: 60,
      redLine: 40,
      status: 'NORMAL',
      ownerDept: '财务共享中心',
      ownerName: '吴倩',
      updatedAt: '2026-12-25 08:38',
      disposeOpinion: ''
    },
    {
      id: 'lim-005',
      code: 'ERM-LIM-005',
      type: 'EXPOSURE',
      name: '外币净敞口折算限额',
      limitValue: 6000,
      usedValue: 5760,
      warnLine: 85,
      redLine: 95,
      status: 'EXCEED',
      ownerDept: '财务共享中心',
      ownerName: '吴倩',
      updatedAt: '2026-12-25 08:40',
      disposeOpinion: ''
    },
    {
      id: 'lim-006',
      code: 'ERM-LIM-006',
      type: 'CONCENTRATION',
      name: '区域客户集中度限额',
      limitValue: 35,
      usedValue: 31.2,
      warnLine: 80,
      redLine: 90,
      status: 'NEAR',
      ownerDept: '海外事业部',
      ownerName: '林晓东',
      updatedAt: '2026-12-25 08:42',
      disposeOpinion: ''
    },
    {
      id: 'lim-007',
      code: 'ERM-LIM-007',
      type: 'EXPOSURE',
      name: '在制存货敞口限额',
      limitValue: 9000,
      usedValue: 6900,
      warnLine: 80,
      redLine: 95,
      status: 'NORMAL',
      ownerDept: '制造一部',
      ownerName: '陈志华',
      updatedAt: '2026-12-25 08:45',
      disposeOpinion: ''
    },
    {
      id: 'lim-008',
      code: 'ERM-LIM-008',
      type: 'STOPLOSS',
      name: '海外业务亏损止损限额',
      limitValue: 1500,
      usedValue: 1320,
      warnLine: 75,
      redLine: 90,
      status: 'NEAR',
      ownerDept: '海外事业部',
      ownerName: '林晓东',
      updatedAt: '2026-12-25 08:48',
      disposeOpinion: ''
    },
    {
      id: 'lim-009',
      code: 'ERM-LIM-009',
      type: 'LIQUIDITY',
      name: '短期应付周转限额',
      limitValue: 4500,
      usedValue: 3000,
      warnLine: 70,
      redLine: 85,
      status: 'NORMAL',
      ownerDept: '财务共享中心',
      ownerName: '王雪梅',
      updatedAt: '2026-12-25 08:50',
      disposeOpinion: ''
    },
    {
      id: 'lim-010',
      code: 'ERM-LIM-010',
      type: 'EXPOSURE',
      name: '重点项目垫资敞口限额',
      limitValue: 7000,
      usedValue: 6850,
      warnLine: 80,
      redLine: 92,
      status: 'EXCEED',
      ownerDept: '营销中心',
      ownerName: '刘洋',
      updatedAt: '2026-12-25 08:52',
      disposeOpinion: ''
    },
    {
      id: 'lim-011',
      code: 'ERM-LIM-011',
      type: 'CONCENTRATION',
      name: '原材料品类集中度限额',
      limitValue: 50,
      usedValue: 38.4,
      warnLine: 80,
      redLine: 92,
      status: 'NORMAL',
      ownerDept: '供应链中心',
      ownerName: '李伟',
      updatedAt: '2026-12-25 08:55',
      disposeOpinion: ''
    }
  ];
}

function seedReports(): ErmReport[] {
  return [
    {
      id: 'rpt-001',
      code: 'ERM-RPT-2026-Q4',
      period: '2026 年第四季度',
      title: '2026 年第四季度全面风险管理报告',
      compiler: '王雪梅',
      status: 'PUBLISHED',
      summary:
        '本季度集团风险水平总体可控，财务与供应链领域风险上行，海外业务回款与汇率风险需重点跟踪，限额占用总体在控，两项超限已启动处置。',
      keyIndicators: [
        { name: '重大风险项', value: 3, unit: '项', status: 'HIGH' },
        { name: '超限限额', value: 2, unit: '项', status: 'WARN' },
        { name: '风险事件处置率', value: 82.5, unit: '%', status: 'NORMAL' },
        { name: '风险偏好符合率', value: 94.0, unit: '%', status: 'NORMAL' }
      ],
      sections: [
        {
          title: '风险态势总体判断',
          points: [
            '集团整体风险等级处于关注区间，未出现系统性重大风险。',
            '财务风险与运营风险敞口环比小幅上升，合规与信息安全风险保持平稳。'
          ]
        },
        {
          title: '重点风险与应对',
          points: ['海外回款逾期率上升，需强化授信与催收闭环。', '核心系统可用率下降，需完成备份与容灾复盘。']
        },
        {
          title: '下季度重点工作',
          points: ['跟踪超限限额处置与压降进度。', '完成年度风险偏好回顾与 2027 年偏好修订。']
        }
      ],
      createdAt: '2026-12-20 09:00',
      publishedAt: '2026-12-24 16:00'
    },
    {
      id: 'rpt-002',
      code: 'ERM-RPT-2026-Q3',
      period: '2026 年第三季度',
      title: '2026 年第三季度全面风险管理报告',
      compiler: '王雪梅',
      status: 'ARCHIVED',
      summary:
        '三季度风险水平平稳，供应链与生产运行风险受控，关键风险指标整体处于正常区间，风险事件均已闭环或转入专项跟踪。',
      keyIndicators: [
        { name: '重大风险项', value: 2, unit: '项', status: 'MEDIUM' },
        { name: '超限限额', value: 1, unit: '项', status: 'WATCH' },
        { name: '风险事件处置率', value: 90.0, unit: '%', status: 'NORMAL' },
        { name: '风险偏好符合率', value: 96.5, unit: '%', status: 'NORMAL' }
      ],
      sections: [
        { title: '风险态势总体判断', points: ['三季度风险敞口环比回落，未发生重大合规与安全事件。'] },
        { title: '重点风险与应对', points: ['原材料价格波动加大，已通过比价与备选供应商对冲。'] }
      ],
      createdAt: '2026-09-28 09:30',
      publishedAt: '2026-10-10 11:00'
    },
    {
      id: 'rpt-003',
      code: 'ERM-RPT-2026-H1',
      period: '2026 年上半年',
      title: '2026 年上半年全面风险管理总结报告',
      compiler: '吴倩',
      status: 'ARCHIVED',
      summary: '上半年完成风险偏好修订、RCSA 自评与限额体系梳理，风险底数进一步清晰，部分控制缺陷已纳入整改计划。',
      keyIndicators: [
        { name: '重大风险项', value: 2, unit: '项', status: 'MEDIUM' },
        { name: '超限限额', value: 0, unit: '项', status: 'NORMAL' },
        { name: '风险事件处置率', value: 88.0, unit: '%', status: 'NORMAL' },
        { name: '风险偏好符合率', value: 95.2, unit: '%', status: 'NORMAL' }
      ],
      sections: [
        { title: '风险态势总体判断', points: ['上半年整体风险可控，战略与市场竞争风险保持观察。'] },
        { title: '内控自评结果', points: ['RCSA 覆盖主要业务流程，识别控制缺陷并形成整改清单。'] }
      ],
      createdAt: '2026-07-10 10:00',
      publishedAt: '2026-07-22 14:30'
    },
    {
      id: 'rpt-004',
      code: 'ERM-RPT-2026-SPECIAL-01',
      period: '专项报告',
      title: '海外业务回款与汇率风险专项分析',
      compiler: '林晓东',
      status: 'PUBLISHED',
      summary:
        '专项梳理海外客户账龄结构、汇率敞口与套保安排，识别逾期集中客户与结算币种风险，提出授信收紧与回款催收建议。',
      keyIndicators: [
        { name: '逾期客户', value: 7, unit: '家', status: 'WARN' },
        { name: '逾期金额', value: 320.5, unit: '万元', status: 'HIGH' },
        { name: '套保覆盖率', value: 55.0, unit: '%', status: 'WATCH' }
      ],
      sections: [
        { title: '逾期结构分析', points: ['逾期集中在欧洲区两家长账龄客户。', '账期条款与客户信用评级匹配度不足。'] },
        { title: '改进建议', points: ['收紧授信额度并建立账龄预警。', '完善远期结售汇与结算币种安排。'] }
      ],
      createdAt: '2026-12-16 15:00',
      publishedAt: '2026-12-22 10:30'
    },
    {
      id: 'rpt-005',
      code: 'ERM-RPT-2026-Q1',
      period: '2026 年第一季度',
      title: '2026 年第一季度全面风险管理报告',
      compiler: '王雪梅',
      status: 'ARCHIVED',
      summary: '一季度完成年度风险偏好审批与限额分解，风险指标整体平稳，未发生重大风险事件。',
      keyIndicators: [
        { name: '重大风险项', value: 1, unit: '项', status: 'MEDIUM' },
        { name: '超限限额', value: 0, unit: '项', status: 'NORMAL' },
        { name: '风险事件处置率', value: 92.0, unit: '%', status: 'NORMAL' },
        { name: '风险偏好符合率', value: 97.0, unit: '%', status: 'NORMAL' }
      ],
      sections: [{ title: '风险态势总体判断', points: ['一季度风险水平平稳，重点关注市场竞争与供应链波动。'] }],
      createdAt: '2026-03-28 09:00',
      publishedAt: '2026-04-12 10:00'
    },
    {
      id: 'rpt-006',
      code: 'ERM-RPT-2026-SPECIAL-02',
      period: '专项报告',
      title: '信息技术系统稳定性风险专项评估',
      compiler: '赵磊',
      status: 'REVIEWING',
      summary: '针对核心系统可用率下降与主从切换抖动，评估备份容灾、监控告警与变更管理控制，形成整改与演练计划。',
      keyIndicators: [
        { name: '可用率', value: 98.2, unit: '%', status: 'WARN' },
        { name: '待整改事项', value: 5, unit: '项', status: 'WATCH' },
        { name: '灾备演练覆盖率', value: 70.0, unit: '%', status: 'WATCH' }
      ],
      sections: [
        { title: '问题定位', points: ['备份窗口与主从切换冲突。', '监控告警粒度不足。'] },
        { title: '整改计划', points: ['拆分备份窗口并调整切换策略。', '补充季度容灾演练与告警阈值复核。'] }
      ],
      createdAt: '2026-12-23 11:00',
      publishedAt: null
    },
    {
      id: 'rpt-007',
      code: 'ERM-RPT-2027-Q1',
      period: '2027 年第一季度',
      title: '2027 年第一季度全面风险管理报告（草稿）',
      compiler: '',
      status: 'DRAFT',
      summary: '待汇总 2027 年一季度风险偏好执行、限额占用、关键指标与风险事件数据后形成正式报告。',
      keyIndicators: [],
      sections: [
        { title: '报告框架', points: ['风险态势总体判断。', '重点风险与应对措施。', '下季度风险管理重点工作。'] }
      ],
      createdAt: '2026-12-25 09:30',
      publishedAt: null
    },
    {
      id: 'rpt-008',
      code: 'ERM-RPT-2026-SPECIAL-03',
      period: '专项报告',
      title: '供应链集中度与断供风险专项分析',
      compiler: '李伟',
      status: 'REVIEWING',
      summary: '分析关键原材料供应商集中度、备选供应商覆盖与库存缓冲，评估断供情景下的供应保障能力。',
      keyIndicators: [
        { name: '单一最大供应商占比', value: 33.7, unit: '%', status: 'WATCH' },
        { name: '备选供应商覆盖', value: 68.0, unit: '%', status: 'WATCH' }
      ],
      sections: [
        { title: '集中度分析', points: ['钢材类供应商占比偏高。'] },
        { title: '保障措施', points: ['加快备选供应商认证。', '维持关键物料安全库存。'] }
      ],
      createdAt: '2026-12-22 14:00',
      publishedAt: null
    }
  ];
}

export function resetErmDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  ermState.appetites = clone(seedAppetites());
  ermState.rcsaTasks = clone(seedRcsaTasks());
  ermState.rcsaDefects = [];
  ermState.kris = clone(seedKris());
  ermState.events = clone(seedEvents());
  ermState.portfolios = clone(seedPortfolios());
  ermState.limits = clone(seedLimits());
  ermState.reports = clone(seedReports());
}

resetErmDemo();

// ---------------- 风险偏好 ----------------

function findAppetite(id: string): ErmAppetite {
  const a = ermState.appetites.find(x => x.id === id);
  if (!a) throw new Error('AUD-ERM-404 风险偏好声明不存在');
  return a;
}

export function appetitePage(params: {
  keyword?: string;
  level1Category?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<ErmAppetite> {
  const text = kw(params.keyword);
  const list = ermState.appetites.filter(a => {
    if (params.level1Category && a.level1Category !== params.level1Category) return false;
    if (params.status && a.status !== params.status) return false;
    if (text) {
      const hit = [a.code, a.level1Category, a.level2Category, a.indicatorName, a.statement].some(v =>
        kw(v).includes(text)
      );
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function appetiteDetail(id: string): ErmAppetite {
  return findAppetite(id);
}

export function appetiteCategories(): string[] {
  return [...new Set(ermState.appetites.map(a => a.level1Category))];
}

export function appetiteCreate(cmd: {
  level1Category: string;
  level2Category: string;
  statement: string;
  toleranceDesc: string;
  indicatorName: string;
  thresholdOp: '<=' | '>=';
  thresholdValue: number;
  thresholdUnit: string;
  ownerDept: string;
  ownerName: string;
}): ErmAppetite {
  if (!kw(cmd.level1Category)) throw new Error('AUD-ERM-400 请选择一级风险类别');
  if (!kw(cmd.level2Category)) throw new Error('AUD-ERM-400 请填写二级风险类别');
  if (!kw(cmd.statement)) throw new Error('AUD-ERM-400 请填写偏好声明内容');
  if (!kw(cmd.indicatorName)) throw new Error('AUD-ERM-400 请填写偏好指标名称');
  if (Number(cmd.thresholdValue) <= 0) throw new Error('AUD-ERM-400 阈值须为正数');
  const code = `ERM-APP-${String(ermState.appetites.length + 1).padStart(3, '0')}`;
  const item: ErmAppetite = {
    id: uid('app'),
    code,
    year: dayjs().year(),
    level1Category: cmd.level1Category,
    level2Category: cmd.level2Category,
    statement: cmd.statement,
    toleranceDesc: cmd.toleranceDesc || '',
    indicatorName: cmd.indicatorName,
    thresholdOp: cmd.thresholdOp || '<=',
    thresholdValue: Number(cmd.thresholdValue),
    thresholdUnit: cmd.thresholdUnit || '',
    status: 'DRAFT',
    ownerDept: cmd.ownerDept || '内控管理部',
    ownerName: cmd.ownerName || '',
    approver: '',
    createdAt: now(),
    updatedAt: now(),
    trail: [{ action: '创建草稿', operator: cmd.ownerName || '内控管理部', at: now(), note: '新增风险偏好声明' }]
  };
  ermState.appetites.push(item);
  return item;
}

export function appetiteUpdate(id: string, cmd: Partial<ErmAppetite>): void {
  const a = findAppetite(id);
  if (a.status === 'PUBLISHED') throw new Error('AUD-ERM-409 已发布的偏好声明不可修改');
  Object.assign(a, {
    level1Category: cmd.level1Category ?? a.level1Category,
    level2Category: cmd.level2Category ?? a.level2Category,
    statement: cmd.statement ?? a.statement,
    toleranceDesc: cmd.toleranceDesc ?? a.toleranceDesc,
    indicatorName: cmd.indicatorName ?? a.indicatorName,
    thresholdValue: cmd.thresholdValue ?? a.thresholdValue,
    thresholdUnit: cmd.thresholdUnit ?? a.thresholdUnit,
    ownerDept: cmd.ownerDept ?? a.ownerDept,
    ownerName: cmd.ownerName ?? a.ownerName,
    updatedAt: now()
  });
}

export function appetiteSubmit(id: string): ErmAppetite {
  const a = findAppetite(id);
  if (a.status !== 'DRAFT') throw new Error('AUD-ERM-409 仅草稿状态的声明可提交审批');
  a.status = 'SUBMITTED';
  a.updatedAt = now();
  a.trail = [...(a.trail || []), { action: '提交审批', operator: a.ownerName || '内控管理部', at: now() }];
  return a;
}

export function appetiteApprove(id: string): ErmAppetite {
  const a = findAppetite(id);
  if (a.status !== 'SUBMITTED') throw new Error('AUD-ERM-409 仅待审批的声明可批准');
  a.status = 'APPROVED';
  a.approver = '内控管理部负责人';
  a.updatedAt = now();
  a.trail = [...(a.trail || []), { action: '审批通过', operator: a.approver, at: now(), note: '同意按声明执行并发布' }];
  return a;
}

export function appetitePublish(id: string): ErmAppetite {
  const a = findAppetite(id);
  if (a.status !== 'APPROVED') throw new Error('AUD-ERM-409 仅已批准的声明可发布');
  a.status = 'PUBLISHED';
  a.updatedAt = now();
  a.trail = [...(a.trail || []), { action: '发布生效', operator: '内控管理部', at: now() }];
  return a;
}

// ---------------- RCSA ----------------

function findTask(id: string): RcsaTask {
  const t = ermState.rcsaTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-ERM-404 RCSA 评估任务不存在');
  return t;
}

export function rcsaPage(params: {
  keyword?: string;
  status?: string | null;
  unitName?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<RcsaTask> {
  const text = kw(params.keyword);
  const list = ermState.rcsaTasks.filter(t => {
    if (params.status && t.status !== params.status) return false;
    if (params.unitName && t.unitName !== params.unitName) return false;
    if (text) {
      const hit = [t.code, t.unitName, t.ownerName, t.period].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function rcsaDetail(id: string): RcsaTask {
  return findTask(id);
}

export function rcsaUnits(): string[] {
  return [...new Set(ermState.rcsaTasks.map(t => t.unitName))];
}

export function rcsaCreate(cmd: { period: string; unitName: string; ownerName: string }): RcsaTask {
  if (!kw(cmd.unitName)) throw new Error('AUD-ERM-400 请选择被评估单位');
  const task: RcsaTask = {
    id: uid('rcsa'),
    code: `ERM-RCSA-${String(ermState.rcsaTasks.length + 1).padStart(3, '0')}`,
    period: cmd.period || dayjs().format('YYYY 年下半年'),
    unitName: cmd.unitName,
    status: 'TODO',
    ownerName: cmd.ownerName || '',
    reviewer: '内控管理部',
    createdAt: now(),
    items: []
  };
  ermState.rcsaTasks.push(task);
  return task;
}

export function rcsaRecordScore(
  taskId: string,
  itemId: string,
  scores: {
    inherentLikelihood: number;
    inherentImpact: number;
    residualLikelihood: number;
    residualImpact: number;
    controlEffectiveness: ControlEffectiveness;
  }
): RcsaTask {
  const t = findTask(taskId);
  if (t.status === 'DONE') throw new Error('AUD-ERM-409 已完成的评估不可再录入评分');
  const item = t.items.find(i => i.id === itemId);
  if (!item) throw new Error('AUD-ERM-404 评估项不存在');
  const inRange = (n: number): boolean => Number(n) >= 1 && Number(n) <= 5;
  if (
    ![scores.inherentLikelihood, scores.inherentImpact, scores.residualLikelihood, scores.residualImpact].every(inRange)
  ) {
    throw new Error('AUD-ERM-400 可能性与影响分值须在 1-5 分之间');
  }
  item.inherentLikelihood = Number(scores.inherentLikelihood);
  item.inherentImpact = Number(scores.inherentImpact);
  item.residualLikelihood = Number(scores.residualLikelihood);
  item.residualImpact = Number(scores.residualImpact);
  item.controlEffectiveness = scores.controlEffectiveness;
  if (t.status === 'TODO') t.status = 'ASSESSING';
  return t;
}

export function rcsaSubmit(taskId: string): RcsaTask {
  const t = findTask(taskId);
  if (t.status !== 'ASSESSING') throw new Error('AUD-ERM-409 仅评估中的任务可提交复核');
  const pending = t.items.some(i => i.inherentLikelihood === 0);
  if (pending) throw new Error('AUD-ERM-409 存在未录入评分的评估项');
  t.status = 'REVIEWING';
  return t;
}

export function rcsaReviewPass(taskId: string): RcsaTask {
  const t = findTask(taskId);
  if (t.status !== 'REVIEWING') throw new Error('AUD-ERM-409 仅待复核的任务可复核通过');
  t.status = 'DONE';
  return t;
}

export function rcsaGenerateDefect(taskId: string, itemId: string, desc: string): RcsaDefect {
  const t = findTask(taskId);
  const item = t.items.find(i => i.id === itemId);
  if (!item) throw new Error('AUD-ERM-404 评估项不存在');
  if (!kw(desc)) throw new Error('AUD-ERM-400 请填写缺陷描述');
  const score = item.residualLikelihood * item.residualImpact;
  let level = '轻微';
  if (score >= 16) level = '重大';
  else if (score >= 9) level = '较大';
  else if (score >= 4) level = '一般';
  const defect: RcsaDefect = {
    id: uid('def'),
    code: `ERM-DEF-${String(ermState.rcsaDefects.length + 1).padStart(3, '0')}`,
    sourceRcsaId: t.id,
    riskName: item.riskName,
    desc,
    level,
    createdAt: now()
  };
  ermState.rcsaDefects.push(defect);
  item.defectNote = desc;
  return defect;
}

export function rcsaDefectList(): RcsaDefect[] {
  return [...ermState.rcsaDefects];
}

// ---------------- KRI ----------------

function findKri(id: string): ErmKri {
  const k = ermState.kris.find(x => x.id === id);
  if (!k) throw new Error('AUD-ERM-404 关键风险指标不存在');
  return k;
}

export function kriStatusOf(value: number, t: { watch: number; warn: number }, lowerBetter: boolean): KriStatus {
  if (lowerBetter) {
    if (value > t.warn) return 'WARN';
    if (value > t.watch) return 'WATCH';
    return 'NORMAL';
  }
  if (value < t.warn) return 'WARN';
  if (value < t.watch) return 'WATCH';
  return 'NORMAL';
}

export function kriPage(params: {
  keyword?: string;
  status?: string | null;
  sourceDept?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<ErmKri> {
  const text = kw(params.keyword);
  const list = ermState.kris.filter(k => {
    if (params.status && k.status !== params.status) return false;
    if (params.sourceDept && k.sourceDept !== params.sourceDept) return false;
    if (text) {
      const hit = [k.code, k.name, k.caliber, k.sourceDept, k.ownerName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function kriDetail(id: string): ErmKri {
  return findKri(id);
}

export function kriDepts(): string[] {
  return [...new Set(ermState.kris.map(k => k.sourceDept))];
}

export function kriCreate(cmd: {
  name: string;
  caliber: string;
  sourceDept: string;
  thresholdNormal: number;
  thresholdWatch: number;
  thresholdWarn: number;
  unit: string;
  ownerName: string;
}): ErmKri {
  if (!kw(cmd.name)) throw new Error('AUD-ERM-400 请填写指标名称');
  if (!kw(cmd.sourceDept)) throw new Error('AUD-ERM-400 请选择数据来源部门');
  const k: ErmKri = {
    id: uid('kri'),
    code: `ERM-KRI-${String(ermState.kris.length + 1).padStart(3, '0')}`,
    name: cmd.name,
    caliber: cmd.caliber || '',
    sourceDept: cmd.sourceDept,
    thresholdNormal: Number(cmd.thresholdNormal),
    thresholdWatch: Number(cmd.thresholdWatch),
    thresholdWarn: Number(cmd.thresholdWarn),
    unit: cmd.unit || '',
    currentValue: 0,
    trend: [0],
    status: 'NORMAL',
    ownerName: cmd.ownerName || '',
    updatedAt: now()
  };
  ermState.kris.push(k);
  return k;
}

export function kriRecordValue(id: string, value: number): ErmKri {
  const k = findKri(id);
  if (Number(value) < 0) throw new Error('AUD-ERM-400 当期值不能为负数');
  k.currentValue = Number(value);
  k.trend = [...k.trend.slice(-6), Number(value)];
  k.status = kriStatusOf(k.currentValue, { watch: k.thresholdWatch, warn: k.thresholdWarn }, true);
  k.updatedAt = now();
  return k;
}

// ---------------- 风险事件 ----------------

function findEvent(id: string): ErmEvent {
  const e = ermState.events.find(x => x.id === id);
  if (!e) throw new Error('AUD-ERM-404 风险事件不存在');
  return e;
}

export function eventPage(params: {
  keyword?: string;
  status?: string | null;
  grade?: string | null;
  category?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<ErmEvent> {
  const text = kw(params.keyword);
  const list = ermState.events.filter(e => {
    if (params.status && e.status !== params.status) return false;
    if (params.grade && e.grade !== params.grade) return false;
    if (params.category && e.category !== params.category) return false;
    if (text) {
      const hit = [e.code, e.unitName, e.category, e.desc, e.ownerName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function eventDetail(id: string): ErmEvent {
  return findEvent(id);
}

export function eventCategories(): string[] {
  return [...new Set(ermState.events.map(e => e.category))];
}

export function eventCreate(cmd: {
  occurTime: string;
  unitName: string;
  category: string;
  lossAmount: number;
  desc: string;
  ownerName: string;
}): ErmEvent {
  if (!kw(cmd.unitName)) throw new Error('AUD-ERM-400 请填写发生单位');
  if (!kw(cmd.desc)) throw new Error('AUD-ERM-400 请填写事件描述');
  const e: ErmEvent = {
    id: uid('evt'),
    code: `ERM-EVT-${String(ermState.events.length + 1).padStart(3, '0')}`,
    occurTime: cmd.occurTime || dayjs().format('YYYY-MM-DD HH:mm'),
    unitName: cmd.unitName,
    category: cmd.category || '运营风险',
    lossAmount: Number(cmd.lossAmount) || 0,
    desc: cmd.desc,
    status: 'REGISTER',
    grade: null,
    ownerName: cmd.ownerName || '',
    createdAt: now(),
    opinion: ''
  };
  ermState.events.unshift(e);
  return e;
}

export function eventGrade(id: string, grade: EventGrade, opinion: string): ErmEvent {
  const e = findEvent(id);
  if (e.status === 'CLOSED') throw new Error('AUD-ERM-409 已关闭的事件不可再定级');
  if (!kw(opinion)) throw new Error('AUD-ERM-400 请填写定级依据');
  e.grade = grade;
  e.status = 'GRADED';
  e.opinion = opinion.trim();
  return e;
}

export function eventClose(id: string, opinion: string): ErmEvent {
  const e = findEvent(id);
  if (e.status === 'CLOSED') throw new Error('AUD-ERM-409 事件已关闭');
  if (!kw(opinion)) throw new Error('AUD-ERM-400 请填写关闭意见');
  e.status = 'CLOSED';
  e.opinion = opinion.trim();
  return e;
}

// ---------------- 风险组合视图 ----------------

export function portfolioList(params: {
  dimType?: string | null;
  keyword?: string;
  year?: string | null;
}): PortfolioRow[] {
  const text = kw(params.keyword);
  return ermState.portfolios.filter(p => {
    if (params.dimType && p.dimType !== params.dimType) return false;
    if (text && !kw(p.name).includes(text)) return false;
    return true;
  });
}

export function portfolioDimensions(): Array<{ label: string; value: string }> {
  return [...new Set(ermState.portfolios.map(p => p.dimType))].map(d => ({ label: d, value: d }));
}

// ---------------- 限额监测 ----------------

function findLimit(id: string): ErmLimit {
  const l = ermState.limits.find(x => x.id === id);
  if (!l) throw new Error('AUD-ERM-404 限额记录不存在');
  return l;
}

export function limitStatusOf(limit: ErmLimit): LimitStatus {
  const ratio = limit.limitValue > 0 ? (limit.usedValue / limit.limitValue) * 100 : 0;
  if (ratio >= limit.redLine) return 'EXCEED';
  if (ratio >= limit.warnLine) return 'NEAR';
  return 'NORMAL';
}

export function limitPage(params: {
  keyword?: string;
  type?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<ErmLimit> {
  const text = kw(params.keyword);
  const list = ermState.limits.filter(l => {
    if (params.type && l.type !== params.type) return false;
    if (params.status && l.status !== params.status) return false;
    if (text) {
      const hit = [l.code, l.name, l.ownerDept, l.ownerName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function limitDetail(id: string): ErmLimit {
  return findLimit(id);
}

export function limitRefreshUsage(id: string): ErmLimit {
  const l = findLimit(id);
  // 演示态：占用在当前值基础上小幅波动，模拟重新取数
  const delta = Math.round(l.limitValue * 0.01);
  l.usedValue = Math.max(0, Math.min(l.limitValue, l.usedValue + (Math.random() - 0.5) * delta));
  l.usedValue = Math.round(l.usedValue * 10) / 10;
  l.status = limitStatusOf(l);
  l.updatedAt = now();
  return l;
}

export function limitDispose(id: string, opinion: string): ErmLimit {
  const l = findLimit(id);
  if (l.status !== 'EXCEED') throw new Error('AUD-ERM-409 仅超限限额需确认处置');
  if (!kw(opinion)) throw new Error('AUD-ERM-400 请填写处置意见');
  l.disposeOpinion = opinion.trim();
  l.status = 'NEAR';
  l.updatedAt = now();
  return l;
}

// ---------------- 风险管理报告 ----------------

function findReport(id: string): ErmReport {
  const r = ermState.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-ERM-404 风险管理报告不存在');
  return r;
}

export function reportPage(params: {
  keyword?: string;
  status?: string | null;
  period?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<ErmReport> {
  const text = kw(params.keyword);
  const list = ermState.reports.filter(r => {
    if (params.status && r.status !== params.status) return false;
    if (params.period && r.period !== params.period) return false;
    if (text && ![r.code, r.title, r.compiler, r.period].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function reportDetail(id: string): ErmReport {
  return findReport(id);
}

export function reportGenerate(cmd: { period: string; title: string; compiler: string }): ErmReport {
  if (!kw(cmd.title)) throw new Error('AUD-ERM-400 请填写报告名称');
  const r: ErmReport = {
    id: uid('rpt'),
    code: `ERM-RPT-${dayjs().year()}-Q${String(Math.floor(dayjs().month() / 3) + 1)}`,
    period: cmd.period || dayjs().format('YYYY 年季度'),
    title: cmd.title,
    compiler: cmd.compiler || '内控管理部',
    status: 'DRAFT',
    summary: '新一期报告草稿，待汇总风险态势、关键指标与重点事项后形成正式内容。',
    keyIndicators: [],
    sections: [
      { title: '报告框架', points: ['风险态势总体判断。', '重点风险与应对措施。', '下季度风险管理重点工作。'] }
    ],
    createdAt: now(),
    publishedAt: null
  };
  ermState.reports.unshift(r);
  return r;
}

export function reportSubmitReview(id: string): ErmReport {
  const r = findReport(id);
  if (r.status !== 'DRAFT') throw new Error('AUD-ERM-409 仅草稿状态的报告可提交审核');
  r.status = 'REVIEWING';
  return r;
}

export function reportPublish(id: string): ErmReport {
  const r = findReport(id);
  if (r.status !== 'REVIEWING') throw new Error('AUD-ERM-409 仅审核中的报告可发布');
  r.status = 'PUBLISHED';
  r.publishedAt = now();
  return r;
}

export function reportArchive(id: string): ErmReport {
  const r = findReport(id);
  if (r.status !== 'PUBLISHED') throw new Error('AUD-ERM-409 仅已发布的报告可归档');
  r.status = 'ARCHIVED';
  return r;
}
