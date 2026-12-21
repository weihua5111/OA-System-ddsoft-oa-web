// 20261220-chenweihua：ITSM 服务台演示种子（服务目录 / 工单 / 问题 / 知识），补足 ITIL 流程闭环。
// 依赖：vue（reactive）。被依赖：views/asset/itsm.vue、components/TicketModal.vue、components/TicketDrawer.vue。
// 约束：仅静态演示态使用；时间线与 demo/f1-itsm.ts 的 SLA 计时保持同一观察基准（2026-12-19 10:35 附近）。
import { reactive } from 'vue';

export type ItsmPriority = 'P1' | 'P2' | 'P3' | 'P4';
export type TicketType = '事件' | '服务请求';
export type TicketStatus = '待受理' | '处理中' | '待验证' | '已解决' | '已关闭';
export type TicketLevel = '高' | '中' | '低';

export interface TicketNote {
  time: string;
  author: string;
  type: '创建' | '受理' | '处置' | '备注' | '升级' | '关单';
  content: string;
}

export interface ServiceCatalogItem {
  id: string;
  name: string;
  type: TicketType;
  group: string;
  defaultPriority: ItsmPriority;
  responseMin: number;
  resolveMin: number;
  escalateMin: number;
  /** 服务领域（用于知识库匹配与目录分组） */
  category?: string;
  description?: string;
  /** 交付前审批要求 */
  approval?: string;
  /** 标准交付步骤 */
  steps?: string[];
}

export interface ItsmTicket {
  id: string;
  ticketNo: string;
  title: string;
  type: TicketType;
  priority: ItsmPriority;
  status: TicketStatus;
  serviceId: string;
  serviceName: string;
  requester: string;
  dept: string;
  assignee: string;
  group: string;
  channel: '电话' | '服务门户' | '邮件' | '监控告警';
  startTime: string;
  respondedAt: string;
  resolvedAt: string;
  responseDue: string;
  resolveDue: string;
  relatedAssetId: string;
  relatedAssetName: string;
  description: string;
  solution?: string;
  /** 影响范围 × 紧急程度派生优先级 */
  impact: TicketLevel;
  urgency: TicketLevel;
  /** 重大事件（P1 事件） */
  majorIncident: boolean;
  /** 已升级层级，0 为未升级 */
  escalatedLevel: number;
  /** 全量处理记录（受理 / 处置 / 备注 / 升级） */
  notes: TicketNote[];
}

export interface ItsmProblem {
  id: string;
  problemNo: string;
  title: string;
  status: '分析中' | '已定位' | '已解决';
  owner: string;
  rootCause: string;
  workaround: string;
  createdAt: string;
  relatedTicketNos: string[];
  priority?: TicketLevel;
  knownError?: boolean;
  permanentFix?: string;
  updatedAt?: string;
  targetDate?: string;
}

export interface ItsmKnowledge {
  id: string;
  kbNo: string;
  title: string;
  category: string;
  summary: string;
  status: '已发布' | '草稿';
  author: string;
  views: number;
  updatedAt: string;
  content?: string;
  tags?: string[];
  linkedProblemNo?: string;
}

export interface CiMeta {
  assetId: string;
  ciClass: string;
  owner: string;
  group: string;
  criticality: '核心' | '重要' | '一般';
  location: string;
  env: '生产' | '灾备' | '测试';
  status: '运行' | '维护' | '离线';
  model: string;
  description: string;
}

export interface EscalationLevel {
  level: string;
  name: string;
  trigger: string;
  notify: string;
  target: string;
}

export interface OnCallShift {
  group: string;
  primary: string;
  secondary: string;
  escalation: string;
  shift: string;
  extension: string;
}

/** 优先级 → 响应 / 解决 / 升级阈值（分钟），与 SLA 策略表一致 */
export const TICKET_SLA: Record<ItsmPriority, { response: number; resolve: number; escalate: number }> = {
  P1: { response: 15, resolve: 120, escalate: 10 },
  P2: { response: 30, resolve: 240, escalate: 20 },
  P3: { response: 60, resolve: 480, escalate: 30 },
  P4: { response: 120, resolve: 960, escalate: 60 }
};

export const PRIORITY_TONE: Record<ItsmPriority, 'error' | 'warning' | 'info' | 'default'> = {
  P1: 'error',
  P2: 'warning',
  P3: 'info',
  P4: 'default'
};

export const TICKET_STATUS_TONE: Record<TicketStatus, 'warning' | 'info' | 'primary' | 'success' | 'default'> = {
  待受理: 'warning',
  处理中: 'info',
  待验证: 'primary',
  已解决: 'success',
  已关闭: 'default'
};

export const PROBLEM_STATUS_TONE: Record<ItsmProblem['status'], 'info' | 'warning' | 'success'> = {
  分析中: 'info',
  已定位: 'warning',
  已解决: 'success'
};

/** ITIL 优先级矩阵：影响范围 × 紧急程度 → 优先级 */
export function calcPriority(impact: TicketLevel, urgency: TicketLevel): ItsmPriority {
  if (impact === '高' && urgency === '高') return 'P1';
  if ((impact === '高' && urgency === '中') || (impact === '中' && urgency === '高')) return 'P2';
  if (impact === '低' && urgency === '低') return 'P4';
  if (impact === '中' && urgency === '中') return 'P3';
  return 'P3';
}

/** 由服务默认优先级反推影响 / 紧急程度，用于目录申请与新建工单预填 */
export function levelFromPriority(priority: ItsmPriority): { impact: TicketLevel; urgency: TicketLevel } {
  if (priority === 'P1') return { impact: '高', urgency: '高' };
  if (priority === 'P2') return { impact: '高', urgency: '中' };
  if (priority === 'P3') return { impact: '中', urgency: '中' };
  return { impact: '中', urgency: '低' };
}

const SERVICE_META: Record<string, { category: string; description: string; approval: string; steps: string[] }> = {
  SVC01: {
    category: '网络',
    description: '核心 / 接入网络中断、丢包、端口拥塞与路由异常处置。',
    approval: '无需审批（紧急事件先处置后补单）',
    steps: ['服务台受理', '网络组接管', '故障定位与恢复', '根因复盘']
  },
  SVC02: {
    category: '服务器',
    description: '物理服务器、虚拟化集群与操作系统资源异常处置。',
    approval: '无需审批（紧急事件先处置后补单）',
    steps: ['服务台受理', '系统组接管', '隔离与恢复', '健康验证']
  },
  SVC03: {
    category: '数据库',
    description: '数据库连接、主从复制、性能抖动与数据一致性故障处置。',
    approval: '无需审批（紧急事件先处置后补单）',
    steps: ['服务台受理', 'DBA 接管', '主备切换 / 限流', '数据校验']
  },
  SVC04: {
    category: '存储',
    description: '存储阵列、SAN 链路与备份任务异常、容量告警处置。',
    approval: '无需审批',
    steps: ['服务台受理', '存储组接管', '介质 / 链路处置', '数据校验']
  },
  SVC05: {
    category: '设施',
    description: '机房温湿度、精密空调、UPS 与配电告警的现场处置。',
    approval: '无需审批',
    steps: ['告警确认', '设施组到场', '应急降温 / 切换', '巡检复核']
  },
  SVC06: {
    category: '终端',
    description: '办公终端、外设与桌面软件故障的远程或现场支持。',
    approval: '无需审批',
    steps: ['服务台受理', '终端组远程诊断', '修复 / 更换', '用户确认']
  },
  SVC07: {
    category: '服务台',
    description: '域账号、邮箱、OA 与业务系统账号权限的开通与回收。',
    approval: '部门负责人审批',
    steps: ['提交申请', '部门负责人审批', '服务台开通', '申请人验证']
  },
  SVC08: {
    category: '云资源',
    description: '测试 / 生产环境计算、存储与网络资源的扩容与回收。',
    approval: '资源 owner 审批',
    steps: ['提交申请', '容量评估', '资源分配', '交付确认']
  },
  SVC09: {
    category: '终端',
    description: '正版软件安装、许可证绑定与授权到期续期。',
    approval: '部门负责人审批',
    steps: ['提交申请', '合规与授权核验', '终端安装', '用户确认']
  },
  SVC10: {
    category: '流程',
    description: '变更流程、窗口申报与 CAB 评审要求的咨询服务。',
    approval: '无需审批',
    steps: ['提交咨询', '服务台答复', '关联变更引导', '关闭']
  }
};

/** CMDB 配置项台账属性：与关系图节点 SV-IDC-* 一一对应 */
export const ciCatalog: Record<string, CiMeta> = {
  'SV-IDC-0001': {
    assetId: 'SV-IDC-0001',
    ciClass: '网络设备',
    owner: '张伟',
    group: '网络组',
    criticality: '核心',
    location: '核心机房 A 区 / A01 机柜 U1',
    env: '生产',
    status: '运行',
    model: 'Huawei CloudEngine S6730-H',
    description: '数据中心核心交换节点，承载业务区东西向流量与出口路由。'
  },
  'SV-IDC-0002': {
    assetId: 'SV-IDC-0002',
    ciClass: '服务器',
    owner: '陈涛',
    group: '系统组',
    criticality: '核心',
    location: '核心机房 A 区 / A01 机柜 U3-U6',
    env: '生产',
    status: '运行',
    model: 'Blade Server Blade-01',
    description: '核心业务虚拟化宿主，承载 OA、门户与数据库代理节点。'
  },
  'SV-IDC-0003': {
    assetId: 'SV-IDC-0003',
    ciClass: '安全设备',
    owner: '王强',
    group: '网络安全组',
    criticality: '核心',
    location: '核心机房 A 区 / A01 机柜 U9-U10',
    env: '生产',
    status: '运行',
    model: 'Sangfor AF-1000-FH',
    description: '互联网出口边界防火墙，承载南北向访问控制与 IPS 防护。'
  },
  'SV-IDC-0004': {
    assetId: 'SV-IDC-0004',
    ciClass: '存储设备',
    owner: '赵强',
    group: '存储组',
    criticality: '核心',
    location: '核心机房 A 区 / A02 机柜 U3-U6',
    env: '生产',
    status: '运行',
    model: 'HPE Alletra 6000',
    description: '生产主存储阵列，提供虚拟机数据卷与核心数据库存储。'
  },
  'SV-IDC-0005': {
    assetId: 'SV-IDC-0005',
    ciClass: '服务器',
    owner: '赵强',
    group: '存储组',
    criticality: '重要',
    location: '核心机房 A 区 / A03 机柜 U12-U13',
    env: '生产',
    status: '运行',
    model: 'Backup Server Backup-01',
    description: '备份管理服务器，调度夜间全量与增量备份作业。'
  },
  'SV-IDC-0006': {
    assetId: 'SV-IDC-0006',
    ciClass: '网络设备',
    owner: '张伟',
    group: '网络组',
    criticality: '重要',
    location: '核心机房 B 区 / B01 机柜 U8',
    env: '灾备',
    status: '维护',
    model: 'Huawei S5735-L',
    description: '灾备区接入交换机，承载备份流量与跨区复制链路。'
  }
};

/** SLA 三线升级矩阵 */
export const escalationLevels: EscalationLevel[] = [
  {
    level: 'L1',
    name: '一线值班 / 服务台',
    trigger: '响应剩余 ≤ 升级阈值（10–60 分钟）',
    notify: '站内消息 + 值班 IM',
    target: '阈值内接管分诊并联系处理组'
  },
  {
    level: 'L2',
    name: '支持组主管 / 二线专家',
    trigger: '响应或解决已超时，或 L1 升级后 15 分钟未接管',
    notify: '电话 + 短信 + 工单提级',
    target: '15 分钟内确认处置方案并回填工单'
  },
  {
    level: 'L3',
    name: '运维经理 / 值班总监',
    trigger: 'P1 超时 30 分钟或影响核心业务',
    notify: '电话 + 重大事件通报群 + CAB 介入',
    target: '启动重大事件指挥，评估变更 / 降级方案'
  }
];

/** 支持组值班表（演示态） */
export const onCallRoster: OnCallShift[] = [
  {
    group: '网络组',
    primary: '陈涛',
    secondary: '张伟',
    escalation: '运维经理 李伟',
    shift: '08:00–20:00',
    extension: '8021'
  },
  {
    group: '系统组',
    primary: '陈涛',
    secondary: '周慧',
    escalation: '运维经理 李伟',
    shift: '08:00–20:00',
    extension: '8022'
  },
  {
    group: 'DBA 组',
    primary: '赵强',
    secondary: '陈涛',
    escalation: '架构负责人 何敏',
    shift: '08:00–20:00',
    extension: '8023'
  },
  {
    group: '设施组',
    primary: '王建国',
    secondary: '刘洋',
    escalation: '机房主管 周成',
    shift: '24 小时轮值',
    extension: '8024'
  }
];

export const serviceCatalog: ServiceCatalogItem[] = [
  {
    id: 'SVC01',
    name: '网络故障',
    type: '事件',
    group: '网络组',
    defaultPriority: 'P1',
    responseMin: 15,
    resolveMin: 120,
    escalateMin: 10
  },
  {
    id: 'SVC02',
    name: '服务器与虚拟化',
    type: '事件',
    group: '系统组',
    defaultPriority: 'P1',
    responseMin: 15,
    resolveMin: 120,
    escalateMin: 10
  },
  {
    id: 'SVC03',
    name: '数据库故障',
    type: '事件',
    group: 'DBA 组',
    defaultPriority: 'P1',
    responseMin: 15,
    resolveMin: 120,
    escalateMin: 10
  },
  {
    id: 'SVC04',
    name: '存储与备份',
    type: '事件',
    group: '存储组',
    defaultPriority: 'P2',
    responseMin: 30,
    resolveMin: 240,
    escalateMin: 20
  },
  {
    id: 'SVC05',
    name: '机房环境',
    type: '事件',
    group: '设施组',
    defaultPriority: 'P2',
    responseMin: 30,
    resolveMin: 240,
    escalateMin: 20
  },
  {
    id: 'SVC06',
    name: '终端与办公设备',
    type: '事件',
    group: '终端支持组',
    defaultPriority: 'P3',
    responseMin: 60,
    resolveMin: 480,
    escalateMin: 30
  },
  {
    id: 'SVC07',
    name: '账号与权限申请',
    type: '服务请求',
    group: '服务台',
    defaultPriority: 'P3',
    responseMin: 60,
    resolveMin: 480,
    escalateMin: 30
  },
  {
    id: 'SVC08',
    name: '资源扩容申请',
    type: '服务请求',
    group: '云平台组',
    defaultPriority: 'P3',
    responseMin: 60,
    resolveMin: 480,
    escalateMin: 30
  },
  {
    id: 'SVC09',
    name: '软件安装与授权',
    type: '服务请求',
    group: '终端支持组',
    defaultPriority: 'P4',
    responseMin: 120,
    resolveMin: 960,
    escalateMin: 60
  },
  {
    id: 'SVC10',
    name: '变更咨询',
    type: '服务请求',
    group: '服务台',
    defaultPriority: 'P4',
    responseMin: 120,
    resolveMin: 960,
    escalateMin: 60
  }
];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 'YYYY-MM-DD HH:mm' + 分钟 → 同格式时间串 */
export function addMinutes(text: string, minutes: number): string {
  const d = new Date(text.replace(' ', 'T'));
  d.setMinutes(d.getMinutes() + minutes);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 与 SLA 计时同一观察基准：种子最晚计时开始时间 2026-12-19 10:05 + 30 分钟 = 10:35 */
export const OBSERVE_BASE = '2026-12-19 10:35';

interface TicketSeed {
  ticketNo: string;
  title: string;
  type: TicketType;
  priority: ItsmPriority;
  status: TicketStatus;
  serviceId: string;
  requester: string;
  dept: string;
  assignee: string;
  channel: ItsmTicket['channel'];
  startTime: string;
  respondedAt?: string;
  resolvedAt?: string;
  asset?: [string, string];
  description: string;
  solution?: string;
}

function buildTicketNotes(seed: TicketSeed, group: string): TicketNote[] {
  const notes: TicketNote[] = [
    {
      time: seed.startTime,
      author: seed.requester,
      type: '创建',
      content: `${seed.channel}渠道提交：${seed.title}`
    }
  ];
  if (seed.respondedAt) {
    notes.push({
      time: seed.respondedAt,
      author: seed.assignee,
      type: '受理',
      content: `${seed.assignee} 已受理，支持组 ${group || '—'} 接管处置`
    });
  }
  if (seed.resolvedAt) {
    notes.push({
      time: seed.resolvedAt,
      author: seed.assignee,
      type: '处置',
      content: seed.solution ?? '已完成处置并提交验证'
    });
  }
  if (seed.status === '已关闭') {
    notes.push({
      time: seed.resolvedAt || seed.startTime,
      author: seed.requester,
      type: '关单',
      content: '申请人确认已解决，工单关闭归档'
    });
  }
  return notes;
}

function buildTicket(seed: TicketSeed, index: number): ItsmTicket {
  const svc = serviceCatalog.find(s => s.id === seed.serviceId);
  const priority = seed.priority;
  const sla = TICKET_SLA[priority];
  const levels = levelFromPriority(priority);
  const serviceGroup = svc?.group ?? '';
  return {
    id: `TK${pad(index + 1)}`,
    ticketNo: seed.ticketNo,
    title: seed.title,
    type: seed.type,
    priority,
    status: seed.status,
    serviceId: seed.serviceId,
    serviceName: svc?.name ?? '',
    requester: seed.requester,
    dept: seed.dept,
    assignee: seed.assignee,
    group: serviceGroup,
    channel: seed.channel,
    startTime: seed.startTime,
    respondedAt: seed.respondedAt ?? '',
    resolvedAt: seed.resolvedAt ?? '',
    responseDue: addMinutes(seed.startTime, sla.response),
    resolveDue: addMinutes(seed.startTime, sla.resolve),
    relatedAssetId: seed.asset?.[0] ?? '',
    relatedAssetName: seed.asset?.[1] ?? '',
    description: seed.description,
    solution: seed.solution,
    impact: levels.impact,
    urgency: levels.urgency,
    majorIncident: seed.type === '事件' && priority === 'P1' && (seed.status === '待受理' || seed.status === '处理中'),
    escalatedLevel: 0,
    notes: buildTicketNotes(seed, serviceGroup)
  };
}

const TICKET_SEEDS: TicketSeed[] = [
  {
    ticketNo: 'INC-20261219-001',
    title: '核心交换机 GE1/0/24 端口拥塞',
    type: '事件',
    priority: 'P1',
    status: '处理中',
    serviceId: 'SVC01',
    requester: '王建国',
    dept: '信息中心',
    assignee: '陈涛',
    channel: '监控告警',
    startTime: '2026-12-19 10:02',
    respondedAt: '2026-12-19 10:09',
    asset: ['SV-IDC-0001', '核心交换机 SW-CORE-01'],
    description: '网管平台告警：核心交换机 GE1/0/24 端口出方向带宽利用率持续高于 92%，抖动增加。'
  },
  {
    ticketNo: 'INC-20261219-002',
    title: '数据库主库连接数持续告警',
    type: '事件',
    priority: 'P1',
    status: '待受理',
    serviceId: 'SVC03',
    requester: '王建国',
    dept: '信息中心',
    assignee: '待分配',
    channel: '监控告警',
    startTime: '2026-12-19 09:55',
    asset: ['SV-IDC-0004', '存储阵列 Storage-01'],
    description: '数据库主库活跃连接数达到最大连接数 85%，业务侧出现偶发连接等待。'
  },
  {
    ticketNo: 'REQ-20261219-001',
    title: '新员工账号与邮箱开通',
    type: '服务请求',
    priority: 'P3',
    status: '处理中',
    serviceId: 'SVC07',
    requester: '孙丽',
    dept: '人事部',
    assignee: '周慧',
    channel: '服务门户',
    startTime: '2026-12-19 09:20',
    respondedAt: '2026-12-19 09:32',
    description: '研发部 3 名新入职员工需要开通域账号、邮箱及内部 OA 权限。'
  },
  {
    ticketNo: 'INC-20261219-003',
    title: '机房 B 区空调回风温度偏高',
    type: '事件',
    priority: 'P2',
    status: '处理中',
    serviceId: 'SVC05',
    requester: '值班巡检',
    dept: '设施运维',
    assignee: '王建国',
    channel: '监控告警',
    startTime: '2026-12-19 08:40',
    respondedAt: '2026-12-19 08:52',
    description: 'B 区精密空调回风温度 32.4℃，高于告警阈值 30℃，需现场确认压缩机运行状态。'
  },
  {
    ticketNo: 'INC-20261218-004',
    title: '办公区打印机无法联网',
    type: '事件',
    priority: 'P3',
    status: '待验证',
    serviceId: 'SVC06',
    requester: '刘洋',
    dept: '行政部',
    assignee: '周慧',
    channel: '电话',
    startTime: '2026-12-18 16:10',
    respondedAt: '2026-12-18 16:22',
    resolvedAt: '2026-12-18 17:05',
    description: '3 楼行政办公区共享打印机离线，终端无法发现设备。',
    solution: '重新配置打印机固定 IP 并刷新 DHCP 保留地址，已恢复打印。'
  },
  {
    ticketNo: 'REQ-20261218-003',
    title: '研发测试环境扩容 8C16G',
    type: '服务请求',
    priority: 'P3',
    status: '处理中',
    serviceId: 'SVC08',
    requester: '赵强',
    dept: '研发部',
    assignee: '陈涛',
    channel: '服务门户',
    startTime: '2026-12-18 14:30',
    respondedAt: '2026-12-18 14:48',
    description: '测试环境 CI Runner 资源不足，申请扩容 8 核 16G 并加入夜间构建队列。'
  },
  {
    ticketNo: 'INC-20261218-003',
    title: '备份任务连续失败',
    type: '事件',
    priority: 'P2',
    status: '已解决',
    serviceId: 'SVC04',
    requester: '监控平台',
    dept: '信息中心',
    assignee: '赵强',
    channel: '监控告警',
    startTime: '2026-12-18 11:05',
    respondedAt: '2026-12-18 11:19',
    resolvedAt: '2026-12-18 12:40',
    description: '夜间全量备份连续两晚失败，报错为备份窗口内并发写入超时。',
    solution: '调整备份并发为 4 并错峰调度，手工触发一次全量备份校验通过。'
  },
  {
    ticketNo: 'INC-20261218-002',
    title: '门户登录偶发超时',
    type: '事件',
    priority: 'P2',
    status: '已解决',
    serviceId: 'SVC02',
    requester: '李敏',
    dept: '研发部',
    assignee: '陈涛',
    channel: '服务门户',
    startTime: '2026-12-18 09:00',
    respondedAt: '2026-12-18 09:12',
    resolvedAt: '2026-12-18 09:58',
    description: '上午 9 点左右多名员工反馈门户登录旋转超时，重试后可恢复。',
    solution: '定位为会话缓存节点连接池耗尽，重启缓存代理并调大连接池上限。'
  },
  {
    ticketNo: 'REQ-20261218-001',
    title: '设计软件许可证申请',
    type: '服务请求',
    priority: 'P4',
    status: '已解决',
    serviceId: 'SVC09',
    requester: '孙丽',
    dept: '市场部',
    assignee: '周慧',
    channel: '服务门户',
    startTime: '2026-12-18 08:30',
    respondedAt: '2026-12-18 09:10',
    resolvedAt: '2026-12-18 13:20',
    description: '市场部新采购 2 套平面设计软件，需要完成授权绑定并安装。',
    solution: '完成许可证服务器绑定并远程安装，已交付使用。'
  },
  {
    ticketNo: 'INC-20261217-004',
    title: '防火墙策略阻断业务访问',
    type: '事件',
    priority: 'P1',
    status: '已解决',
    serviceId: 'SVC01',
    requester: '李敏',
    dept: '研发部',
    assignee: '陈涛',
    channel: '电话',
    startTime: '2026-12-17 11:00',
    respondedAt: '2026-12-17 11:22',
    resolvedAt: '2026-12-17 13:05',
    description: '研发测试环境调用合作方接口被防火墙拦截，影响联调。',
    solution: '核对白名单后临时放通目标地址组，并补充长期策略单。'
  },
  {
    ticketNo: 'INC-20261217-003',
    title: '财务终端蓝屏重启',
    type: '事件',
    priority: 'P3',
    status: '已解决',
    serviceId: 'SVC06',
    requester: '孙丽',
    dept: '财务部',
    assignee: '周慧',
    channel: '电话',
    startTime: '2026-12-17 09:30',
    respondedAt: '2026-12-17 09:42',
    resolvedAt: '2026-12-17 11:10',
    description: '财务部 2 台终端更新后频繁蓝屏，错误码指向显示驱动。',
    solution: '回滚显卡驱动至稳定版本并关闭自动更新，观察无复现。'
  },
  {
    ticketNo: 'INC-20261217-002',
    title: 'VPN 账号无法登录',
    type: '事件',
    priority: 'P3',
    status: '已解决',
    serviceId: 'SVC07',
    requester: '赵强',
    dept: '研发部',
    assignee: '周慧',
    channel: '服务门户',
    startTime: '2026-12-17 14:10',
    respondedAt: '2026-12-17 14:25',
    resolvedAt: '2026-12-17 15:00',
    description: '出差员工 VPN 登录提示证书过期，无法接入内网。',
    solution: '重新签发客户端证书并更新本地 VPN 配置，登录恢复正常。'
  },
  {
    ticketNo: 'INC-20261216-002',
    title: '存储阵列磁盘预警',
    type: '事件',
    priority: 'P2',
    status: '已解决',
    serviceId: 'SVC04',
    requester: '监控平台',
    dept: '信息中心',
    assignee: '赵强',
    channel: '监控告警',
    startTime: '2026-12-16 22:10',
    respondedAt: '2026-12-16 23:05',
    resolvedAt: '2026-12-16 23:50',
    description: '存储阵列 12 号盘出现介质错误计数增长，触发预警。',
    solution: '更换故障磁盘并完成热备重建，阵列状态恢复正常。'
  },
  {
    ticketNo: 'REQ-20261216-001',
    title: '会议室大屏接入网络',
    type: '服务请求',
    priority: 'P3',
    status: '已关闭',
    serviceId: 'SVC01',
    requester: '刘洋',
    dept: '行政部',
    assignee: '陈涛',
    channel: '服务门户',
    startTime: '2026-12-16 10:00',
    respondedAt: '2026-12-16 10:12',
    resolvedAt: '2026-12-16 11:20',
    description: '3 楼大会议室新增无线投屏设备，需要开通有线端口与访客网段。',
    solution: '开通有线端口并绑定访客 VLAN，投屏验证通过，用户已确认关闭。'
  },
  {
    ticketNo: 'INC-20261215-003',
    title: '核心交换机 CPU 告警',
    type: '事件',
    priority: 'P1',
    status: '已解决',
    serviceId: 'SVC01',
    requester: '监控平台',
    dept: '信息中心',
    assignee: '陈涛',
    channel: '监控告警',
    startTime: '2026-12-15 14:20',
    respondedAt: '2026-12-15 14:28',
    resolvedAt: '2026-12-15 15:40',
    description: '核心交换机 CPU 5 分钟均值超过 80%，伴随广播报文升高。',
    solution: '定位为环路引起的广播风暴，关闭异常接入端口后恢复。'
  },
  {
    ticketNo: 'INC-20261215-002',
    title: 'UPS 电池组巡检告警',
    type: '事件',
    priority: 'P2',
    status: '已解决',
    serviceId: 'SVC05',
    requester: '值班巡检',
    dept: '设施运维',
    assignee: '王建国',
    channel: '监控告警',
    startTime: '2026-12-15 09:10',
    respondedAt: '2026-12-15 09:25',
    resolvedAt: '2026-12-15 11:20',
    description: 'UPS 电池组第 3 串单体电压偏低，巡检告警。',
    solution: '均衡充电后单体电压恢复，已安排下次巡检重点复核。'
  },
  {
    ticketNo: 'INC-20261214-002',
    title: '机房漏水传感器误报',
    type: '事件',
    priority: 'P3',
    status: '已解决',
    serviceId: 'SVC05',
    requester: '值班巡检',
    dept: '设施运维',
    assignee: '王建国',
    channel: '监控告警',
    startTime: '2026-12-14 16:00',
    respondedAt: '2026-12-14 16:15',
    resolvedAt: '2026-12-14 17:30',
    description: 'A 区漏水传感器触发，现场确认无漏水。',
    solution: '清理传感器探头凝露并重新标定，告警恢复。'
  },
  {
    ticketNo: 'REQ-20261214-001',
    title: '部门共享盘扩容',
    type: '服务请求',
    priority: 'P3',
    status: '已关闭',
    serviceId: 'SVC04',
    requester: '刘洋',
    dept: '行政部',
    assignee: '赵强',
    channel: '服务门户',
    startTime: '2026-12-14 10:00',
    respondedAt: '2026-12-14 10:10',
    resolvedAt: '2026-12-14 12:00',
    description: '行政部共享盘剩余空间不足 10%，申请扩容 500GB。',
    solution: '在线扩容 500GB 并迁移归档目录，用户确认后关闭。'
  },
  {
    ticketNo: 'INC-20261213-001',
    title: '互联网出口丢包',
    type: '事件',
    priority: 'P1',
    status: '已解决',
    serviceId: 'SVC01',
    requester: '监控平台',
    dept: '信息中心',
    assignee: '陈涛',
    channel: '监控告警',
    startTime: '2026-12-13 08:50',
    respondedAt: '2026-12-13 09:05',
    resolvedAt: '2026-12-13 10:30',
    description: '互联网出口链路丢包率升至 3%，外部访问偶发失败。',
    solution: '切换备用出口链路并更换光模块，丢包恢复正常。'
  }
];

const tickets = TICKET_SEEDS.map(buildTicket);

const problems: ItsmProblem[] = [
  {
    id: 'PB01',
    problemNo: 'PRB-20261219-001',
    title: '核心交换机端口间歇拥塞',
    status: '分析中',
    owner: '陈涛',
    rootCause: '',
    workaround: '对 GE1/0/24 临时限速并分流至备用端口',
    createdAt: '2026-12-19 10:15',
    relatedTicketNos: ['INC-20261219-001']
  },
  {
    id: 'PB02',
    problemNo: 'PRB-20261218-001',
    title: '互联网出口周期性丢包',
    status: '已解决',
    owner: '陈涛',
    rootCause: '出口光模块老化导致误码率升高',
    workaround: '切换备用出口链路',
    createdAt: '2026-12-18 15:00',
    relatedTicketNos: ['INC-20261217-004', 'INC-20261213-001']
  },
  {
    id: 'PB03',
    problemNo: 'PRB-20261217-001',
    title: '办公终端蓝屏集中出现',
    status: '已定位',
    owner: '周慧',
    rootCause: '显卡驱动版本存在缺陷',
    workaround: '回滚驱动并关闭自动更新',
    createdAt: '2026-12-17 11:30',
    relatedTicketNos: ['INC-20261217-003']
  },
  {
    id: 'PB04',
    problemNo: 'PRB-20261216-001',
    title: '备份窗口内任务失败率升高',
    status: '已解决',
    owner: '赵强',
    rootCause: '夜间备份并发超过存储带宽上限',
    workaround: '错峰调度并限制并发为 4',
    createdAt: '2026-12-16 14:00',
    relatedTicketNos: ['INC-20261218-003']
  }
];

const knowledge: ItsmKnowledge[] = [
  {
    id: 'KB01',
    kbNo: 'KB-20261219-001',
    title: '核心交换机端口拥塞排查手册',
    category: '网络',
    summary: '端口利用率告警的确认步骤、限流与分流处置、备用端口切换。',
    status: '已发布',
    author: '陈涛',
    views: 128,
    updatedAt: '2026-12-19 10:20'
  },
  {
    id: 'KB02',
    kbNo: 'KB-20261218-002',
    title: '数据库连接数告警处置流程',
    category: '数据库',
    summary: '定位长事务与连接泄漏、连接池参数调整、业务侧降级方案。',
    status: '已发布',
    author: '陈涛',
    views: 96,
    updatedAt: '2026-12-18 16:40'
  },
  {
    id: 'KB03',
    kbNo: 'KB-20261217-001',
    title: '办公终端蓝屏与驱动回滚指引',
    category: '终端',
    summary: '识别驱动冲突蓝屏错误码、设备管理器回滚驱动、关闭自动更新。',
    status: '已发布',
    author: '周慧',
    views: 74,
    updatedAt: '2026-12-17 12:00'
  },
  {
    id: 'KB04',
    kbNo: 'KB-20261215-001',
    title: '机房精密空调高温应急处置',
    category: '设施',
    summary: '回风温度超阈值时的现场检查顺序、临时降温措施与上报口径。',
    status: '已发布',
    author: '王建国',
    views: 63,
    updatedAt: '2026-12-15 18:10'
  },
  {
    id: 'KB05',
    kbNo: 'KB-20261214-001',
    title: '备份失败常见原因与排查步骤',
    category: '存储',
    summary: '备份窗口冲突、并发超限、介质错误的排查顺序与验证方法。',
    status: '已发布',
    author: '赵强',
    views: 51,
    updatedAt: '2026-12-14 15:20'
  },
  {
    id: 'KB06',
    kbNo: 'KB-20261219-002',
    title: '新员工账号开通标准流程',
    category: '服务台',
    summary: '入职名单收集、域账号与邮箱创建、权限模板套用与交付确认。',
    status: '草稿',
    author: '周慧',
    views: 0,
    updatedAt: '2026-12-19 09:40'
  }
];

const PROBLEM_META: Record<string, Partial<ItsmProblem>> = {
  PB01: {
    priority: '高',
    knownError: false,
    permanentFix: '评估端口扩容或重新规划上联聚合，替换后关闭问题单',
    updatedAt: '2026-12-19 10:15',
    targetDate: '2026-12-22'
  },
  PB02: {
    priority: '中',
    knownError: true,
    permanentFix: '更换老化光模块，并将出口光功率纳入月度巡检',
    updatedAt: '2026-12-18 17:30',
    targetDate: '2026-12-20'
  },
  PB03: {
    priority: '中',
    knownError: true,
    permanentFix: '统一回滚显卡驱动并锁定终端驱动版本白名单',
    updatedAt: '2026-12-17 15:10',
    targetDate: '2026-12-21'
  },
  PB04: {
    priority: '中',
    knownError: true,
    permanentFix: '备份并发上限固化到配置模板，错峰窗口纳入变更校验',
    updatedAt: '2026-12-16 18:20',
    targetDate: '2026-12-22'
  }
};
problems.forEach(p => Object.assign(p, PROBLEM_META[p.id]));

export const itsmDemo = reactive({
  tickets,
  problems,
  knowledge
});

const KNOWLEDGE_CONTENT: Record<string, { content: string; tags: string[]; linkedProblemNo?: string }> = {
  KB01: {
    tags: ['网络', '交换机', '端口拥塞', 'SOP'],
    linkedProblemNo: 'PRB-20261219-001',
    content:
      '【适用场景】\n核心 / 汇聚交换机端口利用率持续超过 85%，伴随丢包或抖动告警。\n\n【排查步骤】\n1. 登录网管平台核对端口 5 分钟平均利用率与错误包计数；\n2. 执行 display interface brief 确认对端链路与协商速率；\n3. 检查是否为环路或广播风暴导致，必要时关闭异常接入端口；\n4. 核对近期变更记录，确认是否存在端口调整或批量任务。\n\n【临时处置】\n对拥塞端口配置临时限速，或将部分业务流量分流至备用聚合链路。\n\n【预防建议】\n将端口利用率 80% 纳入容量预警阈值，并每季度复盘上联带宽规划。'
  },
  KB02: {
    tags: ['数据库', '连接池', '长事务'],
    linkedProblemNo: 'PRB-20261218-001',
    content:
      '【适用场景】\n数据库主库活跃连接数接近最大连接数，业务出现偶发连接等待。\n\n【排查步骤】\n1. 查询 pg_stat_activity 定位长时间 idle in transaction 会话；\n2. 核对应用连接池配置与峰值 QPS 是否匹配；\n3. 检查是否存在慢 SQL 或未释放连接。\n\n【处置措施】\n终止异常长事务，临时调大连接池上限，并通知业务侧降级非核心查询。\n\n【后续动作】\n修复连接泄漏点并补充连接数达到 80% 的预警规则。'
  },
  KB03: {
    tags: ['终端', '蓝屏', '驱动回滚'],
    linkedProblemNo: 'PRB-20261217-001',
    content:
      '【适用场景】\n办公终端系统更新后频繁蓝屏，错误码指向显示驱动冲突。\n\n【处置步骤】\n1. 进入安全模式卸载最近更新的显卡驱动；\n2. 安装已验证的稳定版本驱动；\n3. 在组策略中关闭该驱动类别的自动更新；\n4. 重启并观察 24 小时确认无复现。\n\n【预防建议】\n终端驱动纳入统一版本白名单，批量更新前先在测试终端验证。'
  },
  KB04: {
    tags: ['设施', '精密空调', '高温应急'],
    content:
      '【适用场景】\n机房区域回风温度超过 30℃ 阈值或精密空调告警。\n\n【现场检查】\n1. 确认精密空调压缩机、风机运行状态与告警代码；\n2. 检查机柜前后门封闭与冷热通道隔离情况；\n3. 确认是否有临时增容设备导致热负荷突增。\n\n【应急措施】\n启用备用空调并临时增加移动送风，必要时对非核心设备降载。\n\n【上报口径】\n5 分钟内同步设施组与值班经理，15 分钟未恢复升级 L2。'
  },
  KB05: {
    tags: ['存储', '备份', '并发'],
    linkedProblemNo: 'PRB-20261216-001',
    content:
      '【适用场景】\n夜间全量备份连续失败，报错集中于并发写入超时或介质错误。\n\n【排查步骤】\n1. 查看备份作业日志确认失败任务与错误类型；\n2. 核对备份窗口内是否存在其他高 IO 任务；\n3. 检查存储阵列磁盘健康与链路状态。\n\n【处置措施】\n限制备份并发为 4 并错峰调度，手工触发全量备份校验数据完整性。'
  },
  KB06: {
    tags: ['服务台', '账号', '入职'],
    content:
      '【服务范围】\n新员工域账号、邮箱、OA 权限的统一开通。\n\n【流程步骤】\n1. 收集入职名单与岗位权限模板；\n2. 创建域账号并同步邮箱；\n3. 按岗位模板分配 OA 权限；\n4. 向申请人发送交付确认并提醒首次登录修改密码。\n\n【时效承诺】\n提交后 3 个工作日内完成开通。'
  }
};
knowledge.forEach(k => Object.assign(k, KNOWLEDGE_CONTENT[k.id] ?? { content: '', tags: [] }));

serviceCatalog.forEach(s => {
  const meta = SERVICE_META[s.id];
  if (meta) Object.assign(s, meta);
});

/** 服务关键词 → 推荐知识（编号匹配） */
export function suggestKnowledge(serviceName: string): ItsmKnowledge[] {
  const keywordMap: [RegExp, string[]][] = [
    [/网络|交换机|防火墙|丢包/, ['KB01']],
    [/数据库/, ['KB02']],
    [/终端|蓝屏|办公/, ['KB03']],
    [/机房|空调|环境/, ['KB04']],
    [/存储|备份/, ['KB05']],
    [/账号|新员工|权限/, ['KB06']]
  ];
  const hit = keywordMap.find(([re]) => re.test(serviceName));
  const ids = hit ? hit[1] : ['KB02'];
  return knowledge.filter(k => ids.includes(k.id));
}

export interface TicketSlaState {
  text: string;
  tone: 'success' | 'warning' | 'error' | 'info';
  breached: boolean;
}

/** 按观察基准计算工单 SLA 状态：已解决看是否超期；未解决看响应/解决剩余（升级阈值内标临期） */
export function ticketSlaState(ticket: ItsmTicket, nowText: string): TicketSlaState {
  const now = Date.parse(nowText.replace(' ', 'T'));
  const parse = (text: string): number => (text ? Date.parse(text.replace(' ', 'T')) : 0);
  const grade = ticket.priority;
  const escalate = TICKET_SLA[grade].escalate;
  const responseDue = parse(ticket.responseDue);
  const resolveDue = parse(ticket.resolveDue);
  // 已填写解决时间即以解决时刻判定（含「待验证」状态），不再按观察时钟继续计时
  if (ticket.resolvedAt) {
    const resolved = parse(ticket.resolvedAt);
    const responded = parse(ticket.respondedAt);
    const breached = resolved > resolveDue || (responded && responded > responseDue);
    return breached
      ? { text: '超时达成', tone: 'warning', breached: true }
      : { text: 'SLA 达成', tone: 'success', breached: false };
  }
  if (!ticket.respondedAt) {
    const remain = Math.round((responseDue - now) / 60000);
    if (remain < 0) return { text: `响应超时 ${-remain} 分`, tone: 'error', breached: true };
    if (remain <= escalate) return { text: `响应剩余 ${remain} 分`, tone: 'warning', breached: false };
    return { text: `响应剩余 ${remain} 分`, tone: 'info', breached: false };
  }
  const remain = Math.round((resolveDue - now) / 60000);
  if (remain < 0) return { text: `解决超时 ${-remain} 分`, tone: 'error', breached: true };
  if (remain <= escalate * 2) return { text: `解决剩余 ${remain} 分`, tone: 'warning', breached: false };
  return { text: `解决剩余 ${remain} 分`, tone: 'info', breached: false };
}
