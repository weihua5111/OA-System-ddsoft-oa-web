import type {
  BorrowStatus,
  ChangeType,
  ClauseCategory,
  ClauseStatus,
  ClauseType,
  ContractStatus,
  ContractType,
  DeviationLevel,
  InvoiceStatus,
  PayDirection,
  PlanStatus,
  RecordStatus,
  RiskLevel,
  RiskStatus,
  SignatureMethod,
  SignatureStatus,
  TaskStatus
} from './types';

/** 合同状态字典 */
export const CONTRACT_STATUS_MAP: Record<
  ContractStatus,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  draft: { label: '草稿', color: '#94a3b8', tag: 'default' },
  pending: { label: '待签订', color: '#64748b', tag: 'info' },
  active: { label: '履行中', color: '#2563eb', tag: 'primary' },
  completed: { label: '已完结', color: '#16a34a', tag: 'success' },
  archived: { label: '已归档', color: '#0d9488', tag: 'success' },
  terminated: { label: '已终止', color: '#d97706', tag: 'warning' },
  void: { label: '已作废', color: '#dc2626', tag: 'error' }
};

/** 合同类型字典 */
export const CONTRACT_TYPE_MAP: Record<ContractType, { label: string; color: string }> = {
  sale: { label: '销售合同', color: '#2563eb' },
  purchase: { label: '采购合同', color: '#0891b2' },
  service: { label: '服务合同', color: '#7c3aed' },
  lease: { label: '租赁合同', color: '#c026d3' },
  framework: { label: '框架协议', color: '#ca8a04' },
  nda: { label: '保密协议', color: '#4b5563' },
  labor: { label: '劳务合同', color: '#dc2626' },
  other: { label: '其他合同', color: '#64748b' }
};

/** 风险分级 */
export const RISK_LEVEL_MAP: Record<
  RiskLevel,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  low: { label: '低风险', color: '#16a34a', tag: 'success' },
  medium: { label: '中等风险', color: '#d97706', tag: 'warning' },
  high: { label: '高风险', color: '#dc2626', tag: 'error' }
};

/** 风险状态 */
export const RISK_STATUS_MAP: Record<RiskStatus, string> = {
  open: '待处理',
  processing: '处理中',
  closed: '已闭环'
};

/** 收付方向 */
export const DIRECTION_MAP: Record<PayDirection, { label: string; color: string }> = {
  receive: { label: '收款', color: '#16a34a' },
  pay: { label: '付款', color: '#d97706' }
};

/** 计划状态 */
export const PLAN_STATUS_MAP: Record<
  PlanStatus,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  pending: { label: '未到期', color: '#64748b', tag: 'default' },
  partial: { label: '部分核销', color: '#d97706', tag: 'warning' },
  settled: { label: '已结清', color: '#16a34a', tag: 'success' },
  overdue: { label: '已逾期', color: '#dc2626', tag: 'error' }
};

/** 记录状态 */
export const RECORD_STATUS_MAP: Record<
  RecordStatus,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  success: { label: '成功', color: '#16a34a', tag: 'success' },
  failed: { label: '失败', color: '#dc2626', tag: 'error' },
  voided: { label: '已冲正', color: '#94a3b8', tag: 'default' }
};

/** 任务状态 */
export const TASK_STATUS_MAP: Record<
  TaskStatus,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  todo: { label: '待处理', color: '#64748b', tag: 'default' },
  doing: { label: '进行中', color: '#2563eb', tag: 'primary' },
  done: { label: '已完成', color: '#16a34a', tag: 'success' },
  overdue: { label: '已逾期', color: '#dc2626', tag: 'error' }
};

/** 发票状态 */
export const INVOICE_STATUS_MAP: Record<
  InvoiceStatus,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  to_issue: { label: '待开具', color: '#64748b', tag: 'default' },
  issued: { label: '已开具', color: '#2563eb', tag: 'primary' },
  verified: { label: '已认证', color: '#16a34a', tag: 'success' },
  red_flush: { label: '已红冲', color: '#dc2626', tag: 'error' },
  voided: { label: '已作废', color: '#94a3b8', tag: 'default' }
};

/** 变更类型 */
export const CHANGE_TYPE_MAP: Record<ChangeType, { label: string; color: string }> = {
  amount: { label: '金额变更', color: '#dc2626' },
  term: { label: '期限变更', color: '#2563eb' },
  clause: { label: '条款变更', color: '#7c3aed' },
  party: { label: '主体变更', color: '#0891b2' },
  other: { label: '其他变更', color: '#64748b' }
};

/** 借阅状态 */
export const BORROW_STATUS_MAP: Record<
  BorrowStatus,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  shelved: { label: '在库', color: '#16a34a', tag: 'success' },
  borrowed: { label: '借出', color: '#2563eb', tag: 'primary' },
  overdue_return: { label: '逾期未还', color: '#dc2626', tag: 'error' }
};

/** 相对方类型 */
export const COUNTERPARTY_TYPE_MAP = {
  customer: { label: '客户', color: '#2563eb' },
  supplier: { label: '供应商', color: '#0891b2' },
  partner: { label: '合作方', color: '#7c3aed' }
} as const;

/** 相对方信用等级 */
export const CREDIT_LEVEL_MAP = {
  A: { label: 'A 级', color: '#16a34a' },
  B: { label: 'B 级', color: '#0891b2' },
  C: { label: 'C 级', color: '#d97706' },
  D: { label: 'D 级', color: '#dc2626' }
} as const;

/** 相对方状态 */
export const COUNTERPARTY_STATUS_MAP = {
  active: { label: '合作中', color: '#16a34a' },
  frozen: { label: '已冻结', color: '#d97706' },
  blacklist: { label: '黑名单', color: '#dc2626' }
} as const;

/** 附件类型 */
export const ATTACHMENT_TYPE_MAP = {
  scan: { label: '扫描件', color: '#2563eb' },
  electronic: { label: '电子版', color: '#0891b2' },
  stamp: { label: '用印件', color: '#7c3aed' },
  invoice_image: { label: '发票影像', color: '#d97706' },
  other: { label: '其他', color: '#64748b' }
} as const;

/** 部门列表（演示） */
export const DEPARTMENTS = [
  '法务部',
  '采购部',
  '销售部',
  '财务部',
  '信息技术部',
  '人力资源部',
  '运营管理部',
  '研发中心'
] as const;

/** 员工列表（演示，阵容可扩充） */
export const STAFF_POOL = [
  '陈伟华',
  '李文静',
  '王建国',
  '张雪梅',
  '刘志强',
  '杨晓东',
  '黄丽娟',
  '周明辉',
  '吴海燕',
  '徐国栋',
  '孙雅琴',
  '赵飞跃',
  '林志远',
  '郑晓婷',
  '何俊杰',
  '马丽华'
] as const;

/* ------------------------------------------------------------------ */
/* 条款库                                                              */
/* ------------------------------------------------------------------ */

/** 条款分类 */
export const CLAUSE_CATEGORY_MAP: Record<ClauseCategory, { label: string; color: string }> = {
  payment: { label: '价款与支付', color: '#2563eb' },
  delivery: { label: '交付与验收', color: '#0891b2' },
  liability: { label: '违约责任', color: '#dc2626' },
  confidentiality: { label: '保密义务', color: '#7c3aed' },
  ip: { label: '知识产权', color: '#c026d3' },
  dispute: { label: '争议解决', color: '#0d9488' },
  force_majeure: { label: '不可抗力', color: '#64748b' },
  termination: { label: '解除与终止', color: '#d97706' },
  compliance: { label: '合规与廉洁', color: '#ca8a04' }
};

/** 条款属性 */
export const CLAUSE_TYPE_MAP: Record<ClauseType, { label: string; color: string; desc: string }> = {
  standard: { label: '标准条款', color: '#16a34a', desc: '可直接引用，无需额外审批' },
  optional: { label: '可选条款', color: '#d97706', desc: '可引用，需说明适用理由' },
  restricted: { label: '受限条款', color: '#dc2626', desc: '必须经法务与分管领导审批' }
};

/** 条款状态 */
export const CLAUSE_STATUS_MAP: Record<ClauseStatus, { label: string; color: string }> = {
  enabled: { label: '已启用', color: '#16a34a' },
  disabled: { label: '已停用', color: '#94a3b8' }
};

/** 条款偏离度 */
export const DEVIATION_MAP: Record<
  DeviationLevel,
  { label: string; color: string; tag: 'default' | 'success' | 'warning' | 'error' }
> = {
  none: { label: '与标准一致', color: '#16a34a', tag: 'success' },
  minor: { label: '轻微偏离', color: '#d97706', tag: 'warning' },
  major: { label: '重大偏离', color: '#dc2626', tag: 'error' }
};

/* ------------------------------------------------------------------ */
/* 签署                                                                */
/* ------------------------------------------------------------------ */

export const SIGNATURE_STATUS_MAP: Record<
  SignatureStatus,
  { label: string; color: string; tag: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  pending: { label: '待发起', color: '#94a3b8', tag: 'default' },
  sent: { label: '待签署', color: '#2563eb', tag: 'primary' },
  signed: { label: '已签署', color: '#16a34a', tag: 'success' },
  rejected: { label: '已拒签', color: '#dc2626', tag: 'error' }
};

export const SIGNATURE_METHOD_MAP: Record<SignatureMethod, string> = {
  seal: '电子印章',
  handwrite: '手写签名',
  ca: 'CA 证书'
};
