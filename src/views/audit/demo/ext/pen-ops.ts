/**
 * 20261225-chenweihua：W20 穿透式监督 · 运营域演示内存库（闭环 / 协同 / 线索移送，reactive 模块级单例）。
 * 演示态推进阶段 / 发起协同 / 移送流转实时改写本内存库，resetPenOpsDemo() 复位；返回形状与分页契约一致。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 类型定义：穿透闭环 ----------------

export type LoopStage = 'DISCOVER' | 'CLUE' | 'CHECK' | 'RECTIFY' | 'CLOSE';

export type LoopStatus = 'OPEN' | 'OVERDUE' | 'CLOSED';

export interface LoopTimeline {
  stage: LoopStage;
  at: string;
  note: string;
  operator: string;
}

export interface PenLoop {
  id: string;
  code: string;
  source: string;
  target: string;
  stage: LoopStage;
  status: LoopStatus;
  ownerName: string;
  dueDate: string;
  amountWan: number;
  summary: string;
  timeline: LoopTimeline[];
}

// ---------------- 类型定义：穿透协同 ----------------

export type SynergyStatus = 'PENDING' | 'DOING' | 'DONE';

export interface SynergyRecord {
  type: '会议' | '联合核查' | '督办';
  at: string;
  summary: string;
  operator: string;
}

export interface PenSynergy {
  id: string;
  code: string;
  name: string;
  leadDept: string;
  coopDept: string;
  target: string;
  status: SynergyStatus;
  ownerName: string;
  createdAt: string;
  records: SynergyRecord[];
}

// ---------------- 类型定义：线索移送 ----------------

export type TransferStatus = 'WAIT' | 'RECEIVED' | 'FEEDBACK' | 'DONE';

export interface TransferFlowLog {
  action: string;
  status: TransferStatus;
  at: string;
  operator: string;
  note: string;
}

export interface PenTransfer {
  id: string;
  code: string;
  fromParty: string;
  toParty: string;
  summary: string;
  amountWan: number;
  status: TransferStatus;
  ownerName: string;
  createdAt: string;
  note: string;
  /** 接收 / 反馈 / 办结流转留痕（增量字段，旧演示数据惰性补齐） */
  flowLogs?: TransferFlowLog[];
}

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 为历史演示移送单补齐首条登记留痕，保证详情时间线全量非空 */
function ensureTransferLogs(t: PenTransfer): TransferFlowLog[] {
  if (t.flowLogs && t.flowLogs.length) return t.flowLogs;
  t.flowLogs = [
    {
      action: 'CREATE',
      status: 'WAIT',
      at: `${t.createdAt} 09:30`,
      operator: t.fromParty,
      note: t.note || '线索登记并移送至接收方，等待接收。'
    }
  ];
  return t.flowLogs;
}

// ---------------- 枚举映射 ----------------

export const LOOP_STAGE_MAP: Record<LoopStage, string> = {
  DISCOVER: '穿透发现',
  CLUE: '线索登记',
  CHECK: '核查核实',
  RECTIFY: '整改落实',
  CLOSE: '销号闭环'
};

export const LOOP_STAGE_ORDER: LoopStage[] = ['DISCOVER', 'CLUE', 'CHECK', 'RECTIFY', 'CLOSE'];

export const LOOP_STATUS_MAP: Record<LoopStatus, string> = {
  OPEN: '推进中',
  OVERDUE: '已超期',
  CLOSED: '已闭环'
};

export const SYNERGY_STATUS_MAP: Record<SynergyStatus, string> = {
  PENDING: '待启动',
  DOING: '协同中',
  DONE: '已办结'
};

export const TRANSFER_STATUS_MAP: Record<TransferStatus, string> = {
  WAIT: '待接收',
  RECEIVED: '已接收',
  FEEDBACK: '已反馈',
  DONE: '已办结'
};

// ---------------- 演示种子：闭环 ----------------

const LOOP_SEED: PenLoop[] = [
  {
    id: 'PEN-LOP-01',
    code: 'PL-2026-01',
    source: '资金流向穿透模型',
    target: '华东工程板块',
    stage: 'RECTIFY',
    status: 'OPEN',
    ownerName: '林晓芸',
    dueDate: '2026-12-20',
    amountWan: 1280,
    summary: '大额支付收款方归集异常线索，核查确认两笔支付收款方为同一主体，已要求补充收款方说明。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-20', note: '模型扫描发现大额支付收款方集中度异常', operator: '陈国栋' },
      { stage: 'CLUE', at: '2026-11-22', note: '线索登记并移交板块核查', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-12-02', note: '完成收款方身份与资金链路核查', operator: '林晓芸' },
      { stage: 'RECTIFY', at: '2026-12-12', note: '已落实支付审批与收款方备案整改措施', operator: '林晓芸' }
    ]
  },
  {
    id: 'PEN-LOP-02',
    code: 'PL-2026-02',
    source: '采购集中度穿透模型',
    target: '华南工程公司',
    stage: 'CHECK',
    status: 'OPEN',
    ownerName: '梁咏珊',
    dueDate: '2026-12-28',
    amountWan: 710,
    summary: '材料采购价格偏离与供应商关联线索，正在复核供应商报价记录与持股关系。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-09', note: '模型识别材料采购价格偏离度超限', operator: '王海涛' },
      { stage: 'CLUE', at: '2026-11-12', note: '线索登记并移交采购管理部配合核查', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-12-08', note: '调取询比价记录与供应商工商信息', operator: '梁咏珊' }
    ]
  },
  {
    id: 'PEN-LOP-03',
    code: 'PL-2026-03',
    source: '担保与抵押穿透模型',
    target: '西南工程公司',
    stage: 'RECTIFY',
    status: 'OPEN',
    ownerName: '黄志强',
    dueDate: '2026-12-15',
    amountWan: 620,
    summary: '对外担保代偿敞口率超限，被担保方经营承压，已要求补充反担保与跟踪台账。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-15', note: '模型识别担保敞口超阈值', operator: '赵启铭' },
      { stage: 'CLUE', at: '2026-11-18', note: '线索登记并移交法务风控部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-11-28', note: '完成被担保方财务与反担保措施核查', operator: '黄志强' },
      { stage: 'RECTIFY', at: '2026-12-10', note: '补充反担保资产并建立月度跟踪台账', operator: '黄志强' }
    ]
  },
  {
    id: 'PEN-LOP-04',
    code: 'PL-2026-04',
    source: '跨境合规穿透模型',
    target: '中东项目公司',
    stage: 'CLUE',
    status: 'OVERDUE',
    ownerName: '马文彪',
    dueDate: '2026-12-10',
    amountWan: 520,
    summary: '境外税务与劳工合规义务识别不足，线索待移交项目公司开展专项核查。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-02', note: '模型识别境外合规事项覆盖率不足', operator: '孙鸿渐' },
      { stage: 'CLUE', at: '2026-11-20', note: '线索登记并形成合规核查清单', operator: '审计部 苏婉' }
    ]
  },
  {
    id: 'PEN-LOP-05',
    code: 'PL-2026-05',
    source: '工程分包穿透模型',
    target: '华东一工程公司',
    stage: 'CLOSE',
    status: 'CLOSED',
    ownerName: '周敏华',
    dueDate: '2026-11-30',
    amountWan: 1150,
    summary: '分包集中度超限线索，补充分包招标与比价资料后闭环销号。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-13', note: '模型识别分包合同金额占比超限', operator: '林晓芸' },
      { stage: 'CLUE', at: '2026-11-15', note: '线索登记并移交工程管理部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-11-22', note: '核查分包商资质与招标过程资料', operator: '周敏华' },
      { stage: 'RECTIFY', at: '2026-11-26', note: '补齐分包比价记录并规范审批流程', operator: '周敏华' },
      { stage: 'CLOSE', at: '2026-11-30', note: '复核通过，线索销号', operator: '审计部 苏婉' }
    ]
  },
  {
    id: 'PEN-LOP-06',
    code: 'PL-2026-06',
    source: '合同履约穿透模型',
    target: '轨道交通 3 号线项目部',
    stage: 'RECTIFY',
    status: 'OPEN',
    ownerName: '郑永康',
    dueDate: '2026-12-22',
    amountWan: 690,
    summary: '变更签证造价影响率超限，已补充签证依据与造价复核意见，待整改资料归档。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-16', note: '模型识别变更签证影响率超限', operator: '郑永康' },
      { stage: 'CLUE', at: '2026-11-18', note: '线索登记并移交商务合约部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-11-28', note: '复核签证依据、审批流程与造价影响', operator: '郑永康' },
      { stage: 'RECTIFY', at: '2026-12-14', note: '补充造价复核意见并完善签证台账', operator: '郑永康' }
    ]
  },
  {
    id: 'PEN-LOP-07',
    code: 'PL-2026-07',
    source: '资金流向穿透模型',
    target: '海外事业板块',
    stage: 'CHECK',
    status: 'OPEN',
    ownerName: '孙鸿渐',
    dueDate: '2026-12-30',
    amountWan: 960,
    summary: '跨境资金链路线索，正在核查境外账户、代理行与回款闭环情况。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-18', note: '模型识别跨境收款方集中度偏高', operator: '陈国栋' },
      { stage: 'CLUE', at: '2026-11-21', note: '线索登记并移交境外项目财务部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-12-10', note: '调取境外账户流水与资金调拨记录', operator: '孙鸿渐' }
    ]
  },
  {
    id: 'PEN-LOP-08',
    code: 'PL-2026-08',
    source: '投资并购穿透模型',
    target: '华南工程公司',
    stage: 'CLUE',
    status: 'OPEN',
    ownerName: '梁咏珊',
    dueDate: '2026-12-25',
    amountWan: 880,
    summary: '重大投资进度偏差线索，待结合投后评价与里程碑履约情况核实。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-08', note: '模型识别投资进度偏差超阈值', operator: '陈国栋' },
      { stage: 'CLUE', at: '2026-11-25', note: '线索登记并移交投资管理部', operator: '审计部 苏婉' }
    ]
  },
  {
    id: 'PEN-LOP-09',
    code: 'PL-2026-09',
    source: '采购集中度穿透模型',
    target: '华东分公司',
    stage: 'CLOSE',
    status: 'CLOSED',
    ownerName: '王海涛',
    dueDate: '2026-11-18',
    amountWan: 430,
    summary: '材料采购价格偏离线索，复核集采渠道后未发现违规，线索销号。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-06', note: '模型识别材料采购价格轻度偏离', operator: '王海涛' },
      { stage: 'CLUE', at: '2026-11-09', note: '线索登记并移交采购管理部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-11-14', note: '复核采购渠道与价格形成过程', operator: '王海涛' },
      { stage: 'CLOSE', at: '2026-11-18', note: '未发现违规，线索销号', operator: '审计部 苏婉' }
    ]
  },
  {
    id: 'PEN-LOP-10',
    code: 'PL-2026-10',
    source: '股权与关联交易模型',
    target: '华南工程公司',
    stage: 'CHECK',
    status: 'OVERDUE',
    ownerName: '梁咏珊',
    dueDate: '2026-12-08',
    amountWan: 540,
    summary: '关联交易金额占比偏高线索，正在核查关联方清单与内部人员持股情况。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-12', note: '模型识别关联交易占比超阈值', operator: '梁咏珊' },
      { stage: 'CLUE', at: '2026-11-16', note: '线索登记并移交风控合规部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-11-30', note: '调取关联方清单与交易合同资料', operator: '梁咏珊' }
    ]
  },
  {
    id: 'PEN-LOP-11',
    code: 'PL-2026-11',
    source: '担保与抵押穿透模型',
    target: '西南设备安装公司',
    stage: 'CLOSE',
    status: 'CLOSED',
    ownerName: '罗建平',
    dueDate: '2026-10-28',
    amountWan: 260,
    summary: '设备抵押担保线索，权属与抵押状态核对无误后销号。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-10-12', note: '模型识别设备抵押登记待核', operator: '赵启铭' },
      { stage: 'CLUE', at: '2026-10-15', note: '线索登记并移交资产管理部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-10-22', note: '核对设备权属与抵押登记信息', operator: '罗建平' },
      { stage: 'CLOSE', at: '2026-10-28', note: '权属清晰，线索销号', operator: '审计部 苏婉' }
    ]
  },
  {
    id: 'PEN-LOP-12',
    code: 'PL-2026-12',
    source: '资金流向穿透模型',
    target: '西南工程公司',
    stage: 'RECTIFY',
    status: 'OPEN',
    ownerName: '黄志强',
    dueDate: '2026-12-19',
    amountWan: 890,
    summary: '预付款核销滞后线索，已梳理未核销清单并督促限期闭环。',
    timeline: [
      { stage: 'DISCOVER', at: '2026-11-02', note: '模型识别预付款核销及时率偏低', operator: '黄志强' },
      { stage: 'CLUE', at: '2026-11-06', note: '线索登记并移交项目财务部', operator: '审计部 苏婉' },
      { stage: 'CHECK', at: '2026-11-20', note: '核查预付款到货验收与保函核销情况', operator: '黄志强' },
      { stage: 'RECTIFY', at: '2026-12-11', note: '形成未核销清单并明确整改时限', operator: '黄志强' }
    ]
  }
];

// ---------------- 演示种子：协同 ----------------

const SYNERGY_SEED: PenSynergy[] = [
  {
    id: 'PEN-SYN-01',
    code: 'SY-2026-01',
    name: '华东板块分包专项联合核查',
    leadDept: '审计部',
    coopDept: '工程管理部、法务风控部',
    target: '华东工程板块',
    status: 'DOING',
    ownerName: '苏婉',
    createdAt: '2026-11-18',
    records: [
      { type: '会议', at: '2026-11-20', summary: '明确分包专项核查范围与分工，锁定前十大分包商', operator: '苏婉' },
      { type: '联合核查', at: '2026-12-05', summary: '联合调取分包合同、资质与结算资料', operator: '林晓芸' }
    ]
  },
  {
    id: 'PEN-SYN-02',
    code: 'SY-2026-02',
    name: '境外合规事项跨部门协同',
    leadDept: '风控合规部',
    coopDept: '海外事业部、财务部',
    target: '中东项目公司',
    status: 'DOING',
    ownerName: '孙鸿渐',
    createdAt: '2026-11-22',
    records: [
      { type: '会议', at: '2026-11-25', summary: '梳理境外税务、劳工与资质许可合规义务清单', operator: '孙鸿渐' },
      { type: '督办', at: '2026-12-10', summary: '督办项目公司补充当地合规证明材料', operator: '风控合规部 许晴' }
    ]
  },
  {
    id: 'PEN-SYN-03',
    code: 'SY-2026-03',
    name: '采购价格偏离复核协同',
    leadDept: '采购管理部',
    coopDept: '审计部、成本管理部',
    target: '华南工程公司',
    status: 'DOING',
    ownerName: '梁咏珊',
    createdAt: '2026-11-26',
    records: [
      { type: '联合核查', at: '2026-12-02', summary: '复核材料报价、集采渠道与历史价格走势', operator: '王海涛' }
    ]
  },
  {
    id: 'PEN-SYN-04',
    code: 'SY-2026-04',
    name: '担保风险台账共建协同',
    leadDept: '法务风控部',
    coopDept: '财务部、各二级单位',
    target: '西南工程板块',
    status: 'DONE',
    ownerName: '赵启铭',
    createdAt: '2026-10-16',
    records: [
      { type: '会议', at: '2026-10-20', summary: '明确担保台账口径与月度报送要求', operator: '赵启铭' },
      { type: '督办', at: '2026-11-12', summary: '完成担保余额、反担保措施台账核对', operator: '法务风控部 许晴' }
    ]
  },
  {
    id: 'PEN-SYN-05',
    code: 'SY-2026-05',
    name: '变更签证专项复盘协同',
    leadDept: '审计部',
    coopDept: '商务合约部、工程管理部',
    target: '轨道交通 3 号线项目部',
    status: 'DONE',
    ownerName: '苏婉',
    createdAt: '2026-11-20',
    records: [
      { type: '会议', at: '2026-11-24', summary: '复盘变更签证审批流程与造价复核节点', operator: '苏婉' },
      { type: '联合核查', at: '2026-12-05', summary: '抽查签证依据、影像与验收资料完整性', operator: '郑永康' }
    ]
  },
  {
    id: 'PEN-SYN-06',
    code: 'SY-2026-06',
    name: '跨境资金链路核查协同',
    leadDept: '财务部',
    coopDept: '审计部、海外事业部',
    target: '海外事业板块',
    status: 'PENDING',
    ownerName: '陈国栋',
    createdAt: '2026-12-01',
    records: []
  },
  {
    id: 'PEN-SYN-07',
    code: 'SY-2026-07',
    name: '关联交易识别专项协同',
    leadDept: '风控合规部',
    coopDept: '审计部、人力资源部',
    target: '华南工程公司',
    status: 'DOING',
    ownerName: '许晴',
    createdAt: '2026-11-30',
    records: [{ type: '联合核查', at: '2026-12-08', summary: '核对内部人员持股与供应商关联关系', operator: '梁咏珊' }]
  },
  {
    id: 'PEN-SYN-08',
    code: 'SY-2026-08',
    name: '投资项目投后评价协同',
    leadDept: '投资管理部',
    coopDept: '审计部、财务部',
    target: '华南工程公司',
    status: 'PENDING',
    ownerName: '梁咏珊',
    createdAt: '2026-12-05',
    records: []
  },
  {
    id: 'PEN-SYN-09',
    code: 'SY-2026-09',
    name: '分包商资质库清理协同',
    leadDept: '工程管理部',
    coopDept: '采购管理部、审计部',
    target: '华东一工程公司',
    status: 'DONE',
    ownerName: '周敏华',
    createdAt: '2026-10-22',
    records: [
      { type: '会议', at: '2026-10-26', summary: '明确资质过期与挂靠风险清理标准', operator: '周敏华' },
      { type: '督办', at: '2026-11-15', summary: '完成不合格分包商出库处理', operator: '工程管理部 高翔' }
    ]
  },
  {
    id: 'PEN-SYN-10',
    code: 'SY-2026-10',
    name: '预付款核销清理协同',
    leadDept: '财务部',
    coopDept: '审计部、项目部',
    target: '西南工程公司',
    status: 'DOING',
    ownerName: '黄志强',
    createdAt: '2026-11-28',
    records: [{ type: '会议', at: '2026-12-03', summary: '梳理预付款未核销项目与责任节点', operator: '黄志强' }]
  }
];

// ---------------- 演示种子：移送 ----------------

const TRANSFER_SEED: PenTransfer[] = [
  {
    id: 'PEN-TRF-01',
    code: 'CL-2026-01',
    fromParty: '集团审计部',
    toParty: '纪检监察组',
    summary: '大额支付收款方归集异常线索，涉及两笔支付收款方疑似同一主体，需进一步核实是否存在利益输送。',
    amountWan: 1280,
    status: 'FEEDBACK',
    ownerName: '苏婉',
    createdAt: '2026-11-25',
    note: '已反馈核查方向：收款方工商信息与关联关系。'
  },
  {
    id: 'PEN-TRF-02',
    code: 'CL-2026-02',
    fromParty: '集团审计部',
    toParty: '风控合规部',
    summary: '关联交易金额占比偏高线索，需核查关联方清单与交易定价公允性。',
    amountWan: 540,
    status: 'RECEIVED',
    ownerName: '许晴',
    createdAt: '2026-11-28',
    note: ''
  },
  {
    id: 'PEN-TRF-03',
    code: 'CL-2026-03',
    fromParty: '华东工程板块审计组',
    toParty: '工程管理部',
    summary: '分包合同集中度超限线索，涉及分包招标过程与资质合规性复核。',
    amountWan: 1150,
    status: 'DONE',
    ownerName: '林晓芸',
    createdAt: '2026-11-16',
    note: '分包比价资料补齐，流程已规范。'
  },
  {
    id: 'PEN-TRF-04',
    code: 'CL-2026-04',
    fromParty: '风控合规部',
    toParty: '海外事业部',
    summary: '境外税务与劳工合规义务缺口线索，需项目公司补充当地合规证明材料。',
    amountWan: 520,
    status: 'WAIT',
    ownerName: '孙鸿渐',
    createdAt: '2026-12-02',
    note: ''
  },
  {
    id: 'PEN-TRF-05',
    code: 'CL-2026-05',
    fromParty: '集团审计部',
    toParty: '采购管理部',
    summary: '材料采购价格偏离度超限线索，需复核供应商报价形成过程与集采渠道。',
    amountWan: 710,
    status: 'RECEIVED',
    ownerName: '王海涛',
    createdAt: '2026-12-05',
    note: ''
  },
  {
    id: 'PEN-TRF-06',
    code: 'CL-2026-06',
    fromParty: '西南工程板块审计组',
    toParty: '法务风控部',
    summary: '对外担保代偿敞口率超限线索，需跟踪被担保方经营与反担保落实情况。',
    amountWan: 620,
    status: 'FEEDBACK',
    ownerName: '黄志强',
    createdAt: '2026-11-20',
    note: '已反馈：补充反担保资产清单。'
  },
  {
    id: 'PEN-TRF-07',
    code: 'CL-2026-07',
    fromParty: '投资管理部',
    toParty: '集团审计部',
    summary: '重大投资进度偏差线索，需结合投后评价与里程碑履约情况核实偏差原因。',
    amountWan: 880,
    status: 'WAIT',
    ownerName: '梁咏珊',
    createdAt: '2026-12-08',
    note: ''
  },
  {
    id: 'PEN-TRF-08',
    code: 'CL-2026-08',
    fromParty: '集团审计部',
    toParty: '商务合约部',
    summary: '变更签证造价影响率超限线索，涉及签证依据与造价复核意见完整性。',
    amountWan: 690,
    status: 'DONE',
    ownerName: '郑永康',
    createdAt: '2026-11-22',
    note: '签证依据与复核意见已归档。'
  },
  {
    id: 'PEN-TRF-09',
    code: 'CL-2026-09',
    fromParty: '海外事业部审计组',
    toParty: '财务部',
    summary: '跨境资金链路线索，需核查境外账户、代理行与回款闭环安排。',
    amountWan: 960,
    status: 'WAIT',
    ownerName: '孙鸿渐',
    createdAt: '2026-12-10',
    note: ''
  },
  {
    id: 'PEN-TRF-10',
    code: 'CL-2026-10',
    fromParty: '西南工程板块审计组',
    toParty: '财务部',
    summary: '预付款核销滞后线索，需督促项目梳理未核销清单并限期闭环。',
    amountWan: 890,
    status: 'DONE',
    ownerName: '黄志强',
    createdAt: '2026-11-10',
    note: '未核销清单已建立并跟踪闭环。'
  }
];

// ---------------- 状态 ----------------

export const penOpsState = reactive({
  loops: [] as PenLoop[],
  synergies: [] as PenSynergy[],
  transfers: [] as PenTransfer[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetPenOpsDemo(): void {
  penOpsState.loops = clone(LOOP_SEED);
  penOpsState.synergies = clone(SYNERGY_SEED);
  penOpsState.transfers = clone(TRANSFER_SEED);
}

resetPenOpsDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 闭环 ----------------

export function loopPage(params: {
  stage?: LoopStage | null;
  status?: LoopStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PenLoop> {
  const text = kw(params.keyword);
  const list = penOpsState.loops.filter(l => {
    if (params.stage && l.stage !== params.stage) return false;
    if (params.status && l.status !== params.status) return false;
    if (
      text &&
      !l.target.toLowerCase().includes(text) &&
      !l.code.toLowerCase().includes(text) &&
      !l.source.toLowerCase().includes(text)
    )
      return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function loopDetail(id: string): PenLoop {
  const l = penOpsState.loops.find(x => x.id === id);
  if (!l) throw new Error('AUD-PEN-404 闭环记录不存在');
  return { ...l, timeline: [...l.timeline] };
}

export function loopAdvance(id: string): PenLoop {
  const l = penOpsState.loops.find(x => x.id === id);
  if (!l) throw new Error('AUD-PEN-404 闭环记录不存在');
  if (l.status === 'CLOSED') throw new Error('AUD-PEN-409 已闭环记录不可继续推进');
  const idx = LOOP_STAGE_ORDER.indexOf(l.stage);
  if (idx >= LOOP_STAGE_ORDER.length - 1) {
    l.status = 'CLOSED';
  } else {
    const next = LOOP_STAGE_ORDER[idx + 1];
    l.stage = next;
    l.timeline.push({
      stage: next,
      at: '2026-12-25',
      note: `阶段推进至「${LOOP_STAGE_MAP[next]}」`,
      operator: l.ownerName
    });
    if (next === 'CLOSE') l.status = 'CLOSED';
  }
  return { ...l, timeline: [...l.timeline] };
}

// ---------------- 协同 ----------------

export function synergyPage(params: {
  status?: SynergyStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PenSynergy> {
  const text = kw(params.keyword);
  const list = penOpsState.synergies.filter(s => {
    if (params.status && s.status !== params.status) return false;
    if (
      text &&
      !s.name.toLowerCase().includes(text) &&
      !s.code.toLowerCase().includes(text) &&
      !s.target.toLowerCase().includes(text)
    )
      return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function synergyDetail(id: string): PenSynergy {
  const s = penOpsState.synergies.find(x => x.id === id);
  if (!s) throw new Error('AUD-PEN-404 协同任务不存在');
  return { ...s, records: [...s.records] };
}

export interface SynergyCmd {
  name: string;
  leadDept: string;
  coopDept: string;
  target: string;
  ownerName: string;
}

export function synergyCreate(cmd: SynergyCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-PEN-400 协同事项名称不能为空');
  if (!cmd.leadDept.trim()) throw new Error('AUD-PEN-400 牵头部门不能为空');
  if (!cmd.target.trim()) throw new Error('AUD-PEN-400 穿透对象不能为空');
  const id = `PEN-SYN-${String(penOpsState.synergies.length + 1).padStart(2, '0')}`;
  penOpsState.synergies.push({
    id,
    code: `SY-2026-${String(penOpsState.synergies.length + 1).padStart(2, '0')}`,
    name,
    leadDept: cmd.leadDept.trim(),
    coopDept: cmd.coopDept.trim() || '相关部门',
    target: cmd.target.trim(),
    status: 'PENDING',
    ownerName: cmd.ownerName || '未指派',
    createdAt: '2026-12-25',
    records: []
  });
  return id;
}

// ---------------- 移送 ----------------

export function transferPage(params: {
  status?: TransferStatus | null;
  toParty?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PenTransfer> {
  const text = kw(params.keyword);
  const list = penOpsState.transfers.filter(t => {
    if (params.status && t.status !== params.status) return false;
    if (params.toParty && t.toParty !== params.toParty) return false;
    if (
      text &&
      !t.summary.toLowerCase().includes(text) &&
      !t.code.toLowerCase().includes(text) &&
      !t.fromParty.toLowerCase().includes(text)
    )
      return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function transferDetail(id: string): PenTransfer {
  const t = penOpsState.transfers.find(x => x.id === id);
  if (!t) throw new Error('AUD-PEN-404 移送线索不存在');
  ensureTransferLogs(t);
  return { ...t, flowLogs: t.flowLogs ? [...t.flowLogs] : [] };
}

export interface TransferCmd {
  toParty: string;
  summary: string;
  amountWan: number;
  note: string;
}

export function transferCreate(cmd: TransferCmd): string {
  if (!cmd.toParty.trim()) throw new Error('AUD-PEN-400 请选择接收方');
  if (!cmd.summary.trim()) throw new Error('AUD-PEN-400 线索摘要不能为空');
  const id = `PEN-TRF-${String(penOpsState.transfers.length + 1).padStart(2, '0')}`;
  penOpsState.transfers.push({
    id,
    code: `CL-2026-${String(penOpsState.transfers.length + 1).padStart(2, '0')}`,
    fromParty: '集团审计部',
    toParty: cmd.toParty.trim(),
    summary: cmd.summary.trim(),
    amountWan: Number(cmd.amountWan) || 0,
    status: 'WAIT',
    ownerName: '集团审计部',
    createdAt: nowText().slice(0, 10),
    note: cmd.note || '',
    flowLogs: [
      {
        action: 'CREATE',
        status: 'WAIT',
        at: nowText(),
        operator: '集团审计部',
        note: cmd.note || '线索登记并移送至接收方，等待接收。'
      }
    ]
  });
  return id;
}

export type TransferAction = 'ACCEPT' | 'FEEDBACK' | 'DONE';

const TRANSFER_FLOW: Record<TransferAction, TransferStatus> = {
  ACCEPT: 'RECEIVED',
  FEEDBACK: 'FEEDBACK',
  DONE: 'DONE'
};

const TRANSFER_ACTION_TEXT: Record<TransferAction, string> = {
  ACCEPT: '接收线索',
  FEEDBACK: '反馈办理意见',
  DONE: '办结归档'
};

export function transferFlow(id: string, action: TransferAction): PenTransfer {
  const t = penOpsState.transfers.find(x => x.id === id);
  if (!t) throw new Error('AUD-PEN-404 移送线索不存在');
  if (t.status === 'DONE') throw new Error('AUD-PEN-409 已办结线索不可流转');
  const nextStatus = TRANSFER_FLOW[action];
  t.status = nextStatus;
  if (action === 'ACCEPT') t.note = '线索已接收，待核实办理。';
  if (action === 'FEEDBACK') t.note = '已反馈办理意见与后续跟进安排。';
  if (action === 'DONE') t.note = '线索办理完成并归档。';
  const logs = ensureTransferLogs(t);
  logs.push({
    action,
    status: nextStatus,
    at: nowText(),
    operator: t.ownerName || '当前用户（演示）',
    note: `${TRANSFER_ACTION_TEXT[action]}：${t.note}`
  });
  return { ...t, flowLogs: [...logs] };
}

// ---------------- C09 深度维护（前端演示内存态，不改既有 ID 与种子） ----------------

export interface LoopCmd {
  source: string;
  target: string;
  ownerName: string;
  dueDate: string;
  amountWan: number;
  summary: string;
  stage?: LoopStage;
  status?: LoopStatus;
}

export function loopCreate(cmd: LoopCmd): string {
  if (!cmd.target.trim()) throw new Error('AUD-PEN-400 穿透对象不能为空');
  const id = `PEN-LOOP-${String(penOpsState.loops.length + 1).padStart(2, '0')}`;
  penOpsState.loops.unshift({
    id,
    code: `LOOP-2026-${String(penOpsState.loops.length + 1).padStart(2, '0')}`,
    source: cmd.source || '审计穿透',
    target: cmd.target.trim(),
    stage: cmd.stage || 'DISCOVER',
    status: cmd.status || 'OPEN',
    ownerName: cmd.ownerName || '未指派',
    dueDate: cmd.dueDate || nowText().slice(0, 10),
    amountWan: Number(cmd.amountWan) || 0,
    summary: cmd.summary || '',
    timeline: [
      {
        stage: cmd.stage || 'DISCOVER',
        at: nowText().slice(0, 10),
        note: '闭环记录登记',
        operator: cmd.ownerName || '演示管理员'
      }
    ]
  });
  return id;
}

export function loopUpdate(id: string, patch: Partial<LoopCmd>): void {
  const l = penOpsState.loops.find(x => x.id === id);
  if (!l) throw new Error('AUD-PEN-404 闭环记录不存在');
  Object.assign(l, patch);
}

export function loopRemove(id: string): void {
  const idx = penOpsState.loops.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-PEN-404 闭环记录不存在');
  penOpsState.loops.splice(idx, 1);
}

export function loopTimelineAdd(id: string, entry: { stage: LoopStage; note: string; operator: string }): void {
  const l = penOpsState.loops.find(x => x.id === id);
  if (!l) throw new Error('AUD-PEN-404 闭环记录不存在');
  l.timeline.push({ stage: entry.stage, at: nowText().slice(0, 16), note: entry.note, operator: entry.operator });
}

export function synergyUpdate(id: string, patch: Partial<SynergyCmd> & { status?: SynergyStatus }): void {
  const s = penOpsState.synergies.find(x => x.id === id);
  if (!s) throw new Error('AUD-PEN-404 协同任务不存在');
  Object.assign(s, patch);
}

export function synergyRemove(id: string): void {
  const idx = penOpsState.synergies.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-PEN-404 协同任务不存在');
  penOpsState.synergies.splice(idx, 1);
}

export function synergyRecordAdd(
  id: string,
  rec: { type: SynergyRecord['type']; summary: string; operator: string }
): void {
  const s = penOpsState.synergies.find(x => x.id === id);
  if (!s) throw new Error('AUD-PEN-404 协同任务不存在');
  s.records.push({ ...rec, at: nowText().slice(0, 16) });
}

export function synergyRecordRemove(id: string, index: number): void {
  const s = penOpsState.synergies.find(x => x.id === id);
  if (!s) throw new Error('AUD-PEN-404 协同任务不存在');
  s.records.splice(index, 1);
}

export function transferUpdate(id: string, patch: Partial<TransferCmd> & { status?: TransferStatus }): void {
  const t = penOpsState.transfers.find(x => x.id === id);
  if (!t) throw new Error('AUD-PEN-404 移送线索不存在');
  Object.assign(t, patch);
}

export function transferRemove(id: string): void {
  const idx = penOpsState.transfers.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-PEN-404 移送线索不存在');
  penOpsState.transfers.splice(idx, 1);
}
