/**
 * 20261227-chenweihua：AUDIT-TOP-TIER 3.0 L1「境外审计」差异化标杆工作台数据层。
 *
 * 边界与口径：
 * 1. 本文件为 bench/overseas 目录自包含演示数据，全部新演示 ID 使用 `ovsb-` 前缀，
 *    不修改、不引用写入既有 demo ID（仅只读引用 special-catalog 的 P-xx 程序编号与目录口径）。
 * 2. 全部为前端演示内存态，刷新页面后复位；不发起任何后端请求。
 * 3. 金额严格分口径命名：
 *    - 项目涉及金额 / 问题金额：special-catalog `special/overseas` 专项台账口径（运行时求和）；
 *    - 合规筛查涉及金额、税务风险敞口测算、境外资产账面值、跨境支付金额、外币敞口：
 *      均为本标杆穿透模块的独立演示口径，标签显式区分，不与专项台账金额混用。
 * 4. 所有 AI 研判均为基于本文件种子的确定性规则计算，不伪造后端调用，只给建议、不改业务事实。
 */
import { reactive } from 'vue';
import { escapeHtml } from '../../../demo/ext/depth-C10';
import type { SpecialProgramDef, SpecialTypeDef } from '../../../demo/ext/special-expansion-types';

// ---------------- 通用类型与字典 ----------------

export type OvsLevel = 'HIGH' | 'MID' | 'LOW';

export const OVS_LEVEL_MAP: Record<OvsLevel, string> = {
  HIGH: '高',
  MID: '中',
  LOW: '低'
};

export const OVS_LEVEL_OPTIONS: Array<{ label: string; value: OvsLevel }> = [
  { label: '高风险', value: 'HIGH' },
  { label: '中风险', value: 'MID' },
  { label: '低风险', value: 'LOW' }
];

export function levelTagType(level: OvsLevel): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

/** 万元金额格式化（千分位、保留 1 位小数） */
export function fmtWan(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString('zh-CN', { maximumFractionDigits: 1 });
}

/** 百分比格式化 */
export function fmtPct(n: number, digits = 1): string {
  return `${(Number.isFinite(n) ? n : 0).toFixed(digits)}%`;
}

// ---------------- 1. 境外机构 / 项目分布与风险画像 ----------------

export type OvsOrgType = 'SUBSIDIARY' | 'BRANCH' | 'REP_OFFICE' | 'PROJECT' | 'JV';
export type OvsEntityStatus = 'OPERATING' | 'SETUP' | 'LOSS' | 'WINDING';

export const OVS_ORG_TYPE_MAP: Record<OvsOrgType, string> = {
  SUBSIDIARY: '全资子公司',
  BRANCH: '分公司',
  REP_OFFICE: '代表处',
  PROJECT: '境外项目部',
  JV: '合资公司'
};

export const OVS_ENTITY_STATUS_MAP: Record<OvsEntityStatus, string> = {
  OPERATING: '正常运营',
  SETUP: '筹建中',
  LOSS: '持续亏损',
  WINDING: '清算注销'
};

export interface OvsEntity {
  id: string;
  code: string;
  name: string;
  country: string;
  region: string;
  beltRoad: boolean;
  orgType: OvsOrgType;
  stakePct: number;
  status: OvsEntityStatus;
  /** 国别/机构综合风险热度 0-100（确定性演示评分） */
  riskScore: number;
  headcount: number;
  currency: string;
  manager: string;
  established: string;
  note: string;
}

export const OVS_REGION_ORDER = ['东南亚', '南亚', '中东', '中亚', '非洲', '欧洲', '拉美', '大洋洲'];

export const OVS_ENTITIES: OvsEntity[] = [
  {
    id: 'ovsb-ent-01',
    code: 'OVSB-ENT-01',
    name: '新加坡贸易与采购平台公司',
    country: '新加坡',
    region: '东南亚',
    beltRoad: true,
    orgType: 'SUBSIDIARY',
    stakePct: 100,
    status: 'OPERATING',
    riskScore: 62,
    headcount: 46,
    currency: 'SGD',
    manager: '陈立群',
    established: '2016-05',
    note: '集团东南亚贸易、采购与资金中转平台，关联交易与转让定价为审计重点'
  },
  {
    id: 'ovsb-ent-02',
    code: 'OVSB-ENT-02',
    name: '印尼苏拉威西矿业项目公司',
    country: '印度尼西亚',
    region: '东南亚',
    beltRoad: true,
    orgType: 'PROJECT',
    stakePct: 65,
    status: 'LOSS',
    riskScore: 81,
    headcount: 210,
    currency: 'IDR',
    manager: '周慕白',
    established: '2019-09',
    note: '镍矿开采与冶炼一体化项目，建设期超支、当地融资与环保合规风险集中'
  },
  {
    id: 'ovsb-ent-03',
    code: 'OVSB-ENT-03',
    name: '吉隆坡工程承包项目部',
    country: '马来西亚',
    region: '东南亚',
    beltRoad: true,
    orgType: 'PROJECT',
    stakePct: 100,
    status: 'OPERATING',
    riskScore: 58,
    headcount: 120,
    currency: 'MYR',
    manager: '林建岳',
    established: '2021-03',
    note: '轨道交通土建分包项目，变更索赔与当地分包管理为关注事项'
  },
  {
    id: 'ovsb-ent-04',
    code: 'OVSB-ENT-04',
    name: '中巴经济走廊电站项目部',
    country: '巴基斯坦',
    region: '南亚',
    beltRoad: true,
    orgType: 'PROJECT',
    stakePct: 100,
    status: 'OPERATING',
    riskScore: 84,
    headcount: 340,
    currency: 'PKR',
    manager: '林知夏',
    established: '2018-11',
    note: '大型电站 EPC 项目，地缘安全、汇率贬值与业主回款风险较高'
  },
  {
    id: 'ovsb-ent-05',
    code: 'OVSB-ENT-05',
    name: '迪拜中东区域销售代表处',
    country: '阿联酋',
    region: '中东',
    beltRoad: true,
    orgType: 'REP_OFFICE',
    stakePct: 100,
    status: 'OPERATING',
    riskScore: 47,
    headcount: 18,
    currency: 'AED',
    manager: '孙若彤',
    established: '2015-02',
    note: '海湾区域市场开拓与代理商管理窗口，代理商佣金筛查重点'
  },
  {
    id: 'ovsb-ent-06',
    code: 'OVSB-ENT-06',
    name: '利雅得工程建设有限公司',
    country: '沙特阿拉伯',
    region: '中东',
    beltRoad: true,
    orgType: 'SUBSIDIARY',
    stakePct: 70,
    status: 'OPERATING',
    riskScore: 66,
    headcount: 156,
    currency: 'SAR',
    manager: '钱伯钧',
    established: '2017-08',
    note: '覆盖沙特及海湾工程承包，沙特化用工（Saudization）与签证合规需关注'
  },
  {
    id: 'ovsb-ent-07',
    code: 'OVSB-ENT-07',
    name: '拉各斯西非矿业有限公司',
    country: '尼日利亚',
    region: '非洲',
    beltRoad: true,
    orgType: 'SUBSIDIARY',
    stakePct: 80,
    status: 'LOSS',
    riskScore: 88,
    headcount: 260,
    currency: 'NGN',
    manager: '赵启明',
    established: '2014-12',
    note: '矿业与贸易业务，外汇管制、资金回流、安全与税务合规风险叠加'
  },
  {
    id: 'ovsb-ent-08',
    code: 'OVSB-ENT-08',
    name: '卢本巴希铜钴矿项目公司',
    country: '刚果（金）',
    region: '非洲',
    beltRoad: true,
    orgType: 'JV',
    stakePct: 55,
    status: 'OPERATING',
    riskScore: 91,
    headcount: 420,
    currency: 'CDF',
    manager: '吴铁军',
    established: '2013-06',
    note: '铜钴矿合资项目，矿权登记、税费、社区关系与安保投入为高风险领域'
  },
  {
    id: 'ovsb-ent-09',
    code: 'OVSB-ENT-09',
    name: '阿拉木图中亚分公司',
    country: '哈萨克斯坦',
    region: '中亚',
    beltRoad: true,
    orgType: 'BRANCH',
    stakePct: 100,
    status: 'OPERATING',
    riskScore: 53,
    headcount: 32,
    currency: 'KZT',
    manager: '阿依古丽',
    established: '2019-04',
    note: '中亚设备销售与售后服务网点，当地税收优惠适用待复核'
  },
  {
    id: 'ovsb-ent-10',
    code: 'OVSB-ENT-10',
    name: '慕尼黑欧洲研发中心',
    country: '德国',
    region: '欧洲',
    beltRoad: false,
    orgType: 'SUBSIDIARY',
    stakePct: 100,
    status: 'OPERATING',
    riskScore: 39,
    headcount: 88,
    currency: 'EUR',
    manager: '李微澜',
    established: '2012-10',
    note: '研发与数据合规中心，GDPR 数据跨境、当地用工与跨境担保为关注事项'
  },
  {
    id: 'ovsb-ent-11',
    code: 'OVSB-ENT-11',
    name: '圣保罗南美装配制造合资公司',
    country: '巴西',
    region: '拉美',
    beltRoad: false,
    orgType: 'JV',
    stakePct: 51,
    status: 'LOSS',
    riskScore: 72,
    headcount: 175,
    currency: 'BRL',
    manager: '郑好',
    established: '2016-07',
    note: '装备本地化装配合资企业，税务体系复杂、合资协议与出资凭证待核对'
  },
  {
    id: 'ovsb-ent-12',
    code: 'OVSB-ENT-12',
    name: '珀斯资源投资合伙企业',
    country: '澳大利亚',
    region: '大洋洲',
    beltRoad: false,
    orgType: 'JV',
    stakePct: 40,
    status: 'OPERATING',
    riskScore: 44,
    headcount: 24,
    currency: 'AUD',
    manager: '何知远',
    established: '2018-02',
    note: '资源类财务投资平台，投后分红、权益变动与境外担保授权为检查重点'
  }
];

export interface OvsRegionStat {
  region: string;
  count: number;
  high: number;
  headcount: number;
  avgScore: number;
}

export function regionStats(rows: OvsEntity[] = OVS_ENTITIES): OvsRegionStat[] {
  return OVS_REGION_ORDER.map(region => {
    const list = rows.filter(r => r.region === region);
    if (!list.length) return { region, count: 0, high: 0, headcount: 0, avgScore: 0 };
    return {
      region,
      count: list.length,
      high: list.filter(r => r.riskScore >= 80).length,
      headcount: list.reduce((s, r) => s + r.headcount, 0),
      avgScore: Math.round(list.reduce((s, r) => s + r.riskScore, 0) / list.length)
    };
  }).filter(r => r.count > 0);
}

export function entityTypeStats(rows: OvsEntity[] = OVS_ENTITIES): Array<{ type: OvsOrgType; count: number }> {
  return (Object.keys(OVS_ORG_TYPE_MAP) as OvsOrgType[]).map(type => ({
    type,
    count: rows.filter(r => r.orgType === type).length
  }));
}

export function filterEntities(
  rows: OvsEntity[],
  q: { region: string | null; orgType: OvsOrgType | null; level: OvsLevel | null; keyword: string }
): OvsEntity[] {
  const text = q.keyword.trim().toLowerCase();
  return rows.filter(r => {
    if (q.region && r.region !== q.region) return false;
    if (q.orgType && r.orgType !== q.orgType) return false;
    if (q.level) {
      let lv: OvsLevel = 'LOW';
      if (r.riskScore >= 80) lv = 'HIGH';
      else if (r.riskScore >= 60) lv = 'MID';
      if (lv !== q.level) return false;
    }
    if (text && ![r.name, r.country, r.code, r.manager, r.note].some(v => v.toLowerCase().includes(text))) {
      return false;
    }
    return true;
  });
}

// ---------------- 2. 跨境合规筛查矩阵 ----------------

export type OvsComplianceResult = 'HIT' | 'WATCH' | 'PASS' | 'PENDING';

export const OVS_COMPLIANCE_RESULT_MAP: Record<OvsComplianceResult, string> = {
  HIT: '命中异常',
  WATCH: '关注事项',
  PASS: '检查通过',
  PENDING: '待检查'
};

export const OVS_COMPLIANCE_RESULT_OPTIONS: Array<{ label: string; value: OvsComplianceResult }> = [
  { label: '命中异常', value: 'HIT' },
  { label: '关注事项', value: 'WATCH' },
  { label: '检查通过', value: 'PASS' },
  { label: '待检查', value: 'PENDING' }
];

export interface OvsComplianceItem {
  id: string;
  domain: string;
  law: string;
  scope: string;
  checkItem: string;
  result: OvsComplianceResult;
  level: OvsLevel;
  hits: number;
  /** 筛查涉及金额（合规筛查口径，万元），非问题金额 */
  amountWan: number;
  owner: string;
  dueDate: string;
  programCode: string;
  finding: string;
  evidenceReady: string[];
  evidenceMissing: string[];
}

export const OVS_COMPLIANCE: OvsComplianceItem[] = [
  {
    id: 'ovsb-cmp-01',
    domain: '反商业贿赂（FCPA）',
    law: '美国《海外反腐败法》(FCPA) 账簿与内控条款',
    scope: '印尼、巴基斯坦、阿联酋代理商及第三方',
    checkItem: '代理商佣金率、服务费与尽调记录筛查',
    result: 'HIT',
    level: 'HIGH',
    hits: 3,
    amountWan: 12800,
    owner: '国际业务部合规处·白菲菲',
    dueDate: '2027-01-20',
    programCode: 'P-03',
    finding:
      '3 家代理商佣金率达合同额 12%—15%（显著高于行业 3%—6% 区间），其中 2 家无尽职调查与反贿赂条款，付款路径经第三方账户中转，存在 FCPA 账簿记录与贿赂风险。',
    evidenceReady: ['代理商合同与付款凭证', '佣金比例测算表', '制裁名单初筛记录'],
    evidenceMissing: [
      '代理商最终受益人穿透资料',
      '第三方尽调报告与合规承诺函',
      '佣金对应的真实服务交付证明',
      '付款审批全流程底稿'
    ]
  },
  {
    id: 'ovsb-cmp-02',
    domain: '反商业贿赂（FCPA）',
    law: 'FCPA 礼品、招待与政治捐赠条款',
    scope: '中东、非洲区域机构',
    checkItem: '礼品招待、捐赠赞助与政府往来支出检查',
    result: 'WATCH',
    level: 'MID',
    hits: 2,
    amountWan: 860,
    owner: '合规处·白菲菲',
    dueDate: '2027-01-31',
    programCode: 'P-03',
    finding: '2 笔向当地商会与行业协会的赞助未留存受益人和用途证明，礼品招待台账未登记公职人员身份信息。',
    evidenceReady: ['费用报销单与发票', '礼品招待制度'],
    evidenceMissing: ['受赠方身份与受益证明', '事前审批记录', '公职人员识别筛查记录']
  },
  {
    id: 'ovsb-cmp-03',
    domain: '反商业贿赂（UKBA）',
    law: '英国《反贿赂法》(UK Bribery Act 2010) 充分程序原则',
    scope: '巴西合资公司、新加坡平台',
    checkItem: '并购合资第三方与关联代理合规尽调',
    result: 'WATCH',
    level: 'MID',
    hits: 1,
    amountWan: 6400,
    owner: '法务合规部·周琳',
    dueDate: '2027-02-15',
    programCode: 'P-03',
    finding: '巴西合资项目少数股东及当地代理的反贿赂尽调报告未按 UKBA 充分程序要求更新，合规培训覆盖率 76%。',
    evidenceReady: ['合资协议', '既有尽调摘要'],
    evidenceMissing: ['按 UKBA 六原则更新的风险评估', '第三方合规承诺与审计权条款', '年度合规培训签到与测试记录']
  },
  {
    id: 'ovsb-cmp-04',
    domain: '当地反腐败法',
    law: '印尼《反腐败法》、尼日利亚《经济与金融犯罪委员会法》',
    scope: '印尼苏拉威西、尼日利亚拉各斯',
    checkItem: '政府许可、清关与社区关系支出合规检查',
    result: 'HIT',
    level: 'HIGH',
    hits: 2,
    amountWan: 6400,
    owner: '海外矿业板块·赫连铮',
    dueDate: '2027-01-10',
    programCode: 'P-03',
    finding:
      '矿业项目 2 笔许可证办理与清关费用以“咨询费”名义支付至当地个人控制账户，缺少服务成果与发票，存在当地反贿赂与洗钱风险。',
    evidenceReady: ['付款审批单', '许可办理进度表'],
    evidenceMissing: ['咨询服务合同与交付物', '收款方身份及关联关系核查', '当地律师合规意见', '退款或补证方案']
  },
  {
    id: 'ovsb-cmp-05',
    domain: '制裁与出口管制',
    law: 'OFAC/EU/UN 制裁名单、中国《反外国制裁法》与出口管制法规',
    scope: '全部境外交易对手、代理商、最终受益人',
    checkItem: '名单筛查（交易前 + 定期复筛）与出口管制物项核查',
    result: 'HIT',
    level: 'HIGH',
    hits: 2,
    amountWan: 28000,
    owner: '合规处·名单筛查岗',
    dueDate: '2026-12-31',
    programCode: 'P-03',
    finding:
      '2 个交易对手的最终受益人在制裁名单模糊匹配中命中（未完成人工复核即已付款），涉及合同/交易规模约 2.8 亿元；1 批双用途设备出口未取得最终用户声明。',
    evidenceReady: ['名单筛查日志', '合同与付款台账'],
    evidenceMissing: [
      '命中项人工复核与放行记录',
      '最终受益人穿透股权图',
      '出口管制分类与许可文件',
      '可疑交易冻结与上报记录'
    ]
  },
  {
    id: 'ovsb-cmp-06',
    domain: '制裁与出口管制',
    law: '两用物项出口管制条例及目的地国再出口规则',
    scope: '巴基斯坦电站、刚果（金）矿项目',
    checkItem: '双用途设备与技术资料出口合规',
    result: 'WATCH',
    level: 'MID',
    hits: 1,
    amountWan: 5300,
    owner: '国际工程公司·铁中棠',
    dueDate: '2027-02-28',
    programCode: 'P-03',
    finding: '1 批次工业控制设备技术参数可能落入管制清单，最终用户与最终用途证明不完整，转口安排未评估再出口管制。',
    evidenceReady: ['设备清单与报关单'],
    evidenceMissing: ['物项分类判定意见', '最终用户/最终用途声明', '再出口合规评估']
  },
  {
    id: 'ovsb-cmp-07',
    domain: '数据跨境合规',
    law: '欧盟 GDPR、中国《个人信息保护法》数据出境规则及当地数据法',
    scope: '德国研发中心、新加坡平台、欧洲客户数据',
    checkItem: '个人数据与研发数据跨境传输评估、标准合同与同意记录',
    result: 'HIT',
    level: 'MID',
    hits: 1,
    amountWan: 15600,
    owner: '欧洲研发中心合规部·顾曼桢',
    dueDate: '2027-01-25',
    programCode: 'P-03',
    finding:
      '研发中心客户与员工数据传输至境内总部未完成 GDPR 传输影响评估（TIA）与中国侧数据出境合规路径，涉及业务数据处理规模约 1.56 亿元口径。',
    evidenceReady: ['数据流转图', '隐私政策文本'],
    evidenceMissing: [
      'TIA 评估报告',
      '标准合同条款（SCC）签署版',
      '个人信息主体同意与告知记录',
      '数据本地化与访问权限日志'
    ]
  },
  {
    id: 'ovsb-cmp-08',
    domain: '数据跨境合规',
    law: '境外 ERP/财务数据回传境内安全评估要求',
    scope: '全部境外机构财务与业务系统',
    checkItem: '境外系统数据回传清单、加密与最小化传输',
    result: 'PENDING',
    level: 'LOW',
    hits: 0,
    amountWan: 0,
    owner: '信息化部·数据安全岗',
    dueDate: '2027-03-15',
    programCode: 'P-06',
    finding: '尚未完成境外 ERP 数据回传目录梳理与安全评估，需在远程审计取数前明确数据出境合规路径。',
    evidenceReady: [],
    evidenceMissing: ['数据出境目录与字段分级', '传输加密与访问控制说明', '安全评估或标准合同备案材料']
  },
  {
    id: 'ovsb-cmp-09',
    domain: '劳工合规',
    law: '当地劳动法、工会与解雇保护规定（中东、非洲、欧洲）',
    scope: '沙特、尼日利亚、刚果（金）、德国机构',
    checkItem: '劳动合同、加班工资、工会协商与当地化用工比例',
    result: 'HIT',
    level: 'MID',
    hits: 4,
    amountWan: 2100,
    owner: '人力资源部·吴丽华',
    dueDate: '2027-02-10',
    programCode: 'P-07',
    finding:
      '4 家机构存在当地雇员劳动合同模板未按当地法更新、加班记录与工资单不一致、沙特化用工比例不足等问题，涉及薪酬支出约 2,100 万元。',
    evidenceReady: ['人员花名册', '工资发放流水'],
    evidenceMissing: ['当地律师劳动合规意见', '加班审批与考勤原始记录', '工会协商与解雇补偿测算']
  },
  {
    id: 'ovsb-cmp-10',
    domain: '劳工合规',
    law: '签证、工作许可与外派人员管理规定',
    scope: '巴基斯坦、尼日利亚、沙特、刚果（金）外派人员',
    checkItem: '工作签证/许可有效性与岗位匹配',
    result: 'WATCH',
    level: 'MID',
    hits: 3,
    amountWan: 0,
    owner: '人力资源部·外派管理岗',
    dueDate: '2026-12-31',
    programCode: 'P-07',
    finding: '3 名外派人员存在签证临近到期、持商务签上岗或工作许可岗位不符情形，详见“人员派遣与外派合规”模块。',
    evidenceReady: ['外派人员台账', '护照签证复印件'],
    evidenceMissing: ['签证续签受理回执', '工作许可与岗位匹配证明', '入境出境记录']
  },
  {
    id: 'ovsb-cmp-11',
    domain: '环保与社区合规',
    law: '当地环境评价、矿业环保与社区发展法规',
    scope: '印尼矿业、刚果（金）铜钴矿、尼日利亚矿业',
    checkItem: '环评批复、尾矿与废水管理、社区补偿与安全投入',
    result: 'HIT',
    level: 'HIGH',
    hits: 2,
    amountWan: 18600,
    owner: '海外矿业板块·安世耿',
    dueDate: '2027-03-31',
    programCode: 'P-07',
    finding:
      '2 个矿山项目环评批复覆盖范围与实际建设不一致，尾矿库监测记录不完整，社区补偿协议执行证据缺失，存在停产整改与声誉风险，涉及环保投入及整改测算约 1.86 亿元。',
    evidenceReady: ['环评批复', '环保投入台账'],
    evidenceMissing: ['竣工环保验收文件', '尾矿库在线监测数据', '社区补偿发放清册与签收', '环境事故应急预案与演练记录']
  },
  {
    id: 'ovsb-cmp-12',
    domain: '环保与 HSE',
    law: '对外承包工程安全管理规定及项目所在国 HSE 法规',
    scope: '中东电站与工程承包项目',
    checkItem: '安全应急预案、安保投入与事故报告',
    result: 'WATCH',
    level: 'MID',
    hits: 1,
    amountWan: 680,
    owner: '国际工程公司安全部·安世耿',
    dueDate: '2027-01-15',
    programCode: 'P-07',
    finding: '高风险国别项目应急预案未按年度演练，安保费用未足额列支，与专项问题 WT-2026-196 相互印证。',
    evidenceReady: ['安全管理制度', '安保合同'],
    evidenceMissing: ['应急演练影像与评估', '安保费用明细与预算对比', '人员安全培训签到']
  },
  {
    id: 'ovsb-cmp-13',
    domain: '海关与贸易合规',
    law: '当地海关估价、原产地与转让定价海关规则',
    scope: '新加坡平台、印尼与巴西进出口业务',
    checkItem: '报关价格、原产地证与关联交易海关申报一致性',
    result: 'PENDING',
    level: 'LOW',
    hits: 0,
    amountWan: 0,
    owner: '供应链中心·赵强',
    dueDate: '2027-04-30',
    programCode: 'P-02',
    finding: '尚未开展海关估价与转让定价联动复核，需在税务模块资料齐备后实施。',
    evidenceReady: [],
    evidenceMissing: ['报关单与完税凭证', '关联交易定价政策', '原产地证明与物流单证']
  }
];

export function filterCompliance(
  rows: OvsComplianceItem[],
  q: { domain: string | null; result: OvsComplianceResult | null; level: OvsLevel | null; keyword: string }
): OvsComplianceItem[] {
  const text = q.keyword.trim().toLowerCase();
  return rows.filter(r => {
    if (q.domain && r.domain !== q.domain) return false;
    if (q.result && r.result !== q.result) return false;
    if (q.level && r.level !== q.level) return false;
    if (
      text &&
      ![r.domain, r.law, r.scope, r.checkItem, r.finding, r.owner].some(v => v.toLowerCase().includes(text))
    ) {
      return false;
    }
    return true;
  });
}

// ---------------- 3. 汇率与汇兑损益测算 ----------------

export interface OvsFxExposure {
  id: string;
  currency: string;
  /** 1 单位外币兑人民币演示汇率 */
  cnyRate: number;
  /** 净外币敞口（万外币；正数为净外币资产，负数为净外币负债） */
  exposedForeign: number;
  /** 套保比例 %（已由远期/期权锁定的敞口占比） */
  hedgedPct: number;
  entity: string;
  note: string;
}

export const OVS_FX_EXPOSURES: OvsFxExposure[] = [
  {
    id: 'ovsb-fx-01',
    currency: 'USD',
    cnyRate: 7.18,
    exposedForeign: 12800,
    hedgedPct: 35,
    entity: '新加坡平台/中东工程',
    note: '美元应收与工程回款为主，部分远期结汇'
  },
  {
    id: 'ovsb-fx-02',
    currency: 'EUR',
    cnyRate: 7.72,
    exposedForeign: 3600,
    hedgedPct: 20,
    entity: '德国研发中心',
    note: '研发费用与欧洲应收，套保比例偏低'
  },
  {
    id: 'ovsb-fx-03',
    currency: 'AED',
    cnyRate: 1.956,
    exposedForeign: 2400,
    hedgedPct: 0,
    entity: '迪拜代表处',
    note: '迪拉姆盯住美元，汇率波动风险相对较低'
  },
  {
    id: 'ovsb-fx-04',
    currency: 'SAR',
    cnyRate: 1.914,
    exposedForeign: 1850,
    hedgedPct: 10,
    entity: '利雅得工程公司',
    note: '沙特里亚尔盯住美元，当地成本与应收匹配不足'
  },
  {
    id: 'ovsb-fx-05',
    currency: 'NGN',
    cnyRate: 0.0047,
    exposedForeign: 42000,
    hedgedPct: 0,
    entity: '尼日利亚矿业',
    note: '奈拉持续贬值且外汇管制，敞口难以汇出'
  },
  {
    id: 'ovsb-fx-06',
    currency: 'KZT',
    cnyRate: 0.0146,
    exposedForeign: 185000,
    hedgedPct: 0,
    entity: '阿拉木图分公司',
    note: '坚戈波动较大，未开展套保'
  },
  {
    id: 'ovsb-fx-07',
    currency: 'IDR',
    cnyRate: 0.00045,
    exposedForeign: 980000,
    hedgedPct: 0,
    entity: '印尼矿业项目',
    note: '印尼盾敞口大，主要为当地货币成本与应收'
  },
  {
    id: 'ovsb-fx-08',
    currency: 'BRL',
    cnyRate: 1.32,
    exposedForeign: 1250,
    hedgedPct: 15,
    entity: '巴西合资公司',
    note: '雷亚尔波动与通胀风险，套保工具受限'
  }
];

/** 外币敞口折算人民币（万元） */
export function fxExposureCny(r: OvsFxExposure): number {
  return r.exposedForeign * r.cnyRate;
}

/** 未套保敞口折算人民币（万元） */
export function fxUnhedgedCny(r: OvsFxExposure): number {
  return fxExposureCny(r) * (1 - r.hedgedPct / 100);
}

/**
 * 汇率变动敏感性：对未套保净敞口施加 shiftPct（%，正数表示外币升值）。
 * 净外币资产在本币（人民币）升值（shift 为负）时产生汇兑损失，返回损益影响（万元，正为收益/负为损失）。
 * 简化模型：未考虑套保衍生品公允价值、期限错配与外币负债结构。
 */
export function fxImpactAt(shiftPct: number, rows: OvsFxExposure[] = OVS_FX_EXPOSURES): number {
  return rows.reduce((sum, r) => sum + fxUnhedgedCny(r) * (shiftPct / 100), 0);
}

export const OVS_FX_SHIFTS = [-5, -3, -1, 0, 1, 3, 5];

export interface OvsFxSensitivityRow {
  shift: number;
  impactWan: number;
}

export function fxSensitivity(rows: OvsFxExposure[] = OVS_FX_EXPOSURES): OvsFxSensitivityRow[] {
  return OVS_FX_SHIFTS.map(shift => ({ shift, impactWan: fxImpactAt(shift, rows) }));
}

// ---------------- 4. 税务风险 ----------------

export type OvsTaxStatus = 'HIGH_RISK' | 'DOC_MISSING' | 'DECLARED' | 'CLOSED';

export const OVS_TAX_STATUS_MAP: Record<OvsTaxStatus, string> = {
  HIGH_RISK: '高风险待处置',
  DOC_MISSING: '资料待补充',
  DECLARED: '已申报待复核',
  CLOSED: '已闭环'
};

export interface OvsTaxRisk {
  id: string;
  area: string;
  entity: string;
  country: string;
  level: OvsLevel;
  status: OvsTaxStatus;
  /** 关联交易/涉税业务涉及金额（税务口径，万元） */
  relatedAmountWan: number;
  /** 潜在补税、滞纳金及罚款敞口测算（万元，税务风险测算口径） */
  exposureWan: number;
  result: string;
  basis: string;
  action: string;
  dueDate: string;
}

export const OVS_TAX_RISKS: OvsTaxRisk[] = [
  {
    id: 'ovsb-tax-01',
    area: '转让定价',
    entity: '印尼苏拉威西矿业项目公司',
    country: '印度尼西亚',
    level: 'HIGH',
    status: 'DOC_MISSING',
    relatedAmountWan: 28000,
    exposureWan: 6300,
    result:
      '关联销售与服务费定价文档缺失，项目利润率低于可比区间，存在特别纳税调整与双重征税风险；关联交易涉及金额 28,000 万元（与问题 WT-2026-193 同口径），测算补税及罚息敞口约 6,300 万元。',
    basis: '《企业所得税法》特别纳税调整章节；印尼转让定价规则；OECD 独立交易原则',
    action: '补充主体文档/本地文档与可比公司分析，启动双边磋商准备，评估预约定价安排（APA）。',
    dueDate: '2027-01-31'
  },
  {
    id: 'ovsb-tax-02',
    area: '常设机构',
    entity: '中巴经济走廊电站项目部',
    country: '巴基斯坦',
    level: 'HIGH',
    status: 'HIGH_RISK',
    relatedAmountWan: 46000,
    exposureWan: 4800,
    result: '项目部在当地连续作业超 6 个月，未办理常设机构税务登记，工程利润可能被当地课征企业所得税并产生滞纳金。',
    basis: '中巴税收协定常设机构条款；巴基斯坦所得税法',
    action: '补办税务登记与申报，评估协定免税待遇与抵免，建立项目税务日历。',
    dueDate: '2026-12-31'
  },
  {
    id: 'ovsb-tax-03',
    area: '预提所得税',
    entity: '新加坡平台/德国研发中心',
    country: '新加坡/德国',
    level: 'MID',
    status: 'DOC_MISSING',
    relatedAmountWan: 12400,
    exposureWan: 3200,
    result: '向境外关联方支付股息、利息与特许权使用费时，代扣代缴义务与协定待遇备案资料不完整，存在补扣缴与罚款风险。',
    basis: '中国企业所得税法及税收协定；受益所有人判定规则',
    action: '逐笔复核支付性质与协定税率，补齐受益所有人证明与备案，规范扣缴申报。',
    dueDate: '2027-02-20'
  },
  {
    id: 'ovsb-tax-04',
    area: '税收优惠适用',
    entity: '阿拉木图分公司/拉各斯矿业公司',
    country: '哈萨克斯坦/尼日利亚',
    level: 'MID',
    status: 'HIGH_RISK',
    relatedAmountWan: 18900,
    exposureWan: 5600,
    result: '当地矿业与工业园税收优惠的适用条件、备案与持续合规资料不完整，存在优惠被追溯追缴及滞纳金风险。',
    basis: '哈萨克斯坦、尼日利亚投资与矿业税收优惠法规',
    action: '取得当地税务顾问意见，补齐备案与经营条件证明，测算追缴情景并计提预计负债。',
    dueDate: '2027-03-15'
  },
  {
    id: 'ovsb-tax-05',
    area: '受控外国企业（CFC）',
    entity: '新加坡贸易与采购平台公司',
    country: '新加坡',
    level: 'MID',
    status: 'DECLARED',
    relatedAmountWan: 32600,
    exposureWan: 7400,
    result: '平台长期低税率留存利润且未在境内 CFC 申报中完整披露，若不满足合理经营需要，可能被视同分配征税。',
    basis: '《企业所得税法》受控外国企业条款；特别纳税调整实施办法',
    action: '准备 CFC 申报与实际税负、利润留存合理性说明，完善功能风险定位与转让定价文档。',
    dueDate: '2027-03-31'
  },
  {
    id: 'ovsb-tax-06',
    area: '税收协定待遇',
    entity: '中巴经济走廊电站项目部',
    country: '巴基斯坦',
    level: 'LOW',
    status: 'DOC_MISSING',
    relatedAmountWan: 3800,
    exposureWan: 1100,
    result: '股息与工程服务所得协定优惠待遇备案缺失，可能按当地较高税率扣缴且无法在境内抵免。',
    basis: '中巴税收协定及议定书；非居民纳税人享受协定待遇管理办法',
    action: '补充税收居民身份证明与协定待遇申报，跟踪抵免凭证。',
    dueDate: '2027-01-15'
  },
  {
    id: 'ovsb-tax-07',
    area: '间接转让与重组',
    entity: '圣保罗南美装配制造合资公司',
    country: '巴西',
    level: 'MID',
    status: 'HIGH_RISK',
    relatedAmountWan: 21500,
    exposureWan: 9800,
    result:
      '合资公司股权重组涉及间接转让中国应税财产，尚未评估中国申报义务与巴西当地资本利得税，存在双重征税与申报风险。',
    basis: '国家税务总局公告 2015 年第 7 号；巴西所得税法',
    action: '开展重组税务尽职调查，准备间接转让报告与当地申报，评估交易架构优化。',
    dueDate: '2027-04-30'
  }
];

export function taxStats(rows: OvsTaxRisk[] = OVS_TAX_RISKS): {
  total: number;
  high: number;
  exposureWan: number;
  relatedWan: number;
} {
  return {
    total: rows.length,
    high: rows.filter(r => r.level === 'HIGH').length,
    exposureWan: rows.reduce((s, r) => s + r.exposureWan, 0),
    relatedWan: rows.reduce((s, r) => s + r.relatedAmountWan, 0)
  };
}

// ---------------- 5. 境外资产安全与资金跨境 ----------------

export type OvsAssetType = 'EQUITY' | 'REAL_ESTATE' | 'EQUIPMENT' | 'MINING_RIGHT' | 'INVENTORY' | 'RECEIVABLE' | 'IP';

export const OVS_ASSET_TYPE_MAP: Record<OvsAssetType, string> = {
  EQUITY: '股权投资',
  REAL_ESTATE: '不动产',
  EQUIPMENT: '机器设备',
  MINING_RIGHT: '矿权',
  INVENTORY: '存货',
  RECEIVABLE: '应收工程款',
  IP: '知识产权'
};

export interface OvsAsset {
  id: string;
  name: string;
  entity: string;
  country: string;
  type: OvsAssetType;
  bookValueWan: number;
  registered: boolean;
  custodian: string;
  level: OvsLevel;
  issue: string;
}

export const OVS_ASSETS: OvsAsset[] = [
  {
    id: 'ovsb-ast-01',
    name: '苏拉威西镍矿矿权及配套设备',
    entity: '印尼矿业项目公司',
    country: '印度尼西亚',
    type: 'MINING_RIGHT',
    bookValueWan: 42000,
    registered: false,
    custodian: '当地合资方代管',
    level: 'HIGH',
    issue: '矿权续期与资产产权登记不完整，存在代持与权属争议风险'
  },
  {
    id: 'ovsb-ast-02',
    name: '卢本巴希铜钴矿矿权及选矿厂',
    entity: '刚果（金）项目公司',
    country: '刚果（金）',
    type: 'MINING_RIGHT',
    bookValueWan: 51200,
    registered: false,
    custodian: '项目公司综合部',
    level: 'HIGH',
    issue: '矿权与土地权属证明未在集团产权登记系统登记'
  },
  {
    id: 'ovsb-ast-03',
    name: '迪拜办事处办公房产',
    entity: '中东代表处',
    country: '阿联酋',
    type: 'REAL_ESTATE',
    bookValueWan: 3800,
    registered: true,
    custodian: '代表处行政',
    level: 'LOW',
    issue: '产权证明与租赁备案齐全'
  },
  {
    id: 'ovsb-ast-04',
    name: '欧洲研发中心实验设备及专利',
    entity: '德国研发中心',
    country: '德国',
    type: 'IP',
    bookValueWan: 12400,
    registered: true,
    custodian: '研发中心资产管理员',
    level: 'MID',
    issue: '部分职务发明专利权属与跨境使用许可待完善'
  },
  {
    id: 'ovsb-ast-05',
    name: '圣保罗装配线设备',
    entity: '巴西合资公司',
    country: '巴西',
    type: 'EQUIPMENT',
    bookValueWan: 9600,
    registered: true,
    custodian: '合资公司运营部',
    level: 'MID',
    issue: '设备进口关税与抵押登记需复核'
  },
  {
    id: 'ovsb-ast-06',
    name: '中亚项目车辆与施工设备',
    entity: '阿拉木图分公司',
    country: '哈萨克斯坦',
    type: 'EQUIPMENT',
    bookValueWan: 2100,
    registered: true,
    custodian: '分公司后勤',
    level: 'LOW',
    issue: '台账与实物盘点基本一致'
  },
  {
    id: 'ovsb-ast-07',
    name: '新加坡平台股权投资',
    entity: '新加坡平台',
    country: '新加坡',
    type: 'EQUITY',
    bookValueWan: 26000,
    registered: true,
    custodian: '集团产权管理部',
    level: 'MID',
    issue: '境外股东名册与出资证明需与境内产权登记核对'
  },
  {
    id: 'ovsb-ast-08',
    name: '中东电站项目应收工程款',
    entity: '中东工程公司',
    country: '沙特/阿联酋',
    type: 'RECEIVABLE',
    bookValueWan: 18900,
    registered: true,
    custodian: '项目部商务部',
    level: 'HIGH',
    issue: '业主回款逾期超 90 天，索赔证据不足，减值计提不充分'
  }
];

export interface OvsAccount {
  id: string;
  bank: string;
  country: string;
  accountNo: string;
  currency: string;
  balanceWan: number;
  inPool: boolean;
  dualControl: boolean;
  level: OvsLevel;
  note: string;
}

export const OVS_ACCOUNTS: OvsAccount[] = [
  {
    id: 'ovsb-acc-01',
    bank: '中国银行雅加达分行',
    country: '印度尼西亚',
    accountNo: '8801****221',
    currency: 'IDR',
    balanceWan: 8600,
    inPool: false,
    dualControl: false,
    level: 'HIGH',
    note: '未纳入集团资金系统，网银 U 盾与复核由同一人保管'
  },
  {
    id: 'ovsb-acc-02',
    bank: '星展银行新加坡分行',
    country: '新加坡',
    accountNo: '003-****-88',
    currency: 'USD',
    balanceWan: 21400,
    inPool: true,
    dualControl: true,
    level: 'LOW',
    note: '已纳入跨境资金池，双人复核'
  },
  {
    id: 'ovsb-acc-03',
    bank: '阿联酋国民银行',
    country: '阿联酋',
    accountNo: 'AE** **** 4021',
    currency: 'AED',
    balanceWan: 6800,
    inPool: true,
    dualControl: true,
    level: 'LOW',
    note: '资金归集正常'
  },
  {
    id: 'ovsb-acc-04',
    bank: '标准银行拉各斯分行',
    country: '尼日利亚',
    accountNo: 'NG** **** 771',
    currency: 'NGN',
    balanceWan: 1800,
    inPool: false,
    dualControl: false,
    level: 'HIGH',
    note: '外汇管制下资金滞留，未归集且对账不独立'
  },
  {
    id: 'ovsb-acc-05',
    bank: '哈萨克斯坦人民银行',
    country: '哈萨克斯坦',
    accountNo: 'KZ** **** 119',
    currency: 'KZT',
    balanceWan: 1900,
    inPool: true,
    dualControl: true,
    level: 'MID',
    note: '已归集，当地支付限额需关注'
  },
  {
    id: 'ovsb-acc-06',
    bank: '德意志银行慕尼黑分行',
    country: '德国',
    accountNo: 'DE** **** 604',
    currency: 'EUR',
    balanceWan: 8500,
    inPool: true,
    dualControl: true,
    level: 'LOW',
    note: '已纳入资金系统'
  },
  {
    id: 'ovsb-acc-07',
    bank: '沙特国民银行利雅得分行',
    country: '沙特阿拉伯',
    accountNo: 'SA** **** 330',
    currency: 'SAR',
    balanceWan: 2900,
    inPool: false,
    dualControl: true,
    level: 'MID',
    note: '归集接口待开通，月度手工上报'
  }
];

export function accountPoolStats(rows: OvsAccount[] = OVS_ACCOUNTS): {
  totalWan: number;
  pooledWan: number;
  ratio: number;
  unpooledCount: number;
  singleControlCount: number;
} {
  const totalWan = rows.reduce((s, r) => s + r.balanceWan, 0);
  const pooledWan = rows.filter(r => r.inPool).reduce((s, r) => s + r.balanceWan, 0);
  return {
    totalWan,
    pooledWan,
    ratio: totalWan ? (pooledWan / totalWan) * 100 : 0,
    unpooledCount: rows.filter(r => !r.inPool).length,
    singleControlCount: rows.filter(r => !r.dualControl).length
  };
}

export type OvsPaymentStatus = 'APPROVED' | 'OVER_LIMIT' | 'PENDING_FILING' | 'GUARANTEE_UNREGISTERED';

export const OVS_PAYMENT_STATUS_MAP: Record<OvsPaymentStatus, string> = {
  APPROVED: '审批通过',
  OVER_LIMIT: '超权限待补批',
  PENDING_FILING: '待税务备案',
  GUARANTEE_UNREGISTERED: '担保未登记'
};

export interface OvsCrossPayment {
  id: string;
  date: string;
  entity: string;
  type: string;
  amountWan: number;
  approvalLevel: string;
  status: OvsPaymentStatus;
  limitCheck: string;
  note: string;
}

export const OVS_PAYMENTS: OvsCrossPayment[] = [
  {
    id: 'ovsb-pay-01',
    date: '2026-12-08',
    entity: '印尼矿业项目公司',
    type: '资本金注入',
    amountWan: 15000,
    approvalLevel: '集团总部',
    status: 'APPROVED',
    limitCheck: '外汇登记齐备，在年度额度内',
    note: '增资款分期汇入，验资资料完整'
  },
  {
    id: 'ovsb-pay-02',
    date: '2026-12-11',
    entity: '中东电站项目部',
    type: '分包工程款',
    amountWan: 8600,
    approvalLevel: '区域公司',
    status: 'OVER_LIMIT',
    limitCheck: '单笔超区域 5,000 万元审批权限',
    note: '未见总部补批文件，分包合同与进度证明待核'
  },
  {
    id: 'ovsb-pay-03',
    date: '2026-12-15',
    entity: '尼日利亚矿业公司',
    type: '设备采购货款',
    amountWan: 4200,
    approvalLevel: '境外机构',
    status: 'PENDING_FILING',
    limitCheck: '对外支付税务备案未完成',
    note: '涉及非居民企业所得税与增值税扣缴判断'
  },
  {
    id: 'ovsb-pay-04',
    date: '2026-12-16',
    entity: '新加坡平台',
    type: '股息汇回',
    amountWan: 6800,
    approvalLevel: '集团总部',
    status: 'APPROVED',
    limitCheck: '利润分配决议与完税凭证齐备',
    note: '享受税收协定待遇资料已归档'
  },
  {
    id: 'ovsb-pay-05',
    date: '2026-12-18',
    entity: '巴西合资公司',
    type: '股东借款/担保履约',
    amountWan: 5500,
    approvalLevel: '集团总部',
    status: 'GUARANTEE_UNREGISTERED',
    limitCheck: '跨境担保未办理外汇登记',
    note: '内保外贷结构未登记，存在合规与履约风险'
  },
  {
    id: 'ovsb-pay-06',
    date: '2026-12-20',
    entity: '德国研发中心',
    type: '技术服务费',
    amountWan: 2300,
    approvalLevel: '区域公司',
    status: 'APPROVED',
    limitCheck: '在权限与年度额度内',
    note: '服务成果与发票匹配'
  }
];

export function paymentStats(rows: OvsCrossPayment[] = OVS_PAYMENTS): {
  totalWan: number;
  exceptionCount: number;
  exceptionWan: number;
} {
  const exception = rows.filter(r => r.status !== 'APPROVED');
  return {
    totalWan: rows.reduce((s, r) => s + r.amountWan, 0),
    exceptionCount: exception.length,
    exceptionWan: exception.reduce((s, r) => s + r.amountWan, 0)
  };
}

// ---------------- 6. 人员派遣与外派合规 ----------------

export interface OvsExpat {
  id: string;
  name: string;
  entity: string;
  country: string;
  position: string;
  visaType: string;
  visaExpiry: string;
  permitOk: boolean;
  contractType: 'EXPAT' | 'LOCAL';
  taxFiled: boolean;
  socialInsured: boolean;
  safetyTrained: boolean;
  level: OvsLevel;
  issue: string;
}

export const OVS_EXPATS: OvsExpat[] = [
  {
    id: 'ovsb-exp-01',
    name: '周慕白',
    entity: '印尼矿业项目公司',
    country: '印度尼西亚',
    position: '项目总经理',
    visaType: '工作签证',
    visaExpiry: '2027-03-31',
    permitOk: true,
    contractType: 'EXPAT',
    taxFiled: true,
    socialInsured: true,
    safetyTrained: true,
    level: 'LOW',
    issue: '证照与个税申报正常'
  },
  {
    id: 'ovsb-exp-02',
    name: '林知夏',
    entity: '中巴电站项目部',
    country: '巴基斯坦',
    position: '财务总监',
    visaType: '工作签证',
    visaExpiry: '2026-12-28',
    permitOk: true,
    contractType: 'EXPAT',
    taxFiled: false,
    socialInsured: true,
    safetyTrained: false,
    level: 'HIGH',
    issue: '签证 3 日内到期未续签；境外所得个税待补申报；安全培训记录缺失'
  },
  {
    id: 'ovsb-exp-03',
    name: '赵启明',
    entity: '尼日利亚矿业公司',
    country: '尼日利亚',
    position: '安全总监',
    visaType: '商务签上岗',
    visaExpiry: '2027-01-15',
    permitOk: false,
    contractType: 'EXPAT',
    taxFiled: true,
    socialInsured: false,
    safetyTrained: false,
    level: 'HIGH',
    issue: '持商务签从事管理岗位，工作许可不符；社保与安全培训缺失'
  },
  {
    id: 'ovsb-exp-04',
    name: '孙若彤',
    entity: '迪拜代表处',
    country: '阿联酋',
    position: '市场经理',
    visaType: '工作居留',
    visaExpiry: '2027-06-30',
    permitOk: true,
    contractType: 'LOCAL',
    taxFiled: true,
    socialInsured: true,
    safetyTrained: true,
    level: 'LOW',
    issue: '当地雇佣合规，证照齐全'
  },
  {
    id: 'ovsb-exp-05',
    name: '钱伯钧',
    entity: '利雅得工程公司',
    country: '沙特阿拉伯',
    position: '项目经理',
    visaType: '工作签证',
    visaExpiry: '2026-11-30',
    permitOk: false,
    contractType: 'EXPAT',
    taxFiled: false,
    socialInsured: true,
    safetyTrained: true,
    level: 'HIGH',
    issue: '签证已过期未续签；外派个税申报缺失，存在非法居留风险'
  },
  {
    id: 'ovsb-exp-06',
    name: '李微澜',
    entity: '德国研发中心',
    country: '德国',
    position: '研发主管',
    visaType: '欧盟蓝卡',
    visaExpiry: '2028-02-28',
    permitOk: true,
    contractType: 'EXPAT',
    taxFiled: true,
    socialInsured: true,
    safetyTrained: true,
    level: 'LOW',
    issue: '蓝卡与个税社保合规'
  },
  {
    id: 'ovsb-exp-07',
    name: '吴铁军',
    entity: '刚果（金）项目公司',
    country: '刚果（金）',
    position: '施工队长',
    visaType: '工作签证',
    visaExpiry: '2027-05-20',
    permitOk: true,
    contractType: 'EXPAT',
    taxFiled: false,
    socialInsured: false,
    safetyTrained: false,
    level: 'HIGH',
    issue: '个税、社保与安全培训均缺失，高风险国别人员保障不足'
  },
  {
    id: 'ovsb-exp-08',
    name: '郑好',
    entity: '巴西合资公司',
    country: '巴西',
    position: '财务经理',
    visaType: '工作签证',
    visaExpiry: '2027-09-10',
    permitOk: true,
    contractType: 'LOCAL',
    taxFiled: true,
    socialInsured: true,
    safetyTrained: true,
    level: 'MID',
    issue: '当地雇佣合规，外派津贴税务处理待复核'
  }
];

export function expatStats(rows: OvsExpat[] = OVS_EXPATS): {
  total: number;
  expat: number;
  visaAbnormal: number;
  taxMissing: number;
  insuranceMissing: number;
  trainingMissing: number;
  high: number;
} {
  return {
    total: rows.length,
    expat: rows.filter(r => r.contractType === 'EXPAT').length,
    visaAbnormal: rows.filter(r => !r.permitOk || r.visaType.includes('商务')).length,
    taxMissing: rows.filter(r => !r.taxFiled).length,
    insuranceMissing: rows.filter(r => !r.socialInsured).length,
    trainingMissing: rows.filter(r => !r.safetyTrained).length,
    high: rows.filter(r => r.level === 'HIGH').length
  };
}

// ---------------- 7. 专属审计程序模板 / checklist（内存态留痕） ----------------

export interface OvsChecklistItem {
  id: string;
  programCode: string;
  name: string;
  method: string;
  dataSource: string;
  sample: string;
  risk: string;
  /** 是否为 bench 目录补充的境外专属程序（区别于目录 P-xx 程序） */
  extra: boolean;
}

const OVS_CHECKLIST_EXTRA: OvsChecklistItem[] = [
  {
    id: 'ovsb-chk-11',
    programCode: 'P-07+',
    name: '国别风险评估与境外安保应急演练核查',
    method: '复核国别风险评级、安全预案、安保投入与演练记录，抽查高风险国别人员撤离与保险安排',
    dataSource: '国别风险库、安全管理台账、安保合同、演练记录',
    sample: '高风险国别机构全部',
    risk: '安全事件、应急失效',
    extra: true
  },
  {
    id: 'ovsb-chk-12',
    programCode: 'P-06+',
    name: '境外审计资料清单与电子档案完整性验收',
    method: '按资料清单逐项验收凭证、合同、纳税与银行资料，验证远程取数权限与电子档案不可篡改',
    dataSource: '审计资料平台、境外 ERP、档案系统',
    sample: '全部被审计机构',
    risk: '审计证据不充分',
    extra: true
  }
];

export function buildOvsChecklist(programs: SpecialProgramDef[]): OvsChecklistItem[] {
  const fromCatalog: OvsChecklistItem[] = programs.slice(0, 10).map((p, i) => ({
    id: `ovsb-chk-${String(i + 1).padStart(2, '0')}`,
    programCode: p.code,
    name: p.name,
    method: p.method,
    dataSource: p.dataSource,
    sample: p.sample,
    risk: p.risk,
    extra: false
  }));
  return [...fromCatalog, ...OVS_CHECKLIST_EXTRA];
}

export interface OvsCheckState {
  checked: boolean;
  executor: string;
  conclusion: string;
  note: string;
  recordedAt: string;
}

/** 模块级内存态：刷新复位；Programs 组件与 Word 报告共用同一份状态 */
export const ovsCheckState = reactive<Record<string, OvsCheckState>>({});

export function getCheckState(id: string): OvsCheckState {
  if (!ovsCheckState[id]) {
    ovsCheckState[id] = { checked: false, executor: '', conclusion: '', note: '', recordedAt: '' };
  }
  return ovsCheckState[id];
}

export function resetOvsCheckState(ids: string[]): void {
  ids.forEach(id => {
    Reflect.deleteProperty(ovsCheckState, id);
  });
}

export const OVS_CONCLUSION_OPTIONS = [
  { label: '符合（未发现异常）', value: 'PASS' },
  { label: '基本符合（存在次要缺陷）', value: 'BASIC' },
  { label: '存在例外/发现问题', value: 'EXCEPTION' },
  { label: '不适用', value: 'NA' }
];

export const OVS_CONCLUSION_MAP: Record<string, string> = Object.fromEntries(
  OVS_CONCLUSION_OPTIONS.map(o => [o.value, o.label])
);

// ---------------- 9. 本地确定性 AI 研判（规则引擎，不伪造后端） ----------------

export interface OvsAiRisk {
  level: OvsLevel;
  title: string;
  evidence: string;
  suggestion: string;
}

export interface OvsEvidenceItem {
  item: string;
  status: '已具备' | '待补充' | '需现场核验';
  source: string;
}

export interface OvsAiResult {
  generatedAt: string;
  summary: string[];
  risks: OvsAiRisk[];
  evidence: OvsEvidenceItem[];
  outline: Array<{ heading: string; points: string[] }>;
}

export interface OvsCatalogNumbers {
  projectAmountWan: number;
  findingAmountWan: number;
  projectCount: number;
  findingCount: number;
  programCount: number;
  indicatorCount: number;
  basisCount: number;
}

export function buildOvsAiResult(
  catalog: OvsCatalogNumbers,
  checklist: OvsChecklistItem[],
  nowText: string
): OvsAiResult {
  const compHits = OVS_COMPLIANCE.filter(c => c.result === 'HIT');
  const compHigh = compHits.filter(c => c.level === 'HIGH');
  const tax = taxStats();
  const pool = accountPoolStats();
  const pay = paymentStats();
  const expat = expatStats();
  const fxUnhedged = OVS_FX_EXPOSURES.reduce((s, r) => s + fxUnhedgedCny(r), 0);
  const fxLoss3 = fxImpactAt(-3);
  const assetTotal = OVS_ASSETS.reduce((s, r) => s + r.bookValueWan, 0);
  const assetUnregistered = OVS_ASSETS.filter(a => !a.registered && a.type !== 'RECEIVABLE');
  const checkedCount = checklist.filter(c => ovsCheckState[c.id]?.checked).length;
  const recordedCount = checklist.filter(c => ovsCheckState[c.id]?.recordedAt).length;

  const summary: string[] = [
    `本页基于 ${OVS_ENTITIES.length} 个境外机构/项目、${OVS_COMPLIANCE.length} 项跨境合规检查、${OVS_FX_EXPOSURES.length} 个币种敞口、${OVS_TAX_RISKS.length} 项税务风险、${OVS_ASSETS.length} 项境外资产、${OVS_ACCOUNTS.length} 个账户与 ${OVS_EXPATS.length} 名外派人员的演示明细进行确定性测算。`,
    `专项台账口径：${catalog.projectCount} 个审计项目、项目涉及金额 ${fmtWan(catalog.projectAmountWan)} 万元；${catalog.findingCount} 项问题、问题金额 ${fmtWan(catalog.findingAmountWan)} 万元（两个金额口径不同，不混用）。`,
    `跨境合规命中 ${compHits.length} 项（其中高风险 ${compHigh.length} 项），合规筛查涉及金额 ${fmtWan(compHits.reduce((s, c) => s + c.amountWan, 0))} 万元（筛查口径，非问题金额）；税务风险敞口测算合计 ${fmtWan(tax.exposureWan)} 万元。`,
    `外币未套保敞口约 ${fmtWan(fxUnhedged)} 万元，若人民币对一篮子外币升值 3%，简化敏感性测算汇兑损失约 ${fmtWan(Math.abs(fxLoss3))} 万元；境外账户资金集中度（本页样本）${fmtPct(pool.ratio)}，${pool.unpooledCount} 个账户未纳入资金系统。`,
    `外派人员中签证/许可异常 ${expat.visaAbnormal} 人、个税待补 ${expat.taxMissing} 人、安全培训缺失 ${expat.trainingMissing} 人；审计程序 checklist 已勾选 ${checkedCount}/${checklist.length}，已记录执行结论 ${recordedCount} 项（内存态，刷新复位）。`
  ];

  const risks: OvsAiRisk[] = [];
  if (compHigh.length) {
    risks.push({
      level: 'HIGH',
      title: `跨境合规高风险命中 ${compHigh.length} 项（FCPA/制裁/当地法/环保）`,
      evidence: `命中项：${compHigh.map(c => `${c.domain}（${c.id}）`).join('、')}；筛查涉及金额 ${fmtWan(compHigh.reduce((s, c) => s + c.amountWan, 0))} 万元。`,
      suggestion: '暂停可疑第三方付款与交易，开展内部调查与名单复核，补齐尽调与证据链，必要时启动自愿披露与法律应对。'
    });
  }
  risks.push({
    level: tax.high ? 'HIGH' : 'MID',
    title: `税务风险敞口测算 ${fmtWan(tax.exposureWan)} 万元，高风险 ${tax.high} 项`,
    evidence: `转让定价、常设机构、CFC 与间接转让等 ${tax.total} 项；关联/涉税业务涉及金额 ${fmtWan(tax.relatedWan)} 万元（税务口径）。`,
    suggestion: '优先补齐转让定价文档与常设机构登记，逐笔复核预提税与协定待遇，对高敞口事项计提预计负债并评估双边磋商。'
  });
  risks.push({
    level: 'HIGH',
    title: `资金跨境与账户管控存在例外：${pay.exceptionCount} 笔支付异常、${pool.unpooledCount} 个账户未归集`,
    evidence: `异常支付涉及 ${fmtWan(pay.exceptionWan)} 万元（超权限、待税务备案、担保未登记）；未归集账户余额约 ${fmtWan(OVS_ACCOUNTS.filter(a => !a.inPool).reduce((s, a) => s + a.balanceWan, 0))} 万元，${pool.singleControlCount} 个账户存在单人保管 U 盾/对账不独立。`,
    suggestion: '立即清理未归集账户与单人控制，补办跨境担保外汇登记与支付税务备案，超权限付款退回补批并追责。'
  });
  risks.push({
    level: 'MID',
    title: `汇率敞口未充分对冲，升值 3% 情景损失约 ${fmtWan(Math.abs(fxLoss3))} 万元`,
    evidence: `未套保敞口 ${fmtWan(fxUnhedged)} 万元，NGN/KZT/IDR 等弱币敞口套保比例为 0。`,
    suggestion: '按币种与期限错配制定套保策略，优先覆盖弱币与大额应收，建立汇率敏感性月度报告与止损机制。'
  });
  risks.push({
    level: 'HIGH',
    title: `境外资产产权与人员安全风险突出`,
    evidence: `${assetUnregistered.length} 项矿权/资产未办理产权登记（账面 ${fmtWan(assetUnregistered.reduce((s, a) => s + a.bookValueWan, 0))} 万元）；${expat.high} 名外派人员存在签证、个税、社保或培训硬伤。`,
    suggestion:
      '补办产权登记并解除代持，集中印章证照与网银 U 盾；限期整改签证与个税问题，高风险国别补齐安保与应急演练。'
  });
  if (checkedCount < checklist.length) {
    risks.push({
      level: 'MID',
      title: `审计程序执行不完整：checklist 完成 ${checkedCount}/${checklist.length}`,
      evidence: `尚有 ${checklist.length - checkedCount} 项程序未勾选，${checklist.length - recordedCount} 项未记录执行人与结论；演示内存态刷新后复位。`,
      suggestion: '按 P-01—P-10 程序与境外专属补充程序逐项执行，留存底稿、执行人与结论，报告前完成复核。'
    });
  }

  const evidence: OvsEvidenceItem[] = [
    {
      item: '境外机构清单、持股与经营状态台账',
      status: '已具备',
      source: '本页「分布与风险画像」演示数据（ovsb-ent）'
    },
    { item: '跨境合规检查矩阵与命中明细', status: '已具备', source: '本页「跨境合规筛查」（ovsb-cmp）' },
    { item: '外币敞口、汇率与套保比例表', status: '已具备', source: '本页「汇率与汇兑损益」（ovsb-fx）' },
    { item: '税务风险与敞口测算表', status: '已具备', source: '本页「税务风险」（ovsb-tax）' },
    {
      item: '境外资产台账、账户清单与跨境支付审批记录',
      status: '已具备',
      source: '本页「资产安全与资金跨境」（ovsb-ast/acc/pay）'
    },
    { item: '外派人员签证、个税、社保与培训台账', status: '已具备', source: '本页「人员派遣与外派合规」（ovsb-exp）' },
    {
      item: '代理商最终受益人穿透与第三方尽调报告',
      status: '待补充',
      source: '合规处/境外机构，对应 ovsb-cmp-01/03/04'
    },
    { item: '制裁名单命中人工复核与放行记录', status: '待补充', source: '合规筛查岗，对应 ovsb-cmp-05' },
    { item: '转让定价主体文档/本地文档与可比分析', status: '待补充', source: '境外税务顾问，对应 ovsb-tax-01' },
    {
      item: '境外矿权/资产产权登记与代持解除文件',
      status: '需现场核验',
      source: '产权管理部/当地律师，对应 ovsb-ast-01/02'
    },
    {
      item: '境外银行函证、对账单与资金池归集协议',
      status: '需现场核验',
      source: '审计组函证程序，对应 ovsb-acc-01/04/07'
    },
    {
      item: '外派人员签证原件、个税申报与安全培训记录',
      status: '需现场核验',
      source: 'HR 外派岗，对应 ovsb-exp-02/03/05/07'
    },
    { item: '高风险国别应急预案演练与安保投入凭证', status: '需现场核验', source: '安全管理部，对应 ovsb-cmp-11/12' },
    { item: '审计程序 checklist 执行人、结论与底稿索引', status: '待补充', source: '本页「审计程序模板」内存态记录' }
  ];

  const outline = [
    {
      heading: '一、审计概况',
      points: [
        `审计依据：${catalog.basisCount} 项专项依据（含境外投资监管、外汇、反贿赂、安全管理等），程序 ${catalog.programCount} 项、评价指标 ${catalog.indicatorCount} 项，口径取自 special-catalog「special/overseas」。`,
        `审计范围：${OVS_ENTITIES.length} 个境外机构/项目、覆盖 ${new Set(OVS_ENTITIES.map(e => e.country)).size} 个国家/地区，重点覆盖“一带一路”沿线与高风险国别。`,
        `金额口径：项目涉及金额 ${fmtWan(catalog.projectAmountWan)} 万元（${catalog.projectCount} 个项目）；问题金额 ${fmtWan(catalog.findingAmountWan)} 万元（${catalog.findingCount} 项问题）；各穿透模块金额为独立演示口径，详见脚注。`
      ]
    },
    {
      heading: '二、境外机构分布与风险画像',
      points: [
        `按区域：${regionStats()
          .map(r => `${r.region} ${r.count} 家（高风险 ${r.high}）`)
          .join('；')}。`,
        `高风险热度机构 ${OVS_ENTITIES.filter(e => e.riskScore >= 80)
          .map(e => `${e.name}(${e.riskScore}分)`)
          .join('、')}。`,
        '评价境外治理、持股结构、经营状态与国别风险，提出分级分类审计策略。'
      ]
    },
    {
      heading: '三、跨境合规筛查',
      points: [
        `FCPA/UKBA/当地反腐败、制裁与出口管制、数据跨境、劳工与环保共 ${OVS_COMPLIANCE.length} 项检查，命中 ${compHits.length} 项、高风险 ${compHigh.length} 项。`,
        '列示命中事实、涉及金额（筛查口径）、证据缺口与整改建议，附下钻底稿索引。'
      ]
    },
    {
      heading: '四、汇率与汇兑损益测算',
      points: [
        `外币未套保敞口 ${fmtWan(fxUnhedged)} 万元；敏感性区间 -5% 至 +5% 损益影响见测算表。`,
        '评价套保策略、币种错配与弱币敞口，提出套期保值与资金回流建议。'
      ]
    },
    {
      heading: '五、境外税务风险',
      points: [
        `转让定价、常设机构、预提税、优惠适用、CFC 与间接转让共 ${tax.total} 项，敞口测算 ${fmtWan(tax.exposureWan)} 万元。`,
        '逐项说明依据、潜在补税罚款与整改时限。'
      ]
    },
    {
      heading: '六、境外资产安全与资金跨境',
      points: [
        `境外资产账面值 ${fmtWan(assetTotal)} 万元，${assetUnregistered.length} 项未完成产权登记；账户样本资金集中度 ${fmtPct(pool.ratio)}。`,
        `跨境支付 ${OVS_PAYMENTS.length} 笔合计 ${fmtWan(pay.totalWan)} 万元，异常 ${pay.exceptionCount} 笔、${fmtWan(pay.exceptionWan)} 万元。`,
        '核查账户归集、双人控制、跨境担保与外汇登记、支付税务备案。'
      ]
    },
    {
      heading: '七、人员派遣与外派合规',
      points: [
        `外派及当地雇员样本 ${expat.total} 人（外派 ${expat.expat} 人）；签证异常 ${expat.visaAbnormal}、个税待补 ${expat.taxMissing}、社保缺失 ${expat.insuranceMissing}、培训缺失 ${expat.trainingMissing}。`,
        '提出签证续签、个税社保、安全培训与属地化用工整改安排。'
      ]
    },
    {
      heading: '八、审计结论、整改建议与附件',
      points: [
        `总体结论：高风险事项 ${risks.filter(r => r.level === 'HIGH').length} 类，建议按“立即整改—限期补证—体系完善”三级推进。`,
        '整改台账与专项问题 WT-2026-191 至 WT-2026-197 衔接，明确责任人与时限。',
        '附件：合规矩阵、汇率敏感性表、税务风险表、资产账户台账、外派人员表、程序执行记录与证据清单。'
      ]
    }
  ];

  return { generatedAt: nowText, summary, risks, evidence, outline };
}

// ---------------- 8. Word 报告草稿构造（真实 Blob 下载，由组件调用 downloadWord） ----------------

export interface OvsReportModel {
  spec: SpecialTypeDef | undefined;
  catalog: OvsCatalogNumbers;
  checklist: OvsChecklistItem[];
  ai: OvsAiResult;
}

function table(headers: string[], rows: Array<Array<string | number>>): string {
  const head = `<tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`;
  const body = rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
  return `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

/** 构造境外审计报告草稿 Word 兼容 HTML（.doc）；全部动态文本经 escapeHtml 转义 */
export function buildOvsReportHtml(model: OvsReportModel): string {
  const { spec, catalog, checklist, ai } = model;
  const specCode = spec?.code || 'ZX-GLB-01';
  const regionRows = regionStats().map(r => [r.region, r.count, r.high, r.headcount, r.avgScore]);
  const compRows = OVS_COMPLIANCE.map(c => [
    c.id,
    c.domain,
    c.scope,
    OVS_COMPLIANCE_RESULT_MAP[c.result],
    OVS_LEVEL_MAP[c.level],
    c.hits,
    fmtWan(c.amountWan),
    c.owner
  ]);
  const fxRows = OVS_FX_EXPOSURES.map(r => [
    r.currency,
    r.exposedForeign,
    r.cnyRate,
    fmtWan(fxExposureCny(r)),
    `${r.hedgedPct}%`,
    fmtWan(fxUnhedgedCny(r))
  ]);
  const taxRows = OVS_TAX_RISKS.map(t => [
    t.id,
    t.area,
    t.entity,
    OVS_LEVEL_MAP[t.level],
    fmtWan(t.relatedAmountWan),
    fmtWan(t.exposureWan),
    OVS_TAX_STATUS_MAP[t.status]
  ]);
  const assetRows = OVS_ASSETS.map(a => [
    a.id,
    a.name,
    a.entity,
    OVS_ASSET_TYPE_MAP[a.type],
    fmtWan(a.bookValueWan),
    a.registered ? '已登记' : '未登记',
    a.custodian
  ]);
  const payRows = OVS_PAYMENTS.map(p => [
    p.id,
    p.date,
    p.entity,
    p.type,
    fmtWan(p.amountWan),
    OVS_PAYMENT_STATUS_MAP[p.status],
    p.limitCheck
  ]);
  const expatRows = OVS_EXPATS.map(e => [
    e.id,
    e.name,
    e.country,
    e.position,
    e.visaType,
    e.visaExpiry,
    e.permitOk ? '合规' : '异常',
    e.taxFiled ? '已申报' : '待补',
    e.safetyTrained ? '已培训' : '缺失'
  ]);
  const checkRows = checklist.map(c => {
    const st = ovsCheckState[c.id];
    return [
      c.id,
      c.programCode,
      c.name,
      st?.checked ? '已勾选' : '未执行',
      st?.executor || '',
      st?.conclusion ? OVS_CONCLUSION_MAP[st.conclusion] || st.conclusion : '',
      st?.recordedAt || ''
    ];
  });
  const riskRows = ai.risks.map(r => [OVS_LEVEL_MAP[r.level], r.title, r.evidence, r.suggestion]);

  const sections = ai.outline
    .map(o => `<h2>${escapeHtml(o.heading)}</h2><ul>${o.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`)
    .join('');

  return [
    `<p class="meta">专项编号：${escapeHtml(specCode)}｜生成时间：${escapeHtml(ai.generatedAt)}｜数据性质：前端演示内存态（刷新复位），AI 内容为确定性规则建议，不修改业务事实。</p>`,
    `<h2>口径声明</h2>`,
    `<p>项目涉及金额 <b>${fmtWan(catalog.projectAmountWan)} 万元</b>（${catalog.projectCount} 个专项项目，special-catalog 台账口径）；问题金额 <b>${fmtWan(catalog.findingAmountWan)} 万元</b>（${catalog.findingCount} 项问题，问题台账口径）。两者口径不同，不得混用。合规筛查涉及金额、税务风险敞口、资产账面值、跨境支付金额与外币敞口均为标杆穿透模块独立演示口径。</p>`,
    sections,
    `<h2>附：境外机构区域分布</h2>`,
    table(['区域', '机构/项目数', '高风险数', '外派/当地员工数', '平均风险热度'], regionRows),
    `<h2>附：跨境合规筛查矩阵（${OVS_COMPLIANCE.length} 项）</h2>`,
    table(['编号', '领域', '范围', '结果', '等级', '命中数', '筛查涉及金额(万元)', '责任方'], compRows),
    `<h2>附：外币敞口（折算万元）</h2>`,
    table(['币种', '净敞口(万外币)', '汇率', '折人民币(万元)', '套保比例', '未套保(万元)'], fxRows),
    `<h2>附：税务风险清单（万元）</h2>`,
    table(['编号', '风险领域', '主体', '等级', '涉税业务金额', '敞口测算', '状态'], taxRows),
    `<h2>附：境外资产台账（万元）</h2>`,
    table(['编号', '资产名称', '主体', '类型', '账面值', '产权登记', '保管方'], assetRows),
    `<h2>附：跨境支付审批（万元）</h2>`,
    table(['编号', '日期', '主体', '类型', '金额', '状态', '限额/备案检查'], payRows),
    `<h2>附：外派人员合规清单</h2>`,
    table(['编号', '姓名', '国家', '岗位', '签证类型', '到期日', '许可', '个税', '安全培训'], expatRows),
    `<h2>附：审计程序执行记录（内存态）</h2>`,
    table(['编号', '程序号', '程序名称', '勾选', '执行人', '结论', '记录时间'], checkRows),
    `<h2>附：AI 研判风险与建议</h2>`,
    table(['等级', '风险', '证据（带数字）', '建议'], riskRows),
    `<p class="meta">本报告为前端演示草稿，不构成正式审计报告或法律/税务意见；正式报告须以现场审计证据、函证与被审计单位确认结果为准。</p>`
  ].join('\n');
}
