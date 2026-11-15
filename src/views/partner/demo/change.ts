// 20261115-chenweihua：伙伴变更管理数据层（信息变更 + 工程变更 ECN 统一审批流 + 价格变更只读复用价盘）。
// 依赖：vue、demo/store（db / pushToast）、demo/pricebook（价格变更，只读复用不重建）。被依赖：change.vue、PvChange* 组件。
// 约束：审批口径只在本文件定义——不相容职务分离（审批人≠提交人）、审批意见必填、批准→实施需生效日期与实施说明；
//       价格变更的审批在价盘域完成，本域只读展示；写操作只走动作函数，校验失败点名提示且弹窗不关。
import { reactive } from 'vue';
import { type PriceChange, changeFieldLabel, pdb, changeStatusLabel as priceChangeStatusLabel } from './pricebook';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

export type ChangeType = 'info' | 'ecn';
export type ChangeStatus = 'pending' | 'approved' | 'rejected' | 'implemented';
export type ChangeImpact = 'low' | 'medium' | 'high';

export const changeTypeLabel: Record<ChangeType, string> = { info: '信息变更', ecn: '工程变更 ECN' };
export const changeStatusLabel: Record<ChangeStatus, string> = {
  pending: '待审批',
  approved: '已批准·待实施',
  rejected: '已驳回',
  implemented: '已实施'
};
export const changeStatusTagType: Record<ChangeStatus, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  pending: 'warning',
  approved: 'info',
  rejected: 'error',
  implemented: 'success'
};
export const changeImpactLabel: Record<ChangeImpact, string> = { low: '低', medium: '中', high: '高' };
export const changeImpactTagType: Record<ChangeImpact, 'default' | 'info' | 'warning' | 'error'> = {
  low: 'default',
  medium: 'info',
  high: 'error'
};
export const infoCategoryLabel: Record<string, string> = {
  basic: '基本信息',
  contact: '联系方式',
  qualification: '资质信息',
  address: '地址信息'
};
export const ecnCategoryLabel: Record<string, string> = {
  process: '工艺变更',
  material: '物料变更',
  drawing: '图纸变更',
  package: '包装变更'
};
export function categoryLabel(type: ChangeType, category: string): string {
  return (type === 'info' ? infoCategoryLabel : ecnCategoryLabel)[category] ?? category;
}
export function categoryOptions(type: ChangeType): { label: string; value: string }[] {
  return Object.entries(type === 'info' ? infoCategoryLabel : ecnCategoryLabel).map(([value, label]) => ({
    label,
    value
  }));
}

export interface ChangeRequest {
  id: string;
  changeNo: string;
  partnerId: string;
  type: ChangeType;
  category: string;
  title: string;
  fieldName?: string;
  oldValue?: string;
  newValue?: string;
  reason: string;
  impact: ChangeImpact;
  submitter: string;
  submittedAt: string;
  status: ChangeStatus;
  approver?: string;
  opinion?: string;
  approvedAt?: string;
  implementedAt?: string;
  effectiveDate?: string;
  implementNote?: string;
}

// ============================================================
// 种子：18 条（info 9 + ecn 9；待审批 5 含高影响 2 / 待实施 3 / 已实施 6 / 已驳回 4）
// ============================================================

export const changeSeed: ChangeRequest[] = [
  {
    id: 'cr01',
    changeNo: 'CR-2026-0001',
    partnerId: 'p001',
    type: 'info',
    category: 'basic',
    title: '工商注册名称变更',
    fieldName: '企业名称',
    oldValue: '华鼎精密机械有限公司',
    newValue: '华鼎精密科技集团有限公司',
    reason: '伙伴完成集团化重组，营业执照已变更',
    impact: 'high',
    submitter: '采购部·周敏',
    submittedAt: '2026-11-12',
    status: 'pending'
  },
  {
    id: 'cr02',
    changeNo: 'CR-2026-0002',
    partnerId: 'p003',
    type: 'ecn',
    category: 'process',
    title: '精密轴承热处理工艺变更',
    fieldName: '热处理工艺',
    oldValue: '盐浴淬火',
    newValue: '真空淬火',
    reason: '提升硬度一致性，降低变形率',
    impact: 'high',
    submitter: '采购部·周敏',
    submittedAt: '2026-11-13',
    status: 'pending'
  },
  {
    id: 'cr03',
    changeNo: 'CR-2026-0003',
    partnerId: 'p007',
    type: 'info',
    category: 'contact',
    title: '主联系人变更',
    fieldName: '主联系人',
    oldValue: '王建国',
    newValue: '李晓明',
    reason: '原联系人离职，交接已完成',
    impact: 'low',
    submitter: '渠道部·孙涛',
    submittedAt: '2026-11-14',
    status: 'pending'
  },
  {
    id: 'cr04',
    changeNo: 'CR-2026-0004',
    partnerId: 'p013',
    type: 'ecn',
    category: 'material',
    title: '密封圈材质替代',
    fieldName: '密封圈材质',
    oldValue: 'NBR 丁腈橡胶',
    newValue: 'FKM 氟橡胶',
    reason: '高温工况需求，耐温等级提升',
    impact: 'medium',
    submitter: '采购部·林川',
    submittedAt: '2026-11-10',
    status: 'pending'
  },
  {
    id: 'cr05',
    changeNo: 'CR-2026-0005',
    partnerId: 'p011',
    type: 'info',
    category: 'qualification',
    title: 'ISO9001 证书更新',
    fieldName: 'ISO9001 证书号',
    oldValue: 'ISO-2023-0111',
    newValue: 'ISO-2026-0111',
    reason: '证书到期换证，新证已下发',
    impact: 'medium',
    submitter: '采购部·林川',
    submittedAt: '2026-11-11',
    status: 'pending'
  },
  {
    id: 'cr06',
    changeNo: 'CR-2026-0006',
    partnerId: 'p015',
    type: 'ecn',
    category: 'drawing',
    title: '控制器图纸版本升级',
    fieldName: '图纸版本',
    oldValue: 'Rev A',
    newValue: 'Rev B',
    reason: '优化散热结构，消除干涉',
    impact: 'medium',
    submitter: '数字部·郑楠',
    submittedAt: '2026-11-05',
    status: 'approved',
    approver: '技术总监·何静',
    opinion: '同意，实施后请同步版本并归档旧图',
    approvedAt: '2026-11-06'
  },
  {
    id: 'cr07',
    changeNo: 'CR-2026-0007',
    partnerId: 'p018',
    type: 'info',
    category: 'address',
    title: '注册地址变更',
    fieldName: '注册地址',
    oldValue: '高新区科创路 12 号',
    newValue: '高新区科创路 88 号',
    reason: '园区整体搬迁',
    impact: 'low',
    submitter: '工程部·赵宇',
    submittedAt: '2026-11-08',
    status: 'approved',
    approver: '行政部·钱进',
    opinion: '同意，请同步更新营业执照副本',
    approvedAt: '2026-11-09'
  },
  {
    id: 'cr08',
    changeNo: 'CR-2026-0008',
    partnerId: 'p019',
    type: 'ecn',
    category: 'package',
    title: '出口包装规格变更',
    fieldName: '包装规格',
    oldValue: '普通纸箱',
    newValue: '免熏蒸胶合板箱',
    reason: '出口目的国检疫要求',
    impact: 'medium',
    submitter: '采购部·林川',
    submittedAt: '2026-11-07',
    status: 'approved',
    approver: '采购总监·何静',
    opinion: '同意，注意出口木质包装检疫证书',
    approvedAt: '2026-11-08'
  },
  {
    id: 'cr09',
    changeNo: 'CR-2026-0009',
    partnerId: 'p002',
    type: 'info',
    category: 'basic',
    title: '法定代表人变更',
    fieldName: '法定代表人',
    oldValue: '张伟业',
    newValue: '张承业',
    reason: '董事会换届',
    impact: 'high',
    submitter: '采购部·周敏',
    submittedAt: '2026-10-20',
    status: 'implemented',
    approver: '采购总监·何静',
    opinion: '同意，营业执照已核验',
    approvedAt: '2026-10-21',
    implementedAt: '2026-10-22',
    effectiveDate: '2026-10-22',
    implementNote: '营业执照与银行预留信息已同步'
  },
  {
    id: 'cr10',
    changeNo: 'CR-2026-0010',
    partnerId: 'p001',
    type: 'ecn',
    category: 'process',
    title: '新增自动化装配线',
    fieldName: '装配工艺',
    oldValue: '人工装配',
    newValue: '半自动装配线',
    reason: '提升产能与一致性',
    impact: 'medium',
    submitter: '采购部·周敏',
    submittedAt: '2026-10-15',
    status: 'implemented',
    approver: '技术总监·何静',
    opinion: '同意，首件检验合格后切换',
    approvedAt: '2026-10-16',
    implementedAt: '2026-10-18',
    effectiveDate: '2026-10-18',
    implementNote: '首件检验合格，已切换量产'
  },
  {
    id: 'cr11',
    changeNo: 'CR-2026-0011',
    partnerId: 'p024',
    type: 'info',
    category: 'contact',
    title: '对账联系人变更',
    fieldName: '对账联系人',
    oldValue: '赵会计',
    newValue: '钱会计',
    reason: '财务岗位轮换',
    impact: 'low',
    submitter: '渠道部·吴迪',
    submittedAt: '2026-10-25',
    status: 'implemented',
    approver: '渠道部·孙涛',
    opinion: '同意',
    approvedAt: '2026-10-26',
    implementedAt: '2026-10-26',
    effectiveDate: '2026-10-26',
    implementNote: '联系人已更新并通知财务'
  },
  {
    id: 'cr12',
    changeNo: 'CR-2026-0012',
    partnerId: 'p003',
    type: 'ecn',
    category: 'material',
    title: '润滑油供应商变更',
    fieldName: '润滑油供应商',
    oldValue: '甲方供应',
    newValue: '乙方认证供应',
    reason: '降本与供货稳定性',
    impact: 'high',
    submitter: '采购部·周敏',
    submittedAt: '2026-10-10',
    status: 'implemented',
    approver: '采购总监·何静',
    opinion: '同意，须小批量试用合格',
    approvedAt: '2026-10-11',
    implementedAt: '2026-10-20',
    effectiveDate: '2026-10-20',
    implementNote: '试用合格，已切换批量供货'
  },
  {
    id: 'cr13',
    changeNo: 'CR-2026-0013',
    partnerId: 'p007',
    type: 'info',
    category: 'qualification',
    title: '营业执照更新',
    fieldName: '营业执照有效期',
    oldValue: '2026-11-30',
    newValue: '2031-11-30',
    reason: '执照到期续期',
    impact: 'low',
    submitter: '渠道部·孙涛',
    submittedAt: '2026-11-01',
    status: 'implemented',
    approver: '渠道部·吴迪',
    opinion: '同意',
    approvedAt: '2026-11-02',
    implementedAt: '2026-11-02',
    effectiveDate: '2026-11-02',
    implementNote: '新执照副本已归档'
  },
  {
    id: 'cr14',
    changeNo: 'CR-2026-0014',
    partnerId: 'p012',
    type: 'ecn',
    category: 'drawing',
    title: '电池组结构图纸变更',
    fieldName: '图纸版本',
    oldValue: 'Rev A',
    newValue: 'Rev B',
    reason: '加强壳体防护等级',
    impact: 'medium',
    submitter: '采购部·林川',
    submittedAt: '2026-10-28',
    status: 'implemented',
    approver: '技术总监·何静',
    opinion: '同意',
    approvedAt: '2026-10-29',
    implementedAt: '2026-11-01',
    effectiveDate: '2026-11-01',
    implementNote: '图纸 Rev B 已下发产线'
  },
  // 20261115-chenweihua：驳回样本——黑名单/冻结伙伴的变更被拦截，留痕驳回原因
  {
    id: 'cr15',
    changeNo: 'CR-2026-0015',
    partnerId: 'p021',
    type: 'info',
    category: 'basic',
    title: '企业名称变更',
    fieldName: '企业名称',
    oldValue: '中原失信贸易商行',
    newValue: '中原诚信贸易有限公司',
    reason: '试图以更名规避失信记录',
    impact: 'high',
    submitter: '渠道部·吴迪',
    submittedAt: '2026-11-03',
    status: 'rejected',
    approver: '渠道部·孙涛',
    opinion: '驳回，伙伴已列入黑名单，不受理任何变更',
    approvedAt: '2026-11-04'
  },
  {
    id: 'cr16',
    changeNo: 'CR-2026-0016',
    partnerId: 'p010',
    type: 'ecn',
    category: 'material',
    title: '关键原材料替代',
    fieldName: '原材料牌号',
    oldValue: '牌号 A',
    newValue: '牌号 B',
    reason: '降低成本',
    impact: 'high',
    submitter: '渠道部·吴迪',
    submittedAt: '2026-11-06',
    status: 'rejected',
    approver: '采购总监·何静',
    opinion: '驳回，伙伴处于冻结状态，请先解冻再申请',
    approvedAt: '2026-11-07'
  },
  {
    id: 'cr17',
    changeNo: 'CR-2026-0017',
    partnerId: 'p005',
    type: 'info',
    category: 'address',
    title: '办公地址变更',
    fieldName: '办公地址',
    oldValue: '软件园 A 座',
    newValue: '软件园 C 座',
    reason: '扩租搬迁',
    impact: 'low',
    submitter: '数字部·郑楠',
    submittedAt: '2026-11-09',
    status: 'rejected',
    approver: '行政部·钱进',
    opinion: '驳回，请补充新址产权证明后再报',
    approvedAt: '2026-11-10'
  },
  {
    id: 'cr18',
    changeNo: 'CR-2026-0018',
    partnerId: 'p014',
    type: 'ecn',
    category: 'package',
    title: '食品级包材变更',
    fieldName: '包材材质',
    oldValue: '普通 PE',
    newValue: '食品级 PE',
    reason: '食品接触合规升级',
    impact: 'medium',
    submitter: '采购部·林川',
    submittedAt: '2026-11-12',
    status: 'rejected',
    approver: '质量部·何琳',
    opinion: '驳回，缺少食品接触材料合规检测报告',
    approvedAt: '2026-11-13'
  }
];

export const cdb = reactive({
  changes: changeSeed.map(c => ({ ...c }))
});

// ============================================================
// 工具
// ============================================================

let seq = 9800;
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

// ============================================================
// 派生
// ============================================================

export function changeOf(id: string): ChangeRequest | undefined {
  return cdb.changes.find(c => c.id === id);
}
export function changesOf(partnerId: string): ChangeRequest[] {
  return cdb.changes.filter(c => c.partnerId === partnerId);
}
/** 高影响待审批：最该被看见的待办（排序与专项筛选共用） */
export function isHighPending(c: ChangeRequest): boolean {
  return c.status === 'pending' && c.impact === 'high';
}
/** 价格变更只读复用价盘域，附带 SKU 信息便于展示 */
export interface PriceChangeRow extends PriceChange {
  sku: string;
  product: string;
}
export function priceChangeRows(): PriceChangeRow[] {
  return pdb.changes.map(c => {
    const p = pdb.prices.find(x => x.id === c.priceId);
    return { ...c, sku: p?.sku ?? c.priceId, product: p?.product ?? '—' };
  });
}
export { changeFieldLabel, priceChangeStatusLabel };

export function changeMetrics(): {
  total: number;
  pending: number;
  pendingHigh: number;
  toImplement: number;
  implemented: number;
  rejected: number;
  infoCount: number;
  ecnCount: number;
  approvalRate: number | null;
} {
  const list = cdb.changes;
  const reviewed = list.filter(c => c.status !== 'pending').length;
  const approvedSide = list.filter(c => c.status === 'approved' || c.status === 'implemented').length;
  return {
    total: list.length,
    pending: list.filter(c => c.status === 'pending').length,
    pendingHigh: list.filter(isHighPending).length,
    toImplement: list.filter(c => c.status === 'approved').length,
    implemented: list.filter(c => c.status === 'implemented').length,
    rejected: list.filter(c => c.status === 'rejected').length,
    infoCount: list.filter(c => c.type === 'info').length,
    ecnCount: list.filter(c => c.type === 'ecn').length,
    approvalRate: reviewed ? approvedSide / reviewed : null
  };
}

// ============================================================
// 动作：提交（校验失败点名提示，弹窗不关）
// ============================================================

export interface ChangeInput {
  partnerId: string;
  type: ChangeType;
  category: string;
  title: string;
  fieldName?: string;
  oldValue?: string;
  newValue?: string;
  reason: string;
  impact: ChangeImpact;
  submitter: string;
}
export function checkChange(input: ChangeInput): string[] {
  const errors: string[] = [];
  if (!input.partnerId) errors.push('请选择伙伴');
  if (!input.category) errors.push('请选择变更分类');
  if (!input.title.trim()) errors.push('请填写变更标题');
  if (!input.reason.trim()) errors.push('请填写变更原因');
  if (!input.submitter.trim()) errors.push('请填写提交人');
  return errors;
}
export function submitChange(input: ChangeInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const errors = checkChange(input);
  if (errors.length) {
    pushToast('warning', `变更提交被拦截：${errors.join('；')}`);
    return false;
  }
  const id = nextId('cr');
  cdb.changes.unshift({
    id,
    changeNo: `CR-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: input.partnerId,
    type: input.type,
    category: input.category,
    title: input.title.trim(),
    fieldName: input.fieldName?.trim() || undefined,
    oldValue: input.oldValue?.trim() || undefined,
    newValue: input.newValue?.trim() || undefined,
    reason: input.reason.trim(),
    impact: input.impact,
    submitter: input.submitter.trim(),
    submittedAt: today(),
    status: 'pending'
  });
  pushToast('success', `变更已提交：${partnerName(input.partnerId)} · ${input.title.trim()}，等待审批`);
  return true;
}

// ============================================================
// 动作：审批（不相容职务分离 + 意见必填）
// ============================================================

export interface ReviewInput {
  id: string;
  decision: 'approved' | 'rejected';
  approver: string;
  opinion: string;
}
export function reviewChange(input: ReviewInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = changeOf(input.id);
  if (!c || c.status !== 'pending') {
    pushToast('warning', '只有待审批的变更可以审批');
    return false;
  }
  const errors: string[] = [];
  if (!input.approver.trim()) errors.push('请填写审批人');
  else if (input.approver.trim() === c.submitter) errors.push('审批人不能与提交人相同（不相容职务分离）');
  if (!input.opinion.trim()) errors.push('请填写审批意见');
  if (errors.length) {
    pushToast('warning', `审批被拦截：${errors.join('；')}`);
    return false;
  }
  c.status = input.decision;
  c.approver = input.approver.trim();
  c.opinion = input.opinion.trim();
  c.approvedAt = today();
  pushToast(
    input.decision === 'approved' ? 'success' : 'warning',
    `变更 ${c.changeNo} ${input.decision === 'approved' ? '已批准，待实施' : '已驳回'}`
  );
  return true;
}

// ============================================================
// 动作：实施（批准后才可实施 + 生效日期与实施说明必填）
// ============================================================

export interface ImplementInput {
  id: string;
  effectiveDate: string;
  implementNote: string;
  operator: string;
}
export function implementChange(input: ImplementInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = changeOf(input.id);
  if (!c || c.status !== 'approved') {
    pushToast('warning', '只有已批准的变更可以实施');
    return false;
  }
  const errors: string[] = [];
  if (!input.effectiveDate) errors.push('请选择生效日期');
  if (!input.implementNote.trim()) errors.push('请填写实施说明');
  if (!input.operator.trim()) errors.push('请填写实施人');
  if (errors.length) {
    pushToast('warning', `实施被拦截：${errors.join('；')}`);
    return false;
  }
  c.status = 'implemented';
  c.effectiveDate = input.effectiveDate;
  c.implementNote = input.implementNote.trim();
  c.implementedAt = today();
  pushToast('success', `变更 ${c.changeNo} 已实施，生效日期 ${input.effectiveDate}`);
  return true;
}
