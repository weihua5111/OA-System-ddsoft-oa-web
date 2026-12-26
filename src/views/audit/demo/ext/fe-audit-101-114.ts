/**
 * 20261226：FE-AUDIT-101..106 内控审计新增页面演示数据模块（仅前端演示态，不接后端）。
 * 覆盖：
 *  FE-AUDIT-101 ERM 风险应对方案（应对方案 + 行动项 + 整改联动）
 *  FE-AUDIT-102 合同风险感知（合同解析台账 + 条款比对 + 风险条款清单）
 *  FE-AUDIT-103 风险瞭望台（多源信号流 + 阈值看板）
 *  FE-AUDIT-104 供应商十问画像（10 问评分卡 + 画像概览，FE-W32-03）
 *  FE-AUDIT-105 战略联动地图（战略—风险—审计项目映射，FE-W35-01）
 *  FE-AUDIT-106 滚动预测引擎（多期滚动预测 + 偏差分析，FE-W35-01 / BE-W35-02）
 * 口径：超大型中央企业集团（演示主体“华澜能源集团有限公司”，虚构），金额单位万元，
 * 日期为 2026 年演示口径；跨模块引用既有演示编号 ERM-APP-* / WARN-IND-* / OBJ-2026-* /
 * PRJ-2026-* / ISS-2026-*，保持交叉引用一致。
 */

// ============================ FE-AUDIT-101 ERM 风险应对方案 ============================

export type ResponseStrategy = 'AVOID' | 'REDUCE' | 'TRANSFER' | 'ACCEPT';
export type PlanStatus = 'DRAFT' | 'APPROVED' | 'EXECUTING' | 'MONITORING' | 'CLOSED';
export type PlanPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type ActionStatus = 'TODO' | 'DOING' | 'DONE' | 'OVERDUE';

export interface ResponseAction {
  id: string;
  content: string;
  ownerOrg: string;
  ownerName: string;
  dueAt: string;
  status: ActionStatus;
  progress: number;
}

export interface RemediationLink {
  issueCode: string;
  title: string;
  status: string;
  progress: number;
}

export interface ResponsePlan {
  id: string;
  code: string;
  riskCode: string;
  riskName: string;
  category: string;
  appetiteCode: string;
  strategy: ResponseStrategy;
  ownerOrg: string;
  ownerName: string;
  priority: PlanPriority;
  status: PlanStatus;
  target: string;
  budgetWan: number;
  progress: number;
  startAt: string;
  dueAt: string;
  residualLevel: string;
  kpi: string;
  actions: ResponseAction[];
  links: RemediationLink[];
}

export const RESPONSE_STRATEGY_MAP: Record<ResponseStrategy, string> = {
  AVOID: '风险规避',
  REDUCE: '风险降低',
  TRANSFER: '风险转移',
  ACCEPT: '风险承担'
};

export const RESPONSE_STRATEGY_OPTIONS = Object.entries(RESPONSE_STRATEGY_MAP).map(([value, label]) => ({
  label,
  value
}));

export const PLAN_STATUS_MAP: Record<PlanStatus, string> = {
  DRAFT: '草稿',
  APPROVED: '已审批',
  EXECUTING: '执行中',
  MONITORING: '监控中',
  CLOSED: '已闭环'
};

export const PLAN_STATUS_OPTIONS = Object.entries(PLAN_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const PLAN_PRIORITY_MAP: Record<PlanPriority, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};

export const ACTION_STATUS_MAP: Record<ActionStatus, string> = {
  TODO: '未开始',
  DOING: '进行中',
  DONE: '已完成',
  OVERDUE: '已逾期'
};

export const responsePlans: ResponsePlan[] = [
  {
    id: 'rsp-001',
    code: 'RSP-2026-001',
    riskCode: 'RISK-FIN-FX-01',
    riskName: '人民币汇率大幅波动导致外币净敞口汇兑损失超容忍度',
    category: '财务风险 · 汇率风险',
    appetiteCode: 'ERM-APP-001',
    strategy: 'TRANSFER',
    ownerOrg: '集团财务部（资金中心）',
    ownerName: '周明远',
    priority: 'HIGH',
    status: 'MONITORING',
    target: '年度汇兑损失率控制在利润总额 3% 以内，外币净敞口套保覆盖率不低于 70%',
    budgetWan: 1800,
    progress: 72,
    startAt: '2026-01-15',
    dueAt: '2026-12-20',
    residualLevel: '中',
    kpi: '套保覆盖率 78%；汇兑损失率 1.8%（截至 11 月）',
    actions: [
      { id: 'rsp-001-a1', content: '修订《外币资金敞口管理办法》，按月编制敞口报告并报送风控委', ownerOrg: '集团财务部', ownerName: '周明远', dueAt: '2026-03-31', status: 'DONE', progress: 100 },
      { id: 'rsp-001-a2', content: '与 6 家政策性银行及商业银行签署远期结售汇与外汇期权额度协议', ownerOrg: '资金中心', ownerName: '吴岚', dueAt: '2026-06-30', status: 'DONE', progress: 100 },
      { id: 'rsp-001-a3', content: '建立汇率压力测试模型，覆盖人民币 ±5%、±8% 情景并季度演练', ownerOrg: '风险管理部', ownerName: '郑柏舟', dueAt: '2026-09-30', status: 'DOING', progress: 65 },
      { id: 'rsp-001-a4', content: '四季度对境外子公司外币负债进行自然对冲结构优化', ownerOrg: '集团财务部', ownerName: '周明远', dueAt: '2026-12-15', status: 'DOING', progress: 40 }
    ],
    links: [
      { issueCode: 'ISS-2026-03', title: '部分境外子公司套保审批流程未嵌入资金系统，存在事后补录', status: '整改中', progress: 70 },
      { issueCode: 'ISS-2026-09', title: '汇率风险压力测试情景参数更新不及时', status: '待验收', progress: 90 }
    ]
  },
  {
    id: 'rsp-002',
    code: 'RSP-2026-002',
    riskCode: 'RISK-FIN-CR-02',
    riskName: '下游炼化与贸易客户应收账款逾期上升、单一客户敞口集中',
    category: '财务风险 · 信用风险',
    appetiteCode: 'ERM-APP-002',
    strategy: 'REDUCE',
    ownerOrg: '集团财务公司 · 信用管理部',
    ownerName: '沈静宜',
    priority: 'HIGH',
    status: 'EXECUTING',
    target: '单一客户应收敞口不超过净资产 5%，逾期 90 天以上占比压降至 8% 以内',
    budgetWan: 650,
    progress: 58,
    startAt: '2026-02-10',
    dueAt: '2026-12-31',
    residualLevel: '中高',
    kpi: '逾期 90 天以上占比由 11.4% 降至 9.1%；前十大客户敞口占比 41%',
    actions: [
      { id: 'rsp-002-a1', content: '完成 128 家重点客户信用评级重检，授信额度与评级挂钩', ownerOrg: '信用管理部', ownerName: '沈静宜', dueAt: '2026-05-31', status: 'DONE', progress: 100 },
      { id: 'rsp-002-a2', content: '对逾期 90 天以上 23 户客户成立专项催收小组，逐户制定还款计划', ownerOrg: '销售公司', ownerName: '高建军', dueAt: '2026-10-31', status: 'DOING', progress: 60 },
      { id: 'rsp-002-a3', content: '上线应收账款保理与信用保险组合，覆盖重点客户敞口 30 亿元', ownerOrg: '财务公司', ownerName: '许文博', dueAt: '2026-12-20', status: 'DOING', progress: 45 },
      { id: 'rsp-002-a4', content: '将客户信用风险指标纳入销售负责人绩效考核（权重 15%）', ownerOrg: '人力资源部', ownerName: '林佩珊', dueAt: '2026-12-31', status: 'TODO', progress: 0 }
    ],
    links: [
      { issueCode: 'ISS-2026-01', title: '华东销售公司应收账款账龄迁徙监控缺失，逾期预警滞后 2 个月', status: '整改中', progress: 65 },
      { issueCode: 'ISS-2026-06', title: '部分客户授信审批未核验最新征信与涉诉信息', status: '待验收', progress: 85 }
    ]
  },
  {
    id: 'rsp-003',
    code: 'RSP-2026-003',
    riskCode: 'RISK-OPS-SC-03',
    riskName: '关键原材料（原油、催化剂、芯片模组）单一供应商集中与断供风险',
    category: '运营风险 · 供应链风险',
    appetiteCode: 'ERM-APP-003',
    strategy: 'REDUCE',
    ownerOrg: '集团供应链管理部',
    ownerName: '罗敬之',
    priority: 'HIGH',
    status: 'EXECUTING',
    target: '关键物料单一供应商采购占比降至 40% 以下，核心物料双供应商覆盖率 100%',
    budgetWan: 3200,
    progress: 64,
    startAt: '2026-01-20',
    dueAt: '2026-11-30',
    residualLevel: '中',
    kpi: '32 项关键物料中 27 项完成双源认证；单一供应商占比降至 36.8%',
    actions: [
      { id: 'rsp-003-a1', content: '建立关键物料分级目录（A/B/C 类 186 项）并完成供应风险画像', ownerOrg: '供应链管理部', ownerName: '罗敬之', dueAt: '2026-04-30', status: 'DONE', progress: 100 },
      { id: 'rsp-003-a2', content: '完成催化剂、芯片模组 11 家备选供应商现场审厂与样品验证', ownerOrg: '采购中心', ownerName: '唐晓棠', dueAt: '2026-09-30', status: 'DOING', progress: 70 },
      { id: 'rsp-003-a3', content: '对原油长协资源进行多通道布局，新增 2 条沿海港口接卸通道', ownerOrg: '物资采购中心', ownerName: '冯国栋', dueAt: '2026-11-30', status: 'DOING', progress: 55 },
      { id: 'rsp-003-a4', content: '建设供应链控制塔，接入物流、库存、供应商产能 12 类信号', ownerOrg: '数字化部', ownerName: '白若曦', dueAt: '2027-01-31', status: 'TODO', progress: 10 }
    ],
    links: [
      { issueCode: 'ISS-2026-04', title: '催化剂采购未按制度执行备选供应商份额分配', status: '整改中', progress: 75 }
    ]
  },
  {
    id: 'rsp-004',
    code: 'RSP-2026-004',
    riskCode: 'RISK-MKT-PR-04',
    riskName: '国际油价与化工品价格剧烈波动导致库存跌价与毛利挤压',
    category: '市场风险 · 价格风险',
    appetiteCode: 'ERM-APP-004',
    strategy: 'TRANSFER',
    ownerOrg: '集团经营管理部 · 套保办',
    ownerName: '韩泽楷',
    priority: 'MEDIUM',
    status: 'MONITORING',
    target: '季度库存敞口套保比例不低于 60%，库存跌价准备计提充分率 100%',
    budgetWan: 900,
    progress: 80,
    startAt: '2026-02-01',
    dueAt: '2026-12-31',
    residualLevel: '低',
    kpi: '套保比例 66%；三季度计提存货跌价准备 4.2 亿元，同比少计提 1.1 亿元',
    actions: [
      { id: 'rsp-004-a1', content: '完善套保会计核算与套期有效性评估底稿', ownerOrg: '集团财务部', ownerName: '周明远', dueAt: '2026-05-31', status: 'DONE', progress: 100 },
      { id: 'rsp-004-a2', content: '建立原油—成品油裂解价差动态对冲模型并按周调仓', ownerOrg: '套保办', ownerName: '韩泽楷', dueAt: '2026-08-31', status: 'DONE', progress: 100 },
      { id: 'rsp-004-a3', content: '四季度对 38 万吨成品油库存开展分批套保', ownerOrg: '销售公司', ownerName: '高建军', dueAt: '2026-12-25', status: 'DOING', progress: 72 }
    ],
    links: [
      { issueCode: 'ISS-2026-08', title: '部分套保交易文档与实物敞口匹配关系留存不完整', status: '待验收', progress: 92 }
    ]
  },
  {
    id: 'rsp-005',
    code: 'RSP-2026-005',
    riskCode: 'RISK-LAW-CT-05',
    riskName: '重大工程与采购合同条款缺陷引发违约责任与诉讼败诉',
    category: '法律合规风险 · 合同风险',
    appetiteCode: 'ERM-APP-005',
    strategy: 'REDUCE',
    ownerOrg: '集团法律合规部',
    ownerName: '秦慕云',
    priority: 'HIGH',
    status: 'EXECUTING',
    target: '重大合同法律审查率 100%，标准合同模板覆盖率 90% 以上，重大诉讼胜诉率不低于 75%',
    budgetWan: 420,
    progress: 52,
    startAt: '2026-03-01',
    dueAt: '2026-12-31',
    residualLevel: '中',
    kpi: '审查重大合同 486 份，拦截高风险条款 37 项；合同模板覆盖率 81%',
    actions: [
      { id: 'rsp-005-a1', content: '发布工程建设、物资采购、销售贸易三类 12 套标准合同模板', ownerOrg: '法律合规部', ownerName: '秦慕云', dueAt: '2026-06-30', status: 'DONE', progress: 100 },
      { id: 'rsp-005-a2', content: '合同智能审查系统上线，接入条款比对与风险库（对应 FE-AUDIT-102）', ownerOrg: '数字化部', ownerName: '白若曦', dueAt: '2026-11-30', status: 'DOING', progress: 55 },
      { id: 'rsp-005-a3', content: '对 2024 年以来 1,240 份未结合同开展履约风险回头看', ownerOrg: '法律合规部', ownerName: '秦慕云', dueAt: '2026-12-31', status: 'DOING', progress: 48 },
      { id: 'rsp-005-a4', content: '组织采购与项目管理人员合同风险培训 8 场、覆盖 2,600 人次', ownerOrg: '培训中心', ownerName: '林佩珊', dueAt: '2026-12-20', status: 'TODO', progress: 20 }
    ],
    links: [
      { issueCode: 'ISS-2026-02', title: '某 EPC 项目违约责任上限条款缺失，存在超额赔偿敞口', status: '整改中', progress: 80 },
      { issueCode: 'ISS-2026-07', title: '合同变更签证未按权限审批，结算资料不完整', status: '整改中', progress: 58 }
    ]
  },
  {
    id: 'rsp-006',
    code: 'RSP-2026-006',
    riskCode: 'RISK-OPS-SAFE-06',
    riskName: '炼化装置与长输管道安全生产事故及环保合规处罚风险',
    category: '运营风险 · 安全环保',
    appetiteCode: 'ERM-APP-006',
    strategy: 'REDUCE',
    ownerOrg: '集团安全环保监察部',
    ownerName: '雷振邦',
    priority: 'HIGH',
    status: 'EXECUTING',
    target: '杜绝较大及以上安全环保事故，隐患整改率 100%，重大环保处罚零发生',
    budgetWan: 8600,
    progress: 69,
    startAt: '2026-01-08',
    dueAt: '2026-12-31',
    residualLevel: '中',
    kpi: '排查隐患 4,326 项、整改率 96.4%；安全培训覆盖率 100%',
    actions: [
      { id: 'rsp-006-a1', content: '完成 12 套在役炼化装置 HAZOP 分析与 SIL 等级复核', ownerOrg: '安全环保监察部', ownerName: '雷振邦', dueAt: '2026-05-31', status: 'DONE', progress: 100 },
      { id: 'rsp-006-a2', content: '长输管道 3,860 公里高后果区加装光纤预警与视频监控', ownerOrg: '管道公司', ownerName: '马长河', dueAt: '2026-11-30', status: 'DOING', progress: 74 },
      { id: 'rsp-006-a3', content: '建成集团级安全生产风险监测预警平台并接入 28 家二级单位', ownerOrg: '数字化部', ownerName: '白若曦', dueAt: '2026-12-20', status: 'DOING', progress: 68 },
      { id: 'rsp-006-a4', content: '开展冬季防寒防冻与重大危险源专项督查 4 轮', ownerOrg: '安全环保监察部', ownerName: '雷振邦', dueAt: '2026-12-28', status: 'TODO', progress: 0 }
    ],
    links: [
      { issueCode: 'ISS-2026-05', title: '华东炼化部分可燃气体探测器校准超期', status: '已销号', progress: 100 },
      { issueCode: 'ISS-2026-10', title: '管道占压段加密巡线频次不足，应急物资台账不符', status: '整改中', progress: 62 }
    ]
  },
  {
    id: 'rsp-007',
    code: 'RSP-2026-007',
    riskCode: 'RISK-STR-IT-07',
    riskName: '核心业务系统集中化迁移与数据安全合规风险',
    category: '战略风险 · 数字化转型',
    appetiteCode: 'ERM-APP-007',
    strategy: 'REDUCE',
    ownerOrg: '集团数字化部 · 信息安全中心',
    ownerName: '白若曦',
    priority: 'MEDIUM',
    status: 'APPROVED',
    target: 'ERP 与财务共享系统平滑迁移，核心系统可用性 99.99%，等保三级测评全部通过',
    budgetWan: 12400,
    progress: 35,
    startAt: '2026-06-01',
    dueAt: '2027-06-30',
    residualLevel: '中高',
    kpi: '已完成 3 家试点单位切换，数据迁移校验准确率 99.98%',
    actions: [
      { id: 'rsp-007-a1', content: '完成 18 套核心系统资产梳理与分级分类', ownerOrg: '信息安全中心', ownerName: '宋知衡', dueAt: '2026-08-31', status: 'DONE', progress: 100 },
      { id: 'rsp-007-a2', content: '制定迁移回退预案并完成 2 次全链路演练', ownerOrg: '数字化部', ownerName: '白若曦', dueAt: '2026-11-30', status: 'DOING', progress: 60 },
      { id: 'rsp-007-a3', content: '数据分类分级与脱敏平台上线，完成 12 个核心库整改', ownerOrg: '信息安全中心', ownerName: '宋知衡', dueAt: '2027-03-31', status: 'TODO', progress: 15 }
    ],
    links: [
      { issueCode: 'ISS-2026-08', title: '个别系统特权账号共享、操作日志留存不足 6 个月', status: '整改中', progress: 55 }
    ]
  },
  {
    id: 'rsp-008',
    code: 'RSP-2026-008',
    riskCode: 'RISK-COMP-ESG-08',
    riskName: '双碳目标下碳排放配额缺口与 ESG 信息披露合规风险',
    category: '合规风险 · 绿色低碳',
    appetiteCode: 'ERM-APP-008',
    strategy: 'ACCEPT',
    ownerOrg: '集团战略规划部 · 双碳办',
    ownerName: '苏映雪',
    priority: 'MEDIUM',
    status: 'DRAFT',
    target: '完成 2026 年度碳盘查与配额履约，ESG 报告通过第三方鉴证，披露口径零重大差错',
    budgetWan: 1500,
    progress: 15,
    startAt: '2026-10-15',
    dueAt: '2027-04-30',
    residualLevel: '中',
    kpi: '12 家重点排放单位完成碳核查初审；配额缺口测算 186 万吨',
    actions: [
      { id: 'rsp-008-a1', content: '建立集团碳排放数据台账，统一范围一/二/三核算口径', ownerOrg: '双碳办', ownerName: '苏映雪', dueAt: '2027-01-31', status: 'DOING', progress: 30 },
      { id: 'rsp-008-a2', content: '启动 CCER 与绿电采购组合方案论证，对冲配额缺口', ownerOrg: '战略规划部', ownerName: '苏映雪', dueAt: '2027-03-31', status: 'TODO', progress: 0 },
      { id: 'rsp-008-a3', content: 'ESG 报告关键指标第三方鉴证与披露合规复核', ownerOrg: '董事会办公室', ownerName: '顾婉清', dueAt: '2027-04-20', status: 'TODO', progress: 0 }
    ],
    links: []
  }
];

// ============================ FE-AUDIT-102 合同风险感知 ============================

export type ContractParseStatus = 'PARSED' | 'PARSING' | 'FAILED';
export type ContractRiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type ContractStatus = 'REVIEW' | 'SIGNED' | 'PERFORMING' | 'ARCHIVED';
export type ClauseDeviation = 'HIGH' | 'LOW' | 'MISSING' | 'CONSISTENT';

export interface ContractRecord {
  id: string;
  code: string;
  name: string;
  party: string;
  category: string;
  amountWan: number;
  signDate: string;
  expireDate: string;
  dept: string;
  ownerName: string;
  parseStatus: ContractParseStatus;
  riskLevel: ContractRiskLevel;
  score: number;
  clauseCount: number;
  riskClauseCount: number;
  status: ContractStatus;
}

export interface ContractClause {
  id: string;
  contractCode: string;
  clauseType: string;
  title: string;
  original: string;
  standard: string;
  deviation: ClauseDeviation;
  riskLevel: ContractRiskLevel;
  suggestion: string;
}

export const CONTRACT_PARSE_STATUS_MAP: Record<ContractParseStatus, string> = {
  PARSED: '已解析',
  PARSING: '解析中',
  FAILED: '解析失败'
};

export const CONTRACT_STATUS_MAP: Record<ContractStatus, string> = {
  REVIEW: '审查中',
  SIGNED: '已签署',
  PERFORMING: '履行中',
  ARCHIVED: '已归档'
};

export const CLAUSE_DEVIATION_MAP: Record<ClauseDeviation, string> = {
  HIGH: '高于标准（不利）',
  LOW: '低于标准（有利）',
  MISSING: '条款缺失',
  CONSISTENT: '与模板一致'
};

export const contractRecords: ContractRecord[] = [
  { id: 'ct-001', code: 'HT-2026-0118', name: '华东炼化一体化项目 EPC 总承包合同', party: '中衡建设工程集团有限公司', category: '工程建设', amountWan: 486000, signDate: '2026-03-18', expireDate: '2028-09-30', dept: '工程建设部', ownerName: '马长河', parseStatus: 'PARSED', riskLevel: 'HIGH', score: 78, clauseCount: 186, riskClauseCount: 11, status: 'PERFORMING' },
  { id: 'ct-002', code: 'HT-2026-0142', name: '2026 年度原油长协采购合同（中东品种）', party: '海湾能源贸易有限公司（境外）', category: '物资采购', amountWan: 1250000, signDate: '2026-01-22', expireDate: '2026-12-31', dept: '物资采购中心', ownerName: '冯国栋', parseStatus: 'PARSED', riskLevel: 'MEDIUM', score: 64, clauseCount: 94, riskClauseCount: 6, status: 'PERFORMING' },
  { id: 'ct-003', code: 'HT-2026-0207', name: '华北电力装置催化剂年度框架采购合同', party: '华澜催化材料科技股份有限公司', category: '物资采购', amountWan: 38600, signDate: '2026-04-09', expireDate: '2027-04-08', dept: '采购中心', ownerName: '唐晓棠', parseStatus: 'PARSED', riskLevel: 'LOW', score: 32, clauseCount: 68, riskClauseCount: 2, status: 'PERFORMING' },
  { id: 'ct-004', code: 'HT-2026-0256', name: '华南区域成品油销售年度总经销协议', party: '南粤石化销售有限公司', category: '销售贸易', amountWan: 214000, signDate: '2026-05-16', expireDate: '2027-05-15', dept: '销售公司', ownerName: '高建军', parseStatus: 'PARSED', riskLevel: 'MEDIUM', score: 58, clauseCount: 72, riskClauseCount: 5, status: 'PERFORMING' },
  { id: 'ct-005', code: 'HT-2026-0301', name: '集团流动资金借款合同（银团贷款）', party: '中国工商银行华澜分行等 6 家银团', category: '借款融资', amountWan: 500000, signDate: '2026-06-28', expireDate: '2029-06-27', dept: '集团财务部', ownerName: '周明远', parseStatus: 'PARSED', riskLevel: 'MEDIUM', score: 55, clauseCount: 128, riskClauseCount: 4, status: 'PERFORMING' },
  { id: 'ct-006', code: 'HT-2026-0338', name: 'ERP 系统升级与财务共享实施服务合同', party: '云启数字技术股份有限公司', category: '技术服务', amountWan: 26800, signDate: '2026-07-12', expireDate: '2027-12-31', dept: '数字化部', ownerName: '白若曦', parseStatus: 'PARSED', riskLevel: 'HIGH', score: 74, clauseCount: 86, riskClauseCount: 8, status: 'PERFORMING' },
  { id: 'ct-007', code: 'HT-2026-0372', name: '长输管道光纤预警系统建设合同', party: '天工智联安防科技有限公司', category: '工程建设', amountWan: 12400, signDate: '2026-08-05', expireDate: '2027-03-31', dept: '管道公司', ownerName: '马长河', parseStatus: 'PARSED', riskLevel: 'LOW', score: 38, clauseCount: 54, riskClauseCount: 3, status: 'PERFORMING' },
  { id: 'ct-008', code: 'HT-2026-0409', name: '境外项目技术许可与保密协议（东南亚炼化）', party: 'Pacific Process Licensing Pte. Ltd.', category: '技术服务', amountWan: 8600, signDate: '2026-09-19', expireDate: '2031-09-18', dept: '国际事业部', ownerName: '黎可欣', parseStatus: 'PARSED', riskLevel: 'HIGH', score: 81, clauseCount: 47, riskClauseCount: 7, status: 'REVIEW' },
  { id: 'ct-009', code: 'HT-2026-0441', name: '办公园区物业服务外包框架合同', party: '宸宇物业服务集团有限公司', category: '服务采购', amountWan: 5200, signDate: '2026-10-11', expireDate: '2029-10-10', dept: '行政保障部', ownerName: '孟凡秋', parseStatus: 'PARSED', riskLevel: 'LOW', score: 26, clauseCount: 41, riskClauseCount: 1, status: 'SIGNED' },
  { id: 'ct-010', code: 'HT-2026-0466', name: '煤炭年度采购合同（晋北动力煤）', party: '晋能恒远煤炭运销有限公司', category: '物资采购', amountWan: 96500, signDate: '2026-11-02', expireDate: '2027-11-01', dept: '物资采购中心', ownerName: '冯国栋', parseStatus: 'PARSING', riskLevel: 'MEDIUM', score: 0, clauseCount: 0, riskClauseCount: 0, status: 'REVIEW' }
];

export const contractClauses: ContractClause[] = [
  { id: 'cl-001', contractCode: 'HT-2026-0118', clauseType: '违约责任', title: '承包商工期延误违约金上限', original: '承包商每延误一日按合同总价 0.5‰ 支付违约金，累计上限为合同总价的 5%。', standard: '工期延误违约金累计上限不低于合同总价 10%，且因承包商原因导致的永久性工程缺陷不适用上限。', deviation: 'LOW', riskLevel: 'HIGH', suggestion: '将违约金上限提高至 10%，并明确质量缺陷、安全事故等情形不受上限限制，补充履约保函与违约金抵扣顺序。' },
  { id: 'cl-002', contractCode: 'HT-2026-0118', clauseType: '变更与解除', title: '发包人单方变更计价规则', original: '因设计变更引起的工程量增减，单价由双方另行协商确定；协商不成的，按承包商报价水平下浮 3% 执行。', standard: '变更计价优先适用合同已有单价，无适用单价时按定额与投标费率组价，并约定争议期间先执行无争议部分。', deviation: 'HIGH', riskLevel: 'MEDIUM', suggestion: '改为“已有单价参照、类似单价换算、定额组价”三级机制，删除单方下浮表述，避免结算争议。' },
  { id: 'cl-003', contractCode: 'HT-2026-0118', clauseType: '争议解决', title: '争议解决方式与管辖', original: '因本合同发生的争议，提交合同签订地仲裁委员会仲裁。', standard: '约定由发包人住所地有管辖权的人民法院诉讼，或明确具体仲裁机构全称及仲裁地。', deviation: 'MISSING', riskLevel: 'MEDIUM', suggestion: '“合同签订地”未写明具体城市，仲裁机构可能约定不明；建议改为集团住所地法院管辖或明确仲裁委员会全称。' },
  { id: 'cl-004', contractCode: 'HT-2026-0142', clauseType: '价格与调价', title: '原油定价公式与升贴水调整', original: '以装船月 Platts 均价加双方确认升贴水结算，升贴水可由卖方根据市场情况调整并提前 5 日通知。', standard: '升贴水调整须经双方书面确认，约定公式化调整区间与争议时的第三方指数裁定机制。', deviation: 'HIGH', riskLevel: 'HIGH', suggestion: '删除卖方单方调整权，设置升贴水浮动区间与指数争议仲裁条款，增加汇率与运费联动公式。' },
  { id: 'cl-005', contractCode: 'HT-2026-0142', clauseType: '不可抗力', title: '制裁与出口管制免责', original: '因任何政府行为、制裁或出口管制导致不能履行的，受影响方不承担违约责任。', standard: '区分不可抗力与制裁风险，约定通知、减损义务、替代货源与合同解除/结算机制。', deviation: 'HIGH', riskLevel: 'HIGH', suggestion: '补充制裁触发后的 30 日协商期、替代履行与已付款项退还机制，要求对方提供合规承诺与原产地证明。' },
  { id: 'cl-006', contractCode: 'HT-2026-0256', clauseType: '付款与结算', title: '经销货款账期与逾期利息', original: '经销商于收货后 90 日内支付货款，逾期按年利率 3.85% 支付资金占用费。', standard: '逾期付款违约金不低于一年期 LPR 的 1.5 倍，并可触发停止供货与担保处置。', deviation: 'LOW', riskLevel: 'MEDIUM', suggestion: '提高逾期资金占用费至 LPR 1.5 倍，增加暂停供货权与联保/抵押担保条款，与信用管理部授信联动。' },
  { id: 'cl-007', contractCode: 'HT-2026-0301', clauseType: '财务承诺', title: '银团贷款财务约束条款', original: '借款人资产负债率不超过 70%，年度合并口径利息保障倍数不低于 3 倍。', standard: '增加流动比率、对外担保余额、重大资产处置限制及交叉违约条款，并明确测算口径与豁免程序。', deviation: 'MISSING', riskLevel: 'MEDIUM', suggestion: '补充对外担保与资产处置限制性契约，明确季度财务报告与违约救济程序，避免触发交叉违约时被动。' },
  { id: 'cl-008', contractCode: 'HT-2026-0338', clauseType: '知识产权', title: '实施成果与定制开发权属', original: '项目实施过程中形成的定制化软件、配置文档及模型成果归乙方所有，甲方享有永久使用许可。', standard: '定制开发成果（含源代码、配置、接口文档、数据模型）著作权归甲方所有，乙方保留通用组件权利并授予甲方永久许可。', deviation: 'HIGH', riskLevel: 'HIGH', suggestion: '改为定制成果归甲方所有、交付源代码与构建脚本，明确数据资产归属与开源组件清单及合规担保。' },
  { id: 'cl-009', contractCode: 'HT-2026-0338', clauseType: '服务水平', title: '系统可用性与违约赔偿', original: '乙方保障系统年可用率不低于 99.5%，未达标时按当季服务费 5% 支付违约金。', standard: '核心系统年可用率不低于 99.95%，按月统计，违约金阶梯计算且不设过低上限，重大故障含赔偿与退出交接义务。', deviation: 'LOW', riskLevel: 'HIGH', suggestion: '提高 SLA 至 99.95% 并细化 RTO/RPO，增加重大故障赔偿上限例外、源代码托管与退出迁移协助条款。' },
  { id: 'cl-010', contractCode: 'HT-2026-0338', clauseType: '数据安全', title: '数据处理与保密义务', original: '乙方对履行合同中知悉的甲方数据承担保密义务，保密期限为合同终止后 3 年。', standard: '涉及个人信息与重要数据的，应约定处理目的、范围、安全措施、分包限制、泄露通知（24 小时内）与审计权，保密义务长期有效。', deviation: 'MISSING', riskLevel: 'HIGH', suggestion: '按《数据安全法》《个人信息保护法》补充数据处理协议（DPA）、安全评估、分包审批与泄露通知时限。' },
  { id: 'cl-011', contractCode: 'HT-2026-0409', clauseType: '争议解决', title: '境外技术许可适用法律', original: '本协议适用新加坡法律，争议提交新加坡国际仲裁中心（SIAC）仲裁，仲裁语言为英文。', standard: '重大境外合同应评估中立仲裁地、仲裁员资质、临时措施与判决/裁决在我国及资产所在地的可执行性。', deviation: 'CONSISTENT', riskLevel: 'LOW', suggestion: '条款整体可接受；建议补充仲裁裁决执行保险、技术出口管制合规陈述及中文译本效力约定。' },
  { id: 'cl-012', contractCode: 'HT-2026-0409', clauseType: '验收与质保', title: '技术资料交付与性能保证', original: '乙方在合同生效后 12 个月内提供工艺包资料，性能保证值以双方技术附件为准。', standard: '明确资料清单、交付里程碑、性能考核指标（能耗、收率、排放）、未达标违约金与技术支持期限。', deviation: 'MISSING', riskLevel: 'MEDIUM', suggestion: '补齐性能保证与考核程序，将付款节点与资料交付、性能考核挂钩，约定质保期与现场服务响应时间。' }
];

// ============================ FE-AUDIT-103 风险瞭望台 ============================

export type SignalLevel = 'RED' | 'ORANGE' | 'YELLOW' | 'BLUE';
export type SignalStatus = 'NEW' | 'ACK' | 'HANDLING' | 'CLOSED';

export interface RiskSignal {
  id: string;
  time: string;
  source: string;
  channel: string;
  title: string;
  content: string;
  org: string;
  level: SignalLevel;
  status: SignalStatus;
  relatedRisk: string;
  score: number;
}

export interface ThresholdBoard {
  id: string;
  indicator: string;
  org: string;
  current: number;
  threshold: number;
  op: '>=' | '<=';
  unit: string;
  trend: 'UP' | 'DOWN' | 'FLAT';
  status: 'NORMAL' | 'WATCH' | 'ALERT' | 'BREACH';
  owner: string;
  note: string;
}

export const SIGNAL_LEVEL_MAP: Record<SignalLevel, string> = {
  RED: '红色（紧急）',
  ORANGE: '橙色（高）',
  YELLOW: '黄色（中）',
  BLUE: '蓝色（提示）'
};

export const SIGNAL_STATUS_MAP: Record<SignalStatus, string> = {
  NEW: '待研判',
  ACK: '已认领',
  HANDLING: '处置中',
  CLOSED: '已闭环'
};

export const THRESHOLD_STATUS_MAP: Record<ThresholdBoard['status'], string> = {
  NORMAL: '正常',
  WATCH: '关注',
  ALERT: '预警',
  BREACH: '突破红线'
};

export const riskSignals: RiskSignal[] = [
  { id: 'sig-001', time: '2026-12-25 09:42', source: '监管处罚', channel: '信用中国 · 行政处罚公示', title: '华东炼化子公司因废气在线监测数据异常被立案调查', content: '属地生态环境局现场检查发现 12 月 18 日至 22 日 VOCs 在线监测数据存在恒值异常，已立案并拟处罚款 86 万元，涉及停产整治风险。', org: '华东炼化有限公司', level: 'RED', status: 'HANDLING', relatedRisk: 'RISK-OPS-SAFE-06', score: 92 },
  { id: 'sig-002', time: '2026-12-25 08:15', source: '指标预警', channel: '风险预警平台 · WARN-IND-003', title: '应收账款逾期 90 天以上占比升至 9.1%，逼近 10% 红线', content: '截至 12 月 24 日，集团逾期 90 天以上应收余额 47.8 亿元，占比 9.1%，较上月上升 0.7 个百分点，华东销售公司贡献主要增量。', org: '集团财务公司', level: 'ORANGE', status: 'HANDLING', relatedRisk: 'RISK-FIN-CR-02', score: 84 },
  { id: 'sig-003', time: '2026-12-24 21:08', source: '外部市场', channel: '大宗商品行情接入', title: '布伦特原油单日下跌 4.6%，跌破 72 美元/桶', content: '受库存超预期增加与需求预期走弱影响，布伦特原油收于 71.8 美元/桶；集团库存敞口约 1,260 万桶，测算单日存货跌价敞口约 3.1 亿元。', org: '集团经营管理部', level: 'ORANGE', status: 'ACK', relatedRisk: 'RISK-MKT-PR-04', score: 81 },
  { id: 'sig-004', time: '2026-12-24 16:30', source: '审计发现', channel: '审计作业平台 · ISS-2026-01', title: '华东销售应收账龄迁徙监控缺失问题整改超期 12 天', content: 'ISS-2026-01 要求 11 月 30 日前上线账龄迁徙看板，截至目前仅完成需求评审，整改台账状态仍为“整改中”，已触发督办升级。', org: '审计部 · 华东审计组', level: 'ORANGE', status: 'HANDLING', relatedRisk: 'RISK-FIN-CR-02', score: 78 },
  { id: 'sig-005', time: '2026-12-24 11:20', source: '舆情监测', channel: '主流媒体与社交平台', title: '网传某炼化基地“夜间异味”视频传播，转发量超 1.2 万', content: '视频定位指向华南炼化基地周边，经核查为装置检修期间短时吹扫，已发布情况说明并联动属地街道开展居民沟通，舆情热度呈下降趋势。', org: '华南炼化有限公司', level: 'YELLOW', status: 'HANDLING', relatedRisk: 'RISK-OPS-SAFE-06', score: 63 },
  { id: 'sig-006', time: '2026-12-23 18:02', source: '业务系统', channel: '采购 SRM 系统', title: '关键催化剂供应商交付延迟，在途订单影响 2 套装置检修窗口', content: '华澜催化材料科技股份有限公司因原料紧张，推迟 3 批催化剂交付共 1,860 吨，可能影响华北电力装置 1 月检修，已启动备选供应商询价。', org: '物资采购中心', level: 'ORANGE', status: 'ACK', relatedRisk: 'RISK-OPS-SC-03', score: 76 },
  { id: 'sig-007', time: '2026-12-23 10:45', source: '外部数据', channel: '企查查 · 司法风险接口', title: '主要贸易客户南粤石化新增被执行人记录 2.3 亿元', content: '南粤石化销售有限公司因买卖合同纠纷被申请执行，立案标的 2.3 亿元，其在集团应收余额 6.8 亿元，已暂停新增赊销并要求追加担保。', org: '销售公司', level: 'RED', status: 'HANDLING', relatedRisk: 'RISK-FIN-CR-02', score: 89 },
  { id: 'sig-008', time: '2026-12-22 15:12', source: '监管政策', channel: '国务院国资委网站', title: '央企资金集中管控与债务风险防控新通知发布', content: '通知要求强化带息负债规模管控、严禁融资性贸易与空转走单，集团需在 2027 年一季度前完成自查并报送专项报告。', org: '集团财务部', level: 'YELLOW', status: 'NEW', relatedRisk: 'RISK-FIN-DEBT-09', score: 58 },
  { id: 'sig-009', time: '2026-12-22 09:30', source: '指标预警', channel: '风险预警平台 · WARN-IND-007', title: '集团资产负债率 67.8%，接近 70% 管控红线', content: '受四季度项目投资与债券发行影响，合并资产负债率较三季度上升 0.9 个百分点；年末到期债务 320 亿元，再融资安排已落实 260 亿元。', org: '集团财务部', level: 'YELLOW', status: 'ACK', relatedRisk: 'RISK-FIN-DEBT-09', score: 61 },
  { id: 'sig-010', time: '2026-12-21 14:08', source: '网络安全', channel: '安全运营中心 SOC', title: 'ERP 测试环境遭异常扫描与暴力破解，已拦截 4.2 万次', content: '攻击源为境外多个 IP 段，未造成数据泄露；已封禁 IP、重置特权账号口令并收紧 VPN 访问策略，事件定级为一般安全事件。', org: '信息安全中心', level: 'YELLOW', status: 'CLOSED', relatedRisk: 'RISK-STR-IT-07', score: 55 },
  { id: 'sig-011', time: '2026-12-20 16:55', source: '审计发现', channel: '审计作业平台 · ISS-2026-05', title: '可燃气体探测器校准超期问题完成销号', content: '华东炼化 136 台超期探测器已全部完成校准并更新台账，复核测试合格率 100%，审计组同意销号。', org: '审计部 · 华东审计组', level: 'BLUE', status: 'CLOSED', relatedRisk: 'RISK-OPS-SAFE-06', score: 20 },
  { id: 'sig-012', time: '2026-12-19 11:26', source: '外部市场', channel: '汇率行情接入', title: '欧元兑人民币单周升值 1.8%，境外采购成本上升', content: '集团欧洲设备采购应付欧元余额约 4.6 亿欧元，按当前汇率测算季度购汇成本增加约 0.6 亿元，套保比例 78%，剩余敞口纳入下周套保操作。', org: '资金中心', level: 'BLUE', status: 'CLOSED', relatedRisk: 'RISK-FIN-FX-01', score: 34 }
];

export const thresholdBoard: ThresholdBoard[] = [
  { id: 'th-001', indicator: '合并资产负债率', org: '集团合并口径', current: 67.8, threshold: 70, op: '<=', unit: '%', trend: 'UP', status: 'WATCH', owner: '周明远', note: '距红线 2.2 个百分点，四季度投资支出集中' },
  { id: 'th-002', indicator: '逾期 90 天以上应收占比', org: '集团合并口径', current: 9.1, threshold: 10, op: '<=', unit: '%', trend: 'UP', status: 'ALERT', owner: '沈静宜', note: 'WARN-IND-003，华东销售增量明显' },
  { id: 'th-003', indicator: '单一客户应收敞口占净资产比', org: '集团合并口径', current: 4.6, threshold: 5, op: '<=', unit: '%', trend: 'FLAT', status: 'WATCH', owner: '沈静宜', note: '南粤石化等客户授信临近上限' },
  { id: 'th-004', indicator: '关键物料单一供应商采购占比', org: '供应链管理部', current: 36.8, threshold: 40, op: '<=', unit: '%', trend: 'DOWN', status: 'NORMAL', owner: '罗敬之', note: '双源认证推进中，目标年末 35% 以下' },
  { id: 'th-005', indicator: '年度汇兑损失率（占利润总额）', org: '集团财务部', current: 1.8, threshold: 3, op: '<=', unit: '%', trend: 'FLAT', status: 'NORMAL', owner: '吴岚', note: '套保覆盖率 78%，运行平稳' },
  { id: 'th-006', indicator: '现金短债比', org: '集团合并口径', current: 1.12, threshold: 1.0, op: '>=', unit: '倍', trend: 'DOWN', status: 'WATCH', owner: '周明远', note: '年末到期债务 320 亿元，再融资已落实 260 亿元' },
  { id: 'th-007', indicator: '重大安全环保事件数', org: '安全环保监察部', current: 0, threshold: 0, op: '<=', unit: '起', trend: 'FLAT', status: 'NORMAL', owner: '雷振邦', note: '较大及以上事故零发生；一般事件 3 起已闭环' },
  { id: 'th-008', indicator: '重大诉讼涉案金额（占净资产）', org: '法律合规部', current: 1.9, threshold: 3, op: '<=', unit: '%', trend: 'UP', status: 'WATCH', owner: '秦慕云', note: '新增南粤石化等买卖合同纠纷 4 件' },
  { id: 'th-009', indicator: '核心系统年可用率', org: '数字化部', current: 99.97, threshold: 99.95, op: '>=', unit: '%', trend: 'FLAT', status: 'NORMAL', owner: '白若曦', note: 'ERP 与财务共享系统运行稳定' },
  { id: 'th-010', indicator: '万元营收综合能耗', org: '生产运行部', current: 0.42, threshold: 0.45, op: '<=', unit: '吨标煤/万元', trend: 'DOWN', status: 'NORMAL', owner: '雷振邦', note: '同比下降 3.1%，完成年度节能目标进度 82%' }
];

// ============================ FE-AUDIT-104 供应商十问画像 ============================

export interface SupplierQuestion {
  key: string;
  question: string;
  dimension: string;
  weight: number;
}

export interface SupplierProfile {
  id: string;
  code: string;
  name: string;
  category: string;
  grade: 'A' | 'B' | 'C' | 'D';
  totalScore: number;
  region: string;
  established: string;
  capitalWan: number;
  employees: number;
  cooperateYears: number;
  contractAmountWan: number;
  orderCount: number;
  onTimeRate: number;
  qualityRate: number;
  lawsuitCount: number;
  penaltyCount: number;
  certs: string[];
  tags: string[];
  flags: string[];
  overview: string;
  answers: Record<string, number>;
}

export const SUPPLIER_GRADE_MAP: Record<SupplierProfile['grade'], string> = {
  A: '战略优秀',
  B: '合格优选',
  C: '观察整改',
  D: '限制准入'
};

export const supplierQuestions: SupplierQuestion[] = [
  { key: 'q1', question: '资质证照是否齐全且在有效期内，是否具备对应行业准入许可？', dimension: '资质合规', weight: 12 },
  { key: 'q2', question: '近三年财务状况是否稳健，资产负债率、现金流与盈利水平如何？', dimension: '财务稳健', weight: 12 },
  { key: 'q3', question: '历史合同交付是否及时，订单准时交付率与产能保障能力如何？', dimension: '履约能力', weight: 12 },
  { key: 'q4', question: '质量管理体系是否有效运行，产品/服务一次验收合格率如何？', dimension: '质量体系', weight: 10 },
  { key: 'q5', question: '安全生产与环保合规记录是否良好，近三年有无重大处罚或事故？', dimension: '安全环保', weight: 12 },
  { key: 'q6', question: '关键物料/服务是否具备多基地或备选产能，断供应急能力如何？', dimension: '供应保障', weight: 10 },
  { key: 'q7', question: '报价是否具备市场竞争力，成本透明与降本协同表现如何？', dimension: '价格竞争', weight: 8 },
  { key: 'q8', question: '技术研发与数字化能力是否支撑技术升级与协同创新？', dimension: '技术创新', weight: 8 },
  { key: 'q9', question: '廉洁从业与合规管理体系是否健全，有无商业贿赂、围标串标记录？', dimension: '合规廉洁', weight: 10 },
  { key: 'q10', question: 'ESG 表现如何，在碳排放、劳工权益与供应链责任方面是否达标？', dimension: 'ESG 责任', weight: 6 }
];

export const supplierProfiles: SupplierProfile[] = [
  {
    id: 'sup-001', code: 'SUP-2026-001', name: '中衡建设工程集团有限公司', category: '工程施工', grade: 'A', totalScore: 91,
    region: '北京 · 海淀', established: '2003-06-18', capitalWan: 380000, employees: 12600, cooperateYears: 11,
    contractAmountWan: 682000, orderCount: 47, onTimeRate: 96.4, qualityRate: 98.1, lawsuitCount: 3, penaltyCount: 0,
    certs: ['建筑工程施工总承包特级', '石油化工工程施工总承包壹级', 'ISO9001/14001/45001', '安全生产许可证'],
    tags: ['战略供应商', 'EPC 总承包', '央企背景', '履约稳定'],
    flags: [],
    overview: '大型综合建设集团，具备炼化一体化项目 EPC 总承包能力，与集团合作 11 年，承担华东炼化一体化等 47 项工程，近三年工期履约率 96.4%，无重大安全环保处罚。',
    answers: { q1: 96, q2: 88, q3: 94, q4: 92, q5: 90, q6: 93, q7: 84, q8: 89, q9: 92, q10: 88 }
  },
  {
    id: 'sup-002', code: 'SUP-2026-002', name: '华澜催化材料科技股份有限公司', category: '能源物资', grade: 'B', totalScore: 78,
    region: '山东 · 淄博', established: '2008-03-22', capitalWan: 126000, employees: 3800, cooperateYears: 8,
    contractAmountWan: 156000, orderCount: 63, onTimeRate: 88.2, qualityRate: 96.7, lawsuitCount: 1, penaltyCount: 1,
    certs: ['催化剂生产许可', 'ISO9001', 'IATF16949', '高新技术企业'],
    tags: ['核心物料', '国产替代', '产能紧张'],
    flags: ['2026 年 12 月交付延迟 3 批次', '环保处罚 1 次（已整改）'],
    overview: '集团催化剂主力供应商，产品质量稳定、国产替代贡献突出；近期受原材料约束出现交付延迟，需加快备选供应商认证与份额调配。',
    answers: { q1: 90, q2: 80, q3: 72, q4: 93, q5: 74, q6: 70, q7: 82, q8: 88, q9: 85, q10: 76 }
  },
  {
    id: 'sup-003', code: 'SUP-2026-003', name: '云启数字技术股份有限公司', category: '信息技术', grade: 'A', totalScore: 88,
    region: '浙江 · 杭州', established: '2012-09-01', capitalWan: 86000, employees: 5200, cooperateYears: 5,
    contractAmountWan: 42800, orderCount: 18, onTimeRate: 92.5, qualityRate: 94.3, lawsuitCount: 2, penaltyCount: 0,
    certs: ['CMMI5', '等保三级测评', 'ISO27001', '软件企业认定'],
    tags: ['ERP 实施', '战略 IT 伙伴', 'AI 能力'],
    flags: ['合同知识产权条款待谈判（HT-2026-0338）'],
    overview: '集团 ERP 升级与财务共享实施服务商，技术能力与团队配置较强；当前合同在知识产权、SLA 与数据安全条款上存在高风险项，需在签署前完成修订。',
    answers: { q1: 93, q2: 86, q3: 90, q4: 91, q5: 88, q6: 85, q7: 78, q8: 95, q9: 90, q10: 84 }
  },
  {
    id: 'sup-004', code: 'SUP-2026-004', name: '南粤石化销售有限公司', category: '销售贸易', grade: 'C', totalScore: 58,
    region: '广东 · 广州', established: '2015-11-12', capitalWan: 50000, employees: 680, cooperateYears: 6,
    contractAmountWan: 214000, orderCount: 132, onTimeRate: 81.0, qualityRate: 97.2, lawsuitCount: 5, penaltyCount: 0,
    certs: ['成品油批发经营批准证书', '危险化学品经营许可证', 'ISO9001'],
    tags: ['区域经销', '信用风险上升'],
    flags: ['新增被执行人记录 2.3 亿元', '应收余额 6.8 亿元', '逾期 90 天以上 1.4 亿元'],
    overview: '华南区域核心经销商，渠道能力强但近期涉诉与被执行信息恶化，应收敞口集中；已暂停新增赊销并要求追加担保，纳入重点风险客户名单。',
    answers: { q1: 82, q2: 48, q3: 70, q4: 90, q5: 80, q6: 76, q7: 80, q8: 68, q9: 62, q10: 70 }
  },
  {
    id: 'sup-005', code: 'SUP-2026-005', name: '天工智联安防科技有限公司', category: '信息技术', grade: 'B', totalScore: 82,
    region: '江苏 · 南京', established: '2016-04-27', capitalWan: 22000, employees: 1400, cooperateYears: 4,
    contractAmountWan: 18600, orderCount: 22, onTimeRate: 93.1, qualityRate: 95.6, lawsuitCount: 0, penaltyCount: 0,
    certs: ['安防工程企业一级资质', 'ISO27001', '高新技术企业', '等保三级'],
    tags: ['管道预警', '物联网'],
    flags: [],
    overview: '长输管道光纤预警与视频监控系统供应商，交付质量稳定，售后响应及时；建议扩大在高后果区监控改造中的份额。',
    answers: { q1: 88, q2: 80, q3: 92, q4: 94, q5: 86, q6: 84, q7: 82, q8: 87, q9: 88, q10: 82 }
  },
  {
    id: 'sup-006', code: 'SUP-2026-006', name: '晋能恒远煤炭运销有限公司', category: '能源物资', grade: 'B', totalScore: 76,
    region: '山西 · 太原', established: '2010-08-19', capitalWan: 96000, employees: 2600, cooperateYears: 7,
    contractAmountWan: 286000, orderCount: 58, onTimeRate: 89.6, qualityRate: 93.8, lawsuitCount: 2, penaltyCount: 2,
    certs: ['煤炭经营资格备案', 'ISO9001/14001', '安全生产标准化二级'],
    tags: ['动力煤长协', '运输瓶颈'],
    flags: ['2025 年环保处罚 2 次（已整改）', '冬季运力偏紧'],
    overview: '晋北动力煤主要供应商，煤质稳定、长协履约较好；冬季铁路运力与环保管控存在不确定性，需保持库存安全垫并拓展第二通道。',
    answers: { q1: 85, q2: 78, q3: 84, q4: 90, q5: 72, q6: 78, q7: 83, q8: 70, q9: 80, q10: 72 }
  },
  {
    id: 'sup-007', code: 'SUP-2026-007', name: '宸宇物业服务集团有限公司', category: '服务采购', grade: 'A', totalScore: 86,
    region: '广东 · 深圳', established: '2005-12-08', capitalWan: 50000, employees: 8900, cooperateYears: 9,
    contractAmountWan: 12800, orderCount: 36, onTimeRate: 97.0, qualityRate: 96.9, lawsuitCount: 1, penaltyCount: 0,
    certs: ['物业服务企业一级资质', 'ISO9001/14001/45001', 'AAA 信用企业'],
    tags: ['行政后勤', '框架协议'],
    flags: [],
    overview: '集团总部及 12 家二级单位物业服务商，服务标准化程度高、员工流失率低于行业均值；合同续签时可纳入绿色物业与能耗管理条款。',
    answers: { q1: 92, q2: 84, q3: 96, q4: 95, q5: 90, q6: 88, q7: 80, q8: 78, q9: 90, q10: 86 }
  },
  {
    id: 'sup-008', code: 'SUP-2026-008', name: 'Pacific Process Licensing Pte. Ltd.', category: '技术服务', grade: 'B', totalScore: 79,
    region: '新加坡', established: '2001-05-30', capitalWan: 120000, employees: 900, cooperateYears: 3,
    contractAmountWan: 8600, orderCount: 4, onTimeRate: 90.0, qualityRate: 97.5, lawsuitCount: 0, penaltyCount: 0,
    certs: ['国际工艺包许可资质', 'ISO9001', '出口管制合规体系'],
    tags: ['境外技术许可', '东南亚项目'],
    flags: ['境外仲裁与制裁合规条款需复核'],
    overview: '东南亚炼化项目工艺包许可方，技术先进性与业绩良好；需重点复核适用法律、仲裁裁决可执行性、出口管制与技术资料交付里程碑。',
    answers: { q1: 90, q2: 86, q3: 88, q4: 96, q5: 84, q6: 82, q7: 72, q8: 94, q9: 80, q10: 78 }
  },
  {
    id: 'sup-009', code: 'SUP-2026-009', name: '恒达物流运输股份有限公司', category: '物流服务', grade: 'C', totalScore: 67,
    region: '河北 · 沧州', established: '2013-02-14', capitalWan: 18000, employees: 2100, cooperateYears: 4,
    contractAmountWan: 36800, orderCount: 214, onTimeRate: 85.3, qualityRate: 91.2, lawsuitCount: 4, penaltyCount: 3,
    certs: ['道路危险货物运输许可', 'ISO9001/45001', '网络货运资质'],
    tags: ['危化品运输', '安全整改'],
    flags: ['近一年交通违法与处罚 3 次', '部分车辆 GPS 在线率不足'],
    overview: '承担成品油与危化品短途运输，运力规模充足但安全管理偏弱，近一年处罚 3 次；已要求限期整改并将 GPS 在线率纳入结算考核，整改不到位将退出。',
    answers: { q1: 78, q2: 70, q3: 82, q4: 84, q5: 60, q6: 80, q7: 86, q8: 66, q9: 74, q10: 68 }
  }
];

// ============================ FE-AUDIT-105 战略联动地图 ============================

export type AuditProjectType = 'ECONOMIC' | 'SPECIAL' | 'IC_EVAL' | 'IT_AUDIT' | 'ENGINEERING';
export type MapAuditStatus = 'PLANNED' | 'ONGOING' | 'REPORTED' | 'CLOSED';

export interface StrategyMapRow {
  id: string;
  objectiveCode: string;
  objective: string;
  theme: string;
  target: string;
  riskCode: string;
  riskName: string;
  riskLevel: string;
  appetiteCode: string;
  projectCode: string;
  projectName: string;
  auditType: AuditProjectType;
  auditStatus: MapAuditStatus;
  coverage: number;
  owner: string;
  note: string;
}

export const AUDIT_TYPE_MAP: Record<AuditProjectType, string> = {
  ECONOMIC: '经济责任审计',
  SPECIAL: '专项审计',
  IC_EVAL: '内控评价',
  IT_AUDIT: 'IT 审计',
  ENGINEERING: '工程投资审计'
};

export const MAP_AUDIT_STATUS_MAP: Record<MapAuditStatus, string> = {
  PLANNED: '已立项',
  ONGOING: '实施中',
  REPORTED: '已出报告',
  CLOSED: '已闭环'
};

export const strategyMapRows: StrategyMapRow[] = [
  {
    id: 'sm-001', objectiveCode: 'OBJ-2026-01', objective: '筑牢安全环保底线，杜绝较大及以上事故', theme: '安全发展',
    target: '较大及以上安全环保事故零发生，隐患整改率 100%', riskCode: 'RISK-OPS-SAFE-06', riskName: '炼化装置与长输管道安全环保事故', riskLevel: '高', appetiteCode: 'ERM-APP-006',
    projectCode: 'PRJ-2026-01', projectName: '华东炼化安全环保与隐患整改专项审计', auditType: 'SPECIAL', auditStatus: 'ONGOING', coverage: 86, owner: '雷振邦 / 审计部',
    note: '审计发现 ISS-2026-05、ISS-2026-10 两项问题，均纳入整改台账并按月督办。'
  },
  {
    id: 'sm-002', objectiveCode: 'OBJ-2026-02', objective: '提升经营质量，严控债务与应收风险', theme: '提质增效',
    target: '资产负债率控制在 70% 以内，逾期 90 天以上应收占比 ≤10%', riskCode: 'RISK-FIN-CR-02', riskName: '应收账款逾期与客户信用集中', riskLevel: '高', appetiteCode: 'ERM-APP-002',
    projectCode: 'PRJ-2026-02', projectName: '应收账款与信用管理专项审计', auditType: 'SPECIAL', auditStatus: 'REPORTED', coverage: 92, owner: '沈静宜 / 审计部',
    note: '报告揭示账龄迁徙监控缺失等 6 项问题，ISS-2026-01/06 正在整改。'
  },
  {
    id: 'sm-003', objectiveCode: 'OBJ-2026-03', objective: '优化债务结构，保障资金链安全', theme: '稳健财务',
    target: '现金短债比 ≥1.0，年度融资成本同比下降 15BP', riskCode: 'RISK-FIN-DEBT-09', riskName: '带息负债集中到期与再融资风险', riskLevel: '中高', appetiteCode: 'ERM-APP-009',
    projectCode: 'PRJ-2026-03', projectName: '集团资金集中管理与债务风险审计', auditType: 'ECONOMIC', auditStatus: 'ONGOING', coverage: 74, owner: '周明远 / 审计部',
    note: '结合国资委资金管控自查要求，核查资金池、担保与融资性贸易。'
  },
  {
    id: 'sm-004', objectiveCode: 'OBJ-2026-04', objective: '增强供应链韧性，保障关键物料安全', theme: '供应链安全',
    target: '关键物料双供应商覆盖率 100%，单一供应商占比 ≤40%', riskCode: 'RISK-OPS-SC-03', riskName: '关键原材料单一供应商集中与断供', riskLevel: '中高', appetiteCode: 'ERM-APP-003',
    projectCode: 'PRJ-2026-04', projectName: '集中采购与供应链韧性审计', auditType: 'SPECIAL', auditStatus: 'ONGOING', coverage: 68, owner: '罗敬之 / 审计部',
    note: '抽查 12 类关键物料采购全流程，关注备选供应商份额分配与应急库存。'
  },
  {
    id: 'sm-005', objectiveCode: 'OBJ-2026-05', objective: '推进数字化转型，建成 AI 原生管理体系', theme: '数字转型',
    target: '核心系统可用性 99.99%，数据分级分类覆盖率 100%', riskCode: 'RISK-STR-IT-07', riskName: '核心系统迁移与数据安全合规', riskLevel: '中高', appetiteCode: 'ERM-APP-007',
    projectCode: 'PRJ-2026-05', projectName: 'ERP 升级项目与信息安全 IT 审计', auditType: 'IT_AUDIT', auditStatus: 'ONGOING', coverage: 61, owner: '白若曦 / 信息安全中心',
    note: '同步审查合同知识产权、SLA 与数据安全条款（FE-AUDIT-102 风险条款）。'
  },
  {
    id: 'sm-006', objectiveCode: 'OBJ-2026-06', objective: '深化绿色低碳转型，完成碳履约', theme: '绿色低碳',
    target: '重点排放单位碳核查通过率 100%，配额履约零违约', riskCode: 'RISK-COMP-ESG-08', riskName: '碳配额缺口与 ESG 披露合规', riskLevel: '中', appetiteCode: 'ERM-APP-008',
    projectCode: 'PRJ-2026-06', projectName: '碳排放管理与 ESG 披露专项审计', auditType: 'SPECIAL', auditStatus: 'PLANNED', coverage: 0, owner: '苏映雪 / 审计部',
    note: '计划 2027 年一季度开展，衔接年度碳盘查与 ESG 报告鉴证。'
  },
  {
    id: 'sm-007', objectiveCode: 'OBJ-2026-02', objective: '提升经营质量，严控投资回报', theme: '提质增效',
    target: '在建项目概算执行偏差率 ≤5%，后评价覆盖率 100%', riskCode: 'RISK-STR-INV-10', riskName: '重大投资项目超概算与后评价缺失', riskLevel: '中', appetiteCode: 'ERM-APP-010',
    projectCode: 'PRJ-2026-07', projectName: '华东炼化一体化项目工程投资审计', auditType: 'ENGINEERING', auditStatus: 'REPORTED', coverage: 100, owner: '马长河 / 审计部',
    note: '审计核减工程结算 2.36 亿元，揭示变更签证与招标采购问题 11 项。'
  },
  {
    id: 'sm-008', objectiveCode: 'OBJ-2026-01', objective: '筑牢安全环保底线，强化合规经营', theme: '合规风控',
    target: '重大合同法律审查率 100%，重大诉讼胜诉率 ≥75%', riskCode: 'RISK-LAW-CT-05', riskName: '合同条款缺陷与违约责任风险', riskLevel: '高', appetiteCode: 'ERM-APP-005',
    projectCode: 'PRJ-2026-08', projectName: '重大合同管理与法律风险专项审计', auditType: 'IC_EVAL', auditStatus: 'ONGOING', coverage: 79, owner: '秦慕云 / 审计部',
    note: '合同智能审查结果与审计抽样双向核对，风险条款整改纳入 RCM 控制测试。'
  },
  {
    id: 'sm-009', objectiveCode: 'OBJ-2026-03', objective: '优化债务结构，防范汇率风险', theme: '稳健财务',
    target: '年度汇兑损失率 ≤3%，外币敞口套保覆盖率 ≥70%', riskCode: 'RISK-FIN-FX-01', riskName: '汇率波动导致外币敞口损失', riskLevel: '中', appetiteCode: 'ERM-APP-001',
    projectCode: 'PRJ-2026-09', projectName: '外汇套保业务合规与有效性审计', auditType: 'SPECIAL', auditStatus: 'CLOSED', coverage: 100, owner: '周明远 / 审计部',
    note: '套保会计与交易文档问题已整改闭环（ISS-2026-03/09）。'
  },
  {
    id: 'sm-010', objectiveCode: 'OBJ-2026-05', objective: '推进数字化转型，建设穿透式监管', theme: '数字转型',
    target: '重点领域数据穿透率 90%，风险预警模型覆盖率 80%', riskCode: 'RISK-STR-DATA-11', riskName: '监管数据质量与预警模型失效', riskLevel: '中', appetiteCode: 'ERM-APP-011',
    projectCode: 'PRJ-2026-10', projectName: '穿透式监管数据质量与预警模型审计', auditType: 'IT_AUDIT', auditStatus: 'PLANNED', coverage: 0, owner: '白若曦 / 审计部',
    note: '计划结合 FE-AUDIT-103 瞭望台阈值看板开展模型有效性评估。'
  }
];

// ============================ FE-AUDIT-106 滚动预测引擎 ============================

export type ForecastScenario = 'BASE' | 'OPTIMISTIC' | 'PESSIMISTIC';
export type ForecastModelStatus = 'ACTIVE' | 'REVIEW' | 'DRAFT';

export interface ForecastModel {
  id: string;
  code: string;
  name: string;
  metric: string;
  unit: string;
  org: string;
  horizon: string;
  frequency: string;
  owner: string;
  updatedAt: string;
  accuracyPct: number;
  status: ForecastModelStatus;
}

export interface ForecastPoint {
  id: string;
  modelId: string;
  period: string;
  batch: string;
  scenario: ForecastScenario;
  predicted: number;
  actual: number | null;
  lower: number;
  upper: number;
}

export interface ForecastDeviation {
  id: string;
  modelId: string;
  period: string;
  predicted: number;
  actual: number;
  variancePct: number;
  reason: string;
  action: string;
  owner: string;
}

export const FORECAST_SCENARIO_MAP: Record<ForecastScenario, string> = {
  BASE: '基准情景',
  OPTIMISTIC: '乐观情景',
  PESSIMISTIC: '谨慎情景'
};

export const FORECAST_MODEL_STATUS_MAP: Record<ForecastModelStatus, string> = {
  ACTIVE: '运行中',
  REVIEW: '复核中',
  DRAFT: '草稿'
};

export const forecastModels: ForecastModel[] = [
  { id: 'fc-m01', code: 'FC-2026-001', name: '集团经营现金流滚动预测模型', metric: '经营活动现金流量净额', unit: '亿元', org: '集团财务部', horizon: '未来 12 个月', frequency: '月度滚动', owner: '周明远', updatedAt: '2026-12-24 17:20', accuracyPct: 94.2, status: 'ACTIVE' },
  { id: 'fc-m02', code: 'FC-2026-002', name: '应收账款逾期余额预测模型', metric: '逾期 90 天以上应收余额', unit: '亿元', org: '财务公司信用管理部', horizon: '未来 6 个月', frequency: '月度滚动', owner: '沈静宜', updatedAt: '2026-12-23 10:05', accuracyPct: 91.6, status: 'ACTIVE' },
  { id: 'fc-m03', code: 'FC-2026-003', name: '原油采购成本与库存跌价预测模型', metric: '原油采购均价 / 库存跌价准备', unit: '美元/桶 · 亿元', org: '经营管理部套保办', horizon: '未来 6 个月', frequency: '周度滚动', owner: '韩泽楷', updatedAt: '2026-12-25 08:40', accuracyPct: 88.3, status: 'ACTIVE' },
  { id: 'fc-m04', code: 'FC-2026-004', name: '带息负债到期与再融资缺口预测', metric: '到期债务规模 / 再融资缺口', unit: '亿元', org: '集团资金中心', horizon: '未来 12 个月', frequency: '月度滚动', owner: '吴岚', updatedAt: '2026-12-22 15:30', accuracyPct: 96.1, status: 'ACTIVE' },
  { id: 'fc-m05', code: 'FC-2026-005', name: '炼化产品毛利与销量预测模型', metric: '成品油及化工品综合毛利', unit: '亿元', org: '销售公司', horizon: '未来 4 个季度', frequency: '季度滚动', owner: '高建军', updatedAt: '2026-12-20 09:12', accuracyPct: 85.7, status: 'REVIEW' },
  { id: 'fc-m06', code: 'FC-2026-006', name: '碳配额缺口与履约成本预测', metric: '碳配额缺口 / 履约成本', unit: '万吨 · 亿元', org: '双碳办', horizon: '未来 12 个月', frequency: '季度滚动', owner: '苏映雪', updatedAt: '2026-12-18 14:00', accuracyPct: 0, status: 'DRAFT' }
];

// 点位采用 [期间, 预测值, 实际值(null=未到期), 区间下限, 区间上限] 紧凑口径
type PointTuple = [string, number, number | null, number, number];

function mkPoints(modelId: string, ...rest: [batch: string, scenario: ForecastScenario, tuples: PointTuple[]]): ForecastPoint[] {
  const [batch, scenario, tuples] = rest;
  return tuples.map((t, i) => ({
    id: `${modelId}-${scenario}-${i + 1}`,
    modelId,
    period: t[0],
    batch,
    scenario,
    predicted: t[1],
    actual: t[2],
    lower: t[3],
    upper: t[4]
  }));
}

export const forecastPoints: ForecastPoint[] = [
  ...mkPoints('fc-m01', '2026-12 滚动批次', 'BASE', [
    ['2026-07', 86.5, 88.2, 80.1, 93.0],
    ['2026-08', 79.8, 77.4, 73.2, 86.4],
    ['2026-09', 92.3, 94.1, 85.6, 99.0],
    ['2026-10', 84.6, 82.9, 77.8, 91.4],
    ['2026-11', 90.2, 91.7, 83.5, 96.9],
    ['2026-12', 96.8, null, 89.2, 104.4],
    ['2027-01', 72.4, null, 66.0, 78.8],
    ['2027-02', 68.9, null, 62.1, 75.7],
    ['2027-03', 95.6, null, 87.4, 103.8],
    ['2027-04', 88.1, null, 80.2, 96.0],
    ['2027-05', 91.4, null, 82.9, 99.9],
    ['2027-06', 98.7, null, 89.6, 107.8]
  ]),
  ...mkPoints('fc-m01', '2026-12 滚动批次', 'OPTIMISTIC', [
    ['2026-12', 104.2, null, 96.0, 112.4],
    ['2027-01', 78.6, null, 71.2, 86.0],
    ['2027-02', 74.8, null, 67.3, 82.3],
    ['2027-03', 102.9, null, 94.1, 111.7],
    ['2027-04', 94.8, null, 86.2, 103.4],
    ['2027-05', 98.3, null, 89.4, 107.2],
    ['2027-06', 106.5, null, 97.0, 116.0]
  ]),
  ...mkPoints('fc-m01', '2026-12 滚动批次', 'PESSIMISTIC', [
    ['2026-12', 88.9, null, 81.5, 96.3],
    ['2027-01', 65.8, null, 59.2, 72.4],
    ['2027-02', 62.4, null, 55.8, 69.0],
    ['2027-03', 88.7, null, 80.3, 97.1],
    ['2027-04', 81.2, null, 73.4, 89.0],
    ['2027-05', 84.5, null, 76.1, 92.9],
    ['2027-06', 91.2, null, 82.3, 100.1]
  ]),
  ...mkPoints('fc-m02', '2026-12 滚动批次', 'BASE', [
    ['2026-07', 41.2, 42.6, 38.0, 44.4],
    ['2026-08', 43.8, 44.1, 40.2, 47.4],
    ['2026-09', 45.0, 45.9, 41.3, 48.7],
    ['2026-10', 46.1, 46.8, 42.2, 50.0],
    ['2026-11', 47.0, 47.8, 43.0, 51.0],
    ['2026-12', 48.2, null, 43.8, 52.6],
    ['2027-01', 49.6, null, 45.0, 54.2],
    ['2027-02', 50.4, null, 45.6, 55.2]
  ]),
  ...mkPoints('fc-m03', '2026-12 第 4 周批次', 'BASE', [
    ['2026-11', 76.5, 74.9, 71.2, 81.8],
    ['2026-12', 73.2, null, 67.8, 78.6],
    ['2027-01', 71.6, null, 65.9, 77.3],
    ['2027-02', 70.8, null, 64.8, 76.8],
    ['2027-03', 72.4, null, 66.0, 78.8],
    ['2027-04', 74.1, null, 67.5, 80.7]
  ]),
  ...mkPoints('fc-m04', '2026-12 滚动批次', 'BASE', [
    ['2026-12', 286, 294, 260, 312],
    ['2027-01', 218, null, 196, 240],
    ['2027-02', 176, null, 158, 194],
    ['2027-03', 342, null, 308, 376],
    ['2027-04', 205, null, 184, 226],
    ['2027-05', 188, null, 168, 208],
    ['2027-06', 264, null, 236, 292]
  ]),
  ...mkPoints('fc-m05', '2026 年四季度批次', 'BASE', [
    ['2026Q3', 128.6, 121.4, 112.0, 145.2],
    ['2026Q4', 118.2, null, 102.8, 133.6],
    ['2027Q1', 109.5, null, 93.6, 125.4],
    ['2027Q2', 124.8, null, 107.2, 142.4]
  ])
];

export const forecastDeviations: ForecastDeviation[] = [
  { id: 'fd-001', modelId: 'fc-m01', period: '2026-07', predicted: 86.5, actual: 88.2, variancePct: 2.0, reason: '夏季成品油需求好于预期，销售回款提前', action: '上调三季度回款预测，更新客户回款节奏参数', owner: '周明远' },
  { id: 'fd-002', modelId: 'fc-m01', period: '2026-08', predicted: 79.8, actual: 77.4, variancePct: -3.0, reason: '检修装置影响产量，经营现金流入减少', action: '在模型中加入装置检修日历因子', owner: '周明远' },
  { id: 'fd-003', modelId: 'fc-m01', period: '2026-09', predicted: 92.3, actual: 94.1, variancePct: 1.9, reason: '应收账款保理放款 12 亿元超预期', action: '保理融资作为单独现金流科目建模', owner: '许文博' },
  { id: 'fd-004', modelId: 'fc-m01', period: '2026-10', predicted: 84.6, actual: 82.9, variancePct: -2.0, reason: '原油采购付款节奏前移', action: '与采购计划系统打通付款排程数据', owner: '冯国栋' },
  { id: 'fd-005', modelId: 'fc-m01', period: '2026-11', predicted: 90.2, actual: 91.7, variancePct: 1.7, reason: '冬季备货销售回款集中', action: '维持季节性系数并按周校准', owner: '高建军' },
  { id: 'fd-006', modelId: 'fc-m02', period: '2026-07', predicted: 41.2, actual: 42.6, variancePct: 3.4, reason: '华东客户逾期迁徙快于模型假设', action: '引入账龄迁徙率与客户涉诉信号作为自变量', owner: '沈静宜' },
  { id: 'fd-007', modelId: 'fc-m02', period: '2026-09', predicted: 45.0, actual: 45.9, variancePct: 2.0, reason: '南粤石化风险暴露未被评级模型提前识别', action: '接入司法被执行与舆情信号，提高预警权重', owner: '沈静宜' },
  { id: 'fd-008', modelId: 'fc-m03', period: '2026-11', predicted: 76.5, actual: 74.9, variancePct: -2.1, reason: '布伦特油价月末回落，采购均价低于预测', action: '油价情景改为多机构预测加权并增加波动率区间', owner: '韩泽楷' }
];
