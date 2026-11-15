// 20261115-chenweihua：伙伴现场审核与持续监控数据层（审核计划 + 发现项整改闭环 + 监控告警 + KYB 联动）。
// 依赖：vue、demo/store（db / pushToast）、demo/governance（gdb.kyb 只读联动）。被依赖：audit.vue、PvAudit* 组件。
// 约束：整改时限与逾期判定只在本文件定义（RECTIFY_DAYS）；发现项 open→rectifying→verified→closed 逐级闭环，
//       验证人不得与整改责任人相同；监控告警 open→acknowledged→resolved；写操作只走动作函数，校验失败点名提示且弹窗不关。
import { reactive } from 'vue';
import { gdb } from './governance';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

export type AuditType = 'onsite' | 'document' | 'special';
export type AuditStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type FindingSeverity = 'major' | 'minor' | 'observation';
export type FindingStatus = 'open' | 'rectifying' | 'verified' | 'closed';
export type FindingCategory = 'quality' | 'process' | 'compliance' | 'safety' | 'environment';
export type AlertSource = 'kyb' | 'financial' | 'quality' | 'delivery' | 'compliance';
export type AlertLevel = 'high' | 'medium' | 'low';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

/** 整改时限（天）：按发现项严重度分级，重大 30 / 一般 60 / 观察 90 */
export const RECTIFY_DAYS: Record<FindingSeverity, number> = { major: 30, minor: 60, observation: 90 };

export const auditTypeLabel: Record<AuditType, string> = {
  onsite: '现场审核',
  document: '文档审核',
  special: '专项审核'
};
export const auditStatusLabel: Record<AuditStatus, string> = {
  planned: '待审核',
  in_progress: '审核中',
  completed: '已完成',
  cancelled: '已取消'
};
export const auditStatusTagType: Record<AuditStatus, 'default' | 'info' | 'success' | 'warning'> = {
  planned: 'warning',
  in_progress: 'info',
  completed: 'success',
  cancelled: 'default'
};
export const severityLabel: Record<FindingSeverity, string> = { major: '重大', minor: '一般', observation: '观察' };
export const severityTagType: Record<FindingSeverity, 'error' | 'warning' | 'default'> = {
  major: 'error',
  minor: 'warning',
  observation: 'default'
};
export const findingStatusLabel: Record<FindingStatus, string> = {
  open: '待整改',
  rectifying: '整改中',
  verified: '已验证',
  closed: '已关闭'
};
export const findingStatusTagType: Record<FindingStatus, 'error' | 'warning' | 'info' | 'success'> = {
  open: 'error',
  rectifying: 'warning',
  verified: 'info',
  closed: 'success'
};
export const findingCategoryLabel: Record<FindingCategory, string> = {
  quality: '质量',
  process: '工艺',
  compliance: '合规',
  safety: '安全',
  environment: '环境'
};
export const alertSourceLabel: Record<AlertSource, string> = {
  kyb: 'KYB 核验',
  financial: '财务',
  quality: '质量',
  delivery: '交付',
  compliance: '合规'
};
export const alertLevelLabel: Record<AlertLevel, string> = { high: '高', medium: '中', low: '低' };
export const alertLevelTagType: Record<AlertLevel, 'error' | 'warning' | 'default'> = {
  high: 'error',
  medium: 'warning',
  low: 'default'
};
export const alertStatusLabel: Record<AlertStatus, string> = {
  open: '待处理',
  acknowledged: '已认领',
  resolved: '已解除'
};
export const alertStatusTagType: Record<AlertStatus, 'error' | 'warning' | 'success'> = {
  open: 'error',
  acknowledged: 'warning',
  resolved: 'success'
};

export interface AuditPlan {
  id: string;
  auditNo: string;
  partnerId: string;
  type: AuditType;
  scope: string;
  plannedDate: string;
  actualDate?: string;
  auditor: string;
  status: AuditStatus;
  score?: number;
  conclusion?: string;
  cancelReason?: string;
}
export interface Finding {
  id: string;
  findingNo: string;
  auditId: string;
  partnerId: string;
  severity: FindingSeverity;
  category: FindingCategory;
  description: string;
  status: FindingStatus;
  owner: string;
  openedAt: string;
  dueDate: string;
  rectifyNote?: string;
  verifier?: string;
  verifiedAt?: string;
  closedAt?: string;
}
export interface MonitorAlert {
  id: string;
  partnerId: string;
  source: AlertSource;
  level: AlertLevel;
  title: string;
  detail: string;
  status: AlertStatus;
  triggeredAt: string;
  handler?: string;
  resolveNote?: string;
  resolvedAt?: string;
}

// ============================================================
// 种子：审核计划 18 + 发现项 20 + 监控告警 18（覆盖正常 / 异常 / 边界）
// ============================================================

export const auditSeed: AuditPlan[] = [
  {
    id: 'ap01',
    auditNo: 'AUD-2026-0001',
    partnerId: 'p001',
    type: 'onsite',
    scope: '质量体系与产线过程审核',
    plannedDate: '2026-11-20',
    auditor: '质量部·何琳',
    status: 'planned'
  },
  {
    id: 'ap02',
    auditNo: 'AUD-2026-0002',
    partnerId: 'p003',
    type: 'onsite',
    scope: '热处理工艺变更验证审核',
    plannedDate: '2026-11-18',
    auditor: '质量部·何琳',
    status: 'planned'
  },
  {
    id: 'ap03',
    auditNo: 'AUD-2026-0003',
    partnerId: 'p012',
    type: 'special',
    scope: '电池组安全专项审核',
    plannedDate: '2026-11-25',
    auditor: '安全部·秦明',
    status: 'planned'
  },
  {
    id: 'ap04',
    auditNo: 'AUD-2026-0004',
    partnerId: 'p014',
    type: 'document',
    scope: '食品接触材料合规文档审核',
    plannedDate: '2026-11-22',
    auditor: '合规部·许静',
    status: 'planned'
  },
  {
    id: 'ap05',
    auditNo: 'AUD-2026-0005',
    partnerId: 'p019',
    type: 'document',
    scope: '出口包装检疫资质审核',
    plannedDate: '2026-12-01',
    auditor: '合规部·许静',
    status: 'planned'
  },
  {
    id: 'ap06',
    auditNo: 'AUD-2026-0006',
    partnerId: 'p022',
    type: 'onsite',
    scope: '新引入供应商准入审核',
    plannedDate: '2026-12-05',
    auditor: '质量部·何琳',
    status: 'planned'
  },
  {
    id: 'ap07',
    auditNo: 'AUD-2026-0007',
    partnerId: 'p002',
    type: 'onsite',
    scope: '电子装配过程审核',
    plannedDate: '2026-11-10',
    actualDate: '2026-11-10',
    auditor: '质量部·何琳',
    status: 'in_progress'
  },
  {
    id: 'ap08',
    auditNo: 'AUD-2026-0008',
    partnerId: 'p013',
    type: 'special',
    scope: '密封圈材质替代专项审核',
    plannedDate: '2026-11-08',
    actualDate: '2026-11-09',
    auditor: '技术部·郑楠',
    status: 'in_progress'
  },
  {
    id: 'ap09',
    auditNo: 'AUD-2026-0009',
    partnerId: 'p015',
    type: 'onsite',
    scope: '控制器图纸版本管理审核',
    plannedDate: '2026-11-05',
    actualDate: '2026-11-06',
    auditor: '技术部·郑楠',
    status: 'in_progress'
  },
  {
    id: 'ap10',
    auditNo: 'AUD-2026-0010',
    partnerId: 'p001',
    type: 'onsite',
    scope: '年度质量体系复审',
    plannedDate: '2026-10-15',
    actualDate: '2026-10-15',
    auditor: '质量部·何琳',
    status: 'completed',
    score: 92,
    conclusion: '体系运行有效，2 项一般发现项已闭环'
  },
  {
    id: 'ap11',
    auditNo: 'AUD-2026-0011',
    partnerId: 'p007',
    type: 'document',
    scope: '渠道资质与授权文档审核',
    plannedDate: '2026-10-12',
    actualDate: '2026-10-12',
    auditor: '合规部·许静',
    status: 'completed',
    score: 88,
    conclusion: '资质齐全，授权链路清晰'
  },
  {
    id: 'ap12',
    auditNo: 'AUD-2026-0012',
    partnerId: 'p003',
    type: 'onsite',
    scope: '原材料供应过程审核',
    plannedDate: '2026-10-08',
    actualDate: '2026-10-09',
    auditor: '质量部·何琳',
    status: 'completed',
    score: 76,
    conclusion: '存在 1 项重大发现项，限期整改'
  },
  {
    id: 'ap13',
    auditNo: 'AUD-2026-0013',
    partnerId: 'p018',
    type: 'document',
    scope: '建设工程资质审核',
    plannedDate: '2026-09-28',
    actualDate: '2026-09-28',
    auditor: '合规部·许静',
    status: 'completed',
    score: 85,
    conclusion: '资质有效，安全生产许可证临期需跟进'
  },
  {
    id: 'ap14',
    auditNo: 'AUD-2026-0014',
    partnerId: 'p024',
    type: 'onsite',
    scope: '分销仓储与物流审核',
    plannedDate: '2026-09-20',
    actualDate: '2026-09-21',
    auditor: '质量部·何琳',
    status: 'completed',
    score: 90,
    conclusion: '仓储管理规范，追溯链路完整'
  },
  {
    id: 'ap15',
    auditNo: 'AUD-2026-0015',
    partnerId: 'p011',
    type: 'special',
    scope: '生物制品合规专项审核',
    plannedDate: '2026-09-15',
    actualDate: '2026-09-15',
    auditor: '合规部·许静',
    status: 'completed',
    score: 81,
    conclusion: '合规体系基本健全，文档归档需加强'
  },
  {
    id: 'ap16',
    auditNo: 'AUD-2026-0016',
    partnerId: 'p016',
    type: 'document',
    scope: '供应链金融服务审核',
    plannedDate: '2026-09-10',
    actualDate: '2026-09-10',
    auditor: '合规部·许静',
    status: 'completed',
    score: 79,
    conclusion: '风控流程有效，授信档案需补充'
  },
  {
    id: 'ap17',
    auditNo: 'AUD-2026-0017',
    partnerId: 'p010',
    type: 'onsite',
    scope: '冻结伙伴整改复核审核',
    plannedDate: '2026-11-02',
    auditor: '质量部·何琳',
    status: 'cancelled',
    cancelReason: '伙伴处于冻结状态，暂停现场审核'
  },
  {
    id: 'ap18',
    auditNo: 'AUD-2026-0018',
    partnerId: 'p021',
    type: 'special',
    scope: '失信伙伴专项核查',
    plannedDate: '2026-10-30',
    auditor: '合规部·许静',
    status: 'cancelled',
    cancelReason: '伙伴已列入黑名单，转退出流程处理'
  }
];

export const findingSeed: Finding[] = [
  {
    id: 'fd01',
    findingNo: 'FND-2026-0001',
    auditId: 'ap12',
    partnerId: 'p003',
    severity: 'major',
    category: 'process',
    description: '热处理炉温均匀性未达工艺要求，存在批次硬度不一致风险',
    status: 'open',
    owner: '采购部·周敏',
    openedAt: '2026-10-09',
    dueDate: '2026-11-08'
  },
  {
    id: 'fd02',
    findingNo: 'FND-2026-0002',
    auditId: 'ap07',
    partnerId: 'p002',
    severity: 'major',
    category: 'quality',
    description: '关键工序首件检验记录缺失，无法追溯批次质量',
    status: 'rectifying',
    owner: '质量部·何琳',
    openedAt: '2026-11-10',
    dueDate: '2026-12-10',
    rectifyNote: '已补建首件检验台账，待运行验证'
  },
  {
    id: 'fd03',
    findingNo: 'FND-2026-0003',
    auditId: 'ap08',
    partnerId: 'p013',
    severity: 'minor',
    category: 'process',
    description: '密封圈材质替代缺少小批量试用报告',
    status: 'open',
    owner: '技术部·郑楠',
    openedAt: '2026-11-09',
    dueDate: '2027-01-08'
  },
  {
    id: 'fd04',
    findingNo: 'FND-2026-0004',
    auditId: 'ap09',
    partnerId: 'p015',
    severity: 'minor',
    category: 'process',
    description: '旧版图纸回收不及时，产线存在混用风险',
    status: 'rectifying',
    owner: '技术部·郑楠',
    openedAt: '2026-11-06',
    dueDate: '2027-01-05',
    rectifyNote: '已下发图纸回收清单，正在清点'
  },
  {
    id: 'fd05',
    findingNo: 'FND-2026-0005',
    auditId: 'ap10',
    partnerId: 'p001',
    severity: 'observation',
    category: 'environment',
    description: '车间危废暂存区标识不规范',
    status: 'open',
    owner: '采购部·周敏',
    openedAt: '2026-10-15',
    dueDate: '2027-01-13'
  },
  {
    id: 'fd06',
    findingNo: 'FND-2026-0006',
    auditId: 'ap12',
    partnerId: 'p003',
    severity: 'minor',
    category: 'quality',
    description: '原材料入厂检验抽样比例偏低',
    status: 'rectifying',
    owner: '质量部·何琳',
    openedAt: '2026-10-09',
    dueDate: '2026-12-08',
    rectifyNote: '已调整抽样方案至 AQL 1.0'
  },
  {
    id: 'fd07',
    findingNo: 'FND-2026-0007',
    auditId: 'ap13',
    partnerId: 'p018',
    severity: 'major',
    category: 'compliance',
    description: '安全生产许可证即将到期，续期材料未提交',
    status: 'rectifying',
    owner: '合规部·许静',
    openedAt: '2026-09-28',
    dueDate: '2026-10-28',
    rectifyNote: '续期材料已报送，等待主管部门审批'
  },
  {
    id: 'fd08',
    findingNo: 'FND-2026-0008',
    auditId: 'ap15',
    partnerId: 'p011',
    severity: 'minor',
    category: 'compliance',
    description: '生物制品批记录归档不完整',
    status: 'open',
    owner: '合规部·许静',
    openedAt: '2026-09-15',
    dueDate: '2026-11-14'
  },
  {
    id: 'fd09',
    findingNo: 'FND-2026-0009',
    auditId: 'ap16',
    partnerId: 'p016',
    severity: 'observation',
    category: 'compliance',
    description: '授信档案缺少最新财务报表',
    status: 'rectifying',
    owner: '合规部·许静',
    openedAt: '2026-09-10',
    dueDate: '2026-12-09',
    rectifyNote: '已发函索取最新财报'
  },
  {
    id: 'fd10',
    findingNo: 'FND-2026-0010',
    auditId: 'ap11',
    partnerId: 'p007',
    severity: 'observation',
    category: 'compliance',
    description: '授权书副本归档命名不统一',
    status: 'verified',
    owner: '渠道部·孙涛',
    openedAt: '2026-10-12',
    dueDate: '2027-01-10',
    rectifyNote: '已统一命名规则并重新归档',
    verifier: '合规部·许静',
    verifiedAt: '2026-11-01'
  },
  {
    id: 'fd11',
    findingNo: 'FND-2026-0011',
    auditId: 'ap14',
    partnerId: 'p024',
    severity: 'minor',
    category: 'quality',
    description: '仓储温湿度记录存在断点',
    status: 'verified',
    owner: '渠道部·吴迪',
    openedAt: '2026-09-21',
    dueDate: '2026-11-20',
    rectifyNote: '已加装自动温湿度记录仪',
    verifier: '质量部·何琳',
    verifiedAt: '2026-10-25'
  },
  {
    id: 'fd12',
    findingNo: 'FND-2026-0012',
    auditId: 'ap10',
    partnerId: 'p001',
    severity: 'minor',
    category: 'safety',
    description: '特种设备操作证个别过期',
    status: 'verified',
    owner: '采购部·周敏',
    openedAt: '2026-10-15',
    dueDate: '2026-12-14',
    rectifyNote: '已组织复训换证',
    verifier: '安全部·秦明',
    verifiedAt: '2026-11-05'
  },
  {
    id: 'fd13',
    findingNo: 'FND-2026-0013',
    auditId: 'ap12',
    partnerId: 'p003',
    severity: 'observation',
    category: 'process',
    description: '工艺文件版本标识不清晰',
    status: 'verified',
    owner: '技术部·郑楠',
    openedAt: '2026-10-09',
    dueDate: '2027-01-07',
    rectifyNote: '已更新版本标识规范',
    verifier: '质量部·何琳',
    verifiedAt: '2026-11-03'
  },
  {
    id: 'fd14',
    findingNo: 'FND-2026-0014',
    auditId: 'ap11',
    partnerId: 'p007',
    severity: 'minor',
    category: 'compliance',
    description: '渠道协议缺少最新附件',
    status: 'closed',
    owner: '渠道部·孙涛',
    openedAt: '2026-10-12',
    dueDate: '2026-12-11',
    rectifyNote: '已补齐协议附件',
    verifier: '合规部·许静',
    verifiedAt: '2026-10-28',
    closedAt: '2026-10-30'
  },
  {
    id: 'fd15',
    findingNo: 'FND-2026-0015',
    auditId: 'ap14',
    partnerId: 'p024',
    severity: 'observation',
    category: 'safety',
    description: '消防通道局部堆放杂物',
    status: 'closed',
    owner: '渠道部·吴迪',
    openedAt: '2026-09-21',
    dueDate: '2026-12-20',
    rectifyNote: '已清理并划线标识',
    verifier: '安全部·秦明',
    verifiedAt: '2026-10-10',
    closedAt: '2026-10-12'
  },
  {
    id: 'fd16',
    findingNo: 'FND-2026-0016',
    auditId: 'ap10',
    partnerId: 'p001',
    severity: 'observation',
    category: 'quality',
    description: '计量器具校准标签个别脱落',
    status: 'closed',
    owner: '采购部·周敏',
    openedAt: '2026-10-15',
    dueDate: '2027-01-13',
    rectifyNote: '已补贴校准标签',
    verifier: '质量部·何琳',
    verifiedAt: '2026-10-25',
    closedAt: '2026-10-26'
  },
  {
    id: 'fd17',
    findingNo: 'FND-2026-0017',
    auditId: 'ap13',
    partnerId: 'p018',
    severity: 'minor',
    category: 'safety',
    description: '施工现场安全防护用品配备不足',
    status: 'closed',
    owner: '合规部·许静',
    openedAt: '2026-09-28',
    dueDate: '2026-11-27',
    rectifyNote: '已按标准配齐防护用品',
    verifier: '安全部·秦明',
    verifiedAt: '2026-10-20',
    closedAt: '2026-10-22'
  },
  {
    id: 'fd18',
    findingNo: 'FND-2026-0018',
    auditId: 'ap15',
    partnerId: 'p011',
    severity: 'major',
    category: 'compliance',
    description: '部分批记录缺少质量受权人签字',
    status: 'closed',
    owner: '合规部·许静',
    openedAt: '2026-09-15',
    dueDate: '2026-10-15',
    rectifyNote: '已补签并建立签字核查机制',
    verifier: '质量部·何琳',
    verifiedAt: '2026-10-08',
    closedAt: '2026-10-10'
  },
  {
    id: 'fd19',
    findingNo: 'FND-2026-0019',
    auditId: 'ap16',
    partnerId: 'p016',
    severity: 'minor',
    category: 'compliance',
    description: '授信额度占用台账更新滞后',
    status: 'closed',
    owner: '合规部·许静',
    openedAt: '2026-09-10',
    dueDate: '2026-11-09',
    rectifyNote: '已建立台账日更机制',
    verifier: '质量部·何琳',
    verifiedAt: '2026-10-15',
    closedAt: '2026-10-16'
  },
  {
    id: 'fd20',
    findingNo: 'FND-2026-0020',
    auditId: 'ap07',
    partnerId: 'p002',
    severity: 'observation',
    category: 'environment',
    description: '电子废弃物分类存放待规范',
    status: 'open',
    owner: '质量部·何琳',
    openedAt: '2026-11-10',
    dueDate: '2027-02-08'
  }
];

export const alertSeed: MonitorAlert[] = [
  {
    id: 'ma01',
    partnerId: 'p021',
    source: 'kyb',
    level: 'high',
    title: '工商核验异常：列入失信名单',
    detail: 'KYB 司法核验命中失信被执行人记录',
    status: 'open',
    triggeredAt: '2026-11-12'
  },
  {
    id: 'ma02',
    partnerId: 'p010',
    source: 'financial',
    level: 'high',
    title: '账户冻结风险',
    detail: '伙伴银行账户被司法冻结，影响付款结算',
    status: 'open',
    triggeredAt: '2026-11-10'
  },
  {
    id: 'ma03',
    partnerId: 'p003',
    source: 'quality',
    level: 'high',
    title: '批次质量异常',
    detail: '连续两批热处理硬度抽检不合格',
    status: 'open',
    triggeredAt: '2026-11-13'
  },
  {
    id: 'ma04',
    partnerId: 'p018',
    source: 'compliance',
    level: 'medium',
    title: '安全生产许可证临期',
    detail: '许可证将于 30 日内到期，续期未闭环',
    status: 'acknowledged',
    triggeredAt: '2026-11-05',
    handler: '合规部·许静'
  },
  {
    id: 'ma05',
    partnerId: 'p002',
    source: 'delivery',
    level: 'medium',
    title: '交付准时率下滑',
    detail: '近 30 日 OTIF 低于 85% 目标线',
    status: 'acknowledged',
    triggeredAt: '2026-11-08',
    handler: '采购部·周敏'
  },
  {
    id: 'ma06',
    partnerId: 'p013',
    source: 'quality',
    level: 'medium',
    title: '材质替代验证未完成',
    detail: '密封圈材质替代缺少试用合格报告',
    status: 'acknowledged',
    triggeredAt: '2026-11-09',
    handler: '技术部·郑楠'
  },
  {
    id: 'ma07',
    partnerId: 'p011',
    source: 'compliance',
    level: 'medium',
    title: '合规证书临期',
    detail: '生物制品合规证书将于 60 日内到期',
    status: 'open',
    triggeredAt: '2026-11-11'
  },
  {
    id: 'ma08',
    partnerId: 'p016',
    source: 'financial',
    level: 'low',
    title: '授信档案待补充',
    detail: '最新财务报表尚未归档',
    status: 'acknowledged',
    triggeredAt: '2026-11-02',
    handler: '合规部·许静'
  },
  {
    id: 'ma09',
    partnerId: 'p015',
    source: 'delivery',
    level: 'low',
    title: '图纸版本切换提醒',
    detail: 'Rev B 图纸下发后需确认产线切换',
    status: 'open',
    triggeredAt: '2026-11-06'
  },
  {
    id: 'ma10',
    partnerId: 'p024',
    source: 'quality',
    level: 'low',
    title: '仓储温湿度断点',
    detail: '历史温湿度记录存在断点（已整改）',
    status: 'resolved',
    triggeredAt: '2026-09-22',
    handler: '质量部·何琳',
    resolveNote: '已加装自动记录仪并验证',
    resolvedAt: '2026-10-25'
  },
  {
    id: 'ma11',
    partnerId: 'p007',
    source: 'compliance',
    level: 'low',
    title: '授权书归档规范',
    detail: '授权书副本命名不统一（已整改）',
    status: 'resolved',
    triggeredAt: '2026-10-13',
    handler: '合规部·许静',
    resolveNote: '已统一命名规则',
    resolvedAt: '2026-11-01'
  },
  {
    id: 'ma12',
    partnerId: 'p001',
    source: 'compliance',
    level: 'medium',
    title: '特种设备操作证过期',
    detail: '个别操作证过期（已换证）',
    status: 'resolved',
    triggeredAt: '2026-10-16',
    handler: '安全部·秦明',
    resolveNote: '已复训换证',
    resolvedAt: '2026-11-05'
  },
  {
    id: 'ma13',
    partnerId: 'p014',
    source: 'compliance',
    level: 'medium',
    title: '食品接触材料检测缺失',
    detail: '包材变更缺少合规检测报告',
    status: 'open',
    triggeredAt: '2026-11-12'
  },
  {
    id: 'ma14',
    partnerId: 'p019',
    source: 'compliance',
    level: 'low',
    title: '出口检疫证书提醒',
    detail: '出口木质包装检疫证书需随货',
    status: 'acknowledged',
    triggeredAt: '2026-11-07',
    handler: '合规部·许静'
  },
  {
    id: 'ma15',
    partnerId: 'p012',
    source: 'quality',
    level: 'medium',
    title: '电池组防护等级验证',
    detail: '壳体防护等级升级需型式试验',
    status: 'open',
    triggeredAt: '2026-11-04'
  },
  {
    id: 'ma16',
    partnerId: 'p005',
    source: 'kyb',
    level: 'low',
    title: '股权穿透待更新',
    detail: '股权结构变更后穿透核验待刷新',
    status: 'resolved',
    triggeredAt: '2026-10-20',
    handler: '合规部·许静',
    resolveNote: '已完成股权穿透刷新',
    resolvedAt: '2026-10-28'
  },
  {
    id: 'ma17',
    partnerId: 'p008',
    source: 'delivery',
    level: 'low',
    title: '铺货率波动',
    detail: '终端铺货率环比小幅下降',
    status: 'resolved',
    triggeredAt: '2026-10-15',
    handler: '渠道部·孙涛',
    resolveNote: '已补货并恢复铺货率',
    resolvedAt: '2026-10-30'
  },
  {
    id: 'ma18',
    partnerId: 'p022',
    source: 'kyb',
    level: 'medium',
    title: '新供应商准入核验',
    detail: '新引入供应商工商存续核验待完成',
    status: 'open',
    triggeredAt: '2026-11-13'
  }
];

export const adb = reactive({
  audits: auditSeed.map(a => ({ ...a })),
  findings: findingSeed.map(f => ({ ...f })),
  alerts: alertSeed.map(a => ({ ...a }))
});

// ============================================================
// 工具
// ============================================================

let seq = 9900;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}
function today(): string {
  return new Date().toISOString().slice(0, 10);
}
export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}
export function auditOf(id: string): AuditPlan | undefined {
  return adb.audits.find(a => a.id === id);
}
export function auditNoOf(id: string): string {
  return auditOf(id)?.auditNo ?? id;
}

// ============================================================
// 派生
// ============================================================

/** 发现项逾期：未闭环（待整改 / 整改中）且整改期限已过 */
export function isFindingOverdue(f: Finding): boolean {
  return (f.status === 'open' || f.status === 'rectifying') && f.dueDate < today();
}
export function findingOverdueDays(f: Finding): number {
  if (!isFindingOverdue(f)) return 0;
  return Math.floor((new Date(today()).getTime() - new Date(f.dueDate).getTime()) / 86400000);
}
export function findingsOfAudit(auditId: string): Finding[] {
  return adb.findings.filter(f => f.auditId === auditId);
}
/** KYB 联动：从治理域只读读取核验失败项，派生为持续监控的高危来源（不重建核验数据） */
export interface KybRiskRow {
  partnerId: string;
  checkType: string;
  detail: string;
  checkedAt: string;
}
export function kybRiskRows(): KybRiskRow[] {
  return gdb.kyb
    .filter(k => k.result === 'fail')
    .map(k => ({ partnerId: k.partnerId, checkType: k.checkType, detail: k.detail, checkedAt: k.checkedAt }));
}
export function auditMetrics(): {
  totalAudits: number;
  inProgress: number;
  completed: number;
  completionRate: number | null;
  avgScore: number | null;
  totalFindings: number;
  overdueFindings: number;
  rectifyClosedRate: number | null;
  openAlerts: number;
  highOpenAlerts: number;
  kybRisk: number;
} {
  const audits = adb.audits;
  const findings = adb.findings;
  const alerts = adb.alerts;
  const finished = audits.filter(a => a.status === 'completed');
  const scored = finished.filter(a => typeof a.score === 'number');
  const closedSide = findings.filter(f => f.status === 'verified' || f.status === 'closed').length;
  return {
    totalAudits: audits.length,
    inProgress: audits.filter(a => a.status === 'in_progress').length,
    completed: finished.length,
    completionRate: audits.length ? finished.length / audits.length : null,
    avgScore: scored.length ? scored.reduce((s, a) => s + (a.score ?? 0), 0) / scored.length : null,
    totalFindings: findings.length,
    overdueFindings: findings.filter(isFindingOverdue).length,
    rectifyClosedRate: findings.length ? closedSide / findings.length : null,
    openAlerts: alerts.filter(a => a.status === 'open').length,
    highOpenAlerts: alerts.filter(a => a.status === 'open' && a.level === 'high').length,
    kybRisk: kybRiskRows().length
  };
}

// ============================================================
// 动作：审核计划
// ============================================================

export interface AuditInput {
  partnerId: string;
  type: AuditType;
  scope: string;
  plannedDate: string;
  auditor: string;
}
export function checkAudit(input: AuditInput): string[] {
  const errors: string[] = [];
  if (!input.partnerId) errors.push('请选择伙伴');
  if (!input.scope.trim()) errors.push('请填写审核范围');
  if (!input.plannedDate) errors.push('请选择计划日期');
  if (!input.auditor.trim()) errors.push('请填写审核员');
  return errors;
}
export function createAudit(input: AuditInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const errors = checkAudit(input);
  if (errors.length) {
    pushToast('warning', `审核计划被拦截：${errors.join('；')}`);
    return false;
  }
  const id = nextId('ap');
  adb.audits.unshift({
    id,
    auditNo: `AUD-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: input.partnerId,
    type: input.type,
    scope: input.scope.trim(),
    plannedDate: input.plannedDate,
    auditor: input.auditor.trim(),
    status: 'planned'
  });
  pushToast('success', `审核计划已创建：${partnerName(input.partnerId)} · ${input.scope.trim()}`);
  return true;
}
export function startAudit(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = auditOf(id);
  if (!a || a.status !== 'planned') {
    pushToast('warning', '只有待审核的计划可以启动');
    return false;
  }
  a.status = 'in_progress';
  a.actualDate = today();
  pushToast('success', `审核 ${a.auditNo} 已启动`);
  return true;
}
export interface CompleteAuditInput {
  id: string;
  score: number | null;
  conclusion: string;
}
export function completeAudit(input: CompleteAuditInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = auditOf(input.id);
  if (!a || a.status !== 'in_progress') {
    pushToast('warning', '只有审核中的计划可以完成');
    return false;
  }
  const errors: string[] = [];
  if (input.score === null || input.score < 0 || input.score > 100) errors.push('请填写 0–100 的审核得分');
  if (!input.conclusion.trim()) errors.push('请填写审核结论');
  if (errors.length) {
    pushToast('warning', `审核完成被拦截：${errors.join('；')}`);
    return false;
  }
  a.status = 'completed';
  a.score = input.score ?? undefined;
  a.conclusion = input.conclusion.trim();
  pushToast('success', `审核 ${a.auditNo} 已完成，得分 ${input.score}`);
  return true;
}
export function cancelAudit(id: string, reason: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = auditOf(id);
  if (!a || a.status === 'completed' || a.status === 'cancelled') {
    pushToast('warning', '已完成或已取消的计划不可再取消');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写取消原因');
    return false;
  }
  a.status = 'cancelled';
  a.cancelReason = reason.trim();
  pushToast('warning', `审核 ${a.auditNo} 已取消`);
  return true;
}

// ============================================================
// 动作：发现项整改闭环（open→rectifying→verified→closed，验证人≠责任人）
// ============================================================

export interface FindingInput {
  auditId: string;
  severity: FindingSeverity;
  category: FindingCategory;
  description: string;
  owner: string;
}
export function checkFinding(input: FindingInput): string[] {
  const errors: string[] = [];
  if (!input.auditId) errors.push('请选择所属审核');
  if (!input.description.trim()) errors.push('请填写发现项描述');
  if (!input.owner.trim()) errors.push('请填写整改责任人');
  return errors;
}
export function createFinding(input: FindingInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const errors = checkFinding(input);
  if (errors.length) {
    pushToast('warning', `发现项登记被拦截：${errors.join('；')}`);
    return false;
  }
  const a = auditOf(input.auditId);
  const id = nextId('fd');
  const openedAt = today();
  const due = new Date(openedAt);
  due.setDate(due.getDate() + RECTIFY_DAYS[input.severity]);
  adb.findings.unshift({
    id,
    findingNo: `FND-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    auditId: input.auditId,
    partnerId: a?.partnerId ?? '',
    severity: input.severity,
    category: input.category,
    description: input.description.trim(),
    status: 'open',
    owner: input.owner.trim(),
    openedAt,
    dueDate: due.toISOString().slice(0, 10)
  });
  pushToast('success', `发现项已登记，整改期限 ${RECTIFY_DAYS[input.severity]} 天`);
  return true;
}
export function submitRectify(id: string, note: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const f = adb.findings.find(x => x.id === id);
  if (!f || f.status !== 'open') {
    pushToast('warning', '只有待整改的发现项可以提交整改');
    return false;
  }
  if (!note.trim()) {
    pushToast('warning', '请填写整改措施说明');
    return false;
  }
  f.status = 'rectifying';
  f.rectifyNote = note.trim();
  pushToast('success', `发现项 ${f.findingNo} 已进入整改`);
  return true;
}
export interface VerifyInput {
  id: string;
  verifier: string;
  pass: boolean;
}
export function verifyFinding(input: VerifyInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const f = adb.findings.find(x => x.id === input.id);
  if (!f || f.status !== 'rectifying') {
    pushToast('warning', '只有整改中的发现项可以验证');
    return false;
  }
  const errors: string[] = [];
  if (!input.verifier.trim()) errors.push('请填写验证人');
  else if (input.verifier.trim() === f.owner) errors.push('验证人不能与整改责任人相同（不相容职务分离）');
  if (errors.length) {
    pushToast('warning', `验证被拦截：${errors.join('；')}`);
    return false;
  }
  if (input.pass) {
    f.status = 'verified';
    f.verifier = input.verifier.trim();
    f.verifiedAt = today();
    pushToast('success', `发现项 ${f.findingNo} 验证通过`);
  } else {
    f.status = 'open';
    f.rectifyNote = undefined;
    pushToast('warning', `发现项 ${f.findingNo} 验证未通过，退回整改`);
  }
  return true;
}
export function closeFinding(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const f = adb.findings.find(x => x.id === id);
  if (!f || f.status !== 'verified') {
    pushToast('warning', '只有已验证的发现项可以关闭');
    return false;
  }
  f.status = 'closed';
  f.closedAt = today();
  pushToast('success', `发现项 ${f.findingNo} 已关闭`);
  return true;
}

// ============================================================
// 动作：监控告警（open→acknowledged→resolved）
// ============================================================

export function acknowledgeAlert(id: string, handler: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = adb.alerts.find(x => x.id === id);
  if (!a || a.status !== 'open') {
    pushToast('warning', '只有待处理的告警可以认领');
    return false;
  }
  if (!handler.trim()) {
    pushToast('warning', '请填写认领人');
    return false;
  }
  a.status = 'acknowledged';
  a.handler = handler.trim();
  pushToast('success', `告警「${a.title}」已认领`);
  return true;
}
export interface ResolveInput {
  id: string;
  handler: string;
  note: string;
}
export function resolveAlert(input: ResolveInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = adb.alerts.find(x => x.id === input.id);
  if (!a || a.status === 'resolved') {
    pushToast('warning', '已解除的告警不可重复处理');
    return false;
  }
  const errors: string[] = [];
  if (!input.handler.trim()) errors.push('请填写处理人');
  if (!input.note.trim()) errors.push('请填写解除说明');
  if (errors.length) {
    pushToast('warning', `告警解除被拦截：${errors.join('；')}`);
    return false;
  }
  a.status = 'resolved';
  a.handler = input.handler.trim();
  a.resolveNote = input.note.trim();
  a.resolvedAt = today();
  pushToast('success', `告警「${a.title}」已解除`);
  return true;
}
