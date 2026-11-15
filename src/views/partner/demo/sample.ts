// 20261115-chenweihua：样品验证数据层（规格书 X1：供应商在线送检 → 采购方验收结论+报告附件 → 合格率统计关联档案与准入终审）。
// 依赖：vue、demo/store（db / pushToast）。被依赖：samples.vue、PvSample* 组件、admission 评分卡（样品结论引用）。
// 约束：验收口径只在本文件定义——验收人≠送检人（不相容职务分离）、结论必须附报告、不合格必须写原因；
//       不合格可重新送检（round+1 留痕）；合格率=合格/(合格+不合格)，只统计已出结论的记录，返回 0–1 由页面 ×100；
//       送检门禁：伙伴须有 supplier 角色且非黑名单/已退出（准入审核中的伙伴允许送检——样品验证是准入必经动作）。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

export type SampleCategory = 'material' | 'component' | 'finished' | 'package';
export type SampleStatus = 'submitted' | 'testing' | 'passed' | 'failed' | 'cancelled';

export const sampleCategoryLabel: Record<SampleCategory, string> = {
  material: '原材料',
  component: '零部件',
  finished: '成品',
  package: '包材'
};
export const sampleStatusLabel: Record<SampleStatus, string> = {
  submitted: '待验收',
  testing: '验证中',
  passed: '合格',
  failed: '不合格',
  cancelled: '已取消'
};
export const sampleStatusTagType: Record<SampleStatus, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  submitted: 'warning',
  testing: 'info',
  passed: 'success',
  failed: 'error',
  cancelled: 'default'
};

/** 待验收超期阈值（天）：送检后超过该天数仍未启动验收计入超期，页面与指标卡共用此口径 */
export const SAMPLE_PENDING_DAYS = 5;
/** 合格率展示档位阈值（进度条色调）：≥GOOD 绿 / ≥WARN 黄 / 其余红，口径单一来源 */
export const SAMPLE_RATE_GOOD = 0.9;
export const SAMPLE_RATE_WARN = 0.7;

export interface SampleCheck {
  id: string;
  sampleNo: string;
  partnerId: string;
  name: string;
  category: SampleCategory;
  spec: string;
  quantity: number;
  /** 工艺说明（送检必填：材质 / 工艺路线 / 关键参数） */
  processNote: string;
  submittedBy: string;
  submittedAt: string;
  /** 送检轮次：首次 1，不合格重新送检 +1 */
  round: number;
  /** 上一轮记录 id（重新送检时留痕） */
  prevId?: string;
  status: SampleStatus;
  inspector?: string;
  startedAt?: string;
  concludedAt?: string;
  /** 验收报告附件（演示层用文件名占位，后端接 OSS） */
  reportUrl?: string;
  failReason?: string;
  /** 验证评分 0–100（选填，供绩效取数参考） */
  score?: number;
  note?: string;
  cancelOperator?: string;
  cancelledAt?: string;
  cancelReason?: string;
}

// ============================================================
// 种子（18 条：合格 7 / 不合格 3 / 验证中 3 / 待验收 4 / 已取消 1；含 3 组重新送检轮次链）
// 日期相对 2026-11-14：sp13/sp14 待验收超 5 天 → 超期 2 条；合格率 7/10=70%
// ============================================================

const sampleSeed: SampleCheck[] = [
  {
    id: 'sp01',
    sampleNo: 'SP-2026-0001',
    partnerId: 'p001',
    name: '精密轴承钢环',
    category: 'material',
    spec: 'GCr15 / Φ120×80',
    quantity: 20,
    processNote: '真空脱气冶炼 + 等温球化退火，碳化物网状≤2 级',
    submittedBy: '供应商·王工',
    submittedAt: '2026-09-02',
    round: 1,
    status: 'passed',
    inspector: '质量部·沈严',
    startedAt: '2026-09-03',
    concludedAt: '2026-09-06',
    reportUrl: 'SP-RPT-2026-0906-轴承钢环.pdf',
    score: 96,
    note: '硬度与金相组织均达标，批次一致性良好'
  },
  {
    id: 'sp02',
    sampleNo: 'SP-2026-0002',
    partnerId: 'p002',
    name: '控制器主板',
    category: 'component',
    spec: 'PCB-CTRL-V3 / 4 层板',
    quantity: 10,
    processNote: '无铅回流焊 + AOI 全检，三防漆涂覆',
    submittedBy: '供应商·李研',
    submittedAt: '2026-09-10',
    round: 1,
    status: 'passed',
    inspector: '质量部·沈严',
    startedAt: '2026-09-11',
    concludedAt: '2026-09-14',
    reportUrl: 'SP-RPT-2026-0914-控制器主板.pdf',
    score: 91,
    note: '功能测试通过，高温老化 72h 无失效'
  },
  {
    id: 'sp03',
    sampleNo: 'SP-2026-0003',
    partnerId: 'p003',
    name: '改性塑料粒子',
    category: 'material',
    spec: 'PP+GF30 / 25kg 袋',
    quantity: 50,
    processNote: '双螺杆挤出共混，玻纤含量 30%±1%',
    submittedBy: '供应商·赵材',
    submittedAt: '2026-09-18',
    round: 1,
    status: 'passed',
    inspector: '质量部·顾检',
    startedAt: '2026-09-19',
    concludedAt: '2026-09-23',
    reportUrl: 'SP-RPT-2026-0923-改性粒子.pdf',
    score: 88,
    note: '拉伸强度与缺口冲击达标，色差在允收范围'
  },
  {
    id: 'sp04',
    sampleNo: 'SP-2026-0004',
    partnerId: 'p006',
    name: '工业防腐涂料',
    category: 'material',
    spec: '环氧富锌底漆 / 20L 桶',
    quantity: 5,
    processNote: '锌粉含量 80%，研磨细度≤40μm',
    submittedBy: '供应商·孙化',
    submittedAt: '2026-09-25',
    round: 1,
    status: 'failed',
    inspector: '质量部·顾检',
    startedAt: '2026-09-26',
    concludedAt: '2026-09-30',
    reportUrl: 'SP-RPT-2026-0930-防腐涂料.pdf',
    failReason: '粘度超出工艺窗口（实测 120s / 标准 60–90s），盐雾试验 480h 起泡',
    note: '退回整改：调整溶剂配比后重新送检'
  },
  {
    id: 'sp05',
    sampleNo: 'SP-2026-0005',
    partnerId: 'p006',
    name: '工业防腐涂料',
    category: 'material',
    spec: '环氧富锌底漆 / 20L 桶',
    quantity: 5,
    processNote: '溶剂配比整改后复送：锌粉 80%，细度≤40μm，粘度控制在 70–85s',
    submittedBy: '供应商·孙化',
    submittedAt: '2026-10-08',
    round: 2,
    prevId: 'sp04',
    status: 'passed',
    inspector: '质量部·顾检',
    startedAt: '2026-10-09',
    concludedAt: '2026-10-12',
    reportUrl: 'SP-RPT-2026-1012-防腐涂料复验.pdf',
    score: 85,
    note: '整改有效，粘度与盐雾试验均达标'
  },
  {
    id: 'sp06',
    sampleNo: 'SP-2026-0006',
    partnerId: 'p011',
    name: '细胞培养基原料',
    category: 'material',
    spec: 'DMEM 干粉 / 10kg 桶',
    quantity: 3,
    processNote: '低温喷雾干燥，内毒素≤0.25EU/mL',
    submittedBy: '供应商·周生',
    submittedAt: '2026-10-05',
    round: 1,
    status: 'passed',
    inspector: '质量部·沈严',
    startedAt: '2026-10-06',
    concludedAt: '2026-10-09',
    reportUrl: 'SP-RPT-2026-1009-培养基.pdf',
    score: 93,
    note: '无菌与内毒素检测合格，细胞生长曲线达标'
  },
  {
    id: 'sp07',
    sampleNo: 'SP-2026-0007',
    partnerId: 'p012',
    name: '动力电池模组',
    category: 'finished',
    spec: 'NCM-72V100Ah',
    quantity: 2,
    processNote: '激光焊接 + 全检 EOL，循环寿命≥2000 次',
    submittedBy: '供应商·吴能',
    submittedAt: '2026-10-12',
    round: 1,
    status: 'passed',
    inspector: '质量部·沈严',
    startedAt: '2026-10-13',
    concludedAt: '2026-10-17',
    reportUrl: 'SP-RPT-2026-1017-电池模组.pdf',
    score: 90,
    note: '容量与倍率性能达标，针刺试验不起火'
  },
  {
    id: 'sp08',
    sampleNo: 'SP-2026-0008',
    partnerId: 'p013',
    name: '陶瓷刹车片',
    category: 'finished',
    spec: 'NAO 配方 / 前轮套装',
    quantity: 8,
    processNote: '热压成型 + 650℃ 烧蚀，摩擦系数 0.38–0.45',
    submittedBy: '供应商·郑汽',
    submittedAt: '2026-10-15',
    round: 1,
    status: 'failed',
    inspector: '质量部·顾检',
    startedAt: '2026-10-16',
    concludedAt: '2026-10-20',
    reportUrl: 'SP-RPT-2026-1020-刹车片.pdf',
    failReason: '高温段摩擦系数衰减至 0.31（标准≥0.35），台架异响',
    note: '要求调整配方后复送'
  },
  {
    id: 'sp09',
    sampleNo: 'SP-2026-0009',
    partnerId: 'p013',
    name: '陶瓷刹车片',
    category: 'finished',
    spec: 'NAO 配方 / 前轮套装',
    quantity: 8,
    processNote: '配方整改复送：增粘树脂比例上调，烧蚀温度 680℃',
    submittedBy: '供应商·郑汽',
    submittedAt: '2026-11-02',
    round: 2,
    prevId: 'sp08',
    status: 'testing',
    inspector: '质量部·沈严',
    startedAt: '2026-11-04',
    note: '台架试验进行中，预计 11-18 出结论'
  },
  {
    id: 'sp10',
    sampleNo: 'SP-2026-0010',
    partnerId: 'p014',
    name: '食品级包装膜',
    category: 'package',
    spec: 'PE/PA 共挤膜 / 0.08mm',
    quantity: 100,
    processNote: '七层共挤 + 电晕处理，符合 GB 4806.7',
    submittedBy: '供应商·冯包',
    submittedAt: '2026-10-20',
    round: 1,
    status: 'passed',
    inspector: '质量部·顾检',
    startedAt: '2026-10-21',
    concludedAt: '2026-10-24',
    reportUrl: 'SP-RPT-2026-1024-包装膜.pdf',
    score: 87,
    note: '迁移量检测合格，热封强度达标'
  },
  {
    id: 'sp11',
    sampleNo: 'SP-2026-0011',
    partnerId: 'p015',
    name: '伺服电机',
    category: 'component',
    spec: '750W / 220V / 带抱闸',
    quantity: 4,
    processNote: '动平衡 G2.5 级，编码器 23 位绝对值',
    submittedBy: '供应商·陈智',
    submittedAt: '2026-11-06',
    round: 1,
    status: 'testing',
    inspector: '质量部·沈严',
    startedAt: '2026-11-08',
    note: '温升与噪声测试进行中'
  },
  {
    id: 'sp12',
    sampleNo: 'SP-2026-0012',
    partnerId: 'p019',
    name: '重型瓦楞纸箱',
    category: 'package',
    spec: '七层 BC 楞 / 600×400×400',
    quantity: 30,
    processNote: '高强瓦楞纸 + 防潮涂层，边压≥9000N/m',
    submittedBy: '供应商·卫纸',
    submittedAt: '2026-10-25',
    round: 1,
    status: 'failed',
    inspector: '质量部·顾检',
    startedAt: '2026-10-26',
    concludedAt: '2026-10-29',
    reportUrl: 'SP-RPT-2026-1029-瓦楞纸箱.pdf',
    failReason: '耐破强度 1250kPa（标准≥1400kPa），堆码 72h 变形超限',
    note: '要求更换原纸克重后复送'
  },
  {
    id: 'sp13',
    sampleNo: 'SP-2026-0013',
    partnerId: 'p019',
    name: '重型瓦楞纸箱',
    category: 'package',
    spec: '七层 BC 楞 / 600×400×400',
    quantity: 30,
    processNote: '原纸克重上调复送：面纸 250g→300g，边压目标≥9500N/m',
    submittedBy: '供应商·卫纸',
    submittedAt: '2026-11-05',
    round: 2,
    prevId: 'sp12',
    status: 'submitted'
  },
  {
    id: 'sp14',
    sampleNo: 'SP-2026-0014',
    partnerId: 'p020',
    name: '出口免熏蒸木箱',
    category: 'package',
    spec: '胶合板 / 1200×1000×800',
    quantity: 6,
    processNote: 'ISPM15 热处理标识，含水率≤18%',
    submittedBy: '供应商·蒋贸',
    submittedAt: '2026-11-06',
    round: 1,
    status: 'submitted'
  },
  {
    id: 'sp15',
    sampleNo: 'SP-2026-0015',
    partnerId: 'p001',
    name: '高精度斜齿轮',
    category: 'finished',
    spec: '20CrMnTi / m2.5 z48',
    quantity: 12,
    processNote: '渗碳淬火 + 磨齿，精度等级 GB/T 10095 6 级',
    submittedBy: '供应商·王工',
    submittedAt: '2026-11-12',
    round: 1,
    status: 'submitted'
  },
  {
    id: 'sp16',
    sampleNo: 'SP-2026-0016',
    partnerId: 'p002',
    name: '温湿度传感器模组',
    category: 'component',
    spec: 'SHT40 / I2C 接口',
    quantity: 15,
    processNote: '回流焊 + 校准老化，精度 ±0.2℃ / ±2%RH',
    submittedBy: '供应商·李研',
    submittedAt: '2026-11-13',
    round: 1,
    status: 'submitted'
  },
  {
    id: 'sp17',
    sampleNo: 'SP-2026-0017',
    partnerId: 'p003',
    name: '阻燃母粒',
    category: 'material',
    spec: '无卤阻燃 / UL94 V-0',
    quantity: 25,
    processNote: '磷氮系阻燃体系，添加量 25% 达 V-0',
    submittedBy: '供应商·赵材',
    submittedAt: '2026-11-09',
    round: 1,
    status: 'testing',
    inspector: '质量部·顾检',
    startedAt: '2026-11-11',
    note: '垂直燃烧与烟密度测试中'
  },
  {
    id: 'sp18',
    sampleNo: 'SP-2026-0018',
    partnerId: 'p015',
    name: '减速机壳体',
    category: 'finished',
    spec: 'HT250 铸铁 / 行星架',
    quantity: 3,
    processNote: '树脂砂铸造 + 时效处理',
    submittedBy: '供应商·陈智',
    submittedAt: '2026-10-28',
    round: 1,
    status: 'cancelled',
    cancelOperator: '采购部·林川',
    cancelledAt: '2026-10-30',
    cancelReason: '产品线停产，该物料不再采购'
  }
];

export const sdb = reactive({
  samples: sampleSeed.map(s => ({ ...s }))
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
export function sampleOf(id: string): SampleCheck | undefined {
  return sdb.samples.find(s => s.id === id);
}

/** 送检资格：有 supplier 角色且非黑名单/已退出；准入审核中允许送检（样品验证是准入必经动作） */
export function canSubmitSample(partnerId: string): boolean {
  const p = db.partners.find(x => x.id === partnerId);
  if (!p) return false;
  if (p.status === 'blacklisted' || p.status === 'exited') return false;
  return p.roles.some(r => r.type === 'supplier');
}

/** 待验收是否超期（送检后超过 SAMPLE_PENDING_DAYS 天仍未启动验收） */
export function isPendingOverdue(s: SampleCheck): boolean {
  return s.status === 'submitted' && daysBetween(s.submittedAt, today()) > SAMPLE_PENDING_DAYS;
}

// ============================================================
// 动作：送检（含不合格重新送检 round+1）
// ============================================================

export interface SampleInput {
  partnerId: string;
  name: string;
  category: SampleCategory;
  spec: string;
  quantity: number;
  processNote: string;
  submittedBy: string;
  /** 重新送检时传上一轮记录 id */
  prevId?: string;
}
export function submitSample(input: SampleInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const errors: string[] = [];
  if (!input.partnerId) errors.push('请选择送检伙伴');
  else if (!canSubmitSample(input.partnerId)) errors.push('该伙伴无供应商角色或已被黑名单/退出，不可送检');
  if (!input.name.trim()) errors.push('请填写样品名称');
  if (!input.spec.trim()) errors.push('请填写规格型号');
  if (!input.quantity || input.quantity < 1) errors.push('送检数量须≥1');
  if (!input.processNote.trim()) errors.push('请填写工艺说明');
  if (!input.submittedBy.trim()) errors.push('请填写送检人');
  let round = 1;
  if (input.prevId) {
    const prev = sampleOf(input.prevId);
    if (!prev) errors.push('上一轮送检记录不存在');
    else if (prev.status !== 'failed') errors.push('仅不合格记录可重新送检');
    else if (prev.partnerId !== input.partnerId) errors.push('重新送检须与原记录同一伙伴');
    else round = prev.round + 1;
  }
  if (errors.length) {
    pushToast('warning', `送检被拦截：${errors.join('；')}`);
    return false;
  }
  const rec: SampleCheck = {
    id: nextId('sp'),
    sampleNo: `SP-2026-${String(seq).padStart(4, '0')}`,
    partnerId: input.partnerId,
    name: input.name.trim(),
    category: input.category,
    spec: input.spec.trim(),
    quantity: input.quantity,
    processNote: input.processNote.trim(),
    submittedBy: input.submittedBy.trim(),
    submittedAt: today(),
    round,
    prevId: input.prevId,
    status: 'submitted'
  };
  sdb.samples.unshift(rec);
  pushToast(
    'success',
    round > 1
      ? `重新送检已登记：${rec.name}（第 ${round} 轮），等待采购方验收`
      : `送检已登记：${rec.name}，等待采购方验收`
  );
  return true;
}

// ============================================================
// 动作：启动验收（验收人≠送检人）
// ============================================================

export function startTesting(input: { id: string; inspector: string }): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = sampleOf(input.id);
  if (!s) return false;
  const errors: string[] = [];
  if (s.status !== 'submitted') errors.push('仅待验收记录可启动验收');
  if (!input.inspector.trim()) errors.push('请填写验收人');
  else if (input.inspector.trim() === s.submittedBy) errors.push('验收人不能与送检人相同（不相容职务分离）');
  if (errors.length) {
    pushToast('warning', `启动验收被拦截：${errors.join('；')}`);
    return false;
  }
  s.status = 'testing';
  s.inspector = input.inspector.trim();
  s.startedAt = today();
  pushToast('success', `样品 ${s.sampleNo} 已进入验证：${s.name}`);
  return true;
}

// ============================================================
// 动作：出具结论（报告附件必填；不合格原因必填）
// ============================================================

export interface ConcludeInput {
  id: string;
  inspector: string;
  pass: boolean;
  reportUrl: string;
  failReason?: string;
  score?: number | null;
  note?: string;
}
function concludeErrors(s: SampleCheck, input: ConcludeInput): string[] {
  const errors: string[] = [];
  if (s.status !== 'testing') errors.push('仅验证中记录可出具结论');
  if (!input.inspector.trim()) errors.push('请填写验收人');
  else if (input.inspector.trim() === s.submittedBy) errors.push('验收人不能与送检人相同（不相容职务分离）');
  if (!input.reportUrl.trim()) errors.push('请上传验收报告附件');
  if (!input.pass && !input.failReason?.trim()) errors.push('不合格必须填写原因');
  if (input.score !== null && input.score !== undefined && (input.score < 0 || input.score > 100))
    errors.push('评分须在 0–100 之间');
  return errors;
}
export function concludeSample(input: ConcludeInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = sampleOf(input.id);
  if (!s) return false;
  const errors = concludeErrors(s, input);
  if (errors.length) {
    pushToast('warning', `验收结论被拦截：${errors.join('；')}`);
    return false;
  }
  s.status = input.pass ? 'passed' : 'failed';
  s.inspector = input.inspector.trim();
  s.concludedAt = today();
  s.reportUrl = input.reportUrl.trim();
  s.failReason = input.pass ? undefined : input.failReason?.trim();
  s.score = input.score ?? undefined;
  s.note = input.note?.trim() || undefined;
  pushToast(
    input.pass ? 'success' : 'error',
    input.pass
      ? `样品 ${s.sampleNo} 验收合格：${s.name}`
      : `样品 ${s.sampleNo} 验收不合格：${s.failReason}（可重新送检）`
  );
  return true;
}

// ============================================================
// 动作：取消送检（仅待验收/验证中；操作人+原因必填）
// ============================================================

export function cancelSample(input: { id: string; operator: string; reason: string }): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = sampleOf(input.id);
  if (!s) return false;
  const errors: string[] = [];
  if (s.status !== 'submitted' && s.status !== 'testing') errors.push('仅待验收/验证中记录可取消');
  if (!input.operator.trim()) errors.push('请填写操作人');
  if (!input.reason.trim()) errors.push('请填写取消原因');
  if (errors.length) {
    pushToast('warning', `取消被拦截：${errors.join('；')}`);
    return false;
  }
  s.status = 'cancelled';
  s.cancelOperator = input.operator.trim();
  s.cancelledAt = today();
  s.cancelReason = input.reason.trim();
  pushToast('success', `送检 ${s.sampleNo} 已取消：${s.cancelReason}`);
  return true;
}

// ============================================================
// 派生：查询 / 排序 / 统计（合格率 0–1，页面 ×100）
// ============================================================

export function samplesOf(partnerId: string): SampleCheck[] {
  return sdb.samples
    .filter(s => s.partnerId === partnerId)
    .slice()
    .sort(compareSamples);
}

/** 伙伴最新一轮送检（轮次最大，其次送检日期最新）——准入终审引用 */
export function latestSampleOf(partnerId: string): SampleCheck | undefined {
  return samplesOf(partnerId).sort((a, b) => b.round - a.round || b.submittedAt.localeCompare(a.submittedAt))[0];
}

const statusOrder: Record<SampleStatus, number> = {
  submitted: 0,
  testing: 1,
  failed: 2,
  passed: 3,
  cancelled: 4
};
export function compareSamples(a: SampleCheck, b: SampleCheck): number {
  return statusOrder[a.status] - statusOrder[b.status] || b.submittedAt.localeCompare(a.submittedAt);
}

export interface PartnerSampleStats {
  total: number;
  concluded: number;
  passed: number;
  failed: number;
  /** 合格率=合格/(合格+不合格)，0–1；无已出结论记录为 null */
  passRate: number | null;
  avgScore: number | null;
  latest?: SampleCheck;
}
/** 伙伴样品合格率统计——供档案 / 准入评分卡 / 绩效取数引用（口径单一来源） */
export function partnerSampleStats(partnerId: string): PartnerSampleStats {
  const list = sdb.samples.filter(s => s.partnerId === partnerId);
  const passed = list.filter(s => s.status === 'passed').length;
  const failed = list.filter(s => s.status === 'failed').length;
  const concluded = passed + failed;
  const scored = list.filter(s => s.score !== undefined);
  return {
    total: list.length,
    concluded,
    passed,
    failed,
    passRate: concluded ? passed / concluded : null,
    avgScore: scored.length ? scored.reduce((sum, s) => sum + (s.score ?? 0), 0) / scored.length : null,
    latest: latestSampleOf(partnerId)
  };
}

export interface SampleMetrics {
  total: number;
  pending: number;
  testing: number;
  passed: number;
  failed: number;
  cancelled: number;
  passRate: number | null;
  pendingOverdue: number;
}
export function sampleMetrics(): SampleMetrics {
  const list = sdb.samples;
  const passed = list.filter(s => s.status === 'passed').length;
  const failed = list.filter(s => s.status === 'failed').length;
  const concluded = passed + failed;
  return {
    total: list.length,
    pending: list.filter(s => s.status === 'submitted').length,
    testing: list.filter(s => s.status === 'testing').length,
    passed,
    failed,
    cancelled: list.filter(s => s.status === 'cancelled').length,
    passRate: concluded ? passed / concluded : null,
    pendingOverdue: list.filter(isPendingOverdue).length
  };
}

/** 有样品记录的伙伴列表（合格率面板用，按合格率升序——差的在前） */
export function samplePartnerRank(): { partnerId: string; stats: PartnerSampleStats }[] {
  const ids = [...new Set(sdb.samples.map(s => s.partnerId))];
  return ids
    .map(partnerId => ({ partnerId, stats: partnerSampleStats(partnerId) }))
    .sort((a, b) => (a.stats.passRate ?? 1) - (b.stats.passRate ?? 1) || b.stats.total - a.stats.total);
}
