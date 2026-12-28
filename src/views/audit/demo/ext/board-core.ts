/**
 * 20261225-chenweihua：W23 董事会审计演示内存库（reactive，模块级单例）。
 * 覆盖：董事会审计包、董事会会议、会前预审、决议跟踪、董事会审计意见、董事履职记录、
 * 质询与问询、董事会评价共 8 类实体。演示态新增 / 提交 / 预审 / 进度更新 / 落实确认 / 答复
 * / 发起评价实时改写本内存库，resetBoardCoreDemo() 复位；返回形状与后台接口一致。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

/** 演示态当前时间戳（新增/流转留痕统一取真实当前时间，种子数据保持不变） */
function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}
function todayText(): string {
  return dayjs().format('YYYY-MM-DD');
}

// ---------------- 类型定义 ----------------

export type PackStatus = 'DRAFT' | 'PENDING' | 'SUBMITTED';

export interface PackMaterial {
  kind: string;
  title: string;
  ready: boolean;
  updatedAt: string;
}

export interface AuditPack {
  id: string;
  no: string;
  title: string;
  meetingDate: string;
  status: PackStatus;
  scope: string;
  materials: PackMaterial[];
  summary: string;
  createdAt: string;
  submittedAt: string | null;
}

export type MeetingStatus = 'UPCOMING' | 'HELD' | 'CANCELLED';

export interface MeetingTopic {
  title: string;
  proposer: string;
  dept: string;
  result: string;
}

export interface BoardMeeting {
  id: string;
  no: string;
  date: string;
  place: string;
  form: string;
  status: MeetingStatus;
  organizer: string;
  attendees: string[];
  topics: MeetingTopic[];
  minutes: string;
  createdAt: string;
}

export type PreReviewOpinion = 'PASS' | 'CONDITIONAL' | 'REJECT';
export type PreReviewStatus = 'PENDING' | 'DONE';

export interface PreReviewTask {
  id: string;
  topic: string;
  dept: string;
  reviewer: string;
  opinion: PreReviewOpinion | null;
  status: PreReviewStatus;
  submittedAt: string;
  deadline: string;
  comment: string;
  conditions: string[];
  meetingNo: string;
}

export type ResolutionStatus = 'TODO' | 'DOING' | 'DONE' | 'OVERDUE';

export interface ResolutionUpdate {
  date: string;
  note: string;
  progress: number;
}

export interface Resolution {
  id: string;
  no: string;
  matter: string;
  ownerDept: string;
  deadline: string;
  progress: number;
  status: ResolutionStatus;
  sourceMeeting: string;
  remark: string;
  updates: ResolutionUpdate[];
}

export type OpinionType = 'POSITIVE' | 'STANDARD' | 'QUALIFIED' | 'NEGATIVE';
export type OpinionStatus = 'ISSUED' | 'IMPL' | 'CLOSED';

export interface AuditOpinion {
  id: string;
  no: string;
  subject: string;
  itemType: string;
  opinionType: OpinionType;
  issuer: string;
  issuedAt: string;
  implementation: string;
  status: OpinionStatus;
  attachments: string[];
}

export interface DutyRecord {
  year: number;
  attended: number;
  total: number;
  opinions: number;
  remark: string;
}

export interface DirectorDuty {
  id: string;
  name: string;
  role: string;
  term: string;
  meetingsAttended: number;
  meetingsTotal: number;
  opinionCount: number;
  evalScore: number;
  evalLevel: string;
  summary: string;
  records: DutyRecord[];
}

export type InquiryStatus = 'PENDING' | 'REPLIED' | 'URGENT';

export interface BoardInquiry {
  id: string;
  no: string;
  asker: string;
  targetDept: string;
  question: string;
  submittedAt: string;
  replyDeadline: string;
  status: InquiryStatus;
  reply: string;
  repliedAt: string | null;
  meetingNo: string;
}

export interface EvalDimension {
  key: string;
  score: number;
  weight: number;
}

export type EvaluationLevel = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR';

export interface BoardEvaluation {
  id: string;
  year: number;
  evaluator: string;
  overallScore: number;
  level: EvaluationLevel;
  dimensions: EvalDimension[];
  conclusions: string;
  date: string;
}

// ---------------- 枚举映射 ----------------

export const PACK_STATUS_MAP: Record<PackStatus, string> = {
  DRAFT: '编制中',
  PENDING: '待提交',
  SUBMITTED: '已提交'
};

export const PACK_STATUS_OPTIONS = [
  { label: '编制中', value: 'DRAFT' },
  { label: '待提交', value: 'PENDING' },
  { label: '已提交', value: 'SUBMITTED' }
];

export const MEETING_STATUS_MAP: Record<MeetingStatus, string> = {
  UPCOMING: '待召开',
  HELD: '已召开',
  CANCELLED: '已取消'
};

export const MEETING_STATUS_OPTIONS = [
  { label: '待召开', value: 'UPCOMING' },
  { label: '已召开', value: 'HELD' },
  { label: '已取消', value: 'CANCELLED' }
];

export const PRE_REVIEW_OPINION_MAP: Record<PreReviewOpinion, string> = {
  PASS: '通过',
  CONDITIONAL: '附条件',
  REJECT: '不通过'
};

export const PRE_REVIEW_STATUS_MAP: Record<PreReviewStatus, string> = {
  PENDING: '待预审',
  DONE: '已预审'
};

export const RESOLUTION_STATUS_MAP: Record<ResolutionStatus, string> = {
  TODO: '待办',
  DOING: '推进中',
  DONE: '已完成',
  OVERDUE: '已逾期'
};

export const RESOLUTION_STATUS_OPTIONS = [
  { label: '待办', value: 'TODO' },
  { label: '推进中', value: 'DOING' },
  { label: '已完成', value: 'DONE' },
  { label: '已逾期', value: 'OVERDUE' }
];

export const OPINION_TYPE_MAP: Record<OpinionType, string> = {
  POSITIVE: '肯定意见',
  STANDARD: '标准意见',
  QUALIFIED: '关注事项',
  NEGATIVE: '否定意见'
};

export const OPINION_STATUS_MAP: Record<OpinionStatus, string> = {
  ISSUED: '已签发',
  IMPL: '落实中',
  CLOSED: '已闭环'
};

export const INQUIRY_STATUS_MAP: Record<InquiryStatus, string> = {
  PENDING: '待答复',
  REPLIED: '已答复',
  URGENT: '已催办'
};

export const EVAL_LEVEL_MAP: Record<EvaluationLevel, string> = {
  EXCELLENT: '优秀',
  GOOD: '良好',
  FAIR: '合格',
  POOR: '待改进'
};

// ---------------- 内存状态 ----------------

const state = reactive({
  packs: [] as AuditPack[],
  meetings: [] as BoardMeeting[],
  preReviews: [] as PreReviewTask[],
  resolutions: [] as Resolution[],
  opinions: [] as AuditOpinion[],
  directors: [] as DirectorDuty[],
  inquiries: [] as BoardInquiry[],
  evaluations: [] as BoardEvaluation[]
});

// ---------------- 播种 / 复位 ----------------

function seedPacks(): AuditPack[] {
  return [
    {
      id: 'PACK-01',
      no: 'BP-2026-06',
      title: '2026 年第三次董事会审计材料包',
      meetingDate: '2026-12-26',
      status: 'SUBMITTED',
      scope: '集团本部及华东、华南区域分公司',
      materials: [
        { kind: '审计报告', title: '2026 年度内部审计工作报告', ready: true, updatedAt: '2026-12-22 16:20' },
        { kind: '问题清单', title: '年度审计发现问题与整改清单', ready: true, updatedAt: '2026-12-23 10:05' },
        { kind: '整改情况', title: '重点问题整改进展说明', ready: true, updatedAt: '2026-12-23 14:40' },
        { kind: '风险提示', title: '重点领域风险提示专项材料', ready: true, updatedAt: '2026-12-24 09:12' }
      ],
      summary: '汇总年度内部审计开展情况、问题整改闭环与重点风险提示，供董事会审议年度审计工作安排。',
      createdAt: '2026-12-18',
      submittedAt: '2026-12-24 17:30'
    },
    {
      id: 'PACK-02',
      no: 'BP-2026-05',
      title: '采购与供应链专项审计材料包',
      meetingDate: '2026-12-11',
      status: 'SUBMITTED',
      scope: '采购中心、供应链中心及三家区域分公司',
      materials: [
        { kind: '审计报告', title: '采购与供应链专项审计报告', ready: true, updatedAt: '2026-12-05 11:30' },
        { kind: '问题清单', title: '采购询价与供应商比选问题清单', ready: true, updatedAt: '2026-12-06 15:10' },
        { kind: '整改情况', title: '供应商集中度整改方案', ready: true, updatedAt: '2026-12-08 09:45' },
        { kind: '风险提示', title: '供应链合规风险提示', ready: false, updatedAt: '2026-12-08 16:00' }
      ],
      summary: '围绕采购询价记录、供应商比选与合同签订环节，提交专项审计报告及整改方案供董事会听取审议。',
      createdAt: '2026-11-26',
      submittedAt: '2026-12-09 10:20'
    },
    {
      id: 'PACK-03',
      no: 'BP-2026-04',
      title: '海外业务合规专项审计材料包',
      meetingDate: '2026-11-20',
      status: 'SUBMITTED',
      scope: '海外业务部及两家境外子公司',
      materials: [
        { kind: '审计报告', title: '海外业务合规边界专项审计报告', ready: true, updatedAt: '2026-11-14 14:00' },
        { kind: '问题清单', title: '境外合规风险事项清单', ready: true, updatedAt: '2026-11-15 10:30' },
        { kind: '整改情况', title: '境外合同与授权链条整改说明', ready: true, updatedAt: '2026-11-16 17:20' },
        { kind: '风险提示', title: '境外监管环境变化风险提示', ready: true, updatedAt: '2026-11-17 11:05' }
      ],
      summary: '核查境外业务当地法规遵从、授权链条与代理费用边界，提交专项审计结论与合规建议。',
      createdAt: '2026-11-08',
      submittedAt: '2026-11-17 15:40'
    },
    {
      id: 'PACK-04',
      no: 'BP-2026-03',
      title: '工程投资项目后评价材料包',
      meetingDate: '2026-10-16',
      status: 'SUBMITTED',
      scope: '工程管理部及四个在建项目',
      materials: [
        { kind: '审计报告', title: '工程投资项目后评价报告', ready: true, updatedAt: '2026-10-09 09:50' },
        { kind: '问题清单', title: '变更签证与结算资料问题清单', ready: true, updatedAt: '2026-10-10 13:25' },
        { kind: '整改情况', title: '工程签证节点台账整改说明', ready: true, updatedAt: '2026-10-11 16:10' },
        { kind: '风险提示', title: '工程投资超概风险提示', ready: false, updatedAt: '2026-10-11 16:40' }
      ],
      summary: '对重大工程投资项目开展后评价，反馈变更签证、结算归档与投资控制方面的审计意见。',
      createdAt: '2026-09-28',
      submittedAt: '2026-10-12 09:30'
    },
    {
      id: 'PACK-05',
      no: 'BP-2026-07',
      title: '2027 年度内部审计计划材料包',
      meetingDate: '2027-01-15',
      status: 'PENDING',
      scope: '集团本部及全部二级单位',
      materials: [
        { kind: '审计报告', title: '2027 年度审计工作计划（送审稿）', ready: true, updatedAt: '2026-12-23 11:15' },
        { kind: '问题清单', title: '计划覆盖风险领域对照表', ready: false, updatedAt: '2026-12-24 10:00' },
        { kind: '整改情况', title: '上年度未闭环事项接续安排', ready: false, updatedAt: '2026-12-24 10:20' },
        { kind: '风险提示', title: '下一年度重点风险领域提示', ready: false, updatedAt: '2026-12-24 10:35' }
      ],
      summary: '编制下一年度审计项目安排，明确专项立项、资源配置与风险覆盖口径，待材料齐备后提交董事会。',
      createdAt: '2026-12-20',
      submittedAt: null
    },
    {
      id: 'PACK-06',
      no: 'BP-2026-08',
      title: '信息系统权限职责分离检查材料包',
      meetingDate: '2027-01-20',
      status: 'DRAFT',
      scope: '信息技术中心及核心业务系统',
      materials: [
        {
          kind: '审计报告',
          title: '系统权限与职责分离检查报告（起草中）',
          ready: false,
          updatedAt: '2026-12-24 15:10'
        },
        { kind: '问题清单', title: '超权限账号与离岗账号清单', ready: false, updatedAt: '2026-12-24 15:30' },
        { kind: '整改情况', title: '权限矩阵补充规则说明（起草中）', ready: false, updatedAt: '2026-12-24 15:50' },
        { kind: '风险提示', title: '信息系统越权操作风险提示', ready: false, updatedAt: '2026-12-24 16:00' }
      ],
      summary: '梳理核心业务系统账号权限、职责分离与离岗账号回收情况，材料仍在编制阶段。',
      createdAt: '2026-12-22',
      submittedAt: null
    },
    {
      id: 'PACK-07',
      no: 'BP-2026-02',
      title: '财务收支与费用报销专项审计材料包',
      meetingDate: '2026-09-18',
      status: 'SUBMITTED',
      scope: '财务部、财务共享中心及区域分公司',
      materials: [
        { kind: '审计报告', title: '财务收支与费用报销专项审计报告', ready: true, updatedAt: '2026-09-10 10:00' },
        { kind: '问题清单', title: '报销单据附件不全事项清单', ready: true, updatedAt: '2026-09-11 14:30' },
        { kind: '整改情况', title: '报销标准执行口径整改说明', ready: true, updatedAt: '2026-09-12 09:20' },
        { kind: '风险提示', title: '费用列支合规风险提示', ready: true, updatedAt: '2026-09-12 16:10' }
      ],
      summary: '抽查费用报销单据与财务收支凭证，反馈附件完整性、标准执行与列支合规方面的审计发现。',
      createdAt: '2026-09-02',
      submittedAt: '2026-09-13 11:25'
    },
    {
      id: 'PACK-08',
      no: 'BP-2026-01',
      title: '内部控制体系年度评价材料包',
      meetingDate: '2026-08-22',
      status: 'SUBMITTED',
      scope: '集团本部及主要业务板块',
      materials: [
        { kind: '审计报告', title: '内部控制体系年度评价报告', ready: true, updatedAt: '2026-08-15 13:40' },
        { kind: '问题清单', title: '内控缺陷认定与分级清单', ready: true, updatedAt: '2026-08-16 10:10' },
        { kind: '整改情况', title: '内控缺陷整改计划与责任分工', ready: true, updatedAt: '2026-08-17 15:25' },
        { kind: '风险提示', title: '内控落地薄弱环节提示', ready: true, updatedAt: '2026-08-18 09:50' }
      ],
      summary: '年度内部控制体系评价，识别内控缺陷并提出整改计划，提交董事会与审计与风险委员会审议。',
      createdAt: '2026-08-05',
      submittedAt: '2026-08-19 14:00'
    }
  ];
}

function seedMeetings(): BoardMeeting[] {
  return [
    {
      id: 'MT-01',
      no: '第 8 届第 5 次董事会',
      date: '2026-12-26',
      place: '集团总部 12 层会议室',
      form: '现场会议',
      status: 'UPCOMING',
      organizer: '证券事务部',
      attendees: ['王建华', '李振国', '张明轩', '赵淑芬', '何丽君', '梁国栋'],
      topics: [
        { title: '审议《2026 年度内部审计工作报告》', proposer: '陈志远', dept: '审计与风控部', result: '审议中' },
        { title: '审议采购与供应链专项审计整改方案', proposer: '林淑华', dept: '采购中心', result: '审议中' },
        { title: '审议 2027 年度内部审计计划', proposer: '陈志远', dept: '审计与风控部', result: '审议中' }
      ],
      minutes: '会议通知已发出，议题材料已同步至会前预审流程，会议纪要待会后整理。',
      createdAt: '2026-12-18'
    },
    {
      id: 'MT-02',
      no: '第 8 届第 4 次董事会',
      date: '2026-11-20',
      place: '集团总部 12 层会议室',
      form: '现场会议',
      status: 'HELD',
      organizer: '证券事务部',
      attendees: ['王建华', '李振国', '张明轩', '赵淑芬', '何丽君', '梁国栋', '周建国'],
      topics: [
        { title: '听取海外业务合规边界专项审计汇报', proposer: '周建国', dept: '法务合规部', result: '审议通过' },
        { title: '审议境外子公司合规整改安排', proposer: '周建国', dept: '法务合规部', result: '附条件通过' }
      ],
      minutes:
        '董事会听取海外业务合规专项审计汇报，要求法务合规部会同海外业务部完善境外合同授权链条，两个月内反馈闭环情况。',
      createdAt: '2026-11-08'
    },
    {
      id: 'MT-03',
      no: '第 8 届第 3 次董事会',
      date: '2026-10-16',
      place: '视频会议系统',
      form: '视频会议',
      status: 'HELD',
      organizer: '证券事务部',
      attendees: ['王建华', '李振国', '张明轩', '赵淑芬', '梁国栋'],
      topics: [
        { title: '听取工程投资项目后评价审计结论', proposer: '何丽君', dept: '工程管理部', result: '审议通过' },
        { title: '审议工程变更签证节点台账建设方案', proposer: '何丽君', dept: '工程管理部', result: '审议通过' }
      ],
      minutes:
        '会议以视频方式召开，董事会同意工程管理部建立签证节点台账，明确时限与责任分工，审计部门纳入后续跟踪审计。',
      createdAt: '2026-09-28'
    },
    {
      id: 'MT-04',
      no: '第 8 届第 2 次董事会',
      date: '2026-09-18',
      place: '集团总部 12 层会议室',
      form: '现场会议',
      status: 'HELD',
      organizer: '证券事务部',
      attendees: ['王建华', '李振国', '张明轩', '赵淑芬', '何丽君', '梁国栋', '赵启铭'],
      topics: [
        { title: '听取财务收支与费用报销专项审计汇报', proposer: '赵启铭', dept: '财务部', result: '审议通过' },
        { title: '审议报销标准执行口径统一培训安排', proposer: '赵启铭', dept: '财务共享中心', result: '附条件通过' }
      ],
      minutes: '董事会肯定财务共享中心费用报销整改成效，要求继续完善单据附件规范，后续纳入常态化抽查。',
      createdAt: '2026-09-02'
    },
    {
      id: 'MT-05',
      no: '第 8 届第 1 次董事会',
      date: '2026-08-22',
      place: '集团总部 12 层会议室',
      form: '现场会议',
      status: 'HELD',
      organizer: '证券事务部',
      attendees: ['王建华', '李振国', '张明轩', '赵淑芬', '何丽君', '梁国栋'],
      topics: [
        { title: '审议内部控制体系年度评价报告', proposer: '陈志远', dept: '审计与风控部', result: '审议通过' },
        { title: '审议内控缺陷整改计划与责任分工', proposer: '陈志远', dept: '审计与风控部', result: '审议通过' }
      ],
      minutes: '董事会审议通过内控年度评价报告，要求各责任部门按整改计划节点推进，审计部门跟踪复核缺陷闭环情况。',
      createdAt: '2026-08-05'
    },
    {
      id: 'MT-06',
      no: '第 8 届临时董事会（采购专项）',
      date: '2026-12-11',
      place: '集团总部 9 层会议室',
      form: '现场会议',
      status: 'HELD',
      organizer: '审计与风险委员会',
      attendees: ['张明轩', '赵淑芬', '林淑华', '王海涛'],
      topics: [
        { title: '听取采购与供应链专项审计发现问题通报', proposer: '林淑华', dept: '采购中心', result: '附条件通过' },
        { title: '审议供应商集中度风险应对措施', proposer: '王海涛', dept: '供应链中心', result: '审议通过' }
      ],
      minutes: '审计与风险委员会先行听取采购专项审计通报，形成附条件意见，相关整改方案提交下次董事会正式审议。',
      createdAt: '2026-11-26'
    },
    {
      id: 'MT-07',
      no: '第 8 届第 6 次董事会（预备）',
      date: '2027-01-20',
      place: '集团总部 12 层会议室',
      form: '现场会议',
      status: 'UPCOMING',
      organizer: '证券事务部',
      attendees: [],
      topics: [
        { title: '审议信息系统权限职责分离检查情况', proposer: '黄雅琴', dept: '信息技术中心', result: '审议中' }
      ],
      minutes: '会议议程与时间待证券事务部根据审计材料齐备情况最终确认。',
      createdAt: '2026-12-22'
    },
    {
      id: 'MT-08',
      no: '第 7 届临时董事会',
      date: '2026-06-30',
      place: '集团总部会议室',
      form: '现场会议',
      status: 'CANCELLED',
      organizer: '证券事务部',
      attendees: [],
      topics: [
        { title: '中期内控专项汇报（议程并入后续会议）', proposer: '陈志远', dept: '审计与风控部', result: '未表决' }
      ],
      minutes: '因议题材料未齐备，本次临时董事会取消，相关事项并入后续季度董事会审议。',
      createdAt: '2026-06-20'
    }
  ];
}

function seedPreReviews(): PreReviewTask[] {
  return [
    {
      id: 'PR-01',
      topic: '审议《2026 年度内部审计工作报告》',
      dept: '审计与风控部',
      reviewer: '张明轩',
      opinion: 'PASS',
      status: 'DONE',
      submittedAt: '2026-12-22 09:40',
      deadline: '2026-12-25',
      comment: '报告口径完整，问题整改与风险提示部分表述清晰，同意提交董事会审议。',
      conditions: [],
      meetingNo: '第 8 届第 5 次董事会'
    },
    {
      id: 'PR-02',
      topic: '审议采购与供应链专项审计整改方案',
      dept: '采购中心',
      reviewer: '赵淑芬',
      opinion: 'CONDITIONAL',
      status: 'DONE',
      submittedAt: '2026-12-22 11:10',
      deadline: '2026-12-25',
      comment: '整改方向可行，需在方案中补充供应商比选留痕的时限节点与责任人。',
      conditions: ['补充询价记录归档时限节点', '明确比选留痕责任人'],
      meetingNo: '第 8 届第 5 次董事会'
    },
    {
      id: 'PR-03',
      topic: '审议 2027 年度内部审计计划',
      dept: '审计与风控部',
      reviewer: '张明轩',
      opinion: null,
      status: 'PENDING',
      submittedAt: '2026-12-24 14:05',
      deadline: '2026-12-26',
      comment: '',
      conditions: [],
      meetingNo: '第 8 届第 5 次董事会'
    },
    {
      id: 'PR-04',
      topic: '审议海外业务合规整改安排',
      dept: '法务合规部',
      reviewer: '赵淑芬',
      opinion: 'CONDITIONAL',
      status: 'DONE',
      submittedAt: '2026-11-16 10:20',
      deadline: '2026-11-19',
      comment: '整改安排需进一步细化境外合同审批层级与当地法律顾问意见。',
      conditions: ['补充境外合同审批层级说明', '附当地法律顾问合规意见'],
      meetingNo: '第 8 届第 4 次董事会'
    },
    {
      id: 'PR-05',
      topic: '听取工程投资项目后评价审计结论',
      dept: '工程管理部',
      reviewer: '张明轩',
      opinion: 'PASS',
      status: 'DONE',
      submittedAt: '2026-10-09 16:30',
      deadline: '2026-10-14',
      comment: '后评价结论依据充分，签证与结算问题认定清楚，同意提交会议。',
      conditions: [],
      meetingNo: '第 8 届第 3 次董事会'
    },
    {
      id: 'PR-06',
      topic: '审议报销标准执行口径统一培训安排',
      dept: '财务共享中心',
      reviewer: '赵淑芬',
      opinion: 'PASS',
      status: 'DONE',
      submittedAt: '2026-09-15 09:50',
      deadline: '2026-09-17',
      comment: '培训安排覆盖范围明确，可按计划组织实施。',
      conditions: [],
      meetingNo: '第 8 届第 2 次董事会'
    },
    {
      id: 'PR-07',
      topic: '审议内控缺陷整改计划与责任分工',
      dept: '审计与风控部',
      reviewer: '张明轩',
      opinion: 'CONDITIONAL',
      status: 'DONE',
      submittedAt: '2026-08-18 11:40',
      deadline: '2026-08-21',
      comment: '整改计划需补充缺陷分级复核节点与逾期升级机制。',
      conditions: ['补充缺陷分级复核节点', '明确逾期升级机制'],
      meetingNo: '第 8 届第 1 次董事会'
    },
    {
      id: 'PR-08',
      topic: '审议信息系统权限职责分离检查情况',
      dept: '信息技术中心',
      reviewer: '张明轩',
      opinion: null,
      status: 'PENDING',
      submittedAt: '2026-12-24 16:15',
      deadline: '2027-01-18',
      comment: '',
      conditions: [],
      meetingNo: '第 8 届第 6 次董事会（预备）'
    },
    {
      id: 'PR-09',
      topic: '审议供应商集中度风险应对措施',
      dept: '供应链中心',
      reviewer: '赵淑芬',
      opinion: 'PASS',
      status: 'DONE',
      submittedAt: '2026-12-09 15:00',
      deadline: '2026-12-10',
      comment: '风险应对措施可行，同意纳入临时董事会审议。',
      conditions: [],
      meetingNo: '第 8 届临时董事会（采购专项）'
    }
  ];
}

function seedResolutions(): Resolution[] {
  return [
    {
      id: 'RES-01',
      no: 'RES-2026-01',
      matter: '按年度审计计划完成 23 个审计项目并跟踪未闭环事项',
      ownerDept: '审计与风控部',
      deadline: '2027-03-31',
      progress: 45,
      status: 'DOING',
      sourceMeeting: '第 8 届第 5 次董事会',
      remark: '年度审计项目按计划推进，剩余专项项目纳入一季度收尾。',
      updates: [
        { date: '2026-12-20', note: '已完成 21 个项目现场作业，底稿复核进行中。', progress: 40 },
        { date: '2026-12-24', note: '报告质量评审通过率保持稳定，未闭环事项清单已更新。', progress: 45 }
      ]
    },
    {
      id: 'RES-02',
      no: 'RES-2026-02',
      matter: '完善采购询价记录归档与供应商比选留痕机制',
      ownerDept: '采购中心',
      deadline: '2027-02-28',
      progress: 20,
      status: 'DOING',
      sourceMeeting: '第 8 届第 5 次董事会',
      remark: '依据附条件预审意见补充时限节点与责任人。',
      updates: [{ date: '2026-12-23', note: '已梳理采购流程节点，制度细则起草中。', progress: 20 }]
    },
    {
      id: 'RES-03',
      no: 'RES-2026-03',
      matter: '完善境外合同审批层级并取得当地法律顾问合规意见',
      ownerDept: '法务合规部',
      deadline: '2027-01-31',
      progress: 60,
      status: 'DOING',
      sourceMeeting: '第 8 届第 4 次董事会',
      remark: '境外合规整改安排按节点推进，当地法律顾问意见已在沟通。',
      updates: [
        { date: '2026-12-05', note: '境外合同台账已梳理完毕，审批层级初稿形成。', progress: 45 },
        { date: '2026-12-18', note: '两家境外子公司法律顾问意见已回收，待法务复核。', progress: 60 }
      ]
    },
    {
      id: 'RES-04',
      no: 'RES-2026-04',
      matter: '建立工程变更签证节点台账，明确时限与责任分工',
      ownerDept: '工程管理部',
      deadline: '2027-01-15',
      progress: 70,
      status: 'DOING',
      sourceMeeting: '第 8 届第 3 次董事会',
      remark: '签证节点台账已上线试运行，在建项目数据陆续补录。',
      updates: [
        { date: '2026-11-20', note: '台账模板与责任分工已确定。', progress: 50 },
        { date: '2026-12-10', note: '四个在建项目签证节点已录入七成。', progress: 70 }
      ]
    },
    {
      id: 'RES-05',
      no: 'RES-2026-05',
      matter: '组织报销标准执行口径统一培训并复核单据附件',
      ownerDept: '财务共享中心',
      deadline: '2026-12-31',
      progress: 100,
      status: 'DONE',
      sourceMeeting: '第 8 届第 2 次董事会',
      remark: '培训已完成，相关单据附件已补齐并归档。',
      updates: [
        { date: '2026-10-12', note: '首轮培训完成，覆盖总部及区域报销经办人。', progress: 80 },
        { date: '2026-12-10', note: '遗留单据附件复核完毕，事项闭环。', progress: 100 }
      ]
    },
    {
      id: 'RES-06',
      no: 'RES-2026-06',
      matter: '按整改计划推进内控缺陷闭环并纳入审计复核',
      ownerDept: '审计与风控部',
      deadline: '2027-06-30',
      progress: 35,
      status: 'DOING',
      sourceMeeting: '第 8 届第 1 次董事会',
      remark: '缺陷分级复核节点与逾期升级机制已补充，整改进度按月跟踪。',
      updates: [{ date: '2026-11-25', note: '主要缺陷整改方案已下达责任部门。', progress: 35 }]
    },
    {
      id: 'RES-07',
      no: 'RES-2026-07',
      matter: '补充供应商比选留痕记录并反馈前五大供应商占比下降情况',
      ownerDept: '供应链中心',
      deadline: '2026-12-20',
      progress: 100,
      status: 'OVERDUE',
      sourceMeeting: '第 8 届临时董事会（采购专项）',
      remark: '期限已到但占比数据尚未最终复核，需加快闭环。',
      updates: [
        { date: '2026-12-05', note: '供应商比选记录抽查完成。', progress: 70 },
        { date: '2026-12-22', note: '占比数据仍在核对，已超出期限。', progress: 90 }
      ]
    },
    {
      id: 'RES-08',
      no: 'RES-2026-08',
      matter: '梳理离岗账号回收情况并补充权限矩阵职责分离规则',
      ownerDept: '信息技术中心',
      deadline: '2027-03-31',
      progress: 0,
      status: 'TODO',
      sourceMeeting: '第 8 届第 6 次董事会（预备）',
      remark: '待董事会审议后启动权限梳理与规则补充工作。',
      updates: []
    },
    {
      id: 'RES-09',
      no: 'RES-2026-09',
      matter: '复核财务共享中心费用列支合规性并完善抽查机制',
      ownerDept: '财务部',
      deadline: '2026-10-31',
      progress: 100,
      status: 'DONE',
      sourceMeeting: '第 8 届第 2 次董事会',
      remark: '抽查机制已纳入财务日常稽核，事项闭环。',
      updates: [{ date: '2026-10-25', note: '常态化抽查规则落地，事项办结。', progress: 100 }]
    }
  ];
}

function seedOpinions(): AuditOpinion[] {
  return [
    {
      id: 'OP-01',
      no: 'OP-2026-01',
      subject: '2026 年度内部审计工作报告',
      itemType: '年度审计工作',
      opinionType: 'STANDARD',
      issuer: '董事会',
      issuedAt: '2026-12-26',
      implementation: '审计部门按报告口径推进项目收尾与未闭环事项跟踪，落实情况按月反馈。',
      status: 'IMPL',
      attachments: ['年度审计工作报告.pdf', '问题整改跟踪表.xlsx']
    },
    {
      id: 'OP-02',
      no: 'OP-2026-02',
      subject: '采购与供应链专项审计整改方案',
      itemType: '专项审计整改',
      opinionType: 'QUALIFIED',
      issuer: '董事会',
      issuedAt: '2026-12-26',
      implementation: '采购中心按附条件意见补充询价归档时限与留痕责任人，供应链中心同步反馈供应商占比变化。',
      status: 'IMPL',
      attachments: ['采购专项审计报告.pdf', '整改方案（附条件）.docx']
    },
    {
      id: 'OP-03',
      no: 'OP-2026-03',
      subject: '海外业务合规边界专项审计',
      itemType: '境外合规专项',
      opinionType: 'QUALIFIED',
      issuer: '董事会',
      issuedAt: '2026-11-20',
      implementation: '法务合规部会同海外业务部完善境外合同授权链条，回收当地法律顾问意见后反馈闭环。',
      status: 'IMPL',
      attachments: ['海外合规专项审计报告.pdf']
    },
    {
      id: 'OP-04',
      no: 'OP-2026-04',
      subject: '工程投资项目后评价',
      itemType: '投资后评价',
      opinionType: 'POSITIVE',
      issuer: '董事会',
      issuedAt: '2026-10-16',
      implementation: '工程管理部按后评价结论完善签证节点台账，审计部门纳入跟踪审计范围。',
      status: 'CLOSED',
      attachments: ['工程后评价报告.pdf', '签证节点台账模板.xlsx']
    },
    {
      id: 'OP-05',
      no: 'OP-2026-05',
      subject: '财务收支与费用报销专项审计',
      itemType: '财务收支专项',
      opinionType: 'POSITIVE',
      issuer: '审计与风险委员会',
      issuedAt: '2026-09-18',
      implementation: '财务共享中心完成报销口径培训与单据附件复核，常态化抽查机制已落地。',
      status: 'CLOSED',
      attachments: ['费用报销专项审计报告.pdf']
    },
    {
      id: 'OP-06',
      no: 'OP-2026-06',
      subject: '内部控制体系年度评价',
      itemType: '内控年度评价',
      opinionType: 'STANDARD',
      issuer: '董事会',
      issuedAt: '2026-08-22',
      implementation: '各责任部门按缺陷整改计划推进，审计部门复核缺陷分级与闭环情况。',
      status: 'IMPL',
      attachments: ['内控年度评价报告.pdf', '内控缺陷清单.xlsx']
    },
    {
      id: 'OP-07',
      no: 'OP-2026-07',
      subject: '信息系统权限职责分离检查（预签发）',
      itemType: '信息系统专项',
      opinionType: 'QUALIFIED',
      issuer: '审计与风险委员会',
      issuedAt: '2027-01-20',
      implementation: '待系统权限梳理完成后，就超权限账号与离岗账号回收情况形成正式意见。',
      status: 'ISSUED',
      attachments: []
    },
    {
      id: 'OP-08',
      no: 'OP-2026-08',
      subject: '2025 年度内部审计工作报告',
      itemType: '年度审计工作',
      opinionType: 'POSITIVE',
      issuer: '董事会',
      issuedAt: '2025-12-19',
      implementation: '上一年度审计工作落实情况已归档，相关事项全部闭环。',
      status: 'CLOSED',
      attachments: ['2025 年度审计工作报告.pdf']
    }
  ];
}

function seedDirectors(): DirectorDuty[] {
  return [
    {
      id: 'DIR-01',
      name: '王建华',
      role: '董事长',
      term: '2024-06 至 2027-06',
      meetingsAttended: 18,
      meetingsTotal: 18,
      opinionCount: 12,
      evalScore: 92,
      evalLevel: '优秀',
      summary: '主持董事会全面工作，出席全部董事会及专门委员会会议，在战略决策与风险监督方面履职充分。',
      records: [
        { year: 2024, attended: 4, total: 4, opinions: 3, remark: '任期内会议出席完整。' },
        { year: 2025, attended: 7, total: 7, opinions: 5, remark: '审议重大投资与内控评价事项。' },
        { year: 2026, attended: 7, total: 7, opinions: 4, remark: '主持专项审计汇报与整改审议。' }
      ]
    },
    {
      id: 'DIR-02',
      name: '李振国',
      role: '执行董事',
      term: '2024-06 至 2027-06',
      meetingsAttended: 17,
      meetingsTotal: 18,
      opinionCount: 9,
      evalScore: 86,
      evalLevel: '良好',
      summary: '分管经营与风控协同，出席绝大多数会议，对经营层落实董事会决议情况持续跟踪。',
      records: [
        { year: 2024, attended: 4, total: 4, opinions: 2, remark: '会议出席完整。' },
        { year: 2025, attended: 7, total: 7, opinions: 3, remark: '参与经营决策事项审议。' },
        { year: 2026, attended: 6, total: 7, opinions: 4, remark: '一次因公请假，已委托授权表决。' }
      ]
    },
    {
      id: 'DIR-03',
      name: '张明轩',
      role: '独立董事',
      term: '2023-05 至 2026-05',
      meetingsAttended: 16,
      meetingsTotal: 18,
      opinionCount: 15,
      evalScore: 90,
      evalLevel: '优秀',
      summary: '担任审计与风险委员会召集人，会前预审投入充分，在审计独立性与风险揭示方面发表独立意见。',
      records: [
        { year: 2024, attended: 5, total: 5, opinions: 5, remark: '主持委员会预审工作。' },
        { year: 2025, attended: 6, total: 7, opinions: 6, remark: '一次在外调研，会后补阅材料。' },
        { year: 2026, attended: 5, total: 6, opinions: 4, remark: '任期届满前完成履职评价。' }
      ]
    },
    {
      id: 'DIR-04',
      name: '赵淑芬',
      role: '独立董事',
      term: '2024-06 至 2027-06',
      meetingsAttended: 17,
      meetingsTotal: 18,
      opinionCount: 11,
      evalScore: 88,
      evalLevel: '良好',
      summary: '分管合规与采购领域监督，会前预审意见具体，能够就整改条件提出明确建议。',
      records: [
        { year: 2024, attended: 4, total: 4, opinions: 2, remark: '会议出席完整。' },
        { year: 2025, attended: 7, total: 7, opinions: 4, remark: '关注采购与费用合规事项。' },
        { year: 2026, attended: 6, total: 7, opinions: 5, remark: '一次因公请假。' }
      ]
    },
    {
      id: 'DIR-05',
      name: '何丽君',
      role: '董事',
      term: '2024-06 至 2027-06',
      meetingsAttended: 15,
      meetingsTotal: 18,
      opinionCount: 6,
      evalScore: 80,
      evalLevel: '良好',
      summary: '分管工程投资领域，出席会议并就工程后评价、签证管理事项发表意见。',
      records: [
        { year: 2024, attended: 4, total: 4, opinions: 1, remark: '会议出席完整。' },
        { year: 2025, attended: 6, total: 7, opinions: 2, remark: '一次现场项目协调缺席。' },
        { year: 2026, attended: 5, total: 7, opinions: 3, remark: '两个在建项目现场阶段请假。' }
      ]
    },
    {
      id: 'DIR-06',
      name: '梁国栋',
      role: '董事',
      term: '2024-06 至 2027-06',
      meetingsAttended: 16,
      meetingsTotal: 18,
      opinionCount: 7,
      evalScore: 83,
      evalLevel: '良好',
      summary: '分管供应链与信息化协同，出席多数会议，关注系统权限与供应商管理事项。',
      records: [
        { year: 2024, attended: 4, total: 4, opinions: 2, remark: '会议出席完整。' },
        { year: 2025, attended: 6, total: 7, opinions: 3, remark: '一次公务出差缺席。' },
        { year: 2026, attended: 6, total: 7, opinions: 2, remark: '会后及时补阅会议材料。' }
      ]
    }
  ];
}

function seedInquiries(): BoardInquiry[] {
  return [
    {
      id: 'INQ-01',
      no: 'INQ-2026-01',
      asker: '张明轩',
      targetDept: '采购中心',
      question: '前五大供应商占比偏高的具体成因是什么？2027 年供应商结构优化目标如何设定？',
      submittedAt: '2026-12-23 10:20',
      replyDeadline: '2026-12-27',
      status: 'PENDING',
      reply: '',
      repliedAt: null,
      meetingNo: '第 8 届第 5 次董事会'
    },
    {
      id: 'INQ-02',
      no: 'INQ-2026-02',
      asker: '赵淑芬',
      targetDept: '法务合规部',
      question: '境外两家子公司当地法律顾问意见是否覆盖代理费用与关联交易边界？',
      submittedAt: '2026-12-20 14:05',
      replyDeadline: '2026-12-28',
      status: 'URGENT',
      reply: '',
      repliedAt: null,
      meetingNo: '第 8 届第 4 次董事会'
    },
    {
      id: 'INQ-03',
      no: 'INQ-2026-03',
      asker: '张明轩',
      targetDept: '工程管理部',
      question: '变更签证审批滞后的项目清单是否已逐项明确补正时限？',
      submittedAt: '2026-12-12 09:40',
      replyDeadline: '2026-12-19',
      status: 'REPLIED',
      reply: '滞后项目共 6 项，已逐项列入签证台账，补正时限为 2027 年 1 月底前完成复核。',
      repliedAt: '2026-12-18 16:30',
      meetingNo: '第 8 届第 3 次董事会'
    },
    {
      id: 'INQ-04',
      no: 'INQ-2026-04',
      asker: '李振国',
      targetDept: '财务共享中心',
      question: '报销单据附件不全事项是否已全部补齐？后续抽查频次如何安排？',
      submittedAt: '2026-10-20 11:15',
      replyDeadline: '2026-10-27',
      status: 'REPLIED',
      reply: '86 份遗留单据附件已补齐，后续按季度开展常态化抽查并向审计部门反馈结果。',
      repliedAt: '2026-10-25 10:00',
      meetingNo: '第 8 届第 2 次董事会'
    },
    {
      id: 'INQ-05',
      no: 'INQ-2026-05',
      asker: '王建华',
      targetDept: '审计与风控部',
      question: '未闭环审计问题中，哪些属于重大风险事项？是否需要纳入下次董事会专题汇报？',
      submittedAt: '2026-12-21 15:30',
      replyDeadline: '2026-12-26',
      status: 'PENDING',
      reply: '',
      repliedAt: null,
      meetingNo: '第 8 届第 5 次董事会'
    },
    {
      id: 'INQ-06',
      no: 'INQ-2026-06',
      asker: '赵淑芬',
      targetDept: '供应链中心',
      question: '新增备选供应商引入进度如何？是否已完成资质与履约能力评估？',
      submittedAt: '2026-12-08 13:50',
      replyDeadline: '2026-12-12',
      status: 'REPLIED',
      reply: '已引入备选供应商 3 家，资质审核与小批量试供评估完成，后续纳入供应商分级管理。',
      repliedAt: '2026-12-11 17:10',
      meetingNo: '第 8 届临时董事会（采购专项）'
    },
    {
      id: 'INQ-07',
      no: 'INQ-2026-07',
      asker: '梁国栋',
      targetDept: '信息技术中心',
      question: '离岗账号回收是否已完成全量核对？超权限账号涉及哪些业务系统？',
      submittedAt: '2026-12-24 16:40',
      replyDeadline: '2027-01-17',
      status: 'PENDING',
      reply: '',
      repliedAt: null,
      meetingNo: '第 8 届第 6 次董事会（预备）'
    },
    {
      id: 'INQ-08',
      no: 'INQ-2026-08',
      asker: '张明轩',
      targetDept: '财务部',
      question: '内控缺陷整改涉及的费用列支事项，是否已与年度预算调整衔接？',
      submittedAt: '2026-11-28 10:05',
      replyDeadline: '2026-12-05',
      status: 'REPLIED',
      reply: '相关整改支出已在年度预算中统筹安排，未形成额外专项追加。',
      repliedAt: '2026-12-03 14:20',
      meetingNo: '第 8 届第 1 次董事会'
    }
  ];
}

function seedEvaluations(): BoardEvaluation[] {
  return [
    {
      id: 'EV-01',
      year: 2026,
      evaluator: '股东评价',
      overallScore: 88,
      level: 'GOOD',
      dimensions: [
        { key: '治理结构', score: 90, weight: 25 },
        { key: '决策质量', score: 86, weight: 25 },
        { key: '监督有效性', score: 87, weight: 25 },
        { key: '信息披露', score: 89, weight: 25 }
      ],
      conclusions: '董事会运作规范，审计监督与风险揭示较为充分；建议进一步提升决议事项跨部门跟踪闭环的及时性。',
      date: '2026-12-20'
    },
    {
      id: 'EV-02',
      year: 2026,
      evaluator: '董事会自评',
      overallScore: 86,
      level: 'GOOD',
      dimensions: [
        { key: '治理结构', score: 88, weight: 25 },
        { key: '决策质量', score: 85, weight: 25 },
        { key: '监督有效性', score: 84, weight: 25 },
        { key: '信息披露', score: 87, weight: 25 }
      ],
      conclusions: '议事程序完整，议题预审机制有效；需改进个别决议事项进度更新不及时、履职记录归集不完整的问题。',
      date: '2026-12-18'
    },
    {
      id: 'EV-03',
      year: 2026,
      evaluator: '独立董事评价',
      overallScore: 90,
      level: 'EXCELLENT',
      dimensions: [
        { key: '治理结构', score: 92, weight: 25 },
        { key: '决策质量', score: 89, weight: 25 },
        { key: '监督有效性', score: 91, weight: 25 },
        { key: '信息披露', score: 88, weight: 25 }
      ],
      conclusions: '独立董事履职保障充分，会前材料齐备；审计与风险委员会意见能够得到管理层重视与落实。',
      date: '2026-12-16'
    },
    {
      id: 'EV-04',
      year: 2025,
      evaluator: '股东评价',
      overallScore: 84,
      level: 'GOOD',
      dimensions: [
        { key: '治理结构', score: 86, weight: 25 },
        { key: '决策质量', score: 83, weight: 25 },
        { key: '监督有效性', score: 82, weight: 25 },
        { key: '信息披露', score: 85, weight: 25 }
      ],
      conclusions: '年度董事会运作平稳，内控监督机制逐步完善；采购与供应链领域合规控制需持续加强。',
      date: '2025-12-22'
    },
    {
      id: 'EV-05',
      year: 2025,
      evaluator: '董事会自评',
      overallScore: 82,
      level: 'GOOD',
      dimensions: [
        { key: '治理结构', score: 84, weight: 25 },
        { key: '决策质量', score: 81, weight: 25 },
        { key: '监督有效性', score: 80, weight: 25 },
        { key: '信息披露', score: 83, weight: 25 }
      ],
      conclusions: '议事与表决程序合规；决议跟踪台账与董事履职档案需进一步标准化。',
      date: '2025-12-19'
    },
    {
      id: 'EV-06',
      year: 2024,
      evaluator: '外部评价',
      overallScore: 79,
      level: 'FAIR',
      dimensions: [
        { key: '治理结构', score: 81, weight: 25 },
        { key: '决策质量', score: 78, weight: 25 },
        { key: '监督有效性', score: 77, weight: 25 },
        { key: '信息披露', score: 80, weight: 25 }
      ],
      conclusions: '董事会架构基本健全，专门委员会作用初步发挥；风险监督前置性与信息披露及时性有待提升。',
      date: '2024-12-25'
    },
    {
      id: 'EV-07',
      year: 2026,
      evaluator: '审计与风险委员会评价',
      overallScore: 85,
      level: 'GOOD',
      dimensions: [
        { key: '治理结构', score: 87, weight: 25 },
        { key: '决策质量', score: 84, weight: 25 },
        { key: '监督有效性', score: 86, weight: 25 },
        { key: '信息披露', score: 83, weight: 25 }
      ],
      conclusions: '委员会会议与董事会衔接顺畅，审计发现问题能够进入决议跟踪闭环；海外合规事项监督力度需加强。',
      date: '2026-12-15'
    }
  ];
}

export function resetBoardCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  state.packs = clone(seedPacks());
  state.meetings = clone(seedMeetings());
  state.preReviews = clone(seedPreReviews());
  state.resolutions = clone(seedResolutions());
  state.opinions = clone(seedOpinions());
  state.directors = clone(seedDirectors());
  state.inquiries = clone(seedInquiries());
  state.evaluations = clone(seedEvaluations());
}

resetBoardCoreDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 8): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 8);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 审计包 ----------------

export function packPage(params: {
  status?: PackStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditPack> {
  let list = [...state.packs];
  if (params.status) list = list.filter(p => p.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(p => kw(p.title).includes(text) || kw(p.no).includes(text) || kw(p.scope).includes(text));
  list.sort((a, b) => b.meetingDate.localeCompare(a.meetingDate));
  return paginate(list, params.pageNum, params.pageSize);
}

export function packDetail(id: string): AuditPack {
  const p = state.packs.find(x => x.id === id);
  if (!p) throw new Error('AUD-BOARD-404 审计包不存在');
  return { ...p, materials: [...p.materials] };
}

export function packCreate(cmd: { title: string; meetingDate: string; scope: string; summary: string }): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-BOARD-400 审计包名称不能为空');
  const id = `PACK-${String(state.packs.length + 1).padStart(2, '0')}`;
  const no = `BP-2026-${String(state.packs.length + 1).padStart(2, '0')}`;
  const ts = nowText();
  state.packs.unshift({
    id,
    no,
    title,
    meetingDate: cmd.meetingDate || dayjs().add(14, 'day').format('YYYY-MM-DD'),
    status: 'DRAFT',
    scope: cmd.scope || '集团本部及二级单位',
    materials: [
      { kind: '审计报告', title: '审计报告（待编制）', ready: false, updatedAt: ts },
      { kind: '问题清单', title: '问题清单（待整理）', ready: false, updatedAt: ts },
      { kind: '整改情况', title: '整改情况说明（待补充）', ready: false, updatedAt: ts },
      { kind: '风险提示', title: '风险提示材料（待编制）', ready: false, updatedAt: ts }
    ],
    summary: cmd.summary || '',
    createdAt: todayText(),
    submittedAt: null
  });
  return id;
}

/** 切换审计包材料就绪状态（演示态留痕，供详情抽屉勾选后再提交） */
export function packMaterialToggle(id: string, materialIndex: number): AuditPack {
  const p = state.packs.find(x => x.id === id);
  if (!p) throw new Error('AUD-BOARD-404 审计包不存在');
  const m = p.materials[materialIndex];
  if (!m) throw new Error('AUD-BOARD-404 材料不存在');
  if (p.status === 'SUBMITTED') throw new Error('AUD-BOARD-409 审计包已提交，材料不可变更');
  m.ready = !m.ready;
  m.updatedAt = nowText();
  return p;
}

export function packSubmit(id: string): void {
  const p = state.packs.find(x => x.id === id);
  if (!p) throw new Error('AUD-BOARD-404 审计包不存在');
  if (p.status === 'SUBMITTED') throw new Error('AUD-BOARD-409 审计包已提交，不可重复操作');
  const missing = p.materials.filter(m => !m.ready);
  if (missing.length) throw new Error(`AUD-BOARD-409 尚有 ${missing.length} 份材料未就绪，不能提交`);
  p.status = 'SUBMITTED';
  p.submittedAt = nowText();
}

// ---------------- 董事会会议 ----------------

export function meetingPage(params: {
  year?: number | null;
  status?: MeetingStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<BoardMeeting> {
  let list = [...state.meetings];
  if (params.year) list = list.filter(m => Number(m.date.slice(0, 4)) === Number(params.year));
  if (params.status) list = list.filter(m => m.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(
      m => kw(m.no).includes(text) || kw(m.place).includes(text) || m.topics.some(t => kw(t.title).includes(text))
    );
  list.sort((a, b) => b.date.localeCompare(a.date));
  return paginate(list, params.pageNum, params.pageSize);
}

export function meetingDetail(id: string): BoardMeeting {
  const m = state.meetings.find(x => x.id === id);
  if (!m) throw new Error('AUD-BOARD-404 会议不存在');
  return { ...m, attendees: [...m.attendees], topics: [...m.topics] };
}

export function meetingCreate(cmd: {
  no: string;
  date: string;
  place: string;
  form: string;
  organizer: string;
  minutes: string;
}): string {
  const no = (cmd.no || '').trim();
  if (!no) throw new Error('AUD-BOARD-400 会议届次不能为空');
  if (!cmd.date) throw new Error('AUD-BOARD-400 会议日期不能为空');
  const id = `MT-${String(state.meetings.length + 1).padStart(2, '0')}`;
  state.meetings.unshift({
    id,
    no,
    date: cmd.date,
    place: cmd.place || '集团总部会议室',
    form: cmd.form || '现场会议',
    status: 'UPCOMING',
    organizer: cmd.organizer || '证券事务部',
    attendees: [],
    topics: [],
    minutes: cmd.minutes || '',
    createdAt: todayText()
  });
  return id;
}

// ---------------- 会前预审 ----------------

export function preReviewPage(params: {
  status?: PreReviewStatus | null;
  opinion?: PreReviewOpinion | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PreReviewTask> {
  let list = [...state.preReviews];
  if (params.status) list = list.filter(r => r.status === params.status);
  if (params.opinion) list = list.filter(r => r.opinion === params.opinion);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(r => kw(r.topic).includes(text) || kw(r.dept).includes(text) || kw(r.reviewer).includes(text));
  return paginate(list, params.pageNum, params.pageSize);
}

export function preReviewDetail(id: string): PreReviewTask {
  const r = state.preReviews.find(x => x.id === id);
  if (!r) throw new Error('AUD-BOARD-404 预审任务不存在');
  return { ...r, conditions: [...r.conditions] };
}

export function preReviewReview(
  id: string,
  cmd: { opinion: PreReviewOpinion; comment: string; conditions: string[] }
): void {
  const r = state.preReviews.find(x => x.id === id);
  if (!r) throw new Error('AUD-BOARD-404 预审任务不存在');
  if (r.status === 'DONE') throw new Error('AUD-BOARD-409 该议题已预审，不可重复操作');
  if (!cmd.comment.trim()) throw new Error('AUD-BOARD-400 预审意见不能为空');
  if (cmd.opinion === 'CONDITIONAL' && !cmd.conditions.length)
    throw new Error('AUD-BOARD-400 附条件预审须列出具体条件');
  r.opinion = cmd.opinion;
  r.comment = cmd.comment.trim();
  r.conditions = [...cmd.conditions];
  r.status = 'DONE';
}

// ---------------- 决议跟踪 ----------------

export function resolutionPage(params: {
  status?: ResolutionStatus | null;
  ownerDept?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Resolution> {
  let list = [...state.resolutions];
  if (params.status) list = list.filter(r => r.status === params.status);
  if (params.ownerDept) list = list.filter(r => r.ownerDept === params.ownerDept);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(r => kw(r.matter).includes(text) || kw(r.no).includes(text) || kw(r.ownerDept).includes(text));
  list.sort((a, b) => a.status.localeCompare(b.status) || b.deadline.localeCompare(a.deadline));
  return paginate(list, params.pageNum, params.pageSize);
}

export function resolutionDetail(id: string): Resolution {
  const r = state.resolutions.find(x => x.id === id);
  if (!r) throw new Error('AUD-BOARD-404 决议不存在');
  return { ...r, updates: [...r.updates] };
}

export function resolutionUpdateProgress(id: string, cmd: { progress: number; note: string }): void {
  const r = state.resolutions.find(x => x.id === id);
  if (!r) throw new Error('AUD-BOARD-404 决议不存在');
  if (r.status === 'DONE') throw new Error('AUD-BOARD-409 已完成决议不可再更新进度');
  const progress = Math.max(0, Math.min(100, Number(cmd.progress) || 0));
  r.progress = progress;
  r.updates.push({ date: todayText(), note: cmd.note || '进度更新', progress });
  if (progress >= 100) r.status = 'DONE';
  else if (r.status !== 'OVERDUE') r.status = 'DOING';
}

// ---------------- 审计意见 ----------------

export function opinionPage(params: {
  opinionType?: OpinionType | null;
  status?: OpinionStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditOpinion> {
  let list = [...state.opinions];
  if (params.opinionType) list = list.filter(o => o.opinionType === params.opinionType);
  if (params.status) list = list.filter(o => o.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(o => kw(o.subject).includes(text) || kw(o.no).includes(text) || kw(o.issuer).includes(text));
  list.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  return paginate(list, params.pageNum, params.pageSize);
}

export function opinionDetail(id: string): AuditOpinion {
  const o = state.opinions.find(x => x.id === id);
  if (!o) throw new Error('AUD-BOARD-404 审计意见不存在');
  return { ...o, attachments: [...o.attachments] };
}

export function opinionCreate(cmd: {
  subject: string;
  itemType: string;
  opinionType: OpinionType;
  issuer: string;
  implementation: string;
}): string {
  const subject = (cmd.subject || '').trim();
  if (!subject) throw new Error('AUD-BOARD-400 意见事项不能为空');
  const id = `OP-${String(state.opinions.length + 1).padStart(2, '0')}`;
  const no = `OP-2026-${String(state.opinions.length + 1).padStart(2, '0')}`;
  state.opinions.unshift({
    id,
    no,
    subject,
    itemType: cmd.itemType || '专项审计',
    opinionType: cmd.opinionType,
    issuer: cmd.issuer || '董事会',
    issuedAt: todayText(),
    implementation: cmd.implementation || '',
    status: 'ISSUED',
    attachments: []
  });
  return id;
}

export function opinionConfirmImplement(id: string): void {
  const o = state.opinions.find(x => x.id === id);
  if (!o) throw new Error('AUD-BOARD-404 审计意见不存在');
  if (o.status === 'CLOSED') throw new Error('AUD-BOARD-409 意见已闭环，不可重复确认');
  o.status = o.status === 'IMPL' ? 'CLOSED' : 'IMPL';
}

// ---------------- 董事履职 ----------------

export function directorList(): DirectorDuty[] {
  return [...state.directors];
}

export function dutyRecordPage(params: {
  year?: number | null;
  directorId?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<DutyRecord & { directorId: string; directorName: string; role: string }> {
  let rows: Array<DutyRecord & { directorId: string; directorName: string; role: string }> = [];
  state.directors.forEach(d => {
    d.records.forEach(r => {
      rows.push({ ...r, directorId: d.id, directorName: d.name, role: d.role });
    });
  });
  let filtered = rows;
  if (params.year) filtered = filtered.filter(r => r.year === Number(params.year));
  if (params.directorId) {
    const d = state.directors.find(x => x.id === params.directorId);
    if (d) filtered = filtered.filter(r => r.directorName === d.name);
  }
  rows = filtered;
  rows.sort((a, b) => b.year - a.year);
  return paginate(rows, params.pageNum, params.pageSize);
}

export function directorDetail(id: string): DirectorDuty {
  const d = state.directors.find(x => x.id === id);
  if (!d) throw new Error('AUD-BOARD-404 董事记录不存在');
  return { ...d, records: [...d.records] };
}

// ---------------- 质询与问询 ----------------

export function inquiryPage(params: {
  status?: InquiryStatus | null;
  targetDept?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<BoardInquiry> {
  let list = [...state.inquiries];
  if (params.status) list = list.filter(i => i.status === params.status);
  if (params.targetDept) list = list.filter(i => i.targetDept === params.targetDept);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(i => kw(i.question).includes(text) || kw(i.no).includes(text) || kw(i.asker).includes(text));
  list.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  return paginate(list, params.pageNum, params.pageSize);
}

export function inquiryDetail(id: string): BoardInquiry {
  const i = state.inquiries.find(x => x.id === id);
  if (!i) throw new Error('AUD-BOARD-404 问询件不存在');
  return { ...i };
}

export function inquiryCreate(cmd: {
  asker: string;
  targetDept: string;
  question: string;
  replyDeadline: string;
}): string {
  const question = (cmd.question || '').trim();
  if (!question) throw new Error('AUD-BOARD-400 问询问题不能为空');
  const id = `INQ-${String(state.inquiries.length + 1).padStart(2, '0')}`;
  const no = `INQ-2026-${String(state.inquiries.length + 1).padStart(2, '0')}`;
  state.inquiries.unshift({
    id,
    no,
    asker: cmd.asker || '未署名董事',
    targetDept: cmd.targetDept || '未登记部门',
    question,
    submittedAt: nowText(),
    replyDeadline: cmd.replyDeadline || dayjs().add(15, 'day').format('YYYY-MM-DD'),
    status: 'PENDING',
    reply: '',
    repliedAt: null,
    meetingNo: '第 8 届第 5 次董事会'
  });
  return id;
}

export function inquiryReply(id: string, cmd: { reply: string }): void {
  const i = state.inquiries.find(x => x.id === id);
  if (!i) throw new Error('AUD-BOARD-404 问询件不存在');
  if (i.status === 'REPLIED') throw new Error('AUD-BOARD-409 已答复问询不可重复提交');
  const reply = (cmd.reply || '').trim();
  if (!reply) throw new Error('AUD-BOARD-400 答复内容不能为空');
  i.reply = reply;
  i.repliedAt = nowText();
  i.status = 'REPLIED';
}

export function inquiryUrge(id: string): void {
  const i = state.inquiries.find(x => x.id === id);
  if (!i) throw new Error('AUD-BOARD-404 问询件不存在');
  if (i.status === 'REPLIED') throw new Error('AUD-BOARD-409 已答复问询无需催办');
  i.status = 'URGENT';
}

// ---------------- 董事会评价 ----------------

export function evaluationPage(params: {
  year?: number | null;
  evaluator?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<BoardEvaluation> {
  let list = [...state.evaluations];
  if (params.year) list = list.filter(e => e.year === Number(params.year));
  if (params.evaluator) list = list.filter(e => e.evaluator === params.evaluator);
  const text = kw(params.keyword);
  if (text) list = list.filter(e => kw(e.evaluator).includes(text) || e.conclusions.includes(text));
  list.sort((a, b) => b.year - a.year);
  return paginate(list, params.pageNum, params.pageSize);
}

export function evaluationDetail(id: string): BoardEvaluation {
  const e = state.evaluations.find(x => x.id === id);
  if (!e) throw new Error('AUD-BOARD-404 评价记录不存在');
  return { ...e, dimensions: [...e.dimensions] };
}

export function evaluationCreate(cmd: {
  year: number;
  evaluator: string;
  conclusions: string;
  dimensions: EvalDimension[];
}): string {
  const evaluator = (cmd.evaluator || '').trim();
  if (!evaluator) throw new Error('AUD-BOARD-400 评价主体不能为空');
  if (!cmd.dimensions.length) throw new Error('AUD-BOARD-400 评价维度不能为空');
  const overall = Math.round(
    cmd.dimensions.reduce((s, d) => s + d.score * d.weight, 0) / cmd.dimensions.reduce((s, d) => s + d.weight, 0)
  );
  let level: EvaluationLevel = 'POOR';
  if (overall >= 90) level = 'EXCELLENT';
  else if (overall >= 80) level = 'GOOD';
  else if (overall >= 70) level = 'FAIR';
  const id = `EV-${String(state.evaluations.length + 1).padStart(2, '0')}`;
  state.evaluations.unshift({
    id,
    year: Number(cmd.year) || 2026,
    evaluator,
    overallScore: overall,
    level,
    dimensions: [...cmd.dimensions],
    conclusions: cmd.conclusions || '',
    date: todayText()
  });
  return id;
}

// ================= 20261227 C06 深度补齐：子表 / 履职 / 评价维护（演示内存态，刷新复位） =================

function findPackOrThrow(id: string): AuditPack {
  const row = state.packs.find(x => x.id === id);
  if (!row) throw new Error('AUD-BOARD-404 审计包不存在');
  return row;
}

function findMeetingOrThrow(id: string): BoardMeeting {
  const row = state.meetings.find(x => x.id === id);
  if (!row) throw new Error('AUD-BOARD-404 会议不存在');
  return row;
}

function findOpinionOrThrow(id: string): AuditOpinion {
  const row = state.opinions.find(x => x.id === id);
  if (!row) throw new Error('AUD-BOARD-404 审计意见不存在');
  return row;
}

function findDirectorOrThrow(id: string): DirectorDuty {
  const row = state.directors.find(x => x.id === id);
  if (!row) throw new Error('AUD-BOARD-404 董事不存在');
  return row;
}

function recalcDirector(d: DirectorDuty): void {
  d.meetingsAttended = d.records.reduce((s, r) => s + (Number(r.attended) || 0), 0);
  d.meetingsTotal = d.records.reduce((s, r) => s + (Number(r.total) || 0), 0);
  d.opinionCount = d.records.reduce((s, r) => s + (Number(r.opinions) || 0), 0);
}

/** 审计包材料：新增 / 编辑（index=null 为新增） */
export function packMaterialSave(
  packId: string,
  index: number | null,
  cmd: { kind: string; title: string; ready: boolean }
): void {
  const pack = findPackOrThrow(packId);
  const title = cmd.title.trim();
  if (!title) throw new Error('AUD-BOARD-400 材料名称不能为空');
  const row: PackMaterial = {
    kind: cmd.kind.trim() || '其他材料',
    title,
    ready: Boolean(cmd.ready),
    updatedAt: nowText()
  };
  if (index === null || index < 0 || index >= pack.materials.length) pack.materials.push(row);
  else pack.materials[index] = { ...row, updatedAt: pack.materials[index].updatedAt };
}

export function packMaterialRemove(packId: string, index: number): void {
  const pack = findPackOrThrow(packId);
  if (index < 0 || index >= pack.materials.length) throw new Error('AUD-BOARD-404 材料不存在');
  pack.materials.splice(index, 1);
}

/** 会议议题：新增 / 编辑 / 删除 */
export function meetingTopicSave(
  meetingId: string,
  index: number | null,
  cmd: { title: string; proposer: string; dept: string; result: string }
): void {
  const meeting = findMeetingOrThrow(meetingId);
  if (!cmd.title.trim()) throw new Error('AUD-BOARD-400 议题名称不能为空');
  const row: MeetingTopic = {
    title: cmd.title.trim(),
    proposer: cmd.proposer.trim(),
    dept: cmd.dept.trim(),
    result: cmd.result.trim() || '待审议'
  };
  if (index === null || index < 0 || index >= meeting.topics.length) meeting.topics.push(row);
  else meeting.topics[index] = row;
}

export function meetingTopicRemove(meetingId: string, index: number): void {
  const meeting = findMeetingOrThrow(meetingId);
  if (index < 0 || index >= meeting.topics.length) throw new Error('AUD-BOARD-404 议题不存在');
  meeting.topics.splice(index, 1);
}

/** 审计意见附件：新增 / 编辑 / 删除（字符串清单） */
export function opinionAttachmentSave(opinionId: string, index: number | null, value: string): void {
  const opinion = findOpinionOrThrow(opinionId);
  const v = value.trim();
  if (!v) throw new Error('AUD-BOARD-400 附件名称不能为空');
  if (index === null || index < 0 || index >= opinion.attachments.length) opinion.attachments.push(v);
  else opinion.attachments[index] = v;
}

export function opinionAttachmentRemove(opinionId: string, index: number): void {
  const opinion = findOpinionOrThrow(opinionId);
  if (index < 0 || index >= opinion.attachments.length) throw new Error('AUD-BOARD-404 附件不存在');
  opinion.attachments.splice(index, 1);
}

/** 董事档案：新增 / 编辑 */
export function directorSave(cmd: {
  id?: string;
  name: string;
  role: string;
  term: string;
  evalScore: number;
  evalLevel: string;
  summary: string;
}): string {
  const name = cmd.name.trim();
  if (!name) throw new Error('AUD-BOARD-400 董事姓名不能为空');
  if (cmd.id) {
    const d = findDirectorOrThrow(cmd.id);
    d.name = name;
    d.role = cmd.role.trim();
    d.term = cmd.term.trim();
    d.evalScore = Number(cmd.evalScore) || 0;
    d.evalLevel = cmd.evalLevel;
    d.summary = cmd.summary.trim();
    return d.id;
  }
  const id = `DIR-${String(state.directors.length + 1).padStart(2, '0')}-${Date.now().toString(36).slice(-4)}`;
  state.directors.push({
    id,
    name,
    role: cmd.role.trim() || '董事',
    term: cmd.term.trim(),
    meetingsAttended: 0,
    meetingsTotal: 0,
    opinionCount: 0,
    evalScore: Number(cmd.evalScore) || 0,
    evalLevel: cmd.evalLevel || '良好',
    summary: cmd.summary.trim(),
    records: []
  });
  return id;
}

export function directorRemove(id: string): void {
  const idx = state.directors.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-BOARD-404 董事不存在');
  state.directors.splice(idx, 1);
}

/** 董事年度履职记录：新增 / 编辑 / 删除，删除后汇总指标随明细重算 */
export function dutyRecordSave(directorId: string, index: number | null, cmd: DutyRecord): void {
  const d = findDirectorOrThrow(directorId);
  const year = Number(cmd.year);
  if (!year || year < 2000 || year > 2100) throw new Error('AUD-BOARD-400 年度不合法');
  if (Number(cmd.total) < 0 || Number(cmd.attended) < 0 || Number(cmd.opinions) < 0) {
    throw new Error('AUD-BOARD-400 次数不能为负');
  }
  if (Number(cmd.attended) > Number(cmd.total)) throw new Error('AUD-BOARD-400 参会次数不能大于应参会次数');
  const row: DutyRecord = {
    year,
    attended: Number(cmd.attended) || 0,
    total: Number(cmd.total) || 0,
    opinions: Number(cmd.opinions) || 0,
    remark: cmd.remark.trim()
  };
  if (index === null || index < 0 || index >= d.records.length) d.records.push(row);
  else d.records[index] = row;
  d.records.sort((a, b) => b.year - a.year);
  recalcDirector(d);
}

export function dutyRecordRemove(directorId: string, index: number): void {
  const d = findDirectorOrThrow(directorId);
  if (index < 0 || index >= d.records.length) throw new Error('AUD-BOARD-404 履职记录不存在');
  d.records.splice(index, 1);
  recalcDirector(d);
}

/** 董事会评价：编辑（重算综合分与等级）/ 删除 */
export function evaluationUpdate(
  id: string,
  cmd: { year: number; evaluator: string; conclusions: string; dimensions: EvalDimension[] }
): void {
  const e = state.evaluations.find(x => x.id === id);
  if (!e) throw new Error('AUD-BOARD-404 评价记录不存在');
  if (!cmd.evaluator.trim()) throw new Error('AUD-BOARD-400 评价主体不能为空');
  const totalWeight = cmd.dimensions.reduce((s, d) => s + d.weight, 0);
  const overall = totalWeight
    ? Math.round(cmd.dimensions.reduce((s, d) => s + d.score * d.weight, 0) / totalWeight)
    : 0;
  let level: EvaluationLevel = 'POOR';
  if (overall >= 90) level = 'EXCELLENT';
  else if (overall >= 80) level = 'GOOD';
  else if (overall >= 70) level = 'FAIR';
  e.year = Number(cmd.year) || e.year;
  e.evaluator = cmd.evaluator.trim();
  e.conclusions = cmd.conclusions;
  e.dimensions = [...cmd.dimensions];
  e.overallScore = overall;
  e.level = level;
}

export function evaluationRemove(id: string): void {
  const idx = state.evaluations.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-BOARD-404 评价记录不存在');
  state.evaluations.splice(idx, 1);
}
