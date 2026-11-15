// 20261115-chenweihua：SRM 工作台的字段定义与状态字典（从 srm.vue 抽出）。
// 为什么要抽：srm.vue 一度 575 行，超出「新增 .vue ≤500 行」硬规则；
// 这些是纯配置（表单元数据 + 状态文案 + 流转定义），与页面渲染无关，放数据层更合适。
import type { FieldDef, WorkflowDef } from '../components/PvEntity.vue';

/**
 * 20261114-chenweihua：字段定义工厂收敛为 3 参（key / label / 其余属性对象），
 * 原 6 参写法超出项目 max-params ≤ 3 硬约束；各字段的属性含义与顺序保持不变。
 */
const F = (key: string, label: string, rest: Omit<FieldDef, 'key' | 'label'> = {}): FieldDef => ({
  key,
  label,
  type: 'text',
  ...rest
});

export const reqStatus = {
  draft: ['草稿', ''],
  approved: ['已审批', 'info'],
  sourced: ['已寻源', 'success']
} as Record<string, [string, string]>;
export const rfqStatus = {
  quoting: ['报价中', 'info'],
  comparing: ['比价中', 'warning'],
  awarded: ['已定标', 'success'],
  closed: ['已关闭', '']
} as Record<string, [string, string]>;
export const poStatus = {
  pending: ['待确认', 'warning'],
  confirmed: ['已确认', 'info'],
  partial: ['部分发货', 'warning'],
  completed: ['已完成', 'success'],
  closed: ['已关闭', '']
} as Record<string, [string, string]>;
export const dlStatus = {
  shipped: ['在途', 'info'],
  received: ['已收货', 'info'],
  inspecting: ['质检中', 'warning'],
  accepted: ['已接受', 'success'],
  rejected: ['已拒收', 'error']
} as Record<string, [string, string]>;
export const qcResult = {
  pass: ['合格', 'success'],
  concession: ['让步接收', 'warning'],
  reject: ['不合格', 'error']
} as Record<string, [string, string]>;
export const recStatus = {
  draft: ['草稿', ''],
  sent: ['待确认', 'warning'],
  confirmed: ['已确认', 'success'],
  disputed: ['有差异', 'error']
} as Record<string, [string, string]>;
export const invStatus = {
  registered: ['待匹配', 'warning'],
  matched: ['匹配', 'success'],
  mismatched: ['不匹配', 'error']
} as Record<string, [string, string]>;
export const payStatus = {
  planned: ['计划', ''],
  applied: ['已申请', 'warning'],
  approved: ['已审批', 'info'],
  paid: ['已付款', 'success']
} as Record<string, [string, string]>;
export const retStatus = {
  apply: ['申请', 'warning'],
  approved: ['已审批', 'info'],
  refunded: ['已退款', 'success']
} as Record<string, [string, string]>;

export const opts = (m: Record<string, [string, string]>) =>
  Object.entries(m).map(([value, c]) => ({ label: c[0], value }));

export const supplierOpts = [
  '华鼎精密',
  '蓝鲸电子',
  '恒通新材',
  '晶科新能源',
  '天工智能',
  '东方宏业',
  '中远联合',
  '捷顺供应链'
].map(v => ({ label: v, value: v }));

export const lineTypeOpts = ['物料', '服务', '软件', '设备', '配件'].map(v => ({ label: v, value: v }));

export const reqFields = [
  F('reqNo', '需求单号', { type: 'text', width: 140, group: '需求信息' }),
  F('dept', '需求部门', {
    type: 'select',
    width: 120,
    options: ['生产部', '研发部', '设备部', '行政部'].map(v => ({ label: v, value: v })),
    required: true,
    group: '需求信息'
  }),
  F('material', '物料/服务', {
    type: 'text',
    required: true,
    group: '需求信息',
    placeholder: '物料名称或规格'
  }),
  F('qty', '数量', { type: 'number', width: 90, required: true, group: '需求信息', unit: '件' }),
  F('budget', '预算', {
    type: 'wan',
    width: 100,
    required: true,
    group: '需求信息',
    help: '预算控制：超预算需升级审批'
  }),
  F('needDate', '需求日期', { type: 'date', width: 120, required: true, group: '需求信息' }),
  F('requester', '申请人', { type: 'text', width: 100, group: '需求信息' }),
  F('status', '状态', { type: 'status', width: 100, group: '审批与说明' }),
  F('remark', '需求说明', { type: 'textarea', group: '审批与说明', span: 2 }),
  F('attachments', '附件', {
    type: 'upload',
    group: '审批与说明',
    span: 2,
    help: '需求说明/图纸/规格书，支持多文件'
  })
];
export const reqWf: WorkflowDef[] = [
  { label: '审批', when: ['draft'], to: 'approved' },
  { label: '转寻源', when: ['approved'], to: 'sourced', tone: 'success' }
];

export const rfqLines = {
  key: 'items',
  title: '询价明细',
  fields: [
    { key: 'material', label: '名称', type: 'text' as const },
    { key: 'type', label: '类型', type: 'select' as const, options: lineTypeOpts, width: 90 },
    { key: 'spec', label: '规格型号', type: 'text' as const },
    { key: 'params', label: '参数要求', type: 'text' as const },
    { key: 'qty', label: '数量', type: 'number' as const, width: 70 }
  ]
};
export const rfqFields = [
  F('rfqNo', '询价单号', { type: 'text', width: 140, group: '询价信息' }),
  F('title', '询价项目', { type: 'text', required: true, group: '询价信息' }),
  F('category', '品类', {
    type: 'select',
    width: 120,
    options: ['金属原料', '化工原料', '电子元器件', '物流仓储', 'IT 服务'].map(v => ({ label: v, value: v })),
    required: true,
    group: '询价信息'
  }),
  F('deadline', '报价截止', { type: 'date', width: 120, required: true, group: '询价信息' }),
  F('suppliers', '邀请供应商', {
    type: 'multiselect',
    options: supplierOpts,
    required: true,
    group: '询价信息',
    help: '比价规范：至少邀请 3 家供应商'
  }),
  F('status', '状态', { type: 'status', width: 100, group: '评审' }),
  F('attachments', '附件', { type: 'upload', group: '评审', span: 2, help: '询价图纸/技术协议' })
];

export const paFields = [
  F('material', '物料', { type: 'text', required: true, group: '协议信息' }),
  F('supplier', '供应商', { type: 'select', width: 140, options: supplierOpts, required: true, group: '协议信息' }),
  F('price', '含税价', { type: 'number', width: 90, required: true, group: '价格', unit: '元' }),
  F('taxRate', '税率', { type: 'percent', width: 80, group: '价格' }),
  F('tier', '阶梯价', { type: 'text', width: 120, group: '价格', placeholder: '如 1000+ 阶梯' }),
  F('validTo', '有效期至', { type: 'date', width: 120, required: true, group: '价格' })
];

export const poLines = {
  key: 'lines',
  title: '订单行',
  totalKey: 'amount',
  fields: [
    { key: 'material', label: '名称', type: 'text' as const },
    { key: 'type', label: '类型', type: 'select' as const, options: lineTypeOpts, width: 80 },
    { key: 'spec', label: '规格型号', type: 'text' as const },
    { key: 'params', label: '参数要求', type: 'text' as const },
    { key: 'qty', label: '数量', type: 'number' as const, width: 60 },
    { key: 'price', label: '单价(元)', type: 'money' as const, width: 90 },
    { key: 'taxRate', label: '税率%', type: 'number' as const, width: 70 }
  ]
};
/*
  20261115-chenweihua：原先这三行还沿用 F 的旧 6 参写法（'status', 'status', 100, undefined, {...}），
  而 F 已收敛为 3 参（key / label / 属性对象），多出来的实参被丢弃 ⇒ 状态字段退化成文本框、
  备注与附件也没有落到「执行」分组。这里按 3 参口径补齐。
*/
export const poFields = [
  F('poNo', '订单号', { type: 'text', width: 140, group: '订单信息' }),
  F('supplier', '供应商', { type: 'select', options: supplierOpts, required: true, group: '订单信息' }),
  F('deliveryDate', '交期', { type: 'date', width: 120, required: true, group: '订单信息' }),
  F('amount', '订单金额(元)', { type: 'money', width: 120, group: '订单信息', help: '由订单行自动合计' }),
  F('status', '状态', { type: 'status', width: 100, group: '执行' }),
  F('remark', '备注', { type: 'textarea', group: '执行', span: 2 }),
  F('attachments', '附件', { type: 'upload', group: '执行', span: 2, help: '合同/技术协议/图纸' })
];
export const poWf: WorkflowDef[] = [
  { label: '确认', when: ['pending'], to: 'confirmed' },
  { label: '完成', when: ['confirmed', 'partial'], to: 'completed', tone: 'success' },
  { label: '关闭', when: ['completed'], to: 'closed', tone: 'warning' }
];

export const dlFields = [
  F('asnNo', 'ASN', { type: 'text', width: 140 }),
  F('poNo', '订单', { type: 'text', width: 130 }),
  F('supplier', '供应商', { type: 'text' }),
  F('qty', '数量', { type: 'number', width: 90 }),
  F('batch', '批次', { type: 'text', width: 110 }),
  F('eta', '预计到货', { type: 'date', width: 110 }),
  F('status', '状态', { type: 'status', width: 100 })
];
export const dlWf: WorkflowDef[] = [
  { label: '收货', when: ['shipped'], to: 'received' },
  { label: '送检', when: ['received'], to: 'inspecting' },
  { label: '接受', when: ['inspecting'], to: 'accepted', tone: 'success' },
  { label: '拒收', when: ['inspecting'], to: 'rejected', tone: 'error' }
];

export const qcFields = [
  F('qcNo', '质检单', { type: 'text', width: 140 }),
  F('material', '物料', { type: 'text' }),
  F('sampleSize', '抽样', { type: 'number', width: 70 }),
  F('passRate', '合格率%', { type: 'percent', width: 90 }),
  F('result', '结论', { type: 'status', width: 100 }),
  F('date', '日期', { type: 'date', width: 110 })
];

export const recFields = [
  F('recNo', '对账单', { type: 'text', width: 140 }),
  F('supplier', '供应商', { type: 'text' }),
  F('period', '期间', { type: 'text', width: 90 }),
  F('amount', '金额(元)', { type: 'money', width: 120 }),
  F('status', '状态', { type: 'status', width: 100 })
];
export const recWf: WorkflowDef[] = [
  { label: '确认', when: ['sent'], to: 'confirmed', tone: 'success' },
  { label: '标记差异', when: ['sent'], to: 'disputed', tone: 'error' }
];

export const invFields = [
  F('invNo', '发票', { type: 'text', width: 140 }),
  F('supplier', '供应商', { type: 'text' }),
  F('amount', '金额(元)', { type: 'money', width: 120 }),
  F('taxRate', '税率%', { type: 'percent', width: 80 }),
  F('status', '三单匹配', { type: 'status', width: 100 })
];

export const payFields = [
  F('payNo', '付款单', { type: 'text', width: 140 }),
  F('supplier', '供应商', { type: 'text' }),
  F('amount', '金额(元)', { type: 'money', width: 120 }),
  F('terms', '账期', { type: 'text', width: 90 }),
  F('dueDate', '到期', { type: 'date', width: 110 }),
  F('status', '状态', { type: 'status', width: 100 })
];
export const payWf: WorkflowDef[] = [
  { label: '申请', when: ['planned'], to: 'applied' },
  { label: '审批', when: ['applied'], to: 'approved' },
  { label: '付款', when: ['approved'], to: 'paid', tone: 'success' }
];

export const retFields = [
  F('retNo', '退货单', { type: 'text', width: 140 }),
  F('poNo', '订单', { type: 'text', width: 130 }),
  F('supplier', '供应商', { type: 'text' }),
  F('reason', '事由', { type: 'text' }),
  F('amount', '金额(元)', { type: 'money', width: 110 }),
  F('type', '类型', { type: 'text', width: 120 }),
  F('status', '状态', { type: 'status', width: 100 })
];
export const retWf: WorkflowDef[] = [
  { label: '审批', when: ['apply'], to: 'approved' },
  { label: '退款', when: ['approved'], to: 'refunded', tone: 'success' }
];
