/**
 * 20261225-chenweihua：W40 合规体系 2.0 演示内存库（reactive）。
 * 覆盖：合规驾驶舱 KPI/热力/治理/方针目标计划；合规义务库与合规风险评估；合规审查与强制咨询；
 * 手册条款、岗位矩阵、承诺签署与利益冲突/礼品礼金申报；培训、咨询举报、第三方、考核、体系评价与 CAPA。
 * 演示态操作实时改写本内存库，resetCm2Demo() 复位。页面只经 api/cm2-core-ext-api.ts 访问。
 * 举报工单仅保留去标识编号 W-2027-xxxx，源码与数据中不出现举报人姓名/联系方式。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

/** 演示态新增/流转留痕统一取真实当前时间（种子数据保持不变） */
function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

// ---------------- 枚举与类型 ----------------

export type CompDomain = '对外贸易' | '境外投资' | '对外承包工程' | '境外日常经营' | '境内';
export type ObligationStatus = '有效' | '修订' | '废止';
export type RiskLevel = '重大' | '较大' | '一般' | '低';
export type ReviewType = '重大决策' | '规章制度' | '重大合同' | '境外项目';
export type ReviewStatus = '待受理' | '审查中' | '已出意见' | '超时';
export type OpinionType = '通过' | '附条件' | '不通过';
export type ReqType = '倡导' | '禁止' | '程序';
export type CpaStatus = '开放' | '验证中' | '已关闭' | '重开';

export interface KpiItem {
  key: string;
  label: string;
  value: number;
  unit: string;
  route: string;
  tone: 'info' | 'success' | 'warning' | 'error' | 'neutral';
}

export interface SmartGoal {
  id: string;
  indicator: string;
  target: string;
  progress: number;
  deadline: string;
  status: '进行中' | '按期' | '滞后';
}

export interface CompPlan {
  id: string;
  type: string;
  title: string;
  owner: string;
  progress: number;
  deadline: string;
}

export interface Obligation {
  id: string;
  name: string;
  source: string;
  regulator: string;
  country: string;
  domain: CompDomain;
  linkedSystem: string;
  linkedControl: string;
  status: ObligationStatus;
  changedFlag: boolean;
}

export interface CompRisk {
  id: string;
  name: string;
  obligationRef: string;
  cause: string;
  source: string;
  likelihood: number;
  impact: number;
  level: RiskLevel;
  loss: string;
  suggestion: string;
  measure: string;
  owner: string;
  status: '评估中' | '监控中' | '已处置';
}

export interface ReviewMaterial {
  name: string;
  ready: boolean;
}

export interface CompReview {
  id: string;
  no: string;
  title: string;
  unit: string;
  type: ReviewType;
  mandatory: boolean;
  submitAt: string;
  dueAt: string;
  overdue: boolean;
  status: ReviewStatus;
  opinion: OpinionType | '';
  materials: ReviewMaterial[];
  opinionText: string;
  clauseRef: string;
  riskPoint: string;
  receiptNo: string;
}

export interface ScopeRule {
  id: string;
  name: string;
  type: ReviewType;
  enabled: boolean;
  threshold: string;
  note: string;
}

export interface HandbookClause {
  id: string;
  section: string;
  code: string;
  title: string;
  tags: string[];
  text: string;
  audience: string;
  reqType: ReqType;
  linkedObligation: string;
  linkedSystem: string;
  linkedControl: string;
  violation: string;
  confirmed: boolean;
}

export interface PostNode {
  id: string;
  name: string;
  requiredClauseIds: string[];
}

export interface UnsignedUnit {
  id: string;
  unit: string;
  dept: string;
  headcount: number;
  signed: number;
  /** 催办留痕（演示态可选扩展，保留既有字段与 ID） */
  urgeCount?: number;
  lastUrgedAt?: string;
}

export interface Declaration {
  id: string;
  kind: '利益冲突' | '礼品礼金';
  counterparty: string;
  relation: string;
  description: string;
  amount: number;
  status: '需回避' | '无需回避' | '审核中';
  submitAt: string;
}

export interface TrainPlan {
  id: string;
  name: string;
  layer: string;
  form: string;
  required: boolean;
  date: string;
}

export interface TrainRecord {
  id: string;
  topic: string;
  audience: string;
  attend: number;
  total: number;
  passRate: number;
  date: string;
}

export interface RetrainTask {
  id: string;
  trigger: string;
  topic: string;
  deadline: string;
  overdue: boolean;
}

export interface Consult {
  id: string;
  no: string;
  topic: string;
  urgency: '紧急' | '一般' | '例行';
  submitAt: string;
  dueAt: string;
  overdue: boolean;
  status: '待答复' | '已答复';
  reply: string;
  dept: string;
}

export interface Whistle {
  id: string;
  code: string;
  category: string;
  anonymous: boolean;
  status: '待受理' | '调查中' | '已办结';
  stage: string;
  acceptDate: string;
  plan: string;
  conclusion: string;
  feedback: string;
}

export interface Thirdparty {
  id: string;
  name: string;
  type: string;
  country: string;
  riskLevel: '高' | '中' | '低';
  ddStatus: '已完成' | '进行中' | '缺尽调';
  promiseSigned: boolean;
  missing: string[];
  /** 准入审批留痕（演示态可选扩展，保留既有字段与 ID） */
  approved?: boolean;
  approvedAt?: string;
  approvedBy?: string;
}

export interface Appraise {
  id: string;
  indicator: string;
  score: number;
  grade: string;
  application: string;
}

export interface Cpa {
  id: string;
  problem: string;
  corrective: string;
  status: CpaStatus;
  verifyResult: string;
  reopenCount: number;
}

// ---------------- 映射 ----------------

export const DOMAIN_MAP: Record<CompDomain, string> = {
  对外贸易: '对外贸易',
  境外投资: '境外投资',
  对外承包工程: '对外承包工程',
  境外日常经营: '境外日常经营',
  境内: '境内'
};

export const RISK_LEVEL_MAP: Record<RiskLevel, string> = {
  重大: '重大',
  较大: '较大',
  一般: '一般',
  低: '低'
};

// ---------------- 内存状态 ----------------

export const cm2State = reactive({
  kpis: [] as KpiItem[],
  goals: [] as SmartGoal[],
  plans: [] as CompPlan[],
  duties: [] as string[],
  obligations: [] as Obligation[],
  risks: [] as CompRisk[],
  reviews: [] as CompReview[],
  scopeRules: [] as ScopeRule[],
  clauses: [] as HandbookClause[],
  posts: [] as PostNode[],
  unsigned: [] as UnsignedUnit[],
  declarations: [] as Declaration[],
  trainPlans: [] as TrainPlan[],
  trainRecords: [] as TrainRecord[],
  retrainTasks: [] as RetrainTask[],
  consults: [] as Consult[],
  whistles: [] as Whistle[],
  thirdparties: [] as Thirdparty[],
  abroadProjects: [] as { id: string; name: string; country: string; reviewStatus: string }[],
  appraises: [] as Appraise[],
  capas: [] as Cpa[],
  evalElements: [] as { code: string; name: string; score: number }[],
  reviewMeeting: {
    inputs: [] as string[],
    outputs: [] as string[],
    actions: [] as { id: string; item: string; owner: string; status: string }[]
  },
  culturePlan: ''
});

// ---------------- 种子：驾驶舱 ----------------

function seedCockpit(): void {
  cm2State.kpis = [
    {
      key: 'obligation-change',
      label: '义务变化事项',
      value: 7,
      unit: '项',
      route: '/audit/cm2/risk',
      tone: 'warning'
    },
    { key: 'review-timely', label: '审查及时率', value: 94, unit: '%', route: '/audit/cm2/review', tone: 'success' },
    { key: 'promise-sign', label: '承诺签署率', value: 88, unit: '%', route: '/audit/cm2/handbook', tone: 'info' },
    { key: 'train-cover', label: '培训覆盖率', value: 91, unit: '%', route: '/audit/cm2/operation', tone: 'info' },
    { key: 'whistle-close', label: '举报办结率', value: 83, unit: '%', route: '/audit/cm2/operation', tone: 'success' },
    { key: 'capa-close', label: 'CAPA 关闭率', value: 76, unit: '%', route: '/audit/cm2/operation', tone: 'warning' },
    { key: 'eval-score', label: '体系评价得分', value: 86, unit: '分', route: '/audit/cm2/operation', tone: 'info' },
    {
      key: 'high-risk-third',
      label: '高风险第三方',
      value: 3,
      unit: '家',
      route: '/audit/cm2/operation',
      tone: 'error'
    },
    { key: 'open-risk', label: '在控合规风险', value: 12, unit: '项', route: '/audit/cm2/risk', tone: 'neutral' },
    { key: 'pending-review', label: '待受理审查', value: 2, unit: '件', route: '/audit/cm2/review', tone: 'warning' },
    { key: 'gift-declare', label: '礼品礼金申报', value: 4, unit: '笔', route: '/audit/cm2/handbook', tone: 'neutral' },
    { key: 'training-due', label: '到期再培训', value: 3, unit: '项', route: '/audit/cm2/operation', tone: 'warning' }
  ];
  cm2State.goals = [
    {
      id: 'GL-01',
      indicator: '重大决策合规审查覆盖率',
      target: '100%',
      progress: 100,
      deadline: '2027-06-30',
      status: '按期'
    },
    {
      id: 'GL-02',
      indicator: '境外项目合规尽职调查完成率',
      target: '≥ 95%',
      progress: 82,
      deadline: '2027-09-30',
      status: '进行中'
    },
    {
      id: 'GL-03',
      indicator: '合规培训人均学时',
      target: '≥ 12 学时',
      progress: 70,
      deadline: '2027-12-15',
      status: '进行中'
    },
    {
      id: 'GL-04',
      indicator: '高风险第三方承诺函签署率',
      target: '100%',
      progress: 67,
      deadline: '2027-06-30',
      status: '滞后'
    }
  ];
  cm2State.plans = [
    {
      id: 'PL-01',
      type: '制度修订',
      title: '《境外投资合规管理办法》修订发布',
      owner: '法律合规部',
      progress: 80,
      deadline: '2027-03-31'
    },
    {
      id: 'PL-02',
      type: '风险排查',
      title: '贸易制裁与出口管制清单复筛',
      owner: '合规管理部',
      progress: 55,
      deadline: '2027-04-30'
    },
    {
      id: 'PL-03',
      type: '培训',
      title: '境外岗位合规轮训（第二批）',
      owner: '人力资源部',
      progress: 40,
      deadline: '2027-05-31'
    },
    {
      id: 'PL-04',
      type: '第三方管理',
      title: '存量高风险第三方尽调复核',
      owner: '采购部',
      progress: 30,
      deadline: '2027-06-30'
    },
    {
      id: 'PL-05',
      type: '体系评价',
      title: 'ISO 19600 合规体系内部评价',
      owner: '合规管理部',
      progress: 20,
      deadline: '2027-11-30'
    },
    {
      id: 'PL-06',
      type: '文化建设',
      title: '合规承诺签署与廉洁宣传周',
      owner: '党建工作部',
      progress: 65,
      deadline: '2027-07-15'
    }
  ];
  cm2State.duties = [
    '组织制定合规方针、合规管理制度与年度合规计划',
    '识别、评估和监控合规风险，维护合规义务库与风险清单',
    '牵头重大决策、规章制度、重大合同与境外项目合规审查',
    '组织合规咨询、合规举报受理与调查协调',
    '组织合规培训、合规承诺签署与合规文化建设',
    '对接审计、法务、风控、纪检及外部合规机构',
    '跟踪合规义务变化，提示业务部门更新制度与控制',
    '组织合规体系评价、CAPA 跟踪与管理评审输入',
    '向合规委员会和主要负责人报告合规管理情况',
    '指导境外分支机构合规联络人与业务部门合规联络岗'
  ];
}

// ---------------- 种子：义务与风险 ----------------

function seedObligations(): void {
  cm2State.obligations = [
    {
      id: 'OB-01',
      name: '出口管制与两用物项许可审查',
      source: '部门规章',
      regulator: '商务主管部门',
      country: '中国',
      domain: '对外贸易',
      linkedSystem: '外贸合同审批流程',
      linkedControl: '物项分类清单复核',
      status: '有效',
      changedFlag: true
    },
    {
      id: 'OB-02',
      name: '制裁与禁入交易对手名单筛查',
      source: '国别规则',
      regulator: '合规管理部',
      country: '多国',
      domain: '对外贸易',
      linkedSystem: '采购与销售合同评审',
      linkedControl: '名单初筛+复筛双控',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-03',
      name: '海关申报与原产地合规申报',
      source: '行政法规',
      regulator: '海关',
      country: '中国',
      domain: '对外贸易',
      linkedSystem: '报关复核流程',
      linkedControl: '单证复核与归类校验',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-04',
      name: '反商业贿赂合规要求',
      source: '法律',
      regulator: '市场监管部门',
      country: '中国',
      domain: '对外贸易',
      linkedSystem: '供应商与客户准入',
      linkedControl: '廉洁承诺与礼品登记',
      status: '有效',
      changedFlag: true
    },
    {
      id: 'OB-05',
      name: '境外投资项目立项合规备案',
      source: '国别规则',
      regulator: '境外投资主管部门',
      country: '印度尼西亚',
      domain: '境外投资',
      linkedSystem: '投资决策审批',
      linkedControl: '国别法律环境尽调',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-06',
      name: '境外投资资金跨境与外汇登记',
      source: '部门规章',
      regulator: '外汇管理部门',
      country: '新加坡',
      domain: '境外投资',
      linkedSystem: '资金支付审批',
      linkedControl: '跨境资金凭证核验',
      status: '修订',
      changedFlag: true
    },
    {
      id: 'OB-07',
      name: '东道国外资准入与行业许可',
      source: '国别规则',
      regulator: '当地投资主管部门',
      country: '巴基斯坦',
      domain: '境外投资',
      linkedSystem: '项目尽调报告',
      linkedControl: '当地律师意见复核',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-08',
      name: '承包工程投标资质与分包合规',
      source: '国别规则',
      regulator: '当地住建主管部门',
      country: '孟加拉国',
      domain: '对外承包工程',
      linkedSystem: '分包商准入流程',
      linkedControl: '分包资质与廉洁承诺核验',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-09',
      name: '境外项目劳工与用工合规',
      source: '国别规则',
      regulator: '当地劳工部门',
      country: '印度尼西亚',
      domain: '对外承包工程',
      linkedSystem: '境外用工审批',
      linkedControl: '当地劳动合同审查',
      status: '有效',
      changedFlag: true
    },
    {
      id: 'OB-10',
      name: '境外项目税务与转让定价合规',
      source: '国别规则',
      regulator: '当地税务部门',
      country: '巴基斯坦',
      domain: '对外承包工程',
      linkedSystem: '境外结算流程',
      linkedControl: '税务备案与凭证留存',
      status: '修订',
      changedFlag: false
    },
    {
      id: 'OB-11',
      name: '境外分支机构日常合规报告',
      source: '内部制度',
      regulator: '合规管理部',
      country: '新加坡',
      domain: '境外日常经营',
      linkedSystem: '境外机构月报',
      linkedControl: '合规联络人月度报送',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-12',
      name: '境外数据跨境与个人信息保护',
      source: '国别规则',
      regulator: '当地数据监管机构',
      country: '欧盟成员国',
      domain: '境外日常经营',
      linkedSystem: '信息系统权限管理',
      linkedControl: '数据出境评估与授权',
      status: '有效',
      changedFlag: true
    },
    {
      id: 'OB-13',
      name: '境外安全与属地突发事件报告',
      source: '内部制度',
      regulator: '国际业务部',
      country: '孟加拉国',
      domain: '境外日常经营',
      linkedSystem: '突发事件报告流程',
      linkedControl: '应急联络与首报时限',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-14',
      name: '境内经营安全生产与环保合规',
      source: '法律',
      regulator: '应急管理部门 / 生态环境部门',
      country: '中国',
      domain: '境内',
      linkedSystem: '供应商与现场管理',
      linkedControl: '现场检查与隐患整改台账',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-15',
      name: '反不正当竞争与消费者权益保护',
      source: '法律',
      regulator: '市场监管部门',
      country: '中国',
      domain: '境内',
      linkedSystem: '营销与合同评审',
      linkedControl: '宣传口径合规复核',
      status: '有效',
      changedFlag: false
    },
    {
      id: 'OB-16',
      name: '关联交易与披露合规',
      source: '部门规章',
      regulator: '国资监管机构',
      country: '中国',
      domain: '境内',
      linkedSystem: '关联交易审批',
      linkedControl: '定价公允性复核',
      status: '修订',
      changedFlag: false
    }
  ];

  // 20261226：元组漏了责任人 owner 一列（r[9]），补齐类型声明；数据与运行时不变
  const riskSeed: Array<[string, string, string, string, number, number, string, string, string, string]> = [
    [
      '贸易对手方命中制裁名单未及时筛查',
      'OB-02',
      '采购环节名单更新滞后',
      '情报监测',
      4,
      5,
      '合同暂停、敞口冻结，存在声誉与处罚风险',
      '复核历史交易并提交决策',
      '采购合同双重复筛',
      '国际业务部'
    ],
    [
      '出口物项分类漏判导致许可缺失',
      'OB-01',
      '物项技术参数理解偏差',
      '合规自查',
      3,
      4,
      '货物被扣或被处罚，影响交付',
      '建立分类复核专家岗',
      '出口前许可核验',
      '合规管理部'
    ],
    [
      '境外投资备案材料不完整',
      'OB-05',
      '国别规则更新未跟踪',
      '专项排查',
      3,
      3,
      '项目落地延期，资金占用增加',
      '补全备案并跟踪审批',
      '尽调报告清单校验',
      '投资发展部'
    ],
    [
      '跨境资金登记逾期',
      'OB-06',
      '外汇流程衔接不畅',
      '台账核对',
      2,
      4,
      '资金划转受阻，影响项目进度',
      '补登记并优化付款前置审核',
      '跨境支付凭证核验',
      '财务部'
    ],
    [
      '分包商资质瑕疵与廉洁风险',
      'OB-08',
      '分包准入审查不充分',
      '供应商回访',
      3,
      3,
      '工程质量与工期风险，连带声誉影响',
      '分包商重评并签署廉洁承诺',
      '分包准入双控',
      '工程管理部'
    ],
    [
      '境外用工合同不合规',
      'OB-09',
      '当地劳动法更新未掌握',
      '合规检查',
      2,
      3,
      '劳资纠纷与当地媒体关注',
      '当地律师复核劳动合同',
      '境外用工合规清单',
      '人力资源部'
    ],
    [
      '境外税务申报口径偏差',
      'OB-10',
      '转让定价文档缺失',
      '税务复核',
      2,
      3,
      '补税与罚款风险',
      '完善税务备案与凭证留存',
      '境外结算复核',
      '财务部'
    ],
    [
      '境外数据出境未评估',
      'OB-12',
      '信息系统权限边界不清',
      '数据排查',
      3,
      4,
      '当地监管处罚与用户投诉',
      '完成数据出境评估',
      '数据授权与审计',
      '信息化部'
    ],
    [
      '突发事件首报超时',
      'OB-13',
      '应急联络链响应不及时',
      '事件复盘',
      2,
      4,
      '事态扩大、处置被动',
      '演练应急联络链并固化时限',
      '首报时限监控',
      '国际业务部'
    ],
    [
      '现场安全环保隐患整改滞后',
      'OB-14',
      '隐患台账闭环不及时',
      '现场检查',
      3,
      4,
      '安全事故与行政处罚风险',
      '隐患清单挂牌督办',
      '现场检查台账',
      '安全环保部'
    ],
    [
      '营销宣传口径不合规',
      'OB-15',
      '宣传材料未做合规复核',
      '合同评审',
      2,
      2,
      '虚假宣传投诉与整改',
      '宣传口径上线前复核',
      '营销材料合规审查',
      '品牌部'
    ],
    [
      '关联交易定价公允性依据不足',
      'OB-16',
      '定价复核记录不完整',
      '财务复核',
      2,
      3,
      '披露风险与审计调整',
      '补充定价依据并归档',
      '关联交易复核',
      '计划财务部'
    ]
  ];
  cm2State.risks = riskSeed.map((r, i) => {
    const level = riskLevel(r[4], r[5]);
    return {
      id: `CR-${String(i + 1).padStart(2, '0')}`,
      name: r[0],
      obligationRef: r[1],
      cause: r[2],
      source: r[3],
      likelihood: r[4],
      impact: r[5],
      level,
      loss: r[6],
      suggestion: r[7],
      measure: r[8],
      owner: r[9],
      status: i < 2 ? '监控中' : '评估中'
    };
  });
}

// ---------------- 种子：审查与强制咨询 ----------------

function seedReviews(): void {
  cm2State.reviews = [
    {
      id: 'RV-01',
      no: 'CMP-2027-001',
      title: '东南亚新能源基地投资决策议案',
      unit: '投资发展部',
      type: '重大决策',
      mandatory: true,
      submitAt: '2027-01-08 10:20',
      dueAt: '2027-01-12 18:00',
      overdue: false,
      status: '已出意见',
      opinion: '附条件',
      materials: [
        { name: '投资可行性研究报告', ready: true },
        { name: '国别法律尽调报告', ready: true },
        { name: '合规风险评估表', ready: true }
      ],
      opinionText: '原则同意，须在投资协议中补充制裁合规与税务条款，并取得当地律师书面意见。',
      clauseRef: '合规手册 §3.2',
      riskPoint: '国别政策与制裁敞口',
      receiptNo: 'CMP-RC-001'
    },
    {
      id: 'RV-02',
      no: 'CMP-2027-002',
      title: '《境外投资合规管理办法》（修订稿）',
      unit: '法律合规部',
      type: '规章制度',
      mandatory: true,
      submitAt: '2027-01-10 14:00',
      dueAt: '2027-01-14 18:00',
      overdue: false,
      status: '审查中',
      opinion: '',
      materials: [
        { name: '制度修订对照表', ready: true },
        { name: '义务变化清单', ready: true },
        { name: '征求意见汇总', ready: false }
      ],
      opinionText: '',
      clauseRef: '',
      riskPoint: '',
      receiptNo: ''
    },
    {
      id: 'RV-03',
      no: 'CMP-2027-003',
      title: '与欧洲供应商长期采购框架合同',
      unit: '采购部',
      type: '重大合同',
      mandatory: true,
      submitAt: '2027-01-06 09:40',
      dueAt: '2027-01-10 18:00',
      overdue: true,
      status: '超时',
      opinion: '不通过',
      materials: [
        { name: '合同正本草案', ready: true },
        { name: '交易对手尽调报告', ready: false },
        { name: '廉洁承诺函', ready: false }
      ],
      opinionText: '交易对手尽调与承诺函缺失，合同条款未嵌入合规承诺与违约救济，不予通过，补齐后重新提交。',
      clauseRef: '合规手册 §4.1',
      riskPoint: '第三方合规与反商业贿赂',
      receiptNo: ''
    },
    {
      id: 'RV-04',
      no: 'CMP-2027-004',
      title: '巴基斯坦公路工程分包合同',
      unit: '工程管理部',
      type: '境外项目',
      mandatory: true,
      submitAt: '2027-01-11 16:30',
      dueAt: '2027-01-15 18:00',
      overdue: false,
      status: '待受理',
      opinion: '',
      materials: [
        { name: '分包合同草案', ready: true },
        { name: '分包商资质文件', ready: true },
        { name: '当地法律意见书', ready: false }
      ],
      opinionText: '',
      clauseRef: '',
      riskPoint: '',
      receiptNo: ''
    },
    {
      id: 'RV-05',
      no: 'CMP-2027-005',
      title: '境内生产线技改项目立项决策',
      unit: '生产运营部',
      type: '重大决策',
      mandatory: false,
      submitAt: '2027-01-09 11:00',
      dueAt: '2027-01-13 18:00',
      overdue: false,
      status: '已出意见',
      opinion: '通过',
      materials: [
        { name: '技改可行性报告', ready: true },
        { name: '环保评估意见', ready: true }
      ],
      opinionText: '未发现合规障碍，按既有流程推进。',
      clauseRef: '合规手册 §5.3',
      riskPoint: '环保与安全',
      receiptNo: 'CMP-RC-005'
    },
    {
      id: 'RV-06',
      no: 'CMP-2027-006',
      title: '《贸易合规操作指引》（发布稿）',
      unit: '合规管理部',
      type: '规章制度',
      mandatory: false,
      submitAt: '2027-01-12 10:00',
      dueAt: '2027-01-16 18:00',
      overdue: false,
      status: '审查中',
      opinion: '',
      materials: [
        { name: '指引正文', ready: true },
        { name: '岗位适用说明', ready: true }
      ],
      opinionText: '',
      clauseRef: '',
      riskPoint: '',
      receiptNo: ''
    },
    {
      id: 'RV-07',
      no: 'CMP-2027-007',
      title: '东南亚贸易代理服务协议',
      unit: '国际业务部',
      type: '重大合同',
      mandatory: true,
      submitAt: '2027-01-05 15:20',
      dueAt: '2027-01-09 18:00',
      overdue: true,
      status: '超时',
      opinion: '',
      materials: [
        { name: '代理协议草案', ready: true },
        { name: '代理人背景调查', ready: false }
      ],
      opinionText: '',
      clauseRef: '',
      riskPoint: '',
      receiptNo: ''
    },
    {
      id: 'RV-08',
      no: 'CMP-2027-008',
      title: '孟加拉国港口项目投标合规备案',
      unit: '国际业务部',
      type: '境外项目',
      mandatory: true,
      submitAt: '2027-01-13 09:10',
      dueAt: '2027-01-17 18:00',
      overdue: false,
      status: '已出意见',
      opinion: '附条件',
      materials: [
        { name: '投标文件合规摘要', ready: true },
        { name: '当地律师意见', ready: true },
        { name: '制裁筛查记录', ready: true }
      ],
      opinionText: '可参与投标，须在开标前完成代理人廉洁承诺签署。',
      clauseRef: '合规手册 §3.4',
      riskPoint: '代理佣金与廉洁风险',
      receiptNo: 'CMP-RC-008'
    }
  ];
  cm2State.scopeRules = [
    {
      id: 'SR-01',
      name: '重大决策合规审查',
      type: '重大决策',
      enabled: true,
      threshold: '投资额 ≥ 3000 万元或涉境外',
      note: '上会决策前必经合规审查'
    },
    {
      id: 'SR-02',
      name: '规章制度合规审查',
      type: '规章制度',
      enabled: true,
      threshold: '涉及境外业务或对外承诺的制度',
      note: '发布前合规会签'
    },
    {
      id: 'SR-03',
      name: '重大合同合规审查',
      type: '重大合同',
      enabled: true,
      threshold: '合同金额 ≥ 5000 万元或涉外合同',
      note: '签约前出具合规意见'
    },
    {
      id: 'SR-04',
      name: '境外项目合规审查',
      type: '境外项目',
      enabled: true,
      threshold: '全部境外投资、承包与贸易项目',
      note: '尽调、律师意见与名单筛查必备'
    },
    {
      id: 'SR-05',
      name: '第三方合规尽调',
      type: '重大合同',
      enabled: false,
      threshold: '高风险第三方准入前',
      note: '尽调与承诺函缺一不可'
    },
    {
      id: 'SR-06',
      name: '对外宣传合规复核',
      type: '规章制度',
      enabled: false,
      threshold: '对外发布的营销与品牌材料',
      note: '口径合规复核'
    }
  ];
}

// ---------------- 种子：手册 / 承诺 / 申报 ----------------

const HANDBOOK_SECTIONS = [
  {
    name: '合规治理',
    duties: [
      '合规委员会职责',
      '合规负责人职责',
      '合规管理部门职责',
      '业务部门合规联络岗',
      '境外分支合规联络人',
      '合规事件报告路径',
      '合规培训与承诺要求',
      '考核与问责衔接',
      '保密与利益冲突',
      '合规信息归档'
    ]
  },
  {
    name: '对外贸易合规',
    duties: [
      '出口管制许可审查',
      '制裁名单筛查',
      '海关申报合规',
      '原产地与单证管理',
      '贸易代理廉洁要求',
      '反商业贿赂条款',
      '客户与经销商准入',
      '贸易争议合规处置',
      '出口记录留存',
      '贸易义务变化跟踪'
    ]
  },
  {
    name: '境外投资合规',
    duties: [
      '立项合规备案',
      '国别法律环境尽调',
      '外资准入与许可',
      '跨境资金与外汇登记',
      '投资协议合规条款',
      '境外税务合规',
      '投资风险退出安排',
      '当地律师意见要求',
      '投资后合规监控',
      '投资报告义务'
    ]
  },
  {
    name: '对外承包工程',
    duties: [
      '投标资质合规',
      '分包商准入复核',
      '分包合同廉洁条款',
      '境外用工合规',
      '当地劳工关系管理',
      '工程税务合规',
      '项目保险与安全',
      '争议解决条款',
      '分包商考核退出',
      '项目合规档案'
    ]
  },
  {
    name: '境外日常经营',
    duties: [
      '境外机构合规月报',
      '数据跨境保护',
      '个人信息授权',
      '突发事件首报',
      '当地节假日与用工制度',
      '境外礼品礼金标准',
      '属地合规联络机制',
      '境外印章与授权管理',
      '境外采购合规',
      '外部监管沟通'
    ]
  },
  {
    name: '境内经营合规',
    duties: [
      '安全生产合规',
      '环境保护合规',
      '反不正当竞争',
      '消费者权益保护',
      '关联交易披露',
      '合同审批流程',
      '宣传口径合规',
      '廉洁从业要求',
      '内部举报渠道',
      '合规隐患整改'
    ]
  },
  {
    name: '廉洁与反舞弊',
    duties: [
      '礼品礼金登记',
      '利益冲突申报',
      '回扣与佣金禁止',
      '亲属从业回避',
      '供应商廉洁承诺',
      '举报渠道保护',
      '调查配合义务',
      '违规后果认定',
      '廉洁培训要求',
      '廉洁承诺签署'
    ]
  }
];

function seedHandbook(): void {
  const reqTypes: ReqType[] = ['禁止', '程序', '倡导'];
  const clauses: HandbookClause[] = [];
  let seq = 0;
  HANDBOOK_SECTIONS.forEach((sec, si) => {
    sec.duties.forEach((d, di) => {
      seq += 1;
      clauses.push({
        id: `HB-${String(seq).padStart(3, '0')}`,
        section: sec.name,
        code: `${String.fromCharCode(65 + si)}.${di + 1}`,
        title: d,
        tags: [sec.name, reqTypes[di % 3]],
        text: `各岗位在“${d}”相关业务中，应识别适用法律法规与内部制度要求，按既定流程完成审查、留痕与报备；发现合规义务变化或风险隐患时及时通过合规联络渠道上报。`,
        audience: sec.name === '廉洁与反舞弊' ? '全体员工' : `${sec.name}相关岗位`,
        reqType: reqTypes[di % 3],
        linkedObligation: `OB-${String((seq % 16) + 1).padStart(2, '0')}`,
        linkedSystem: '对应业务审批流程',
        linkedControl: '合规审查与留痕控制',
        violation: '违反本条要求的，按合规考核与问责规定处理；造成损失或不良影响的，追究相应责任。',
        confirmed: false
      });
    });
  });
  cm2State.clauses = clauses;
  cm2State.posts = [
    {
      id: 'PT-01',
      name: '境外投资项目经理',
      requiredClauseIds: clauses.filter(c => c.section === '境外投资合规').map(c => c.id)
    },
    {
      id: 'PT-02',
      name: '外贸业务专员',
      requiredClauseIds: clauses.filter(c => c.section === '对外贸易合规').map(c => c.id)
    },
    {
      id: 'PT-03',
      name: '工程分包管理员',
      requiredClauseIds: clauses.filter(c => c.section === '对外承包工程').map(c => c.id)
    },
    {
      id: 'PT-04',
      name: '境外分支机构负责人',
      requiredClauseIds: clauses.filter(c => c.section === '境外日常经营' || c.section === '合规治理').map(c => c.id)
    },
    {
      id: 'PT-05',
      name: '采购与供应商管理岗',
      requiredClauseIds: clauses
        .filter(c => c.section === '廉洁与反舞弊' || c.section === '对外贸易合规')
        .map(c => c.id)
    },
    {
      id: 'PT-06',
      name: '职能部门合规联络岗',
      requiredClauseIds: clauses.filter(c => c.section === '合规治理' || c.section === '境内经营合规').map(c => c.id)
    }
  ];
  cm2State.unsigned = [
    { id: 'UN-01', unit: '东南亚投资公司', dept: '投资管理部', headcount: 24, signed: 18 },
    { id: 'UN-02', unit: '巴基斯坦项目部', dept: '工程管理部', headcount: 31, signed: 22 },
    { id: 'UN-03', unit: '南方贸易公司', dept: '销售财务部', headcount: 18, signed: 15 },
    { id: 'UN-04', unit: '物流配送中心', dept: '采购调度部', headcount: 27, signed: 19 },
    { id: 'UN-05', unit: '海外欧洲项目公司', dept: '综合管理部', headcount: 16, signed: 11 }
  ];
  cm2State.declarations = [
    {
      id: 'DC-01',
      kind: '利益冲突',
      counterparty: '某设备供应商',
      relation: '近亲属持股',
      description: '近亲属在拟签约供应商处持有股份，需评估是否回避采购评审。',
      amount: 0,
      status: '需回避',
      submitAt: '2027-01-08'
    },
    {
      id: 'DC-02',
      kind: '利益冲突',
      counterparty: '某贸易咨询公司',
      relation: '同学任职',
      description: '同学在对方公司任职高管，交易不涉及个人利益，报备备查。',
      amount: 0,
      status: '无需回避',
      submitAt: '2027-01-10'
    },
    {
      id: 'DC-03',
      kind: '礼品礼金',
      counterparty: '某供应商',
      relation: '商务往来',
      description: '收到节日礼品一盒，按标准予以登记并上交。',
      amount: 0,
      status: '无需回避',
      submitAt: '2027-01-11'
    },
    {
      id: 'DC-04',
      kind: '礼品礼金',
      counterparty: '某施工分包商',
      relation: '项目往来',
      description: '宴请一次，金额接近登记标准，补充说明在场人员与事由。',
      amount: 800,
      status: '审核中',
      submitAt: '2027-01-13'
    },
    {
      id: 'DC-05',
      kind: '利益冲突',
      counterparty: '某物流服务商',
      relation: '本人曾任职',
      description: '一年内曾任职于对方单位，现岗位不参与其评审。',
      amount: 0,
      status: '需回避',
      submitAt: '2027-01-12'
    },
    {
      id: 'DC-06',
      kind: '礼品礼金',
      counterparty: '某代理机构',
      relation: '投标配合',
      description: '收到纪念品一份，价值较低，已上交登记。',
      amount: 200,
      status: '无需回避',
      submitAt: '2027-01-14'
    }
  ];
}

// ---------------- 种子：合规运行 ----------------

function seedOperation(): void {
  cm2State.trainPlans = [
    {
      id: 'TP-01',
      name: '境外投资合规专题',
      layer: '管理层 / 项目经理',
      form: '线下集中',
      required: true,
      date: '2027-03-20'
    },
    {
      id: 'TP-02',
      name: '贸易制裁与出口管制',
      layer: '外贸业务岗',
      form: '线上课程',
      required: true,
      date: '2027-04-15'
    },
    {
      id: 'TP-03',
      name: '廉洁从业与反商业贿赂',
      layer: '采购 / 销售岗',
      form: '线上课程',
      required: true,
      date: '2027-05-10'
    },
    { id: 'TP-04', name: '合规体系基础普及', layer: '全体员工', form: '线下宣讲', required: false, date: '2027-06-20' }
  ];
  cm2State.trainRecords = [
    {
      id: 'TR-01',
      topic: '合规治理与手册导读',
      audience: '部门合规联络岗',
      attend: 42,
      total: 45,
      passRate: 96,
      date: '2026-12-08'
    },
    {
      id: 'TR-02',
      topic: '贸易合规与名单筛查',
      audience: '国际业务部',
      attend: 38,
      total: 40,
      passRate: 92,
      date: '2026-12-15'
    },
    {
      id: 'TR-03',
      topic: '境外用工与税务合规',
      audience: '境外项目团队',
      attend: 30,
      total: 32,
      passRate: 88,
      date: '2026-12-20'
    },
    {
      id: 'TR-04',
      topic: '廉洁从业与礼品登记',
      audience: '采购与销售岗',
      attend: 56,
      total: 60,
      passRate: 90,
      date: '2027-01-05'
    },
    {
      id: 'TR-05',
      topic: '数据跨境与个人信息保护',
      audience: '信息化与运营岗',
      attend: 24,
      total: 26,
      passRate: 91,
      date: '2027-01-09'
    },
    {
      id: 'TR-06',
      topic: '安全生产与环保合规',
      audience: '生产运营部',
      attend: 71,
      total: 75,
      passRate: 94,
      date: '2027-01-11'
    },
    {
      id: 'TR-07',
      topic: '分包商准入与合规复核',
      audience: '工程管理部',
      attend: 28,
      total: 30,
      passRate: 89,
      date: '2027-01-12'
    },
    {
      id: 'TR-08',
      topic: '反不正当竞争实务',
      audience: '品牌与市场岗',
      attend: 18,
      total: 20,
      passRate: 95,
      date: '2027-01-13'
    },
    {
      id: 'TR-09',
      topic: '境外突发事件应急',
      audience: '国际业务部',
      attend: 22,
      total: 24,
      passRate: 92,
      date: '2027-01-14'
    },
    {
      id: 'TR-10',
      topic: '合规举报渠道与保护',
      audience: '全体员工',
      attend: 120,
      total: 132,
      passRate: 93,
      date: '2027-01-15'
    }
  ];
  cm2State.retrainTasks = [
    {
      id: 'RT-01',
      trigger: '制度更新',
      topic: '《境外投资合规管理办法》修订要点',
      deadline: '2027-02-28',
      overdue: false
    },
    { id: 'RT-02', trigger: '违规事件', topic: '分包商廉洁风险案例复盘', deadline: '2027-02-10', overdue: true },
    { id: 'RT-03', trigger: '岗位调整', topic: '新入职项目经理合规岗前培训', deadline: '2027-03-15', overdue: false }
  ];
  cm2State.consults = [
    {
      id: 'CT-01',
      no: 'CMP-ZX-2027-001',
      topic: '海外代理佣金支付是否需要合规备案',
      urgency: '一般',
      submitAt: '2027-01-08 10:00',
      dueAt: '2027-01-10 18:00',
      overdue: false,
      status: '已答复',
      reply: '佣金须纳入合同合规条款，完成代理人背景调查与廉洁承诺后支付，留存备案。',
      dept: '合规管理部'
    },
    {
      id: 'CT-02',
      no: 'CMP-ZX-2027-002',
      topic: '境外项目数据回传总部的合规边界',
      urgency: '紧急',
      submitAt: '2027-01-11 15:30',
      dueAt: '2027-01-12 18:00',
      overdue: false,
      status: '待答复',
      reply: '',
      dept: '信息化部'
    },
    {
      id: 'CT-03',
      no: 'CMP-ZX-2027-003',
      topic: '供应商招待标准与礼品登记口径',
      urgency: '例行',
      submitAt: '2027-01-09 09:20',
      dueAt: '2027-01-13 18:00',
      overdue: false,
      status: '已答复',
      reply: '按手册标准执行，超出部分须上交并申报；宴请应留存人员名单与事由。',
      dept: '合规管理部'
    },
    {
      id: 'CT-04',
      no: 'CMP-ZX-2027-004',
      topic: '与被制裁清单企业既往合同的处置',
      urgency: '紧急',
      submitAt: '2027-01-06 11:00',
      dueAt: '2027-01-07 18:00',
      overdue: true,
      status: '已答复',
      reply: '暂停新订单，冻结敞口，复核历史交易并提交合规委员会决策。',
      dept: '法律合规部'
    }
  ];
  cm2State.whistles = [
    {
      id: 'WL-01',
      code: 'W-2027-001',
      category: '采购舞弊',
      anonymous: false,
      status: '调查中',
      stage: '调查取证',
      acceptDate: '2027-01-06',
      plan: '调阅采购评审记录与供应商往来凭证，访谈相关岗位。',
      conclusion: '',
      feedback: ''
    },
    {
      id: 'WL-02',
      code: 'W-2027-002',
      category: '廉洁问题',
      anonymous: true,
      status: '待受理',
      stage: '受理登记',
      acceptDate: '2027-01-12',
      plan: '初步核实线索真实性，确定调查分工。',
      conclusion: '',
      feedback: ''
    },
    {
      id: 'WL-03',
      code: 'W-2027-003',
      category: '合同合规',
      anonymous: true,
      status: '已办结',
      stage: '办结反馈',
      acceptDate: '2026-12-20',
      plan: '复核合同条款与审批流程。',
      conclusion: '合同条款瑕疵已纠正，相关岗位补学合规要求。',
      feedback: '处理结果已按渠道反馈反映人。'
    },
    {
      id: 'WL-04',
      code: 'W-2027-004',
      category: '安全环保',
      anonymous: false,
      status: '调查中',
      stage: '方案核查',
      acceptDate: '2027-01-08',
      plan: '现场核查隐患整改台账与闭环记录。',
      conclusion: '',
      feedback: ''
    },
    {
      id: 'WL-05',
      code: 'W-2027-005',
      category: '境外用工',
      anonymous: true,
      status: '待受理',
      stage: '受理登记',
      acceptDate: '2027-01-13',
      plan: '核实境外用工合同与当地合规要求。',
      conclusion: '',
      feedback: ''
    },
    {
      id: 'WL-06',
      code: 'W-2027-006',
      category: '第三方合规',
      anonymous: false,
      status: '已办结',
      stage: '办结反馈',
      acceptDate: '2026-12-28',
      plan: '复核第三方尽调与承诺函签署情况。',
      conclusion: '缺失尽调已补全，承诺函完成签署。',
      feedback: '已反馈反映人并归档。'
    }
  ];
  cm2State.thirdparties = [
    {
      id: 'TP-11',
      name: '东南亚货运代理有限公司',
      type: '货运代理',
      country: '印度尼西亚',
      riskLevel: '高',
      ddStatus: '缺尽调',
      promiseSigned: false,
      missing: ['背景调查', '合规承诺函']
    },
    {
      id: 'TP-12',
      name: '欧洲设备供应商 GmbH',
      type: '设备供应商',
      country: '德国',
      riskLevel: '中',
      ddStatus: '已完成',
      promiseSigned: true,
      missing: []
    },
    {
      id: 'TP-13',
      name: '巴基斯坦当地分包商 A',
      type: '分包商',
      country: '巴基斯坦',
      riskLevel: '高',
      ddStatus: '进行中',
      promiseSigned: false,
      missing: ['合规承诺函']
    },
    {
      id: 'TP-14',
      name: '孟加拉国工程服务商',
      type: '工程服务',
      country: '孟加拉国',
      riskLevel: '中',
      ddStatus: '已完成',
      promiseSigned: true,
      missing: []
    },
    {
      id: 'TP-15',
      name: '国内物流承运商',
      type: '物流承运',
      country: '中国',
      riskLevel: '低',
      ddStatus: '已完成',
      promiseSigned: true,
      missing: []
    },
    {
      id: 'TP-16',
      name: '境外法律咨询事务所',
      type: '专业顾问',
      country: '新加坡',
      riskLevel: '中',
      ddStatus: '进行中',
      promiseSigned: false,
      missing: ['背景调查', '合规承诺函']
    },
    {
      id: 'TP-17',
      name: '材料贸易经销商',
      type: '经销商',
      country: '中国',
      riskLevel: '低',
      ddStatus: '已完成',
      promiseSigned: true,
      missing: []
    },
    {
      id: 'TP-18',
      name: '非洲项目咨询顾问',
      type: '咨询顾问',
      country: '肯尼亚',
      riskLevel: '高',
      ddStatus: '缺尽调',
      promiseSigned: false,
      missing: ['背景调查', '当地资质核验', '合规承诺函']
    }
  ];
  cm2State.abroadProjects = [
    { id: 'AP-01', name: '印尼新能源基地项目', country: '印度尼西亚', reviewStatus: '审查中' },
    { id: 'AP-02', name: '巴基斯坦公路工程', country: '巴基斯坦', reviewStatus: '待受理' },
    { id: 'AP-03', name: '孟加拉港口投标项目', country: '孟加拉国', reviewStatus: '已出附条件意见' }
  ];
  cm2State.appraises = [
    {
      id: 'APR-01',
      indicator: '重大决策合规审查覆盖率',
      score: 96,
      grade: '优秀',
      application: '纳入部门合规考核加分项'
    },
    { id: 'APR-02', indicator: '合规义务更新及时率', score: 82, grade: '良好', application: '纳入岗位合规培训计划' },
    { id: 'APR-03', indicator: '第三方尽调完成率', score: 71, grade: '合格', application: '高风险第三方限期补尽调' },
    { id: 'APR-04', indicator: '合规培训参与度', score: 88, grade: '良好', application: '保持培训计划排期' }
  ];
  cm2State.evalElements = [
    { code: 'ISO-4.1', name: '组织环境与合规方针', score: 88 },
    { code: 'ISO-5.1', name: '领导作用与治理职责', score: 86 },
    { code: 'ISO-6.1', name: '合规风险策划与义务管理', score: 84 },
    { code: 'ISO-7.1', name: '资源、能力与培训支持', score: 85 },
    { code: 'ISO-8.1', name: '合规运行控制与审查', score: 87 },
    { code: 'ISO-9.1', name: '绩效评价与监视测量', score: 83 },
    { code: 'ISO-10.1', name: '改进与 CAPA 闭环', score: 80 }
  ];
  cm2State.capas = [
    {
      id: 'CP-01',
      problem: '贸易代理尽调缺失',
      corrective: '补全代理人背景调查并签署承诺函',
      status: '已关闭',
      verifyResult: '尽调与承诺函齐备，验证有效',
      reopenCount: 0
    },
    {
      id: 'CP-02',
      problem: '境外用工合同口径偏差',
      corrective: '当地律师复核并更新合同模板',
      status: '验证中',
      verifyResult: '',
      reopenCount: 0
    },
    {
      id: 'CP-03',
      problem: '分包商廉洁承诺未签署',
      corrective: '补签廉洁承诺并纳入分包准入',
      status: '开放',
      verifyResult: '',
      reopenCount: 0
    },
    {
      id: 'CP-04',
      problem: '数据出境未完成评估',
      corrective: '开展数据出境评估并明确授权边界',
      status: '重开',
      verifyResult: '首轮验证不通过：评估范围不全，退回整改',
      reopenCount: 1
    },
    {
      id: 'CP-05',
      problem: '现场安全环保隐患整改滞后',
      corrective: '隐患清单挂牌督办并按期闭环',
      status: '已关闭',
      verifyResult: '隐患已闭环，验证有效',
      reopenCount: 0
    },
    {
      id: 'CP-06',
      problem: '跨境资金登记材料不全',
      corrective: '补全外汇登记凭证并优化付款前置审核',
      status: '开放',
      verifyResult: '',
      reopenCount: 0
    }
  ];
  cm2State.reviewMeeting = {
    inputs: [
      '年度合规义务变化清单与风险评估结果',
      '合规审查与咨询举报台账',
      '第三方尽调与承诺函签署情况',
      '体系评价与 CAPA 闭环情况'
    ],
    outputs: ['确认下一年度合规方针目标与资源投入', '明确高风险第三方限期整改责任', '批准合规培训与文化建设计划'],
    actions: [
      { id: 'AM-01', item: '补全高风险第三方尽调', owner: '采购部', status: '进行中' },
      { id: 'AM-02', item: '更新境外投资合规办法', owner: '法律合规部', status: '待启动' },
      { id: 'AM-03', item: '组织合规承诺补签', owner: '党建工作部', status: '进行中' }
    ]
  };
  cm2State.culturePlan =
    '开展合规承诺签署、廉洁宣传周与案例复盘宣讲，建立合规荣誉与违规通报机制，推动合规要求嵌入岗位日常操作。';
}

export function resetCm2Demo(): void {
  seedCockpit();
  seedObligations();
  seedReviews();
  seedHandbook();
  seedOperation();
}

resetCm2Demo();

// ---------------- 工具 ----------------

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

export function riskLevel(likelihood: number, impact: number): RiskLevel {
  const score = Number(likelihood) * Number(impact);
  if (score >= 20) return '重大';
  if (score >= 12) return '较大';
  if (score >= 6) return '一般';
  return '低';
}

// ---------------- 驾驶舱 ----------------

export function cockpitKpis(): KpiItem[] {
  return cm2State.kpis;
}

export function heatCells(): Array<{ likelihood: number; impact: number; cnt: number }> {
  const map = new Map<string, number>();
  cm2State.risks.forEach(r => {
    const k = `${r.likelihood}-${r.impact}`;
    map.set(k, (map.get(k) || 0) + 1);
  });
  return Array.from(map.entries()).map(([k, cnt]) => {
    const [l, i] = k.split('-').map(Number);
    return { likelihood: l, impact: i, cnt };
  });
}

export function governance(): { duties: string[]; conflictWarning: boolean } {
  return { duties: cm2State.duties, conflictWarning: true };
}

export function policy(): { version: string; statement: string; issueDate: string } {
  return {
    version: 'V3.0',
    statement: '合规创造价值，合规是经营底线；全员识别合规义务、按流程留痕、及时上报风险。',
    issueDate: '2026-12-01'
  };
}

export function goals(): SmartGoal[] {
  return cm2State.goals;
}

export function plans(): CompPlan[] {
  return cm2State.plans;
}

// ---------------- 义务 / 风险 ----------------

export function obligationList(query: {
  domain?: string;
  country?: string;
  status?: string;
  changedOnly?: boolean;
  keyword?: string;
}): Obligation[] {
  return cm2State.obligations.filter(o => {
    if (query.domain && o.domain !== query.domain) return false;
    if (query.country && !o.country.includes(query.country)) return false;
    if (query.status && o.status !== query.status) return false;
    if (query.changedOnly && !o.changedFlag) return false;
    const text = (query.keyword || '').trim().toLowerCase();
    if (text && !`${o.name} ${o.regulator}`.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function obligationSave(cmd: Partial<Obligation>): string {
  const abroad = cmd.domain && cmd.domain !== '境内';
  if (abroad && !(cmd.country || '').trim()) throw new Error('境外业务义务必须填写国别');
  if (!(cmd.name || '').trim()) throw new Error('义务名称不能为空');
  const id = cmd.id || `OB-${String(cm2State.obligations.length + 1).padStart(2, '0')}`;
  const exist = cm2State.obligations.find(o => o.id === id);
  if (exist) Object.assign(exist, cmd);
  else
    cm2State.obligations.unshift({
      id,
      name: cmd.name!,
      source: cmd.source || '内部制度',
      regulator: cmd.regulator || '合规管理部',
      country: cmd.country || '中国',
      domain: cmd.domain || '境内',
      linkedSystem: cmd.linkedSystem || '',
      linkedControl: cmd.linkedControl || '',
      status: cmd.status || '有效',
      changedFlag: Boolean(cmd.changedFlag)
    });
  return id;
}

export function riskList(): CompRisk[] {
  return cm2State.risks;
}

export function riskReassess(
  id: string,
  cmd: { likelihood: number; impact: number; cause: string; suggestion: string; measure: string }
): CompRisk {
  const r = cm2State.risks.find(x => x.id === id);
  if (!r) throw new Error('合规风险不存在');
  r.likelihood = Number(cmd.likelihood) || 1;
  r.impact = Number(cmd.impact) || 1;
  r.cause = cmd.cause;
  r.suggestion = cmd.suggestion;
  r.measure = cmd.measure;
  r.level = riskLevel(r.likelihood, r.impact);
  return r;
}

export function riskReport(): { sections: Array<{ title: string; body: string }> } {
  return {
    sections: [
      {
        title: '实施概况',
        body: '本期完成合规义务梳理与风险排查，覆盖对外贸易、境外投资、对外承包工程、境外日常经营与境内经营五个领域，在控合规风险 12 项。'
      },
      {
        title: '基本评价',
        body: '合规体系运行总体有效，重大决策与重大合同审查按流程执行；境外项目与第三方管理为主要薄弱环节。'
      },
      { title: '原因机制', body: '部分国别规则更新跟踪不及时，尽调与承诺函前置控制不足，跨部门合规信息衔接存在滞后。' },
      {
        title: '可能损失',
        body: '可能引发监管处罚、合同暂停、声誉受损与追偿成本增加，高风险第三方与境外用工事项需重点关注。'
      },
      {
        title: '处置建议',
        body: '限期补全高风险第三方尽调与承诺函，完善境外用工与数据出境合规清单，强化义务变化跟踪与培训。'
      },
      { title: '应对措施', body: '落实责任部门与期限，纳入 CAPA 闭环跟踪，定期向合规委员会报告整改进展。' }
    ]
  };
}

// ---------------- 审查 / 强制咨询 ----------------

export function reviewList(query: { type?: string; status?: string; keyword?: string }): CompReview[] {
  return cm2State.reviews.filter(r => {
    if (query.type && r.type !== query.type) return false;
    if (query.status && r.status !== query.status) return false;
    const text = (query.keyword || '').trim().toLowerCase();
    if (text && !`${r.title} ${r.no} ${r.unit}`.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function reviewDetail(id: string): CompReview {
  const r = cm2State.reviews.find(x => x.id === id);
  if (!r) throw new Error('审查事项不存在');
  return { ...r, materials: [...r.materials] };
}

export function reviewSaveOpinion(
  id: string,
  cmd: { opinion: OpinionType; opinionText: string; clauseRef: string; riskPoint: string }
): void {
  const r = cm2State.reviews.find(x => x.id === id);
  if (!r) throw new Error('审查事项不存在');
  if (!cmd.opinion) throw new Error('请选择意见类型');
  if (cmd.opinion !== '通过' && !cmd.opinionText.trim()) throw new Error('非通过意见必须填写理由');
  r.opinion = cmd.opinion;
  r.opinionText = cmd.opinionText;
  r.clauseRef = cmd.clauseRef;
  r.riskPoint = cmd.riskPoint;
  r.status = '已出意见';
}

export function reviewAccept(id: string): void {
  const r = cm2State.reviews.find(x => x.id === id);
  if (!r) throw new Error('审查事项不存在');
  r.status = '审查中';
}

export function reviewReceipt(id: string): string {
  const r = cm2State.reviews.find(x => x.id === id);
  if (!r) throw new Error('审查事项不存在');
  if (!r.opinion) throw new Error('未出具合规意见，不能登记回执');
  r.receiptNo = `CMP-RC-${String(cm2State.reviews.filter(x => x.receiptNo).length + 1).padStart(3, '0')}`;
  return r.receiptNo;
}

export function scopeRuleList(): ScopeRule[] {
  return cm2State.scopeRules;
}

export function scopeRuleToggle(id: string): void {
  const s = cm2State.scopeRules.find(x => x.id === id);
  if (!s) throw new Error('规则不存在');
  s.enabled = !s.enabled;
}

export function checkBlock(cmd: { type: ReviewType; amount: number }): {
  blocked: boolean;
  missing: string[];
  message: string;
} {
  const missing: string[] = [];
  const type = cmd.type;
  if (type === '境外项目') missing.push('当地法律意见书', '交易对手背景调查', '合规承诺函');
  if (type === '重大合同' && Number(cmd.amount) >= 5000) missing.push('交易对手尽调报告', '廉洁承诺函');
  if (type === '重大决策' && Number(cmd.amount) >= 3000) missing.push('国别 / 行业合规风险评估表');
  const blocked = missing.length > 0;
  return { blocked, missing, message: blocked ? `阻断：缺少 ${missing.join('、')}` : '可上会 / 可签约' };
}

// ---------------- 手册 / 承诺 / 申报 ----------------

export function handbookSections(): Array<{ name: string; count: number }> {
  const map = new Map<string, number>();
  cm2State.clauses.forEach(c => map.set(c.section, (map.get(c.section) || 0) + 1));
  return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
}

export function clauseList(section?: string): HandbookClause[] {
  return section ? cm2State.clauses.filter(c => c.section === section) : cm2State.clauses;
}

export function clauseConfirm(id: string): void {
  const c = cm2State.clauses.find(x => x.id === id);
  if (!c) throw new Error('条款不存在');
  c.confirmed = true;
}

export function postMatrix(): PostNode[] {
  return cm2State.posts;
}

export function unsignedList(): UnsignedUnit[] {
  return cm2State.unsigned;
}

export function declarations(): Declaration[] {
  return cm2State.declarations;
}

export function declarationSubmit(cmd: {
  kind: Declaration['kind'];
  counterparty: string;
  relation: string;
  description: string;
  amount: number;
}): void {
  if (!cmd.counterparty.trim()) throw new Error('请填写交易相对方');
  cm2State.declarations.unshift({
    id: `DC-${String(cm2State.declarations.length + 1).padStart(2, '0')}`,
    kind: cmd.kind,
    counterparty: cmd.counterparty.trim(),
    relation: cmd.relation.trim(),
    description: cmd.description.trim(),
    amount: Number(cmd.amount) || 0,
    status: '审核中',
    submitAt: nowText()
  });
}

/** 承诺签署催办（演示态更新催办次数与时间并留痕） */
export function unsignedUrge(id: string): UnsignedUnit {
  const u = cm2State.unsigned.find(x => x.id === id);
  if (!u) throw new Error('签署单位不存在');
  u.urgeCount = (u.urgeCount || 0) + 1;
  u.lastUrgedAt = nowText();
  return u;
}

/** 第三方准入审批：缺项未补齐时阻断，通过后写入审批留痕 */
export function thirdpartyApprove(id: string, approver = '合规管理员'): Thirdparty {
  const t = cm2State.thirdparties.find(x => x.id === id);
  if (!t) throw new Error('第三方不存在');
  if (t.missing.length) throw new Error(`准入阻断：${t.name} 缺少 ${t.missing.join('、')}`);
  if (!t.promiseSigned) throw new Error(`准入阻断：${t.name} 尚未签署承诺函`);
  t.approved = true;
  t.approvedAt = nowText();
  t.approvedBy = approver;
  return t;
}

// ---------------- 运行 ----------------

export function trainPlans(): TrainPlan[] {
  return cm2State.trainPlans;
}

export function trainRecords(): TrainRecord[] {
  return cm2State.trainRecords;
}

export function retrainTasks(): RetrainTask[] {
  return cm2State.retrainTasks;
}

export function consultList(): Consult[] {
  return cm2State.consults;
}

export function consultReply(id: string, reply: string): void {
  const c = cm2State.consults.find(x => x.id === id);
  if (!c) throw new Error('咨询记录不存在');
  if (!reply.trim()) throw new Error('请填写答复内容');
  c.reply = reply.trim();
  c.status = '已答复';
}

export function whistleList(): Whistle[] {
  return cm2State.whistles;
}

export function whistleDetail(id: string): Whistle {
  const w = cm2State.whistles.find(x => x.id === id);
  if (!w) throw new Error('举报工单不存在');
  return { ...w };
}

export function thirdpartyList(): Thirdparty[] {
  return cm2State.thirdparties;
}

export function abroadProjects(): { id: string; name: string; country: string; reviewStatus: string }[] {
  return cm2State.abroadProjects;
}

export function appraises(): Appraise[] {
  return cm2State.appraises;
}

export function evalElements(): { code: string; name: string; score: number }[] {
  return cm2State.evalElements;
}

export function capaList(): Cpa[] {
  return cm2State.capas;
}

export function capaVerify(id: string, valid: boolean): void {
  const c = cm2State.capas.find(x => x.id === id);
  if (!c) throw new Error('CAPA 记录不存在');
  if (valid) {
    c.status = '已关闭';
    c.verifyResult = '措施验证有效，予以关闭';
  } else {
    c.status = '重开';
    c.reopenCount += 1;
    c.verifyResult = '验证不通过，退回整改并重新跟踪';
  }
}

export function reviewMeeting(): typeof cm2State.reviewMeeting {
  return cm2State.reviewMeeting;
}

export function culturePlan(): string {
  return cm2State.culturePlan;
}

export { paginate };
