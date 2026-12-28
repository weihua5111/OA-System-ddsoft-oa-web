/**
 * 20261225-chenweihua：W24 监管科技演示内存库（reactive，模块级单例）。
 * 覆盖：监管资讯、监管报送、监管问询、处罚案例库、合规沙盘模拟（场景 + 模拟记录）、证照与资质
 * 共 6 类实体。演示态已读 / 填报 / 提交报送 / 提交答复 / 案例录入 / 沙盘决策 / 续期等操作实时改写
 * 本内存库，resetRegCoreDemo() 复位；返回形状与后台接口一致。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type NewsImportance = 'HIGH' | 'MEDIUM' | 'LOW';

export interface RegNews {
  id: string;
  no: string;
  title: string;
  agency: string;
  domain: string;
  publishDate: string;
  importance: NewsImportance;
  read: boolean;
  summary: string;
  highlights: string[];
  impactAnalysis: string;
  relatedPolicies: string[];
}

export type ReportStatus = 'DRAFT' | 'FILLED' | 'SUBMITTED' | 'RETURNED';

export interface ReportAuditRecord {
  time: string;
  actor: string;
  action: string;
  note: string;
}

export interface RegReport {
  id: string;
  no: string;
  name: string;
  agency: string;
  reportType: string;
  owner: string;
  deadline: string;
  status: ReportStatus;
  content: string;
  auditRecords: ReportAuditRecord[];
  createdAt: string;
}

export type InquiryRegStatus = 'PENDING' | 'DRAFT' | 'SUBMITTED';

export interface RegInquiry {
  id: string;
  no: string;
  agency: string;
  matter: string;
  receivedAt: string;
  replyDeadline: string;
  status: InquiryRegStatus;
  questions: string[];
  draftReply: string;
  repliedAt: string | null;
  relatedReport: string;
}

export type PenaltyType = 'FINE' | 'CONFISCATE' | 'WARNING' | 'RECTIFY' | 'BAN';

export interface RegPenalty {
  id: string;
  caseName: string;
  agency: string;
  target: string;
  penaltyType: PenaltyType;
  fineWan: number;
  year: number;
  violation: string;
  basis: string;
  result: string;
  lesson: string;
  tags: string[];
}

export interface ScenarioOption {
  key: string;
  text: string;
  correct: boolean;
  score: number;
  feedback: string;
}

export interface SimulationScenario {
  id: string;
  title: string;
  description: string;
  riskTags: string[];
  options: ScenarioOption[];
}

export interface SimulationRecord {
  id: string;
  participant: string;
  scenarioId: string;
  scenarioTitle: string;
  score: number;
  result: string;
  time: string;
}

export type CertStatus = 'VALID' | 'EXPIRING' | 'EXPIRED';

export interface RegCert {
  id: string;
  name: string;
  no: string;
  holder: string;
  issuer: string;
  category: string;
  validUntil: string;
  issuedAt: string;
  status: CertStatus;
  remark: string;
}

// ---------------- 枚举映射 ----------------

export const NEWS_IMPORTANCE_MAP: Record<NewsImportance, string> = {
  HIGH: '重要',
  MEDIUM: '一般',
  LOW: '参考'
};

export const NEWS_IMPORTANCE_OPTIONS = [
  { label: '重要', value: 'HIGH' },
  { label: '一般', value: 'MEDIUM' },
  { label: '参考', value: 'LOW' }
];

export const REPORT_STATUS_MAP: Record<ReportStatus, string> = {
  DRAFT: '待填报',
  FILLED: '已填报',
  SUBMITTED: '已报送',
  RETURNED: '已退回'
};

export const REPORT_STATUS_OPTIONS = [
  { label: '待填报', value: 'DRAFT' },
  { label: '已填报', value: 'FILLED' },
  { label: '已报送', value: 'SUBMITTED' },
  { label: '已退回', value: 'RETURNED' }
];

export const REG_INQUIRY_STATUS_MAP: Record<InquiryRegStatus, string> = {
  PENDING: '待答复',
  DRAFT: '答复中',
  SUBMITTED: '已答复'
};

export const PENALTY_TYPE_MAP: Record<PenaltyType, string> = {
  FINE: '罚款',
  CONFISCATE: '没收违法所得',
  WARNING: '警示函',
  RECTIFY: '责令整改',
  BAN: '市场禁入'
};

export const CERT_STATUS_MAP: Record<CertStatus, string> = {
  VALID: '有效',
  EXPIRING: '临期',
  EXPIRED: '过期'
};

export const CERT_STATUS_OPTIONS = [
  { label: '有效', value: 'VALID' },
  { label: '临期', value: 'EXPIRING' },
  { label: '过期', value: 'EXPIRED' }
];

// ---------------- 内存状态 ----------------

// 20261227-C02：导出内存态，供合规/监管分区深度补齐（编辑/删除/轨迹）在演示态直接维护，不改既有 ID 与种子。
export const state = reactive({
  news: [] as RegNews[],
  reports: [] as RegReport[],
  inquiries: [] as RegInquiry[],
  penalties: [] as RegPenalty[],
  scenarios: [] as SimulationScenario[],
  records: [] as SimulationRecord[],
  certs: [] as RegCert[]
});

// ---------------- 播种 / 复位 ----------------

function seedNews(): RegNews[] {
  return [
    {
      id: 'NEWS-01',
      no: 'NEWS-2026-021',
      title: '国务院国资委部署中央企业合规管理与风险防控工作要求',
      agency: '国务院国资委',
      domain: '国资监管',
      publishDate: '2026-12-20',
      importance: 'HIGH',
      read: false,
      summary:
        '国资委就央企合规管理体系建设、重点领域风险防控和问题整改闭环提出新的工作要求，强调董事会与专门委员会监督职责。',
      highlights: ['强化董事会合规监督职责', '重点领域风险隐患排查', '整改闭环与问责衔接'],
      impactAnalysis:
        '需对照本集团合规管理体系逐项自查，补充董事会及审计与风险委员会履职记录，重点完善采购、投资与海外业务领域控制。',
      relatedPolicies: ['中央企业合规管理办法', '内部控制体系建设规范']
    },
    {
      id: 'NEWS-02',
      no: 'NEWS-2026-020',
      title: '证监会就上市公司信息披露一致性与关联交易监管作出安排',
      agency: '中国证监会',
      domain: '信息披露',
      publishDate: '2026-12-16',
      importance: 'HIGH',
      read: false,
      summary: '证监会要求上市公司提升定期报告与临时公告信息披露的一致性，规范关联交易审议程序与披露口径。',
      highlights: ['定期报告与临时公告口径一致', '关联交易审议程序留痕', '重大事项及时披露'],
      impactAnalysis: '证券事务部需复核关联交易台账与披露底稿，确保董事会审议、关联交易披露与财务口径一致。',
      relatedPolicies: ['上市公司信息披露管理办法', '关联交易披露指引']
    },
    {
      id: 'NEWS-03',
      no: 'NEWS-2026-019',
      title: '上交所发布年度定期报告审计与内控评价披露指引',
      agency: '上交所',
      domain: '年报披露',
      publishDate: '2026-12-12',
      importance: 'MEDIUM',
      read: true,
      summary: '指引明确年度报告中内部控制评价、审计意见与关键审计事项的披露要求，强调缺陷认定与整改披露的完整性。',
      highlights: ['内控缺陷分级披露', '审计意见类型说明', '整改情况披露口径'],
      impactAnalysis: '审计与风控部需提前准备内控评价底稿，与年报审计机构沟通缺陷认定与整改披露口径。',
      relatedPolicies: ['年度报告内容与格式准则', '企业内部控制评价指引']
    },
    {
      id: 'NEWS-04',
      no: 'NEWS-2026-018',
      title: '市场监管总局推进反垄断与经营者合规竞争提醒',
      agency: '国家市场监督管理总局',
      domain: '反垄断',
      publishDate: '2026-12-08',
      importance: 'MEDIUM',
      read: true,
      summary: '市场监管总局就经营者集中、市场竞争行为合规发出提醒，要求企业完善反垄断合规审查流程。',
      highlights: ['经营者集中申报口径', '竞争行为合规审查', '垄断风险自查'],
      impactAnalysis: '法务合规部需在重大合同与并购投资流程中嵌入反垄断合规审查环节，留存审查记录。',
      relatedPolicies: ['反垄断法', '经营者集中申报标准规定']
    },
    {
      id: 'NEWS-05',
      no: 'NEWS-2026-017',
      title: '财政部发布企业财务报告内部控制最新问答口径',
      agency: '财政部',
      domain: '财务内控',
      publishDate: '2026-11-28',
      importance: 'MEDIUM',
      read: true,
      summary: '问答就财务报告内部控制关键控制点、职责分离与信息系统权限等口径作出进一步明确。',
      highlights: ['财务关键控制点认定', '录入与复核职责分离', '系统权限定期复核'],
      impactAnalysis: '财务部与信息技术中心需复核财务系统权限矩阵，确保录入、复核与审批岗位分离。',
      relatedPolicies: ['企业内部控制基本规范', '财务报告内部控制指引']
    },
    {
      id: 'NEWS-06',
      no: 'NEWS-2026-016',
      title: '审计署通报国有企业投资项目审计发现的典型问题',
      agency: '审计署',
      domain: '投资审计',
      publishDate: '2026-11-20',
      importance: 'HIGH',
      read: false,
      summary:
        '审计署通报部分国有企业在重大投资决策、工程变更签证与资金支付环节存在的典型问题，提示加强全过程审计监督。',
      highlights: ['重大投资决策留痕', '变更签证过程管控', '资金支付合规性'],
      impactAnalysis: '工程管理部与审计部门应对照典型问题排查在建项目，完善决策、签证与支付环节控制留痕。',
      relatedPolicies: ['国有企业投资监督管理办法', '工程建设项目审计规范']
    },
    {
      id: 'NEWS-07',
      no: 'NEWS-2026-015',
      title: '深交所完善投资者关系与自愿性信息披露合规提示',
      agency: '深交所',
      domain: '信息披露',
      publishDate: '2026-11-15',
      importance: 'LOW',
      read: true,
      summary: '就自愿性信息披露口径、投资者沟通记录管理发布合规提示，强调披露内容真实、准确、完整。',
      highlights: ['自愿披露口径一致', '投资者沟通留痕', '内幕信息知情人管理'],
      impactAnalysis: '证券事务部可据此规范投资者交流活动记录，与内幕信息知情人登记台账衔接。',
      relatedPolicies: ['投资者关系管理指引']
    },
    {
      id: 'NEWS-08',
      no: 'NEWS-2026-014',
      title: '行业主管部门发布境外业务合规风险提示清单',
      agency: '行业主管部门',
      domain: '境外合规',
      publishDate: '2026-11-06',
      importance: 'MEDIUM',
      read: true,
      summary: '清单梳理境外经营常见合规风险点，涵盖当地税务、用工、数据合规与代理安排等方面。',
      highlights: ['境外税务合规', '当地用工合规', '跨境数据合规', '代理安排边界'],
      impactAnalysis: '海外业务部需对照清单完善境外子公司合规台账，法务合规部复核代理与授权安排。',
      relatedPolicies: ['境外投资合规管理指引']
    },
    {
      id: 'NEWS-09',
      no: 'NEWS-2026-013',
      title: '国资委强调央企数据安全与信息系统权限治理',
      agency: '国务院国资委',
      domain: '数据安全',
      publishDate: '2026-10-28',
      importance: 'HIGH',
      read: false,
      summary: '要求中央企业加强数据分类分级、账号权限生命周期管理与离岗账号回收，防范越权访问与数据泄露风险。',
      highlights: ['数据分类分级', '账号权限生命周期', '离岗账号及时回收'],
      impactAnalysis: '信息技术中心需牵头开展账号权限全量核对，建立离岗账号回收与权限定期复核机制。',
      relatedPolicies: ['数据安全管理办法', '网络安全等级保护要求']
    }
  ];
}

function seedReports(): RegReport[] {
  return [
    {
      id: 'RPT-01',
      no: 'RPT-2026-018',
      name: '2026 年度内部控制评价报告',
      agency: '国务院国资委',
      reportType: '定期报送',
      owner: '审计与风控部',
      deadline: '2027-01-31',
      status: 'FILLED',
      content: '已完成内控缺陷分级汇总与整改进展填报，覆盖总部本部及主要二级单位，待负责人复核后报送。',
      auditRecords: [
        { time: '2026-12-18 10:20', actor: '陈志远', action: '填报', note: '内控评价初稿已填报' },
        { time: '2026-12-23 15:40', actor: '张明轩', action: '复核', note: '缺陷分级口径复核通过' }
      ],
      createdAt: '2026-12-10'
    },
    {
      id: 'RPT-02',
      no: 'RPT-2026-017',
      name: '季度重大风险与合规事项报送',
      agency: '国务院国资委',
      reportType: '定期报送',
      owner: '审计与风控部',
      deadline: '2027-01-15',
      status: 'DRAFT',
      content: '三季度风险事项已归集，重点风险指标与整改状态待补充填报。',
      auditRecords: [],
      createdAt: '2026-12-22'
    },
    {
      id: 'RPT-03',
      no: 'RPT-2026-016',
      name: '年度关联交易情况专项报送',
      agency: '中国证监会',
      reportType: '专项报送',
      owner: '证券事务部',
      deadline: '2027-02-28',
      status: 'DRAFT',
      content: '关联方清单与交易台账核对中，审议程序与披露底稿待整理。',
      auditRecords: [],
      createdAt: '2026-12-20'
    },
    {
      id: 'RPT-04',
      no: 'RPT-2026-015',
      name: '境外子公司合规情况专项报告',
      agency: '行业主管部门',
      reportType: '专项报送',
      owner: '法务合规部',
      deadline: '2026-12-31',
      status: 'RETURNED',
      content: '退回原因：境外代理费用与当地法律顾问意见附件不全，需补充后重新报送。',
      auditRecords: [
        { time: '2026-12-12 09:30', actor: '周建国', action: '填报', note: '专项报告初稿已提交' },
        {
          time: '2026-12-19 17:00',
          actor: '行业主管部门',
          action: '退回',
          note: '附件不全，需补充代理安排说明与法律意见'
        }
      ],
      createdAt: '2026-12-05'
    },
    {
      id: 'RPT-05',
      no: 'RPT-2026-014',
      name: '年度审计工作总结与下年度计划报送',
      agency: '国务院国资委',
      reportType: '定期报送',
      owner: '审计与风控部',
      deadline: '2026-12-25',
      status: 'SUBMITTED',
      content: '已按要求报送年度审计项目完成情况、问题整改闭环与下一年度审计计划。',
      auditRecords: [
        { time: '2026-12-20 11:00', actor: '陈志远', action: '填报', note: '总结与计划材料齐备' },
        { time: '2026-12-24 10:15', actor: '审计与风控部负责人', action: '报送', note: '已提交监管端口' }
      ],
      createdAt: '2026-12-08'
    },
    {
      id: 'RPT-06',
      no: 'RPT-2026-013',
      name: '重大投资项目后评价情况报送',
      agency: '审计署',
      reportType: '专项报送',
      owner: '工程管理部',
      deadline: '2027-01-20',
      status: 'FILLED',
      content: '后评价结论与签证整改情况已填报，待工程管理部负责人确认后报送。',
      auditRecords: [{ time: '2026-12-15 14:20', actor: '何丽君', action: '填报', note: '后评价材料整理完成' }],
      createdAt: '2026-12-09'
    },
    {
      id: 'RPT-07',
      no: 'RPT-2026-012',
      name: '财务收支审计整改情况报送',
      agency: '财政部',
      reportType: '临时报送',
      owner: '财务部',
      deadline: '2026-12-10',
      status: 'SUBMITTED',
      content: '费用报销整改与常态化抽查机制已说明并报送，附整改复核记录。',
      auditRecords: [
        { time: '2026-12-03 10:00', actor: '赵启铭', action: '填报', note: '整改情况材料完成' },
        { time: '2026-12-09 16:30', actor: '财务部负责人', action: '报送', note: '已提交' }
      ],
      createdAt: '2026-11-26'
    },
    {
      id: 'RPT-08',
      no: 'RPT-2026-011',
      name: '信息系统权限与数据安全自查报告',
      agency: '国务院国资委',
      reportType: '专项报送',
      owner: '信息技术中心',
      deadline: '2027-02-15',
      status: 'DRAFT',
      content: '账号权限自查方案已起草，离岗账号与超权限账号清单待核对。',
      auditRecords: [],
      createdAt: '2026-12-23'
    }
  ];
}

function seedInquiries(): RegInquiry[] {
  return [
    {
      id: 'RI-01',
      no: 'RI-2026-007',
      agency: '中国证监会',
      matter: '年度关联交易审议程序与披露口径问询',
      receivedAt: '2026-12-22',
      replyDeadline: '2027-01-05',
      status: 'DRAFT',
      questions: [
        '报告期内关联交易的审议程序与回避表决情况如何？',
        '关联交易定价依据与同类非关联交易是否存在显著差异？'
      ],
      draftReply: '正在梳理关联方清单、审议记录与定价依据，证券事务部会同财务部核对口径。',
      repliedAt: null,
      relatedReport: 'RPT-2026-016'
    },
    {
      id: 'RI-02',
      no: 'RI-2026-006',
      agency: '国务院国资委',
      matter: '重点领域风险隐患排查情况问询',
      receivedAt: '2026-12-18',
      replyDeadline: '2026-12-31',
      status: 'PENDING',
      questions: ['采购与供应链领域主要风险隐患及防控措施有哪些？', '已发现问题的整改进展与责任分工是否明确？'],
      draftReply: '',
      repliedAt: null,
      relatedReport: 'RPT-2026-017'
    },
    {
      id: 'RI-03',
      no: 'RI-2026-005',
      agency: '行业主管部门',
      matter: '境外子公司合规附件补充问询',
      receivedAt: '2026-12-19',
      replyDeadline: '2026-12-28',
      status: 'DRAFT',
      questions: ['境外代理安排的合同条款与费用边界说明？', '当地法律顾问合规意见是否已取得并归档？'],
      draftReply: '代理合同条款正在整理，当地法律顾问意见回收中，将随退回报告一并补充。',
      repliedAt: null,
      relatedReport: 'RPT-2026-015'
    },
    {
      id: 'RI-04',
      no: 'RI-2026-004',
      agency: '审计署',
      matter: '工程变更签证与资金支付情况问询',
      receivedAt: '2026-12-10',
      replyDeadline: '2026-12-24',
      status: 'SUBMITTED',
      questions: ['变更签证审批滞后项目的补正措施与时限？', '工程资金支付与进度节点是否匹配？'],
      draftReply: '已逐项列入签证台账，2027 年 1 月底前完成复核；支付节点与工程进度匹配情况已附说明。',
      repliedAt: '2026-12-23 15:00',
      relatedReport: 'RPT-2026-013'
    },
    {
      id: 'RI-05',
      no: 'RI-2026-003',
      agency: '财政部',
      matter: '费用报销整改落实情况问询',
      receivedAt: '2026-11-28',
      replyDeadline: '2026-12-08',
      status: 'SUBMITTED',
      questions: ['遗留报销单据附件是否已全部补齐？', '后续常态化抽查机制如何安排？'],
      draftReply: '86 份遗留单据附件已补齐，后续按季度抽查并向审计部门反馈结果。',
      repliedAt: '2026-12-07 11:20',
      relatedReport: 'RPT-2026-012'
    },
    {
      id: 'RI-06',
      no: 'RI-2026-002',
      agency: '上交所',
      matter: '内控缺陷认定与整改披露问询',
      receivedAt: '2026-11-20',
      replyDeadline: '2026-12-05',
      status: 'SUBMITTED',
      questions: ['内控缺陷分级认定标准是否与监管指引一致？', '重要缺陷整改进展是否在定期报告中披露？'],
      draftReply: '缺陷分级标准已对照指引调整，重要缺陷整改进展纳入年报内控评价章节披露。',
      repliedAt: '2026-12-03 16:40',
      relatedReport: 'RPT-2026-018'
    },
    {
      id: 'RI-07',
      no: 'RI-2026-001',
      agency: '国务院国资委',
      matter: '数据安全与账号权限治理问询',
      receivedAt: '2026-12-24',
      replyDeadline: '2027-01-18',
      status: 'PENDING',
      questions: ['离岗账号回收与超权限账号核对进展如何？', '数据分类分级与权限定期复核机制是否建立？'],
      draftReply: '',
      repliedAt: null,
      relatedReport: 'RPT-2026-011'
    }
  ];
}

function seedPenalties(): RegPenalty[] {
  return [
    {
      id: 'PEN-01',
      caseName: '某央企下属公司重大合同未按规定审议披露案',
      agency: '中国证监会',
      target: '某集团二级子公司',
      penaltyType: 'FINE',
      fineWan: 380,
      year: 2026,
      violation: '重大合同签订前未履行董事会审议程序，相关信息未及时披露，合同金额达到临时披露标准。',
      basis: '《上市公司信息披露管理办法》《公司章程》关于重大事项审议与披露的规定',
      result: '对公司处以罚款 380 万元，对相关责任人出具警示函，责令完善重大合同审议披露流程。',
      lesson: '重大合同应在签约前完成审议程序与披露判断，建立合同金额阈值与审议层级对照清单。',
      tags: ['信息披露', '重大合同', '议事程序']
    },
    {
      id: 'PEN-02',
      caseName: '某企业海外项目合规审核缺失致代理费用失控案',
      agency: '行业主管部门',
      target: '某境外业务板块公司',
      penaltyType: 'RECTIFY',
      fineWan: 0,
      year: 2026,
      violation: '境外代理安排未做合规审查，代理费用支付缺乏当地法律顾问意见支撑，费用边界不清。',
      basis: '境外投资合规管理相关规定及企业内部合规制度',
      result: '责令限期整改，补充代理合同合规审查与法律意见，重新梳理境外授权链条。',
      lesson: '境外合同签约前必须嵌入反垄断、反贿赂与当地法律合规审查，代理安排留痕归档。',
      tags: ['境外合规', '代理安排', '合规审查']
    },
    {
      id: 'PEN-03',
      caseName: '某公司采购询价记录不完整、供应商比选程序违规案',
      agency: '国务院国资委',
      target: '某集团采购中心',
      penaltyType: 'WARNING',
      fineWan: 60,
      year: 2025,
      violation: '部分采购项目询价记录缺失，供应商比选留痕不全，存在单一来源采购依据不充分问题。',
      basis: '国有企业采购管理与供应商比选相关规定',
      result: '出具警示函并处罚款 60 万元，责令完善询价模板与比选留痕，开展采购专项自查。',
      lesson: '采购全流程应形成可追溯记录，询价、比选、定标节点与责任人同步归档。',
      tags: ['采购合规', '供应商比选', '留痕']
    },
    {
      id: 'PEN-04',
      caseName: '某工程企业变更签证失控导致投资超概算案',
      agency: '审计署',
      target: '某工程投资项目公司',
      penaltyType: 'FINE',
      fineWan: 520,
      year: 2025,
      violation: '工程变更签证审批滞后，现场签证与结算资料不一致，项目投资超概算未及时履行报批程序。',
      basis: '工程建设项目投资控制与变更管理相关规定',
      result: '罚款 520 万元，责令追究项目管理责任，完善签证节点台账与超概报批流程。',
      lesson: '变更签证应随发生随审批，工程投资超概算须及时履行决策与报批程序。',
      tags: ['工程投资', '变更签证', '投资控制']
    },
    {
      id: 'PEN-05',
      caseName: '某上市公司关联交易未回避表决案',
      agency: '上交所',
      target: '某上市公司及关联董事',
      penaltyType: 'WARNING',
      fineWan: 0,
      year: 2026,
      violation: '关联交易审议时关联董事未按规定回避，定价公允性说明不充分，关联交易披露不完整。',
      basis: '关联交易披露指引与公司治理规则',
      result: '对公司及相关关联董事予以监管警示，要求补充关联交易定价依据并规范回避表决。',
      lesson: '关联交易审议前应识别关联关系，回避表决与定价依据须同步留痕、充分披露。',
      tags: ['关联交易', '公司治理', '回避表决']
    },
    {
      id: 'PEN-06',
      caseName: '某企业财务岗位录入与复核职责未分离案',
      agency: '财政部',
      target: '某财务共享中心',
      penaltyType: 'RECTIFY',
      fineWan: 0,
      year: 2025,
      violation: '财务系统中同一人员同时拥有单据录入与复核权限，离岗人员账号未及时回收，存在职责分离缺陷。',
      basis: '企业内部控制基本规范关于不相容岗位分离的要求',
      result: '责令整改权限矩阵，回收离岗账号，建立权限定期复核与职责分离检查机制。',
      lesson: '财务关键岗位必须实现录入、复核、审批职责分离，账号权限生命周期定期复核。',
      tags: ['财务内控', '职责分离', '系统权限']
    },
    {
      id: 'PEN-07',
      caseName: '某企业违规出借资金形成关联方资金占用案',
      agency: '中国证监会',
      target: '某集团及实际控制人相关方',
      penaltyType: 'CONFISCATE',
      fineWan: 1200,
      year: 2024,
      violation: '通过往来款项形成对关联方非经营性资金占用，未履行审议程序，相关信息披露不真实。',
      basis: '证券监管关于资金占用与信息披露的禁止性规定',
      result: '没收违法所得并处罚款合计 1200 万元，对责任人员采取市场禁入措施。',
      lesson: '资金往来须严格审议审批，杜绝非经营性资金占用，往来款项定期对账并披露。',
      tags: ['资金占用', '关联方', '信息披露']
    },
    {
      id: 'PEN-08',
      caseName: '某企业投标围标串标违反反垄断竞争规定案',
      agency: '国家市场监督管理总局',
      target: '某工程施工企业',
      penaltyType: 'FINE',
      fineWan: 980,
      year: 2024,
      violation: '在工程投标中与相关企业串通报价，实施垄断竞争行为，损害招投标公平秩序。',
      basis: '反垄断法关于禁止串通投标与垄断协议的规定',
      result: '处以罚款 980 万元，没收违法所得，责令整改投标合规管理流程。',
      lesson: '投标与采购环节应开展反垄断合规审查，报价决策独立留痕，防范围标串标风险。',
      tags: ['反垄断', '招投标', '竞争合规']
    },
    {
      id: 'PEN-09',
      caseName: '某公司数据泄露未履行安全保护义务案',
      agency: '国务院国资委',
      target: '某信息技术板块公司',
      penaltyType: 'WARNING',
      fineWan: 150,
      year: 2026,
      violation: '未对经营数据分类分级，越权访问未被监测，发生数据泄露事件后未按规定及时报告。',
      basis: '数据安全与网络安全等级保护相关规定',
      result: '警告并处罚款 150 万元，责令完善数据分类分级、访问权限与安全事件报告机制。',
      lesson: '数据资产须分类分级管理，权限最小化配置，安全事件监测与报告流程应常态化演练。',
      tags: ['数据安全', '系统权限', '事件报告']
    }
  ];
}

function seedScenarios(): SimulationScenario[] {
  return [
    {
      id: 'SC-01',
      title: '重大合同违规提前履约',
      description:
        '业务部门拟在董事会审议前先行签订重大合同并启动履约，称项目时间紧迫、可事后补签审议手续。作为合规与内控负责人，应如何决策？',
      riskTags: ['重大合同', '议事程序', '信息披露'],
      options: [
        {
          key: 'A',
          text: '同意先履约后补手续，确保项目进度不受影响',
          correct: false,
          score: 20,
          feedback: '先履约后补程序属于越权决策，合同金额达到审议与披露标准时会触发合规风险，不可接受。'
        },
        {
          key: 'B',
          text: '暂停签约履约，先完成董事会/授权审批程序与披露判断，留存审议记录后再推进',
          correct: true,
          score: 100,
          feedback: '正确：重大合同先履行审议与披露判断，决策链条完整留痕，避免程序倒置。'
        },
        {
          key: 'C',
          text: '由部门负责人书面承诺承担责任后先行签约',
          correct: false,
          score: 40,
          feedback: '个人承诺不能替代公司法定审批程序，风险责任无法通过书面承诺转移，仍属程序违规。'
        }
      ]
    },
    {
      id: 'SC-02',
      title: '未按规定披露关联交易',
      description: '一笔与关联方的日常交易金额接近披露标准，对方称往年均未单独披露、本次可并入定期报告。应如何处理？',
      riskTags: ['关联交易', '信息披露', '回避表决'],
      options: [
        {
          key: 'A',
          text: '并入定期报告披露即可，无需单独履行审议程序',
          correct: false,
          score: 25,
          feedback: '关联交易应先识别关联关系并履行审议、回避表决，是否单独披露按金额与规则判断，不能以并入年报替代。'
        },
        {
          key: 'B',
          text: '核对关联关系与交易金额，按规则履行审议、回避表决与相应披露，定价依据留痕归档',
          correct: true,
          score: 100,
          feedback: '正确：先判断关联属性与金额标准，审议回避与定价依据完整留痕，披露口径与监管规则一致。'
        },
        {
          key: 'C',
          text: '降低合同金额拆分交易以规避披露标准',
          correct: false,
          score: 10,
          feedback: '拆分交易规避审议披露属于典型违规操作，将构成信息披露与公司治理双重问题。'
        }
      ]
    },
    {
      id: 'SC-03',
      title: '采购比选记录缺失',
      description:
        '采购项目时间紧，经办人仅留存一家供应商报价，其余两家口头比价、未形成书面记录。作为内控复核人，应如何处置？',
      riskTags: ['采购合规', '供应商比选', '留痕'],
      options: [
        {
          key: 'A',
          text: '认可口头比价结果，继续推进合同签订',
          correct: false,
          score: 30,
          feedback: '口头比价无可追溯记录，采购程序缺乏可验证证据，复核环节不能放行。'
        },
        {
          key: 'B',
          text: '退回补充书面询价与比选记录，完善比价留痕后再进入定标流程',
          correct: true,
          score: 100,
          feedback: '正确：采购比选必须形成书面记录，询价、比选、定标节点与责任人同步归档后复核。'
        },
        {
          key: 'C',
          text: '事后补填三家报价单作为比价依据',
          correct: false,
          score: 15,
          feedback: '事后补填属于伪造采购记录，性质比记录缺失更严重，应禁止。'
        }
      ]
    },
    {
      id: 'SC-04',
      title: '财务岗位权限职责未分离',
      description: '系统中同一财务人员同时拥有单据录入与复核权限，且有一名已离职人员账号仍可登录。应采取什么措施？',
      riskTags: ['财务内控', '职责分离', '系统权限'],
      options: [
        {
          key: 'A',
          text: '维持现状，待年底权限复核时一并处理',
          correct: false,
          score: 20,
          feedback: '职责分离缺陷与离岗账号属于即时风险，等待年底复核会放大差错与舞弊空间。'
        },
        {
          key: 'B',
          text: '立即回收离岗账号，拆分录入与复核权限，建立权限定期复核与离岗账号回收机制',
          correct: true,
          score: 100,
          feedback: '正确：不相容岗位权限分离，离岗账号即时回收，并以定期复核机制固化控制。'
        },
        {
          key: 'C',
          text: '要求该人员自行注意操作规范即可',
          correct: false,
          score: 35,
          feedback: '依赖个人自觉不能替代系统层面的职责分离控制，权限缺陷仍在。'
        }
      ]
    },
    {
      id: 'SC-05',
      title: '境外项目代理费用边界不清',
      description:
        '境外子公司拟向当地代理支付服务费，代理合同未附当地法律意见，费用分成比例与合规边界不清。应如何决策？',
      riskTags: ['境外合规', '代理安排', '反贿赂'],
      options: [
        {
          key: 'A',
          text: '按业务要求先行支付，后续再补法律意见',
          correct: false,
          score: 20,
          feedback: '境外代理费涉及反贿赂与当地法律风险，先行支付缺乏合规审查支撑，风险不可接受。'
        },
        {
          key: 'B',
          text: '补充当地法律顾问意见，明确代理范围与费用边界，完成合规审查与授权审批后再支付',
          correct: true,
          score: 100,
          feedback: '正确：境外代理安排先取得法律意见、明确边界并完成合规审查，授权链条留痕后付款。'
        },
        {
          key: 'C',
          text: '将代理费拆分为咨询费、差旅费等多笔支出以降低关注度',
          correct: false,
          score: 10,
          feedback: '费用拆分规避审查属于违规安排，可能触发反贿赂与境外合规风险事件。'
        }
      ]
    }
  ];
}

function seedRecords(): SimulationRecord[] {
  return [
    {
      id: 'SIM-01',
      participant: '陈志远',
      scenarioId: 'SC-01',
      scenarioTitle: '重大合同违规提前履约',
      score: 100,
      result: '通过',
      time: '2026-12-18 10:20'
    },
    {
      id: 'SIM-02',
      participant: '林淑华',
      scenarioId: 'SC-03',
      scenarioTitle: '采购比选记录缺失',
      score: 60,
      result: '待改进',
      time: '2026-12-18 11:05'
    },
    {
      id: 'SIM-03',
      participant: '周建国',
      scenarioId: 'SC-05',
      scenarioTitle: '境外项目代理费用边界不清',
      score: 100,
      result: '通过',
      time: '2026-12-19 15:40'
    },
    {
      id: 'SIM-04',
      participant: '赵启铭',
      scenarioId: 'SC-04',
      scenarioTitle: '财务岗位权限职责未分离',
      score: 80,
      result: '通过',
      time: '2026-12-20 09:30'
    },
    {
      id: 'SIM-05',
      participant: '黄雅琴',
      scenarioId: 'SC-02',
      scenarioTitle: '未按规定披露关联交易',
      score: 60,
      result: '待改进',
      time: '2026-12-21 14:15'
    },
    {
      id: 'SIM-06',
      participant: '何丽君',
      scenarioId: 'SC-01',
      scenarioTitle: '重大合同违规提前履约',
      score: 100,
      result: '通过',
      time: '2026-12-22 16:50'
    },
    {
      id: 'SIM-07',
      participant: '王海涛',
      scenarioId: 'SC-03',
      scenarioTitle: '采购比选记录缺失',
      score: 100,
      result: '通过',
      time: '2026-12-23 10:10'
    }
  ];
}

function seedCerts(): RegCert[] {
  return [
    {
      id: 'CERT-01',
      name: '营业执照',
      no: '91440100MA7D2X8A1',
      holder: '集团本部',
      issuer: '市场监督管理局',
      category: '主体资质',
      validUntil: '2046-05-18',
      issuedAt: '2021-05-18',
      status: 'VALID',
      remark: '主体登记信息齐全，年检已完成。'
    },
    {
      id: 'CERT-02',
      name: '质量管理体系认证证书',
      no: 'QC-2023-1128',
      holder: '集团本部',
      issuer: '认证认可机构',
      category: '体系认证',
      validUntil: '2027-04-30',
      issuedAt: '2024-04-30',
      status: 'EXPIRING',
      remark: '距到期不足 12 个月，需提前安排复评。'
    },
    {
      id: 'CERT-03',
      name: '信息安全管理体系认证证书',
      no: 'ISMS-2024-0317',
      holder: '信息技术中心',
      issuer: '认证认可机构',
      category: '体系认证',
      validUntil: '2027-08-22',
      issuedAt: '2024-08-22',
      status: 'VALID',
      remark: '年度监督审核已通过。'
    },
    {
      id: 'CERT-04',
      name: '安全生产许可证',
      no: 'AQ-2022-0765',
      holder: '工程管理部',
      issuer: '应急管理部门',
      category: '经营许可',
      validUntil: '2026-12-31',
      issuedAt: '2022-12-31',
      status: 'EXPIRING',
      remark: '即将到期，续期材料已提交审核。'
    },
    {
      id: 'CERT-05',
      name: '建筑业企业资质证书',
      no: 'JZ-2021-2209',
      holder: '工程管理部',
      issuer: '住房城乡建设部门',
      category: '经营资质',
      validUntil: '2026-09-15',
      issuedAt: '2021-09-15',
      status: 'EXPIRED',
      remark: '已过期，需尽快完成资质延续或重新申报。'
    },
    {
      id: 'CERT-06',
      name: '高新技术企业证书',
      no: 'GX-2023-0542',
      holder: '集团本部',
      issuer: '科技主管部门',
      category: '科技资质',
      validUntil: '2026-11-20',
      issuedAt: '2023-11-20',
      status: 'EXPIRED',
      remark: '重新认定申报材料准备中，关注税收优惠衔接。'
    },
    {
      id: 'CERT-07',
      name: '增值电信业务经营许可证',
      no: 'B1-2022-0881',
      holder: '信息技术中心',
      issuer: '通信管理部门',
      category: '经营许可',
      validUntil: '2027-03-09',
      issuedAt: '2022-03-09',
      status: 'VALID',
      remark: '年报手续已办理。'
    },
    {
      id: 'CERT-08',
      name: '环境管理体系认证证书',
      no: 'EMS-2024-0166',
      holder: '集团本部',
      issuer: '认证认可机构',
      category: '体系认证',
      validUntil: '2027-11-30',
      issuedAt: '2024-11-30',
      status: 'VALID',
      remark: '监督审核按计划开展。'
    },
    {
      id: 'CERT-09',
      name: '境外业务经营备案凭证',
      no: 'OS-2023-0098',
      holder: '海外业务部',
      issuer: '商务主管部门',
      category: '境外资质',
      validUntil: '2028-06-14',
      issuedAt: '2023-06-14',
      status: 'VALID',
      remark: '境外子公司备案材料齐备。'
    },
    {
      id: 'CERT-10',
      name: '职业健康安全管理体系认证证书',
      no: 'OHS-2023-0452',
      holder: '集团本部',
      issuer: '认证认可机构',
      category: '体系认证',
      validUntil: '2027-05-26',
      issuedAt: '2024-05-26',
      status: 'EXPIRING',
      remark: '距到期约 17 个月，纳入下年度复评计划。'
    }
  ];
}

export function resetRegCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  state.news = clone(seedNews());
  state.reports = clone(seedReports());
  state.inquiries = clone(seedInquiries());
  state.penalties = clone(seedPenalties());
  state.scenarios = clone(seedScenarios());
  state.records = clone(seedRecords());
  state.certs = clone(seedCerts());
}

resetRegCoreDemo();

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

// ---------------- 监管资讯 ----------------

export function newsPage(params: {
  agency?: string | null;
  importance?: NewsImportance | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<RegNews> {
  let list = [...state.news];
  if (params.agency) list = list.filter(n => n.agency === params.agency);
  if (params.importance) list = list.filter(n => n.importance === params.importance);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(n => kw(n.title).includes(text) || kw(n.domain).includes(text) || kw(n.summary).includes(text));
  list.sort((a, b) => b.publishDate.localeCompare(a.publishDate));
  return paginate(list, params.pageNum, params.pageSize);
}

export function newsDetail(id: string): RegNews {
  const n = state.news.find(x => x.id === id);
  if (!n) throw new Error('AUD-REG-404 资讯不存在');
  return { ...n, highlights: [...n.highlights], relatedPolicies: [...n.relatedPolicies] };
}

export function newsMarkRead(id: string): void {
  const n = state.news.find(x => x.id === id);
  if (!n) throw new Error('AUD-REG-404 资讯不存在');
  n.read = true;
}

export function newsCreate(cmd: {
  title: string;
  agency: string;
  domain: string;
  importance: NewsImportance;
  summary: string;
  impactAnalysis: string;
}): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-REG-400 资讯标题不能为空');
  const id = `NEWS-${String(state.news.length + 1).padStart(2, '0')}`;
  const no = `NEWS-2026-${String(state.news.length + 1).padStart(2, '0')}`;
  state.news.unshift({
    id,
    no,
    title,
    agency: cmd.agency || '其他监管机构',
    domain: cmd.domain || '综合',
    publishDate: '2026-12-25',
    importance: cmd.importance,
    read: false,
    summary: cmd.summary || '',
    highlights: [],
    impactAnalysis: cmd.impactAnalysis || '',
    relatedPolicies: []
  });
  return id;
}

// ---------------- 监管报送 ----------------

export function reportPage(params: {
  status?: ReportStatus | null;
  agency?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<RegReport> {
  let list = [...state.reports];
  if (params.status) list = list.filter(r => r.status === params.status);
  if (params.agency) list = list.filter(r => r.agency === params.agency);
  const text = kw(params.keyword);
  if (text) list = list.filter(r => kw(r.name).includes(text) || kw(r.no).includes(text) || kw(r.owner).includes(text));
  list.sort((a, b) => b.deadline.localeCompare(a.deadline));
  return paginate(list, params.pageNum, params.pageSize);
}

export function reportDetail(id: string): RegReport {
  const r = state.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-REG-404 报送任务不存在');
  return { ...r, auditRecords: [...r.auditRecords] };
}

export function reportFill(id: string, cmd: { content: string }): void {
  const r = state.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-REG-404 报送任务不存在');
  if (r.status === 'SUBMITTED') throw new Error('AUD-REG-409 已报送任务不可再填报');
  const content = (cmd.content || '').trim();
  if (!content) throw new Error('AUD-REG-400 填报内容不能为空');
  r.content = content;
  r.status = 'FILLED';
  r.auditRecords.push({ time: '2026-12-25 09:10', actor: '当前经办人', action: '填报', note: '报送内容已更新' });
}

export function reportSubmit(id: string): void {
  const r = state.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-REG-404 报送任务不存在');
  if (r.status !== 'FILLED' && r.status !== 'RETURNED') throw new Error('AUD-REG-409 待填报或已退回任务不能直接报送');
  if (!kw(r.content)) throw new Error('AUD-REG-400 填报内容为空，不能报送');
  r.status = 'SUBMITTED';
  r.auditRecords.push({ time: '2026-12-25 09:30', actor: '当前经办人', action: '报送', note: '已提交监管端口' });
}

// ---------------- 监管问询 ----------------

export function regInquiryPage(params: {
  agency?: string | null;
  status?: InquiryRegStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<RegInquiry> {
  let list = [...state.inquiries];
  if (params.agency) list = list.filter(i => i.agency === params.agency);
  if (params.status) list = list.filter(i => i.status === params.status);
  const text = kw(params.keyword);
  if (text) list = list.filter(i => kw(i.matter).includes(text) || kw(i.no).includes(text));
  list.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return paginate(list, params.pageNum, params.pageSize);
}

export function regInquiryDetail(id: string): RegInquiry {
  const i = state.inquiries.find(x => x.id === id);
  if (!i) throw new Error('AUD-REG-404 问询件不存在');
  return { ...i, questions: [...i.questions] };
}

export function regInquirySubmitReply(id: string, cmd: { draftReply: string }): void {
  const i = state.inquiries.find(x => x.id === id);
  if (!i) throw new Error('AUD-REG-404 问询件不存在');
  if (i.status === 'SUBMITTED') throw new Error('AUD-REG-409 已答复问询不可重复提交');
  const reply = (cmd.draftReply || '').trim();
  if (!reply) throw new Error('AUD-REG-400 答复内容不能为空');
  i.draftReply = reply;
  i.repliedAt = '2026-12-25 09:30';
  i.status = 'SUBMITTED';
}

// ---------------- 处罚案例 ----------------

export function penaltyPage(params: {
  agency?: string | null;
  penaltyType?: PenaltyType | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<RegPenalty> {
  let list = [...state.penalties];
  if (params.agency) list = list.filter(p => p.agency === params.agency);
  if (params.penaltyType) list = list.filter(p => p.penaltyType === params.penaltyType);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(
      p => kw(p.caseName).includes(text) || kw(p.target).includes(text) || p.tags.some(t => kw(t).includes(text))
    );
  list.sort((a, b) => b.year - a.year);
  return paginate(list, params.pageNum, params.pageSize);
}

export function penaltyDetail(id: string): RegPenalty {
  const p = state.penalties.find(x => x.id === id);
  if (!p) throw new Error('AUD-REG-404 案例不存在');
  return { ...p, tags: [...p.tags] };
}

export function penaltyCreate(cmd: {
  caseName: string;
  agency: string;
  target: string;
  penaltyType: PenaltyType;
  fineWan: number;
  year: number;
  violation: string;
  basis: string;
  result: string;
  lesson: string;
}): string {
  const caseName = (cmd.caseName || '').trim();
  if (!caseName) throw new Error('AUD-REG-400 案例名称不能为空');
  const id = `PEN-${String(state.penalties.length + 1).padStart(2, '0')}`;
  state.penalties.unshift({
    id,
    caseName,
    agency: cmd.agency || '其他监管机构',
    target: cmd.target || '未登记对象',
    penaltyType: cmd.penaltyType,
    fineWan: Number(cmd.fineWan) || 0,
    year: Number(cmd.year) || 2026,
    violation: cmd.violation || '',
    basis: cmd.basis || '',
    result: cmd.result || '',
    lesson: cmd.lesson || '',
    tags: []
  });
  return id;
}

// ---------------- 沙盘模拟 ----------------

export function scenarioList(): SimulationScenario[] {
  return [...state.scenarios];
}

export function scenarioDetail(id: string): SimulationScenario {
  const s = state.scenarios.find(x => x.id === id);
  if (!s) throw new Error('AUD-REG-404 模拟场景不存在');
  return { ...s, options: [...s.options], riskTags: [...s.riskTags] };
}

export function simulationSubmitDecision(cmd: {
  scenarioId: string;
  optionKey: string;
  participant: string;
}): SimulationRecord {
  const scenario = state.scenarios.find(x => x.id === cmd.scenarioId);
  if (!scenario) throw new Error('AUD-REG-404 模拟场景不存在');
  const option = scenario.options.find(o => o.key === cmd.optionKey);
  if (!option) throw new Error('AUD-REG-400 选项不存在');
  const id = `SIM-${String(state.records.length + 1).padStart(2, '0')}`;
  let result = '未通过';
  if (option.score >= 80) result = '通过';
  else if (option.score >= 50) result = '待改进';
  const record: SimulationRecord = {
    id,
    participant: cmd.participant || '当前参训人',
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    score: option.score,
    result,
    time: '2026-12-25 09:30'
  };
  state.records.unshift(record);
  return record;
}

export function recordPage(params: {
  keyword?: string;
  scenarioId?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<SimulationRecord> {
  let list = [...state.records];
  if (params.scenarioId) list = list.filter(r => r.scenarioId === params.scenarioId);
  const text = kw(params.keyword);
  if (text) list = list.filter(r => kw(r.participant).includes(text) || kw(r.scenarioTitle).includes(text));
  list.sort((a, b) => b.time.localeCompare(a.time));
  return paginate(list, params.pageNum, params.pageSize);
}

// ---------------- 证照资质 ----------------

export function certPage(params: {
  status?: CertStatus | null;
  holder?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<RegCert> {
  let list = [...state.certs];
  if (params.status) list = list.filter(c => c.status === params.status);
  if (params.holder) list = list.filter(c => c.holder === params.holder);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(c => kw(c.name).includes(text) || kw(c.no).includes(text) || kw(c.issuer).includes(text));
  list.sort((a, b) => a.validUntil.localeCompare(b.validUntil));
  return paginate(list, params.pageNum, params.pageSize);
}

export function certDetail(id: string): RegCert {
  const c = state.certs.find(x => x.id === id);
  if (!c) throw new Error('AUD-REG-404 证照不存在');
  return { ...c };
}

export function certCreate(cmd: {
  name: string;
  no: string;
  holder: string;
  issuer: string;
  category: string;
  validUntil: string;
  remark: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-REG-400 证照名称不能为空');
  const id = `CERT-${String(state.certs.length + 1).padStart(2, '0')}`;
  state.certs.unshift({
    id,
    name,
    no: cmd.no || '待编号',
    holder: cmd.holder || '集团本部',
    issuer: cmd.issuer || '待登记发证机关',
    category: cmd.category || '其他资质',
    validUntil: cmd.validUntil || '2027-12-31',
    issuedAt: '2026-12-25',
    status: 'VALID',
    remark: cmd.remark || ''
  });
  return id;
}

export function certRenew(id: string, cmd: { validUntil: string }): void {
  const c = state.certs.find(x => x.id === id);
  if (!c) throw new Error('AUD-REG-404 证照不存在');
  if (!cmd.validUntil) throw new Error('AUD-REG-400 新有效期不能为空');
  c.validUntil = cmd.validUntil;
  c.status = 'VALID';
  c.remark = `已于 2026-12-25 办理续期，有效期至 ${cmd.validUntil}`;
}
