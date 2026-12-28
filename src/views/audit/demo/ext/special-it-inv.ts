/**
 * 20261225-chenweihua：W13 专项审计（IT 审计 / 投资后评价 / 境外审计 / 迎检管理）演示内存库。
 * 模块级单例 reactive，演示态修改结论 / 重新计算 / 发起资料收集等操作实时改写，resetSpecialItInvDemo() 复位。
 * 返回形状与契约一致：分页 { rows, total, pageNum, pageSize }；口径对齐央企专项审计台账。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- IT 审计 ----------------

export type ItSysStatus = 'RUNNING' | 'DEPRECATED';
export type ControlType = 'ITGC' | 'ITAC';
export type ItConclusion = 'PASS' | 'FAIL' | 'NA';

export interface ItSystem {
  id: string;
  code: string;
  name: string;
  level: string;
  dept: string;
  onlineYear: number;
  status: ItSysStatus;
  owner: string;
  note: string;
}

export interface ItTest {
  id: string;
  item: string;
  controlType: ControlType;
  conclusion: ItConclusion;
  systemId: string;
  owner: string;
  testedAt: string;
  note: string;
}

export interface AccountDiff {
  type: 'ADDED' | 'REMOVED' | 'CHANGED';
  account: string;
  detail: string;
}

export interface AccountSnapshot {
  id: string;
  systemId: string;
  beforeAt: string;
  afterAt: string;
  added: number;
  removed: number;
  changed: number;
  details: AccountDiff[];
}

export const CONTROL_TYPE_MAP: Record<ControlType, string> = {
  ITGC: 'ITGC 一般控制',
  ITAC: 'ITAC 应用控制'
};

export const CONTROL_TYPE_OPTIONS = (Object.keys(CONTROL_TYPE_MAP) as ControlType[]).map(k => ({
  label: CONTROL_TYPE_MAP[k],
  value: k
}));

export const IT_CONCLUSION_MAP: Record<ItConclusion, string> = {
  PASS: '通过',
  FAIL: '不通过',
  NA: '不适用'
};

export const IT_CONCLUSION_OPTIONS = (Object.keys(IT_CONCLUSION_MAP) as ItConclusion[]).map(k => ({
  label: IT_CONCLUSION_MAP[k],
  value: k
}));

// ---------------- 投资后评价 ----------------

export interface InvIndicator {
  key: string;
  name: string;
  unit: string;
  target: number;
  actual: number;
  deviationPct: number;
}

export interface InvProject {
  id: string;
  code: string;
  name: string;
  location: string;
  investWan: number;
  postYear: number;
  status: 'ONGOING' | 'EVALUATED' | 'CLOSED';
  indicators: InvIndicator[];
  findings: number;
  owner: string;
  updatedAt: string;
}

// ---------------- 境外审计 ----------------

export type OvsStatus = 'NOT_STARTED' | 'COLLECTING' | 'REVIEWING' | 'CLOSED';

export interface OvsIssue {
  id: string;
  code: string;
  title: string;
  level: 'HIGH' | 'MID' | 'LOW';
  owner: string;
  status: 'OPEN' | 'FIXING' | 'CLOSED';
}

export interface OverseasEntity {
  id: string;
  code: string;
  country: string;
  orgName: string;
  bizType: string;
  status: OvsStatus;
  submitRate: number;
  issueCount: number;
  issues: OvsIssue[];
  owner: string;
  updatedAt: string;
  note: string;
}

export const OVS_STATUS_MAP: Record<OvsStatus, string> = {
  NOT_STARTED: '未启动',
  COLLECTING: '资料收集中',
  REVIEWING: '审核中',
  CLOSED: '已完成'
};

export const OVS_STATUS_OPTIONS = (Object.keys(OVS_STATUS_MAP) as OvsStatus[]).map(k => ({
  label: OVS_STATUS_MAP[k],
  value: k
}));

// ---------------- 迎检管理 ----------------

export type InspInspector = 'AUDIT_OFFICE' | 'SASAC' | 'GROUP' | 'INTERNAL';
export type InspStatus = 'NOT_STARTED' | 'PREPARING' | 'ONGOING' | 'CLOSED';

export interface InspDoc {
  name: string;
  owner: string;
  status: 'READY' | 'PENDING' | 'OVERDUE';
  dueDate: string;
}

export interface InspectionTask {
  id: string;
  code: string;
  inspector: InspInspector;
  theme: string;
  startDate: string;
  endDate: string;
  status: InspStatus;
  docs: InspDoc[];
  issueCount: number;
  remediationProgress: number;
  owner: string;
  note: string;
}

export const INSPECTOR_MAP: Record<InspInspector, string> = {
  AUDIT_OFFICE: '审计署',
  SASAC: '国资委',
  GROUP: '上级集团',
  INTERNAL: '内部检查'
};

export const INSPECTOR_OPTIONS = (Object.keys(INSPECTOR_MAP) as InspInspector[]).map(k => ({
  label: INSPECTOR_MAP[k],
  value: k
}));

export const INSP_STATUS_MAP: Record<InspStatus, string> = {
  NOT_STARTED: '待迎检',
  PREPARING: '准备中',
  ONGOING: '迎检中',
  CLOSED: '已结束'
};

export const INSP_STATUS_OPTIONS = (Object.keys(INSP_STATUS_MAP) as InspStatus[]).map(k => ({
  label: INSP_STATUS_MAP[k],
  value: k
}));

// ---------------- 种子数据 ----------------

const seedItSystems: ItSystem[] = [
  {
    id: 'ITS-001',
    code: 'ITS-001',
    name: 'ERP 核心经营管理系统',
    level: '等保三级',
    dept: '财务部 / 信息部',
    onlineYear: 2019,
    status: 'RUNNING',
    owner: '信息技术部-许斌',
    note: '覆盖采购、库存、销售与财务核算'
  },
  {
    id: 'ITS-002',
    code: 'ITS-002',
    name: 'SRM 供应商与采购协同平台',
    level: '等保二级',
    dept: '采购部',
    onlineYear: 2021,
    status: 'RUNNING',
    owner: '信息技术部-林芳',
    note: '供应商准入、招投标与订单协同'
  },
  {
    id: 'ITS-003',
    code: 'ITS-003',
    name: 'HR 人力资源管理系统',
    level: '等保二级',
    dept: '人力资源部',
    onlineYear: 2020,
    status: 'RUNNING',
    owner: '信息技术部-吴刚',
    note: '组织人事、薪酬与考勤管理'
  },
  {
    id: 'ITS-004',
    code: 'ITS-004',
    name: 'OA 协同办公与流程平台',
    level: '等保二级',
    dept: '综合管理部',
    onlineYear: 2018,
    status: 'RUNNING',
    owner: '信息技术部-许斌',
    note: '公文、审批流程与会议管理'
  },
  {
    id: 'ITS-005',
    code: 'ITS-005',
    name: '财务共享报销与影像系统',
    level: '等保三级',
    dept: '财务部',
    onlineYear: 2022,
    status: 'RUNNING',
    owner: '财务部-王敏',
    note: '报销单据影像采集与共享核算'
  },
  {
    id: 'ITS-006',
    code: 'ITS-006',
    name: '供应链计划与仓储管理 WMS',
    level: '等保二级',
    dept: '供应链中心',
    onlineYear: 2021,
    status: 'RUNNING',
    owner: '信息技术部-赵强',
    note: '仓储作业、库存批次与发运管理'
  },
  {
    id: 'ITS-007',
    code: 'ITS-007',
    name: '客户关系管理 CRM 系统',
    level: '等保二级',
    dept: '市场部',
    onlineYear: 2020,
    status: 'RUNNING',
    owner: '市场部-林芳',
    note: '客户分级、商机与售后服务台账'
  },
  {
    id: 'ITS-008',
    code: 'ITS-008',
    name: '老版合同台账系统',
    level: '未定级',
    dept: '法务合规部',
    onlineYear: 2015,
    status: 'DEPRECATED',
    owner: '信息技术部-吴刚',
    note: '已迁移至合同管理系统，待下线归档'
  },
  {
    id: 'ITS-009',
    code: 'ITS-009',
    name: '投资项目管理与后评价系统',
    level: '等保二级',
    dept: '战略投资部',
    onlineYear: 2023,
    status: 'RUNNING',
    owner: '战略投资部-郑凯',
    note: '立项、投后跟踪与后评价指标归集'
  },
  {
    id: 'ITS-010',
    code: 'ITS-010',
    name: '数据中台与经营分析看板',
    level: '等保三级',
    dept: '信息部 / 财务部',
    onlineYear: 2023,
    status: 'RUNNING',
    owner: '信息技术部-许斌',
    note: '主题数据归集、指标看板与取数权限管控'
  }
];

const seedItTests: ItTest[] = [
  {
    id: 'ITT-001',
    item: '用户账号开通与权限审批流程',
    controlType: 'ITGC',
    conclusion: 'PASS',
    systemId: 'ITS-001',
    owner: '信息技术部-许斌',
    testedAt: '2026-12-10 10:20',
    note: '账号开通均有审批单与岗位权限匹配'
  },
  {
    id: 'ITT-002',
    item: '离职人员账号及时停用',
    controlType: 'ITGC',
    conclusion: 'FAIL',
    systemId: 'ITS-001',
    owner: '信息技术部-许斌',
    testedAt: '2026-12-11 14:05',
    note: '抽查 3 名离职人员账号超过 7 天才停用'
  },
  {
    id: 'ITT-003',
    item: '系统管理员权限定期复核',
    controlType: 'ITGC',
    conclusion: 'PASS',
    systemId: 'ITS-004',
    owner: '信息技术部-吴刚',
    testedAt: '2026-12-12 09:48',
    note: '季度权限复核记录完整'
  },
  {
    id: 'ITT-004',
    item: '交易录入与审批职责分离',
    controlType: 'ITAC',
    conclusion: 'PASS',
    systemId: 'ITS-005',
    owner: '财务部-王敏',
    testedAt: '2026-12-13 11:30',
    note: '报销录入与审批账号分离，无越权操作'
  },
  {
    id: 'ITT-005',
    item: '采购订单三单匹配自动校验',
    controlType: 'ITAC',
    conclusion: 'FAIL',
    systemId: 'ITS-006',
    owner: '信息技术部-赵强',
    testedAt: '2026-12-14 15:16',
    note: '部分入库单未触发发票匹配校验'
  },
  {
    id: 'ITT-006',
    item: '数据备份与恢复演练',
    controlType: 'ITGC',
    conclusion: 'PASS',
    systemId: 'ITS-010',
    owner: '信息技术部-许斌',
    testedAt: '2026-12-15 10:02',
    note: '月度备份有效，恢复演练记录齐全'
  },
  {
    id: 'ITT-007',
    item: '敏感字段访问权限最小化',
    controlType: 'ITAC',
    conclusion: 'PASS',
    systemId: 'ITS-003',
    owner: '人力资源部-吴丽华',
    testedAt: '2026-12-16 13:40',
    note: '薪酬字段仅 HR 与财务指定岗位可见'
  },
  {
    id: 'ITT-008',
    item: '接口报文完整性校验',
    controlType: 'ITAC',
    conclusion: 'NA',
    systemId: 'ITS-007',
    owner: '市场部-林芳',
    testedAt: '2026-12-17 16:22',
    note: '本系统为独立部署，无对外接口，结论不适用'
  },
  {
    id: 'ITT-009',
    item: '密码策略与登录失败锁定',
    controlType: 'ITGC',
    conclusion: 'PASS',
    systemId: 'ITS-002',
    owner: '信息技术部-林芳',
    testedAt: '2026-12-18 09:14',
    note: '密码复杂度与锁定策略符合制度要求'
  },
  {
    id: 'ITT-010',
    item: '投资指标取数口径一致性',
    controlType: 'ITAC',
    conclusion: 'FAIL',
    systemId: 'ITS-009',
    owner: '战略投资部-郑凯',
    testedAt: '2026-12-19 14:48',
    note: '后评价指标取数与财务台账存在口径偏差'
  },
  {
    id: 'ITT-011',
    item: '操作日志留存与审计追溯',
    controlType: 'ITGC',
    conclusion: 'PASS',
    systemId: 'ITS-005',
    owner: '财务部-李慧',
    testedAt: '2026-12-20 10:36',
    note: '关键操作日志留存 180 天以上'
  },
  {
    id: 'ITT-012',
    item: '老版系统数据迁移核对',
    controlType: 'ITAC',
    conclusion: 'NA',
    systemId: 'ITS-008',
    owner: '信息技术部-吴刚',
    testedAt: '2026-12-21 11:10',
    note: '系统已下线，本次测试不适用'
  }
];

const seedSnapshots: AccountSnapshot[] = [
  {
    id: 'SNAP-001',
    systemId: 'ITS-001',
    beforeAt: '2026-09-30 18:00',
    afterAt: '2026-12-25 09:00',
    added: 14,
    removed: 6,
    changed: 9,
    details: [
      { type: 'ADDED', account: 'zhang.wei', detail: '采购部采购员，开通订单录入权限' },
      { type: 'REMOVED', account: 'li.na', detail: '已离职，账号停用并归档' },
      { type: 'CHANGED', account: 'wang.min', detail: '由出纳角色调整为费用审核角色' }
    ]
  },
  {
    id: 'SNAP-002',
    systemId: 'ITS-005',
    beforeAt: '2026-10-15 18:00',
    afterAt: '2026-12-25 09:00',
    added: 5,
    removed: 3,
    changed: 4,
    details: [
      { type: 'ADDED', account: 'chen.jing', detail: '新增共享中心审核岗账号' },
      { type: 'REMOVED', account: 'zhou.tao', detail: '岗位调整，原报销录入账号停用' },
      { type: 'CHANGED', account: 'li.hui', detail: '查看范围由本部扩展至全板块' }
    ]
  },
  {
    id: 'SNAP-003',
    systemId: 'ITS-009',
    beforeAt: '2026-11-01 18:00',
    afterAt: '2026-12-25 09:00',
    added: 3,
    removed: 1,
    changed: 2,
    details: [
      { type: 'ADDED', account: 'zheng.kai', detail: '投后评价填报岗账号' },
      { type: 'CHANGED', account: 'huang.tao', detail: '由只读权限调整为指标维护权限' }
    ]
  },
  {
    id: 'SNAP-004',
    systemId: 'ITS-004',
    beforeAt: '2026-09-30 18:00',
    afterAt: '2026-12-25 09:00',
    added: 9,
    removed: 8,
    changed: 6,
    details: [
      { type: 'ADDED', account: 'wu.yue', detail: '新入职行政专员账号' },
      { type: 'REMOVED', account: 'qian.fang', detail: '离职账号停用' },
      { type: 'CHANGED', account: 'lu.jian', detail: '审批权限由部门级调整为公司级' }
    ]
  }
];

function invIndicators(values: { irr: number; npv: number; payback: number; eva: number }): InvIndicator[] {
  const rows: Array<[string, string, string, number, number]> = [
    ['irr', '内部收益率 IRR', '%', 12, values.irr],
    ['npv', '净现值 NPV', '万元', 5000, values.npv],
    ['payback', '投资回收期', '年', 6, values.payback],
    ['eva', '经济增加值 EVA', '万元', 1800, values.eva]
  ];
  return rows.map(([key, name, unit, target, actual]) => {
    const deviationPct = target === 0 ? 0 : Number((((actual - target) / Math.abs(target)) * 100).toFixed(1));
    return { key, name, unit, target, actual, deviationPct };
  });
}

const seedInvProjects: InvProject[] = [
  {
    id: 'PRJ-2026-01',
    code: 'PRJ-2026-01',
    name: '华东智能制造基地股权投资项目',
    location: '苏州市工业园区',
    investWan: 18000,
    postYear: 2026,
    status: 'EVALUATED',
    indicators: invIndicators({ irr: 13.6, npv: 5820, payback: 5.4, eva: 2140 }),
    findings: 2,
    owner: '战略投资部-郑凯',
    updatedAt: '2026-12-18 10:20'
  },
  {
    id: 'PRJ-2026-02',
    code: 'PRJ-2026-02',
    name: '新能源产业链并购整合项目',
    location: '常州市武进区',
    investWan: 32000,
    postYear: 2026,
    status: 'EVALUATED',
    indicators: invIndicators({ irr: 9.8, npv: 3650, payback: 7.1, eva: 1280 }),
    findings: 4,
    owner: '战略投资部-郑凯',
    updatedAt: '2026-12-15 14:32'
  },
  {
    id: 'PRJ-2026-03',
    code: 'PRJ-2026-03',
    name: '软件与信息服务子公司增资项目',
    location: '广州市天河区',
    investWan: 6500,
    postYear: 2025,
    status: 'CLOSED',
    indicators: invIndicators({ irr: 14.2, npv: 4200, payback: 4.8, eva: 1960 }),
    findings: 1,
    owner: '战略投资部-黄涛',
    updatedAt: '2026-11-28 16:08'
  },
  {
    id: 'PRJ-2026-04',
    code: 'PRJ-2026-04',
    name: '仓储物流设施重资产投资项目',
    location: '佛山市顺德区',
    investWan: 12000,
    postYear: 2026,
    status: 'ONGOING',
    indicators: invIndicators({ irr: 11.4, npv: 4180, payback: 5.9, eva: 1620 }),
    findings: 0,
    owner: '战略投资部-郑凯',
    updatedAt: '2026-12-20 09:46'
  },
  {
    id: 'PRJ-2026-05',
    code: 'PRJ-2026-05',
    name: '新材料产业园参股项目',
    location: '重庆市江津区',
    investWan: 15000,
    postYear: 2026,
    status: 'EVALUATED',
    indicators: invIndicators({ irr: 7.6, npv: 2240, payback: 8.2, eva: 980 }),
    findings: 5,
    owner: '战略投资部-黄涛',
    updatedAt: '2026-12-17 11:24'
  },
  {
    id: 'PRJ-2026-06',
    code: 'PRJ-2026-06',
    name: '研发中心建设固定资产投资项目',
    location: '广州市黄埔区',
    investWan: 9800,
    postYear: 2026,
    status: 'ONGOING',
    indicators: invIndicators({ irr: 12.8, npv: 3560, payback: 5.2, eva: 1740 }),
    findings: 0,
    owner: '战略投资部-郑凯',
    updatedAt: '2026-12-19 15:50'
  },
  {
    id: 'PRJ-2026-07',
    code: 'PRJ-2026-07',
    name: '海外资源开发项目参股投资',
    location: '印度尼西亚 · 苏拉威西',
    investWan: 22000,
    postYear: 2025,
    status: 'CLOSED',
    indicators: invIndicators({ irr: 10.9, npv: 4860, payback: 6.6, eva: 1520 }),
    findings: 3,
    owner: '战略投资部-黄涛',
    updatedAt: '2026-12-10 13:18'
  },
  {
    id: 'PRJ-2026-08',
    code: 'PRJ-2026-08',
    name: '节能环保技术服务子公司投资',
    location: '武汉市汉阳区',
    investWan: 4200,
    postYear: 2026,
    status: 'ONGOING',
    indicators: invIndicators({ irr: 13.1, npv: 2680, payback: 4.5, eva: 1310 }),
    findings: 0,
    owner: '战略投资部-郑凯',
    updatedAt: '2026-12-21 10:02'
  }
];

const seedOverseas: OverseasEntity[] = [
  {
    id: 'OVS-2026-01',
    code: 'OVS-2026-01',
    country: '印度尼西亚',
    orgName: '印尼苏拉威西矿业项目公司',
    bizType: '资源开发',
    status: 'REVIEWING',
    submitRate: 86,
    issueCount: 4,
    issues: [
      {
        id: 'ISS-OVS-01',
        code: 'ISS-OVS-01',
        title: '境外项目决策留痕材料不完整',
        level: 'HIGH',
        owner: '战略投资部-郑凯',
        status: 'FIXING'
      },
      {
        id: 'ISS-OVS-02',
        code: 'ISS-OVS-02',
        title: '当地用工合规台账待补充',
        level: 'MID',
        owner: '人力资源部-吴丽华',
        status: 'OPEN'
      },
      {
        id: 'ISS-OVS-03',
        code: 'ISS-OVS-03',
        title: '关联交易定价依据不充分',
        level: 'MID',
        owner: '财务部-王敏',
        status: 'FIXING'
      },
      {
        id: 'ISS-OVS-04',
        code: 'ISS-OVS-04',
        title: '外汇资金归集流程待规范',
        level: 'LOW',
        owner: '财务部-李慧',
        status: 'OPEN'
      }
    ],
    owner: '内控审计部-周琳',
    updatedAt: '2026-12-20 15:30',
    note: '重点核查境外投资决策、资金与合规事项'
  },
  {
    id: 'OVS-2026-02',
    code: 'OVS-2026-02',
    country: '新加坡',
    orgName: '新加坡贸易与采购平台公司',
    bizType: '国际贸易',
    status: 'COLLECTING',
    submitRate: 62,
    issueCount: 1,
    issues: [
      {
        id: 'ISS-OVS-05',
        code: 'ISS-OVS-05',
        title: '境外关联采购定价资料待提交',
        level: 'MID',
        owner: '采购部-陈静',
        status: 'OPEN'
      }
    ],
    owner: '内控审计部-罗静',
    updatedAt: '2026-12-18 10:12',
    note: '资料清单已下发，待补充采购与结算凭证'
  },
  {
    id: 'OVS-2026-03',
    code: 'OVS-2026-03',
    country: '德国',
    orgName: '德国研发中心',
    bizType: '技术研发',
    status: 'CLOSED',
    submitRate: 100,
    issueCount: 2,
    issues: [
      {
        id: 'ISS-OVS-06',
        code: 'ISS-OVS-06',
        title: '研发经费跨境列支口径待规范',
        level: 'LOW',
        owner: '财务部-李慧',
        status: 'CLOSED'
      },
      {
        id: 'ISS-OVS-07',
        code: 'ISS-OVS-07',
        title: '当地知识产权登记手续待完善',
        level: 'MID',
        owner: '科研院所-高志明',
        status: 'CLOSED'
      }
    ],
    owner: '内控审计部-周琳',
    updatedAt: '2026-11-25 14:40',
    note: '后评价与合规检查已完成，问题闭环'
  },
  {
    id: 'OVS-2026-04',
    code: 'OVS-2026-04',
    country: '阿联酋',
    orgName: '中东区域销售代表处',
    bizType: '市场销售',
    status: 'NOT_STARTED',
    submitRate: 0,
    issueCount: 0,
    issues: [],
    owner: '内控审计部-罗静',
    updatedAt: '2026-12-12 09:26',
    note: '拟纳入 2027 年上半年境外审计计划'
  },
  {
    id: 'OVS-2026-05',
    code: 'OVS-2026-05',
    country: '巴西',
    orgName: '南美装配制造合资公司',
    bizType: '装备制造',
    status: 'COLLECTING',
    submitRate: 48,
    issueCount: 3,
    issues: [
      {
        id: 'ISS-OVS-08',
        code: 'ISS-OVS-08',
        title: '合资协议与出资凭证待核对',
        level: 'HIGH',
        owner: '战略投资部-黄涛',
        status: 'OPEN'
      },
      {
        id: 'ISS-OVS-09',
        code: 'ISS-OVS-09',
        title: '当地税务合规申报待复核',
        level: 'MID',
        owner: '财务部-王敏',
        status: 'OPEN'
      },
      {
        id: 'ISS-OVS-10',
        code: 'ISS-OVS-10',
        title: '存货盘点记录不完整',
        level: 'LOW',
        owner: '供应链中心-赵强',
        status: 'FIXING'
      }
    ],
    owner: '内控审计部-何勇',
    updatedAt: '2026-12-19 16:08',
    note: '资料清单分两批次收集，财务台账优先'
  },
  {
    id: 'OVS-2026-06',
    code: 'OVS-2026-06',
    country: '澳大利亚',
    orgName: '澳洲资源投资合伙企业',
    bizType: '资源投资',
    status: 'REVIEWING',
    submitRate: 78,
    issueCount: 2,
    issues: [
      {
        id: 'ISS-OVS-11',
        code: 'ISS-OVS-11',
        title: '投后分红与权益变动台账待核对',
        level: 'MID',
        owner: '战略投资部-郑凯',
        status: 'FIXING'
      },
      {
        id: 'ISS-OVS-12',
        code: 'ISS-OVS-12',
        title: '境外担保事项授权文件待补充',
        level: 'HIGH',
        owner: '法务合规部-周琳',
        status: 'OPEN'
      }
    ],
    owner: '内控审计部-周琳',
    updatedAt: '2026-12-17 11:52',
    note: '重点核查对外担保与权益变动'
  },
  {
    id: 'OVS-2026-07',
    code: 'OVS-2026-07',
    country: '越南',
    orgName: '越南加工制造基地',
    bizType: '加工制造',
    status: 'COLLECTING',
    submitRate: 55,
    issueCount: 1,
    issues: [
      {
        id: 'ISS-OVS-13',
        code: 'ISS-OVS-13',
        title: '跨境设备采购合同倒签事项待说明',
        level: 'MID',
        owner: '采购部-陈静',
        status: 'OPEN'
      }
    ],
    owner: '内控审计部-何勇',
    updatedAt: '2026-12-15 13:36',
    note: '待补充设备采购与安装验收资料'
  },
  {
    id: 'OVS-2026-08',
    code: 'OVS-2026-08',
    country: '南非',
    orgName: '南部非洲售后服务网点',
    bizType: '售后服务',
    status: 'NOT_STARTED',
    submitRate: 0,
    issueCount: 0,
    issues: [],
    owner: '内控审计部-罗静',
    updatedAt: '2026-12-08 10:44',
    note: '规模较小，拟结合现场巡检一并核查'
  }
];

const seedInspections: InspectionTask[] = [
  {
    id: 'INSP-2026-01',
    code: 'INSP-2026-01',
    inspector: 'AUDIT_OFFICE',
    theme: '央企财经纪律与重大投资专项审计',
    startDate: '2026-03-10',
    endDate: '2026-04-18',
    status: 'CLOSED',
    docs: [
      { name: '任期经营业绩与决算报表', owner: '财务部-王敏', status: 'READY', dueDate: '2026-03-05' },
      { name: '重大投资项目立项与后评价资料', owner: '战略投资部-郑凯', status: 'READY', dueDate: '2026-03-05' },
      { name: '采购与招标管理制度汇编', owner: '采购部-陈静', status: 'READY', dueDate: '2026-03-06' }
    ],
    issueCount: 6,
    remediationProgress: 82,
    owner: '内控审计部-罗静',
    note: '审计署专项检查，问题整改跟踪至闭环'
  },
  {
    id: 'INSP-2026-02',
    code: 'INSP-2026-02',
    inspector: 'SASAC',
    theme: '国有资本投资与境外经营合规检查',
    startDate: '2026-06-15',
    endDate: '2026-07-22',
    status: 'CLOSED',
    docs: [
      { name: '境外机构台账与投资决策文件', owner: '战略投资部-黄涛', status: 'READY', dueDate: '2026-06-10' },
      { name: '境外资金与担保情况说明', owner: '财务部-李慧', status: 'READY', dueDate: '2026-06-10' },
      { name: '关联交易定价与清单', owner: '法务合规部-周琳', status: 'READY', dueDate: '2026-06-12' }
    ],
    issueCount: 4,
    remediationProgress: 100,
    owner: '内控审计部-周琳',
    note: '国资委合规检查，问题已全部闭环'
  },
  {
    id: 'INSP-2026-03',
    code: 'INSP-2026-03',
    inspector: 'GROUP',
    theme: '集团年度内控体系有效性评价',
    startDate: '2026-09-08',
    endDate: '2026-10-15',
    status: 'CLOSED',
    docs: [
      { name: '内控手册与制度清单', owner: '内控审计部-罗静', status: 'READY', dueDate: '2026-09-02' },
      { name: '关键控制测试底稿', owner: '内控审计部-何勇', status: 'READY', dueDate: '2026-09-03' },
      { name: '缺陷认定与整改台账', owner: '内控审计部-周琳', status: 'READY', dueDate: '2026-09-05' }
    ],
    issueCount: 8,
    remediationProgress: 74,
    owner: '内控审计部-罗静',
    note: '集团内控评价，缺陷整改持续跟踪'
  },
  {
    id: 'INSP-2026-04',
    code: 'INSP-2026-04',
    inspector: 'AUDIT_OFFICE',
    theme: '资源行业生态环保与安全生产专项检查',
    startDate: '2026-11-20',
    endDate: '2026-12-18',
    status: 'ONGOING',
    docs: [
      { name: '环保设施运行与排放记录', owner: '工程管理部-赵强', status: 'READY', dueDate: '2026-11-15' },
      { name: '安全生产台账与培训记录', owner: '综合管理部-林芳', status: 'PENDING', dueDate: '2026-11-18' },
      { name: '在建项目环评批复文件', owner: '工程管理部-陈静', status: 'OVERDUE', dueDate: '2026-11-16' }
    ],
    issueCount: 3,
    remediationProgress: 35,
    owner: '内控审计部-何勇',
    note: '现场检查进行中，资料缺口限期补齐'
  },
  {
    id: 'INSP-2026-05',
    code: 'INSP-2026-05',
    inspector: 'SASAC',
    theme: '科技创新投入与成果转化专项督导',
    startDate: '2027-01-12',
    endDate: '2027-02-10',
    status: 'PREPARING',
    docs: [
      { name: '研发投入归集与专利清单', owner: '科研院所-高志明', status: 'PENDING', dueDate: '2027-01-06' },
      { name: '科技成果转化收益台账', owner: '战略发展部-黄涛', status: 'PENDING', dueDate: '2027-01-06' }
    ],
    issueCount: 0,
    remediationProgress: 0,
    owner: '内控审计部-周琳',
    note: '督导材料准备中，按清单归集'
  },
  {
    id: 'INSP-2026-06',
    code: 'INSP-2026-06',
    inspector: 'INTERNAL',
    theme: '采购与供应商管理专项内部检查',
    startDate: '2026-08-04',
    endDate: '2026-08-29',
    status: 'CLOSED',
    docs: [
      { name: '供应商准入与比选记录', owner: '采购部-陈静', status: 'READY', dueDate: '2026-07-30' },
      { name: '框架协议与订单台账', owner: '供应链中心-赵强', status: 'READY', dueDate: '2026-07-31' }
    ],
    issueCount: 5,
    remediationProgress: 90,
    owner: '内控审计部-何勇',
    note: '内部检查问题集中在供应商资质留痕'
  },
  {
    id: 'INSP-2026-07',
    code: 'INSP-2026-07',
    inspector: 'GROUP',
    theme: '海外资产与风险防控专项检查',
    startDate: '2027-03-02',
    endDate: '2027-03-26',
    status: 'NOT_STARTED',
    docs: [
      { name: '境外机构清单与权属文件', owner: '战略投资部-黄涛', status: 'PENDING', dueDate: '2027-02-25' },
      { name: '境外担保与资金往来说明', owner: '财务部-李慧', status: 'PENDING', dueDate: '2027-02-25' }
    ],
    issueCount: 0,
    remediationProgress: 0,
    owner: '内控审计部-罗静',
    note: '待检查通知正式下发后启动'
  },
  {
    id: 'INSP-2026-08',
    code: 'INSP-2026-08',
    inspector: 'INTERNAL',
    theme: '费用报销与薪酬福利合规抽查',
    startDate: '2026-10-12',
    endDate: '2026-11-06',
    status: 'CLOSED',
    docs: [
      { name: '报销制度与审批权限表', owner: '财务部-王敏', status: 'READY', dueDate: '2026-10-08' },
      { name: '薪酬发放与个税申报台账', owner: '人力资源部-吴丽华', status: 'READY', dueDate: '2026-10-09' }
    ],
    issueCount: 7,
    remediationProgress: 68,
    owner: '内控审计部-周琳',
    note: '抽查问题集中在招待费与差旅补贴'
  }
];

// ---------------- 内存状态 ----------------

export const specialItInvState = reactive({
  itSystems: [] as ItSystem[],
  itTests: [] as ItTest[],
  snapshots: [] as AccountSnapshot[],
  invProjects: [] as InvProject[],
  overseas: [] as OverseasEntity[],
  inspections: [] as InspectionTask[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetSpecialItInvDemo(): void {
  specialItInvState.itSystems = clone(seedItSystems);
  specialItInvState.itTests = clone(seedItTests);
  specialItInvState.snapshots = clone(seedSnapshots);
  specialItInvState.invProjects = clone(seedInvProjects);
  specialItInvState.overseas = clone(seedOverseas);
  specialItInvState.inspections = clone(seedInspections);
}

resetSpecialItInvDemo();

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

// ---------------- IT 审计 ----------------

export function itSystemPage(params: {
  status?: ItSysStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ItSystem> {
  const text = kw(params.keyword);
  const list = specialItInvState.itSystems.filter(i => {
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.name, i.code, i.dept, i.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function itTestList(params: {
  systemId?: string;
  controlType?: ControlType | null;
  conclusion?: ItConclusion | null;
  keyword?: string;
}): ItTest[] {
  const text = kw(params.keyword);
  return clone(
    specialItInvState.itTests.filter(t => {
      if (params.systemId && t.systemId !== params.systemId) return false;
      if (params.controlType && t.controlType !== params.controlType) return false;
      if (params.conclusion && t.conclusion !== params.conclusion) return false;
      if (text && ![t.item, t.owner, t.note].some(v => kw(v).includes(text))) return false;
      return true;
    })
  );
}

export function itTestConclusion(id: string, conclusion: ItConclusion): void {
  const item = specialItInvState.itTests.find(t => t.id === id);
  if (!item) throw new Error('AUD-ITT-404 测试项不存在');
  if (conclusion !== 'PASS' && conclusion !== 'FAIL' && conclusion !== 'NA') {
    throw new Error('AUD-ITT-400 测试结论取值非法');
  }
  item.conclusion = conclusion;
  item.testedAt = now();
}

export function snapshotList(systemId?: string): AccountSnapshot[] {
  return clone(specialItInvState.snapshots.filter(s => (systemId ? s.systemId === systemId : true)));
}

export function snapshotDetail(id: string): AccountSnapshot {
  const item = specialItInvState.snapshots.find(s => s.id === id);
  if (!item) throw new Error('AUD-SNAP-404 账号快照不存在');
  return clone(item);
}

// ---------------- 投资后评价 ----------------

export function invProjectPage(params: {
  postYear?: number | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<InvProject> {
  const text = kw(params.keyword);
  const list = specialItInvState.invProjects.filter(i => {
    if (params.postYear && i.postYear !== Number(params.postYear)) return false;
    if (text && ![i.name, i.code, i.location, i.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function invProjectDetail(id: string): InvProject {
  const item = specialItInvState.invProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-INV-404 投资项目不存在');
  return clone(item);
}

/** 重新计算：在内存中模拟指标取数重跑，偏差在 ±2% 内微调 */
export function invRecalc(id: string): InvProject {
  const item = specialItInvState.invProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-INV-404 投资项目不存在');
  item.indicators.forEach(ind => {
    const drift = Number((ind.target * 0.02 * (Math.random() > 0.5 ? 1 : -1)).toFixed(1));
    ind.actual = Number((ind.actual + drift).toFixed(1));
    ind.deviationPct =
      ind.target === 0 ? 0 : Number((((ind.actual - ind.target) / Math.abs(targetOf(ind))) * 100).toFixed(1));
  });
  item.updatedAt = now();
  return clone(item);
}

function targetOf(ind: InvIndicator): number {
  return ind.target;
}

// ---------------- 境外审计 ----------------

export function overseasPage(params: {
  country?: string | null;
  status?: OvsStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<OverseasEntity> {
  const text = kw(params.keyword);
  const list = specialItInvState.overseas.filter(i => {
    if (params.country && i.country !== params.country) return false;
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.orgName, i.country, i.bizType, i.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function overseasDetail(id: string): OverseasEntity {
  const item = specialItInvState.overseas.find(i => i.id === id);
  if (!item) throw new Error('AUD-OVS-404 境外机构不存在');
  return clone(item);
}

export function overseasCollect(id: string): OverseasEntity {
  const item = specialItInvState.overseas.find(i => i.id === id);
  if (!item) throw new Error('AUD-OVS-404 境外机构不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-OVS-422 已完成项目不能重复发起资料收集');
  item.status = 'COLLECTING';
  if (item.submitRate < 100) item.submitRate = Math.min(100, item.submitRate + 12);
  item.updatedAt = now();
  item.note = '资料收集任务已发起，清单已推送至境外机构联系人';
  return clone(item);
}

// ---------------- 迎检管理 ----------------

export function inspectionPage(params: {
  inspector?: InspInspector | null;
  status?: InspStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<InspectionTask> {
  const text = kw(params.keyword);
  const list = specialItInvState.inspections.filter(i => {
    if (params.inspector && i.inspector !== params.inspector) return false;
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.theme, i.code, i.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function inspectionDetail(id: string): InspectionTask {
  const item = specialItInvState.inspections.find(i => i.id === id);
  if (!item) throw new Error('AUD-INSP-404 检查任务不存在');
  return clone(item);
}

// ================= 20261227-C10 深度补齐：台账 / 子表 / 状态流转（演示内存态，刷新复位） =================

let c10Seq = 100;
function c10Id(prefix: string): string {
  c10Seq += 1;
  return `${prefix}-c10-${c10Seq}`;
}

// ---------- IT 审计 ----------

export interface ItSystemCmd {
  code?: string;
  name: string;
  level?: string;
  dept?: string;
  onlineYear?: number;
  status?: ItSysStatus;
  owner?: string;
  note?: string;
}

export function itSystemCreate(cmd: ItSystemCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-ITS-400 系统名称不能为空');
  const id = c10Id('ITS');
  const item: ItSystem = {
    id,
    code: cmd.code?.trim() || id,
    name: cmd.name.trim(),
    level: cmd.level?.trim() || '等保三级',
    dept: cmd.dept?.trim() || '信息技术部',
    onlineYear: Number(cmd.onlineYear) || new Date().getFullYear(),
    status: cmd.status || 'RUNNING',
    owner: cmd.owner?.trim() || 'IT 审计组',
    note: cmd.note?.trim() || ''
  };
  specialItInvState.itSystems.unshift(item);
  return id;
}

export function itSystemUpdate(id: string, cmd: Partial<ItSystemCmd>): void {
  const item = specialItInvState.itSystems.find(i => i.id === id);
  if (!item) throw new Error('AUD-ITS-404 系统不存在');
  if (cmd.name !== undefined && !cmd.name.trim()) throw new Error('AUD-ITS-400 系统名称不能为空');
  Object.assign(item, {
    code: cmd.code?.trim() || item.code,
    name: cmd.name?.trim() ?? item.name,
    level: cmd.level ?? item.level,
    dept: cmd.dept?.trim() || item.dept,
    onlineYear: cmd.onlineYear ?? item.onlineYear,
    status: cmd.status ?? item.status,
    owner: cmd.owner?.trim() || item.owner,
    note: cmd.note ?? item.note
  });
}

export function itSystemRemove(id: string): void {
  const idx = specialItInvState.itSystems.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-ITS-404 系统不存在');
  specialItInvState.itSystems.splice(idx, 1);
}

export interface ItTestCmd {
  item: string;
  controlType: ControlType;
  conclusion?: ItConclusion;
  systemId: string;
  owner?: string;
  note?: string;
}

export function itTestCreate(cmd: ItTestCmd): string {
  if (!cmd.item.trim()) throw new Error('AUD-ITT-400 测试项不能为空');
  if (!cmd.systemId) throw new Error('AUD-ITT-400 请选择关联系统');
  const id = c10Id('ITT');
  specialItInvState.itTests.unshift({
    id,
    item: cmd.item.trim(),
    controlType: cmd.controlType,
    conclusion: cmd.conclusion || 'NA',
    systemId: cmd.systemId,
    owner: cmd.owner?.trim() || 'IT 审计组',
    testedAt: now(),
    note: cmd.note?.trim() || ''
  });
  return id;
}

export function itTestUpdate(id: string, cmd: Partial<ItTestCmd>): void {
  const item = specialItInvState.itTests.find(t => t.id === id);
  if (!item) throw new Error('AUD-ITT-404 测试项不存在');
  if (cmd.item !== undefined && !cmd.item.trim()) throw new Error('AUD-ITT-400 测试项不能为空');
  Object.assign(item, {
    item: cmd.item?.trim() ?? item.item,
    controlType: cmd.controlType ?? item.controlType,
    conclusion: cmd.conclusion ?? item.conclusion,
    systemId: cmd.systemId ?? item.systemId,
    owner: cmd.owner?.trim() || item.owner,
    note: cmd.note ?? item.note,
    testedAt: now()
  });
}

export function itTestRemove(id: string): void {
  const idx = specialItInvState.itTests.findIndex(t => t.id === id);
  if (idx < 0) throw new Error('AUD-ITT-404 测试项不存在');
  specialItInvState.itTests.splice(idx, 1);
}

export function snapshotRemove(id: string): void {
  const idx = specialItInvState.snapshots.findIndex(s => s.id === id);
  if (idx < 0) throw new Error('AUD-SNAP-404 快照不存在');
  specialItInvState.snapshots.splice(idx, 1);
}

export function snapshotDiffAdd(id: string, diff: AccountDiff): void {
  const snap = specialItInvState.snapshots.find(s => s.id === id);
  if (!snap) throw new Error('AUD-SNAP-404 快照不存在');
  if (!diff.account.trim() || !diff.detail.trim()) throw new Error('AUD-SNAP-400 账号与差异说明不能为空');
  snap.details.push({ ...diff, account: diff.account.trim(), detail: diff.detail.trim() });
  if (diff.type === 'ADDED') snap.added += 1;
  if (diff.type === 'REMOVED') snap.removed += 1;
  if (diff.type === 'CHANGED') snap.changed += 1;
}

export function snapshotDiffRemove(id: string, index: number): void {
  const snap = specialItInvState.snapshots.find(s => s.id === id);
  if (!snap) throw new Error('AUD-SNAP-404 快照不存在');
  if (index < 0 || index >= snap.details.length) throw new Error('AUD-SNAP-404 差异明细不存在');
  const [removed] = snap.details.splice(index, 1);
  if (removed.type === 'ADDED') snap.added = Math.max(0, snap.added - 1);
  if (removed.type === 'REMOVED') snap.removed = Math.max(0, snap.removed - 1);
  if (removed.type === 'CHANGED') snap.changed = Math.max(0, snap.changed - 1);
}

// ---------- 投资后评价 ----------

export type InvStatus = InvProject['status'];

export interface InvCmd {
  code?: string;
  name: string;
  location?: string;
  investWan?: number;
  postYear?: number;
  owner?: string;
}

export function invProjectCreate(cmd: InvCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-INV-400 项目名称不能为空');
  const id = c10Id('INV');
  specialItInvState.invProjects.unshift({
    id,
    code: cmd.code?.trim() || id,
    name: cmd.name.trim(),
    location: cmd.location?.trim() || '待补充',
    investWan: Number(cmd.investWan) || 0,
    postYear: Number(cmd.postYear) || new Date().getFullYear(),
    status: 'ONGOING',
    indicators: [],
    findings: 0,
    owner: cmd.owner?.trim() || '投资审计组',
    updatedAt: now()
  });
  return id;
}

export function invProjectUpdate(id: string, cmd: Partial<InvCmd>): void {
  const item = specialItInvState.invProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-INV-404 投资项目不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-INV-422 已归档项目为只读');
  if (cmd.name !== undefined && !cmd.name.trim()) throw new Error('AUD-INV-400 项目名称不能为空');
  Object.assign(item, {
    code: cmd.code?.trim() || item.code,
    name: cmd.name?.trim() ?? item.name,
    location: cmd.location?.trim() || item.location,
    investWan: cmd.investWan ?? item.investWan,
    postYear: cmd.postYear ?? item.postYear,
    owner: cmd.owner?.trim() || item.owner
  });
  item.updatedAt = now();
}

export function invProjectRemove(id: string): void {
  const idx = specialItInvState.invProjects.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-INV-404 投资项目不存在');
  if (specialItInvState.invProjects[idx].status === 'CLOSED') throw new Error('AUD-INV-422 已归档项目不能删除');
  specialItInvState.invProjects.splice(idx, 1);
}

const INV_NEXT: Record<InvStatus, InvStatus[]> = {
  ONGOING: ['EVALUATED'],
  EVALUATED: ['CLOSED', 'ONGOING'],
  CLOSED: []
};

export function invProjectStatus(id: string, status: InvStatus): void {
  const item = specialItInvState.invProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-INV-404 投资项目不存在');
  if (!INV_NEXT[item.status].includes(status)) {
    throw new Error(`AUD-INV-422 非法状态流转：${item.status} → ${status}`);
  }
  item.status = status;
  item.updatedAt = now();
}

export function invIndicatorSave(id: string, indicator: InvIndicator): void {
  const item = specialItInvState.invProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-INV-404 投资项目不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-INV-422 已归档项目不能维护指标');
  if (!indicator.name.trim()) throw new Error('AUD-INV-400 指标名称不能为空');
  if (!Number.isFinite(indicator.target) || indicator.target === 0) throw new Error('AUD-INV-400 目标值须为非零数字');
  const idx = item.indicators.findIndex(x => x.key === indicator.key);
  const deviationPct = Number((((indicator.actual - indicator.target) / Math.abs(indicator.target)) * 100).toFixed(1));
  const saved = { ...indicator, name: indicator.name.trim(), deviationPct };
  if (idx >= 0) item.indicators[idx] = saved;
  else item.indicators.push({ ...saved, key: indicator.key || c10Id('KPI') });
  item.updatedAt = now();
}

export function invIndicatorRemove(id: string, key: string): void {
  const item = specialItInvState.invProjects.find(i => i.id === id);
  if (!item) throw new Error('AUD-INV-404 投资项目不存在');
  const idx = item.indicators.findIndex(x => x.key === key);
  if (idx < 0) throw new Error('AUD-INV-404 指标不存在');
  item.indicators.splice(idx, 1);
}

// ---------- 境外审计 ----------

export interface OvsCmd {
  code?: string;
  country: string;
  orgName: string;
  bizType?: string;
  owner?: string;
  note?: string;
}

export function overseasCreate(cmd: OvsCmd): string {
  if (!cmd.country.trim() || !cmd.orgName.trim()) throw new Error('AUD-OVS-400 国家/地区与机构名称不能为空');
  const id = c10Id('OVS');
  specialItInvState.overseas.unshift({
    id,
    code: cmd.code?.trim() || id,
    country: cmd.country.trim(),
    orgName: cmd.orgName.trim(),
    bizType: cmd.bizType?.trim() || '境外经营',
    status: 'NOT_STARTED',
    submitRate: 0,
    issueCount: 0,
    issues: [],
    owner: cmd.owner?.trim() || '境外审计组',
    updatedAt: now(),
    note: cmd.note?.trim() || ''
  });
  return id;
}

export function overseasUpdate(id: string, cmd: Partial<OvsCmd>): void {
  const item = specialItInvState.overseas.find(i => i.id === id);
  if (!item) throw new Error('AUD-OVS-404 境外机构不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-OVS-422 已完成项目为只读');
  Object.assign(item, {
    code: cmd.code?.trim() || item.code,
    country: cmd.country?.trim() ?? item.country,
    orgName: cmd.orgName?.trim() ?? item.orgName,
    bizType: cmd.bizType?.trim() || item.bizType,
    owner: cmd.owner?.trim() || item.owner,
    note: cmd.note ?? item.note
  });
  item.updatedAt = now();
}

export function overseasRemove(id: string): void {
  const idx = specialItInvState.overseas.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-OVS-404 境外机构不存在');
  if (specialItInvState.overseas[idx].status === 'CLOSED') throw new Error('AUD-OVS-422 已完成项目不能删除');
  specialItInvState.overseas.splice(idx, 1);
}

const OVS_NEXT: Record<OvsStatus, OvsStatus[]> = {
  NOT_STARTED: ['COLLECTING'],
  COLLECTING: ['REVIEWING'],
  REVIEWING: ['CLOSED', 'COLLECTING'],
  CLOSED: []
};

export function overseasStatus(id: string, status: OvsStatus): void {
  const item = specialItInvState.overseas.find(i => i.id === id);
  if (!item) throw new Error('AUD-OVS-404 境外机构不存在');
  if (!OVS_NEXT[item.status].includes(status)) {
    throw new Error(`AUD-OVS-422 非法状态流转：${item.status} → ${status}`);
  }
  item.status = status;
  item.updatedAt = now();
}

export function ovsIssueSave(id: string, issue: OvsIssue): void {
  const item = specialItInvState.overseas.find(i => i.id === id);
  if (!item) throw new Error('AUD-OVS-404 境外机构不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-OVS-422 已完成项目不能维护问题');
  if (!issue.title.trim()) throw new Error('AUD-OVS-400 问题标题不能为空');
  const idx = item.issues.findIndex(x => x.id === issue.id);
  const saved = { ...issue, title: issue.title.trim() };
  if (idx >= 0) item.issues[idx] = saved;
  else item.issues.unshift({ ...saved, id: issue.id || c10Id('OVI') });
  item.issueCount = item.issues.length;
  item.updatedAt = now();
}

export function ovsIssueRemove(id: string, issueId: string): void {
  const item = specialItInvState.overseas.find(i => i.id === id);
  if (!item) throw new Error('AUD-OVS-404 境外机构不存在');
  const idx = item.issues.findIndex(x => x.id === issueId);
  if (idx < 0) throw new Error('AUD-OVS-404 问题不存在');
  item.issues.splice(idx, 1);
  item.issueCount = item.issues.length;
}

// ---------- 迎检管理 ----------

export interface InspCmd {
  code?: string;
  inspector: InspInspector;
  theme: string;
  startDate: string;
  endDate: string;
  owner?: string;
  note?: string;
}

export function inspectionCreate(cmd: InspCmd): string {
  if (!cmd.theme.trim()) throw new Error('AUD-INSP-400 检查主题不能为空');
  if (!cmd.startDate || !cmd.endDate) throw new Error('AUD-INSP-400 检查起止日期不能为空');
  if (cmd.endDate < cmd.startDate) throw new Error('AUD-INSP-400 结束日期不能早于开始日期');
  const id = c10Id('INSP');
  specialItInvState.inspections.unshift({
    id,
    code: cmd.code?.trim() || id,
    inspector: cmd.inspector,
    theme: cmd.theme.trim(),
    startDate: cmd.startDate,
    endDate: cmd.endDate,
    status: 'NOT_STARTED',
    docs: [],
    issueCount: 0,
    remediationProgress: 0,
    owner: cmd.owner?.trim() || '迎检联络组',
    note: cmd.note?.trim() || ''
  });
  return id;
}

export function inspectionUpdate(id: string, cmd: Partial<InspCmd>): void {
  const item = specialItInvState.inspections.find(i => i.id === id);
  if (!item) throw new Error('AUD-INSP-404 检查任务不存在');
  if (item.status === 'CLOSED') throw new Error('AUD-INSP-422 已结束任务为只读');
  Object.assign(item, {
    code: cmd.code?.trim() || item.code,
    inspector: cmd.inspector ?? item.inspector,
    theme: cmd.theme?.trim() ?? item.theme,
    startDate: cmd.startDate ?? item.startDate,
    endDate: cmd.endDate ?? item.endDate,
    owner: cmd.owner?.trim() || item.owner,
    note: cmd.note ?? item.note
  });
}

export function inspectionRemove(id: string): void {
  const idx = specialItInvState.inspections.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-INSP-404 检查任务不存在');
  if (specialItInvState.inspections[idx].status === 'CLOSED') throw new Error('AUD-INSP-422 已结束任务不能删除');
  specialItInvState.inspections.splice(idx, 1);
}

const INSP_NEXT: Record<InspStatus, InspStatus[]> = {
  NOT_STARTED: ['PREPARING'],
  PREPARING: ['ONGOING'],
  ONGOING: ['CLOSED'],
  CLOSED: []
};

export function inspectionStatus(id: string, status: InspStatus): void {
  const item = specialItInvState.inspections.find(i => i.id === id);
  if (!item) throw new Error('AUD-INSP-404 检查任务不存在');
  if (!INSP_NEXT[item.status].includes(status)) {
    throw new Error(`AUD-INSP-422 非法状态流转：${item.status} → ${status}`);
  }
  item.status = status;
}

export function inspDocAdd(id: string, doc: InspDoc): void {
  const item = specialItInvState.inspections.find(i => i.id === id);
  if (!item) throw new Error('AUD-INSP-404 检查任务不存在');
  if (!doc.name.trim()) throw new Error('AUD-INSP-400 资料名称不能为空');
  item.docs.push({ ...doc, name: doc.name.trim() });
}

export function inspDocUpdate(id: string, index: number, patch: Partial<InspDoc>): void {
  const item = specialItInvState.inspections.find(i => i.id === id);
  const doc = item?.docs[index];
  if (!item || !doc) throw new Error('AUD-INSP-404 资料不存在');
  Object.assign(doc, patch);
}

export function inspDocRemove(id: string, index: number): void {
  const item = specialItInvState.inspections.find(i => i.id === id);
  if (!item) throw new Error('AUD-INSP-404 检查任务不存在');
  if (index < 0 || index >= item.docs.length) throw new Error('AUD-INSP-404 资料不存在');
  item.docs.splice(index, 1);
}

export function inspectionProgress(id: string, progress: number, issueCount?: number): void {
  const item = specialItInvState.inspections.find(i => i.id === id);
  if (!item) throw new Error('AUD-INSP-404 检查任务不存在');
  if (!Number.isFinite(progress) || progress < 0 || progress > 100) throw new Error('AUD-INSP-400 整改进度须为 0-100');
  item.remediationProgress = Math.round(progress);
  if (issueCount !== undefined && Number.isFinite(issueCount) && issueCount >= 0)
    item.issueCount = Math.round(issueCount);
}
