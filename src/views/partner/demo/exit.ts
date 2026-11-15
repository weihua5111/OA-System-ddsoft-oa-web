// 20261115-chenweihua：伙伴退出与承接数据层（退出流程复用治理域 exitChecklist 阻塞门禁 + 替代承接方案 + 库存资产回收 + 退出后关系保留）。
// 依赖：vue、demo/store（db / pushToast / setPartnerStatus）、demo/governance（exitChecklist 只读复用不重建）、demo/data（PartnerStatus 类型）。
// 被依赖：exit.vue、PvExit* 组件。约束：审批口径只在本文件定义——清单任一阻塞项未清零禁止批准、审批人≠发起人、意见必填；
//       承接方须 qualified 且≠退出方、同案件承接比例合计≤1；回收项全部回收/核销且承接全覆盖才可完成退出；写操作只走动作函数。
import { reactive } from 'vue';
import type { PartnerStatus } from './data';
import { type ExitCheckItem, exitChecklist } from './governance';
import { db, pushToast, setPartnerStatus } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

export type ExitType = 'voluntary' | 'involuntary';
export type ExitStatus = 'draft' | 'checklist' | 'approved' | 'executing' | 'completed' | 'cancelled';
/** 退出后关系保留策略：归档退出 / 列入黑名单 / 冻结保留可再激活 */
export type RetainStrategy = 'archive' | 'blacklist' | 'reactivate';
export type SuccessorCategory = 'region' | 'product' | 'customer' | 'service';
export type SuccessorStatus = 'proposed' | 'confirmed' | 'active';
export type RecoveryType = 'inventory' | 'asset' | 'tooling' | 'document';
export type RecoveryStatus = 'pending' | 'processing' | 'recovered' | 'written_off';

export const exitTypeLabel: Record<ExitType, string> = { voluntary: '主动退出', involuntary: '被动退出' };
export const exitStatusLabel: Record<ExitStatus, string> = {
  draft: '草稿',
  checklist: '清单核查',
  approved: '已批准·待执行',
  executing: '执行中',
  completed: '已完成',
  cancelled: '已取消'
};
export const exitStatusTagType: Record<ExitStatus, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  draft: 'default',
  checklist: 'warning',
  approved: 'info',
  executing: 'info',
  completed: 'success',
  cancelled: 'error'
};
export const retainStrategyLabel: Record<RetainStrategy, string> = {
  archive: '归档退出',
  blacklist: '列入黑名单',
  reactivate: '保留可再激活'
};
export const successorCategoryLabel: Record<SuccessorCategory, string> = {
  region: '区域承接',
  product: '产品线承接',
  customer: '客户群承接',
  service: '服务承接'
};
export const successorStatusLabel: Record<SuccessorStatus, string> = {
  proposed: '待确认',
  confirmed: '已确认',
  active: '承接生效'
};
export const successorStatusTagType: Record<SuccessorStatus, 'default' | 'info' | 'success'> = {
  proposed: 'default',
  confirmed: 'info',
  active: 'success'
};
export const recoveryTypeLabel: Record<RecoveryType, string> = {
  inventory: '库存',
  asset: '资产',
  tooling: '工装模具',
  document: '资料文档'
};
export const recoveryStatusLabel: Record<RecoveryStatus, string> = {
  pending: '待回收',
  processing: '回收中',
  recovered: '已回收',
  written_off: '已核销'
};
export const recoveryStatusTagType: Record<RecoveryStatus, 'default' | 'info' | 'success' | 'warning'> = {
  pending: 'warning',
  processing: 'info',
  recovered: 'success',
  written_off: 'default'
};

/** 进行中的案件状态：同一伙伴存在其一即不可重复发起退出 */
export const ACTIVE_EXIT_STATUSES: ExitStatus[] = ['draft', 'checklist', 'approved', 'executing'];
/** 承接比例合计容差：浮点累计到 1 即视为全覆盖 */
export const SHARE_FULL = 0.999;

export interface ExitCase {
  id: string;
  exitNo: string;
  partnerId: string;
  type: ExitType;
  reason: string;
  status: ExitStatus;
  initiator: string;
  initiatedAt: string;
  retainStrategy: RetainStrategy;
  approver?: string;
  approvedAt?: string;
  opinion?: string;
  startedAt?: string;
  completedAt?: string;
  completeNote?: string;
  cancelledAt?: string;
  cancelOperator?: string;
  cancelReason?: string;
}

export interface SuccessorPlan {
  id: string;
  exitId: string;
  /** 退出方伙伴 */
  partnerId: string;
  /** 承接方伙伴（须 qualified 且≠退出方） */
  successorId: string;
  category: SuccessorCategory;
  /** 承接比例 0–1，同案件合计≤1 */
  share: number;
  status: SuccessorStatus;
  note: string;
  createdAt: string;
  confirmedAt?: string;
}

export interface RecoveryItem {
  id: string;
  exitId: string;
  partnerId: string;
  type: RecoveryType;
  name: string;
  quantity: number;
  /** 金额（万元） */
  amount: number;
  status: RecoveryStatus;
  handler?: string;
  note?: string;
  settledAt?: string;
}

// ============================================================
// 种子：案件 18（草稿 2 / 清单核查 4 / 已批准 2 / 执行中 3 / 已完成 3 / 已取消 4）
// 清单核查含 2 个受阻样本（p001 多项阻塞 / p013 KYB+QBR）；已完成样本与主档状态自洽
// （p023 已 exited、p010 frozen=保留可再激活、p021 blacklisted 的强制退出案件进行中）
// ============================================================

export const exitSeed: ExitCase[] = [
  {
    id: 'ex01',
    exitNo: 'EX-2026-0001',
    partnerId: 'p021',
    type: 'involuntary',
    reason: '列入黑名单：失信被执行记录未消除，启动强制退出程序',
    status: 'checklist',
    initiator: '合规经理·谭静',
    initiatedAt: '2026-11-10',
    retainStrategy: 'blacklist'
  },
  {
    id: 'ex02',
    exitNo: 'EX-2026-0002',
    partnerId: 'p023',
    type: 'involuntary',
    reason: '重大质量事故造成产线停机，强制退出',
    status: 'completed',
    initiator: '采购部·周敏',
    initiatedAt: '2026-04-02',
    retainStrategy: 'archive',
    approver: '总经理·黄立',
    approvedAt: '2026-04-06',
    opinion: '同意强制退出，模具与图纸须全部回收归档',
    startedAt: '2026-04-07',
    completedAt: '2026-05-10',
    completeNote: '模具与图纸已回收，合作历史归档保留'
  },
  {
    id: 'ex03',
    exitNo: 'EX-2026-0003',
    partnerId: 'p005',
    type: 'voluntary',
    reason: '业务方向调整：伙伴申请退出 ISV 生态合作',
    status: 'checklist',
    initiator: '数字部·郑楠',
    initiatedAt: '2026-11-12',
    retainStrategy: 'reactivate'
  },
  {
    id: 'ex04',
    exitNo: 'EX-2026-0004',
    partnerId: 'p001',
    type: 'involuntary',
    reason: '重大质量事故触发强制退出评估',
    status: 'checklist',
    initiator: '采购部·周敏',
    initiatedAt: '2026-11-08',
    retainStrategy: 'blacklist'
  },
  {
    id: 'ex05',
    exitNo: 'EX-2026-0005',
    partnerId: 'p013',
    type: 'involuntary',
    reason: 'KYB 核验异常且 QBR 改进项长期未闭环，强制退出',
    status: 'checklist',
    initiator: '采购部·林川',
    initiatedAt: '2026-11-09',
    retainStrategy: 'archive'
  },
  {
    id: 'ex06',
    exitNo: 'EX-2026-0006',
    partnerId: 'p022',
    type: 'voluntary',
    reason: '意向伙伴终止合作意向，退出 ISV 生态管道',
    status: 'approved',
    initiator: '渠道部·吴迪',
    initiatedAt: '2026-11-02',
    retainStrategy: 'archive',
    approver: '采购总监·何静',
    approvedAt: '2026-11-05',
    opinion: '同意退出，请渠道部落实承接与铺底库存回收'
  },
  {
    id: 'ex07',
    exitNo: 'EX-2026-0007',
    partnerId: 'p014',
    type: 'voluntary',
    reason: '产品线停产，食品类合作自然终止',
    status: 'approved',
    initiator: '采购部·林川',
    initiatedAt: '2026-11-03',
    retainStrategy: 'reactivate',
    approver: '采购总监·何静',
    approvedAt: '2026-11-06',
    opinion: '同意，保留关系以便新品线再激活'
  },
  {
    id: 'ex08',
    exitNo: 'EX-2026-0008',
    partnerId: 'p020',
    type: 'involuntary',
    reason: '跨境合规审查不通过，强制退出',
    status: 'executing',
    initiator: '合规经理·谭静',
    initiatedAt: '2026-10-20',
    retainStrategy: 'archive',
    approver: '总经理·黄立',
    approvedAt: '2026-10-24',
    opinion: '同意强制退出，限期完成承接与回收',
    startedAt: '2026-10-25'
  },
  {
    id: 'ex09',
    exitNo: 'EX-2026-0009',
    partnerId: 'p017',
    type: 'voluntary',
    reason: '收购重组主体注销，认证前退出生态',
    status: 'executing',
    initiator: '数字部·郑楠',
    initiatedAt: '2026-10-22',
    retainStrategy: 'reactivate',
    approver: '采购总监·何静',
    approvedAt: '2026-10-26',
    opinion: '同意，源码与文档托管须完整移交',
    startedAt: '2026-10-27'
  },
  {
    id: 'ex10',
    exitNo: 'EX-2026-0010',
    partnerId: 'p016',
    type: 'involuntary',
    reason: '外包服务重大违约，强制退出',
    status: 'executing',
    initiator: '行政部·钱进',
    initiatedAt: '2026-10-18',
    retainStrategy: 'blacklist',
    approver: '总经理·黄立',
    approvedAt: '2026-10-21',
    opinion: '同意，周转资产与检具按合同追偿',
    startedAt: '2026-10-22'
  },
  {
    id: 'ex11',
    exitNo: 'EX-2026-0011',
    partnerId: 'p015',
    type: 'voluntary',
    reason: '伙伴产能转移海外，拟退出本地供应体系',
    status: 'draft',
    initiator: '采购部·林川',
    initiatedAt: '2026-11-13',
    retainStrategy: 'archive'
  },
  {
    id: 'ex12',
    exitNo: 'EX-2026-0012',
    partnerId: 'p011',
    type: 'voluntary',
    reason: '集团业务整合，拟终止生物医药供应合作',
    status: 'draft',
    initiator: '采购部·林川',
    initiatedAt: '2026-11-13',
    retainStrategy: 'reactivate'
  },
  {
    id: 'ex13',
    exitNo: 'EX-2026-0013',
    partnerId: 'p005',
    type: 'voluntary',
    reason: '业务方向调整（首次申请）',
    status: 'cancelled',
    initiator: '数字部·郑楠',
    initiatedAt: '2026-09-02',
    retainStrategy: 'reactivate',
    cancelledAt: '2026-09-12',
    cancelOperator: '数字部·郑楠',
    cancelReason: '撤回：伙伴承诺整改并保留合作'
  },
  {
    id: 'ex14',
    exitNo: 'EX-2026-0014',
    partnerId: 'p014',
    type: 'voluntary',
    reason: '产品线停产（首次申请）',
    status: 'cancelled',
    initiator: '采购部·林川',
    initiatedAt: '2026-08-10',
    retainStrategy: 'archive',
    cancelledAt: '2026-08-20',
    cancelOperator: '采购部·林川',
    cancelReason: '撤回：年度框架协议续签'
  },
  {
    id: 'ex15',
    exitNo: 'EX-2026-0015',
    partnerId: 'p022',
    type: 'voluntary',
    reason: '终止合作意向（首次申请）',
    status: 'cancelled',
    initiator: '渠道部·吴迪',
    initiatedAt: '2026-08-25',
    retainStrategy: 'archive',
    cancelledAt: '2026-09-05',
    cancelOperator: '渠道部·吴迪',
    cancelReason: '撤回：承接方案未达成一致'
  },
  {
    id: 'ex16',
    exitNo: 'EX-2026-0016',
    partnerId: 'p017',
    type: 'voluntary',
    reason: '主体注销（首次申请）',
    status: 'cancelled',
    initiator: '数字部·郑楠',
    initiatedAt: '2026-07-18',
    retainStrategy: 'reactivate',
    cancelledAt: '2026-07-28',
    cancelOperator: '数字部·郑楠',
    cancelReason: '撤回：收购交易终止，伙伴挽留成功'
  },
  {
    id: 'ex17',
    exitNo: 'EX-2026-0017',
    partnerId: 'p010',
    type: 'involuntary',
    reason: '渠道考核连续不达标（首次退出）',
    status: 'completed',
    initiator: '渠道部·吴迪',
    initiatedAt: '2026-03-10',
    retainStrategy: 'reactivate',
    approver: '采购总监·何静',
    approvedAt: '2026-03-14',
    opinion: '同意退出，保留再激活通道',
    startedAt: '2026-03-15',
    completedAt: '2026-04-15',
    completeNote: '库存与资产已回收，关系保留可再激活'
  },
  {
    id: 'ex18',
    exitNo: 'EX-2026-0018',
    partnerId: 'p010',
    type: 'involuntary',
    reason: '再激活后考核仍不达标（二次退出）',
    status: 'completed',
    initiator: '渠道部·吴迪',
    initiatedAt: '2026-08-01',
    retainStrategy: 'reactivate',
    approver: '总经理·黄立',
    approvedAt: '2026-08-04',
    opinion: '同意二次退出，承接份额须全覆盖',
    startedAt: '2026-08-05',
    completedAt: '2026-09-10',
    completeNote: '承接全覆盖，库存回收完毕'
  }
];

/** 承接方案种子 10 条：执行中案件含未确认样本（ex08 合计 0.6 未全覆盖），历史案件全覆盖 */
export const successorSeed: SuccessorPlan[] = [
  {
    id: 'sp01',
    exitId: 'ex08',
    partnerId: 'p020',
    successorId: 'p007',
    category: 'region',
    share: 0.6,
    status: 'confirmed',
    note: '华南区域由广联达渠道承接',
    createdAt: '2026-10-26',
    confirmedAt: '2026-10-28'
  },
  {
    id: 'sp02',
    exitId: 'ex08',
    partnerId: 'p020',
    successorId: 'p024',
    category: 'region',
    share: 0.4,
    status: 'proposed',
    note: '华东区域拟由星驰分销承接',
    createdAt: '2026-10-26'
  },
  {
    id: 'sp03',
    exitId: 'ex09',
    partnerId: 'p017',
    successorId: 'p005',
    category: 'product',
    share: 1,
    status: 'active',
    note: 'ISV 产品线整体移交云启信息',
    createdAt: '2026-10-27',
    confirmedAt: '2026-10-28'
  },
  {
    id: 'sp04',
    exitId: 'ex10',
    partnerId: 'p016',
    successorId: 'p004',
    category: 'service',
    share: 1,
    status: 'confirmed',
    note: '外包服务由中远联合整体承接',
    createdAt: '2026-10-22',
    confirmedAt: '2026-10-23'
  },
  {
    id: 'sp05',
    exitId: 'ex06',
    partnerId: 'p022',
    successorId: 'p024',
    category: 'customer',
    share: 0.5,
    status: 'proposed',
    note: '存量客户群拟分批移交星驰分销',
    createdAt: '2026-11-06'
  },
  {
    id: 'sp06',
    exitId: 'ex06',
    partnerId: 'p022',
    successorId: 'p007',
    category: 'customer',
    share: 0.5,
    status: 'proposed',
    note: '其余客户群拟由广联达渠道承接',
    createdAt: '2026-11-06'
  },
  {
    id: 'sp07',
    exitId: 'ex07',
    partnerId: 'p014',
    successorId: 'p006',
    category: 'product',
    share: 1,
    status: 'proposed',
    note: '食品产品线拟由东方宏业承接',
    createdAt: '2026-11-07'
  },
  {
    id: 'sp08',
    exitId: 'ex17',
    partnerId: 'p010',
    successorId: 'p009',
    category: 'region',
    share: 1,
    status: 'active',
    note: '西部区域由北辰代理承接',
    createdAt: '2026-03-15',
    confirmedAt: '2026-03-16'
  },
  {
    id: 'sp09',
    exitId: 'ex18',
    partnerId: 'p010',
    successorId: 'p024',
    category: 'region',
    share: 0.6,
    status: 'active',
    note: '华东区域二次承接',
    createdAt: '2026-08-05',
    confirmedAt: '2026-08-06'
  },
  {
    id: 'sp10',
    exitId: 'ex18',
    partnerId: 'p010',
    successorId: 'p009',
    category: 'region',
    share: 0.4,
    status: 'active',
    note: '西部区域二次承接',
    createdAt: '2026-08-05',
    confirmedAt: '2026-08-06'
  }
];

/** 回收项种子 14 条：待回收/回收中合计 233 万，已回收 6 + 已核销 1（完成率 50%） */
export const recoverySeed: RecoveryItem[] = [
  {
    id: 'ri01',
    exitId: 'ex08',
    partnerId: 'p020',
    type: 'inventory',
    name: '跨境保税仓库存成品',
    quantity: 1200,
    amount: 86,
    status: 'processing',
    handler: '仓储部·马俊',
    note: '分批退运中'
  },
  {
    id: 'ri02',
    exitId: 'ex08',
    partnerId: 'p020',
    type: 'tooling',
    name: '专用包装模具',
    quantity: 4,
    amount: 32,
    status: 'pending'
  },
  {
    id: 'ri03',
    exitId: 'ex08',
    partnerId: 'p020',
    type: 'document',
    name: '授权证书与合规档案',
    quantity: 1,
    amount: 0,
    status: 'recovered',
    handler: '合规经理·谭静',
    note: '已归档',
    settledAt: '2026-10-30'
  },
  {
    id: 'ri04',
    exitId: 'ex09',
    partnerId: 'p017',
    type: 'asset',
    name: '联合实验室测试设备',
    quantity: 6,
    amount: 18,
    status: 'recovered',
    handler: '数字部·郑楠',
    note: '设备已移交云启信息',
    settledAt: '2026-11-02'
  },
  {
    id: 'ri05',
    exitId: 'ex09',
    partnerId: 'p017',
    type: 'document',
    name: '接口文档与源码托管',
    quantity: 1,
    amount: 0,
    status: 'processing',
    handler: '数字部·郑楠',
    note: '源码仓库权限移交中'
  },
  {
    id: 'ri06',
    exitId: 'ex10',
    partnerId: 'p016',
    type: 'inventory',
    name: '在库外包物料',
    quantity: 350,
    amount: 45,
    status: 'pending'
  },
  {
    id: 'ri07',
    exitId: 'ex10',
    partnerId: 'p016',
    type: 'asset',
    name: '周转托盘与料箱',
    quantity: 200,
    amount: 6,
    status: 'processing',
    handler: '仓储部·马俊'
  },
  {
    id: 'ri08',
    exitId: 'ex10',
    partnerId: 'p016',
    type: 'tooling',
    name: '专用检具',
    quantity: 12,
    amount: 9.5,
    status: 'written_off',
    handler: '行政部·钱进',
    note: '检具磨损超限，按合同折价核销',
    settledAt: '2026-11-01'
  },
  {
    id: 'ri09',
    exitId: 'ex06',
    partnerId: 'p022',
    type: 'inventory',
    name: '渠道铺底库存',
    quantity: 800,
    amount: 52,
    status: 'pending'
  },
  {
    id: 'ri10',
    exitId: 'ex07',
    partnerId: 'p014',
    type: 'asset',
    name: '冷藏展示柜',
    quantity: 15,
    amount: 12,
    status: 'pending'
  },
  {
    id: 'ri11',
    exitId: 'ex17',
    partnerId: 'p010',
    type: 'inventory',
    name: '首批铺底库存',
    quantity: 500,
    amount: 60,
    status: 'recovered',
    handler: '渠道部·吴迪',
    note: '已退回总仓',
    settledAt: '2026-04-10'
  },
  {
    id: 'ri12',
    exitId: 'ex17',
    partnerId: 'p010',
    type: 'asset',
    name: '门店展示道具',
    quantity: 30,
    amount: 20,
    status: 'recovered',
    handler: '渠道部·吴迪',
    note: '回收完毕',
    settledAt: '2026-04-12'
  },
  {
    id: 'ri13',
    exitId: 'ex18',
    partnerId: 'p010',
    type: 'inventory',
    name: '二次铺底库存',
    quantity: 320,
    amount: 38,
    status: 'recovered',
    handler: '渠道部·吴迪',
    note: '已退回总仓',
    settledAt: '2026-09-05'
  },
  {
    id: 'ri14',
    exitId: 'ex18',
    partnerId: 'p010',
    type: 'document',
    name: '授权牌与培训档案',
    quantity: 1,
    amount: 0,
    status: 'recovered',
    handler: '渠道部·吴迪',
    note: '已归档',
    settledAt: '2026-09-08'
  }
];

export const xdb = reactive({
  cases: exitSeed.map(c => ({ ...c })),
  successors: successorSeed.map(s => ({ ...s })),
  recoveries: recoverySeed.map(r => ({ ...r }))
});

// ============================================================
// 工具
// ============================================================

let seq = 9950;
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
function daysBetween(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000);
}

// ============================================================
// 派生（口径单一来源：页面 / 侧边栏徽标共用）
// ============================================================

export function exitOf(id: string): ExitCase | undefined {
  return xdb.cases.find(c => c.id === id);
}
export function exitsOf(partnerId: string): ExitCase[] {
  return xdb.cases.filter(c => c.partnerId === partnerId);
}
export function successorsOf(exitId: string): SuccessorPlan[] {
  return xdb.successors.filter(s => s.exitId === exitId);
}
export function recoveryItemsOf(exitId: string): RecoveryItem[] {
  return xdb.recoveries.filter(r => r.exitId === exitId);
}
export function hasActiveExit(partnerId: string): boolean {
  return xdb.cases.some(c => c.partnerId === partnerId && ACTIVE_EXIT_STATUSES.includes(c.status));
}
/** 清单受阻：仅清单核查阶段有意义（批准门禁与专项筛选共用） */
export function isBlockedCase(c: ExitCase): boolean {
  return c.status === 'checklist' && exitChecklist(c.partnerId).some(i => i.blocked);
}
/** 承接比例合计；onlyEffective=true 只算已确认/生效（完成退出的全覆盖门禁口径） */
export function successorShareOf(exitId: string, onlyEffective = false): number {
  return successorsOf(exitId)
    .filter(s => !onlyEffective || s.status !== 'proposed')
    .reduce((sum, s) => sum + s.share, 0);
}
export function isRecoverySettled(r: RecoveryItem): boolean {
  return r.status === 'recovered' || r.status === 'written_off';
}
export function recoveryOpenAmountOf(exitId: string): number {
  return recoveryItemsOf(exitId)
    .filter(r => !isRecoverySettled(r))
    .reduce((sum, r) => sum + r.amount, 0);
}

const exitStatusOrder: Record<ExitStatus, number> = {
  executing: 0,
  checklist: 1,
  approved: 2,
  draft: 3,
  completed: 4,
  cancelled: 5
};
/** 排序：执行中→清单核查（受阻在前）→已批准→草稿→已完成→已取消，再按发起日期降序 */
export function compareExits(a: ExitCase, b: ExitCase): number {
  const so = exitStatusOrder[a.status] - exitStatusOrder[b.status];
  if (so !== 0) return so;
  if (a.status === 'checklist') {
    const bo = Number(isBlockedCase(b)) - Number(isBlockedCase(a));
    if (bo !== 0) return bo;
  }
  return b.initiatedAt.localeCompare(a.initiatedAt);
}
const successorStatusOrder: Record<SuccessorStatus, number> = { proposed: 0, confirmed: 1, active: 2 };
export function compareSuccessors(a: SuccessorPlan, b: SuccessorPlan): number {
  const so = successorStatusOrder[a.status] - successorStatusOrder[b.status];
  if (so !== 0) return so;
  return b.share - a.share;
}
const recoveryStatusOrder: Record<RecoveryStatus, number> = { pending: 0, processing: 1, recovered: 2, written_off: 3 };
export function compareRecoveries(a: RecoveryItem, b: RecoveryItem): number {
  const so = recoveryStatusOrder[a.status] - recoveryStatusOrder[b.status];
  if (so !== 0) return so;
  return b.amount - a.amount;
}

export interface ExitMetrics {
  total: number;
  draft: number;
  pendingApproval: number;
  blockedCases: number;
  approved: number;
  executing: number;
  completed: number;
  cancelled: number;
  /** 待回收金额（万元）：未回收/未核销项合计 */
  recoveryOpenAmount: number;
  recoverySettledRate: number | null;
  /** 承接全覆盖案件数（已确认+生效比例合计=1） */
  successorCovered: number;
  avgExitDays: number | null;
}
export function exitMetrics(): ExitMetrics {
  const list = xdb.cases;
  const items = xdb.recoveries;
  const settled = items.filter(isRecoverySettled).length;
  const done = list.filter(c => c.status === 'completed' && c.completedAt);
  const covered = list.filter(c => successorsOf(c.id).length > 0 && successorShareOf(c.id, true) >= SHARE_FULL).length;
  return {
    total: list.length,
    draft: list.filter(c => c.status === 'draft').length,
    pendingApproval: list.filter(c => c.status === 'checklist').length,
    blockedCases: list.filter(isBlockedCase).length,
    approved: list.filter(c => c.status === 'approved').length,
    executing: list.filter(c => c.status === 'executing').length,
    completed: done.length,
    cancelled: list.filter(c => c.status === 'cancelled').length,
    recoveryOpenAmount: items.filter(r => !isRecoverySettled(r)).reduce((s, r) => s + r.amount, 0),
    recoverySettledRate: items.length ? settled / items.length : null,
    successorCovered: covered,
    avgExitDays: done.length
      ? Math.round(done.reduce((s, c) => s + daysBetween(c.initiatedAt, c.completedAt as string), 0) / done.length)
      : null
  };
}

export { exitChecklist };
export type { ExitCheckItem };

// ============================================================
// 动作：发起退出（查重门禁：同一伙伴不可重复发起）
// ============================================================

export interface ExitInput {
  partnerId: string;
  type: ExitType;
  reason: string;
  initiator: string;
  retainStrategy: RetainStrategy;
}
export function createExit(input: ExitInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const errors: string[] = [];
  if (!input.partnerId) errors.push('请选择伙伴');
  if (!input.reason.trim()) errors.push('请填写退出原因');
  if (!input.initiator.trim()) errors.push('请填写发起人');
  if (input.partnerId && hasActiveExit(input.partnerId))
    errors.push(
      `该伙伴已有进行中的退出案件（${exitsOf(input.partnerId).find(c => ACTIVE_EXIT_STATUSES.includes(c.status))?.exitNo}），不可重复发起`
    );
  if (errors.length) {
    pushToast('warning', `退出发起被拦截：${errors.join('；')}`);
    return false;
  }
  const id = nextId('ex');
  xdb.cases.unshift({
    id,
    exitNo: `EX-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: input.partnerId,
    type: input.type,
    reason: input.reason.trim(),
    status: 'draft',
    initiator: input.initiator.trim(),
    initiatedAt: today(),
    retainStrategy: input.retainStrategy
  });
  pushToast('success', `退出案件已创建：${partnerName(input.partnerId)}，请提交进入前置清单核查`);
  return true;
}

/** 草稿 → 清单核查 */
export function submitExit(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = exitOf(id);
  if (!c || c.status !== 'draft') {
    pushToast('warning', '只有草稿状态的案件可以提交核查');
    return false;
  }
  c.status = 'checklist';
  const blocked = exitChecklist(c.partnerId).filter(i => i.blocked);
  pushToast(
    blocked.length ? 'warning' : 'success',
    blocked.length
      ? `案件 ${c.exitNo} 已进入清单核查：${blocked.length} 项阻塞未清零，暂不可批准`
      : `案件 ${c.exitNo} 已进入清单核查：前置清单全部通过，可提交审批`
  );
  return true;
}

// ============================================================
// 动作：审批（清单阻塞门禁 + 不相容职务分离 + 意见必填）
// ============================================================

export interface ExitApproveInput {
  id: string;
  approver: string;
  opinion: string;
}
export function approveExit(input: ExitApproveInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = exitOf(input.id);
  if (!c || c.status !== 'checklist') {
    pushToast('warning', '只有清单核查中的案件可以审批');
    return false;
  }
  const errors: string[] = [];
  if (!input.approver.trim()) errors.push('请填写审批人');
  else if (input.approver.trim() === c.initiator) errors.push('审批人不能与发起人相同（不相容职务分离）');
  if (!input.opinion.trim()) errors.push('请填写审批意见');
  const blocked = exitChecklist(c.partnerId).filter(i => i.blocked);
  if (blocked.length) errors.push(`前置清单未清零：${blocked.map(i => i.label).join('、')}（阻塞项未清零禁止退出）`);
  if (errors.length) {
    pushToast('warning', `退出审批被拦截：${errors.join('；')}`);
    return false;
  }
  c.status = 'approved';
  c.approver = input.approver.trim();
  c.opinion = input.opinion.trim();
  c.approvedAt = today();
  pushToast('success', `案件 ${c.exitNo} 已批准，待启动执行（承接方案与回收登记）`);
  return true;
}

export interface ExitCancelInput {
  id: string;
  operator: string;
  reason: string;
}
/** 取消/撤回：草稿、清单核查、已批准阶段可取消；执行中不可取消 */
export function cancelExit(input: ExitCancelInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = exitOf(input.id);
  if (!c || !['draft', 'checklist', 'approved'].includes(c.status)) {
    pushToast('warning', '只有草稿 / 清单核查 / 已批准阶段的案件可以取消');
    return false;
  }
  const errors: string[] = [];
  if (!input.operator.trim()) errors.push('请填写操作人');
  if (!input.reason.trim()) errors.push('请填写取消原因');
  if (errors.length) {
    pushToast('warning', `取消被拦截：${errors.join('；')}`);
    return false;
  }
  c.status = 'cancelled';
  c.cancelledAt = today();
  c.cancelOperator = input.operator.trim();
  c.cancelReason = input.reason.trim();
  pushToast('warning', `案件 ${c.exitNo} 已取消：${input.reason.trim()}`);
  return true;
}

/** 已批准 → 执行中（承接方案与回收登记在执行阶段进行） */
export function startExecution(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = exitOf(id);
  if (!c || c.status !== 'approved') {
    pushToast('warning', '只有已批准的案件可以启动执行');
    return false;
  }
  c.status = 'executing';
  c.startedAt = today();
  pushToast('success', `案件 ${c.exitNo} 已进入执行：请落实承接方案与资产回收`);
  return true;
}

// ============================================================
// 动作：完成退出（回收全结清 + 承接全覆盖门禁 + 关系保留策略落地）
// ============================================================

export interface ExitCompleteInput {
  id: string;
  operator: string;
  note: string;
}
function completeGateErrors(c: ExitCase): string[] {
  const errors: string[] = [];
  const unsettled = recoveryItemsOf(c.id).filter(r => !isRecoverySettled(r));
  if (unsettled.length)
    errors.push(
      `存在 ${unsettled.length} 项未结清回收项（${unsettled.map(r => r.name).join('、')}），须全部回收或核销`
    );
  const plans = successorsOf(c.id);
  if (plans.length) {
    const unconfirmed = plans.filter(p => p.status === 'proposed');
    if (unconfirmed.length) errors.push(`存在 ${unconfirmed.length} 条承接方案未确认`);
    else if (successorShareOf(c.id, true) < SHARE_FULL)
      errors.push(`承接比例合计 ${(successorShareOf(c.id, true) * 100).toFixed(0)}%，须全覆盖（合计 100%）`);
  }
  return errors;
}
const retainStatusMap: Record<RetainStrategy, PartnerStatus> = {
  archive: 'exited',
  blacklist: 'blacklisted',
  reactivate: 'frozen'
};
export async function completeExit(input: ExitCompleteInput): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = exitOf(input.id);
  if (!c || c.status !== 'executing') {
    pushToast('warning', '只有执行中的案件可以完成退出');
    return false;
  }
  const errors: string[] = [];
  if (!input.operator.trim()) errors.push('请填写经办人');
  if (!input.note.trim()) errors.push('请填写退出完成说明');
  errors.push(...completeGateErrors(c));
  if (errors.length) {
    pushToast('warning', `完成退出被拦截：${errors.join('；')}`);
    return false;
  }
  c.status = 'completed';
  c.completedAt = today();
  c.completeNote = input.note.trim();
  await setPartnerStatus(
    c.partnerId,
    retainStatusMap[c.retainStrategy],
    `退出案件 ${c.exitNo} 完成：${retainStrategyLabel[c.retainStrategy]}`
  );
  pushToast(
    'success',
    `案件 ${c.exitNo} 已完成退出：${partnerName(c.partnerId)} 关系处理为「${retainStrategyLabel[c.retainStrategy]}」，合作历史完整保留`
  );
  return true;
}

// ============================================================
// 动作：承接方案（承接方 qualified 且≠退出方 + 比例合计≤1）
// ============================================================

export interface SuccessorInput {
  exitId: string;
  successorId: string;
  category: SuccessorCategory;
  share: number;
  note: string;
}
export function addSuccessor(input: SuccessorInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = exitOf(input.exitId);
  if (!c || !['approved', 'executing'].includes(c.status)) {
    pushToast('warning', '只有已批准 / 执行中的案件可以制定承接方案');
    return false;
  }
  const errors: string[] = [];
  const successor = db.partners.find(p => p.id === input.successorId);
  if (!input.successorId) errors.push('请选择承接方伙伴');
  else if (!successor) errors.push('承接方伙伴不存在');
  else if (input.successorId === c.partnerId) errors.push('承接方不能是退出方自身');
  else if (successor.status !== 'qualified')
    errors.push(`承接方「${successor.shortName}」非合格状态（${successor.status}），不可承接`);
  if (!(input.share > 0) || input.share > 1) errors.push('承接比例须在 0–100% 之间');
  const total = successorShareOf(input.exitId) + input.share;
  if (input.share > 0 && total > 1 + 1e-9)
    errors.push(
      `承接比例合计将达 ${(total * 100).toFixed(0)}%，超过 100%（当前已占 ${(successorShareOf(input.exitId) * 100).toFixed(0)}%）`
    );
  if (!input.note.trim()) errors.push('请填写承接说明');
  if (errors.length) {
    pushToast('warning', `承接方案被拦截：${errors.join('；')}`);
    return false;
  }
  xdb.successors.unshift({
    id: nextId('sp'),
    exitId: input.exitId,
    partnerId: c.partnerId,
    successorId: input.successorId,
    category: input.category,
    share: input.share,
    status: 'proposed',
    note: input.note.trim(),
    createdAt: today()
  });
  pushToast(
    'success',
    `承接方案已登记：${partnerName(input.successorId)} 承接 ${(input.share * 100).toFixed(0)}%，待确认`
  );
  return true;
}
export function confirmSuccessor(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = xdb.successors.find(x => x.id === id);
  const c = s ? exitOf(s.exitId) : undefined;
  if (!s || s.status !== 'proposed' || !c || !['approved', 'executing'].includes(c.status)) {
    pushToast('warning', '只有待确认的承接方案可以确认');
    return false;
  }
  s.status = 'confirmed';
  s.confirmedAt = today();
  pushToast('success', `承接方案已确认：${partnerName(s.successorId)} 承接 ${(s.share * 100).toFixed(0)}%`);
  return true;
}
export function activateSuccessor(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = xdb.successors.find(x => x.id === id);
  const c = s ? exitOf(s.exitId) : undefined;
  if (!s || s.status !== 'confirmed' || !c || c.status !== 'executing') {
    pushToast('warning', '只有执行中案件的已确认方案可以生效');
    return false;
  }
  s.status = 'active';
  pushToast('success', `承接已生效：${partnerName(s.successorId)} 正式承接 ${(s.share * 100).toFixed(0)}%`);
  return true;
}
export function removeSuccessor(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = xdb.successors.find(x => x.id === id);
  if (!s || s.status !== 'proposed') {
    pushToast('warning', '只有待确认的承接方案可以移除');
    return false;
  }
  xdb.successors = xdb.successors.filter(x => x.id !== id);
  pushToast('info', '承接方案已移除');
  return true;
}

// ============================================================
// 动作：资产回收（登记 → 回收中 → 已回收 / 已核销）
// ============================================================

export interface RecoveryInput {
  exitId: string;
  type: RecoveryType;
  name: string;
  quantity: number;
  amount: number;
  note: string;
}
export function addRecovery(input: RecoveryInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = exitOf(input.exitId);
  if (!c || !['approved', 'executing'].includes(c.status)) {
    pushToast('warning', '只有已批准 / 执行中的案件可以登记回收项');
    return false;
  }
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('请填写回收项名称');
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) errors.push('数量须为正整数');
  if (!(input.amount >= 0)) errors.push('金额不能为负');
  if (errors.length) {
    pushToast('warning', `回收登记被拦截：${errors.join('；')}`);
    return false;
  }
  xdb.recoveries.unshift({
    id: nextId('ri'),
    exitId: input.exitId,
    partnerId: c.partnerId,
    type: input.type,
    name: input.name.trim(),
    quantity: input.quantity,
    amount: input.amount,
    status: 'pending',
    note: input.note.trim() || undefined
  });
  pushToast('success', `回收项已登记：${input.name.trim()}（${input.amount} 万），待回收`);
  return true;
}
export interface RecoveryHandleInput {
  id: string;
  handler: string;
  note: string;
}
export function startRecovery(input: RecoveryHandleInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const r = xdb.recoveries.find(x => x.id === input.id);
  if (!r || r.status !== 'pending') {
    pushToast('warning', '只有待回收的回收项可以启动回收');
    return false;
  }
  if (!input.handler.trim()) {
    pushToast('warning', '启动回收被拦截：请填写回收负责人');
    return false;
  }
  r.status = 'processing';
  r.handler = input.handler.trim();
  if (input.note.trim()) r.note = input.note.trim();
  pushToast('success', `回收已启动：${r.name}，负责人 ${input.handler.trim()}`);
  return true;
}
export function recoverItem(input: RecoveryHandleInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const r = xdb.recoveries.find(x => x.id === input.id);
  if (!r || r.status !== 'processing') {
    pushToast('warning', '只有回收中的回收项可以确认回收');
    return false;
  }
  const errors: string[] = [];
  if (!input.handler.trim()) errors.push('请填写回收负责人');
  if (!input.note.trim()) errors.push('请填写回收说明（凭证 / 去向）');
  if (errors.length) {
    pushToast('warning', `回收确认被拦截：${errors.join('；')}`);
    return false;
  }
  r.status = 'recovered';
  r.handler = input.handler.trim();
  r.note = input.note.trim();
  r.settledAt = today();
  pushToast('success', `回收完成：${r.name}（${r.amount} 万）`);
  return true;
}
export function writeOffItem(input: RecoveryHandleInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const r = xdb.recoveries.find(x => x.id === input.id);
  if (!r || !['pending', 'processing'].includes(r.status)) {
    pushToast('warning', '只有待回收 / 回收中的回收项可以核销');
    return false;
  }
  const errors: string[] = [];
  if (!input.handler.trim()) errors.push('请填写核销经办人');
  if (!input.note.trim()) errors.push('请填写核销原因（损耗 / 折价 / 灭失依据）');
  if (errors.length) {
    pushToast('warning', `核销被拦截：${errors.join('；')}`);
    return false;
  }
  r.status = 'written_off';
  r.handler = input.handler.trim();
  r.note = input.note.trim();
  r.settledAt = today();
  pushToast('warning', `回收项已核销：${r.name}（${r.amount} 万），原因留痕`);
  return true;
}
