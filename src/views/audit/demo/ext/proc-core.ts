/**
 * 20261225-chenweihua：W17 流程挖掘 / 持续监控 / RPA / 自动化编排演示内存库（reactive）。
 * 覆盖：流程变体与流程节点、CCM 监控规则与告警、RPA 机器人及运行日志、编排流程与执行记录。
 * 演示态启停 / 立即检测 / 运行一次 / 执行编排等操作实时改写本内存库，resetProcCoreDemo() 复位。
 * 口径：超大型中央企业，组织 / 部门 / 责任人 / 日期为 2026 年真实感中文数据；编号 RPA-2026-xx、CCM-2026-xx、FLOW-2026-xx。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';

// ---------------- 类型定义 ----------------

export type FlowCode = 'PURCHASE' | 'EXPENSE' | 'CONTRACT' | 'PAYMENT';

export interface FlowOption {
  code: FlowCode;
  name: string;
}

export interface ProcNode {
  name: string;
  frequency: number;
  avgDurationMin: number;
  bottleneck: boolean;
  note: string;
}

export interface ProcVariant {
  id: string;
  flowCode: FlowCode;
  variantName: string;
  caseCount: number;
  ratio: number;
  avgDurationMin: number;
  abnormal: boolean;
  anomalyTag: string;
  ownerOrg: string;
  eventDate: string;
  note: string;
}

export interface ProcDeviation {
  id: string;
  flowCode: FlowCode;
  title: string;
  kind: '瓶颈' | '偏差' | '绕行';
  severity: '高' | '中' | '低';
  count: number;
  desc: string;
  suggestion: string;
}

export type CcmStatus = 'ENABLED' | 'DISABLED';
export type AlertStatus = 'OPEN' | 'PROCESSING' | 'CLOSED';

export interface CcmRule {
  id: string;
  ruleName: string;
  flowCode: FlowCode;
  threshold: string;
  frequency: string;
  status: CcmStatus;
  impactedCases: number;
  lastTriggered: string;
  description: string;
  owner: string;
}

export interface CcmAlert {
  id: string;
  time: string;
  ruleId: string;
  ruleName: string;
  flowCode: FlowCode;
  impactCases: number;
  status: AlertStatus;
  handler: string;
  summary: string;
}

export type RpaStatus = 'RUNNING' | 'STOPPED' | 'ERROR';

export interface RpaLog {
  time: string;
  stage: string;
  status: '成功' | '失败' | '跳过';
  message: string;
}

export interface RpaBot {
  id: string;
  name: string;
  business: string;
  frequency: string;
  lastRun: string;
  successRate: number;
  status: RpaStatus;
  owner: string;
  org: string;
  logs: RpaLog[];
}

export type OrchStatus = 'ENABLED' | 'DISABLED';

export interface OrchStep {
  name: string;
  status: '成功' | '运行中' | '待执行' | '失败';
  durationMin: number;
  owner: string;
}

export interface OrchExec {
  time: string;
  trigger: string;
  status: '成功' | '失败' | '部分成功';
  durationMin: number;
  cases: number;
}

export interface OrchFlow {
  id: string;
  name: string;
  trigger: string;
  stepCount: number;
  lastRun: string;
  successRate: number;
  status: OrchStatus;
  owner: string;
  steps: OrchStep[];
  executions: OrchExec[];
}

export interface MiningQuery {
  flowCode?: string | null;
  org?: string | null;
  keyword?: string;
  startDate?: string;
  endDate?: string;
}

export interface CcmRuleQuery {
  status?: string | null;
  flowCode?: string | null;
  keyword?: string;
}

export interface CcmAlertQuery {
  status?: string | null;
  flowCode?: string | null;
  keyword?: string;
}

export interface RpaQuery {
  status?: string | null;
  business?: string | null;
  keyword?: string;
}

export interface OrchQuery {
  status?: string | null;
  keyword?: string;
}

// ---------------- 状态 ----------------

export const procCoreState = reactive({
  variants: [] as ProcVariant[],
  deviations: [] as ProcDeviation[],
  rules: [] as CcmRule[],
  alerts: [] as CcmAlert[],
  bots: [] as RpaBot[],
  flows: [] as OrchFlow[]
});

// 流程节点链（按流程编码固定 6 步，频次 / 平均耗时 / 瓶颈标记）
const NODE_SEED: Record<FlowCode, ProcNode[]> = {
  PURCHASE: [
    { name: '请购申请', frequency: 1286, avgDurationMin: 18, bottleneck: false, note: '部门负责人审批平均 18 分钟' },
    { name: '供应商询比价', frequency: 1240, avgDurationMin: 46, bottleneck: false, note: '三家比价材料归集' },
    { name: '采购合同拟定', frequency: 1198, avgDurationMin: 62, bottleneck: false, note: '法务与业务会签' },
    { name: '合同审批', frequency: 1156, avgDurationMin: 134, bottleneck: true, note: '多级审批滞留，平均耗时最长' },
    { name: '到货验收', frequency: 1102, avgDurationMin: 31, bottleneck: false, note: '库房实物与单据核对' },
    { name: '采购入库', frequency: 1089, avgDurationMin: 12, bottleneck: false, note: '系统过账与标签打印' }
  ],
  EXPENSE: [
    { name: '报销填报', frequency: 2044, avgDurationMin: 14, bottleneck: false, note: '员工填报票据与事由' },
    { name: '票据校验', frequency: 2011, avgDurationMin: 9, bottleneck: false, note: '发票真伪与连号校验' },
    { name: '部门审批', frequency: 1986, avgDurationMin: 58, bottleneck: false, note: '直属负责人核实事由' },
    { name: '财务审核', frequency: 1952, avgDurationMin: 96, bottleneck: true, note: '费用标准与科目归集滞留' },
    { name: '资金支付', frequency: 1930, avgDurationMin: 22, bottleneck: false, note: '银企直联付款' },
    { name: '凭证归档', frequency: 1918, avgDurationMin: 8, bottleneck: false, note: '电子凭证归档' }
  ],
  CONTRACT: [
    { name: '合同起草', frequency: 862, avgDurationMin: 52, bottleneck: false, note: '业务条款与模板套用' },
    { name: '法务审查', frequency: 841, avgDurationMin: 88, bottleneck: false, note: '合规条款与违约责任审查' },
    { name: '会签流转', frequency: 817, avgDurationMin: 121, bottleneck: true, note: '多部门并行会签等待' },
    { name: '签署用印', frequency: 798, avgDurationMin: 26, bottleneck: false, note: '印章登记与电子签署' },
    { name: '履约登记', frequency: 776, avgDurationMin: 15, bottleneck: false, note: '履约节点登记' },
    { name: '合同归档', frequency: 769, avgDurationMin: 7, bottleneck: false, note: '档案系统归档' }
  ],
  PAYMENT: [
    { name: '付款申请', frequency: 1533, avgDurationMin: 16, bottleneck: false, note: '应付单与合同匹配' },
    { name: '应付核对', frequency: 1510, avgDurationMin: 38, bottleneck: false, note: '三单匹配核对' },
    { name: '付款审批', frequency: 1486, avgDurationMin: 74, bottleneck: true, note: '大额付款多级审批滞留' },
    { name: '资金排程', frequency: 1462, avgDurationMin: 29, bottleneck: false, note: '账户资金头寸排程' },
    { name: '银企付款', frequency: 1448, avgDurationMin: 19, bottleneck: false, note: '银企直联提交' },
    { name: '回单入账', frequency: 1441, avgDurationMin: 9, bottleneck: false, note: '回单与凭证入账' }
  ]
};

export const FLOW_OPTIONS: FlowOption[] = [
  { code: 'PURCHASE', name: '采购到付款' },
  { code: 'EXPENSE', name: '费用报销' },
  { code: 'CONTRACT', name: '合同审批' },
  { code: 'PAYMENT', name: '付款管理' }
];

// ---------------- 播种 / 复位 ----------------

export function resetProcCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

  procCoreState.variants = clone([
    {
      id: 'VAR-2026-01',
      flowCode: 'PURCHASE',
      variantName: '标准请购 → 询比价 → 合同 → 验收入库',
      caseCount: 686,
      ratio: 55.6,
      avgDurationMin: 189,
      abnormal: false,
      anomalyTag: '标准路径',
      ownerOrg: '采购与招标管理部',
      eventDate: '2026-12-18',
      note: '多数采购案例走完整标准链路，节点顺序与制度一致。'
    },
    {
      id: 'VAR-2026-02',
      flowCode: 'PURCHASE',
      variantName: '先验收后补合同（绕行）',
      caseCount: 178,
      ratio: 14.4,
      avgDurationMin: 246,
      abnormal: true,
      anomalyTag: '顺序倒置',
      ownerOrg: '工程建设事业部',
      eventDate: '2026-12-16',
      note: '到货验收节点先于合同审批，存在未签先采风险。'
    },
    {
      id: 'VAR-2026-03',
      flowCode: 'PURCHASE',
      variantName: '询比价环节重复退回补料',
      caseCount: 132,
      ratio: 10.7,
      avgDurationMin: 271,
      abnormal: true,
      anomalyTag: '重复绕行',
      ownerOrg: '物资供应中心',
      eventDate: '2026-12-15',
      note: '比价材料两次退回补充，节点间反复往返。'
    },
    {
      id: 'VAR-2026-04',
      flowCode: 'EXPENSE',
      variantName: '填报 → 校验 → 部门 → 财务 → 支付',
      caseCount: 1138,
      ratio: 58.1,
      avgDurationMin: 187,
      abnormal: false,
      anomalyTag: '标准路径',
      ownerOrg: '财务管理部',
      eventDate: '2026-12-19',
      note: '常规差旅与办公费用报销标准链路。'
    },
    {
      id: 'VAR-2026-05',
      flowCode: 'EXPENSE',
      variantName: '财务审核退回后二次提交',
      caseCount: 302,
      ratio: 15.4,
      avgDurationMin: 264,
      abnormal: true,
      anomalyTag: '退回重报',
      ownerOrg: '财务管理部',
      eventDate: '2026-12-17',
      note: '费用科目或票据不合规被退回，补充后再次提交。'
    },
    {
      id: 'VAR-2026-06',
      flowCode: 'CONTRACT',
      variantName: '起草 → 法务 → 会签 → 签署归档',
      caseCount: 421,
      ratio: 54.3,
      avgDurationMin: 309,
      abnormal: false,
      anomalyTag: '标准路径',
      ownerOrg: '法律合规部',
      eventDate: '2026-12-18',
      note: '一般经营合同按标准法务与会签链路流转。'
    },
    {
      id: 'VAR-2026-07',
      flowCode: 'CONTRACT',
      variantName: '会签节点并行等待超时',
      caseCount: 137,
      ratio: 17.7,
      avgDurationMin: 396,
      abnormal: true,
      anomalyTag: '超时滞留',
      ownerOrg: '信息技术中心',
      eventDate: '2026-12-14',
      note: '会签部门未及时处理，流程在会签环节长期挂起。'
    },
    {
      id: 'VAR-2026-08',
      flowCode: 'PAYMENT',
      variantName: '申请 → 核对 → 审批 → 排程付款',
      caseCount: 826,
      ratio: 57.1,
      avgDurationMin: 176,
      abnormal: false,
      anomalyTag: '标准路径',
      ownerOrg: '资金结算中心',
      eventDate: '2026-12-19',
      note: '应付账款与合同匹配后按排程付款。'
    },
    {
      id: 'VAR-2026-09',
      flowCode: 'PAYMENT',
      variantName: '大额付款多级审批滞留',
      caseCount: 214,
      ratio: 14.8,
      avgDurationMin: 258,
      abnormal: true,
      anomalyTag: '审批滞留',
      ownerOrg: '资金结算中心',
      eventDate: '2026-12-16',
      note: '单笔超授权额度付款需逐级上报，审批等待时间偏长。'
    },
    {
      id: 'VAR-2026-10',
      flowCode: 'EXPENSE',
      variantName: '跨部门借款冲抵报销',
      caseCount: 188,
      ratio: 9.6,
      avgDurationMin: 221,
      abnormal: false,
      anomalyTag: '特殊路径',
      ownerOrg: '行政管理部',
      eventDate: '2026-12-13',
      note: '先借款后凭票据冲抵，报销单与借款单关联核销。'
    }
  ]);

  procCoreState.deviations = clone([
    {
      id: 'DEV-2026-01',
      flowCode: 'PURCHASE',
      title: '采购合同审批节点滞留',
      kind: '瓶颈',
      severity: '高',
      count: 132,
      desc: '合同审批平均 134 分钟，为全链路最长节点，多级审批缺少并行与超时提醒。',
      suggestion: '推行授权分级与超时催办，常规金额授权部门负责人在线审批。'
    },
    {
      id: 'DEV-2026-02',
      flowCode: 'PURCHASE',
      title: '未签先采顺序倒置',
      kind: '偏差',
      severity: '高',
      count: 178,
      desc: '部分工程案例验收先于合同审批，存在合同与定价依据缺失风险。',
      suggestion: '在流程中增加合同前置校验，无合同编号不得触发到货验收。'
    },
    {
      id: 'DEV-2026-03',
      flowCode: 'EXPENSE',
      title: '财务审核退回率偏高',
      kind: '偏差',
      severity: '中',
      count: 302,
      desc: '财务审核环节退回重报占比约 15.4%，科目归集与票据合规问题集中。',
      suggestion: '填报端增加费用标准与票据类型实时校验，减少人工退回。'
    },
    {
      id: 'DEV-2026-04',
      flowCode: 'CONTRACT',
      title: '会签等待超时',
      kind: '瓶颈',
      severity: '中',
      count: 137,
      desc: '并行会签部门处理不及时，流程在会签节点平均等待 121 分钟。',
      suggestion: '明确会签时限与兜底代签规则，临近超时自动升级提醒。'
    },
    {
      id: 'DEV-2026-05',
      flowCode: 'PAYMENT',
      title: '大额付款审批链路偏长',
      kind: '瓶颈',
      severity: '中',
      count: 214,
      desc: '超授权额度付款逐级上报，审批节点多、等待时间长。',
      suggestion: '按金额与风险分级设定审批层级，常规付款纳入自动化复核。'
    },
    {
      id: 'DEV-2026-06',
      flowCode: 'PURCHASE',
      title: '询比价材料重复绕行',
      kind: '绕行',
      severity: '低',
      count: 132,
      desc: '比价材料两次退回补充，节点间反复往返，影响采购周期。',
      suggestion: '标准化询比价模板与材料清单，提交前做完整性校验。'
    }
  ]);

  procCoreState.rules = clone([
    {
      id: 'CCM-2026-01',
      ruleName: '未签先采顺序监控',
      flowCode: 'PURCHASE',
      threshold: '验收早于合同审批 ≥ 1 个节点',
      frequency: '实时',
      status: 'ENABLED',
      impactedCases: 178,
      lastTriggered: '2026-12-19 09:42',
      description: '监控采购案例中到货验收先于合同审批的顺序倒置情形，命中即生成偏差告警。',
      owner: '采购与招标管理部 · 陈立业'
    },
    {
      id: 'CCM-2026-02',
      ruleName: '报销退回率阈值监控',
      flowCode: 'EXPENSE',
      threshold: '财务退回占比 > 12%',
      frequency: '每日',
      status: 'ENABLED',
      impactedCases: 302,
      lastTriggered: '2026-12-19 17:10',
      description: '按日统计费用报销财务退回率，超过阈值时提示优化填报规范。',
      owner: '财务管理部 · 王敏华'
    },
    {
      id: 'CCM-2026-03',
      ruleName: '审批超时滞留监控',
      flowCode: 'CONTRACT',
      threshold: '单节点停留 > 120 分钟',
      frequency: '每小时',
      status: 'ENABLED',
      impactedCases: 137,
      lastTriggered: '2026-12-19 15:26',
      description: '监控合同会签与审批节点停留时长，超时自动升级提醒至上级负责人。',
      owner: '法律合规部 · 赵启明'
    },
    {
      id: 'CCM-2026-04',
      ruleName: '大额付款审批链监控',
      flowCode: 'PAYMENT',
      threshold: '单笔付款 > 授权额度且层级 ≥ 3',
      frequency: '每日',
      status: 'DISABLED',
      impactedCases: 214,
      lastTriggered: '2026-12-17 11:05',
      description: '监控超授权额度付款的审批层级与耗时，辅助识别流程冗余。',
      owner: '资金结算中心 · 刘国安'
    },
    {
      id: 'CCM-2026-05',
      ruleName: '重复绕行节点监控',
      flowCode: 'PURCHASE',
      threshold: '同一节点往返 ≥ 2 次',
      frequency: '每周',
      status: 'ENABLED',
      impactedCases: 132,
      lastTriggered: '2026-12-16 10:38',
      description: '识别询比价等节点反复退回补充的绕行案例，归集后纳入流程优化。',
      owner: '物资供应中心 · 孙立军'
    },
    {
      id: 'CCM-2026-06',
      ruleName: '费用标准超限监控',
      flowCode: 'EXPENSE',
      threshold: '单项费用超标准 ≥ 20%',
      frequency: '每日',
      status: 'ENABLED',
      impactedCases: 96,
      lastTriggered: '2026-12-19 14:52',
      description: '对照差旅与业务招待费用标准，监控超限报销并标注超限幅度。',
      owner: '财务管理部 · 周文静'
    },
    {
      id: 'CCM-2026-07',
      ruleName: '合同履约偏离监控',
      flowCode: 'CONTRACT',
      threshold: '履约节点晚于计划 ≥ 7 天',
      frequency: '每周',
      status: 'DISABLED',
      impactedCases: 48,
      lastTriggered: '2026-12-15 09:20',
      description: '对照合同计划履约节点，监控延期履约案例并提示责任部门跟进。',
      owner: '工程建设事业部 · 郑海涛'
    },
    {
      id: 'CCM-2026-08',
      ruleName: '付款三单匹配监控',
      flowCode: 'PAYMENT',
      threshold: '三单匹配不一致 ≥ 1 项',
      frequency: '实时',
      status: 'ENABLED',
      impactedCases: 63,
      lastTriggered: '2026-12-19 16:44',
      description: '核对采购订单、入库单与发票一致性，命中不匹配即拦截付款并提示。',
      owner: '资金结算中心 · 黄丽华'
    }
  ]);

  procCoreState.alerts = clone([
    {
      id: 'ALM-2026-01',
      time: '2026-12-19 09:42',
      ruleId: 'CCM-2026-01',
      ruleName: '未签先采顺序监控',
      flowCode: 'PURCHASE',
      impactCases: 178,
      status: 'PROCESSING',
      handler: '陈立业',
      summary: '采购到付款链路中验收早于合同审批，已抽取近 30 日案例清单待逐笔核实。'
    },
    {
      id: 'ALM-2026-02',
      time: '2026-12-19 17:10',
      ruleId: 'CCM-2026-02',
      ruleName: '报销退回率阈值监控',
      flowCode: 'EXPENSE',
      impactCases: 302,
      status: 'OPEN',
      handler: '王敏华',
      summary: '当日报销财务退回率 15.4%，超过 12% 阈值，待分析退回原因分布。'
    },
    {
      id: 'ALM-2026-03',
      time: '2026-12-19 15:26',
      ruleId: 'CCM-2026-03',
      ruleName: '审批超时滞留监控',
      flowCode: 'CONTRACT',
      impactCases: 137,
      status: 'PROCESSING',
      handler: '赵启明',
      summary: '合同会签环节 137 个案例停留超 120 分钟，已向会签部门发送催办通知。'
    },
    {
      id: 'ALM-2026-04',
      time: '2026-12-19 16:44',
      ruleId: 'CCM-2026-08',
      ruleName: '付款三单匹配监控',
      flowCode: 'PAYMENT',
      impactCases: 63,
      status: 'CLOSED',
      handler: '黄丽华',
      summary: '三单数量与金额不一致案例已逐笔核对，差异单据退回业务补充。'
    },
    {
      id: 'ALM-2026-05',
      time: '2026-12-18 11:08',
      ruleId: 'CCM-2026-06',
      ruleName: '费用标准超限监控',
      flowCode: 'EXPENSE',
      impactCases: 96,
      status: 'CLOSED',
      handler: '周文静',
      summary: '超限报销已补充说明并按权限审批，台账已归档备查。'
    },
    {
      id: 'ALM-2026-06',
      time: '2026-12-17 11:05',
      ruleId: 'CCM-2026-04',
      ruleName: '大额付款审批链监控',
      flowCode: 'PAYMENT',
      impactCases: 214,
      status: 'OPEN',
      handler: '刘国安',
      summary: '大额付款审批层级偏长案例待汇总，规则当前停用，恢复后再行检测。'
    },
    {
      id: 'ALM-2026-07',
      time: '2026-12-16 10:38',
      ruleId: 'CCM-2026-05',
      ruleName: '重复绕行节点监控',
      flowCode: 'PURCHASE',
      impactCases: 132,
      status: 'CLOSED',
      handler: '孙立军',
      summary: '询比价重复退回案例已纳入采购模板优化清单。'
    },
    {
      id: 'ALM-2026-08',
      time: '2026-12-15 09:20',
      ruleId: 'CCM-2026-07',
      ruleName: '合同履约偏离监控',
      flowCode: 'CONTRACT',
      impactCases: 48,
      status: 'OPEN',
      handler: '郑海涛',
      summary: '延期履约案例待核实责任与补救措施，规则暂未启用。'
    }
  ]);

  procCoreState.bots = clone([
    {
      id: 'RPA-2026-01',
      name: '采购发票核验机器人',
      business: '采购与付款',
      frequency: '每日 08:30',
      lastRun: '2026-12-19 08:30',
      successRate: 98.6,
      status: 'RUNNING',
      owner: '陈立业',
      org: '采购与招标管理部',
      logs: [
        { time: '2026-12-19 08:30', stage: '登录发票平台', status: '成功', message: '自动登录税务发票查验平台完成' },
        { time: '2026-12-19 08:31', stage: '批量取票', status: '成功', message: '拉取待核验发票 214 张' },
        { time: '2026-12-19 08:33', stage: '真伪查验', status: '成功', message: '查验通过 211 张，异常 3 张转人工' },
        { time: '2026-12-19 08:35', stage: '回写台账', status: '成功', message: '核验结果回写采购台账完成' }
      ]
    },
    {
      id: 'RPA-2026-02',
      name: '报销单据初审机器人',
      business: '费用报销',
      frequency: '每小时',
      lastRun: '2026-12-19 17:00',
      successRate: 96.2,
      status: 'RUNNING',
      owner: '王敏华',
      org: '财务管理部',
      logs: [
        { time: '2026-12-19 17:00', stage: '读取报销单', status: '成功', message: '读取待初审单据 168 笔' },
        { time: '2026-12-19 17:01', stage: '票据校验', status: '成功', message: '发票连号与抬头校验完成' },
        {
          time: '2026-12-19 17:02',
          stage: '标准比对',
          status: '失败',
          message: '8 笔费用标准比对未取到标准表，转人工复核'
        },
        { time: '2026-12-19 17:03', stage: '结果归档', status: '成功', message: '初审结果写入待办清单' }
      ]
    },
    {
      id: 'RPA-2026-03',
      name: '银企付款回单机器人',
      business: '资金结算',
      frequency: '每日 16:00',
      lastRun: '2026-12-19 16:00',
      successRate: 99.1,
      status: 'RUNNING',
      owner: '黄丽华',
      org: '资金结算中心',
      logs: [
        { time: '2026-12-19 16:00', stage: '登录银企平台', status: '成功', message: '银企直联会话建立完成' },
        { time: '2026-12-19 16:01', stage: '下载回单', status: '成功', message: '下载付款回单 142 份' },
        { time: '2026-12-19 16:03', stage: '匹配入账', status: '成功', message: '回单与付款单匹配入账完成' }
      ]
    },
    {
      id: 'RPA-2026-04',
      name: '合同要素抽取机器人',
      business: '合同管理',
      frequency: '每日 09:15',
      lastRun: '2026-12-19 09:15',
      successRate: 94.8,
      status: 'ERROR',
      owner: '赵启明',
      org: '法律合规部',
      logs: [
        { time: '2026-12-19 09:15', stage: '拉取合同文件', status: '成功', message: '拉取待归档合同 56 份' },
        { time: '2026-12-19 09:17', stage: '要素识别', status: '失败', message: '扫描件清晰度不足，3 份合同识别中断' },
        { time: '2026-12-19 09:18', stage: '异常退出', status: '失败', message: '机器人进入异常状态，待人工处理' }
      ]
    },
    {
      id: 'RPA-2026-05',
      name: '供应商主数据同步机器人',
      business: '采购与招标',
      frequency: '每周一 07:50',
      lastRun: '2026-12-15 07:50',
      successRate: 97.4,
      status: 'RUNNING',
      owner: '孙立军',
      org: '物资供应中心',
      logs: [
        { time: '2026-12-15 07:50', stage: '读取供应商档案', status: '成功', message: '读取供应商主数据 826 条' },
        { time: '2026-12-15 07:52', stage: '字段比对', status: '成功', message: '比对出变更记录 41 条' },
        { time: '2026-12-15 07:53', stage: '同步主数据', status: '成功', message: '变更记录同步至采购系统完成' }
      ]
    },
    {
      id: 'RPA-2026-06',
      name: '银行对账余额核对机器人',
      business: '资金结算',
      frequency: '每日 17:30',
      lastRun: '2026-12-18 17:30',
      successRate: 92.0,
      status: 'STOPPED',
      owner: '刘国安',
      org: '资金结算中心',
      logs: [
        { time: '2026-12-18 17:30', stage: '账户清单加载', status: '成功', message: '加载对账账户 18 个' },
        { time: '2026-12-18 17:31', stage: '余额下载', status: '跳过', message: '人工停用机器人，本次未执行核对' }
      ]
    },
    {
      id: 'RPA-2026-07',
      name: '差旅费票据归集机器人',
      business: '费用报销',
      frequency: '每日 12:20',
      lastRun: '2026-12-19 12:20',
      successRate: 95.9,
      status: 'RUNNING',
      owner: '周文静',
      org: '行政管理部',
      logs: [
        { time: '2026-12-19 12:20', stage: '归集邮件票据', status: '成功', message: '归集差旅票据邮件 93 封' },
        { time: '2026-12-19 12:22', stage: '票据命名', status: '成功', message: '按人员与行程命名归档完成' }
      ]
    },
    {
      id: 'RPA-2026-08',
      name: '工程进度款比对机器人',
      business: '工程结算',
      frequency: '每周三 10:00',
      lastRun: '2026-12-17 10:00',
      successRate: 93.5,
      status: 'RUNNING',
      owner: '郑海涛',
      org: '工程建设事业部',
      logs: [
        { time: '2026-12-17 10:00', stage: '读取进度报表', status: '成功', message: '读取工程进度报表 27 份' },
        { time: '2026-12-17 10:02', stage: '合同节点比对', status: '成功', message: '比对出进度偏差 6 项' },
        { time: '2026-12-17 10:04', stage: '生成比对表', status: '成功', message: '进度款比对表推送至结算专员' }
      ]
    }
  ]);

  procCoreState.flows = clone([
    {
      id: 'FLOW-2026-01',
      name: '采购到付款自动化编排',
      trigger: '定时 · 每日 08:30',
      stepCount: 6,
      lastRun: '2026-12-19 08:30',
      successRate: 97.8,
      status: 'ENABLED',
      owner: '陈立业',
      steps: [
        { name: '请购单归集', status: '成功', durationMin: 6, owner: '采购专员' },
        { name: '供应商询比价', status: '成功', durationMin: 12, owner: '采购专员' },
        { name: '合同要素核对', status: '成功', durationMin: 9, owner: '法务复核' },
        { name: '到货验收登记', status: '成功', durationMin: 7, owner: '库房管理员' },
        { name: '付款单生成', status: '成功', durationMin: 5, owner: '结算专员' },
        { name: '回单归档', status: '成功', durationMin: 4, owner: '结算专员' }
      ],
      executions: [
        { time: '2026-12-19 08:30', trigger: '定时', status: '成功', durationMin: 43, cases: 126 },
        { time: '2026-12-18 08:30', trigger: '定时', status: '部分成功', durationMin: 47, cases: 131 },
        { time: '2026-12-17 08:30', trigger: '定时', status: '成功', durationMin: 41, cases: 118 },
        { time: '2026-12-16 08:30', trigger: '定时', status: '成功', durationMin: 44, cases: 124 }
      ]
    },
    {
      id: 'FLOW-2026-02',
      name: '费用报销审核编排',
      trigger: '事件 · 报销单提交',
      stepCount: 5,
      lastRun: '2026-12-19 17:05',
      successRate: 95.1,
      status: 'ENABLED',
      owner: '王敏华',
      steps: [
        { name: '票据校验', status: '成功', durationMin: 4, owner: '财务初审' },
        { name: '费用标准比对', status: '失败', durationMin: 6, owner: '财务初审' },
        { name: '部门审批推送', status: '待执行', durationMin: 0, owner: '部门负责人' },
        { name: '财务复核', status: '待执行', durationMin: 0, owner: '财务复核' },
        { name: '支付指令生成', status: '待执行', durationMin: 0, owner: '结算专员' }
      ],
      executions: [
        { time: '2026-12-19 17:05', trigger: '事件', status: '部分成功', durationMin: 10, cases: 168 },
        { time: '2026-12-19 12:20', trigger: '事件', status: '成功', durationMin: 9, cases: 142 },
        { time: '2026-12-18 17:00', trigger: '事件', status: '成功', durationMin: 11, cases: 155 },
        { time: '2026-12-18 12:18', trigger: '事件', status: '失败', durationMin: 8, cases: 137 }
      ]
    },
    {
      id: 'FLOW-2026-03',
      name: '合同会签跟踪编排',
      trigger: '定时 · 每小时',
      stepCount: 4,
      lastRun: '2026-12-19 16:00',
      successRate: 96.6,
      status: 'ENABLED',
      owner: '赵启明',
      steps: [
        { name: '会签任务拉取', status: '成功', durationMin: 3, owner: '合同专员' },
        { name: '停留时长计算', status: '成功', durationMin: 2, owner: '合同专员' },
        { name: '超时催办推送', status: '成功', durationMin: 2, owner: '法务复核' },
        { name: '升级提醒登记', status: '成功', durationMin: 2, owner: '法务复核' }
      ],
      executions: [
        { time: '2026-12-19 16:00', trigger: '定时', status: '成功', durationMin: 9, cases: 86 },
        { time: '2026-12-19 15:00', trigger: '定时', status: '成功', durationMin: 8, cases: 91 },
        { time: '2026-12-19 14:00', trigger: '定时', status: '成功', durationMin: 9, cases: 79 }
      ]
    },
    {
      id: 'FLOW-2026-04',
      name: '付款三单匹配编排',
      trigger: '事件 · 付款申请提交',
      stepCount: 5,
      lastRun: '2026-12-19 16:40',
      successRate: 98.2,
      status: 'ENABLED',
      owner: '黄丽华',
      steps: [
        { name: '订单匹配', status: '成功', durationMin: 3, owner: '结算专员' },
        { name: '入库单匹配', status: '成功', durationMin: 3, owner: '结算专员' },
        { name: '发票匹配', status: '成功', durationMin: 4, owner: '结算专员' },
        { name: '差异标记', status: '成功', durationMin: 2, owner: '财务复核' },
        { name: '付款审批流转', status: '成功', durationMin: 6, owner: '结算专员' }
      ],
      executions: [
        { time: '2026-12-19 16:40', trigger: '事件', status: '成功', durationMin: 18, cases: 153 },
        { time: '2026-12-19 11:30', trigger: '事件', status: '成功', durationMin: 17, cases: 148 },
        { time: '2026-12-18 16:20', trigger: '事件', status: '部分成功', durationMin: 19, cases: 161 }
      ]
    },
    {
      id: 'FLOW-2026-05',
      name: '工程进度款结算编排',
      trigger: '手动 · 结算专员发起',
      stepCount: 4,
      lastRun: '2026-12-17 10:05',
      successRate: 93.9,
      status: 'DISABLED',
      owner: '郑海涛',
      steps: [
        { name: '进度报表读取', status: '成功', durationMin: 5, owner: '结算专员' },
        { name: '合同节点比对', status: '成功', durationMin: 6, owner: '造价复核' },
        { name: '偏差清单生成', status: '成功', durationMin: 3, owner: '造价复核' },
        { name: '结算单推送', status: '待执行', durationMin: 0, owner: '结算专员' }
      ],
      executions: [
        { time: '2026-12-17 10:05', trigger: '手动', status: '部分成功', durationMin: 14, cases: 27 },
        { time: '2026-12-10 10:00', trigger: '手动', status: '成功', durationMin: 13, cases: 25 }
      ]
    },
    {
      id: 'FLOW-2026-06',
      name: '供应商主数据同步编排',
      trigger: '定时 · 每周一 07:50',
      stepCount: 3,
      lastRun: '2026-12-15 07:53',
      successRate: 97.4,
      status: 'ENABLED',
      owner: '孙立军',
      steps: [
        { name: '档案读取', status: '成功', durationMin: 4, owner: '采购专员' },
        { name: '字段比对', status: '成功', durationMin: 3, owner: '采购专员' },
        { name: '主数据写入', status: '成功', durationMin: 3, owner: '主数据管理员' }
      ],
      executions: [
        { time: '2026-12-15 07:53', trigger: '定时', status: '成功', durationMin: 10, cases: 826 },
        { time: '2026-12-08 07:51', trigger: '定时', status: '成功', durationMin: 11, cases: 814 }
      ]
    },
    {
      id: 'FLOW-2026-07',
      name: '借款冲抵报销编排',
      trigger: '事件 · 报销单关联借款',
      stepCount: 4,
      lastRun: '2026-12-18 15:40',
      successRate: 94.3,
      status: 'ENABLED',
      owner: '周文静',
      steps: [
        { name: '借款单匹配', status: '成功', durationMin: 3, owner: '财务初审' },
        { name: '冲抵金额计算', status: '成功', durationMin: 2, owner: '财务初审' },
        { name: '余额退还登记', status: '待执行', durationMin: 0, owner: '结算专员' },
        { name: '凭证核销', status: '待执行', durationMin: 0, owner: '结算专员' }
      ],
      executions: [
        { time: '2026-12-18 15:40', trigger: '事件', status: '部分成功', durationMin: 5, cases: 188 },
        { time: '2026-12-17 15:32', trigger: '事件', status: '成功', durationMin: 5, cases: 176 }
      ]
    },
    {
      id: 'FLOW-2026-08',
      name: '合同到期预警编排',
      trigger: '定时 · 每日 09:00',
      stepCount: 3,
      lastRun: '2026-12-19 09:00',
      successRate: 98.9,
      status: 'DISABLED',
      owner: '郑海涛',
      steps: [
        { name: '到期合同扫描', status: '成功', durationMin: 3, owner: '合同专员' },
        { name: '续期提醒生成', status: '成功', durationMin: 2, owner: '合同专员' },
        { name: '责任人推送', status: '待执行', durationMin: 0, owner: '法务复核' }
      ],
      executions: [
        { time: '2026-12-19 09:00', trigger: '定时', status: '成功', durationMin: 5, cases: 64 },
        { time: '2026-12-18 09:00', trigger: '定时', status: '成功', durationMin: 5, cases: 61 }
      ]
    }
  ]);
}

resetProcCoreDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function today(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

// ---------------- 流程挖掘 ----------------

export function miningFlowOptions(): FlowOption[] {
  return FLOW_OPTIONS;
}

export function miningNodes(flowCode: FlowCode): ProcNode[] {
  return NODE_SEED[flowCode] || [];
}

export function miningVariantList(query: MiningQuery = {}): ProcVariant[] {
  const text = kw(query.keyword);
  return procCoreState.variants.filter(v => {
    if (query.flowCode && v.flowCode !== query.flowCode) return false;
    if (query.org && v.ownerOrg !== query.org) return false;
    if (query.startDate && v.eventDate < query.startDate) return false;
    if (query.endDate && v.eventDate > query.endDate) return false;
    if (text && !v.variantName.toLowerCase().includes(text) && !v.ownerOrg.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function miningVariantDetail(id: string): ProcVariant {
  const v = procCoreState.variants.find(x => x.id === id);
  if (!v) throw new Error('AUDIT-PROC-404 流程变体不存在');
  return { ...v };
}

export function miningDeviationList(flowCode?: string | null): ProcDeviation[] {
  return procCoreState.deviations.filter(d => !flowCode || d.flowCode === flowCode);
}

// ---------------- CCM 规则与告警 ----------------

export function ccmRuleList(query: CcmRuleQuery = {}): CcmRule[] {
  const text = kw(query.keyword);
  return procCoreState.rules.filter(r => {
    if (query.status && r.status !== query.status) return false;
    if (query.flowCode && r.flowCode !== query.flowCode) return false;
    if (text && !r.ruleName.toLowerCase().includes(text) && !r.owner.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function ccmAlertList(query: CcmAlertQuery = {}): CcmAlert[] {
  const text = kw(query.keyword);
  return procCoreState.alerts.filter(a => {
    if (query.status && a.status !== query.status) return false;
    if (query.flowCode && a.flowCode !== query.flowCode) return false;
    if (text && !a.ruleName.toLowerCase().includes(text) && !a.summary.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function ccmToggleRule(id: string, status: CcmStatus): void {
  const rule = procCoreState.rules.find(r => r.id === id);
  if (!rule) throw new Error('AUDIT-PROC-404 监控规则不存在');
  rule.status = status;
}

export function ccmRunCheck(): { checked: number; hit: number; time: string } {
  const enabled = procCoreState.rules.filter(r => r.status === 'ENABLED');
  const hit = enabled.filter(r => r.impactedCases > 0).length;
  const time = today();
  enabled.forEach(r => {
    if (r.impactedCases > 0) {
      const existing = procCoreState.alerts.find(a => a.ruleId === r.id);
      if (existing) existing.time = time;
    }
  });
  return { checked: enabled.length, hit, time };
}

// ---------------- RPA 机器人 ----------------

export function rpaList(query: RpaQuery = {}): RpaBot[] {
  const text = kw(query.keyword);
  return procCoreState.bots.filter(b => {
    if (query.status && b.status !== query.status) return false;
    if (query.business && b.business !== query.business) return false;
    if (text && !b.name.toLowerCase().includes(text) && !b.org.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function rpaGet(id: string): RpaBot {
  const bot = procCoreState.bots.find(b => b.id === id);
  if (!bot) throw new Error('AUDIT-PROC-404 机器人不存在');
  return { ...bot, logs: [...bot.logs] };
}

export interface RpaCreateCmd {
  name: string;
  business: string;
  frequency: string;
  owner: string;
  org: string;
}

export function rpaCreate(cmd: RpaCreateCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUDIT-PROC-400 机器人名称不能为空');
  if (!cmd.business) throw new Error('AUDIT-PROC-400 请选择所属业务');
  const seq = procCoreState.bots.length + 1;
  const id = `RPA-2026-${String(seq).padStart(2, '0')}`;
  const bot: RpaBot = {
    id,
    name,
    business: cmd.business,
    frequency: cmd.frequency || '手动触发',
    lastRun: '—',
    successRate: 100,
    status: 'STOPPED',
    owner: cmd.owner || '未指定',
    org: cmd.org || '未指定部门',
    logs: [
      {
        time: dayjs().format('YYYY-MM-DD HH:mm'),
        stage: '建档',
        status: '跳过',
        message: '机器人已建档，待配置脚本与运行计划'
      }
    ]
  };
  procCoreState.bots.push(bot);
  return id;
}

export function rpaRun(id: string): void {
  const bot = procCoreState.bots.find(b => b.id === id);
  if (!bot) throw new Error('AUDIT-PROC-404 机器人不存在');
  if (bot.status === 'ERROR') throw new Error('AUDIT-PROC-409 机器人处于异常状态，请先排除故障再运行');
  bot.lastRun = dayjs().format('YYYY-MM-DD HH:mm');
  bot.logs = [
    ...bot.logs,
    {
      time: dayjs().format('YYYY-MM-DD HH:mm'),
      stage: '手动触发',
      status: '成功',
      message: '手动触发执行完成，结果已回写台账'
    }
  ];
  bot.status = 'RUNNING';
}

// ---------------- 编排流程 ----------------

export function orchList(query: OrchQuery = {}): OrchFlow[] {
  const text = kw(query.keyword);
  return procCoreState.flows.filter(f => {
    if (query.status && f.status !== query.status) return false;
    if (text && !f.name.toLowerCase().includes(text) && !f.owner.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function orchGet(id: string): OrchFlow {
  const flow = procCoreState.flows.find(f => f.id === id);
  if (!flow) throw new Error('AUDIT-PROC-404 编排流程不存在');
  return { ...flow, steps: [...flow.steps], executions: [...flow.executions] };
}

export function orchRun(id: string): void {
  const flow = procCoreState.flows.find(f => f.id === id);
  if (!flow) throw new Error('AUDIT-PROC-404 编排流程不存在');
  if (flow.status !== 'ENABLED') throw new Error('AUDIT-PROC-409 流程已停用，启用后再执行');
  flow.lastRun = dayjs().format('YYYY-MM-DD HH:mm');
  flow.executions = [
    { time: flow.lastRun, trigger: '手动', status: '成功', durationMin: flow.stepCount * 4, cases: 12 },
    ...flow.executions
  ];
}

export function orchToggle(id: string, status: OrchStatus): void {
  const flow = procCoreState.flows.find(f => f.id === id);
  if (!flow) throw new Error('AUDIT-PROC-404 编排流程不存在');
  flow.status = status;
}
