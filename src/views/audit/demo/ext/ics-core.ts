/**
 * 20261225-chenweihua：W37 内控体系运营演示内存库（reactive）。
 * 覆盖：年度周期节点 / 年度计划任务 / 风险评估提名 / 监督共享台账 / 职责矩阵 /
 * 缺陷认定与标准锚点 / 穿行测试 / 信息系统排查 / 控制措施嵌入矩阵 / 嵌入拦截规则 /
 * 监督评价 / 三年全覆盖台账 / 履职考核与约谈 / 季度跟踪。
 * 演示态催办、定级确认、决策认定、提交、灯态变更、备案、导入缺陷等操作实时改写本内存库，
 * resetIcsCoreDemo() 复位。页面只经 api/ics-core-ext-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type NodeStatus = 'DONE' | 'DOING' | 'DUE' | 'OVERDUE';

export interface CycleNode {
  code: string;
  title: string;
  monthDay: string;
  ownerLayer: string;
  status: NodeStatus;
  note: string;
}

export interface PlanTask {
  id: string;
  code: string;
  source: 'CYCLE' | 'MANUAL';
  nodeCode: string;
  title: string;
  org: string;
  owner: string;
  dueAt: string;
  progress: number;
  overdue: boolean;
  urgeCount: number;
  status: 'SUBMITTED' | 'DOING' | 'DUE' | 'OVERDUE';
}

export interface Nominee {
  id: string;
  org: string;
  riskName: string;
  riskClass: string;
  impact: number;
  likelihood: number;
  score: number;
  reason: string;
  ownerLeader: string;
  status: 'NOMINATED' | 'RANKED';
}

export type SecretLevel = 'PUBLIC' | 'INTERNAL' | 'SECRET';
export type DispatchTarget = 'RECTIFY' | 'SOD' | 'MRE' | 'CASE' | 'WHISTLE' | 'DEFECT';

export interface SupervisionItem {
  id: string;
  docNo: string;
  sourceType: string;
  org: string;
  problemDesc: string;
  problemClass: string;
  amount: number;
  occurDate: string;
  secretLevel: SecretLevel;
  tags: string[];
  status: 'NEW' | 'DISPATCHED' | 'FEEDBACK' | 'CLOSED';
  handler: string;
  dispatched: DispatchTarget | '';
  feedback: string;
  dupGroup: string;
}

export interface DutyMatrix {
  id: string;
  layer: string;
  roleName: string;
  dutyCode: string;
  dutyDesc: string;
  raci: string;
  clauseRef: string;
  conflict: boolean;
}

export type DefectLevel = 'MAJOR' | 'IMPORTANT' | 'GENERAL';

export interface DefectAnchor {
  dimension: string;
  anchorText: string;
  actualValue: string;
}

export interface IcsDefect {
  id: string;
  code: string;
  level: DefectLevel;
  source: string;
  org: string;
  title: string;
  desc: string;
  anchors: DefectAnchor[];
  suggestLevel: DefectLevel;
  confirmLevel: DefectLevel | '';
  confidence: number;
  deviationReason: string;
  decisionMeetingNo: string;
  decisionAt: string;
  decisionBy: string;
  status: 'PENDING' | 'CONFIRMED';
}

export interface AnchorStd {
  id: string;
  level: DefectLevel;
  dimension: string;
  anchorCode: string;
  anchorText: string;
  quantOp: string;
  quantValue: string;
  clauseRef: string;
}

export interface WalkTrail {
  node: string;
  at: string;
  by: string;
}

export interface WalkAttachment {
  name: string;
  type: string;
  missing: boolean;
}

export interface Walkthrough {
  id: string;
  code: string;
  flowId: string;
  controlName: string;
  testMode: 'WALK' | 'RE_TEST';
  sampleCount: number;
  sampleBasis: string;
  trail: WalkTrail[];
  designResult: string;
  execResult: string;
  conclusion: 'EFFECTIVE' | 'DEFICIENT_DESIGN' | 'DEFICIENT_EXEC' | 'NA';
  defectId: string;
  testBy: string;
  testAt: string;
  attachments: WalkAttachment[];
}

export interface IsScan {
  id: string;
  org: string;
  systemName: string;
  itemType: string;
  checkItem: string;
  result: 'OK' | 'NG';
  problem: string;
  checker: string;
  checkAt: string;
}

export interface ControlMatrixRow {
  id: string;
  controlNo: string;
  controlName: string;
  domain: string;
  measures: boolean[];
  embedPolicy: boolean;
  embedSystem: boolean;
  automation: 'AUTO' | 'MANUAL';
  keyControl: boolean;
}

export interface EmbedRule {
  id: string;
  code: string;
  ruleType: string;
  bizType: string;
  mode: 'HARD' | 'SOFT' | 'GRAY';
  enabled: boolean;
  version: number;
  hitCount: number;
  condition: string;
  missing: string[];
}

export interface EvalDefectSample {
  sampleNo: string;
  finding: string;
  defectId: string;
  score: number;
}

export interface EvalRow {
  id: string;
  code: string;
  type: 'SELF' | 'SPOT' | 'EXTERNAL';
  org: string;
  method: string;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | '';
  status: string;
  decisionMeetingNo: string;
  decisionAt: string;
  fileNo: string;
  fileAt: string;
  fileReturn: string;
  spotBy: string;
  agency: string;
  opinion: string;
  reportNo: string;
  defects: EvalDefectSample[];
}

export interface CoverageYear {
  covered: boolean;
  type: string;
  evalId: string;
}

export interface CoverageRow {
  id: string;
  subOrg: string;
  years: Record<number, CoverageYear>;
  overdue: boolean;
}

export interface AppraiseIndicator {
  name: string;
  weight: number;
  score: number;
}

export interface Appraise {
  id: string;
  year: number;
  objType: 'ORG' | 'POST_PERSON';
  objName: string;
  indicators: AppraiseIndicator[];
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  rankNo: number;
  resultUse: string;
  published: boolean;
}

export interface Interview {
  id: string;
  no: string;
  triggerType: string;
  objUnit: string;
  objPerson: string;
  problem: string;
  requirement: string;
  promise: string;
  deadline: string;
  status: 'ISSUED' | 'PROMISED' | 'TRACKING' | 'CLOSED';
  moveToPenalty: boolean;
}

export type Lamp = 'RED' | 'YELLOW' | 'GREEN';

export interface QuarterTrack {
  id: string;
  period: string;
  objType: string;
  objTitle: string;
  org: string;
  progress: number;
  nextPlan: string;
  issue: string;
  lamp: Lamp;
  lampReason: string;
  submitBy: string;
  submitAt: string;
  status: 'DRAFT' | 'SUBMITTED' | 'CONFIRMED';
  urgeFlag: boolean;
  overdue: boolean;
  hoursOverdue: number;
}

// ---------------- 状态映射 ----------------

export const NODE_STATUS_MAP: Record<NodeStatus, string> = {
  DONE: '完成',
  DOING: '进行中',
  DUE: '临期',
  OVERDUE: '逾期'
};

export const DEFECT_LEVEL_MAP: Record<DefectLevel, string> = {
  MAJOR: '重大缺陷',
  IMPORTANT: '重要缺陷',
  GENERAL: '一般缺陷'
};

export const LAMP_MAP: Record<Lamp, string> = {
  RED: '红灯',
  YELLOW: '黄灯',
  GREEN: '绿灯'
};

// ---------------- 内存状态 ----------------

export const icsState = reactive({
  cycleNodes: [] as CycleNode[],
  planTasks: [] as PlanTask[],
  nominees: [] as Nominee[],
  supervision: [] as SupervisionItem[],
  dutyMatrix: [] as DutyMatrix[],
  defects: [] as IcsDefect[],
  anchors: [] as AnchorStd[],
  walkthroughs: [] as Walkthrough[],
  isScans: [] as IsScan[],
  controlMatrix: [] as ControlMatrixRow[],
  embedRules: [] as EmbedRule[],
  evals: [] as EvalRow[],
  coverage: [] as CoverageRow[],
  appraises: [] as Appraise[],
  interviews: [] as Interview[],
  quarterTracks: [] as QuarterTrack[]
});

function seedCycleNodes(): void {
  icsState.cycleNodes = [
    {
      code: 'HANDBOOK_HQ',
      title: '集团手册修编发布',
      monthDay: '06-30',
      ownerLayer: '合规管理部门',
      status: 'DONE',
      note: '2026 版集团内控手册已发布备案'
    },
    {
      code: 'LOCALIZE',
      title: '子企业手册本地化',
      monthDay: '09-30',
      ownerLayer: '各子企业',
      status: 'DONE',
      note: '12 家子企业本地化手册已完成修订'
    },
    {
      code: 'QTR_TRACK',
      title: '季度跟踪监测',
      monthDay: '季度首周',
      ownerLayer: '内控归口部门',
      status: 'DOING',
      note: '2027Q1 跟踪填报进行中'
    },
    {
      code: 'RISK_ASSESS',
      title: '年度风险评估',
      monthDay: '11-30',
      ownerLayer: '风险归口部门',
      status: 'DUE',
      note: '两步法提名与排序即将截止'
    },
    {
      code: 'MAJOR_DEFECT',
      title: '重大缺陷认定',
      monthDay: '01-31',
      ownerLayer: '决策机构',
      status: 'DOING',
      note: '重大缺陷提交董事会/经理层认定中'
    },
    {
      code: 'APPRAISE',
      title: '内控履职考核',
      monthDay: '02-28',
      ownerLayer: '人力资源部门',
      status: 'DUE',
      note: '考核指标取数与排名待完成'
    },
    {
      code: 'SELF_EVAL',
      title: '自评报告编制',
      monthDay: '03-30',
      ownerLayer: '各单位',
      status: 'DOING',
      note: '单位自评与上级抽查并行推进'
    },
    {
      code: 'WORK_REPORT',
      title: '内控工作报告',
      monthDay: '04-30',
      ownerLayer: '内控归口部门',
      status: 'OVERDUE',
      note: '上年度工作报告尚未归档，需补正'
    }
  ];
}

function seedPlanTasks(): void {
  icsState.planTasks = [
    {
      id: 'TASK-2027-01',
      code: 'PLAN-001',
      source: 'CYCLE',
      nodeCode: 'LOCALIZE',
      title: '子企业手册本地化复核',
      org: '华南工程公司',
      owner: '陈志远',
      dueAt: '2027-01-15 18:00',
      progress: 100,
      overdue: false,
      urgeCount: 0,
      status: 'SUBMITTED'
    },
    {
      id: 'TASK-2027-02',
      code: 'PLAN-002',
      source: 'CYCLE',
      nodeCode: 'QTR_TRACK',
      title: '2027Q1 季度跟踪填报',
      org: '总部财务部',
      owner: '林晓梅',
      dueAt: '2027-01-20 18:00',
      progress: 62,
      overdue: false,
      urgeCount: 1,
      status: 'DOING'
    },
    {
      id: 'TASK-2027-03',
      code: 'PLAN-003',
      source: 'CYCLE',
      nodeCode: 'RISK_ASSESS',
      title: '风险评估提名材料汇总',
      org: '总部法务合规部',
      owner: '赵建国',
      dueAt: '2027-01-18 18:00',
      progress: 45,
      overdue: false,
      urgeCount: 2,
      status: 'DUE'
    },
    {
      id: 'TASK-2027-04',
      code: 'PLAN-004',
      source: 'MANUAL',
      nodeCode: 'MAJOR_DEFECT',
      title: '重大缺陷决策机构上会材料准备',
      org: '审计与风控部',
      owner: '孙立群',
      dueAt: '2027-01-25 12:00',
      progress: 30,
      overdue: false,
      urgeCount: 0,
      status: 'DOING'
    },
    {
      id: 'TASK-2027-05',
      code: 'PLAN-005',
      source: 'MANUAL',
      nodeCode: 'APPRAISE',
      title: '内控履职考核指标取数',
      org: '人力资源部',
      owner: '周雅琴',
      dueAt: '2027-02-20 18:00',
      progress: 20,
      overdue: false,
      urgeCount: 0,
      status: 'DOING'
    },
    {
      id: 'TASK-2027-06',
      code: 'PLAN-006',
      source: 'CYCLE',
      nodeCode: 'SELF_EVAL',
      title: '境外项目单位自评报告',
      org: '东南亚投资公司',
      owner: '吴海涛',
      dueAt: '2027-03-10 18:00',
      progress: 55,
      overdue: false,
      urgeCount: 0,
      status: 'DOING'
    },
    {
      id: 'TASK-2027-07',
      code: 'PLAN-007',
      source: 'CYCLE',
      nodeCode: 'WORK_REPORT',
      title: '2026 年度内控工作报告归档',
      org: '审计与风控部',
      owner: '郑丽华',
      dueAt: '2026-12-20 18:00',
      progress: 80,
      overdue: true,
      urgeCount: 3,
      status: 'OVERDUE'
    },
    {
      id: 'TASK-2027-08',
      code: 'PLAN-008',
      source: 'MANUAL',
      nodeCode: 'QTR_TRACK',
      title: '缺陷整改跟踪专项核查',
      org: '北方制造公司',
      owner: '黄志强',
      dueAt: '2027-01-12 18:00',
      progress: 100,
      overdue: false,
      urgeCount: 0,
      status: 'SUBMITTED'
    },
    {
      id: 'TASK-2027-09',
      code: 'PLAN-009',
      source: 'CYCLE',
      nodeCode: 'RISK_ASSESS',
      title: '海外合规风险专题评估',
      org: '国际业务部',
      owner: '马丽娟',
      dueAt: '2027-01-16 18:00',
      progress: 10,
      overdue: false,
      urgeCount: 1,
      status: 'DUE'
    }
  ];
}

function seedNominees(): void {
  icsState.nominees = [
    {
      id: 'NOM-01',
      org: '总部财务部',
      riskName: '大额资金支付审批与不相容职务分离不足',
      riskClass: '资金活动',
      impact: 4,
      likelihood: 3,
      score: 12,
      reason: '部分付款申请经办与复核由同一人完成',
      ownerLeader: '林晓梅',
      status: 'RANKED'
    },
    {
      id: 'NOM-02',
      org: '东南亚投资公司',
      riskName: '境外投资合规政策变动导致项目损失',
      riskClass: '境外经营',
      impact: 5,
      likelihood: 3,
      score: 15,
      reason: '所在国外汇与外资准入政策年度内调整',
      ownerLeader: '吴海涛',
      status: 'RANKED'
    },
    {
      id: 'NOM-03',
      org: '华南工程公司',
      riskName: '工程分包商遴选程序不规范',
      riskClass: '采购与分包',
      impact: 3,
      likelihood: 4,
      score: 12,
      reason: '招标文件评审记录不完整',
      ownerLeader: '陈志远',
      status: 'RANKED'
    },
    {
      id: 'NOM-04',
      org: '北方制造公司',
      riskName: '存货盘点差异长期未闭环',
      riskClass: '资产管理',
      impact: 3,
      likelihood: 3,
      score: 9,
      reason: '残次料处置审批链条偏长',
      ownerLeader: '黄志强',
      status: 'NOMINATED'
    },
    {
      id: 'NOM-05',
      org: '总部法务合规部',
      riskName: '贸易管制与出口合规清单命中风险',
      riskClass: '对外贸易',
      impact: 4,
      likelihood: 2,
      score: 8,
      reason: '部分客户涉及制裁敏感地区',
      ownerLeader: '赵建国',
      status: 'NOMINATED'
    },
    {
      id: 'NOM-06',
      org: '物流配送中心',
      riskName: '运输外包合同履约与保险覆盖不足',
      riskClass: '业务外包',
      impact: 2,
      likelihood: 3,
      score: 6,
      reason: '保险条款未覆盖极端天气情形',
      ownerLeader: '孙立群',
      status: 'NOMINATED'
    },
    {
      id: 'NOM-07',
      org: '南方贸易公司',
      riskName: '客户信用政策调整形成坏账风险',
      riskClass: '销售与收款',
      impact: 3,
      likelihood: 2,
      score: 6,
      reason: '账期放宽后逾期应收占比上升',
      ownerLeader: '周雅琴',
      status: 'NOMINATED'
    }
  ];
}

function seedSupervision(): void {
  icsState.supervision = [
    {
      id: 'SUP-01',
      docNo: 'JC-2026-118',
      sourceType: '内部审计',
      org: '北方制造公司',
      problemDesc: '采购合同未经法务会签即归档执行',
      problemClass: '合同管理',
      amount: 860,
      occurDate: '2026-11-08',
      secretLevel: 'INTERNAL',
      tags: ['合同', '法务会签'],
      status: 'DISPATCHED',
      handler: '审计与风控部',
      dispatched: 'DEFECT',
      feedback: '已生成缺陷草稿并转整改',
      dupGroup: 'G1'
    },
    {
      id: 'SUP-02',
      docNo: 'JC-2026-119',
      sourceType: '内部审计',
      org: '北方制造公司',
      problemDesc: '采购合同未会签法务即执行归档',
      problemClass: '合同管理',
      amount: 860,
      occurDate: '2026-11-12',
      secretLevel: 'INTERNAL',
      tags: ['合同'],
      status: 'NEW',
      handler: '审计与风控部',
      dispatched: '',
      feedback: '',
      dupGroup: 'G1'
    },
    {
      id: 'SUP-03',
      docNo: 'XJ-2026-042',
      sourceType: '纪检监察',
      org: '华南工程公司',
      problemDesc: '分包招标评分表存在涂改痕迹',
      problemClass: '招采管理',
      amount: 3200,
      occurDate: '2026-10-22',
      secretLevel: 'SECRET',
      tags: ['招采', '记录完整性'],
      status: 'FEEDBACK',
      handler: '纪检监察部',
      dispatched: 'CASE',
      feedback: '线索已移交案件核查',
      dupGroup: ''
    },
    {
      id: 'SUP-04',
      docNo: 'JR-2026-071',
      sourceType: '巡视检查',
      org: '东南亚投资公司',
      problemDesc: '境外分支机构印章使用登记不全',
      problemClass: '印章管理',
      amount: 0,
      occurDate: '2026-09-30',
      secretLevel: 'INTERNAL',
      tags: ['印章', '境外'],
      status: 'DISPATCHED',
      handler: '国际业务部',
      dispatched: 'RECTIFY',
      feedback: '整改方案已反馈',
      dupGroup: ''
    },
    {
      id: 'SUP-05',
      docNo: 'WG-2026-026',
      sourceType: '业务职能',
      org: '总部财务部',
      problemDesc: '银行对账余额调节表由非出纳人员复核的留痕缺失',
      problemClass: '资金活动',
      amount: 0,
      occurDate: '2026-11-15',
      secretLevel: 'PUBLIC',
      tags: ['资金', '复核'],
      status: 'NEW',
      handler: '财务部',
      dispatched: '',
      feedback: '',
      dupGroup: ''
    },
    {
      id: 'SUP-06',
      docNo: 'WS-2026-009',
      sourceType: '外部审计',
      org: '南方贸易公司',
      problemDesc: '收入确认时点与发货单匹配存在跨期',
      problemClass: '财务报告',
      amount: 540,
      occurDate: '2026-08-19',
      secretLevel: 'INTERNAL',
      tags: ['收入确认', '跨期'],
      status: 'CLOSED',
      handler: '财务部',
      dispatched: 'DEFECT',
      feedback: '缺陷已整改闭环',
      dupGroup: ''
    },
    {
      id: 'SUP-07',
      docNo: 'SF-2026-015',
      sourceType: '监管反馈',
      org: '物流配送中心',
      problemDesc: '外包服务商资质到期未更新即续签',
      problemClass: '业务外包',
      amount: 120,
      occurDate: '2026-11-02',
      secretLevel: 'PUBLIC',
      tags: ['外包', '资质'],
      status: 'DISPATCHED',
      handler: '采购部',
      dispatched: 'RECTIFY',
      feedback: '资质材料补正中',
      dupGroup: ''
    },
    {
      id: 'SUP-08',
      docNo: 'ZG-2026-033',
      sourceType: '自评发现',
      org: '北方制造公司',
      problemDesc: '仓管与发货岗位长期由同一人兼任',
      problemClass: '不相容职务',
      amount: 0,
      occurDate: '2026-11-28',
      secretLevel: 'PUBLIC',
      tags: ['SoD', '仓储'],
      status: 'NEW',
      handler: '人力资源部',
      dispatched: '',
      feedback: '',
      dupGroup: ''
    }
  ];
}

function seedDutyMatrix(): void {
  icsState.dutyMatrix = [
    {
      id: 'DUT-01',
      layer: '治理层',
      roleName: '董事会及审计委员会',
      dutyCode: 'DUTY-GOVERN',
      dutyDesc: '审议内控体系建设、重大缺陷认定与年度内控工作报告',
      raci: 'A',
      clauseRef: '基本规范 §12',
      conflict: false
    },
    {
      id: 'DUT-02',
      layer: '治理层',
      roleName: '经理层',
      dutyCode: 'DUTY-MGMT',
      dutyDesc: '组织内控体系有效运行，督促缺陷整改与资源保障',
      raci: 'R',
      clauseRef: '基本规范 §12',
      conflict: false
    },
    {
      id: 'DUT-03',
      layer: '一道防线',
      roleName: '业务部门及子企业',
      dutyCode: 'DUTY-BIZ',
      dutyDesc: '执行制度流程、管控风险并完成自评与整改',
      raci: 'R',
      clauseRef: '配套指引 §2',
      conflict: false
    },
    {
      id: 'DUT-04',
      layer: '二道防线',
      roleName: '内控合规归口部门',
      dutyCode: 'DUTY-COMP',
      dutyDesc: '组织体系建设、风险评估、缺陷认定标准维护与监督评价',
      raci: 'C',
      clauseRef: '配套指引 §3',
      conflict: false
    },
    {
      id: 'DUT-05',
      layer: '二道防线',
      roleName: '风险管理部门',
      dutyCode: 'DUTY-RISK',
      dutyDesc: '统筹风险信息归集、重大风险监测与应对策略跟踪',
      raci: 'C',
      clauseRef: 'ERM 指引 §4',
      conflict: false
    },
    {
      id: 'DUT-06',
      layer: '三道防线',
      roleName: '内部审计部门',
      dutyCode: 'DUTY-AUDIT',
      dutyDesc: '独立开展内控评价与监督，反馈缺陷与改进建议',
      raci: 'C',
      clauseRef: '基本规范 §15',
      conflict: false
    },
    {
      id: 'DUT-07',
      layer: '一道防线',
      roleName: '境外分支机构负责人',
      dutyCode: 'DUTY-OVERSEAS',
      dutyDesc: '落实所在地合规要求并报送境外内控信息',
      raci: 'R',
      clauseRef: '境外合规指引 §5',
      conflict: false
    },
    {
      id: 'DUT-08',
      layer: '二道防线',
      roleName: '财务部门',
      dutyCode: 'DUTY-FIN',
      dutyDesc: '资金活动、会计系统与财务报告内部控制执行',
      raci: 'C',
      clauseRef: '配套指引 §6',
      conflict: false
    },
    {
      id: 'DUT-09',
      layer: '三道防线',
      roleName: '纪检监察部门',
      dutyCode: 'DUTY-DISC',
      dutyDesc: '受理监督线索并按权限移送核查',
      raci: 'I',
      clauseRef: '廉洁从业规定 §3',
      conflict: false
    },
    {
      id: 'DUT-10',
      layer: '二道防线',
      roleName: '内控合规与内审负责人（同人）',
      dutyCode: 'DUTY-SEP',
      dutyDesc: '建设执行主体与评价主体分离校验：合规归口与内审负责人不得为同一人',
      raci: 'R',
      clauseRef: '配套指引 §3',
      conflict: true
    }
  ];
}

function seedDefects(): void {
  icsState.anchors = [
    {
      id: 'ANC-01',
      level: 'MAJOR',
      dimension: '战略与治理',
      anchorCode: 'GOV-01',
      anchorText: '董事/经理层决策程序缺失或重大事项未经集体决策',
      quantOp: 'ANY',
      quantValue: '命中即重大',
      clauseRef: '认定标准 §4.1'
    },
    {
      id: 'ANC-02',
      level: 'MAJOR',
      dimension: '人身安全',
      anchorCode: 'SAF-01',
      anchorText: '发生造成人员重伤以上或较大社会影响的安全事故',
      quantOp: 'ANY',
      quantValue: '命中即重大',
      clauseRef: '认定标准 §4.2'
    },
    {
      id: 'ANC-03',
      level: 'MAJOR',
      dimension: '资产损失',
      anchorCode: 'ASSET-01',
      anchorText: '单项资产损失超过年度净利润目标 5%',
      quantOp: 'GT',
      quantValue: '净利润 5%',
      clauseRef: '认定标准 §4.3'
    },
    {
      id: 'ANC-04',
      level: 'IMPORTANT',
      dimension: '频率',
      anchorCode: 'FREQ-01',
      anchorText: '同类控制偏差在年度内重复发生 3 次及以上',
      quantOp: 'GE',
      quantValue: '3 次',
      clauseRef: '认定标准 §5.1'
    },
    {
      id: 'ANC-05',
      level: 'IMPORTANT',
      dimension: '超支',
      anchorCode: 'OVER-01',
      anchorText: '预算执行超支率超过 8%',
      quantOp: 'GT',
      quantValue: '8%',
      clauseRef: '认定标准 §5.2'
    },
    {
      id: 'ANC-06',
      level: 'IMPORTANT',
      dimension: '财务报告',
      anchorCode: 'RPT-01',
      anchorText: '财务报表存在可纠正的重要错报且影响披露意见',
      quantOp: 'ANY',
      quantValue: '命中即重要',
      clauseRef: '认定标准 §5.3'
    },
    {
      id: 'ANC-07',
      level: 'IMPORTANT',
      dimension: '处罚级别',
      anchorCode: 'PEN-01',
      anchorText: '受到地市级以上行政处罚并影响经营资质',
      quantOp: 'ANY',
      quantValue: '命中即重要',
      clauseRef: '认定标准 §5.4'
    },
    {
      id: 'ANC-08',
      level: 'GENERAL',
      dimension: '频率',
      anchorCode: 'FREQ-02',
      anchorText: '控制偶发偏差且可在当期内自行纠正',
      quantOp: 'BETWEEN',
      quantValue: '1-2 次',
      clauseRef: '认定标准 §6.1'
    },
    {
      id: 'ANC-09',
      level: 'GENERAL',
      dimension: '营运中断',
      anchorCode: 'OPS-01',
      anchorText: '业务短暂中断未造成对外交付影响',
      quantOp: 'ANY',
      quantValue: '命中即一般',
      clauseRef: '认定标准 §6.2'
    },
    {
      id: 'ANC-10',
      level: 'GENERAL',
      dimension: '程序管理',
      anchorCode: 'ADM-01',
      anchorText: '审批留痕不完整但不影响实质判断',
      quantOp: 'ANY',
      quantValue: '命中即一般',
      clauseRef: '认定标准 §6.3'
    },
    {
      id: 'ANC-11',
      level: 'MAJOR',
      dimension: '舆情声誉',
      anchorCode: 'OPI-01',
      anchorText: '一级舆情事件导致集团形象重大受损',
      quantOp: 'ANY',
      quantValue: '命中即重大',
      clauseRef: '认定标准 §4.4'
    },
    {
      id: 'ANC-12',
      level: 'IMPORTANT',
      dimension: '利润影响',
      anchorCode: 'PROF-01',
      anchorText: '偏差事项影响营业利润占比超过 2%',
      quantOp: 'GT',
      quantValue: '2%',
      clauseRef: '认定标准 §5.5'
    }
  ];
  icsState.defects = [
    {
      id: 'DEF-2026-01',
      code: 'ICD-001',
      level: 'MAJOR',
      source: '上级抽查',
      org: '东南亚投资公司',
      title: '境外重大投资事项未经集体决策即实施',
      desc: '某境外并购项目先行付款后补决策程序，决策会议记录缺失，涉及金额较大。',
      anchors: [
        {
          dimension: '战略与治理',
          anchorText: '董事/经理层决策程序缺失或重大事项未经集体决策',
          actualValue: '未见集体决策记录'
        }
      ],
      suggestLevel: 'MAJOR',
      confirmLevel: '',
      confidence: 0.92,
      deviationReason: '',
      decisionMeetingNo: '',
      decisionAt: '',
      decisionBy: '',
      status: 'PENDING'
    },
    {
      id: 'DEF-2026-02',
      code: 'ICD-002',
      level: 'MAJOR',
      source: '外部审计',
      org: '南方贸易公司',
      title: '收入确认跨期形成重要错报',
      desc: '年末发货单与收入确认时点不匹配，跨期收入影响报表列报。',
      anchors: [
        {
          dimension: '财务报告',
          anchorText: '财务报表存在可纠正的重要错报且影响披露意见',
          actualValue: '错报金额占重要性水平以上'
        }
      ],
      suggestLevel: 'IMPORTANT',
      confirmLevel: 'MAJOR',
      confidence: 0.81,
      deviationReason: '结合错报性质与影响面，人工上调为重大缺陷',
      decisionMeetingNo: 'DM-2027-003',
      decisionAt: '2027-01-18',
      decisionBy: '审计委员会',
      status: 'CONFIRMED'
    },
    {
      id: 'DEF-2026-03',
      code: 'ICD-003',
      level: 'MAJOR',
      source: '自评发现',
      org: '北方制造公司',
      title: '安全事故造成人员重伤',
      desc: '厂区设备检修作业发生事故，致一名员工重伤，存在安全管控不到位。',
      anchors: [
        { dimension: '人身安全', anchorText: '发生造成人员重伤以上或较大社会影响的安全事故', actualValue: '重伤 1 人' }
      ],
      suggestLevel: 'MAJOR',
      confirmLevel: 'MAJOR',
      confidence: 0.95,
      deviationReason: '',
      decisionMeetingNo: 'DM-2027-001',
      decisionAt: '2027-01-10',
      decisionBy: '经理层',
      status: 'CONFIRMED'
    },
    {
      id: 'DEF-2026-04',
      code: 'ICD-004',
      level: 'IMPORTANT',
      source: '内部审计',
      org: '华南工程公司',
      title: '分包招标评分记录涂改且重复出现偏差',
      desc: '同类招采评分记录不规范事项年度内多次出现，评审留痕不完整。',
      anchors: [
        { dimension: '频率', anchorText: '同类控制偏差在年度内重复发生 3 次及以上', actualValue: '年度内 4 次' }
      ],
      suggestLevel: 'IMPORTANT',
      confirmLevel: '',
      confidence: 0.78,
      deviationReason: '',
      decisionMeetingNo: '',
      decisionAt: '',
      decisionBy: '',
      status: 'PENDING'
    },
    {
      id: 'DEF-2026-05',
      code: 'ICD-005',
      level: 'IMPORTANT',
      source: '巡视检查',
      org: '总部财务部',
      title: '预算执行超支率超过预警线',
      desc: '部分费用科目预算执行超支，审批与分析跟进不及时。',
      anchors: [{ dimension: '超支', anchorText: '预算执行超支率超过 8%', actualValue: '超支率 9.6%' }],
      suggestLevel: 'IMPORTANT',
      confirmLevel: '',
      confidence: 0.74,
      deviationReason: '',
      decisionMeetingNo: '',
      decisionAt: '',
      decisionBy: '',
      status: 'PENDING'
    },
    {
      id: 'DEF-2026-06',
      code: 'ICD-006',
      level: 'IMPORTANT',
      source: '监管反馈',
      org: '物流配送中心',
      title: '外包商资质问题受到行政处罚',
      desc: '外包服务商被主管部门处罚，牵连我方运输业务资质复核。',
      anchors: [
        {
          dimension: '处罚级别',
          anchorText: '受到地市级以上行政处罚并影响经营资质',
          actualValue: '地市级行政处罚 1 起'
        }
      ],
      suggestLevel: 'GENERAL',
      confirmLevel: 'IMPORTANT',
      confidence: 0.69,
      deviationReason: '处罚影响经营资质，人工上调为重要缺陷',
      decisionMeetingNo: '',
      decisionAt: '',
      decisionBy: '',
      status: 'PENDING'
    },
    {
      id: 'DEF-2026-07',
      code: 'ICD-007',
      level: 'GENERAL',
      source: '自评发现',
      org: '南方贸易公司',
      title: '对账复核留痕偶发缺失',
      desc: '个别银行余额调节表复核签字后补，偶发偏差可当期纠正。',
      anchors: [{ dimension: '频率', anchorText: '控制偶发偏差且可在当期内自行纠正', actualValue: '年度内 1 次' }],
      suggestLevel: 'GENERAL',
      confirmLevel: 'GENERAL',
      confidence: 0.88,
      deviationReason: '',
      decisionMeetingNo: '',
      decisionAt: '',
      decisionBy: '',
      status: 'CONFIRMED'
    },
    {
      id: 'DEF-2026-08',
      code: 'ICD-008',
      level: 'GENERAL',
      source: '内部审计',
      org: '北方制造公司',
      title: '仓储发货岗位兼任记录不完整',
      desc: '岗位分工调整过程中兼任说明留痕不完整，未造成资产损失。',
      anchors: [
        { dimension: '程序管理', anchorText: '审批留痕不完整但不影响实质判断', actualValue: '兼任说明缺失 1 份' }
      ],
      suggestLevel: 'GENERAL',
      confirmLevel: '',
      confidence: 0.83,
      deviationReason: '',
      decisionMeetingNo: '',
      decisionAt: '',
      decisionBy: '',
      status: 'PENDING'
    }
  ];
}

function seedWalkthroughs(): void {
  icsState.walkthroughs = [
    {
      id: 'WT-01',
      code: 'WT-2026-01',
      flowId: 'FLOW-PAY',
      controlName: '大额资金支付分级审批',
      testMode: 'WALK',
      sampleCount: 2,
      sampleBasis: '人工控制·季度频率，按样本量规则取 2 份',
      trail: [
        { node: '申请发起', at: '2026-11-10 09:20', by: '出纳' },
        { node: '部门复核', at: '2026-11-10 11:05', by: '会计' },
        { node: '分级审批', at: '2026-11-11 10:30', by: '财务负责人' }
      ],
      designResult: '控制设计有效',
      execResult: '执行有效',
      conclusion: 'EFFECTIVE',
      defectId: '',
      testBy: '审计与风控部',
      testAt: '2026-12-05',
      attachments: [
        { name: '付款凭证 PZ-2026-1188.pdf', type: '凭证', missing: false },
        { name: '银行对账单 10 月.pdf', type: '对账单', missing: false }
      ]
    },
    {
      id: 'WT-02',
      code: 'WT-2026-02',
      flowId: 'FLOW-PUR',
      controlName: '分包商遴选与评审',
      testMode: 'WALK',
      sampleCount: 5,
      sampleBasis: '人工控制·周频率，按样本量规则取 5 份',
      trail: [
        { node: '需求立项', at: '2026-10-08 14:00', by: '采购部' },
        { node: '招标评审', at: '2026-10-15 16:20', by: '评审小组' },
        { node: '定标审批', at: '2026-10-18 09:40', by: '分管领导' }
      ],
      designResult: '评审记录控制存在缺陷',
      execResult: '执行存在偏差',
      conclusion: 'DEFICIENT_EXEC',
      defectId: 'DEF-2026-04',
      testBy: '内部审计部',
      testAt: '2026-12-08',
      attachments: [
        { name: '分包招标文件 ZB-2026-031.pdf', type: '单据', missing: false },
        { name: '评分表扫描件.pdf', type: '单据', missing: true }
      ]
    },
    {
      id: 'WT-03',
      code: 'WT-2026-03',
      flowId: 'FLOW-SEAL',
      controlName: '境外印章使用登记',
      testMode: 'RE_TEST',
      sampleCount: 1,
      sampleBasis: '系统自动控制，样本量取 1 份',
      trail: [
        { node: '用印申请', at: '2026-11-20 10:00', by: '境外机构' },
        { node: '用印审批', at: '2026-11-20 15:30', by: '机构负责人' }
      ],
      designResult: '设计基本有效',
      execResult: '登记留痕不全',
      conclusion: 'DEFICIENT_EXEC',
      defectId: '',
      testBy: '国际业务部',
      testAt: '2026-12-10',
      attachments: [{ name: '用印登记表扫描件.pdf', type: '其他', missing: true }]
    },
    {
      id: 'WT-04',
      code: 'WT-2026-04',
      flowId: 'FLOW-INV',
      controlName: '存货盘点与差异处理',
      testMode: 'WALK',
      sampleCount: 2,
      sampleBasis: '人工控制·月度频率，按样本量规则取 2 份',
      trail: [
        { node: '盘点执行', at: '2026-11-25 09:00', by: '仓库管理员' },
        { node: '差异复核', at: '2026-11-26 14:10', by: '财务会计' }
      ],
      designResult: '控制设计有效',
      execResult: '执行有效',
      conclusion: 'EFFECTIVE',
      defectId: '',
      testBy: '审计与风控部',
      testAt: '2026-12-12',
      attachments: [
        { name: '盘点表 PD-2026-11.xlsx', type: '单据', missing: false },
        { name: '差异处理审批单.pdf', type: '单据', missing: false }
      ]
    }
  ];
}

function seedIsScans(): void {
  icsState.isScans = [
    {
      id: 'SCN-01',
      org: '总部财务部',
      systemName: '资金管理系统',
      itemType: '流程',
      checkItem: '付款流程节点是否与授权矩阵一致',
      result: 'OK',
      problem: '',
      checker: '内控合规部',
      checkAt: '2026-12-06'
    },
    {
      id: 'SCN-02',
      org: '华南工程公司',
      systemName: '采购招采系统',
      itemType: '权限',
      checkItem: '评标人账号是否存在交叉授权',
      result: 'NG',
      problem: '同一账号被两名评审人共用',
      checker: '信息安全部',
      checkAt: '2026-12-06'
    },
    {
      id: 'SCN-03',
      org: '东南亚投资公司',
      systemName: '境外业务台账系统',
      itemType: '未嵌入',
      checkItem: '合规校验规则是否嵌入业务流程',
      result: 'NG',
      problem: '国别合规清单未在系统内强制拦截',
      checker: '内控合规部',
      checkAt: '2026-12-07'
    },
    {
      id: 'SCN-04',
      org: '北方制造公司',
      systemName: '仓储管理系统',
      itemType: '权限',
      checkItem: '仓管与发货岗位权限是否分离',
      result: 'OK',
      problem: '',
      checker: '信息安全部',
      checkAt: '2026-12-08'
    },
    {
      id: 'SCN-05',
      org: '南方贸易公司',
      systemName: '合同管理系统',
      itemType: '流程',
      checkItem: '法务会签节点是否强制前置',
      result: 'NG',
      problem: '法务会签可被跳过归档',
      checker: '内控合规部',
      checkAt: '2026-12-09'
    },
    {
      id: 'SCN-06',
      org: '物流配送中心',
      systemName: '外包管理系统',
      itemType: '未嵌入',
      checkItem: '资质到期预警是否自动触发',
      result: 'OK',
      problem: '',
      checker: '采购部',
      checkAt: '2026-12-10'
    }
  ];
}

function seedControlMatrix(): void {
  const rows: Array<[string, string, string, number[]]> = [
    ['KC-01', '大额支付分级审批', '资金活动', [1, 1, 1, 1, 1, 0, 0]],
    ['KC-02', '分包商遴选评审', '招采管理', [1, 1, 0, 0, 0, 1, 0]],
    ['KC-03', '合同法务会签', '合同管理', [1, 1, 0, 0, 0, 0, 1]],
    ['KC-04', '存货定期盘点', '资产管理', [1, 0, 1, 1, 1, 0, 0]],
    ['KC-05', '境外印章登记', '境外经营', [1, 1, 0, 0, 0, 0, 0]],
    ['KC-06', '客户信用额度复核', '销售收款', [1, 1, 0, 1, 0, 1, 0]],
    ['KC-07', '费用预算执行分析', '预算管理', [0, 1, 0, 1, 1, 1, 1]],
    ['KC-08', '舞弊风险举报保护', '廉洁合规', [1, 0, 0, 0, 0, 0, 1]]
  ];
  icsState.controlMatrix = rows.map((r, idx) => ({
    id: `CM-${String(idx + 1).padStart(2, '0')}`,
    controlNo: r[0],
    controlName: r[1],
    domain: r[2],
    measures: r[3].map(Boolean),
    embedPolicy: idx % 2 === 0,
    embedSystem: idx % 3 !== 0,
    automation: idx % 2 === 0 ? ('AUTO' as const) : ('MANUAL' as const),
    keyControl: idx < 4
  }));
}

function seedEmbedRules(): void {
  icsState.embedRules = [
    {
      id: 'ER-01',
      code: 'EMB-OVER-01',
      ruleType: '越权审批',
      bizType: '资金支付',
      mode: 'HARD',
      enabled: true,
      version: 3,
      hitCount: 12,
      condition: '支付金额超过岗位授权上限',
      missing: ['授权审批记录']
    },
    {
      id: 'ER-02',
      code: 'EMB-PROC-01',
      ruleType: '越程序',
      bizType: '合同签订',
      mode: 'HARD',
      enabled: true,
      version: 2,
      hitCount: 8,
      condition: '前置法务会签节点未完成',
      missing: ['法务会签意见']
    },
    {
      id: 'ER-03',
      code: 'EMB-MAT-01',
      ruleType: '材料不健全',
      bizType: '采购立项',
      mode: 'SOFT',
      enabled: true,
      version: 1,
      hitCount: 15,
      condition: '必备附件类型不齐',
      missing: ['需求说明书', '预算依据']
    },
    {
      id: 'ER-04',
      code: 'EMB-OVER-02',
      ruleType: '越权审批',
      bizType: '境外投资',
      mode: 'GRAY',
      enabled: true,
      version: 1,
      hitCount: 4,
      condition: '超分管领导审批权限',
      missing: ['集体决策记录']
    },
    {
      id: 'ER-05',
      code: 'EMB-MAT-02',
      ruleType: '材料不健全',
      bizType: '资产处置',
      mode: 'SOFT',
      enabled: false,
      version: 2,
      hitCount: 6,
      condition: '评估与鉴证材料缺失',
      missing: ['评估报告']
    },
    {
      id: 'ER-06',
      code: 'EMB-PROC-02',
      ruleType: '越程序',
      bizType: '招标定标',
      mode: 'GRAY',
      enabled: true,
      version: 1,
      hitCount: 3,
      condition: '评分表关键字段空缺',
      missing: ['评分汇总表']
    }
  ];
}

function seedEvals(): void {
  icsState.evals = [
    {
      id: 'EVA-01',
      code: 'EVA-SELF-01',
      type: 'SELF',
      org: '华南工程公司',
      method: '单位自评 + 部门复核',
      score: 86,
      grade: 'B',
      status: '已备案',
      decisionMeetingNo: '',
      decisionAt: '',
      fileNo: 'IC-FILE-2026-011',
      fileAt: '2026-12-18',
      fileReturn: '',
      spotBy: '',
      agency: '',
      opinion: '',
      reportNo: '',
      defects: []
    },
    {
      id: 'EVA-02',
      code: 'EVA-SELF-02',
      type: 'SELF',
      org: '东南亚投资公司',
      method: '单位自评 + 境外专项核查',
      score: 74,
      grade: 'C',
      status: '待批准',
      decisionMeetingNo: 'DM-2027-004',
      decisionAt: '',
      fileNo: '',
      fileAt: '',
      fileReturn: '',
      spotBy: '',
      agency: '',
      opinion: '',
      reportNo: '',
      defects: []
    },
    {
      id: 'EVA-03',
      code: 'EVA-SELF-03',
      type: 'SELF',
      org: '北方制造公司',
      method: '单位自评 + 部门复核',
      score: 91,
      grade: 'A',
      status: '已备案',
      decisionMeetingNo: '',
      decisionAt: '',
      fileNo: 'IC-FILE-2026-014',
      fileAt: '2026-12-20',
      fileReturn: '',
      spotBy: '',
      agency: '',
      opinion: '',
      reportNo: '',
      defects: []
    },
    {
      id: 'EVA-04',
      code: 'EVA-SELF-04',
      type: 'SELF',
      org: '物流配送中心',
      method: '单位自评',
      score: 68,
      grade: 'D',
      status: '退回',
      decisionMeetingNo: '',
      decisionAt: '',
      fileNo: '',
      fileAt: '',
      fileReturn: '自评证据材料不足，需补充外包资质与整改留痕后重新报送',
      spotBy: '',
      agency: '',
      opinion: '',
      reportNo: '',
      defects: []
    },
    {
      id: 'EVA-05',
      code: 'EVA-SPOT-01',
      type: 'SPOT',
      org: '南方贸易公司',
      method: '上级抽查 · 控制与流程抽样',
      score: 79,
      grade: 'B',
      status: '评价完成',
      decisionMeetingNo: '',
      decisionAt: '',
      fileNo: '',
      fileAt: '',
      fileReturn: '',
      spotBy: '审计与风控部',
      agency: '',
      opinion: '',
      reportNo: '',
      defects: [
        { sampleNo: 'SP-01', finding: '收入确认跨期，样本支持性文件不足', defectId: 'DEF-2026-02', score: 65 },
        { sampleNo: 'SP-02', finding: '对账复核留痕偶发缺失', defectId: 'DEF-2026-07', score: 80 }
      ]
    },
    {
      id: 'EVA-06',
      code: 'EVA-SPOT-02',
      type: 'SPOT',
      org: '总部财务部',
      method: '上级抽查 · 资金与系统权限抽样',
      score: 83,
      grade: 'B',
      status: '评价完成',
      decisionMeetingNo: '',
      decisionAt: '',
      fileNo: '',
      fileAt: '',
      fileReturn: '',
      spotBy: '内控合规部',
      agency: '',
      opinion: '',
      reportNo: '',
      defects: [{ sampleNo: 'SP-03', finding: '预算执行分析跟进不及时', defectId: 'DEF-2026-05', score: 72 }]
    },
    {
      id: 'EVA-07',
      code: 'EVA-EXT-01',
      type: 'EXTERNAL',
      org: '集团本部',
      method: '外部会计师事务所内控专项审计',
      score: 88,
      grade: 'B',
      status: '报告已登记',
      decisionMeetingNo: '',
      decisionAt: '',
      fileNo: '',
      fileAt: '',
      fileReturn: '',
      spotBy: '',
      agency: '华信会计师事务所',
      opinion: '内控体系整体有效，存在少量重要缺陷',
      reportNo: 'IC-AUD-2026-008',
      defects: []
    },
    {
      id: 'EVA-08',
      code: 'EVA-EXT-02',
      type: 'EXTERNAL',
      org: '东南亚投资公司',
      method: '境外合规专项外部评价',
      score: 71,
      grade: 'C',
      status: '报告已登记',
      decisionMeetingNo: '',
      decisionAt: '',
      fileNo: '',
      fileAt: '',
      fileReturn: '',
      spotBy: '',
      agency: '跨境合规咨询机构',
      opinion: '境外合规嵌入不足，需补强制度与系统管控',
      reportNo: 'IC-AUD-2026-012',
      defects: []
    }
  ];
}

function seedCoverage(): void {
  // eslint-disable-next-line max-params -- 演示数据构造器按字段位置传参可读性更好，仅本函数内使用
  function mk(id: string, org: string, y25: [boolean, string, string], y26: [boolean, string, string], y27: [boolean, string, string], overdue: boolean): CoverageRow {
    return {
      id,
      subOrg: org,
      overdue,
      years: {
        2025: { covered: y25[0], type: y25[1], evalId: y25[2] },
        2026: { covered: y26[0], type: y26[1], evalId: y26[2] },
        2027: { covered: y27[0], type: y27[1], evalId: y27[2] }
      }
    };
  }
  icsState.coverage = [
    mk('COV-01', '华南工程公司', [true, '境内资产', 'EVA-01'], [true, '境内资产', 'EVA-01'], [false, '', ''], false),
    mk('COV-02', '北方制造公司', [true, '境内资产', 'EVA-03'], [true, '境内资产', 'EVA-03'], [false, '', ''], false),
    mk('COV-03', '南方贸易公司', [false, '', ''], [true, '境内资产', 'EVA-05'], [false, '', ''], false),
    mk('COV-04', '东南亚投资公司', [true, '境外项目', 'EVA-08'], [true, '境外资产', 'EVA-02'], [false, '', ''], false),
    mk('COV-05', '物流配送中心', [false, '', ''], [false, '', ''], [false, '', ''], true),
    mk('COV-06', '西南分公司', [false, '', ''], [false, '', ''], [false, '', ''], true),
    mk('COV-07', '北方贸易子公司', [true, '境内资产', 'EVA-SELF-01'], [false, '', ''], [false, '', ''], false),
    mk(
      'COV-08',
      '海外欧洲项目公司',
      [true, '境外项目', 'EVA-EXT-01'],
      [true, '境外项目', 'EVA-EXT-01'],
      [false, '', ''],
      false
    )
  ];
}

function seedAppraise(): void {
  icsState.appraises = [
    {
      id: 'APP-01',
      year: 2026,
      objType: 'ORG',
      objName: '华南工程公司',
      indicators: [
        { name: '按时报送率', weight: 30, score: 88 },
        { name: '缺陷整改及时率', weight: 30, score: 82 },
        { name: '监督评价得分', weight: 25, score: 86 },
        { name: 'SoD 合规率', weight: 15, score: 90 }
      ],
      score: 86,
      grade: 'B',
      rankNo: 2,
      resultUse: '纳入年度经营业绩考核',
      published: true
    },
    {
      id: 'APP-02',
      year: 2026,
      objType: 'ORG',
      objName: '北方制造公司',
      indicators: [
        { name: '按时报送率', weight: 30, score: 92 },
        { name: '缺陷整改及时率', weight: 30, score: 90 },
        { name: '监督评价得分', weight: 25, score: 91 },
        { name: 'SoD 合规率', weight: 15, score: 88 }
      ],
      score: 91,
      grade: 'A',
      rankNo: 1,
      resultUse: '考核评优优先',
      published: true
    },
    {
      id: 'APP-03',
      year: 2026,
      objType: 'ORG',
      objName: '东南亚投资公司',
      indicators: [
        { name: '按时报送率', weight: 30, score: 70 },
        { name: '缺陷整改及时率', weight: 30, score: 66 },
        { name: '监督评价得分', weight: 25, score: 74 },
        { name: 'SoD 合规率', weight: 15, score: 72 }
      ],
      score: 70,
      grade: 'C',
      rankNo: 3,
      resultUse: '约谈提醒并限期改进',
      published: true
    },
    {
      id: 'APP-04',
      year: 2026,
      objType: 'POST_PERSON',
      objName: '总部财务部负责人',
      indicators: [
        { name: '按时报送率', weight: 30, score: 85 },
        { name: '缺陷整改及时率', weight: 30, score: 80 },
        { name: '监督评价得分', weight: 25, score: 83 },
        { name: '承诺签署率', weight: 15, score: 100 }
      ],
      score: 85,
      grade: 'B',
      rankNo: 1,
      resultUse: '纳入个人绩效合约',
      published: false
    }
  ];
  icsState.interviews = [
    {
      id: 'INT-01',
      no: 'ITV-2026-01',
      triggerType: '考核排名靠后',
      objUnit: '东南亚投资公司',
      objPerson: '机构负责人',
      problem: '境外内控自评与整改多项指标排名末位',
      requirement: '三个月内提交境外内控补强方案并完成缺陷整改',
      promise: '已承诺按季度报送整改进展',
      deadline: '2027-03-31',
      status: 'TRACKING',
      moveToPenalty: false
    },
    {
      id: 'INT-02',
      no: 'ITV-2026-02',
      triggerType: '重大缺陷',
      objUnit: '北方制造公司',
      objPerson: '安全分管负责人',
      problem: '安全事故暴露现场管控不到位',
      requirement: '完善作业许可与监护流程并组织全员培训',
      promise: '',
      deadline: '2027-02-28',
      status: 'ISSUED',
      moveToPenalty: false
    }
  ];
}

function seedQuarterTracks(): void {
  // eslint-disable-next-line max-params -- 演示数据构造器按字段位置传参可读性更好，仅本函数内使用
  function mk(id: string, period: string, objType: string, objTitle: string, org: string, progress: number, nextPlan: string, issue: string, lamp: Lamp, lampReason: string, submitBy: string, status: QuarterTrack['status'], urgeFlag: boolean, overdue: boolean, hoursOverdue: number): QuarterTrack {
    return {
      id,
      period,
      objType,
      objTitle,
      org,
      progress,
      nextPlan,
      issue,
      lamp,
      lampReason,
      submitBy,
      submitAt: status === 'DRAFT' ? '' : '2027-01-15 16:30',
      status,
      urgeFlag,
      overdue,
      hoursOverdue
    };
  }
  icsState.quarterTracks = [
    mk(
      'QT-01',
      '2027Q1',
      '缺陷整改',
      '境外印章登记不全整改',
      '东南亚投资公司',
      65,
      '补全用印台账并纳入系统强制校验',
      '境外人员配合度需提升',
      'YELLOW',
      '整改进度滞后于季度计划',
      '吴海涛',
      'SUBMITTED',
      false,
      false,
      0
    ),
    mk(
      'QT-02',
      '2027Q1',
      '重大风险',
      '境外投资合规政策变动应对',
      '东南亚投资公司',
      40,
      '更新国别合规清单并复核在执行项目',
      '部分项目应对措施未落地',
      'RED',
      '措施落实率低于阈值且接近截止',
      '马丽娟',
      'SUBMITTED',
      true,
      false,
      0
    ),
    mk(
      'QT-03',
      '2027Q1',
      '缺陷整改',
      '分包招标记录规范整改',
      '华南工程公司',
      80,
      '完成评分表归档与评审留痕补正',
      '',
      'GREEN',
      '按计划推进，无重大偏差',
      '陈志远',
      'CONFIRMED',
      false,
      false,
      0
    ),
    mk(
      'QT-04',
      '2027Q1',
      '重大风险',
      '客户信用政策调整坏账风险',
      '南方贸易公司',
      55,
      '收紧逾期客户账期并加强催收',
      '逾期应收占比仍偏高',
      'YELLOW',
      '轻微滞后，需关注回款进度',
      '周雅琴',
      'DRAFT',
      false,
      false,
      0
    ),
    mk(
      'QT-05',
      '2027Q1',
      '缺陷整改',
      '对账复核留痕补正',
      '南方贸易公司',
      90,
      '完成调节表复核签字留痕检查',
      '',
      'GREEN',
      '已按期完成整改',
      '林晓梅',
      'CONFIRMED',
      false,
      false,
      0
    ),
    mk(
      'QT-06',
      '2027Q1',
      '重大风险',
      '贸易管制清单命中风险监测',
      '总部法务合规部',
      30,
      '完成客户与交易对手制裁名单复核',
      '名单复核尚未启动',
      'RED',
      '逾期未提交阶段进展',
      '赵建国',
      'DRAFT',
      true,
      true,
      26
    ),
    mk(
      'QT-07',
      '2027Q1',
      '缺陷整改',
      '预算执行分析跟进',
      '总部财务部',
      70,
      '完善费用科目月度分析与预警',
      '',
      'YELLOW',
      '分析频次未达月度要求',
      '林晓梅',
      'SUBMITTED',
      false,
      false,
      0
    ),
    mk(
      'QT-08',
      '2027Q1',
      '重大风险',
      '外包服务商资质与履约',
      '物流配送中心',
      75,
      '更新服务商资质档案并续签合规条款',
      '',
      'GREEN',
      '资质材料已补正',
      '孙立群',
      'CONFIRMED',
      false,
      false,
      0
    ),
    mk(
      'QT-09',
      '2027Q1',
      '缺陷整改',
      '存货盘点差异闭环',
      '北方制造公司',
      50,
      '完成残次料处置审批与台账核销',
      '处置链条偏长',
      'YELLOW',
      '差异闭环滞后于计划',
      '黄志强',
      'DRAFT',
      false,
      false,
      0
    ),
    mk(
      'QT-10',
      '2027Q1',
      '重大风险',
      '资金支付不相容职务分离',
      '总部财务部',
      85,
      '完成岗位与权限复核并修正共用账号',
      '',
      'GREEN',
      '分离整改基本到位',
      '林晓梅',
      'CONFIRMED',
      false,
      false,
      0
    ),
    mk(
      'QT-11',
      '2027Q1',
      '缺陷整改',
      '采购合同法务会签补正',
      '北方制造公司',
      20,
      '回溯未会签合同并补充法务意见',
      '历史合同数量较多',
      'RED',
      '逾期未提交整改安排',
      '黄志强',
      'DRAFT',
      true,
      true,
      12
    ),
    mk(
      'QT-12',
      '2027Q1',
      '重大风险',
      '运输外包保险覆盖不足',
      '物流配送中心',
      60,
      '推动保险条款覆盖极端天气情形',
      '',
      'YELLOW',
      '方案沟通中，进度一般',
      '孙立群',
      'SUBMITTED',
      false,
      false,
      0
    )
  ];
}

export function resetIcsCoreDemo(): void {
  seedCycleNodes();
  seedPlanTasks();
  seedNominees();
  seedSupervision();
  seedDutyMatrix();
  seedDefects();
  seedWalkthroughs();
  seedIsScans();
  seedControlMatrix();
  seedEmbedRules();
  seedEvals();
  seedCoverage();
  seedAppraise();
  seedQuarterTracks();
}

resetIcsCoreDemo();

// ---------------- 通用工具 ----------------

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 年度计划 / 节点 ----------------

export function cycleNodes(): CycleNode[] {
  return icsState.cycleNodes;
}

export function planTaskPage(query: {
  keyword?: string;
  org?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PlanTask> {
  const text = (query.keyword || '').trim().toLowerCase();
  const list = icsState.planTasks.filter(t => {
    if (query.org && t.org !== query.org) return false;
    if (query.status && t.status !== query.status) return false;
    if (text && !`${t.title} ${t.org} ${t.owner}`.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function urgeTask(id: string): void {
  const t = icsState.planTasks.find(x => x.id === id);
  if (!t) throw new Error('任务不存在');
  t.urgeCount += 1;
  if (t.status === 'DOING' || t.status === 'DUE') t.progress = Math.min(100, t.progress + 5);
}

// ---------------- 风险评估提名 ----------------

export function nominees(): Nominee[] {
  return [...icsState.nominees].sort((a, b) => b.score - a.score);
}

export function rankNominees(): Nominee[] {
  icsState.nominees.forEach(n => (n.status = 'RANKED'));
  return nominees();
}

// ---------------- 监督共享 ----------------

export function supervisionPage(query: {
  sourceType?: string;
  secretLevel?: string;
  keyword?: string;
}): SupervisionItem[] {
  return icsState.supervision.filter(s => {
    if (query.sourceType && s.sourceType !== query.sourceType) return false;
    if (query.secretLevel && s.secretLevel !== query.secretLevel) return false;
    const text = (query.keyword || '').trim().toLowerCase();
    if (text && !`${s.docNo} ${s.problemDesc} ${s.org}`.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function dispatchItem(id: string, target: DispatchTarget): void {
  const s = icsState.supervision.find(x => x.id === id);
  if (!s) throw new Error('线索不存在');
  if (s.dispatched) throw new Error('该线索已分发，不可重复操作');
  s.dispatched = target;
  s.status = 'DISPATCHED';
  s.feedback = '已推送目标域生成草稿，待回填业务编号';
}

export function duplicateGroups(): Array<{ group: string; count: number }> {
  const map = new Map<string, number>();
  icsState.supervision.forEach(s => {
    if (s.dupGroup) map.set(s.dupGroup, (map.get(s.dupGroup) || 0) + 1);
  });
  return [...map.entries()].map(([group, count]) => ({ group, count }));
}

// ---------------- 职责矩阵 ----------------

export function dutyMatrix(): DutyMatrix[] {
  return icsState.dutyMatrix;
}

// ---------------- 缺陷认定 ----------------

export function defectPage(query: {
  level?: string;
  source?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<IcsDefect> {
  const text = (query.keyword || '').trim().toLowerCase();
  const list = icsState.defects.filter(d => {
    if (query.level && d.level !== query.level) return false;
    if (query.source && d.source !== query.source) return false;
    if (text && !`${d.title} ${d.org} ${d.code}`.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function defectDetail(id: string): IcsDefect {
  const d = icsState.defects.find(x => x.id === id);
  if (!d) throw new Error('缺陷不存在');
  return { ...d, anchors: [...d.anchors] };
}

export function confirmDefect(
  id: string,
  cmd: { confirmLevel: DefectLevel; deviationReason: string; meetingNo: string; meetingAt: string; meetingBy: string }
): void {
  const d = icsState.defects.find(x => x.id === id);
  if (!d) throw new Error('缺陷不存在');
  if (!cmd.confirmLevel) throw new Error('请选择确认等级');
  if (cmd.confirmLevel !== d.suggestLevel && !cmd.deviationReason.trim()) {
    throw new Error('改级必须填写偏离理由');
  }
  if (cmd.confirmLevel === 'MAJOR' && !cmd.meetingNo.trim()) {
    throw new Error('重大缺陷须填写决策机构认定会议号');
  }
  d.confirmLevel = cmd.confirmLevel;
  d.deviationReason = cmd.deviationReason.trim();
  d.decisionMeetingNo = cmd.meetingNo.trim();
  d.decisionAt = cmd.meetingAt.trim();
  d.decisionBy = cmd.meetingBy.trim();
  d.status = 'CONFIRMED';
}

export function anchorStandards(): AnchorStd[] {
  return icsState.anchors;
}

// ---------------- 穿行测试 / 排查 / 矩阵 / 规则 ----------------

export function walkthroughList(): Walkthrough[] {
  return icsState.walkthroughs;
}

export function calcSample(
  controlType: 'AUTO' | 'MANUAL',
  frequency: string,
  annualCount: number
): { samples: number; basis: string } {
  if (controlType === 'AUTO') return { samples: 1, basis: '系统自动控制按年度取 1 份样本核验控制点运行' };
  const table: Record<string, { samples: number; basis: string }> = {
    ANNUAL: { samples: 1, basis: '人工控制·年度频率，样本量取 1 份' },
    QUARTERLY: { samples: 2, basis: '人工控制·季度频率，样本量取 2 份' },
    MONTHLY: { samples: 2, basis: '人工控制·月度频率，样本量取 2 份' },
    WEEKLY: { samples: 5, basis: '人工控制·周频率，样本量取 5 份' },
    DAILY: { samples: 15, basis: '人工控制·每日频率，样本量取 15 份' },
    MULTI_DAILY: { samples: 25, basis: '人工控制·一日多次，样本量取 25 份' }
  };
  if (table[frequency]) return table[frequency];
  // 不定期：按全年次数归并档位
  if (annualCount <= 0) return { samples: 0, basis: '全年无发生事项，本期不安排样本测试' };
  if (annualCount <= 2) return { samples: 1, basis: '不定期·全年 1-2 次，归入年度频率档，样本量取 1 份' };
  if (annualCount <= 11) return { samples: 2, basis: '不定期·全年 3-11 次，归入月度频率档，样本量取 2 份' };
  if (annualCount <= 51) return { samples: 5, basis: '不定期·全年 12-51 次，归入周频率档，样本量取 5 份' };
  return { samples: 15, basis: '不定期·全年 52 次以上，归入每日频率档，样本量取 15 份' };
}

export function scanList(): IsScan[] {
  return icsState.isScans;
}

export function toggleScanResult(id: string): void {
  const s = icsState.isScans.find(x => x.id === id);
  if (!s) throw new Error('排查记录不存在');
  s.result = s.result === 'OK' ? 'NG' : 'OK';
  if (s.result === 'OK') s.problem = '';
}

export function controlMatrix(): ControlMatrixRow[] {
  return icsState.controlMatrix;
}

export function embedRules(): EmbedRule[] {
  return icsState.embedRules;
}

export function toggleRule(id: string): void {
  const r = icsState.embedRules.find(x => x.id === id);
  if (!r) throw new Error('规则不存在');
  r.enabled = !r.enabled;
}

// ---------------- 监督评价 / 全覆盖 / 考核 ----------------

export function evalList(type?: string): EvalRow[] {
  return type ? icsState.evals.filter(e => e.type === type) : icsState.evals;
}

export function approveEval(id: string, meetingNo: string): void {
  const e = icsState.evals.find(x => x.id === id);
  if (!e) throw new Error('评价记录不存在');
  if (!meetingNo.trim()) throw new Error('批准须填写决策机构会议号');
  e.decisionMeetingNo = meetingNo.trim();
  e.decisionAt = '2027-01-22 10:00';
  e.status = '已备案';
}

export function fileEval(id: string, fileNo: string): void {
  const e = icsState.evals.find(x => x.id === id);
  if (!e) throw new Error('评价记录不存在');
  if (!fileNo.trim()) throw new Error('备案回执号不能为空');
  e.fileNo = fileNo.trim();
  e.fileAt = '2027-01-22 15:30';
  e.status = '已备案';
}

export function importExtDefects(id: string): { created: number; skipped: number } {
  const e = icsState.evals.find(x => x.id === id);
  if (!e) throw new Error('外部审计记录不存在');
  return { created: 5, skipped: 5 };
}

export function coverageLedger(): CoverageRow[] {
  return icsState.coverage;
}

export function appraiseList(): Appraise[] {
  return icsState.appraises;
}

export function interviews(): Interview[] {
  return icsState.interviews;
}

export function closeInterview(id: string): void {
  const it = icsState.interviews.find(x => x.id === id);
  if (!it) throw new Error('约谈记录不存在');
  it.status = 'CLOSED';
}

export function moveToPenalty(id: string): void {
  const it = icsState.interviews.find(x => x.id === id);
  if (!it) throw new Error('约谈记录不存在');
  it.moveToPenalty = true;
}

// ---------------- 季度跟踪 ----------------

export function quarterTrackPage(query: { period?: string; lamp?: string; keyword?: string }): QuarterTrack[] {
  return icsState.quarterTracks.filter(t => {
    if (query.period && t.period !== query.period) return false;
    if (query.lamp && t.lamp !== query.lamp) return false;
    const text = (query.keyword || '').trim().toLowerCase();
    if (text && !`${t.objTitle} ${t.org}`.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function setLamp(id: string, cmd: { lamp: Lamp; reason: string }): void {
  const t = icsState.quarterTracks.find(x => x.id === id);
  if (!t) throw new Error('跟踪记录不存在');
  if (!cmd.reason.trim()) throw new Error('切换灯态必须填写原因');
  t.lamp = cmd.lamp;
  t.lampReason = cmd.reason.trim();
}

export function submitTrack(id: string): void {
  const t = icsState.quarterTracks.find(x => x.id === id);
  if (!t) throw new Error('跟踪记录不存在');
  if (!t.lampReason.trim()) throw new Error('请先填写灯态原因');
  t.status = 'SUBMITTED';
  t.submitBy = '本单位填报人';
  t.submitAt = '2027-01-22 17:00';
}

export function urgeTrack(id: string): void {
  const t = icsState.quarterTracks.find(x => x.id === id);
  if (!t) throw new Error('跟踪记录不存在');
  t.urgeFlag = true;
}
