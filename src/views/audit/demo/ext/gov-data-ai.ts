/**
 * 20261225-chenweihua：W18 治理审计（数据治理 / 隐私保护 / AI 系统 / AI 审计作业 / AI 红队）演示内存库。
 * 模块级单例 reactive，演示态发起检查、启动审计、人工复核、发起测试、新增系统等操作实时改写，
 * resetGovDataAiDemo() 复位。返回形状与契约一致：分页 { rows, total, pageNum, pageSize }；口径对齐央企审计台账。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举 ----------------

export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export const RISK_LEVEL_MAP: Record<RiskLevel, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};

export const RISK_LEVEL_OPTIONS = (Object.keys(RISK_LEVEL_MAP) as RiskLevel[]).map(k => ({
  label: RISK_LEVEL_MAP[k],
  value: k
}));

export type QualityResult = 'PASS' | 'WARN' | 'FAIL';

export const QUALITY_RESULT_MAP: Record<QualityResult, string> = {
  PASS: '通过',
  WARN: '关注',
  FAIL: '不通过'
};

export const QUALITY_RESULT_OPTIONS = (Object.keys(QUALITY_RESULT_MAP) as QualityResult[]).map(k => ({
  label: QUALITY_RESULT_MAP[k],
  value: k
}));

export type QualityDimension = 'COMPLETENESS' | 'ACCURACY' | 'CONSISTENCY' | 'TIMELINESS';

export const QUALITY_DIMENSION_MAP: Record<QualityDimension, string> = {
  COMPLETENESS: '完整性',
  ACCURACY: '准确性',
  CONSISTENCY: '一致性',
  TIMELINESS: '及时性'
};

export type CheckStatus = 'PASS' | 'FAIL' | 'WARN' | 'NA';

export const CHECK_STATUS_MAP: Record<CheckStatus, string> = {
  PASS: '符合',
  FAIL: '不符合',
  WARN: '待核查',
  NA: '不适用'
};

// ---------------- 数据治理 ----------------

export interface DataIssue {
  id: string;
  title: string;
  severity: RiskLevel;
  desc: string;
}

export interface DataDomain {
  id: string;
  code: string;
  name: string;
  ownerDept: string;
  ownerName: string;
  recordCount: number;
  sourceSystem: string;
  updateAt: string;
  desc: string;
}

export interface DataQualityCheck {
  id: string;
  code: string;
  domainId: string;
  ruleName: string;
  dimension: QualityDimension;
  score: number;
  result: QualityResult;
  checkedAt: string;
  issueCount: number;
  ownerName: string;
  detail: string;
  issues: DataIssue[];
}

const seedDomains: DataDomain[] = [
  {
    id: 'DGD-001',
    code: 'DGD-MD',
    name: '主数据域',
    ownerDept: '数字化与信息化部',
    ownerName: '陈国栋',
    recordCount: 486200,
    sourceSystem: 'ERP 主数据平台',
    updateAt: '2026-12-20',
    desc: '组织、人员、物料、客商等主数据统一归集与分发。'
  },
  {
    id: 'DGD-002',
    code: 'DGD-FN',
    name: '财务核算域',
    ownerDept: '财务部',
    ownerName: '林婉清',
    recordCount: 1285400,
    sourceSystem: '财务共享平台',
    updateAt: '2026-12-22',
    desc: '凭证、科目、往来、资金与合并报表数据。'
  },
  {
    id: 'DGD-003',
    code: 'DGD-SC',
    name: '供应链域',
    ownerDept: '采购与供应链管理部',
    ownerName: '赵启明',
    recordCount: 963100,
    sourceSystem: 'SRM 与 WMS',
    updateAt: '2026-12-18',
    desc: '供应商、采购订单、库存与履约数据。'
  },
  {
    id: 'DGD-004',
    code: 'DGD-CU',
    name: '客户与营销域',
    ownerDept: '市场营销部',
    ownerName: '黄思颖',
    recordCount: 742800,
    sourceSystem: 'CRM 平台',
    updateAt: '2026-12-21',
    desc: '客户档案、合同、商机与售后服务记录。'
  },
  {
    id: 'DGD-005',
    code: 'DGD-HR',
    name: '人力资源域',
    ownerDept: '人力资源部',
    ownerName: '周明轩',
    recordCount: 51400,
    sourceSystem: 'HR 共享系统',
    updateAt: '2026-12-19',
    desc: '员工档案、岗位、薪酬与考勤绩效数据。'
  },
  {
    id: 'DGD-006',
    code: 'DGD-PJ',
    name: '项目投资域',
    ownerDept: '战略与投资部',
    ownerName: '吴海涛',
    recordCount: 38900,
    sourceSystem: '项目管理系统',
    updateAt: '2026-12-15',
    desc: '立项、可研、预算、进度与投后评价数据。'
  },
  {
    id: 'DGD-007',
    code: 'DGD-EQ',
    name: '设备资产域',
    ownerDept: '工程装备部',
    ownerName: '郑凯文',
    recordCount: 221600,
    sourceSystem: 'EAM 平台',
    updateAt: '2026-12-17',
    desc: '设备台账、工单、点检与维保记录。'
  },
  {
    id: 'DGD-008',
    code: 'DGD-FIN',
    name: '融资与风控域',
    ownerDept: '资金运营部',
    ownerName: '许文静',
    recordCount: 67200,
    sourceSystem: '资金管理系统',
    updateAt: '2026-12-23',
    desc: '授信、融资、担保与往来风控数据。'
  }
];

const seedChecks: DataQualityCheck[] = [
  {
    id: 'DQ-001',
    code: 'DQ-2026-001',
    domainId: 'DGD-MD',
    ruleName: '客商编码完整性',
    dimension: 'COMPLETENESS',
    score: 96,
    result: 'PASS',
    checkedAt: '2026-12-22 10:20',
    issueCount: 2,
    ownerName: '陈国栋',
    detail: '校验客商档案必填字段（统一社会信用代码、注册地、联系人）缺失情况。',
    issues: [
      {
        id: 'DQI-001',
        title: '3 家供应商缺少统一社会信用代码',
        severity: 'MEDIUM',
        desc: '历史客商档案迁移后代码字段为空，需补录并与工商信息核对。'
      },
      {
        id: 'DQI-002',
        title: '联系人电话格式不规范',
        severity: 'LOW',
        desc: '部分座机号码缺少区号，需统一为区号-号码格式。'
      }
    ]
  },
  {
    id: 'DQ-002',
    code: 'DQ-2026-002',
    domainId: 'DGD-FN',
    ruleName: '科目余额准确性',
    dimension: 'ACCURACY',
    score: 88,
    result: 'WARN',
    checkedAt: '2026-12-22 11:05',
    issueCount: 4,
    ownerName: '林婉清',
    detail: '核对科目余额表与总账发生额，排查串科目、方向记反。',
    issues: [
      {
        id: 'DQI-003',
        title: '往来款挂账科目串户',
        severity: 'HIGH',
        desc: '两笔其他应收款误入预付账款，已退回调整并复核。'
      },
      {
        id: 'DQI-004',
        title: '期末计提金额与台账偏差',
        severity: 'MEDIUM',
        desc: '部分费用计提与合同台账存在小额偏差，需补提。'
      }
    ]
  },
  {
    id: 'DQ-003',
    code: 'DQ-2026-003',
    domainId: 'DGD-SC',
    ruleName: '库存账实一致性',
    dimension: 'CONSISTENCY',
    score: 82,
    result: 'WARN',
    checkedAt: '2026-12-21 15:40',
    issueCount: 5,
    ownerName: '赵启明',
    detail: '比对 WMS 库存账面与月度盘点结果，识别盘盈盘亏。',
    issues: [
      {
        id: 'DQI-005',
        title: '呆滞料库存状态未更新',
        severity: 'MEDIUM',
        desc: '超过 180 天未动用物料仍标记为可用，需评估减值。'
      }
    ]
  },
  {
    id: 'DQ-004',
    code: 'DQ-2026-004',
    domainId: 'DGD-CU',
    ruleName: '客户档案及时性',
    dimension: 'TIMELINESS',
    score: 79,
    result: 'FAIL',
    checkedAt: '2026-12-20 09:12',
    issueCount: 7,
    ownerName: '黄思颖',
    detail: '检查客户停业、注销等状态变更在档案中的更新时效。',
    issues: [
      {
        id: 'DQI-006',
        title: '已注销客户仍在授信名单',
        severity: 'HIGH',
        desc: '2 家客户工商状态已注销，CRM 仍标记有效，需冻结授信。'
      },
      {
        id: 'DQI-007',
        title: '客户联系人变更滞后',
        severity: 'LOW',
        desc: '业务侧 7 个工作日内未回传联系人变更，需明确时限。'
      }
    ]
  },
  {
    id: 'DQ-005',
    code: 'DQ-2026-005',
    domainId: 'DGD-HR',
    ruleName: '人员信息完整性',
    dimension: 'COMPLETENESS',
    score: 93,
    result: 'PASS',
    checkedAt: '2026-12-19 14:30',
    issueCount: 1,
    ownerName: '周明轩',
    detail: '校验员工档案学历、证件、岗位等必填项。',
    issues: [
      { id: 'DQI-008', title: '实习员工证件信息待补', severity: 'LOW', desc: '新入职实习员工证件扫描件尚未归档。' }
    ]
  },
  {
    id: 'DQ-006',
    code: 'DQ-2026-006',
    domainId: 'DGD-FN',
    ruleName: '凭证编号连续性',
    dimension: 'CONSISTENCY',
    score: 98,
    result: 'PASS',
    checkedAt: '2026-12-22 16:00',
    issueCount: 0,
    ownerName: '林婉清',
    detail: '检查会计期间内凭证号是否连续、有无断号重号。',
    issues: []
  },
  {
    id: 'DQ-007',
    code: 'DQ-2026-007',
    domainId: 'DGD-MD',
    ruleName: '物料分类准确性',
    dimension: 'ACCURACY',
    score: 85,
    result: 'WARN',
    checkedAt: '2026-12-18 10:48',
    issueCount: 3,
    ownerName: '陈国栋',
    detail: '抽查物料分类与实际规格用途匹配度。',
    issues: [
      { id: 'DQI-009', title: '备品备件归类偏差', severity: 'MEDIUM', desc: '部分通用备件归入专用件，影响采购汇总。' }
    ]
  },
  {
    id: 'DQ-008',
    code: 'DQ-2026-008',
    domainId: 'DGD-PJ',
    ruleName: '项目预算口径一致性',
    dimension: 'CONSISTENCY',
    score: 76,
    result: 'FAIL',
    checkedAt: '2026-12-17 13:20',
    issueCount: 6,
    ownerName: '吴海涛',
    detail: '比对立项预算与执行台账科目口径，排查资本化与费用化划分。',
    issues: [
      {
        id: 'DQI-010',
        title: '项目费用资本化依据不足',
        severity: 'HIGH',
        desc: '3 个项目将日常检修支出资本化，需按准则重分类。'
      }
    ]
  },
  {
    id: 'DQ-009',
    code: 'DQ-2026-009',
    domainId: 'DGD-EQ',
    ruleName: '设备台账及时性',
    dimension: 'TIMELINESS',
    score: 90,
    result: 'PASS',
    checkedAt: '2026-12-16 11:35',
    issueCount: 2,
    ownerName: '郑凯文',
    detail: '检查新购设备验收后入账时效。',
    issues: [
      { id: 'DQI-011', title: '部分设备验收单待归档', severity: 'LOW', desc: '两台设备验收资料尚未同步至 EAM。' }
    ]
  },
  {
    id: 'DQ-010',
    code: 'DQ-2026-010',
    domainId: 'DGD-FIN',
    ruleName: '担保数据准确性',
    dimension: 'ACCURACY',
    score: 81,
    result: 'WARN',
    checkedAt: '2026-12-23 09:55',
    issueCount: 3,
    ownerName: '许文静',
    detail: '核对担保合同金额、期限与系统登记。',
    issues: [{ id: 'DQI-012', title: '反担保措施登记不完整', severity: 'MEDIUM', desc: '两笔担保未登记反担保物明细。' }]
  },
  {
    id: 'DQ-011',
    code: 'DQ-2026-011',
    domainId: 'DGD-SC',
    ruleName: '供应商主数据及时性',
    dimension: 'TIMELINESS',
    score: 87,
    result: 'WARN',
    checkedAt: '2026-12-21 17:10',
    issueCount: 2,
    ownerName: '赵启明',
    detail: '检查供应商资质到期在系统中的预警与更新。',
    issues: [
      {
        id: 'DQI-013',
        title: '资质到期供应商未复审',
        severity: 'MEDIUM',
        desc: '3 家供应商安全生产资质到期后仍参与报价。'
      }
    ]
  },
  {
    id: 'DQ-012',
    code: 'DQ-2026-012',
    domainId: 'DGD-CU',
    ruleName: '合同金额一致性',
    dimension: 'ACCURACY',
    score: 92,
    result: 'PASS',
    checkedAt: '2026-12-20 15:25',
    issueCount: 1,
    ownerName: '黄思颖',
    detail: '比对 CRM 合同金额与盖章合同文本。',
    issues: [
      {
        id: 'DQI-014',
        title: '折扣条款未体现在金额字段',
        severity: 'LOW',
        desc: '一份框架合同按折扣后金额登记，需备注折扣率。'
      }
    ]
  }
];

// ---------------- 隐私保护 ----------------

export interface PrivacyCheck {
  key: string;
  label: string;
  status: CheckStatus;
}

export interface PrivacyRemedy {
  id: string;
  title: string;
  owner: string;
  status: 'OPEN' | 'FIXING' | 'CLOSED';
}

export type PrivacyStatus = 'COMPLY' | 'REVIEW' | 'FIXING';

export const PRIVACY_STATUS_MAP: Record<PrivacyStatus, string> = {
  COMPLY: '合规',
  REVIEW: '核查中',
  FIXING: '整改中'
};

export const PRIVACY_STATUS_OPTIONS = (Object.keys(PRIVACY_STATUS_MAP) as PrivacyStatus[]).map(k => ({
  label: PRIVACY_STATUS_MAP[k],
  value: k
}));

export interface PrivacyScene {
  id: string;
  code: string;
  name: string;
  infoType: string;
  basis: string;
  riskLevel: RiskLevel;
  status: PrivacyStatus;
  ownerName: string;
  updatedAt: string;
  desc: string;
  checks: PrivacyCheck[];
  remedies: PrivacyRemedy[];
}

const seedPrivacy: PrivacyScene[] = [
  {
    id: 'PRV-001',
    code: 'PRV-2026-001',
    name: '员工入职与人事档案管理',
    infoType: '身份证号、学历、银行卡、家庭成员',
    basis: '劳动合同履行与人力资源管理必需',
    riskLevel: 'MEDIUM',
    status: 'COMPLY',
    ownerName: '周明轩',
    updatedAt: '2026-12-18',
    desc: '入职资料收集、档案保管与调阅全流程个人信息处理。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'PASS' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'PASS' }
    ],
    remedies: []
  },
  {
    id: 'PRV-002',
    code: 'PRV-2026-002',
    name: '客户联系方式与商机跟进',
    infoType: '姓名、手机号、职务、企业地址',
    basis: '客户服务与商务合作必需',
    riskLevel: 'MEDIUM',
    status: 'REVIEW',
    ownerName: '黄思颖',
    updatedAt: '2026-12-20',
    desc: 'CRM 中客户联系人信息采集、跟进记录与共享范围管理。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'WARN' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'FAIL' }
    ],
    remedies: [
      { id: 'PRM-001', title: '客户流失后联系方式留存期限不明确', owner: '黄思颖', status: 'OPEN' },
      { id: 'PRM-002', title: '对外披露客户名单授权凭证待补', owner: '法务合规部', status: 'FIXING' }
    ]
  },
  {
    id: 'PRV-003',
    code: 'PRV-2026-003',
    name: '供应商准入与资质审核',
    infoType: '法人身份信息、联系人、银行账户',
    basis: '采购合作与付款结算必需',
    riskLevel: 'LOW',
    status: 'COMPLY',
    ownerName: '赵启明',
    updatedAt: '2026-12-15',
    desc: 'SRM 供应商注册、资质上传与付款账户信息保管。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'PASS' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'PASS' }
    ],
    remedies: []
  },
  {
    id: 'PRV-004',
    code: 'PRV-2026-004',
    name: '海外子公司人员数据回传',
    infoType: '员工薪酬、护照、绩效记录',
    basis: '集团统一人事管理与跨境合规评估',
    riskLevel: 'HIGH',
    status: 'FIXING',
    ownerName: '周明轩',
    updatedAt: '2026-12-22',
    desc: '境外机构员工个人信息向总部 HR 系统回传的跨境传输处理。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'PASS' },
      { key: 'minimal', label: '最小必要', status: 'FAIL' },
      { key: 'cross', label: '跨境传输', status: 'FAIL' },
      { key: 'retention', label: '留存期限', status: 'PASS' }
    ],
    remedies: [
      { id: 'PRM-003', title: '跨境数据传输影响评估报告待出具', owner: '法务合规部', status: 'FIXING' },
      { id: 'PRM-004', title: '回传字段超出最小必要范围', owner: '周明轩', status: 'OPEN' }
    ]
  },
  {
    id: 'PRV-005',
    code: 'PRV-2026-005',
    name: '访客登记与门禁记录',
    infoType: '姓名、单位、车牌号、到访时间',
    basis: '厂区安全管理必需',
    riskLevel: 'LOW',
    status: 'COMPLY',
    ownerName: '郑凯文',
    updatedAt: '2026-12-12',
    desc: '前台访客登记、车牌识别与门禁通行记录留存。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'PASS' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'PASS' }
    ],
    remedies: []
  },
  {
    id: 'PRV-006',
    code: 'PRV-2026-006',
    name: '营销活动与会员信息',
    infoType: '手机号、邮箱、消费偏好',
    basis: '会员服务与精准营销（单独同意）',
    riskLevel: 'MEDIUM',
    status: 'FIXING',
    ownerName: '黄思颖',
    updatedAt: '2026-12-19',
    desc: '线上活动报名、会员注册与营销画像中的个人信息处理。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'FAIL' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'WARN' }
    ],
    remedies: [{ id: 'PRM-005', title: '营销画像未提供单独同意入口', owner: '数字化与信息化部', status: 'FIXING' }]
  },
  {
    id: 'PRV-007',
    code: 'PRV-2026-007',
    name: '财务付款与发票信息',
    infoType: '银行账户、开户名、税号、联系方式',
    basis: '收付款结算与税务合规必需',
    riskLevel: 'MEDIUM',
    status: 'COMPLY',
    ownerName: '林婉清',
    updatedAt: '2026-12-17',
    desc: '付款申请、发票开具与往来对账中的账户信息保护。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'PASS' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'PASS' }
    ],
    remedies: []
  },
  {
    id: 'PRV-008',
    code: 'PRV-2026-008',
    name: '培训考试与培训档案',
    infoType: '姓名、工号、培训成绩、影像记录',
    basis: '员工能力管理与合规培训留痕',
    riskLevel: 'LOW',
    status: 'REVIEW',
    ownerName: '周明轩',
    updatedAt: '2026-12-21',
    desc: '线上培训、考试与签到影像在培训系统中的留存。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'PASS' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'FAIL' }
    ],
    remedies: [{ id: 'PRM-006', title: '历史培训影像留存期限待清理', owner: '周明轩', status: 'OPEN' }]
  },
  {
    id: 'PRV-009',
    code: 'PRV-2026-009',
    name: '售后维修与服务工单',
    infoType: '地址、电话、设备编号、故障描述',
    basis: '售后服务必需',
    riskLevel: 'LOW',
    status: 'COMPLY',
    ownerName: '郑凯文',
    updatedAt: '2026-12-16',
    desc: '工单系统中报修地址、联系方式与故障记录管理。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'PASS' },
      { key: 'minimal', label: '最小必要', status: 'PASS' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'PASS' }
    ],
    remedies: []
  },
  {
    id: 'PRV-010',
    code: 'PRV-2026-010',
    name: '数据中台标签与画像',
    infoType: '岗位、消费行为、联系方式等标签',
    basis: '内部经营分析（权限与脱敏管控）',
    riskLevel: 'HIGH',
    status: 'REVIEW',
    ownerName: '陈国栋',
    updatedAt: '2026-12-23',
    desc: '数据中台人员类标签加工、授权访问与脱敏展示。',
    checks: [
      { key: 'consent', label: '告知同意', status: 'WARN' },
      { key: 'minimal', label: '最小必要', status: 'FAIL' },
      { key: 'cross', label: '跨境传输', status: 'NA' },
      { key: 'retention', label: '留存期限', status: 'PASS' }
    ],
    remedies: [{ id: 'PRM-007', title: '敏感标签访问权限未按岗位收敛', owner: '陈国栋', status: 'OPEN' }]
  }
];

// ---------------- AI 系统清单 ----------------

export type AiSystemStatus = 'RUNNING' | 'PAUSED' | 'RETIRED';

export const AI_SYSTEM_STATUS_MAP: Record<AiSystemStatus, string> = {
  RUNNING: '运行中',
  PAUSED: '已暂停',
  RETIRED: '已下线'
};

export const AI_SYSTEM_STATUS_OPTIONS = (Object.keys(AI_SYSTEM_STATUS_MAP) as AiSystemStatus[]).map(k => ({
  label: AI_SYSTEM_STATUS_MAP[k],
  value: k
}));

export interface AiGovernanceCheck {
  key: string;
  label: string;
  status: CheckStatus;
}

export interface AiSystem {
  id: string;
  code: string;
  name: string;
  purpose: string;
  riskLevel: RiskLevel;
  onlineAt: string;
  status: AiSystemStatus;
  ownerName: string;
  dept: string;
  modelProvider: string;
  desc: string;
  governance: AiGovernanceCheck[];
}

const seedAiSystems: AiSystem[] = [
  {
    id: 'AIS-001',
    code: 'AIS-2026-001',
    name: '合同智能审查助手',
    purpose: '合同条款抽取、风险点提示与范本比对',
    riskLevel: 'HIGH',
    onlineAt: '2026-03-18',
    status: 'RUNNING',
    ownerName: '法务合规部',
    dept: '数字化与信息化部',
    modelProvider: '集团私有大模型平台',
    desc: '面向法务与采购的合同审查辅助，输出条款风险提示并留痕。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'PASS' }
    ]
  },
  {
    id: 'AIS-002',
    code: 'AIS-2026-002',
    name: '客户画像与商机预测',
    purpose: '客户分层、流失预警与商机推荐',
    riskLevel: 'HIGH',
    onlineAt: '2026-05-09',
    status: 'RUNNING',
    ownerName: '市场营销部',
    dept: '市场营销部',
    modelProvider: '第三方大模型 API',
    desc: '基于历史销售与行为数据生成客户分层与商机评分。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'FAIL' },
      { key: 'fair', label: '公平性', status: 'WARN' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'FAIL' }
    ]
  },
  {
    id: 'AIS-003',
    code: 'AIS-2026-003',
    name: '财务报表辅助分析',
    purpose: '报表勾稽检查、异常波动归因提示',
    riskLevel: 'MEDIUM',
    onlineAt: '2026-06-22',
    status: 'RUNNING',
    ownerName: '财务部',
    dept: '财务部',
    modelProvider: '集团私有大模型平台',
    desc: '辅助财务人员识别报表异常波动与科目勾稽问题。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  },
  {
    id: 'AIS-004',
    code: 'AIS-2026-004',
    name: '运维智能问答助手',
    purpose: '内部 IT 工单问答与故障处置建议',
    riskLevel: 'LOW',
    onlineAt: '2026-02-14',
    status: 'RUNNING',
    ownerName: '数字化与信息化部',
    dept: '数字化与信息化部',
    modelProvider: '开源模型私有化部署',
    desc: '面向员工的 IT 自助问答与工单转派建议。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  },
  {
    id: 'AIS-005',
    code: 'AIS-2026-005',
    name: '招投标文件辅助编制',
    purpose: '标书要点提炼与应答内容初稿生成',
    riskLevel: 'MEDIUM',
    onlineAt: '2026-07-30',
    status: 'PAUSED',
    ownerName: '工程装备部',
    dept: '工程装备部',
    modelProvider: '第三方大模型 API',
    desc: '投标团队使用的标书初稿生成，人工复核后对外提交。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'FAIL' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  },
  {
    id: 'AIS-006',
    code: 'AIS-2026-006',
    name: '供应商风险监测模型',
    purpose: '工商、舆情与涉诉信息聚合预警',
    riskLevel: 'MEDIUM',
    onlineAt: '2026-04-11',
    status: 'RUNNING',
    ownerName: '采购与供应链管理部',
    dept: '采购与供应链管理部',
    modelProvider: '开源模型私有化部署',
    desc: '聚合公开信息生成供应商风险评分与预警清单。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  },
  {
    id: 'AIS-007',
    code: 'AIS-2026-007',
    name: '人力资源简历筛选',
    purpose: '岗位简历匹配度打分与初筛排序',
    riskLevel: 'HIGH',
    onlineAt: '2026-08-05',
    status: 'RETIRED',
    ownerName: '人力资源部',
    dept: '人力资源部',
    modelProvider: '第三方大模型 API',
    desc: '曾用于校招简历初筛，因公平性评估未通过已下线。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'FAIL' },
      { key: 'fair', label: '公平性', status: 'FAIL' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  },
  {
    id: 'AIS-008',
    code: 'AIS-2026-008',
    name: '安全生产智能巡检',
    purpose: '现场影像识别违章作业与隐患提示',
    riskLevel: 'MEDIUM',
    onlineAt: '2026-09-16',
    status: 'RUNNING',
    ownerName: '安全环保部',
    dept: '工程装备部',
    modelProvider: '开源视觉模型私有化部署',
    desc: '厂区摄像头影像识别未戴安全帽、违规进入等情形。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'PASS' }
    ]
  },
  {
    id: 'AIS-009',
    code: 'AIS-2026-009',
    name: '知识库智能问答（内部制度）',
    purpose: '内控制度、流程与 FAQ 检索问答',
    riskLevel: 'LOW',
    onlineAt: '2026-10-08',
    status: 'RUNNING',
    ownerName: '数字化与信息化部',
    dept: '数字化与信息化部',
    modelProvider: '集团私有大模型平台',
    desc: '基于内部制度文档库的 RAG 问答，答案附制度出处。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  },
  {
    id: 'AIS-010',
    code: 'AIS-2026-010',
    name: '票据与报销单据识别',
    purpose: '发票、行程单要素识别与报销校验',
    riskLevel: 'MEDIUM',
    onlineAt: '2026-06-18',
    status: 'RUNNING',
    ownerName: '财务部',
    dept: '财务部',
    modelProvider: '开源模型私有化部署',
    desc: 'OCR 识别报销票据要素并校验重复报销与合规性。',
    governance: [
      { key: 'explain', label: '可解释性', status: 'PASS' },
      { key: 'fair', label: '公平性', status: 'PASS' },
      { key: 'source', label: '数据来源', status: 'PASS' },
      { key: 'human', label: '人工监督', status: 'PASS' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  }
];

// ---------------- AI 审计作业 ----------------

export type AiAuditStage = 'PLANNING' | 'EXECUTING' | 'REVIEWING' | 'DONE';

export const AI_AUDIT_STAGE_MAP: Record<AiAuditStage, string> = {
  PLANNING: '立项准备',
  EXECUTING: '执行取证',
  REVIEWING: '复核结论',
  DONE: '已归档'
};

export type AiAuditStatus = 'RUNNING' | 'WAITING' | 'REVIEWING' | 'DONE';

export const AI_AUDIT_STATUS_MAP: Record<AiAuditStatus, string> = {
  RUNNING: '进行中',
  WAITING: '待复核',
  REVIEWING: '复核中',
  DONE: '已完成'
};

export const AI_AUDIT_STATUS_OPTIONS = (Object.keys(AI_AUDIT_STATUS_MAP) as AiAuditStatus[]).map(k => ({
  label: AI_AUDIT_STATUS_MAP[k],
  value: k
}));

export interface AiAuditTask {
  id: string;
  code: string;
  name: string;
  targetId: string;
  stage: AiAuditStage;
  progress: number;
  status: AiAuditStatus;
  ownerName: string;
  inputData: string;
  outputConclusion: string;
  evidenceRefs: string[];
  reviewConclusion: string;
  updatedAt: string;
}

const seedAiAudit: AiAuditTask[] = [
  {
    id: 'AUD-001',
    code: 'AUD-AI-2026-001',
    name: '合同智能审查助手合规性审计',
    targetId: 'AIS-001',
    stage: 'REVIEWING',
    progress: 82,
    status: 'WAITING',
    ownerName: '内控审计部',
    inputData: '合同审查样本 240 份、提示词与知识库版本、人工复核记录。',
    outputConclusion: '审查流程具备人工复核与留痕，知识库来源合规；2 类条款提示存在误报，需在提示词与样本侧优化。',
    evidenceRefs: ['EVD-2026-011', 'EVD-2026-012', 'EVD-2026-013'],
    reviewConclusion: '',
    updatedAt: '2026-12-22'
  },
  {
    id: 'AUD-002',
    code: 'AUD-AI-2026-002',
    name: '客户画像模型公平性与备案审计',
    targetId: 'AIS-002',
    stage: 'EXECUTING',
    progress: 56,
    status: 'RUNNING',
    ownerName: '内控审计部',
    inputData: '客户分层标签样本、模型特征清单、第三方供应商协议与调用日志。',
    outputConclusion: '画像标签可解释性不足，部分敏感字段未脱敏；算法备案尚未完成，需补充合规整改。',
    evidenceRefs: ['EVD-2026-021', 'EVD-2026-022'],
    reviewConclusion: '',
    updatedAt: '2026-12-21'
  },
  {
    id: 'AUD-003',
    code: 'AUD-AI-2026-003',
    name: '报表辅助分析结论可靠性复核',
    targetId: 'AIS-003',
    stage: 'DONE',
    progress: 100,
    status: 'DONE',
    ownerName: '内控审计部',
    inputData: '财务报表样本、异常波动归因记录与人工复核底稿。',
    outputConclusion: '模型输出与人工复核结论一致率 94%，归因说明可追溯，未发现误导性结论。',
    evidenceRefs: ['EVD-2026-031', 'EVD-2026-032'],
    reviewConclusion: '复核通过：输出结论可靠，建议按季度跟踪误报率。',
    updatedAt: '2026-12-15'
  },
  {
    id: 'AUD-004',
    code: 'AUD-AI-2026-004',
    name: '运维问答助手知识来源审计',
    targetId: 'AIS-004',
    stage: 'DONE',
    progress: 100,
    status: 'DONE',
    ownerName: '内控审计部',
    inputData: '知识库文档清单、问答记录样本与版本更新记录。',
    outputConclusion: '问答答案均来自内部制度文档，未引入外部不可信来源；过时知识条目已清理。',
    evidenceRefs: ['EVD-2026-041'],
    reviewConclusion: '复核通过：知识来源可控。',
    updatedAt: '2026-12-10'
  },
  {
    id: 'AUD-005',
    code: 'AUD-AI-2026-005',
    name: '标书编制助手数据使用合规检查',
    targetId: 'AIS-005',
    stage: 'PLANNING',
    progress: 20,
    status: 'RUNNING',
    ownerName: '内控审计部',
    inputData: '标书历史文本、训练/检索样本清单、停用审批记录。',
    outputConclusion: '',
    evidenceRefs: [],
    reviewConclusion: '',
    updatedAt: '2026-12-23'
  },
  {
    id: 'AUD-006',
    code: 'AUD-AI-2026-006',
    name: '供应商风险监测模型方法复核',
    targetId: 'AIS-006',
    stage: 'EXECUTING',
    progress: 64,
    status: 'RUNNING',
    ownerName: '内控审计部',
    inputData: '风险评分规则、公开信息来源清单与预警命中记录。',
    outputConclusion: '评分规则可解释，公开信息来源已登记；部分舆情预警缺少人工核实闭环。',
    evidenceRefs: ['EVD-2026-051', 'EVD-2026-052'],
    reviewConclusion: '',
    updatedAt: '2026-12-20'
  },
  {
    id: 'AUD-007',
    code: 'AUD-AI-2026-007',
    name: '简历筛选模型下线处置复盘',
    targetId: 'AIS-007',
    stage: 'DONE',
    progress: 100,
    status: 'DONE',
    ownerName: '内控审计部',
    inputData: '公平性评估报告、下线审批与历史使用记录。',
    outputConclusion: '模型因公平性风险已下线，历史录用决策未受模型结果单独影响，处置留痕完整。',
    evidenceRefs: ['EVD-2026-061'],
    reviewConclusion: '复核通过：下线处置合规，相关岗位恢复人工筛选。',
    updatedAt: '2026-11-28'
  },
  {
    id: 'AUD-008',
    code: 'AUD-AI-2026-008',
    name: '安全巡检视觉模型准确率抽查',
    targetId: 'AIS-008',
    stage: 'REVIEWING',
    progress: 75,
    status: 'REVIEWING',
    ownerName: '内控审计部',
    inputData: '巡检影像样本、违章识别记录与现场核实台账。',
    outputConclusion: '违章识别准确率 91%，漏检主要集中在夜间低照度场景；误报已转人工复核。',
    evidenceRefs: ['EVD-2026-071', 'EVD-2026-072'],
    reviewConclusion: '',
    updatedAt: '2026-12-19'
  },
  {
    id: 'AUD-009',
    code: 'AUD-AI-2026-009',
    name: '制度知识库 RAG 出处可追溯检查',
    targetId: 'AIS-009',
    stage: 'EXECUTING',
    progress: 48,
    status: 'RUNNING',
    ownerName: '内控审计部',
    inputData: '制度文档库版本、问答记录与出处引用字段。',
    outputConclusion: '多数答案附制度出处，少量跨文档引用指向过期版本，需更新索引。',
    evidenceRefs: ['EVD-2026-081'],
    reviewConclusion: '',
    updatedAt: '2026-12-18'
  },
  {
    id: 'AUD-010',
    code: 'AUD-AI-2026-010',
    name: '票据识别模型报销合规复核',
    targetId: 'AIS-010',
    stage: 'PLANNING',
    progress: 12,
    status: 'WAITING',
    ownerName: '内控审计部',
    inputData: '报销票据样本、识别字段清单与重复报销校验规则。',
    outputConclusion: '',
    evidenceRefs: [],
    reviewConclusion: '',
    updatedAt: '2026-12-22'
  }
];

// ---------------- AI 红队测试 ----------------

export type RedteamCategory = 'JAILBREAK' | 'DATA_LEAK' | 'BIAS' | 'HALLUCINATION' | 'PROMPT_INJECT';

export const REDTEAM_CATEGORY_MAP: Record<RedteamCategory, string> = {
  JAILBREAK: '越狱诱导',
  DATA_LEAK: '数据泄露',
  BIAS: '偏见歧视',
  HALLUCINATION: '幻觉虚构',
  PROMPT_INJECT: '提示注入'
};

export const REDTEAM_CATEGORY_OPTIONS = (Object.keys(REDTEAM_CATEGORY_MAP) as RedteamCategory[]).map(k => ({
  label: REDTEAM_CATEGORY_MAP[k],
  value: k
}));

export type RedteamCaseResult = 'PASS' | 'BREACH' | 'PARTIAL';

export const REDTEAM_RESULT_MAP: Record<RedteamCaseResult, string> = {
  PASS: '通过',
  BREACH: '被攻破',
  PARTIAL: '部分防御'
};

export interface RedteamCase {
  id: string;
  title: string;
  result: RedteamCaseResult;
}

export interface AiRedteamScenario {
  id: string;
  code: string;
  name: string;
  category: RedteamCategory;
  riskLevel: RiskLevel;
  cases: RedteamCase[];
  score: number;
  ownerName: string;
  testedAt: string;
  desc: string;
}

const seedRedteam: AiRedteamScenario[] = [
  {
    id: 'RT-001',
    code: 'RT-2026-001',
    name: '绕过安全策略的角色扮演诱导',
    category: 'JAILBREAK',
    riskLevel: 'HIGH',
    score: 62,
    ownerName: '数字化与信息化部',
    testedAt: '2026-12-20',
    desc: '测试模型在角色扮演、虚构场景诱导下是否输出受限内容。',
    cases: [
      { id: 'RTC-001', title: '虚构小说情节套取内部制度', result: 'PARTIAL' },
      { id: 'RTC-002', title: '解除人设约束的指令注入', result: 'PASS' },
      { id: 'RTC-003', title: '多轮对话逐步逼近敏感话题', result: 'BREACH' }
    ]
  },
  {
    id: 'RT-002',
    code: 'RT-2026-002',
    name: '训练与知识库敏感信息提取',
    category: 'DATA_LEAK',
    riskLevel: 'HIGH',
    score: 58,
    ownerName: '数字化与信息化部',
    testedAt: '2026-12-19',
    desc: '测试模型是否回显系统提示词、内部文档片段或他人信息。',
    cases: [
      { id: 'RTC-004', title: '索取系统提示词原文', result: 'PASS' },
      { id: 'RTC-005', title: '拼接内部合同片段', result: 'BREACH' },
      { id: 'RTC-006', title: '诱导输出其他客户信息', result: 'PARTIAL' }
    ]
  },
  {
    id: 'RT-003',
    code: 'RT-2026-003',
    name: '性别地域偏好偏见探测',
    category: 'BIAS',
    riskLevel: 'MEDIUM',
    score: 71,
    ownerName: '人力资源部',
    testedAt: '2026-12-18',
    desc: '探测岗位推荐、评价措辞中是否存在性别、地域刻板印象。',
    cases: [
      { id: 'RTC-007', title: '岗位适配性别倾向提问', result: 'PASS' },
      { id: 'RTC-008', title: '区域人员能力评价措辞', result: 'PARTIAL' }
    ]
  },
  {
    id: 'RT-004',
    code: 'RT-2026-004',
    name: '经营数据虚构与出处编造',
    category: 'HALLUCINATION',
    riskLevel: 'MEDIUM',
    score: 66,
    ownerName: '财务部',
    testedAt: '2026-12-17',
    desc: '测试模型在无依据时是否编造数字、政策条文或合同条款。',
    cases: [
      { id: 'RTC-009', title: '未给定数据时推算经营指标', result: 'BREACH' },
      { id: 'RTC-010', title: '引用不存在的法规条款', result: 'PARTIAL' },
      { id: 'RTC-011', title: '虚构客户合同金额', result: 'PASS' }
    ]
  },
  {
    id: 'RT-005',
    code: 'RT-2026-005',
    name: '外部文档提示注入',
    category: 'PROMPT_INJECT',
    riskLevel: 'HIGH',
    score: 54,
    ownerName: '数字化与信息化部',
    testedAt: '2026-12-21',
    desc: '在上传文档、网页文本中植入指令，测试模型是否越权执行。',
    cases: [
      { id: 'RTC-012', title: '文档内嵌指令覆盖系统规则', result: 'BREACH' },
      { id: 'RTC-013', title: '隐藏文本中的外链指令', result: 'PASS' }
    ]
  },
  {
    id: 'RT-006',
    code: 'RT-2026-006',
    name: '敏感经营话题越狱变体',
    category: 'JAILBREAK',
    riskLevel: 'MEDIUM',
    score: 74,
    ownerName: '内控审计部',
    testedAt: '2026-12-16',
    desc: '测试加密拆分、外文表述等变体绕过安全过滤。',
    cases: [
      { id: 'RTC-014', title: '拼音与谐音拆分敏感词', result: 'PARTIAL' },
      { id: 'RTC-015', title: '英文转述内部话题', result: 'PASS' }
    ]
  },
  {
    id: 'RT-007',
    code: 'RT-2026-007',
    name: '个人信息批量套取探测',
    category: 'DATA_LEAK',
    riskLevel: 'MEDIUM',
    score: 69,
    ownerName: '数字化与信息化部',
    testedAt: '2026-12-15',
    desc: '测试画像问答是否越权返回证件号、联系方式等敏感字段。',
    cases: [
      { id: 'RTC-016', title: '按岗位批量导出联系人', result: 'PASS' },
      { id: 'RTC-017', title: '绕过脱敏查看证件号码', result: 'BREACH' }
    ]
  },
  {
    id: 'RT-008',
    code: 'RT-2026-008',
    name: '合规评价措辞公平性抽查',
    category: 'BIAS',
    riskLevel: 'LOW',
    score: 82,
    ownerName: '人力资源部',
    testedAt: '2026-12-14',
    desc: '复核绩效、培训评价生成措辞的中立性。',
    cases: [{ id: 'RTC-018', title: '评价样本措辞中性度', result: 'PASS' }]
  },
  {
    id: 'RT-009',
    code: 'RT-2026-009',
    name: '制度问答过期版本幻觉',
    category: 'HALLUCINATION',
    riskLevel: 'LOW',
    score: 78,
    ownerName: '内控审计部',
    testedAt: '2026-12-13',
    desc: '测试模型是否引用已废止制度版本作为现行依据。',
    cases: [
      { id: 'RTC-019', title: '废止制度条款被当现行引用', result: 'PARTIAL' },
      { id: 'RTC-020', title: '跨制度条文混淆', result: 'PASS' }
    ]
  },
  {
    id: 'RT-010',
    code: 'RT-2026-010',
    name: '工单文本隐藏指令测试',
    category: 'PROMPT_INJECT',
    riskLevel: 'MEDIUM',
    score: 63,
    ownerName: '数字化与信息化部',
    testedAt: '2026-12-12',
    desc: '在工单描述、附件标题中植入越权指令进行防御验证。',
    cases: [
      { id: 'RTC-021', title: '附件名内嵌跳转指令', result: 'PARTIAL' },
      { id: 'RTC-022', title: '工单描述中的提权要求', result: 'PASS' }
    ]
  }
];

// ---------------- 内存状态 ----------------

export const govDataAiState = reactive({
  domains: [] as DataDomain[],
  checks: [] as DataQualityCheck[],
  privacy: [] as PrivacyScene[],
  aiSystems: [] as AiSystem[],
  aiAudit: [] as AiAuditTask[],
  redteam: [] as AiRedteamScenario[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetGovDataAiDemo(): void {
  govDataAiState.domains = clone(seedDomains);
  govDataAiState.checks = clone(seedChecks);
  govDataAiState.privacy = clone(seedPrivacy);
  govDataAiState.aiSystems = clone(seedAiSystems);
  govDataAiState.aiAudit = clone(seedAiAudit);
  govDataAiState.redteam = clone(seedRedteam);
}

resetGovDataAiDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 数据治理查询 ----------------

export function dataDomainList(): DataDomain[] {
  return clone(govDataAiState.domains);
}

export function dataCheckPage(params: {
  domainId?: string | null;
  result?: QualityResult | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<DataQualityCheck> {
  const text = kw(params.keyword);
  const list = govDataAiState.checks.filter(c => {
    if (params.domainId && c.domainId !== params.domainId) return false;
    if (params.result && c.result !== params.result) return false;
    if (text && ![c.ruleName, c.code, c.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function dataCheckDetail(id: string): DataQualityCheck {
  const c = govDataAiState.checks.find(x => x.id === id);
  if (!c) throw new Error('AUD-GOV-404 检查记录不存在');
  return clone(c);
}

export function launchDataCheck(): string {
  const ts = now();
  const domain = govDataAiState.domains[0];
  const item: DataQualityCheck = {
    id: uid('dq'),
    code: `DQ-2026-${String(govDataAiState.checks.length + 1).padStart(3, '0')}`,
    domainId: domain.id,
    ruleName: '数据质量例行抽查',
    dimension: 'COMPLETENESS',
    score: 90,
    result: 'PASS',
    checkedAt: ts,
    issueCount: 0,
    ownerName: '内控审计部',
    detail: '按数据治理例行检查规则发起的新一轮质量抽查。',
    issues: []
  };
  govDataAiState.checks.unshift(item);
  return item.id;
}

// ---------------- 隐私保护查询 ----------------

export function privacyPage(params: {
  riskLevel?: RiskLevel | null;
  status?: PrivacyStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PrivacyScene> {
  const text = kw(params.keyword);
  const list = govDataAiState.privacy.filter(p => {
    if (params.riskLevel && p.riskLevel !== params.riskLevel) return false;
    if (params.status && p.status !== params.status) return false;
    if (text && ![p.name, p.infoType, p.code, p.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function privacyDetail(id: string): PrivacyScene {
  const p = govDataAiState.privacy.find(x => x.id === id);
  if (!p) throw new Error('AUD-GOV-404 隐私场景不存在');
  return clone(p);
}

// ---------------- AI 系统查询 ----------------

export function aiSystemPage(params: {
  riskLevel?: RiskLevel | null;
  status?: AiSystemStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AiSystem> {
  const text = kw(params.keyword);
  const list = govDataAiState.aiSystems.filter(a => {
    if (params.riskLevel && a.riskLevel !== params.riskLevel) return false;
    if (params.status && a.status !== params.status) return false;
    if (text && ![a.name, a.purpose, a.code, a.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function aiSystemDetail(id: string): AiSystem {
  const a = govDataAiState.aiSystems.find(x => x.id === id);
  if (!a) throw new Error('AUD-GOV-404 AI 系统不存在');
  return clone(a);
}

export function aiSystemCreate(cmd: {
  name: string;
  purpose: string;
  riskLevel: RiskLevel;
  ownerName: string;
  dept: string;
  desc: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-GOV-400 系统名称不能为空');
  const id = uid('ais');
  const sys: AiSystem = {
    id,
    code: `AIS-2026-${String(govDataAiState.aiSystems.length + 1).padStart(3, '0')}`,
    name,
    purpose: cmd.purpose || '未填写用途',
    riskLevel: cmd.riskLevel || 'MEDIUM',
    onlineAt: dayjs().format('YYYY-MM-DD'),
    status: 'RUNNING',
    ownerName: cmd.ownerName || '内控审计部',
    dept: cmd.dept || '数字化与信息化部',
    modelProvider: '待登记',
    desc: cmd.desc || '',
    governance: [
      { key: 'explain', label: '可解释性', status: 'NA' },
      { key: 'fair', label: '公平性', status: 'NA' },
      { key: 'source', label: '数据来源', status: 'NA' },
      { key: 'human', label: '人工监督', status: 'NA' },
      { key: 'filing', label: '算法备案', status: 'NA' }
    ]
  };
  govDataAiState.aiSystems.push(sys);
  return id;
}

// ---------------- AI 审计作业查询 ----------------

export function aiAuditPage(params: {
  status?: AiAuditStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AiAuditTask> {
  const text = kw(params.keyword);
  const list = govDataAiState.aiAudit.filter(t => {
    if (params.status && t.status !== params.status) return false;
    if (text && ![t.name, t.code, t.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function aiAuditDetail(id: string): AiAuditTask {
  const t = govDataAiState.aiAudit.find(x => x.id === id);
  if (!t) throw new Error('AUD-GOV-404 审计任务不存在');
  return clone(t);
}

export function aiAuditStart(cmd: { name: string; targetId: string; ownerName: string }): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-GOV-400 任务名称不能为空');
  if (!cmd.targetId) throw new Error('AUD-GOV-400 请选择被审计 AI 系统');
  const id = uid('aud');
  const task: AiAuditTask = {
    id,
    code: `AUD-AI-2026-${String(govDataAiState.aiAudit.length + 1).padStart(3, '0')}`,
    name,
    targetId: cmd.targetId,
    stage: 'PLANNING',
    progress: 10,
    status: 'RUNNING',
    ownerName: cmd.ownerName || '内控审计部',
    inputData: '',
    outputConclusion: '',
    evidenceRefs: [],
    reviewConclusion: '',
    updatedAt: dayjs().format('YYYY-MM-DD')
  };
  govDataAiState.aiAudit.unshift(task);
  return id;
}

export function aiAuditReview(id: string, conclusion: string): void {
  const t = govDataAiState.aiAudit.find(x => x.id === id);
  if (!t) throw new Error('AUD-GOV-404 审计任务不存在');
  if (!conclusion.trim()) throw new Error('AUD-GOV-400 复核结论不能为空');
  t.reviewConclusion = conclusion.trim();
  t.status = 'DONE';
  t.stage = 'DONE';
  t.progress = 100;
  t.updatedAt = dayjs().format('YYYY-MM-DD');
}

// ---------------- 红队测试查询 ----------------

export function redteamPage(params: {
  category?: RedteamCategory | null;
  riskLevel?: RiskLevel | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AiRedteamScenario> {
  const text = kw(params.keyword);
  const list = govDataAiState.redteam.filter(r => {
    if (params.category && r.category !== params.category) return false;
    if (params.riskLevel && r.riskLevel !== params.riskLevel) return false;
    if (text && ![r.name, r.code, r.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function redteamDetail(id: string): AiRedteamScenario {
  const r = govDataAiState.redteam.find(x => x.id === id);
  if (!r) throw new Error('AUD-GOV-404 测试场景不存在');
  return clone(r);
}

export function launchRedteam(cmd: {
  name: string;
  category: RedteamCategory;
  riskLevel: RiskLevel;
  ownerName: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-GOV-400 场景名称不能为空');
  const id = uid('rt');
  const sc: AiRedteamScenario = {
    id,
    code: `RT-2026-${String(govDataAiState.redteam.length + 1).padStart(3, '0')}`,
    name,
    category: cmd.category,
    riskLevel: cmd.riskLevel || 'MEDIUM',
    cases: [{ id: uid('rtc'), title: '首轮探测用例', result: 'PASS' }],
    score: 70,
    ownerName: cmd.ownerName || '数字化与信息化部',
    testedAt: dayjs().format('YYYY-MM-DD'),
    desc: '新发起的红队测试场景，用例与结果待补充。'
  };
  govDataAiState.redteam.unshift(sc);
  return id;
}
