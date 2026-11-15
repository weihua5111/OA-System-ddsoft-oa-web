// 20261114-chenweihua：服务工单数据层（工单分类优先级 + SLA 计时超时 + 处理流转 + 满意度回访 + 知识库引用）。
// 依赖：vue、demo/store（db / pushToast）。被依赖：tickets.vue、PvTicket* 组件。
// 约束：SLA 阈值只在本文件定义；工单时间戳精确到分钟（YYYY-MM-DD HH:mm），因为 SLA 以小时计，日期粒度无法判定超时；
//       写操作只走动作函数，校验失败 pushToast 点名原因；低分回访必须写原因，历史超时留痕不抹除。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

export type TicketCategory = 'quality' | 'delivery' | 'tech' | 'finance' | 'policy' | 'complaint';
export type TicketPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TicketStatus = 'open' | 'processing' | 'pending' | 'resolved' | 'closed';

export const ticketCategoryLabel: Record<TicketCategory, string> = {
  quality: '质量问题',
  delivery: '交付物流',
  tech: '技术支持',
  finance: '财务对账',
  policy: '政策咨询',
  complaint: '投诉建议'
};
export const ticketPriorityLabel: Record<TicketPriority, string> = {
  urgent: '紧急',
  high: '高',
  medium: '中',
  low: '低'
};
export const ticketStatusLabel: Record<TicketStatus, string> = {
  open: '待受理',
  processing: '处理中',
  pending: '待伙伴反馈',
  resolved: '已解决',
  closed: '已关闭'
};
export const ticketStatusTagType: Record<TicketStatus, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  open: 'warning',
  processing: 'info',
  pending: 'default',
  resolved: 'success',
  closed: 'default'
};
export const ticketPriorityTagType: Record<TicketPriority, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  urgent: 'error',
  high: 'warning',
  medium: 'info',
  low: 'default'
};

// ============================================================
// SLA 口径（唯一来源）：响应时限 = 受理动作，解决时限 = 给出解决方案
// ============================================================

export const SLA_RESPONSE_HOURS: Record<TicketPriority, number> = { urgent: 2, high: 8, medium: 24, low: 48 };
export const SLA_RESOLVE_HOURS: Record<TicketPriority, number> = { urgent: 24, high: 72, medium: 168, low: 336 };
/** 满意度目标（5 分制）：低于目标值的回访要进入改进清单 */
export const SATISFACTION_TARGET = 4.5;
/** 低分阈值：≤ 该分必须填写回访原因，否则无法提交评价 */
export const LOW_SCORE_MAX = 3;
/** 高频知识阈值：被引用 ≥ 该次数的条目应优先复核维护（引用关系来自工单真实引用） */
export const KB_HOT_USAGE = 3;

export interface TicketSatisfaction {
  score: number;
  comment: string;
  at: string;
}

export interface Ticket {
  id: string;
  ticketNo: string;
  partnerId: string;
  category: TicketCategory;
  priority: TicketPriority;
  title: string;
  desc: string;
  status: TicketStatus;
  createdAt: string;
  assignee?: string;
  respondedAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  resolution?: string;
  reopenNote?: string;
  kbIds: string[];
  satisfaction?: TicketSatisfaction;
}

export interface KnowledgeArticle {
  id: string;
  code: string;
  title: string;
  category: TicketCategory;
  summary: string;
  updatedAt: string;
}

// ============================================================
// 种子（20 工单 + 8 知识条目；活跃工单相对当前时刻播种，保证 SLA 状态可复现）
// ============================================================

function fmtTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function hoursAgo(h: number): string {
  return fmtTime(new Date(Date.now() - h * 3600000));
}

export const ticketSeed: Ticket[] = [
  // 20261114-chenweihua：紧急待受理超响应时限——巡检必须点名，受理动作可闭环
  {
    id: 'tk01',
    ticketNo: 'TK-2026-0001',
    partnerId: 'p007',
    category: 'quality',
    priority: 'urgent',
    title: '伺服电机 750W 批次异响',
    desc: 'PO-2026-0001 批次中 3 台伺服电机运行异响，疑似轴承装配问题，请求紧急技术支持与换货。',
    status: 'open',
    createdAt: hoursAgo(5),
    kbIds: ['kb01']
  },
  {
    id: 'tk02',
    ticketNo: 'TK-2026-0002',
    partnerId: 'p008',
    category: 'delivery',
    priority: 'high',
    title: '发货单号缺失无法跟踪',
    desc: 'PO-2026-0009 对应出库单已发运但门户未回写物流单号，请补录。',
    status: 'processing',
    createdAt: hoursAgo(30),
    assignee: '物流支持·秦岚',
    respondedAt: hoursAgo(26),
    kbIds: ['kb02']
  },
  {
    id: 'tk03',
    ticketNo: 'TK-2026-0003',
    partnerId: 'p024',
    category: 'tech',
    priority: 'medium',
    title: '数控系统五轴参数配置咨询',
    desc: 'SB-CNC5 在客户现场出现轴跟随误差，需要平台协助核对增益参数。',
    status: 'pending',
    createdAt: hoursAgo(100),
    assignee: '技术支持·陆舟',
    respondedAt: hoursAgo(90),
    kbIds: ['kb03']
  },
  // 20261114-chenweihua：高优先级待受理超响应时限（8h）样本
  {
    id: 'tk04',
    ticketNo: 'TK-2026-0004',
    partnerId: 'p001',
    category: 'finance',
    priority: 'high',
    title: 'Q3 返利计提金额异议',
    desc: '华鼎精密 Q3 阶梯返利计提与自算结果差 0.8 万，请求核对计提基数与档位。',
    status: 'open',
    createdAt: hoursAgo(12),
    kbIds: ['kb04']
  },
  {
    id: 'tk05',
    ticketNo: 'TK-2026-0005',
    partnerId: 'p007',
    category: 'policy',
    priority: 'low',
    title: 'Q4 促销价与授权价叠加规则',
    desc: '咨询 DQ-750W 促销期内授权经销商能否叠加授权价，以及开票口径。',
    status: 'processing',
    createdAt: hoursAgo(20),
    assignee: '渠道运营·宋佳',
    respondedAt: hoursAgo(10),
    kbIds: ['kb05']
  },
  // 20261114-chenweihua：紧急工单超解决时限（24h）样本——已受理但解决超时，历史留痕
  {
    id: 'tk06',
    ticketNo: 'TK-2026-0006',
    partnerId: 'p013',
    category: 'quality',
    priority: 'urgent',
    title: '润滑油 46# 批次粘度不达标',
    desc: '抽检发现 HG-46 两个批次 40℃ 运动粘度偏低，涉及在途订单，请求冻结与补发。',
    status: 'processing',
    createdAt: hoursAgo(30),
    assignee: '质量工程师·何琳',
    respondedAt: hoursAgo(29),
    kbIds: ['kb01', 'kb06']
  },
  {
    id: 'tk07',
    ticketNo: 'TK-2026-0007',
    partnerId: 'p002',
    category: 'delivery',
    priority: 'medium',
    title: '交期延误申请改期',
    desc: '蓝鲸电子请求将一批轴承组件交期延后 5 天，已协调物流改期。',
    status: 'resolved',
    createdAt: hoursAgo(200),
    assignee: '物流支持·秦岚',
    respondedAt: hoursAgo(190),
    resolvedAt: hoursAgo(150),
    resolution: '与承运商确认改期至 5 天后，已同步订单交期并通知伙伴。',
    kbIds: ['kb02']
  },
  {
    id: 'tk08',
    ticketNo: 'TK-2026-0008',
    partnerId: 'p003',
    category: 'tech',
    priority: 'high',
    title: '变频器 5.5kW 过载报警',
    desc: 'DQ-BP55 现场频繁过载报警，经排查为负载参数设置不当。',
    status: 'resolved',
    createdAt: hoursAgo(100),
    assignee: '技术支持·陆舟',
    respondedAt: hoursAgo(96),
    resolvedAt: hoursAgo(60),
    resolution: '指导伙伴按 KB-003 重设电机铭牌参数与载波频率，现场验证报警消除。',
    kbIds: ['kb03'],
    satisfaction: { score: 5, comment: '响应很快，参数表一目了然。', at: hoursAgo(50) }
  },
  // 20261114-chenweihua：紧急投诉历史解决超时 + 低分回访样本——超时与低分都要留痕可查
  {
    id: 'tk09',
    ticketNo: 'TK-2026-0009',
    partnerId: 'p004',
    category: 'complaint',
    priority: 'urgent',
    title: '投诉：促销承诺未兑现',
    desc: '中远联合投诉促销期下单未享受承诺折扣，要求补差并说明原因。',
    status: 'closed',
    createdAt: hoursAgo(400),
    assignee: '渠道运营·宋佳',
    respondedAt: hoursAgo(396),
    resolvedAt: hoursAgo(380),
    closedAt: hoursAgo(360),
    resolution: '核实为下单时促销未生效，已按差额补开红字发票并补偿运费。',
    kbIds: ['kb05'],
    satisfaction: { score: 2, comment: '处理周期太长，期间多次催促才推进。', at: hoursAgo(355) }
  },
  {
    id: 'tk10',
    ticketNo: 'TK-2026-0010',
    partnerId: 'p005',
    category: 'finance',
    priority: 'medium',
    title: '对账单退货金额口径咨询',
    desc: '云启信息询问退货计入当月 POS 的口径与红字发票流程。',
    status: 'closed',
    createdAt: hoursAgo(500),
    assignee: '财务共享·周敏',
    respondedAt: hoursAgo(480),
    resolvedAt: hoursAgo(420),
    closedAt: hoursAgo(400),
    resolution: '已按 KB-004 说明退货计入退货发生当月，红字发票随下期对账单一并开具。',
    kbIds: ['kb04'],
    satisfaction: { score: 4, comment: '解释清楚，希望附示例单据。', at: hoursAgo(390) }
  },
  {
    id: 'tk11',
    ticketNo: 'TK-2026-0011',
    partnerId: 'p006',
    category: 'policy',
    priority: 'low',
    title: '授权续期材料清单',
    desc: '东方宏业咨询经销商授权续期需要提交的材料与时间窗口。',
    status: 'open',
    createdAt: hoursAgo(10),
    kbIds: ['kb07']
  },
  // 20261114-chenweihua：待伙伴反馈但已超解决时限——反馈等待不能成为超时借口
  {
    id: 'tk12',
    ticketNo: 'TK-2026-0012',
    partnerId: 'p009',
    category: 'quality',
    priority: 'high',
    title: '包装纸箱抗压强度不足',
    desc: '北辰代理反馈 BC-5L 堆码变形，已要求伙伴提供堆码层数与仓储照片。',
    status: 'pending',
    createdAt: hoursAgo(80),
    assignee: '质量工程师·何琳',
    respondedAt: hoursAgo(76),
    kbIds: ['kb06']
  },
  {
    id: 'tk13',
    ticketNo: 'TK-2026-0013',
    partnerId: 'p011',
    category: 'delivery',
    priority: 'medium',
    title: '分批发货请求',
    desc: '瑞泽生物请求将一笔订单拆成两批发运以缓解仓容。',
    status: 'processing',
    createdAt: hoursAgo(50),
    assignee: '物流支持·秦岚',
    respondedAt: hoursAgo(40),
    kbIds: ['kb02']
  },
  {
    id: 'tk14',
    ticketNo: 'TK-2026-0014',
    partnerId: 'p012',
    category: 'tech',
    priority: 'low',
    title: '触摸屏 10 寸固件升级指引',
    desc: '晶科新能源咨询 DZ-TP10 固件升级步骤与回退方法。',
    status: 'resolved',
    createdAt: hoursAgo(300),
    assignee: '技术支持·陆舟',
    respondedAt: hoursAgo(280),
    resolvedAt: hoursAgo(250),
    resolution: '已发送升级包与操作指引，伙伴确认升级成功。',
    kbIds: ['kb03']
  },
  {
    id: 'tk15',
    ticketNo: 'TK-2026-0015',
    partnerId: 'p014',
    category: 'complaint',
    priority: 'high',
    title: '投诉：对账差异处理不及时',
    desc: '味源食品投诉一笔三单匹配差异挂账两周未处理。',
    status: 'closed',
    createdAt: hoursAgo(600),
    assignee: '财务共享·周敏',
    respondedAt: hoursAgo(590),
    resolvedAt: hoursAgo(540),
    closedAt: hoursAgo(520),
    resolution: '差异为税率录入错误，已退票重开并完成付款，向伙伴致歉并承诺差异 5 个工作日内闭环。',
    kbIds: ['kb04'],
    satisfaction: { score: 3, comment: '最终解决了，但挂账时间偏长。', at: hoursAgo(510) }
  },
  {
    id: 'tk16',
    ticketNo: 'TK-2026-0016',
    partnerId: 'p015',
    category: 'finance',
    priority: 'urgent',
    title: '付款抵扣顺序异常',
    desc: '天工智能反馈 MDF 抵扣未按约定顺序执行，请求紧急核对。',
    status: 'resolved',
    createdAt: hoursAgo(50),
    assignee: '财务共享·周敏',
    respondedAt: hoursAgo(49),
    resolvedAt: hoursAgo(20),
    resolution: '核实为计提确认时点晚于付款批次，已调整抵扣顺序并在下期付款中补抵。',
    kbIds: ['kb04', 'kb08'],
    satisfaction: { score: 5, comment: '紧急工单处理得很及时。', at: hoursAgo(15) }
  },
  // 20261114-chenweihua：中优先级待受理超响应时限（24h）样本
  {
    id: 'tk17',
    ticketNo: 'TK-2026-0017',
    partnerId: 'p016',
    category: 'policy',
    priority: 'medium',
    title: 'SPIF 单笔激励上限口径',
    desc: '捷顺供应链咨询 SPIF 单笔上限与阶梯返利能否同时享受。',
    status: 'open',
    createdAt: hoursAgo(30),
    kbIds: ['kb08']
  },
  {
    id: 'tk18',
    ticketNo: 'TK-2026-0018',
    partnerId: 'p017',
    category: 'quality',
    priority: 'medium',
    title: '密封圈材质证明索取',
    desc: '数智云图索取 JX-MFQ 丁腈密封圈材质证明用于客户审核。',
    status: 'closed',
    createdAt: hoursAgo(700),
    assignee: '质量工程师·何琳',
    respondedAt: hoursAgo(690),
    resolvedAt: hoursAgo(650),
    closedAt: hoursAgo(640),
    resolution: '已提供材质证明与 RoHS 报告，伙伴客户审核通过。',
    kbIds: ['kb06'],
    satisfaction: { score: 5, comment: '资料齐全，一次通过。', at: hoursAgo(630) }
  },
  // 20261114-chenweihua：高优先级处理中超解决时限（72h）样本
  {
    id: 'tk19',
    ticketNo: 'TK-2026-0019',
    partnerId: 'p018',
    category: 'delivery',
    priority: 'high',
    title: '跨境订单清关卡滞',
    desc: '华信建设跨境订单在口岸清关滞留，请求协助补充原产地资料。',
    status: 'processing',
    createdAt: hoursAgo(90),
    assignee: '物流支持·秦岚',
    respondedAt: hoursAgo(85),
    kbIds: ['kb02']
  },
  // 20261114-chenweihua：解决时限临界样本（168h 边界，刚超时）——验证边界判定
  {
    id: 'tk20',
    ticketNo: 'TK-2026-0020',
    partnerId: 'p019',
    category: 'tech',
    priority: 'medium',
    title: '工业相机标定失败',
    desc: '盛达包装 DZ-CAM5 标定反复失败，等待伙伴回传标定板照片。',
    status: 'pending',
    createdAt: hoursAgo(170),
    assignee: '技术支持·陆舟',
    respondedAt: hoursAgo(165),
    kbIds: ['kb03']
  }
];

export const knowledgeSeed: KnowledgeArticle[] = [
  {
    id: 'kb01',
    code: 'KB-001',
    title: '旋转部件异响排查与换货流程',
    category: 'quality',
    summary: '伺服电机 / 轴承异响的三步排查法（安装同轴度→润滑→轴承游隙），确认批次问题后 48h 内启动换货。',
    updatedAt: '2026-10-12'
  },
  {
    id: 'kb02',
    code: 'KB-002',
    title: '物流单号补录与改期操作指引',
    category: 'delivery',
    summary: '发货后 24h 内必须回写物流单号；改期需同步订单交期并通知伙伴，跨境件另附清关资料清单。',
    updatedAt: '2026-10-20'
  },
  {
    id: 'kb03',
    code: 'KB-003',
    title: '驱动与控制系统参数速查',
    category: 'tech',
    summary: '变频器过载报警、数控轴跟随误差、触摸屏固件升级、相机标定的标准参数与回退步骤。',
    updatedAt: '2026-11-02'
  },
  {
    id: 'kb04',
    code: 'KB-004',
    title: '对账差异与红字发票处理',
    category: 'finance',
    summary: '三单匹配差异三路径（补票/退票/挂账），退货计入发生当月，红字发票随下期对账单开具。',
    updatedAt: '2026-10-28'
  },
  {
    id: 'kb05',
    code: 'KB-005',
    title: '促销价与授权价叠加规则',
    category: 'policy',
    summary: '促销期内取促销价；授权经销商可叠加授权价但不得低于价盘下限，开票按实际成交价。',
    updatedAt: '2026-11-08'
  },
  {
    id: 'kb06',
    code: 'KB-006',
    title: '包材与化工件质量判定标准',
    category: 'quality',
    summary: '纸箱抗压 / 润滑油粘度 / 密封圈材质的抽检标准与不合格批次冻结、补发流程。',
    updatedAt: '2026-09-30'
  },
  {
    id: 'kb07',
    code: 'KB-007',
    title: '经销商授权续期材料清单',
    category: 'policy',
    summary: '续期需营业执照、上年度销售达成、合规承诺函；窗口为到期前 60 天，逾期授权自动失效。',
    updatedAt: '2026-10-15'
  },
  {
    id: 'kb08',
    code: 'KB-008',
    title: '激励计提与兑付顺序 FAQ',
    category: 'finance',
    summary: '阶梯返利 / MDF / SPIF 的计提基数、单笔上限、抵扣顺序与现金兑付条件常见问题。',
    updatedAt: '2026-11-05'
  }
];

// ============================================================
// 状态
// ============================================================

export const svdb = reactive({
  // 20261115-chenweihua：显式标注 map<Ticket>，否则推导出的元素类型会把 satisfaction 定成必填字段，
  // 导致新建工单时（还没有满意度）unshift 报类型错。
  tickets: ticketSeed.map<Ticket>(t => ({
    ...t,
    kbIds: [...t.kbIds],
    satisfaction: t.satisfaction ? { ...t.satisfaction } : undefined
  })),
  knowledge: knowledgeSeed.map(k => ({ ...k }))
});

export function resetService(): void {
  svdb.tickets = ticketSeed.map(t => ({
    ...t,
    kbIds: [...t.kbIds],
    satisfaction: t.satisfaction ? { ...t.satisfaction } : undefined
  }));
  svdb.knowledge = knowledgeSeed.map(k => ({ ...k }));
}

// ============================================================
// 派生口径（阈值与判定只在这里）
// ============================================================

let seq = 9600;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}
function now(): string {
  return fmtTime(new Date());
}
function parseTime(s: string): number {
  return new Date(s.replace(' ', 'T')).getTime();
}
function addHours(s: string, h: number): string {
  return fmtTime(new Date(parseTime(s) + h * 3600000));
}

export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

/** 响应截止时刻 = 创建 + 响应时限 */
export function responseDue(t: Ticket): string {
  return addHours(t.createdAt, SLA_RESPONSE_HOURS[t.priority]);
}
/** 解决截止时刻 = 创建 + 解决时限 */
export function resolveDue(t: Ticket): string {
  return addHours(t.createdAt, SLA_RESOLVE_HOURS[t.priority]);
}
/** 响应超时：尚未受理且已过响应截止（历史已受理的不追溯） */
export function isResponseOverdue(t: Ticket): boolean {
  return !t.respondedAt && Date.now() > parseTime(responseDue(t));
}
/** 解决超时：未解决且已过解决截止；待伙伴反馈不豁免 */
export function isResolveOverdue(t: Ticket): boolean {
  if (t.status === 'resolved' || t.status === 'closed') return false;
  return Date.now() > parseTime(resolveDue(t));
}
/** 历史解决超时：已解决但解决时刻晚于截止——留痕用于 SLA 达成率统计 */
export function wasResolveOverdue(t: Ticket): boolean {
  if (!t.resolvedAt) return false;
  return parseTime(t.resolvedAt) > parseTime(resolveDue(t));
}
/** 距解决截止剩余小时（负数 = 已超时）；已解决返回解决时点剩余 */
export function resolveRemainHours(t: Ticket): number {
  const end = t.resolvedAt ? parseTime(t.resolvedAt) : Date.now();
  return Math.round((parseTime(resolveDue(t)) - end) / 3600000);
}
/** 距响应截止剩余小时（负数 = 已超时）；已受理返回受理时点剩余，历史超时同样留痕 */
export function responseRemainHours(t: Ticket): number {
  const end = t.respondedAt ? parseTime(t.respondedAt) : Date.now();
  return Math.round((parseTime(responseDue(t)) - end) / 3600000);
}
export function isOpenStatus(t: Ticket): boolean {
  return t.status === 'open' || t.status === 'processing' || t.status === 'pending';
}
export function knowledgeOf(id: string): KnowledgeArticle | undefined {
  return svdb.knowledge.find(k => k.id === id);
}
/** 知识条目被引用次数：引用多的条目说明是高频问题，应优先维护 */
export function kbUsage(id: string): number {
  return svdb.tickets.filter(t => t.kbIds.includes(id)).length;
}

export interface ServiceMetrics {
  open: number;
  processing: number;
  pending: number;
  responseOverdue: number;
  resolveOverdue: number;
  resolvedUnrated: number;
  avgSatisfaction: number | null;
  lowScoreCount: number;
  slaResolveRate: number | null;
}
export function serviceMetrics(): ServiceMetrics {
  const ts = svdb.tickets;
  const rated = ts.filter(t => t.satisfaction);
  const resolved = ts.filter(t => t.resolvedAt);
  const onTime = resolved.filter(t => !wasResolveOverdue(t));
  const avg = rated.length ? rated.reduce((s, t) => s + (t.satisfaction?.score ?? 0), 0) / rated.length : null;
  return {
    open: ts.filter(t => t.status === 'open').length,
    processing: ts.filter(t => t.status === 'processing').length,
    pending: ts.filter(t => t.status === 'pending').length,
    responseOverdue: ts.filter(isResponseOverdue).length,
    resolveOverdue: ts.filter(isResolveOverdue).length,
    resolvedUnrated: ts.filter(t => t.status === 'resolved' && !t.satisfaction).length,
    avgSatisfaction: avg === null ? null : Math.round(avg * 100) / 100,
    lowScoreCount: rated.filter(t => (t.satisfaction?.score ?? 5) <= LOW_SCORE_MAX).length,
    slaResolveRate: resolved.length ? Math.round((onTime.length / resolved.length) * 1000) / 1000 : null
  };
}

// ============================================================
// 动作（校验失败 pushToast 点名原因，不静默 return）
// ============================================================

export interface CreateTicketInput {
  partnerId: string;
  category: TicketCategory;
  priority: TicketPriority;
  title: string;
  desc: string;
}
export function checkTicket(input: CreateTicketInput): string[] {
  const issues: string[] = [];
  if (!db.partners.some(p => p.id === input.partnerId)) issues.push('请选择伙伴');
  if (!input.title.trim()) issues.push('请填写工单标题');
  if (!input.desc.trim()) issues.push('请填写问题描述');
  return issues;
}
export async function createTicket(input: CreateTicketInput): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const issues = checkTicket(input);
  if (issues.length) {
    pushToast('warning', `工单创建被拦截：${issues.join('；')}`);
    return false;
  }
  svdb.tickets.unshift({
    id: nextId('tk'),
    ticketNo: `TK-${now().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: input.partnerId,
    category: input.category,
    priority: input.priority,
    title: input.title.trim(),
    desc: input.desc.trim(),
    status: 'open',
    createdAt: now(),
    kbIds: []
  });
  pushToast('success', '工单已创建，SLA 计时开始');
  return true;
}

/** 受理：待受理 → 处理中，必须指定处理人；受理即停止响应计时 */
export async function respondTicket(id: string, assignee: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  if (!t || t.status !== 'open') {
    pushToast('warning', '只有待受理的工单可以受理');
    return false;
  }
  if (!assignee.trim()) {
    pushToast('warning', '请填写处理人，责任到人才能追溯');
    return false;
  }
  t.status = 'processing';
  t.assignee = assignee.trim();
  t.respondedAt = now();
  pushToast('success', `工单 ${t.ticketNo} 已受理，处理人 ${t.assignee}`);
  return true;
}

/** 转待伙伴反馈：处理中 → 待反馈；解决计时不暂停 */
export async function requestFeedback(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  if (!t || t.status !== 'processing') {
    pushToast('warning', '只有处理中的工单可以转待伙伴反馈');
    return false;
  }
  t.status = 'pending';
  pushToast('success', `工单 ${t.ticketNo} 已转待伙伴反馈（解决计时不暂停）`);
  return true;
}
export async function resumeTicket(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  if (!t || t.status !== 'pending') {
    pushToast('warning', '只有待伙伴反馈的工单可以恢复处理');
    return false;
  }
  t.status = 'processing';
  pushToast('success', `工单 ${t.ticketNo} 已恢复处理`);
  return true;
}

/** 解决：处理中 / 待反馈 → 已解决，解决方案必填 */
export async function resolveTicket(id: string, resolution: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  if (!t || (t.status !== 'processing' && t.status !== 'pending')) {
    pushToast('warning', '只有处理中或待反馈的工单可以标记解决');
    return false;
  }
  if (!resolution.trim()) {
    pushToast('warning', '请填写解决方案，没有方案的解决无法回访');
    return false;
  }
  t.status = 'resolved';
  t.resolution = resolution.trim();
  t.resolvedAt = now();
  pushToast('success', `工单 ${t.ticketNo} 已解决，等待伙伴回访评价`);
  return true;
}

/** 关闭：已解决 → 已关闭 */
export async function closeTicket(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  if (!t || t.status !== 'resolved') {
    pushToast('warning', '只有已解决的工单可以关闭');
    return false;
  }
  t.status = 'closed';
  t.closedAt = now();
  pushToast('success', `工单 ${t.ticketNo} 已关闭`);
  return true;
}

/** 重开：已关闭 → 处理中，原因必填；保留原解决方案供追溯 */
export async function reopenTicket(id: string, reason: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  if (!t || t.status !== 'closed') {
    pushToast('warning', '只有已关闭的工单可以重开');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写重开原因');
    return false;
  }
  t.status = 'processing';
  t.reopenNote = reason.trim();
  t.resolvedAt = undefined;
  t.closedAt = undefined;
  pushToast('success', `工单 ${t.ticketNo} 已重开，继续处理`);
  return true;
}

/** 回访评价：已解决 / 已关闭且未评价；低分必须写原因 */
export async function rateTicket(id: string, score: number, comment: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  if (!t || (t.status !== 'resolved' && t.status !== 'closed')) {
    pushToast('warning', '只有已解决或已关闭的工单可以回访评价');
    return false;
  }
  if (t.satisfaction) {
    pushToast('warning', '该工单已完成回访，不能重复评价');
    return false;
  }
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    pushToast('warning', '满意度评分必须是 1–5 的整数');
    return false;
  }
  if (score <= LOW_SCORE_MAX && !comment.trim()) {
    pushToast('warning', `低分回访（≤${LOW_SCORE_MAX} 分）必须填写原因，便于改进`);
    return false;
  }
  t.satisfaction = { score, comment: comment.trim(), at: now() };
  pushToast('success', `工单 ${t.ticketNo} 回访完成：${score} 分`);
  return true;
}

/** 引用知识库：去重；引用关系是知识库维护优先级的依据 */
export async function linkKnowledge(id: string, kbId: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const t = svdb.tickets.find(x => x.id === id);
  const kb = knowledgeOf(kbId);
  if (!t || !kb) {
    pushToast('warning', '工单或知识条目不存在');
    return false;
  }
  if (t.kbIds.includes(kbId)) {
    pushToast('warning', `已引用 ${kb.code}，请勿重复引用`);
    return false;
  }
  t.kbIds.push(kbId);
  pushToast('success', `已引用知识库 ${kb.code}`);
  return true;
}
