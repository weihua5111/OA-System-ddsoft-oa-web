/**
 * 20261225-chenweihua：W39 重大经营风险事件演示内存库（reactive）。
 * 覆盖：事件台账、分级标准条目、季度跟踪、不定期报告、销号专项报告、舆情五维锚定、
 * 疑似瞒报线索、处罚台账。演示态登记、流转、跟踪填报、销号、线索核实、定级试算等操作实时改写，
 * resetMreCoreDemo() 复位。页面只经 api/mre-core-ext-api.ts 访问。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type RiskType = 'ASSET_LOSS' | 'LEGAL' | 'INTL' | 'OPINION';
export type ReqLevel = 'REPORT' | 'FILING' | 'TO_CONFIRM';
export type EventStage = 'DRAFT' | 'SUBMITTED' | 'HANDLING' | 'CLOSED_APPLY' | 'CLOSED' | 'ARCHIVED';

export interface EventCourse {
  node: string;
  at: string;
  by: string;
  note: string;
}

export interface MreEvent {
  id: string;
  no: string;
  name: string;
  riskType: RiskType;
  reqLevel: ReqLevel;
  org: string;
  occurTime: string;
  occurPlace: string;
  course: EventCourse[];
  impactDesc: string;
  lossAmount10k: number;
  respOrg: string;
  respPerson: string;
  source: string;
  sourceRefId: string;
  stage: EventStage;
  specialFlag: boolean;
  changeFlag: boolean;
  dueAt: string;
  overdue: boolean;
  hoursOverdue: number;
  receiptNo: string;
  reportNo: string;
  flow: Array<{ node: string; role: string; dueAt: string; actualAt: string; opinion: string; overdue: boolean }>;
}

export interface StandardItem {
  id: string;
  riskType: RiskType;
  levelGroup: 'REPORT' | 'FILING';
  conditionName: string;
  thresholdText: string;
  scaleDesc: string;
  clauseRef: string;
  enabled: boolean;
  version: number;
}

export interface MreTrack {
  id: string;
  eventId: string;
  eventName: string;
  period: string;
  lossAmount10k: number;
  measures: string;
  respDept: string;
  coopDept: string;
  quarterProgress: string;
  nextPlan: string;
  issue: string;
  status: 'DRAFT' | 'SUBMITTED';
  submitAt: string;
}

export interface AdhocTrack {
  id: string;
  eventId: string;
  eventName: string;
  submitAt: string;
  deadlineAt: string;
  changeDesc: string;
  overdue: boolean;
  status: 'DRAFT' | 'SUBMITTED';
}

export interface CloseReport {
  id: string;
  eventId: string;
  eventName: string;
  applyAt: string;
  fillOrg: string;
  lossAmount10k: number;
  course: string;
  measures: string;
  result: string;
  accountability: string;
  signBiz: boolean;
  signLegal: boolean;
  signCompany: boolean;
  status: 'DRAFT' | 'BIZ_REVIEW' | 'FILING' | 'SENDING' | 'CLOSED' | 'REJECTED';
}

export interface SuspectClue {
  id: string;
  sourceType: string;
  title: string;
  org: string;
  amount: number;
  foundAt: string;
  verifyStatus: 'SUSPECT' | 'CONFIRMED' | 'EXCLUDED';
  excludedReason: string;
  linkedEventId: string;
}

export interface Penalty {
  id: string;
  type: 'NOTICE' | 'RECTIFY' | 'REFER';
  docNo: string;
  measures: string;
  status: string;
  closedAt: string;
}

// ---------------- 映射 ----------------

export const RISK_TYPE_MAP: Record<RiskType, string> = {
  ASSET_LOSS: '资产损失',
  LEGAL: '法律纠纷',
  INTL: '国际业务',
  OPINION: '舆情声誉'
};

export const LEVEL_MAP: Record<ReqLevel, string> = {
  REPORT: '报告类',
  FILING: '备案类',
  TO_CONFIRM: '待定'
};

export const STAGE_MAP: Record<EventStage, string> = {
  DRAFT: '草稿',
  SUBMITTED: '已提交',
  HANDLING: '处置中',
  CLOSED_APPLY: '待销号',
  CLOSED: '已销号',
  ARCHIVED: '已归档'
};

export const OPINION_ANCHORS: Record<string, string[]> = {
  nature: ['一般经营纠纷', '局部客户不满', '区域内负面关注', '行业内扩散舆情', '重大公共事件'],
  levelImpact: ['无实质影响', '轻微经济损失', '局部声誉影响', '较大声誉损失', '严重声誉损失'],
  platform: ['内部渠道反映', '单一行业平台', '本地社交平台', '主流媒体报道', '全网热搜级别'],
  netizen: ['参与人数极少', '少量讨论', '一定量级跟帖', '大量转发评论', '集中声量并组织化'],
  timeBackground: ['常规平稳期', '行业淡季', '经营敏感期', '重大会议前后', '政策高压窗口期']
};

// ---------------- 内存状态 ----------------

export const mreState = reactive({
  events: [] as MreEvent[],
  standards: [] as StandardItem[],
  tracks: [] as MreTrack[],
  adhocs: [] as AdhocTrack[],
  closes: [] as CloseReport[],
  clues: [] as SuspectClue[],
  penalties: [] as Penalty[]
});

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function seedEvents(): void {
  mreState.events = [
    {
      id: 'EVT-01',
      no: 'MRE-2027-001',
      name: '境外仓库火灾造成存货重大损失',
      riskType: 'ASSET_LOSS',
      reqLevel: 'REPORT',
      org: '东南亚投资公司',
      occurTime: '2027-01-08 14:20',
      occurPlace: '印尼雅加达仓库',
      course: [
        { node: '事件发生', at: '2027-01-08 14:20', by: '现场负责人', note: '仓库起火，消防处置后扑灭' },
        { node: '单位报告', at: '2027-01-09 09:10', by: '机构负责人', note: '电话首报并补书面报告' }
      ],
      impactDesc: '存货部分烧毁，正在评估保险理赔与复产安排。',
      lossAmount10k: 6200,
      respOrg: '国际业务部',
      respPerson: '吴海涛',
      source: 'MANUAL',
      sourceRefId: '',
      stage: 'HANDLING',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2027-01-10 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: [
        {
          node: '单位报告',
          role: '机构负责人',
          dueAt: '2027-01-09 18:00',
          actualAt: '2027-01-09 09:10',
          opinion: '已核实事发经过',
          overdue: false
        },
        { node: '业务会签', role: '国际业务部', dueAt: '2027-01-11 18:00', actualAt: '', opinion: '', overdue: false },
        { node: '法律审核', role: '法律合规部', dueAt: '2027-01-12 18:00', actualAt: '', opinion: '', overdue: false },
        { node: '公司领导签发', role: '分管领导', dueAt: '2027-01-13 18:00', actualAt: '', opinion: '', overdue: false }
      ]
    },
    {
      id: 'EVT-02',
      no: 'MRE-2027-002',
      name: '客户合同纠纷被诉索赔',
      riskType: 'LEGAL',
      reqLevel: 'FILING',
      org: '南方贸易公司',
      occurTime: '2027-01-06 10:00',
      occurPlace: '总部法务部',
      course: [{ node: '收到诉状', at: '2027-01-06 10:00', by: '法务专员', note: '对方主张违约金 1200 万元' }],
      impactDesc: '诉讼尚在答辩阶段，对当期利润影响待评估。',
      lossAmount10k: 1200,
      respOrg: '法律合规部',
      respPerson: '赵建国',
      source: 'W28_WARN',
      sourceRefId: 'WARN-2027-014',
      stage: 'HANDLING',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2027-01-09 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: [
        {
          node: '单位报告',
          role: '法务专员',
          dueAt: '2027-01-07 18:00',
          actualAt: '2027-01-06 15:40',
          opinion: '',
          overdue: false
        },
        { node: '法律备案', role: '法律合规部', dueAt: '2027-01-09 18:00', actualAt: '', opinion: '', overdue: false }
      ]
    },
    {
      id: 'EVT-03',
      no: 'MRE-2027-003',
      name: '出口交易对手涉及制裁敏感名单',
      riskType: 'INTL',
      reqLevel: 'REPORT',
      org: '总部国际业务部',
      occurTime: '2027-01-10 09:30',
      occurPlace: '总部',
      course: [{ node: '名单命中预警', at: '2027-01-10 09:30', by: '合规筛查岗', note: '交易对手初筛命中禁入名单' }],
      impactDesc: '相关合同暂停执行，正复核历史交易与敞口。',
      lossAmount10k: 3800,
      respOrg: '国际业务部',
      respPerson: '马丽娟',
      source: 'INTEL',
      sourceRefId: 'INTEL-2027-006',
      stage: 'SUBMITTED',
      specialFlag: true,
      changeFlag: false,
      dueAt: '2027-01-11 12:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: [
        {
          node: '电话首报',
          role: '合规负责人',
          dueAt: '2027-01-10 10:30',
          actualAt: '2027-01-10 10:05',
          opinion: '特急事项先电话报告',
          overdue: false
        },
        { node: '单位报告', role: '国际业务部', dueAt: '2027-01-11 12:00', actualAt: '', opinion: '', overdue: false }
      ]
    },
    {
      id: 'EVT-04',
      no: 'MRE-2027-004',
      name: '产品质量问题引发二级网络舆情',
      riskType: 'OPINION',
      reqLevel: 'FILING',
      org: '北方制造公司',
      occurTime: '2027-01-05 16:00',
      occurPlace: '区域销售中心',
      course: [{ node: '舆情监测发现', at: '2027-01-05 16:00', by: '品牌岗', note: '社交平台出现集中投诉帖' }],
      impactDesc: '舆情扩散至本地社交平台，尚未形成主流媒体报道。',
      lossAmount10k: 320,
      respOrg: '党建工作部',
      respPerson: '孙立群',
      source: 'W28_WARN',
      sourceRefId: 'WARN-2027-009',
      stage: 'HANDLING',
      specialFlag: false,
      changeFlag: true,
      dueAt: '2027-01-07 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: [
        {
          node: '单位报告',
          role: '品牌岗',
          dueAt: '2027-01-06 18:00',
          actualAt: '2027-01-05 18:20',
          opinion: '',
          overdue: false
        },
        {
          node: '舆情研判',
          role: '党建工作部',
          dueAt: '2027-01-07 18:00',
          actualAt: '2027-01-06 10:00',
          opinion: '建议按二级舆情备案跟踪',
          overdue: false
        }
      ]
    },
    {
      id: 'EVT-05',
      no: 'MRE-2026-018',
      name: '工程分包结算争议形成资产损失',
      riskType: 'ASSET_LOSS',
      reqLevel: 'FILING',
      org: '华南工程公司',
      occurTime: '2026-12-12 11:00',
      occurPlace: '项目部',
      course: [{ node: '结算复核', at: '2026-12-12 11:00', by: '成本岗', note: '超付工程款 1500 万元' }],
      impactDesc: '超付部分正在追偿，已计提坏账准备。',
      lossAmount10k: 1500,
      respOrg: '工程管理部',
      respPerson: '陈志远',
      source: 'W37_CLUE',
      sourceRefId: 'SUP-2026-042',
      stage: 'CLOSED_APPLY',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2026-12-15 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: [
        {
          node: '单位报告',
          role: '项目部',
          dueAt: '2026-12-13 18:00',
          actualAt: '2026-12-12 15:00',
          opinion: '',
          overdue: false
        },
        {
          node: '法律备案',
          role: '法律合规部',
          dueAt: '2026-12-15 18:00',
          actualAt: '2026-12-14 09:30',
          opinion: '已备案',
          overdue: false
        }
      ]
    },
    {
      id: 'EVT-06',
      no: 'MRE-2026-015',
      name: '原材料价格波动导致库存跌价',
      riskType: 'ASSET_LOSS',
      reqLevel: 'FILING',
      org: '北方制造公司',
      occurTime: '2026-11-28 09:00',
      occurPlace: '总部仓储中心',
      course: [{ node: '盘点复核', at: '2026-11-28 09:00', by: '财务会计', note: '存货跌价准备 900 万元' }],
      impactDesc: '已计提跌价准备，后续随价格回升消化。',
      lossAmount10k: 900,
      respOrg: '财务部',
      respPerson: '黄志强',
      source: 'MANUAL',
      sourceRefId: '',
      stage: 'CLOSED',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2026-12-01 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: 'RC-2026-031',
      reportNo: 'RPT-2026-015',
      flow: []
    },
    {
      id: 'EVT-07',
      no: 'MRE-2027-007',
      name: '下属公司被市场监管部门行政处罚',
      riskType: 'LEGAL',
      reqLevel: 'REPORT',
      org: '物流配送中心',
      occurTime: '2027-01-04 15:00',
      occurPlace: '配送中心',
      course: [{ node: '收到处罚决定书', at: '2027-01-04 15:00', by: '合规岗', note: '地市级责令整改并罚款' }],
      impactDesc: '处罚涉及经营资质复核，正在整改。',
      lossAmount10k: 2600,
      respOrg: '合规管理部',
      respPerson: '孙立群',
      source: 'CMP_CASE',
      sourceRefId: 'CASE-2027-003',
      stage: 'HANDLING',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2027-01-05 18:00',
      overdue: true,
      hoursOverdue: 26,
      receiptNo: '',
      reportNo: '',
      flow: [
        { node: '单位报告', role: '合规岗', dueAt: '2027-01-05 18:00', actualAt: '', opinion: '', overdue: true },
        { node: '法律审核', role: '法律合规部', dueAt: '2027-01-07 18:00', actualAt: '', opinion: '', overdue: false }
      ]
    },
    {
      id: 'EVT-08',
      no: 'MRE-2026-011',
      name: '海外项目劳资纠纷引发当地媒体关注',
      riskType: 'INTL',
      reqLevel: 'REPORT',
      org: '海外欧洲项目公司',
      occurTime: '2026-12-20 13:00',
      occurPlace: '欧洲项目现场',
      course: [{ node: '纠纷发生', at: '2026-12-20 13:00', by: '项目负责人', note: '当地工会介入，媒体跟进报道' }],
      impactDesc: '项目工期与品牌声誉受影响，正通过当地律师协调。',
      lossAmount10k: 4100,
      respOrg: '国际业务部',
      respPerson: '马丽娟',
      source: 'INTEL',
      sourceRefId: 'INTEL-2026-019',
      stage: 'CLOSED',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2026-12-23 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: 'RC-2026-027',
      reportNo: 'RPT-2026-011',
      flow: []
    },
    {
      id: 'EVT-09',
      no: 'MRE-2027-009',
      name: '外包商履约违约导致交付延期',
      riskType: 'ASSET_LOSS',
      reqLevel: 'FILING',
      org: '物流配送中心',
      occurTime: '2027-01-11 10:00',
      occurPlace: '总部采购部',
      course: [{ node: '违约认定', at: '2027-01-11 10:00', by: '采购经理', note: '外包商未按合同履约' }],
      impactDesc: '客户交付延期，违约金与补差成本待核算。',
      lossAmount10k: 680,
      respOrg: '采购部',
      respPerson: '周雅琴',
      source: 'MANUAL',
      sourceRefId: '',
      stage: 'SUBMITTED',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2027-01-13 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: [
        {
          node: '单位报告',
          role: '采购经理',
          dueAt: '2027-01-12 18:00',
          actualAt: '2027-01-11 16:40',
          opinion: '',
          overdue: false
        }
      ]
    },
    {
      id: 'EVT-10',
      no: 'MRE-2027-010',
      name: '一级负面舆情冲上行业热搜',
      riskType: 'OPINION',
      reqLevel: 'REPORT',
      org: '总部品牌部',
      occurTime: '2027-01-09 20:00',
      occurPlace: '总部',
      course: [{ node: '舆情爆发', at: '2027-01-09 20:00', by: '监测岗', note: '主流媒体与社交平台同步扩散' }],
      impactDesc: '舆情级别高，已启动一级响应与口径管理。',
      lossAmount10k: 1500,
      respOrg: '党建工作部',
      respPerson: '孙立群',
      source: 'W28_WARN',
      sourceRefId: 'WARN-2027-021',
      stage: 'HANDLING',
      specialFlag: true,
      changeFlag: true,
      dueAt: '2027-01-10 12:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: [
        {
          node: '电话首报',
          role: '值班领导',
          dueAt: '2027-01-09 21:00',
          actualAt: '2027-01-09 20:40',
          opinion: '特急先报',
          overdue: false
        },
        { node: '单位报告', role: '品牌部', dueAt: '2027-01-10 12:00', actualAt: '', opinion: '', overdue: false }
      ]
    },
    {
      id: 'EVT-11',
      no: 'MRE-2026-008',
      name: '客户信用逾期形成大额坏账',
      riskType: 'ASSET_LOSS',
      reqLevel: 'FILING',
      org: '南方贸易公司',
      occurTime: '2026-12-05 08:30',
      occurPlace: '销售财务部',
      course: [{ node: '坏账认定', at: '2026-12-05 08:30', by: '信用岗', note: '客户经营恶化，应收 1100 万元逾期' }],
      impactDesc: '已进入催收与法律追偿程序。',
      lossAmount10k: 1100,
      respOrg: '财务部',
      respPerson: '林晓梅',
      source: 'MANUAL',
      sourceRefId: '',
      stage: 'CLOSED',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2026-12-08 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: 'RC-2026-019',
      reportNo: 'RPT-2026-008',
      flow: []
    },
    {
      id: 'EVT-12',
      no: 'MRE-2027-012',
      name: '海外投资合规审查发现政策缺口',
      riskType: 'INTL',
      reqLevel: 'TO_CONFIRM',
      org: '东南亚投资公司',
      occurTime: '2027-01-12 14:00',
      occurPlace: '国别合规岗',
      course: [{ node: '合规自查', at: '2027-01-12 14:00', by: '国别合规岗', note: '新规要求补充投资审批备案' }],
      impactDesc: '暂未形成实际损失，待定级后决定报告或备案口径。',
      lossAmount10k: 0,
      respOrg: '国际业务部',
      respPerson: '吴海涛',
      source: 'MANUAL',
      sourceRefId: '',
      stage: 'DRAFT',
      specialFlag: false,
      changeFlag: false,
      dueAt: '2027-01-15 18:00',
      overdue: false,
      hoursOverdue: 0,
      receiptNo: '',
      reportNo: '',
      flow: []
    }
  ];
}

function seedStandards(): void {
  mreState.standards = [
    {
      id: 'STD-01',
      riskType: 'ASSET_LOSS',
      levelGroup: 'REPORT',
      conditionName: '单项资产损失金额',
      thresholdText: '损失 ≥ 5000 万元',
      scaleDesc: '金额或比例口径：金额超过 5000 万元，或达到净利润目标 5%',
      clauseRef: '分级标准 §3.1',
      enabled: true,
      version: 3
    },
    {
      id: 'STD-02',
      riskType: 'ASSET_LOSS',
      levelGroup: 'REPORT',
      conditionName: '占净利润目标比例',
      thresholdText: '损失 ≥ 净利润目标 × 5%',
      scaleDesc: '按净利润目标测算比例阈值',
      clauseRef: '分级标准 §3.1',
      enabled: true,
      version: 3
    },
    {
      id: 'STD-03',
      riskType: 'ASSET_LOSS',
      levelGroup: 'FILING',
      conditionName: '损失金额区间',
      thresholdText: '1000 万 ≤ 损失 < 5000 万元',
      scaleDesc: '且达到净利润目标 3%',
      clauseRef: '分级标准 §3.2',
      enabled: true,
      version: 3
    },
    {
      id: 'STD-04',
      riskType: 'LEGAL',
      levelGroup: 'REPORT',
      conditionName: '查封冻结金额',
      thresholdText: '查封冻结 ≥ 5000 万元',
      scaleDesc: '或达到资产总额 5%',
      clauseRef: '分级标准 §4.1',
      enabled: true,
      version: 2
    },
    {
      id: 'STD-05',
      riskType: 'LEGAL',
      levelGroup: 'FILING',
      conditionName: '法律纠纷金额区间',
      thresholdText: '1000 万 ≤ 标的 < 5000 万元',
      scaleDesc: '或占资产总额 3%–5%',
      clauseRef: '分级标准 §4.2',
      enabled: true,
      version: 2
    },
    {
      id: 'STD-06',
      riskType: 'LEGAL',
      levelGroup: 'REPORT',
      conditionName: '行政处罚级别',
      thresholdText: '吊销许可证 / 停产停业等省级以上处罚',
      scaleDesc: '省级以上吊销、停产停业类处罚',
      clauseRef: '分级标准 §4.3',
      enabled: true,
      version: 2
    },
    {
      id: 'STD-07',
      riskType: 'LEGAL',
      levelGroup: 'FILING',
      conditionName: '行政处罚级别',
      thresholdText: '地市级行政处罚',
      scaleDesc: '地市级罚款、责令整改类处罚',
      clauseRef: '分级标准 §4.3',
      enabled: true,
      version: 2
    },
    {
      id: 'STD-08',
      riskType: 'INTL',
      levelGroup: 'REPORT',
      conditionName: '国际业务清单命中',
      thresholdText: '命中制裁 / 禁入 / 敏感国别清单',
      scaleDesc: '交易对手、项目或人员命中清单即报告类',
      clauseRef: '分级标准 §5.1',
      enabled: true,
      version: 2
    },
    {
      id: 'STD-09',
      riskType: 'OPINION',
      levelGroup: 'REPORT',
      conditionName: '舆情一级',
      thresholdText: '一级舆情（全网扩散、主流媒体集中报道）',
      scaleDesc: '五维评估综合得分 ≥ 4.0',
      clauseRef: '分级标准 §6.1',
      enabled: true,
      version: 2
    },
    {
      id: 'STD-10',
      riskType: 'OPINION',
      levelGroup: 'FILING',
      conditionName: '舆情二级',
      thresholdText: '二级舆情（局部平台扩散）',
      scaleDesc: '五维评估综合得分 3.0–4.0',
      clauseRef: '分级标准 §6.2',
      enabled: true,
      version: 2
    }
  ];
}

function seedTracks(): void {
  mreState.tracks = [
    {
      id: 'TRK-01',
      eventId: 'EVT-01',
      eventName: '境外仓库火灾造成存货重大损失',
      period: '2027Q1',
      lossAmount10k: 6200,
      measures: '保险理赔谈判、复产方案与受损存货处置',
      respDept: '国际业务部',
      coopDept: '财务部 / 保险经纪',
      quarterProgress: '理赔资料已提交，现场复产中',
      nextPlan: '跟进理赔定损，完成复产复盘',
      issue: '理赔进度受当地理赔时效影响',
      status: 'SUBMITTED',
      submitAt: '2027-01-15 16:20'
    },
    {
      id: 'TRK-02',
      eventId: 'EVT-02',
      eventName: '客户合同纠纷被诉索赔',
      period: '2027Q1',
      lossAmount10k: 1200,
      measures: '证据梳理、答辩准备与和解测算',
      respDept: '法律合规部',
      coopDept: '采购部',
      quarterProgress: '答辩状已提交，等待开庭',
      nextPlan: '跟踪庭审与对方主张变化',
      issue: '',
      status: 'SUBMITTED',
      submitAt: '2027-01-15 17:00'
    },
    {
      id: 'TRK-03',
      eventId: 'EVT-03',
      eventName: '出口交易对手涉及制裁敏感名单',
      period: '2027Q1',
      lossAmount10k: 3800,
      measures: '合同暂停、历史交易复核与敞口冻结',
      respDept: '国际业务部',
      coopDept: '合规管理部 / 法务',
      quarterProgress: '交易对手清单复核进行中',
      nextPlan: '形成敞口报告并提交决策',
      issue: '部分历史交易需跨境取证',
      status: 'DRAFT',
      submitAt: ''
    },
    {
      id: 'TRK-04',
      eventId: 'EVT-04',
      eventName: '产品质量问题引发二级网络舆情',
      period: '2027Q1',
      lossAmount10k: 320,
      measures: '口径回应、质量排查与客户沟通',
      respDept: '党建工作部',
      coopDept: '质量部 / 客服中心',
      quarterProgress: '投诉工单已闭环，舆情趋稳',
      nextPlan: '跟踪二次发酵与质量改进',
      issue: '',
      status: 'SUBMITTED',
      submitAt: '2027-01-14 11:30'
    },
    {
      id: 'TRK-05',
      eventId: 'EVT-05',
      eventName: '工程分包结算争议形成资产损失',
      period: '2026Q4',
      lossAmount10k: 1500,
      measures: '超付追偿与结算复核',
      respDept: '工程管理部',
      coopDept: '财务部 / 法务',
      quarterProgress: '追偿方案已确认',
      nextPlan: '推进销号专项报告',
      issue: '',
      status: 'SUBMITTED',
      submitAt: '2026-12-28 15:00'
    },
    {
      id: 'TRK-06',
      eventId: 'EVT-07',
      eventName: '下属公司被市场监管部门行政处罚',
      period: '2027Q1',
      lossAmount10k: 2600,
      measures: '整改落实、资质复核与处罚复议评估',
      respDept: '合规管理部',
      coopDept: '物流配送中心',
      quarterProgress: '整改清单分解中，尚未提交阶段进展',
      nextPlan: '完成整改并申请资质复核',
      issue: '整改进度滞后于季度计划',
      status: 'DRAFT',
      submitAt: ''
    },
    {
      id: 'TRK-07',
      eventId: 'EVT-09',
      eventName: '外包商履约违约导致交付延期',
      period: '2027Q1',
      lossAmount10k: 680,
      measures: '违约追偿与替代服务商切换',
      respDept: '采购部',
      coopDept: '物流配送中心',
      quarterProgress: '替代服务商对接中',
      nextPlan: '完成违约结算与客户安抚',
      issue: '',
      status: 'DRAFT',
      submitAt: ''
    },
    {
      id: 'TRK-08',
      eventId: 'EVT-10',
      eventName: '一级负面舆情冲上行业热搜',
      period: '2027Q1',
      lossAmount10k: 1500,
      measures: '一级响应、统一口径与相关方沟通',
      respDept: '党建工作部',
      coopDept: '品牌部 / 法务 / 业务部门',
      quarterProgress: '口径已发布，热度回落中',
      nextPlan: '跟踪舆情复盘与责任认定',
      issue: '需补充事件后续进展',
      status: 'SUBMITTED',
      submitAt: '2027-01-16 09:40'
    },
    {
      id: 'TRK-09',
      eventId: 'EVT-08',
      eventName: '海外项目劳资纠纷引发当地媒体关注',
      period: '2026Q4',
      lossAmount10k: 4100,
      measures: '当地律师协调、工会沟通与工期调整',
      respDept: '国际业务部',
      coopDept: '人力资源部',
      quarterProgress: '纠纷已和解并销号',
      nextPlan: '归档复盘',
      issue: '',
      status: 'SUBMITTED',
      submitAt: '2026-12-30 14:00'
    },
    {
      id: 'TRK-10',
      eventId: 'EVT-06',
      eventName: '原材料价格波动导致库存跌价',
      period: '2026Q4',
      lossAmount10k: 900,
      measures: '跌价准备计提与库存结构优化',
      respDept: '财务部',
      coopDept: '采购部',
      quarterProgress: '跌价准备已计提，随价格回升消化',
      nextPlan: '季度跟踪价格与库存',
      issue: '',
      status: 'SUBMITTED',
      submitAt: '2026-12-27 10:20'
    }
  ];
  mreState.adhocs = [
    {
      id: 'ADH-01',
      eventId: 'EVT-04',
      eventName: '产品质量问题引发二级网络舆情',
      submitAt: '2027-01-10 18:00',
      deadlineAt: '2027-01-12 18:00',
      changeDesc: '投诉量二次抬升，新增两个区域社交平台讨论。',
      overdue: false,
      status: 'SUBMITTED'
    },
    {
      id: 'ADH-02',
      eventId: 'EVT-07',
      eventName: '下属公司被市场监管部门行政处罚',
      submitAt: '2027-01-11 09:20',
      deadlineAt: '2027-01-13 09:20',
      changeDesc: '处罚事项补充罚款明细，经营资质复核范围扩大。',
      overdue: false,
      status: 'DRAFT'
    },
    {
      id: 'ADH-03',
      eventId: 'EVT-10',
      eventName: '一级负面舆情冲上行业热搜',
      submitAt: '2027-01-11 21:10',
      deadlineAt: '2027-01-13 21:10',
      changeDesc: '出现新的关联传闻，需补充事实澄清进展。',
      overdue: true,
      status: 'DRAFT'
    }
  ];
}

function seedCloses(): void {
  mreState.closes = [
    {
      id: 'CLO-01',
      eventId: 'EVT-05',
      eventName: '工程分包结算争议形成资产损失',
      applyAt: '2027-01-12 10:00',
      fillOrg: '华南工程公司',
      lossAmount10k: 1500,
      course: '分包结算超付，经复核认定超付工程款 1500 万元。',
      measures: '追偿超付款项、完善分包结算复核流程。',
      result: '部分超付已追回，剩余款项按计划追偿。',
      accountability: '对成本岗位与复核岗位进行问责提醒。',
      signBiz: true,
      signLegal: false,
      signCompany: false,
      status: 'BIZ_REVIEW'
    },
    {
      id: 'CLO-02',
      eventId: 'EVT-07',
      eventName: '下属公司被市场监管部门行政处罚',
      applyAt: '',
      fillOrg: '物流配送中心',
      lossAmount10k: 2600,
      course: '市场监管部门检查发现合规问题并处罚。',
      measures: '落实整改、完善外包与资质复核流程。',
      result: '整改尚未完成，专项报告待补充。',
      accountability: '',
      signBiz: false,
      signLegal: false,
      signCompany: false,
      status: 'DRAFT'
    },
    {
      id: 'CLO-03',
      eventId: 'EVT-06',
      eventName: '原材料价格波动导致库存跌价',
      applyAt: '2026-12-26 09:00',
      fillOrg: '北方制造公司',
      lossAmount10k: 900,
      course: '原材料价格下行导致存货跌价 900 万元。',
      measures: '优化库存结构，加快周转。',
      result: '跌价准备计提充分，风险已缓释。',
      accountability: '无责任追究事项。',
      signBiz: true,
      signLegal: true,
      signCompany: true,
      status: 'CLOSED'
    },
    {
      id: 'CLO-04',
      eventId: 'EVT-08',
      eventName: '海外项目劳资纠纷引发当地媒体关注',
      applyAt: '2026-12-28 11:00',
      fillOrg: '海外欧洲项目公司',
      lossAmount10k: 4100,
      course: '当地工会与媒体介入的劳资纠纷。',
      measures: '当地律师协调、工会沟通与工期调整。',
      result: '纠纷和解，项目恢复正常施工。',
      accountability: '项目沟通机制纳入境外合规清单。',
      signBiz: true,
      signLegal: true,
      signCompany: true,
      status: 'CLOSED'
    },
    {
      id: 'CLO-05',
      eventId: 'EVT-11',
      eventName: '客户信用逾期形成大额坏账',
      applyAt: '2026-12-18 14:00',
      fillOrg: '南方贸易公司',
      lossAmount10k: 1100,
      course: '客户经营恶化，应收账款逾期形成坏账。',
      measures: '催收、法律追偿与信用政策收紧。',
      result: '部分款项已收回，剩余计提坏账。',
      accountability: '信用审批岗位按流程免责。',
      signBiz: true,
      signLegal: true,
      signCompany: true,
      status: 'CLOSED'
    }
  ];
}

function seedClues(): void {
  mreState.clues = [
    {
      id: 'CLU-01',
      sourceType: '亏损线索',
      title: '某项目成本异常挂账 1800 万元',
      org: '华南工程公司',
      amount: 1800,
      foundAt: '2027-01-10',
      verifyStatus: 'SUSPECT',
      excludedReason: '',
      linkedEventId: ''
    },
    {
      id: 'CLU-02',
      sourceType: '诉讼记录',
      title: '供应商起诉合同违约 950 万元',
      org: '南方贸易公司',
      amount: 950,
      foundAt: '2027-01-08',
      verifyStatus: 'SUSPECT',
      excludedReason: '',
      linkedEventId: ''
    },
    {
      id: 'CLU-03',
      sourceType: '情报监测',
      title: '境外项目当地税负政策调整传闻',
      org: '东南亚投资公司',
      amount: 0,
      foundAt: '2027-01-09',
      verifyStatus: 'EXCLUDED',
      excludedReason: '经核实为行业传闻，未形成实际风险事件',
      linkedEventId: ''
    },
    {
      id: 'CLU-04',
      sourceType: '债务台账',
      title: '逾期应付款 760 万元',
      org: '物流配送中心',
      amount: 760,
      foundAt: '2027-01-06',
      verifyStatus: 'CONFIRMED',
      excludedReason: '',
      linkedEventId: 'EVT-09'
    },
    {
      id: 'CLU-05',
      sourceType: '亏损线索',
      title: '仓储盘点差异 1300 万元',
      org: '北方制造公司',
      amount: 1300,
      foundAt: '2026-12-30',
      verifyStatus: 'SUSPECT',
      excludedReason: '',
      linkedEventId: ''
    }
  ];
  mreState.penalties = [
    {
      id: 'PEN-01',
      type: 'NOTICE',
      docNo: 'MRE-NOTICE-2027-002',
      measures: '对物流配送中心通报批评，要求限期整改合规问题。',
      status: '已送达',
      closedAt: '2027-01-12'
    },
    {
      id: 'PEN-02',
      type: 'REFER',
      docNo: 'MRE-REFER-2026-007',
      measures: '海外劳资纠纷中履职不到位事项移交问责。',
      status: '问责单已生成',
      closedAt: '2027-01-05'
    }
  ];
}

export function resetMreCoreDemo(): void {
  seedEvents();
  seedStandards();
  seedTracks();
  seedCloses();
  seedClues();
}

resetMreCoreDemo();

// ---------------- 工具 ----------------

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 事件台账 ----------------

export function eventPage(query: {
  riskType?: string;
  level?: string;
  stage?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<MreEvent> {
  const text = (query.keyword || '').trim().toLowerCase();
  const list = mreState.events.filter(e => {
    if (query.riskType && e.riskType !== query.riskType) return false;
    if (query.level && e.reqLevel !== query.level) return false;
    if (query.stage && e.stage !== query.stage) return false;
    if (text && !`${e.name} ${e.org} ${e.no}`.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function eventDetail(id: string): MreEvent {
  const e = mreState.events.find(x => x.id === id);
  if (!e) throw new Error('事件不存在');
  return { ...e, course: [...e.course], flow: [...e.flow] };
}

export function eventStats(): {
  report: number;
  filing: number;
  handling: number;
  closed: number;
  due: number;
  overdue: number;
  conceal: number;
} {
  const all = mreState.events;
  return {
    report: all.filter(e => e.reqLevel === 'REPORT').length,
    filing: all.filter(e => e.reqLevel === 'FILING').length,
    handling: all.filter(e => e.stage === 'HANDLING' || e.stage === 'SUBMITTED').length,
    closed: all.filter(e => e.stage === 'CLOSED' || e.stage === 'ARCHIVED').length,
    due: all.filter(e => !e.overdue && (e.stage === 'HANDLING' || e.stage === 'SUBMITTED')).length,
    overdue: all.filter(e => e.overdue).length,
    conceal: mreState.clues.filter(c => c.verifyStatus === 'SUSPECT').length
  };
}

// ---------------- 定级引擎 ----------------

export interface ClassifyInput {
  riskType: RiskType;
  amount: number;
  profitTarget: number;
  assetTotal: number;
  adminPenalty: string;
  intlHit: boolean;
  opinionLevel: string;
}

export interface ClassifyHit {
  itemId: string;
  conditionName: string;
  thresholdText: string;
  actualText: string;
  clauseRef: string;
}

const LEAD_DEPT_MAP: Record<RiskType, string> = {
  ASSET_LOSS: '计划财务部门',
  LEGAL: '法律合规部门',
  INTL: '国际业务部门',
  OPINION: '党建工作部门（舆情）'
};

function classifyAssetLoss(cmd: ClassifyInput, amount: number, hits: ClassifyHit[]): void {
  const pctProfit = cmd.profitTarget > 0 ? amount / cmd.profitTarget : 0;
  if (amount >= 5000 || pctProfit >= 0.05) {
    hits.push({
      itemId: 'STD-01',
      conditionName: '单项资产损失金额',
      thresholdText: '损失 ≥ 5000 万元',
      actualText: `损失 ${amount} 万元，占净利润目标 ${(pctProfit * 100).toFixed(1)}%`,
      clauseRef: '分级标准 §3.1'
    });
  } else if (amount >= 1000) {
    hits.push({
      itemId: 'STD-03',
      conditionName: '损失金额区间',
      thresholdText: '1000 万 ≤ 损失 < 5000 万元',
      actualText: `损失 ${amount} 万元`,
      clauseRef: '分级标准 §3.2'
    });
  }
}

function classifyLegal(cmd: ClassifyInput, amount: number, hits: ClassifyHit[]): void {
  if (['REVOKE', 'STOP_PRODUCTION', 'PROVINCE'].includes(cmd.adminPenalty)) {
    hits.push({
      itemId: 'STD-06',
      conditionName: '行政处罚级别',
      thresholdText: '省级以上吊销 / 停产停业',
      actualText: `处罚级别：${cmd.adminPenalty}`,
      clauseRef: '分级标准 §4.3'
    });
  } else if (cmd.adminPenalty === 'CITY_LEVEL') {
    hits.push({
      itemId: 'STD-07',
      conditionName: '行政处罚级别',
      thresholdText: '地市级行政处罚',
      actualText: '处罚级别：地市级',
      clauseRef: '分级标准 §4.3'
    });
  }
  const pctAsset = cmd.assetTotal > 0 ? amount / cmd.assetTotal : 0;
  if (amount >= 5000 || pctAsset >= 0.05) {
    hits.push({
      itemId: 'STD-04',
      conditionName: '查封冻结金额',
      thresholdText: '查封冻结 ≥ 5000 万元',
      actualText: `标的 ${amount} 万元，占资产总额 ${(pctAsset * 100).toFixed(1)}%`,
      clauseRef: '分级标准 §4.1'
    });
  } else if (amount >= 1000) {
    hits.push({
      itemId: 'STD-05',
      conditionName: '法律纠纷金额区间',
      thresholdText: '1000 万 ≤ 标的 < 5000 万元',
      actualText: `标的 ${amount} 万元`,
      clauseRef: '分级标准 §4.2'
    });
  }
}

function classifyOpinion(cmd: ClassifyInput, hits: ClassifyHit[]): void {
  if (cmd.opinionLevel === 'LEVEL_1') {
    hits.push({
      itemId: 'STD-09',
      conditionName: '舆情一级',
      thresholdText: '一级舆情',
      actualText: '舆情等级：一级',
      clauseRef: '分级标准 §6.1'
    });
  } else if (cmd.opinionLevel === 'LEVEL_2') {
    hits.push({
      itemId: 'STD-10',
      conditionName: '舆情二级',
      thresholdText: '二级舆情',
      actualText: '舆情等级：二级',
      clauseRef: '分级标准 §6.2'
    });
  }
}

export function classifyEvent(cmd: ClassifyInput): {
  suggestReqLevel: ReqLevel;
  hits: ClassifyHit[];
  leadDept: string;
  standardVersion: number;
} {
  const hits: ClassifyHit[] = [];
  const amount = Number(cmd.amount) || 0;
  if (cmd.riskType === 'ASSET_LOSS') classifyAssetLoss(cmd, amount, hits);
  if (cmd.riskType === 'LEGAL') classifyLegal(cmd, amount, hits);
  if (cmd.riskType === 'INTL' && cmd.intlHit) {
    hits.push({
      itemId: 'STD-08',
      conditionName: '国际业务清单命中',
      thresholdText: '命中制裁 / 禁入 / 敏感国别清单',
      actualText: '交易对手命中清单',
      clauseRef: '分级标准 §5.1'
    });
  }
  if (cmd.riskType === 'OPINION') classifyOpinion(cmd, hits);
  const reportIds = ['STD-01', 'STD-02', 'STD-04', 'STD-06', 'STD-08', 'STD-09'];
  const report = hits.some(h => reportIds.includes(h.itemId));
  let suggestReqLevel: ReqLevel = 'TO_CONFIRM';
  if (hits.length > 0) suggestReqLevel = report ? 'REPORT' : 'FILING';
  return { suggestReqLevel, hits, leadDept: LEAD_DEPT_MAP[cmd.riskType], standardVersion: 3 };
}

export function createEvent(cmd: {
  name: string;
  riskType: RiskType;
  org: string;
  occurTime: string;
  occurPlace: string;
  impactDesc: string;
  lossAmount10k: number;
  respOrg: string;
  respPerson: string;
}): string {
  if (!cmd.name.trim()) throw new Error('事件名称不能为空');
  if (!cmd.riskType) throw new Error('请选择事件类型');
  const id = uid('EVT');
  const no = `MRE-2027-${String(mreState.events.length + 1).padStart(3, '0')}`;
  mreState.events.unshift({
    id,
    no,
    name: cmd.name.trim(),
    riskType: cmd.riskType,
    reqLevel: 'TO_CONFIRM',
    org: cmd.org,
    occurTime: cmd.occurTime,
    occurPlace: cmd.occurPlace,
    course: [{ node: '事件填报', at: cmd.occurTime, by: cmd.respPerson, note: '登记事件基本信息' }],
    impactDesc: cmd.impactDesc,
    lossAmount10k: Number(cmd.lossAmount10k) || 0,
    respOrg: cmd.respOrg,
    respPerson: cmd.respPerson,
    source: 'MANUAL',
    sourceRefId: '',
    stage: 'DRAFT',
    specialFlag: false,
    changeFlag: false,
    dueAt: '',
    overdue: false,
    hoursOverdue: 0,
    receiptNo: '',
    reportNo: '',
    flow: []
  });
  return id;
}

// ---------------- 跟踪 / 销号 ----------------

export function trackPage(period?: string): MreTrack[] {
  return period ? mreState.tracks.filter(t => t.period === period) : mreState.tracks;
}

export function trackSave(id: string, cmd: Partial<MreTrack>): void {
  const t = mreState.tracks.find(x => x.id === id);
  if (!t) throw new Error('跟踪记录不存在');
  Object.assign(t, cmd);
}

export function trackSubmit(id: string): void {
  const t = mreState.tracks.find(x => x.id === id);
  if (!t) throw new Error('跟踪记录不存在');
  if (!t.quarterProgress.trim()) throw new Error('请填写本季度进展');
  t.status = 'SUBMITTED';
  t.submitAt = '2027-01-22 17:00';
}

export function adhocList(): AdhocTrack[] {
  return mreState.adhocs;
}

export function closeList(): CloseReport[] {
  return mreState.closes;
}

export function closeApply(id: string): void {
  const c = mreState.closes.find(x => x.id === id);
  if (!c) throw new Error('销号记录不存在');
  if (!c.course.trim() || !c.measures.trim() || !c.result.trim()) throw new Error('专项报告要素不全，不能申请销号');
  c.status = 'BIZ_REVIEW';
}

export function closeConfirm(id: string): void {
  const c = mreState.closes.find(x => x.id === id);
  if (!c) throw new Error('销号记录不存在');
  if (!c.signBiz || !c.signLegal || !c.signCompany) throw new Error('三个签字栏未全部完成，不能确认销号');
  c.status = 'CLOSED';
  const ev = mreState.events.find(e => e.id === c.eventId);
  if (ev) ev.stage = 'CLOSED';
}

// ---------------- 标准 / 线索 / 处罚 ----------------

export function standardList(): StandardItem[] {
  return mreState.standards;
}

export function toggleStandard(id: string): void {
  const s = mreState.standards.find(x => x.id === id);
  if (!s) throw new Error('标准条目不存在');
  s.enabled = !s.enabled;
}

export function publishStandard(): { version: number } {
  return { version: 4 };
}

export function clueList(): SuspectClue[] {
  return mreState.clues;
}

export function verifyClue(
  id: string,
  cmd: { status: 'CONFIRMED' | 'EXCLUDED'; reason: string; eventId?: string }
): void {
  const c = mreState.clues.find(x => x.id === id);
  if (!c) throw new Error('线索不存在');
  if (cmd.status === 'EXCLUDED' && !cmd.reason.trim()) throw new Error('排除必须填写原因');
  c.verifyStatus = cmd.status;
  c.excludedReason = cmd.status === 'EXCLUDED' ? cmd.reason.trim() : '';
  c.linkedEventId = cmd.eventId || '';
}

export function penaltyList(): Penalty[] {
  return mreState.penalties;
}

// ---------------- 舆情五维评估 ----------------

export function opinionEvaluate(scores: Record<string, number>): {
  score: number;
  suggestLevel: 'LEVEL_1' | 'LEVEL_2' | 'NONE';
  basis: string[];
} {
  const dims = ['nature', 'levelImpact', 'platform', 'netizen', 'timeBackground'];
  const vals = dims.map(d => Number(scores[d]) || 0);
  const avg = vals.reduce((a, b) => a + b, 0) / dims.length;
  let suggestLevel: 'LEVEL_1' | 'LEVEL_2' | 'NONE' = 'NONE';
  if (avg >= 4) suggestLevel = 'LEVEL_1';
  else if (avg >= 3) suggestLevel = 'LEVEL_2';
  return {
    score: Math.round(avg * 100) / 100,
    suggestLevel,
    basis: dims.map((d, i) => `${OPINION_ANCHORS[d][vals[i] - 1] || '未评分'}（${vals[i]} 分）`)
  };
}
