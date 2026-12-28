/**
 * 20261225-chenweihua：W07 舞弊举报核心域演示内存库（reactive）。
 * 覆盖：舞弊风险库 / 警示教育案例 / 举报工单 / 调查项目。
 * 演示态新增风险、重新评估、案例学习、工单受理/退回/分办/办结、调查项目推进、
 * 线上举报提交等操作实时改写本内存库，resetFraudCoreDemo() 复位。
 * 页面只经 api/fraud-core-ext-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

/** 演示态操作时间取浏览器真实时间，新增/流转记录不写死日期 */
function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function demoToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function demoNow(): string {
  const d = new Date();
  return `${demoToday()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function demoDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// ---------------- 枚举与类型 ----------------

export type FraudRiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface FraudRiskTypeNode {
  id: string;
  name: string;
  children: Array<{ id: string; name: string }>;
}

export interface FraudRisk {
  id: string;
  code: string;
  typeId: string;
  typeName: string;
  description: string;
  hotSpot: string;
  indicator: string;
  level: FraudRiskLevel;
  unit: string;
  owner: string;
  assessDate: string;
  status: 'ACTIVE' | 'MONITOR';
}

export type CaseSecrecy = 'PUBLIC' | 'INTERNAL' | 'SECRET';

export interface FraudCase {
  id: string;
  code: string;
  title: string;
  industry: string;
  year: number;
  secrecy: CaseSecrecy;
  summary: string;
  modus: string;
  result: string;
  lesson: string;
  learnedCount: number;
  passRate: number;
  learned: boolean;
}

export type TicketStatus =
  'PENDING' | 'ACCEPTED' | 'INITIAL' | 'FILED' | 'INVESTIGATING' | 'FEEDBACK' | 'CLOSED' | 'REJECTED';
export type TicketUrgency = 'URGENT' | 'NORMAL' | 'ROUTINE';

export interface TicketTimeline {
  stage: string;
  at: string;
  by: string;
  note: string;
}
export interface TicketAttachment {
  name: string;
  size: string;
}
export interface TicketMember {
  name: string;
  role: string;
}
export interface TicketInterview {
  id: string;
  person: string;
  date: string;
  summary: string;
}
export interface TicketEvidence {
  id: string;
  name: string;
  type: string;
  date: string;
}

export interface FraudTicket {
  id: string;
  code: string;
  queryCode: string;
  anonymous: boolean;
  category: string;
  targetName: string;
  targetUnit: string;
  matter: string;
  reporter: string;
  urgency: TicketUrgency;
  status: TicketStatus;
  handler: string;
  dept: string;
  acceptDate: string;
  deadline: string;
  overdue: boolean;
  attachments: TicketAttachment[];
  timeline: TicketTimeline[];
  members: TicketMember[];
  interviews: TicketInterview[];
  evidence: TicketEvidence[];
  conclusion: string;
  feedback: string;
}

export type InvStage = 'PLANNING' | 'INTERVIEW' | 'EVIDENCE' | 'REPORT' | 'CLOSED';

export interface FraudInvestigation {
  id: string;
  code: string;
  name: string;
  stage: InvStage;
  leader: string;
  members: string[];
  ticketCode: string;
  startDate: string;
  deadline: string;
  templates: string[];
  evidenceCount: number;
  report: string;
  conclusion: string;
}

export interface ReportSubmitCmd {
  anonymous: boolean;
  category: string;
  targetName: string;
  targetUnit: string;
  matter: string;
  reporter: string;
  attachments: TicketAttachment[];
  captcha: string;
}

// ---------------- 内存状态 ----------------

const state = reactive({
  risks: [] as FraudRisk[],
  cases: [] as FraudCase[],
  tickets: [] as FraudTicket[],
  investigations: [] as FraudInvestigation[]
});

let riskSeq = 0;
let ticketSeq = 0;
let invSeq = 0;

function nextCode(prefix: string, seq: number): string {
  return `${prefix}-2026-${String(seq).padStart(2, '0')}`;
}

// ---------------- 播种 / 复位 ----------------

function seedRisks(): FraudRisk[] {
  return [
    {
      id: 'risk-01',
      code: 'FRD-2026-01',
      typeId: 'T1-1',
      typeName: '资金挪用',
      description: '部门负责人或资金经办人员利用备用金、往来款长期挂账等方式占用公司资金，到期未归还。',
      hotSpot: '备用金拨付与回收、往来款冲销',
      indicator: '备用金长期挂账、往来款异常冲销、期末资金划转集中',
      level: 'HIGH',
      unit: '总部财务部',
      owner: '王建国',
      assessDate: '2026-09-12',
      status: 'ACTIVE'
    },
    {
      id: 'risk-02',
      code: 'FRD-2026-02',
      typeId: 'T1-2',
      typeName: '虚假报销',
      description: '员工通过虚开、连号发票、拆分票据等方式报销与公务无关的费用。',
      hotSpot: '费用票据审核与审批',
      indicator: '连号发票、报销频次突增、票据商户集中在少数商户',
      level: 'MEDIUM',
      unit: '华东分公司',
      owner: '李秀兰',
      assessDate: '2026-08-20',
      status: 'ACTIVE'
    },
    {
      id: 'risk-03',
      code: 'FRD-2026-03',
      typeId: 'T1-3',
      typeName: '存货与资产侵占',
      description: '仓储或资产管理人员利用盘点差异、领用出库等环节侵占原材料、备品备件与固定资产。',
      hotSpot: '仓库盘点与领用出库',
      indicator: '账实差异率偏高、盘点调整频繁、出库单据事后补录',
      level: 'HIGH',
      unit: '北方装备制造公司',
      owner: '张志强',
      assessDate: '2026-07-15',
      status: 'ACTIVE'
    },
    {
      id: 'risk-04',
      code: 'FRD-2026-04',
      typeId: 'T2-1',
      typeName: '围标串标',
      description: '投标方之间或投标方与招标方串通报价、陪标，使特定供应商中标，抬高采购价格。',
      hotSpot: '招标公告与投标评审',
      indicator: '投标文件雷同、报价呈规律性差异、中标供应商在固定名单内轮换',
      level: 'CRITICAL',
      unit: '总部采购中心',
      owner: '陈淑芬',
      assessDate: '2026-10-08',
      status: 'ACTIVE'
    },
    {
      id: 'risk-05',
      code: 'FRD-2026-05',
      typeId: 'T2-2',
      typeName: '回扣与利益输送',
      description: '采购人员在供应商准入、合同续签、验收结算等环节收受回扣或向关联方输送利益。',
      hotSpot: '供应商准入与合同续签',
      indicator: '供应商资质与中标率背离、关联方持股、异常高额合同追加',
      level: 'HIGH',
      unit: '华南供应链管理部',
      owner: '刘德海',
      assessDate: '2026-09-30',
      status: 'ACTIVE'
    },
    {
      id: 'risk-06',
      code: 'FRD-2026-06',
      typeId: 'T2-3',
      typeName: '虚假供应商',
      description: '供应商建档环节虚构经营主体、重合联系方式与注册地址，套取货款后失联。',
      hotSpot: '供应商建档与付款验收',
      indicator: '注册地址重合、联系人电话相同、无实质经营场所与履约记录',
      level: 'MEDIUM',
      unit: '西南工程公司',
      owner: '赵桂英',
      assessDate: '2026-06-18',
      status: 'MONITOR'
    },
    {
      id: 'risk-07',
      code: 'FRD-2026-07',
      typeId: 'T3-1',
      typeName: '虚假销售',
      description: '销售人员通过期末集中签约、虚构合同条款、配合退货等方式虚增销售业绩与收入。',
      hotSpot: '销售合同签订与收入确认',
      indicator: '期末集中签约、退货率异常、合同条款不对等、验收滞后',
      level: 'MEDIUM',
      unit: '华中建设公司',
      owner: '孙立军',
      assessDate: '2026-08-05',
      status: 'ACTIVE'
    },
    {
      id: 'risk-08',
      code: 'FRD-2026-08',
      typeId: 'T3-2',
      typeName: '应收账款舞弊',
      description: '往来对账、坏账核销环节隐瞒客户真实情况，通过集中核销、伪造回函掩盖应收款风险。',
      hotSpot: '往来对账与坏账核销',
      indicator: '账龄结构恶化、坏账核销集中、对账回函缺失或格式雷同',
      level: 'HIGH',
      unit: '华东分公司',
      owner: '周敏',
      assessDate: '2026-09-22',
      status: 'ACTIVE'
    },
    {
      id: 'risk-09',
      code: 'FRD-2026-09',
      typeId: 'T4-1',
      typeName: '虚报薪酬与考勤',
      description: '考勤汇总、薪酬发放环节存在代打卡、加班时长虚增、离职人员仍在册冒领薪酬等情形。',
      hotSpot: '考勤汇总与薪酬发放',
      indicator: '代打卡记录、加班时长异常集中、离职人员仍出现在工资表',
      level: 'LOW',
      unit: '总部人力资源部',
      owner: '吴国栋',
      assessDate: '2026-07-28',
      status: 'MONITOR'
    },
    {
      id: 'risk-10',
      code: 'FRD-2026-10',
      typeId: 'T5-2',
      typeName: '审批绕过与数据造假',
      description: '利用系统权限漏洞或事后修改单据，跳过审批节点、篡改业务数据规避内部控制。',
      hotSpot: '系统权限与单据审批流转',
      indicator: '越权操作日志、单据被事后修改、审批节点被跳过',
      level: 'HIGH',
      unit: '信息技术部',
      owner: '郑晓燕',
      assessDate: '2026-10-15',
      status: 'ACTIVE'
    }
  ];
}

function seedCases(): FraudCase[] {
  return [
    {
      id: 'case-01',
      code: 'CASE-2026-01',
      title: '某工程公司项目经理套取分包工程款案',
      industry: '工程建设',
      year: 2025,
      secrecy: 'INTERNAL',
      summary: '项目经理在分包结算中虚构工程量与临建投入，通过关联班组套取工程款 286 万元。',
      modus: '虚增土方与临建工程量、伪造现场签证、由亲属持股的劳务公司承接结算。',
      result: '追缴违规所得 286 万元，责任人解除劳动合同并移送纪检监察，两名审批人员被问责。',
      lesson: '分包结算须留存现场影像与第三方复核记录，关联班组准入须穿透核查。',
      learnedCount: 1286,
      passRate: 92.4,
      learned: true
    },
    {
      id: 'case-02',
      code: 'CASE-2026-02',
      title: '供应链管理部采购回扣窝案',
      industry: '供应链',
      year: 2025,
      secrecy: 'SECRET',
      summary: '采购岗位 3 人在钢材、管件采购中收受供应商回扣合计 174 万元，抬高采购单价。',
      modus: '拆分采购规避招标、向指定供应商倾斜评审、接受供货商安排的旅游与消费。',
      result: '3 人均被解除劳动合同并移送司法机关，供应商列入黑名单并纳入集团信用档案。',
      lesson: '采购关键岗位定期轮岗，合同价格与市场比价须留痕，异常接待须主动报备。',
      learnedCount: 964,
      passRate: 88.1,
      learned: false
    },
    {
      id: 'case-03',
      code: 'CASE-2026-03',
      title: '制造企业存货盘点侵占案',
      industry: '制造',
      year: 2024,
      secrecy: 'PUBLIC',
      summary: '仓库主管利用月度盘点监督缺位，侵占铜材、备品备件折合 92 万元，以盘亏核销掩盖。',
      modus: '推迟盘点、篡改库存台账、将盘亏计入正常损耗，长期与供应商串通处理余料。',
      result: '责任人退赔 92 万元并解除合同，仓储管理改为双人盘点、抽盘与系统库存联动。',
      lesson: '盘点计划与结果分离保管，盘亏须有独立复核，余料处置须公开竞价。',
      learnedCount: 1520,
      passRate: 94.7,
      learned: true
    },
    {
      id: 'case-04',
      code: 'CASE-2026-04',
      title: '供应商注册资料造假骗取中标案',
      industry: '工程建设',
      year: 2025,
      secrecy: 'INTERNAL',
      summary: '5 家供应商使用重合地址、联系人与银行账户注册资料，伪造业绩与资质骗取幕墙工程中标。',
      modus: '批量注册空壳公司、照搬同类工程业绩、评审阶段提供虚假授权与保证金凭证。',
      result: '取消中标资格并没收投标保证金，相关线索移送市场监管部门，建档环节增加实地核验。',
      lesson: '供应商建档须核验社保、水电与经营场所，中标后履约能力须二次复核。',
      learnedCount: 872,
      passRate: 85.9,
      learned: false
    },
    {
      id: 'case-05',
      code: 'CASE-2026-05',
      title: '驻外机构费用虚假报销案',
      industry: '综合',
      year: 2024,
      secrecy: 'PUBLIC',
      summary: '驻外办事人员以加油票、餐饮票、住宿票拆分报销私人消费，累计虚列费用 47 万元。',
      modus: '收集亲友票据、连号开票、将家庭消费包装为业务招待，单据审批流于形式。',
      result: '退回违规报销款项，通报批评并扣减绩效，驻外费用纳入季度专项审计。',
      lesson: '报销须附业务场景说明，大额招待须事前申请，票据商户与行程交叉核验。',
      learnedCount: 1105,
      passRate: 90.3,
      learned: true
    },
    {
      id: 'case-06',
      code: 'CASE-2026-06',
      title: '销售业绩虚增与跨期确认收入案',
      industry: '制造',
      year: 2025,
      secrecy: 'INTERNAL',
      summary: '区域销售团队在年末提前签约、次年退货，虚增四季度销售收入 310 万元。',
      modus: '签订附退货条款合同、配合压货确认收入，回款与验收滞后不做风险提示。',
      result: '冲回虚增收入并调整考核口径，销售负责人降职，合同评审增加退货条款审查。',
      lesson: '收入确认须匹配验收与回款进度，附退货权合同须单独披露并复核。',
      learnedCount: 768,
      passRate: 83.6,
      learned: false
    },
    {
      id: 'case-07',
      code: 'CASE-2026-07',
      title: '应收账款长期挂账核销舞弊案',
      industry: '综合',
      year: 2024,
      secrecy: 'INTERNAL',
      summary: '销售人员隐瞒客户失联事实，集中核销坏账 138 万元，部分款项被个人占用。',
      modus: '伪造对账回函、隐瞒催款记录，将占用款项混在应收款中挂账后申请核销。',
      result: '追缴被占用资金，责任人解除合同，往来对账由财务部门独立发函并回收回执。',
      lesson: '对账回函必须由财务独立获取，坏账核销须附催收记录与客户信用复核。',
      learnedCount: 694,
      passRate: 86.2,
      learned: false
    },
    {
      id: 'case-08',
      code: 'CASE-2026-08',
      title: '招投标文件围标串标案',
      industry: '工程建设',
      year: 2025,
      secrecy: 'SECRET',
      summary: '3 家投标人电子标书 MAC 地址、报价规律一致，串通承接配套安装工程，涉及金额 520 万元。',
      modus: '由同一人制作标书、报价按预设比例排布，中标后再分包给陪标方。',
      result: '投标无效，3 家单位列入禁入名单，招标环节增加标书元数据与报价偏离分析。',
      lesson: '评标须检查标书元数据一致性与报价离散度，陪标线索须追溯资金往来。',
      learnedCount: 588,
      passRate: 81.7,
      learned: false
    },
    {
      id: 'case-09',
      code: 'CASE-2026-09',
      title: '离职人员薪酬冒领案',
      industry: '人力资源',
      year: 2023,
      secrecy: 'PUBLIC',
      summary: '人力经办未及时办理离职减员，导致 2 名离职人员薪酬继续发放 4 个月，合计 26 万元。',
      modus: '保留离职人员银行账户、考勤未销假，薪酬表与离职状态未做系统联动校验。',
      result: '追回冒领款项，经办人调离岗位，人事与薪酬系统增加离职减员自动校验。',
      lesson: '离职、考勤、薪酬数据须系统联动，工资表发放前须与花名册交叉核对。',
      learnedCount: 1342,
      passRate: 95.1,
      learned: true
    },
    {
      id: 'case-10',
      code: 'CASE-2026-10',
      title: '系统权限越权审批绕过案',
      industry: '信息技术',
      year: 2025,
      secrecy: 'INTERNAL',
      summary: '综合岗位人员利用遗留高权限账号跳过审批直接提交采购单据，涉及违规采购 73 万元。',
      modus: '共用账号、权限未随岗位调整回收，事后修改审批状态掩盖越级操作。',
      result: '回收共用账号并完成权限清理，违规采购终止结算，单据操作日志纳入定期审计。',
      lesson: '权限按岗位最小化授予并定期复核，共用账号必须清理，关键操作日志不可事后篡改。',
      learnedCount: 641,
      passRate: 84.9,
      learned: false
    }
  ];
}

function seedTickets(): FraudTicket[] {
  const mk = (
    idx: number,
    patch: Partial<FraudTicket> & {
      category: string;
      targetName: string;
      targetUnit: string;
      matter: string;
      urgency: TicketUrgency;
      status: TicketStatus;
      handler: string;
      dept: string;
      acceptDate: string;
      deadline: string;
      timeline: TicketTimeline[];
    }
  ): FraudTicket => ({
    id: `ticket-${idx}`,
    code: nextCode('FR', idx),
    queryCode: `JB-2026-${String(120 + idx).padStart(6, '0')}`,
    anonymous: false,
    reporter: '匿名举报人',
    attachments: [],
    members: [],
    interviews: [],
    evidence: [],
    conclusion: '',
    feedback: '',
    overdue: false,
    ...patch
  });
  return [
    mk(1, {
      category: '采购回扣',
      targetName: '刘德海（采购主管）',
      targetUnit: '华南供应链管理部',
      matter: '反映采购主管在管件供应商续签中收受回扣，供应商报价明显高于市场均价，请求核查近一年合同与付款记录。',
      urgency: 'URGENT',
      status: 'PENDING',
      handler: '待分派',
      dept: '纪检监察部',
      acceptDate: '2026-12-22',
      deadline: '2026-12-29',
      timeline: [{ stage: '已受理', at: '2026-12-22 09:40', by: '举报平台', note: '线索已登记，等待分派承办人。' }],
      attachments: [{ name: '合同清单（摘录）.xlsx', size: '286 KB' }]
    }),
    mk(2, {
      category: '虚假报销',
      targetName: '华东分公司综合组',
      targetUnit: '华东分公司',
      matter: '反映驻外人员收集私人发票拆分报销招待与差旅费用，票据商户集中在两家餐饮商户。',
      urgency: 'NORMAL',
      status: 'PENDING',
      handler: '待分派',
      dept: '审计监察部',
      acceptDate: '2026-12-20',
      deadline: '2026-12-30',
      timeline: [{ stage: '已受理', at: '2026-12-20 15:12', by: '举报平台', note: '线索已登记，等待分派承办人。' }]
    }),
    mk(3, {
      category: '存货侵占',
      targetName: '北方装备制造公司仓储组',
      targetUnit: '北方装备制造公司',
      matter: '反映仓库主管在备品备件出库与盘点中存在账实不符，余料处置未公开竞价。',
      urgency: 'NORMAL',
      status: 'ACCEPTED',
      handler: '王建国',
      dept: '审计监察部',
      acceptDate: '2026-12-16',
      deadline: '2027-01-06',
      timeline: [
        { stage: '已受理', at: '2026-12-16 10:05', by: '纪检监察部', note: '已指定承办人，调取近半年盘点记录。' }
      ]
    }),
    mk(4, {
      category: '围标串标',
      targetName: '总部采购中心评审组',
      targetUnit: '总部采购中心',
      matter: '反映近期三个配套工程投标文件雷同、报价呈规律性差异，疑似围标串标，请求核查标书元数据与中标记录。',
      urgency: 'URGENT',
      status: 'INITIAL',
      handler: '陈淑芬',
      dept: '纪检监察部',
      acceptDate: '2026-12-12',
      deadline: '2026-12-26',
      timeline: [
        { stage: '已受理', at: '2026-12-12 14:30', by: '纪检监察部', note: '受理并组建核查小组。' },
        {
          stage: '初核中',
          at: '2026-12-15 09:20',
          by: '陈淑芬',
          note: '比对标书元数据与报价离散度，调取投标保证金流水。'
        }
      ],
      attachments: [{ name: '投标文件比对表.pdf', size: '1.2 MB' }]
    }),
    mk(5, {
      category: '应收账款舞弊',
      targetName: '华东分公司销售一组',
      targetUnit: '华东分公司',
      matter: '反映对账回函缺失，部分客户已失联仍未核销，怀疑应收款被个人长期占用。',
      urgency: 'NORMAL',
      status: 'FILED',
      handler: '周敏',
      dept: '审计监察部',
      acceptDate: '2026-12-08',
      deadline: '2027-01-12',
      timeline: [
        { stage: '已受理', at: '2026-12-08 11:18', by: '审计监察部', note: '受理并调取往来明细账。' },
        { stage: '初核中', at: '2026-12-11 16:40', by: '周敏', note: '财务独立发函对账，回收回执后评估坏账风险。' },
        { stage: '已立案', at: '2026-12-18 10:00', by: '审计监察部', note: '初核发现多笔异常挂账，正式立案调查。' }
      ]
    }),
    mk(6, {
      category: '虚假供应商',
      targetName: '西南工程公司采购岗',
      targetUnit: '西南工程公司',
      matter: '反映新增供应商注册地址与联系人重合，无实质履约记录即获得两笔大额货款。',
      urgency: 'NORMAL',
      status: 'INVESTIGATING',
      handler: '赵桂英',
      dept: '审计监察部',
      acceptDate: '2026-12-05',
      deadline: '2027-01-08',
      timeline: [
        { stage: '已受理', at: '2026-12-05 09:50', by: '审计监察部', note: '受理并核验供应商资质。' },
        { stage: '已立案', at: '2026-12-10 14:10', by: '审计监察部', note: '建档资料存在多处造假，立案调查。' },
        { stage: '调查中', at: '2026-12-19 15:30', by: '赵桂英', note: '实地走访经营场所，追查货款资金流向。' }
      ]
    }),
    mk(7, {
      category: '审批绕过与数据造假',
      targetName: '信息技术部系统管理员',
      targetUnit: '信息技术部',
      matter: '反映遗留高权限账号跳过审批直接提交采购单据，单据状态被事后修改。',
      urgency: 'ROUTINE',
      status: 'FEEDBACK',
      handler: '郑晓燕',
      dept: '纪检监察部',
      acceptDate: '2026-11-28',
      deadline: '2026-12-18',
      timeline: [
        { stage: '已受理', at: '2026-11-28 10:35', by: '纪检监察部', note: '受理并导出权限与操作日志。' },
        { stage: '已立案', at: '2026-12-02 09:00', by: '纪检监察部', note: '越权操作记录核实清楚，立案调查。' },
        { stage: '调查中', at: '2026-12-09 13:25', by: '郑晓燕', note: '完成权限清理与日志追溯。' },
        { stage: '已反馈', at: '2026-12-20 17:00', by: '郑晓燕', note: '结论与整改建议已反馈举报人。' }
      ]
    }),
    mk(8, {
      category: '虚报薪酬与考勤',
      targetName: '总部人力资源部薪酬岗',
      targetUnit: '总部人力资源部',
      matter: '反映离职人员减员不及时，存在薪酬继续发放迹象。',
      urgency: 'ROUTINE',
      status: 'CLOSED',
      handler: '吴国栋',
      dept: '审计监察部',
      acceptDate: '2026-11-20',
      deadline: '2026-12-10',
      timeline: [
        { stage: '已受理', at: '2026-11-20 14:00', by: '审计监察部', note: '受理并核对工资表与花名册。' },
        { stage: '调查中', at: '2026-11-26 10:40', by: '吴国栋', note: '核查考勤与离职状态联动校验。' },
        { stage: '已反馈', at: '2026-12-08 16:20', by: '吴国栋', note: '未发现冒领，系统提示已固化校验规则。' },
        { stage: '已办结', at: '2026-12-12 09:30', by: '审计监察部', note: '线索办结，纳入人力资源专项复核。' }
      ],
      conclusion: '未发现离职人员薪酬冒领，工资表与花名册核对一致；已在系统中固化离职减员校验。',
      feedback: '已向举报人反馈核查结论，系统校验规则上线运行。'
    }),
    mk(9, {
      category: '兼职竞业',
      targetName: '华中建设公司技术岗',
      targetUnit: '华中建设公司',
      matter: '反映员工在外开设同类公司并承接集团业务，存在兼职竞业嫌疑。',
      urgency: 'ROUTINE',
      status: 'REJECTED',
      handler: '孙立军',
      dept: '纪检监察部',
      acceptDate: '2026-11-15',
      deadline: '2026-11-28',
      timeline: [
        { stage: '已受理', at: '2026-11-15 10:10', by: '纪检监察部', note: '受理并核实在外任职情况。' },
        {
          stage: '已退回',
          at: '2026-11-22 15:40',
          by: '孙立军',
          note: '线索指向的公司与本人无持股关联，证据不足，不予立案。'
        }
      ]
    }),
    mk(10, {
      category: '资金挪用',
      targetName: '总部财务部出纳岗',
      targetUnit: '总部财务部',
      matter: '反映备用金长期挂账，往来款冲销异常，怀疑资金被个人占用。',
      urgency: 'URGENT',
      status: 'INVESTIGATING',
      handler: '王建国',
      dept: '纪检监察部',
      acceptDate: '2026-12-02',
      deadline: '2026-12-19',
      overdue: true,
      timeline: [
        { stage: '已受理', at: '2026-12-02 09:15', by: '纪检监察部', note: '受理并冻结相关备用金账户。' },
        { stage: '已立案', at: '2026-12-06 11:30', by: '纪检监察部', note: '往来款异常冲销属实，立案调查。' },
        { stage: '调查中', at: '2026-12-18 14:50', by: '王建国', note: '追查资金流向并核对银行回单，已超办理时限。' }
      ],
      attachments: [{ name: '备用金明细账.xlsx', size: '412 KB' }]
    })
  ];
}

function seedInvestigations(): FraudInvestigation[] {
  const mk = (
    idx: number,
    patch: Partial<FraudInvestigation> & {
      name: string;
      stage: InvStage;
      leader: string;
      members: string[];
      ticketCode: string;
      startDate: string;
      deadline: string;
      templates: string[];
      evidenceCount: number;
      report: string;
      conclusion: string;
    }
  ): FraudInvestigation => ({
    id: `inv-${idx}`,
    code: nextCode('IV', idx),
    ...patch
  });
  return [
    mk(1, {
      name: '华南供应链采购回扣线索调查',
      stage: 'PLANNING',
      leader: '陈淑芬',
      members: ['陈淑芬', '冯建华', '褚桂芳'],
      ticketCode: 'FR-2026-01',
      startDate: '2026-12-22',
      deadline: '2027-01-15',
      templates: ['采购岗位访谈提纲', '供应商问询笔录模板', '资金流向核查清单'],
      evidenceCount: 2,
      report: '调查方案已编制，明确访谈对象、取证范围与时间节点。',
      conclusion: ''
    }),
    mk(2, {
      name: '华东分公司虚假报销核查',
      stage: 'PLANNING',
      leader: '李秀兰',
      members: ['李秀兰', '蒋文博'],
      ticketCode: 'FR-2026-02',
      startDate: '2026-12-20',
      deadline: '2027-01-10',
      templates: ['费用报销访谈提纲', '票据核验清单'],
      evidenceCount: 0,
      report: '待线索分派后启动访谈与票据抽样核验。',
      conclusion: ''
    }),
    mk(3, {
      name: '北方装备仓储存货侵占调查',
      stage: 'INTERVIEW',
      leader: '王建国',
      members: ['王建国', '沈丽华'],
      ticketCode: 'FR-2026-03',
      startDate: '2026-12-16',
      deadline: '2027-01-06',
      templates: ['仓储岗位访谈提纲', '盘点记录核验清单', '余料处置问询笔录'],
      evidenceCount: 4,
      report: '已完成库房负责人与经办人员访谈，盘点记录抽样核验进行中。',
      conclusion: ''
    }),
    mk(4, {
      name: '配套工程围标串标专项调查',
      stage: 'EVIDENCE',
      leader: '陈淑芬',
      members: ['陈淑芬', '冯建华', '郑晓燕'],
      ticketCode: 'FR-2026-04',
      startDate: '2026-12-12',
      deadline: '2026-12-26',
      templates: ['标书元数据比对表', '报价偏离分析表', '投标保证金流水核查清单'],
      evidenceCount: 7,
      report: '标书元数据与报价规律比对完成，保证金与关联账户流水取证中。',
      conclusion: ''
    }),
    mk(5, {
      name: '华东分公司应收款挂账调查',
      stage: 'EVIDENCE',
      leader: '周敏',
      members: ['周敏', '吴国栋'],
      ticketCode: 'FR-2026-05',
      startDate: '2026-12-08',
      deadline: '2027-01-12',
      templates: ['往来对账函模板', '客户信用复核表', '坏账核销核查清单'],
      evidenceCount: 5,
      report: '财务独立发函对账回收回执，部分客户失联事实正在核实。',
      conclusion: ''
    }),
    mk(6, {
      name: '西南工程虚假供应商调查',
      stage: 'INTERVIEW',
      leader: '赵桂英',
      members: ['赵桂英', '蒋文博'],
      ticketCode: 'FR-2026-06',
      startDate: '2026-12-05',
      deadline: '2027-01-08',
      templates: ['供应商准入问询笔录', '经营场所实地核验表', '付款验收核验清单'],
      evidenceCount: 6,
      report: '已实地走访供应商经营场所，建档资料造假线索固定。',
      conclusion: ''
    }),
    mk(7, {
      name: '信息技术部越权审批绕过调查',
      stage: 'REPORT',
      leader: '郑晓燕',
      members: ['郑晓燕', '冯建华'],
      ticketCode: 'FR-2026-07',
      startDate: '2026-11-28',
      deadline: '2026-12-18',
      templates: ['权限与操作日志核验表', '系统管理员访谈提纲'],
      evidenceCount: 8,
      report: '权限清理与日志追溯完成，调查报告已形成初稿，待提交结论。',
      conclusion: ''
    }),
    mk(8, {
      name: '人力资源薪酬考勤复核',
      stage: 'CLOSED',
      leader: '吴国栋',
      members: ['吴国栋', '李秀兰'],
      ticketCode: 'FR-2026-08',
      startDate: '2026-11-20',
      deadline: '2026-12-10',
      templates: ['工资表与花名册核对表', '考勤联动校验复核单'],
      evidenceCount: 3,
      report: '复核完成，未发现冒领，系统离职减员校验已上线。',
      conclusion: '线索不成立，纳入人力资源专项复核。'
    }),
    mk(9, {
      name: '华中建设兼职竞业线索核查',
      stage: 'CLOSED',
      leader: '孙立军',
      members: ['孙立军'],
      ticketCode: 'FR-2026-09',
      startDate: '2026-11-15',
      deadline: '2026-11-28',
      templates: ['外部任职情况核查表', '关联企业持股比对表'],
      evidenceCount: 2,
      report: '外部企业与本人无持股与任职关联，证据不足退回。',
      conclusion: '不予立案，线索退回备查。'
    }),
    mk(10, {
      name: '总部财务部备用金占用调查',
      stage: 'EVIDENCE',
      leader: '王建国',
      members: ['王建国', '周敏', '褚桂芳'],
      ticketCode: 'FR-2026-10',
      startDate: '2026-12-02',
      deadline: '2026-12-19',
      templates: ['备用金账户核对表', '银行回单取证清单', '出纳岗位访谈提纲'],
      evidenceCount: 9,
      report: '资金流向与银行回单核对中，调查已超办理时限，需加快结论形成。',
      conclusion: ''
    })
  ];
}

export function resetFraudCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  state.risks = clone(seedRisks());
  state.cases = clone(seedCases());
  state.tickets = clone(seedTickets());
  state.investigations = clone(seedInvestigations());
  riskSeq = state.risks.length;
  ticketSeq = state.tickets.length;
  invSeq = state.investigations.length;
}

resetFraudCoreDemo();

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

// ---------------- 舞弊风险库 ----------------

export const FRAUD_RISK_TYPES: FraudRiskTypeNode[] = [
  {
    id: 'T1',
    name: '资金与资产舞弊',
    children: [
      { id: 'T1-1', name: '资金挪用' },
      { id: 'T1-2', name: '虚假报销' },
      { id: 'T1-3', name: '存货与资产侵占' }
    ]
  },
  {
    id: 'T2',
    name: '采购与供应商舞弊',
    children: [
      { id: 'T2-1', name: '围标串标' },
      { id: 'T2-2', name: '回扣与利益输送' },
      { id: 'T2-3', name: '虚假供应商' }
    ]
  },
  {
    id: 'T3',
    name: '销售与合同舞弊',
    children: [
      { id: 'T3-1', name: '虚假销售' },
      { id: 'T3-2', name: '应收账款舞弊' }
    ]
  },
  {
    id: 'T4',
    name: '人力资源舞弊',
    children: [
      { id: 'T4-1', name: '虚报薪酬与考勤' },
      { id: 'T4-2', name: '兼职竞业' }
    ]
  },
  {
    id: 'T5',
    name: '信息与合规舞弊',
    children: [
      { id: 'T5-1', name: '信息泄露' },
      { id: 'T5-2', name: '审批绕过与数据造假' }
    ]
  }
];

export interface FraudRiskQuery {
  typeId?: string | null;
  level?: FraudRiskLevel | null;
  unit?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function riskTree(): FraudRiskTypeNode[] {
  return FRAUD_RISK_TYPES.map(t => ({ ...t, children: [...t.children] }));
}

export function riskPage(query: FraudRiskQuery): PageData<FraudRisk> {
  const text = kw(query.keyword);
  const typeIds = new Set<string>();
  if (query.typeId) {
    const parent = FRAUD_RISK_TYPES.find(t => t.id === query.typeId);
    if (parent) parent.children.forEach(c => typeIds.add(c.id));
    else typeIds.add(query.typeId);
  }
  const list = state.risks.filter(r => {
    if (query.typeId && !typeIds.has(r.typeId)) return false;
    if (query.level && r.level !== query.level) return false;
    if (query.unit && r.unit !== query.unit) return false;
    if (text && ![r.code, r.description, r.hotSpot, r.indicator, r.unit, r.typeName].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function riskDetail(id: string): FraudRisk {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-FRD-404 舞弊风险记录不存在');
  return { ...r };
}

export interface RiskCreateCmd {
  typeId: string;
  description: string;
  hotSpot: string;
  indicator: string;
  level: FraudRiskLevel;
  unit: string;
  owner: string;
}

export function riskCreate(cmd: RiskCreateCmd): string {
  const typeNode = FRAUD_RISK_TYPES.flatMap(t => t.children).find(c => c.id === cmd.typeId);
  if (!typeNode) throw new Error('AUD-FRD-400 舞弊类型取值非法');
  if (!cmd.description.trim()) throw new Error('AUD-FRD-400 风险描述不能为空');
  riskSeq += 1;
  const risk: FraudRisk = {
    id: `risk-${riskSeq}`,
    code: nextCode('FRD', riskSeq),
    typeId: typeNode.id,
    typeName: typeNode.name,
    description: cmd.description.trim(),
    hotSpot: cmd.hotSpot.trim(),
    indicator: cmd.indicator.trim(),
    level: cmd.level,
    unit: cmd.unit.trim() || '未指定单位',
    owner: cmd.owner.trim() || '未指定负责人',
    assessDate: demoToday(),
    status: 'ACTIVE'
  };
  state.risks.unshift(risk);
  return risk.id;
}

export function riskReassess(id: string): void {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-FRD-404 舞弊风险记录不存在');
  r.assessDate = demoToday();
}

export function riskUnits(): string[] {
  return [...new Set(state.risks.map(r => r.unit))];
}

// ---------------- 警示教育案例 ----------------

export interface CaseQuery {
  industry?: string | null;
  year?: number | null;
  secrecy?: CaseSecrecy | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function casePage(query: CaseQuery): PageData<FraudCase> {
  const text = kw(query.keyword);
  const list = state.cases.filter(c => {
    if (query.industry && c.industry !== query.industry) return false;
    if (query.year && c.year !== Number(query.year)) return false;
    if (query.secrecy && c.secrecy !== query.secrecy) return false;
    if (text && ![c.code, c.title, c.summary, c.modus, c.lesson].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function caseDetail(id: string): FraudCase {
  const c = state.cases.find(x => x.id === id);
  if (!c) throw new Error('AUD-FRD-404 案例记录不存在');
  return { ...c };
}

export function caseLearn(id: string): void {
  const c = state.cases.find(x => x.id === id);
  if (!c) throw new Error('AUD-FRD-404 案例记录不存在');
  if (!c.learned) {
    c.learned = true;
    c.learnedCount += 1;
  }
}

export function caseIndustries(): string[] {
  return [...new Set(state.cases.map(c => c.industry))];
}

// ---------------- 举报工单 ----------------

export interface TicketQuery {
  status?: TicketStatus | null;
  category?: string | null;
  urgency?: TicketUrgency | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function ticketPage(query: TicketQuery): PageData<FraudTicket> {
  const text = kw(query.keyword);
  const list = state.tickets.filter(t => {
    if (query.status && t.status !== query.status) return false;
    if (query.category && t.category !== query.category) return false;
    if (query.urgency && t.urgency !== query.urgency) return false;
    if (text && ![t.code, t.queryCode, t.targetName, t.targetUnit, t.matter, t.handler].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function ticketDetail(id: string): FraudTicket {
  const t = state.tickets.find(x => x.id === id || x.code === id || x.queryCode === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  return { ...t };
}

export function ticketStats(): Record<string, number> {
  const out: Record<string, number> = {
    pending: 0,
    initial: 0,
    filed: 0,
    investigating: 0,
    closed: 0,
    overdue: 0
  };
  for (const t of state.tickets) {
    if (t.status === 'PENDING') out.pending += 1;
    if (t.status === 'INITIAL') out.initial += 1;
    if (t.status === 'FILED') out.filed += 1;
    if (t.status === 'INVESTIGATING') out.investigating += 1;
    if (t.status === 'CLOSED') out.closed += 1;
    if (t.overdue) out.overdue += 1;
  }
  return out;
}

export function ticketAccept(id: string, handler: string, dept: string): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (t.status !== 'PENDING') throw new Error('AUD-FRD-409 仅待受理工单可执行受理');
  t.status = 'ACCEPTED';
  t.handler = handler.trim() || t.handler;
  t.dept = dept.trim() || t.dept;
  t.timeline.push({
    stage: '已受理',
    at: demoNow(),
    by: handler.trim() || t.handler,
    note: '工单已受理并分派承办人。'
  });
}

export function ticketReject(id: string, note: string): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (t.status === 'CLOSED' || t.status === 'REJECTED') throw new Error('AUD-FRD-409 已办结工单不可退回');
  if (!note.trim()) throw new Error('AUD-FRD-400 退回理由不能为空');
  t.status = 'REJECTED';
  t.timeline.push({ stage: '已退回', at: demoNow(), by: '纪检监察部', note: note.trim() });
}

export function ticketAssign(id: string, handler: string, dept: string): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (!handler.trim()) throw new Error('AUD-FRD-400 承办人不能为空');
  t.handler = handler.trim();
  t.dept = dept.trim() || t.dept;
  t.timeline.push({
    stage: '重新分办',
    at: demoNow(),
    by: '纪检监察部',
    note: `工单重新分办至 ${handler.trim()}。`
  });
}

export function ticketConclude(id: string, conclusion: string, feedback: string): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (!conclusion.trim()) throw new Error('AUD-FRD-400 调查结论不能为空');
  t.conclusion = conclusion.trim();
  t.feedback = feedback.trim();
  t.status = 'FEEDBACK';
  t.timeline.push({
    stage: '已反馈',
    at: demoNow(),
    by: t.handler,
    note: '调查结论与反馈意见已提交并反馈举报人。'
  });
}

export function ticketCategories(): string[] {
  return [...new Set(state.tickets.map(t => t.category))];
}

// ---------------- 线上举报提交 ----------------

export function reportSubmit(cmd: ReportSubmitCmd): { ticketCode: string; queryCode: string } {
  if (!cmd.category.trim()) throw new Error('AUD-FRD-400 请选择举报分类');
  if (!cmd.targetName.trim()) throw new Error('AUD-FRD-400 请填写被举报对象');
  if (!cmd.matter.trim()) throw new Error('AUD-FRD-400 请填写举报事项描述');
  if (!cmd.captcha.trim() || cmd.captcha.trim().length !== 4) throw new Error('AUD-FRD-400 请输入 4 位验证码');
  ticketSeq += 1;
  const ticketCode = nextCode('FR', ticketSeq);
  const queryCode = `JB-2026-${String(120 + ticketSeq).padStart(6, '0')}`;
  const ticket: FraudTicket = {
    id: `ticket-${ticketSeq}`,
    code: ticketCode,
    queryCode,
    anonymous: cmd.anonymous,
    category: cmd.category.trim(),
    targetName: cmd.targetName.trim(),
    targetUnit: cmd.targetUnit.trim() || '未注明单位',
    matter: cmd.matter.trim(),
    reporter: cmd.anonymous ? '匿名举报人' : cmd.reporter.trim() || '实名举报人',
    urgency: 'NORMAL',
    status: 'PENDING',
    handler: '待分派',
    dept: '纪检监察部',
    acceptDate: demoToday(),
    deadline: demoDateOffset(14),
    overdue: false,
    attachments: cmd.attachments,
    timeline: [{ stage: '已受理', at: demoNow(), by: '举报平台', note: '线索已登记，等待分派承办人。' }],
    members: [],
    interviews: [],
    evidence: [],
    conclusion: '',
    feedback: ''
  };
  state.tickets.unshift(ticket);
  return { ticketCode, queryCode };
}

export function queryTicket(queryCode: string): FraudTicket {
  const t = state.tickets.find(x => x.queryCode === queryCode.trim());
  if (!t) throw new Error('AUD-FRD-404 查询码不存在或已被注销，请核对后重试');
  return { ...t };
}

export function demoQueryCodes(): string[] {
  return state.tickets.slice(0, 6).map(t => t.queryCode);
}

// ---------------- 调查项目 ----------------

export interface InvestigationQuery {
  stage?: InvStage | null;
  leader?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function investigationPage(query: InvestigationQuery): PageData<FraudInvestigation> {
  const text = kw(query.keyword);
  const list = state.investigations.filter(i => {
    if (query.stage && i.stage !== query.stage) return false;
    if (query.leader && i.leader !== query.leader) return false;
    if (text && ![i.code, i.name, i.leader, i.ticketCode, i.report].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function investigationDetail(id: string): FraudInvestigation {
  const i = state.investigations.find(x => x.id === id || x.code === id);
  if (!i) throw new Error('AUD-FRD-404 调查项目不存在');
  return { ...i };
}

export function investigationLeaders(): string[] {
  return [...new Set(state.investigations.map(i => i.leader))];
}

export interface InvestigationCreateCmd {
  name: string;
  leader: string;
  members: string[];
  ticketCode: string;
  deadline: string;
}

export function investigationCreate(cmd: InvestigationCreateCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-FRD-400 调查项目名称不能为空');
  if (!cmd.leader.trim()) throw new Error('AUD-FRD-400 牵头人不能为空');
  invSeq += 1;
  const inv: FraudInvestigation = {
    id: `inv-${invSeq}`,
    code: nextCode('IV', invSeq),
    name: cmd.name.trim(),
    stage: 'PLANNING',
    leader: cmd.leader.trim(),
    members: cmd.members.length ? cmd.members : [cmd.leader.trim()],
    ticketCode: cmd.ticketCode.trim() || '—',
    startDate: demoToday(),
    deadline: cmd.deadline || demoDateOffset(14),
    templates: ['访谈提纲', '取证清单', '调查报告模板'],
    evidenceCount: 0,
    report: '调查方案已编制，待组建调查组并推进阶段。',
    conclusion: ''
  };
  state.investigations.unshift(inv);
  return inv.id;
}

const STAGE_ORDER: InvStage[] = ['PLANNING', 'INTERVIEW', 'EVIDENCE', 'REPORT', 'CLOSED'];

export function investigationAdvance(id: string): void {
  const i = state.investigations.find(x => x.id === id || x.code === id);
  if (!i) throw new Error('AUD-FRD-404 调查项目不存在');
  const idx = STAGE_ORDER.indexOf(i.stage);
  if (idx >= STAGE_ORDER.length - 1) throw new Error('AUD-FRD-409 调查项目已办结，不可继续推进');
  i.stage = STAGE_ORDER[idx + 1];
}

// ---------------- C07 深度补齐：风险库维护 ----------------

export type RiskStatus = FraudRisk['status'];

export type RiskUpdateCmd = RiskCreateCmd;

export function riskUpdate(id: string, cmd: RiskUpdateCmd): void {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-FRD-404 舞弊风险记录不存在');
  const typeNode = FRAUD_RISK_TYPES.flatMap(t => t.children).find(c => c.id === cmd.typeId);
  if (!typeNode) throw new Error('AUD-FRD-400 舞弊类型取值非法');
  if (!cmd.description.trim()) throw new Error('AUD-FRD-400 风险描述不能为空');
  r.typeId = typeNode.id;
  r.typeName = typeNode.name;
  r.description = cmd.description.trim();
  r.hotSpot = cmd.hotSpot.trim();
  r.indicator = cmd.indicator.trim();
  r.level = cmd.level;
  r.unit = cmd.unit.trim() || r.unit;
  r.owner = cmd.owner.trim() || r.owner;
}

export function riskRemove(id: string): void {
  const idx = state.risks.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-FRD-404 舞弊风险记录不存在');
  state.risks.splice(idx, 1);
}

export function riskSetStatus(id: string, status: RiskStatus): void {
  const r = state.risks.find(x => x.id === id);
  if (!r) throw new Error('AUD-FRD-404 舞弊风险记录不存在');
  if (r.status === status) throw new Error('AUD-FRD-409 风险状态未发生变化');
  r.status = status;
}

// ---------------- C07 深度补齐：案例维护 ----------------

export interface CaseCreateCmd {
  title: string;
  industry: string;
  year: number;
  secrecy: CaseSecrecy;
  summary: string;
  modus: string;
  result: string;
  lesson: string;
}

function nextCaseSeq(): number {
  let max = 0;
  state.cases.forEach(c => {
    const m = c.id.match(/^case-(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return max + 1;
}

export function caseCreate(cmd: CaseCreateCmd): string {
  if (!cmd.title.trim()) throw new Error('AUD-FRD-400 案例标题不能为空');
  if (!cmd.summary.trim()) throw new Error('AUD-FRD-400 案情摘要不能为空');
  const seq = nextCaseSeq();
  const item: FraudCase = {
    id: `case-${seq}`,
    code: `CASE-2026-${String(seq).padStart(2, '0')}`,
    title: cmd.title.trim(),
    industry: cmd.industry.trim() || '综合',
    year: Number(cmd.year) || new Date().getFullYear(),
    secrecy: cmd.secrecy || 'INTERNAL',
    summary: cmd.summary.trim(),
    modus: cmd.modus.trim(),
    result: cmd.result.trim(),
    lesson: cmd.lesson.trim(),
    learnedCount: 0,
    passRate: 0,
    learned: false
  };
  state.cases.unshift(item);
  return item.id;
}

export function caseUpdate(id: string, cmd: CaseCreateCmd): void {
  const c = state.cases.find(x => x.id === id);
  if (!c) throw new Error('AUD-FRD-404 案例记录不存在');
  if (!cmd.title.trim()) throw new Error('AUD-FRD-400 案例标题不能为空');
  if (!cmd.summary.trim()) throw new Error('AUD-FRD-400 案情摘要不能为空');
  c.title = cmd.title.trim();
  c.industry = cmd.industry.trim() || c.industry;
  c.year = Number(cmd.year) || c.year;
  c.secrecy = cmd.secrecy;
  c.summary = cmd.summary.trim();
  c.modus = cmd.modus.trim();
  c.result = cmd.result.trim();
  c.lesson = cmd.lesson.trim();
}

export function caseRemove(id: string): void {
  const idx = state.cases.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-FRD-404 案例记录不存在');
  state.cases.splice(idx, 1);
}

// ---------------- C07 深度补齐：工单编辑 / 阶段流转 / 子表 ----------------

export interface TicketUpdateCmd {
  category?: string;
  targetName?: string;
  targetUnit?: string;
  matter?: string;
  urgency?: TicketUrgency;
  deadline?: string;
  handler?: string;
  dept?: string;
}

export function ticketUpdate(id: string, cmd: TicketUpdateCmd): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (t.status === 'CLOSED' || t.status === 'REJECTED') throw new Error('AUD-FRD-409 已办结 / 已退回工单不可编辑');
  if (cmd.category !== undefined) t.category = cmd.category.trim() || t.category;
  if (cmd.targetName !== undefined) t.targetName = cmd.targetName.trim() || t.targetName;
  if (cmd.targetUnit !== undefined) t.targetUnit = cmd.targetUnit.trim() || t.targetUnit;
  if (cmd.matter !== undefined) t.matter = cmd.matter.trim() || t.matter;
  if (cmd.urgency) t.urgency = cmd.urgency;
  if (cmd.deadline) t.deadline = cmd.deadline;
  if (cmd.handler !== undefined) t.handler = cmd.handler.trim() || t.handler;
  if (cmd.dept !== undefined) t.dept = cmd.dept.trim() || t.dept;
}

/** 工单主流程合法推进表：受理走 ticketAccept，结论反馈走 ticketConclude，其余阶段在此顺序推进 */
const TICKET_NEXT_STAGE: Partial<Record<TicketStatus, { to: TicketStatus; stage: string; note: string }>> = {
  ACCEPTED: { to: 'INITIAL', stage: '初核中', note: '承办人已启动初步核实。' },
  INITIAL: { to: 'FILED', stage: '已立案', note: '初核发现可查事实，按程序立案调查。' },
  FILED: { to: 'INVESTIGATING', stage: '调查中', note: '立案后组建调查组开展调查取证。' },
  INVESTIGATING: { to: 'FEEDBACK', stage: '已反馈', note: '调查结论与处理意见已反馈举报人。' },
  FEEDBACK: { to: 'CLOSED', stage: '已办结', note: '反馈完成，工单办结归档。' }
};

export function ticketAdvance(id: string, note?: string, operator?: string): TicketStatus {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (t.status === 'PENDING') throw new Error('AUD-FRD-409 待受理工单请先执行受理分派');
  if (t.status === 'REJECTED' || t.status === 'CLOSED') throw new Error('AUD-FRD-409 当前工单已终态，不可继续流转');
  const next = TICKET_NEXT_STAGE[t.status];
  if (!next) throw new Error('AUD-FRD-409 当前状态没有可推进的下一环节');
  if (next.to === 'FEEDBACK' && !t.conclusion.trim())
    throw new Error('AUD-FRD-400 推进到「已反馈」前必须先登记调查结论与反馈意见');
  t.status = next.to;
  if (next.to === 'CLOSED') t.overdue = false;
  t.timeline.push({
    stage: next.stage,
    at: demoNow(),
    by: operator?.trim() || t.handler || '纪检监察部',
    note: note?.trim() || next.note
  });
  return t.status;
}

export function ticketInterviewAdd(id: string, cmd: { person: string; date: string; summary: string }): string {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (!cmd.person.trim()) throw new Error('AUD-FRD-400 访谈对象不能为空');
  if (!cmd.summary.trim()) throw new Error('AUD-FRD-400 访谈摘要不能为空');
  const item: TicketInterview = {
    id: `iv-${Date.now().toString(36)}-${t.interviews.length + 1}`,
    person: cmd.person.trim(),
    date: cmd.date || demoToday(),
    summary: cmd.summary.trim()
  };
  t.interviews.push(item);
  t.timeline.push({ stage: '调查记录', at: demoNow(), by: t.handler, note: `新增访谈记录：${item.person}` });
  return item.id;
}

export function ticketInterviewRemove(id: string, interviewId: string): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  const idx = t.interviews.findIndex(x => x.id === interviewId);
  if (idx < 0) throw new Error('AUD-FRD-404 访谈记录不存在');
  const [removed] = t.interviews.splice(idx, 1);
  t.timeline.push({ stage: '调查记录', at: demoNow(), by: t.handler, note: `删除访谈记录：${removed.person}` });
}

export function ticketEvidenceAdd(id: string, cmd: { name: string; type: string; date: string }): string {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (!cmd.name.trim()) throw new Error('AUD-FRD-400 证据名称不能为空');
  const item: TicketEvidence = {
    id: `ev-${Date.now().toString(36)}-${t.evidence.length + 1}`,
    name: cmd.name.trim(),
    type: cmd.type.trim() || '书证',
    date: cmd.date || demoToday()
  };
  t.evidence.push(item);
  t.timeline.push({ stage: '证据材料', at: demoNow(), by: t.handler, note: `登记证据材料：${item.name}` });
  return item.id;
}

export function ticketEvidenceRemove(id: string, evidenceId: string): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  const idx = t.evidence.findIndex(x => x.id === evidenceId);
  if (idx < 0) throw new Error('AUD-FRD-404 证据材料不存在');
  const [removed] = t.evidence.splice(idx, 1);
  t.timeline.push({ stage: '证据材料', at: demoNow(), by: t.handler, note: `移除证据材料：${removed.name}` });
}

export function ticketMemberAdd(id: string, cmd: { name: string; role: string }): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  if (!cmd.name.trim()) throw new Error('AUD-FRD-400 成员姓名不能为空');
  if (t.members.some(m => m.name === cmd.name.trim())) throw new Error('AUD-FRD-409 该成员已在核查组中');
  t.members.push({ name: cmd.name.trim(), role: cmd.role.trim() || '核查成员' });
  t.timeline.push({
    stage: '核查组',
    at: demoNow(),
    by: t.handler,
    note: `核查组成员新增：${cmd.name.trim()}（${cmd.role.trim() || '核查成员'}）`
  });
}

export function ticketMemberRemove(id: string, name: string): void {
  const t = state.tickets.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-FRD-404 举报记录不存在');
  const idx = t.members.findIndex(m => m.name === name);
  if (idx < 0) throw new Error('AUD-FRD-404 成员不存在');
  t.members.splice(idx, 1);
  t.timeline.push({ stage: '核查组', at: demoNow(), by: t.handler, note: `核查组成员移除：${name}` });
}

// ---------------- C07 深度补齐：调查项目维护 ----------------

export interface InvestigationUpdateCmd {
  name?: string;
  leader?: string;
  members?: string[];
  ticketCode?: string;
  deadline?: string;
  report?: string;
  conclusion?: string;
  evidenceCount?: number;
}

export function investigationUpdate(id: string, cmd: InvestigationUpdateCmd): void {
  const i = state.investigations.find(x => x.id === id || x.code === id);
  if (!i) throw new Error('AUD-FRD-404 调查项目不存在');
  if (cmd.name !== undefined) i.name = cmd.name.trim() || i.name;
  if (cmd.leader !== undefined) i.leader = cmd.leader.trim() || i.leader;
  if (Array.isArray(cmd.members)) i.members = cmd.members.map(m => m.trim()).filter(Boolean);
  if (cmd.ticketCode !== undefined) i.ticketCode = cmd.ticketCode.trim() || '—';
  if (cmd.deadline) i.deadline = cmd.deadline;
  if (cmd.report !== undefined) i.report = cmd.report;
  if (cmd.conclusion !== undefined) i.conclusion = cmd.conclusion;
  if (cmd.evidenceCount !== undefined) i.evidenceCount = Math.max(0, Math.floor(Number(cmd.evidenceCount) || 0));
}

export function investigationRemove(id: string): void {
  const idx = state.investigations.findIndex(x => x.id === id || x.code === id);
  if (idx < 0) throw new Error('AUD-FRD-404 调查项目不存在');
  state.investigations.splice(idx, 1);
}

export function investigationSetEvidence(id: string, count: number): void {
  const i = state.investigations.find(x => x.id === id || x.code === id);
  if (!i) throw new Error('AUD-FRD-404 调查项目不存在');
  i.evidenceCount = Math.max(0, Math.floor(Number(count) || 0));
}

export function investigationAddTemplate(id: string, tpl: string): void {
  const i = state.investigations.find(x => x.id === id || x.code === id);
  if (!i) throw new Error('AUD-FRD-404 调查项目不存在');
  const name = tpl.trim();
  if (!name) throw new Error('AUD-FRD-400 模板名称不能为空');
  if (i.templates.includes(name)) throw new Error('AUD-FRD-409 该模板已存在');
  i.templates.push(name);
}

export function investigationRemoveTemplate(id: string, index: number): void {
  const i = state.investigations.find(x => x.id === id || x.code === id);
  if (!i) throw new Error('AUD-FRD-404 调查项目不存在');
  if (index < 0 || index >= i.templates.length) throw new Error('AUD-FRD-404 模板不存在');
  i.templates.splice(index, 1);
}
