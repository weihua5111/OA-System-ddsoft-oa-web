/**
 * 20261228-chenweihua
 * 预约演示内存库种子数据：覆盖服务/资源/时段/订单/凭证/工作台/排队/后台配置全量接口。
 *
 * 依赖：无（Api.Reservation 为全局类型）
 * 被依赖：store.ts
 * 约束：所有日期相对「今天」生成，保证演示数据永远不是过期日期；不请求任何网络资源。
 */
import type { DemoKbRow, DemoOrderRow, DemoServiceRow, ReservationDemoDb } from './types';

type BizForm = Api.Reservation.BizForm;
type OrderStatus = Api.Reservation.OrderStatus;
type QrMode = Api.Reservation.QrMode;
type SlotMode = Api.Reservation.SlotMode;

/* ---------------- 日期工具 ---------------- */

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function fmtDay(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function fmtDateTime(d: Date): string {
  return `${fmtDay(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function dayAt(offset: number, hour = 9, minute = 0): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export function todayStr(): string {
  return fmtDay(new Date());
}

/* ---------------- 状态口径（与 portal-copy.ts 兜底表一致） ---------------- */

export const STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  submitted: '待受理',
  accepted: '已受理',
  assigned: '待受约人确认',
  provider_confirmed: '受约人已确认',
  confirmed: '预约成立',
  pending_payment: '待支付',
  pending_service_form: '待填服务表单',
  ready: '待开始',
  servicing: '服务中',
  finished: '待结果确认',
  result_confirmed: '待评价',
  completed: '已完成',
  cancelled: '已取消',
  rejected: '已驳回',
  noshow: '已爽约',
  expired: '已过期',
  passed: '已过号'
};

export const STATUS_COLORS: Record<string, string> = {
  draft: '#94A3B8',
  submitted: '#B45309',
  accepted: '#0EA5E9',
  assigned: '#0EA5E9',
  provider_confirmed: '#0EA5E9',
  confirmed: '#0EA5E9',
  pending_payment: '#B45309',
  pending_service_form: '#B45309',
  ready: '#0EA5E9',
  servicing: '#0EA5E9',
  finished: '#0EA5E9',
  result_confirmed: '#0EA5E9',
  completed: '#16A34A',
  cancelled: '#94A3B8',
  rejected: '#DC2626',
  noshow: '#DC2626',
  expired: '#94A3B8',
  passed: '#94A3B8'
};

const STATUS_RANK: Record<string, number> = {
  draft: 0,
  submitted: 1,
  accepted: 2,
  assigned: 3,
  provider_confirmed: 4,
  confirmed: 5,
  pending_payment: 6,
  pending_service_form: 7,
  ready: 8,
  servicing: 9,
  finished: 10,
  result_confirmed: 11,
  completed: 12
};

/* ---------------- 门户配置 ---------------- */

const NAV_LABELS: Record<string, string> = {
  home: '首页',
  services: '服务广场',
  my: '我的预约',
  todo: '待办',
  workbench: '工作台',
  knowledge: '帮助',
  service_form: '服务表单',
  result_form: '结果录入',
  attachments: '附件',
  provider_pending_confirm: '待我确认',
  provider_pending_service: '待我服务',
  provider_serving: '服务中',
  provider_finished: '已完成',
  wb_pending_accept: '待受理',
  wb_pending_dispatch: '待派单',
  wb_sla_warn: '超时预警',
  my_booking: '我的预约',
  my_signup: '我的报名',
  my_workorder: '我的工单',
  my_repair: '我的维修',
  my_onsite: '我的服务'
};

const ACTION_LABELS: Record<string, string> = {
  submit: '提交预约',
  book: '立即预约',
  cancel: '取消预约',
  reschedule: '改期',
  confirm: '确认',
  review: '评价',
  detail: '查看详情',
  checkin: '签到',
  pay: '去支付',
  dispatch: '派单',
  start: '开始服务',
  finish: '结束服务',
  grab: '抢单',
  transfer: '转派',
  reason: '原因',
  execute_submit: '提交',
  accept: '受理',
  reject: '受理驳回',
  reject_approval: '审批驳回',
  provider_reject: '受约人拒单'
};

const STATUS_LABEL_PAIRS = Object.fromEntries(
  Object.entries(STATUS_LABELS).map(([key, label]) => [key, { label, color: STATUS_COLORS[key] }])
);

interface PortalSeed {
  key: string;
  bizForm: BizForm;
  siteName: string;
  subtitle: string;
  brand: string;
  accent: string;
  heroTitle: string;
  heroSubtitle: string;
  notice: string;
}

const PORTAL_SEEDS: PortalSeed[] = [
  {
    key: 'booking',
    bizForm: 'booking',
    siteName: '综合预约中心',
    subtitle: '会议室 · 行政服务 · 访客来访一站式预约',
    brand: '#2563EB',
    accent: '#0EA5E9',
    heroTitle: '欢迎使用综合预约服务',
    heroSubtitle: '在线选时段、提交申请、实时查看预约进度',
    notice: '预约成功后请于开始前 30 分钟到场签到，逾期将自动释放名额。'
  },
  {
    key: 'signup',
    bizForm: 'signup',
    siteName: '活动报名中心',
    subtitle: '培训 · 发布会 · 员工活动一键报名',
    brand: '#7C3AED',
    accent: '#A855F7',
    heroTitle: '发现更多精彩活动',
    heroSubtitle: '浏览开放中的活动，名额有限先报先得',
    notice: '报名成功后如需取消，请在活动开始前 24 小时操作。'
  },
  {
    key: 'workorder',
    bizForm: 'workorder',
    siteName: 'IT 工单中心',
    subtitle: '桌面运维 · 系统支持在线提单',
    brand: '#0891B2',
    accent: '#06B6D4',
    heroTitle: 'IT 服务台',
    heroSubtitle: '提交工单，工程师将按 SLA 时限响应处理',
    notice: '紧急故障请优先选择「紧急」优先级并注明影响范围。'
  },
  {
    key: 'repair',
    bizForm: 'repair',
    siteName: '设施报修中心',
    subtitle: '水电 · 空调 · 网络设施快速报修',
    brand: '#EA580C',
    accent: '#F97316',
    heroTitle: '设施报修服务',
    heroSubtitle: '拍照描述故障，维保师傅上门处理',
    notice: '报修后请保持电话畅通，师傅上门前会电话联系。'
  },
  {
    key: 'onsite',
    bizForm: 'onsite',
    siteName: '上门服务中心',
    subtitle: '保洁 · 安装 · 上门服务预约',
    brand: '#16A34A',
    accent: '#22C55E',
    heroTitle: '上门服务预约',
    heroSubtitle: '选择服务与时段，专业人员按时上门',
    notice: '请确保上门地址在服务范围内，超范围将无法派单。'
  }
];

const QUICK_ENTRY_ROUTES: Record<string, string[]> = {
  booking: ['/reservation', '/reservation/my', '/reservation/book'],
  signup: ['/reservation', '/reservation/my', '/reservation/registration'],
  workorder: ['/reservation', '/reservation/my', '/reservation/knowledge'],
  repair: ['/reservation', '/reservation/my', '/reservation/knowledge'],
  onsite: ['/reservation', '/reservation/my', '/reservation/book']
};

function makePortal(seed: PortalSeed): Api.Reservation.PortalAdmin {
  return {
    id: `portal-${seed.key}`,
    portalKey: seed.key,
    bizForm: seed.bizForm,
    siteName: seed.siteName,
    siteSubtitle: seed.subtitle,
    brandColor: seed.brand,
    accentColor: seed.accent,
    colorTokens: {
      primary: seed.brand,
      accent: seed.accent,
      sidebarBg: '#0F172A',
      text: '#0F172A',
      border: '#E8ECF2'
    },
    themeMode: 'follow',
    radiusStyle: 'rounded',
    density: 'compact',
    heroTitle: seed.heroTitle,
    heroSubtitle: seed.heroSubtitle,
    bannerUrls: [],
    noticeText: seed.notice,
    quickEntries: (QUICK_ENTRY_ROUTES[seed.key] ?? []).map((route, idx) => ({
      bizForm: seed.bizForm,
      icon: ['calendar', 'list', 'plus'][idx] ?? 'calendar',
      title: NAV_LABELS[['services', 'my', 'todo'][idx] ?? 'services'] ?? '入口',
      route
    })),
    layoutBlocks: [
      { type: 'banner', enabled: true, order: 1 },
      { type: 'quickEntries', enabled: true, order: 2 },
      { type: 'serviceList', enabled: true, order: 3 },
      { type: 'notice', enabled: true, order: 4 }
    ],
    navLabels: { ...NAV_LABELS },
    actionLabels: { ...ACTION_LABELS },
    statusLabels: { ...STATUS_LABEL_PAIRS },
    loginBgUrl: '',
    welcomeText: seed.heroTitle,
    termsText: '预约即表示同意《预约服务使用条款》'
  };
}

/* ---------------- 场景 / 目录 / 服务 / 资源 ---------------- */

const SCENE_SEEDS = [
  { id: 'scene-meeting', name: '会议室预约', remark: '会议室、报告厅等空间预约', status: 'enabled' },
  { id: 'scene-admin', name: '行政服务', remark: '体检、班车等行政服务', status: 'enabled' },
  { id: 'scene-training', name: '培训活动', remark: '内部培训与活动报名', status: 'enabled' },
  { id: 'scene-it', name: '技术运维', remark: 'IT 支持与运维工单', status: 'enabled' },
  { id: 'scene-facility', name: '设施报修', remark: '水电空调网络设施报修', status: 'enabled' },
  { id: 'scene-onsite', name: '上门服务', remark: '保洁安装等上门服务', status: 'enabled' },
  { id: 'scene-visit', name: '访客接待', remark: '外部访客来访预约', status: 'enabled' }
];

const CATALOG_SEEDS = [
  { id: 'catalog-booking', name: '基础预约包', remark: '适用于会议空间与行政预约', status: 'enabled' },
  { id: 'catalog-signup', name: '活动报名包', remark: '适用于培训与活动报名', status: 'enabled' },
  { id: 'catalog-workorder', name: '工单处理包', remark: '适用于 IT 工单', status: 'enabled' },
  { id: 'catalog-repair', name: '报修维保包', remark: '适用于设施报修', status: 'enabled' },
  { id: 'catalog-onsite', name: '上门服务包', remark: '适用于上门服务', status: 'enabled' }
];

interface ServiceSeed {
  id: string;
  name: string;
  bizForm: BizForm;
  sceneId: string;
  slotMode: SlotMode;
  resourceType: Api.Reservation.ResourceType;
  summary: string;
  description: string;
  status?: string;
  portalKey: string;
  runtime?: Partial<Api.Reservation.ServiceRuntimeConfig>;
}

const SERVICE_SEEDS: ServiceSeed[] = [
  {
    id: '1',
    name: '三楼会议室预约',
    bizForm: 'booking',
    sceneId: 'scene-meeting',
    slotMode: 'interval',
    resourceType: 'asset',
    summary: '8-12 人小会议室，支持视频会议',
    description: '适用于日常会议、项目讨论等场景，会议室内配备投屏与视频会议设备。',
    portalKey: 'booking',
    runtime: {
      needDispatch: false,
      needDoubleConfirm: false,
      needStart: false,
      needFinish: false,
      needResultConfirm: true,
      needReview: true,
      qrMode: 'dynamic',
      credentialType: 'service_voucher'
    }
  },
  {
    id: '2',
    name: '多功能报告厅预约',
    bizForm: 'booking',
    sceneId: 'scene-meeting',
    slotMode: 'session',
    resourceType: 'asset',
    summary: '可容纳 120 人，含舞台灯光音响',
    description: '适合举办发布会、培训讲座等大型活动，需提前一天完成场地审批。',
    portalKey: 'booking',
    runtime: {
      needApproval: true,
      needDispatch: true,
      needDoubleConfirm: true,
      needStart: true,
      needFinish: true,
      needResultConfirm: true,
      needReview: true,
      qrMode: 'static_inline',
      credentialType: 'registration_ticket'
    }
  },
  {
    id: '3',
    name: '年度健康体检',
    bizForm: 'booking',
    sceneId: 'scene-admin',
    slotMode: 'quota',
    resourceType: 'person',
    summary: '员工年度体检，每日限 20 人',
    description: '体检中心统一安排，预约后请空腹前往。',
    portalKey: 'booking',
    runtime: { needDispatch: false, needStart: false, needFinish: false, credentialType: 'service_voucher' }
  },
  {
    id: '4',
    name: '新员工入职培训',
    bizForm: 'signup',
    sceneId: 'scene-training',
    slotMode: 'session',
    resourceType: 'virtual',
    summary: '每月一期，入职必修课程',
    description: '涵盖企业文化、规章制度、办公系统使用等内容。',
    portalKey: 'signup',
    runtime: {
      needAccept: true,
      needDispatch: false,
      needDoubleConfirm: false,
      needStart: true,
      needFinish: true,
      needResultConfirm: false,
      needReview: true,
      credentialType: 'registration_ticket'
    }
  },
  {
    id: '5',
    name: '产品发布会报名',
    bizForm: 'signup',
    sceneId: 'scene-training',
    slotMode: 'quota',
    resourceType: 'virtual',
    summary: '季度产品发布，名额 80 人',
    description: '面向全员开放，报名后凭电子票入场。',
    portalKey: 'signup',
    runtime: {
      needDispatch: false,
      needDoubleConfirm: false,
      needStart: false,
      needFinish: false,
      qrMode: 'dynamic',
      credentialType: 'registration_ticket'
    }
  },
  {
    id: '6',
    name: 'IT 桌面运维工单',
    bizForm: 'workorder',
    sceneId: 'scene-it',
    slotMode: 'interval',
    resourceType: 'person',
    summary: '电脑故障、软件安装、账号权限',
    description: '提交后由 IT 服务台受理并派单给运维工程师。',
    portalKey: 'workorder',
    runtime: {
      needAccept: true,
      needDispatch: true,
      needDoubleConfirm: true,
      needServiceForm: true,
      needStart: true,
      needFinish: true,
      needResultConfirm: true,
      needReview: true,
      credentialType: 'service_voucher'
    }
  },
  {
    id: '7',
    name: '网络故障报修',
    bizForm: 'repair',
    sceneId: 'scene-facility',
    slotMode: 'interval',
    resourceType: 'person',
    summary: '断网、网速慢、Wi-Fi 无法连接',
    description: '请描述故障现象与所在位置，维修师傅将按 SLA 时限响应。',
    portalKey: 'repair',
    runtime: {
      needAccept: true,
      needDispatch: true,
      needDoubleConfirm: true,
      needServiceForm: true,
      needStart: true,
      needFinish: true,
      needResultConfirm: true,
      needReview: true,
      credentialType: 'service_voucher'
    }
  },
  {
    id: '8',
    name: '空调维保报修',
    bizForm: 'repair',
    sceneId: 'scene-facility',
    slotMode: 'interval',
    resourceType: 'asset',
    summary: '空调不制冷、异响、漏水',
    description: '适用于办公区中央空调及独立空调的故障报修。',
    portalKey: 'repair',
    runtime: {
      needAccept: true,
      needDispatch: true,
      needDoubleConfirm: true,
      needServiceForm: true,
      needStart: true,
      needFinish: true,
      needResultConfirm: true,
      needReview: true,
      credentialType: 'service_voucher'
    }
  },
  {
    id: '9',
    name: '保洁上门服务',
    bizForm: 'onsite',
    sceneId: 'scene-onsite',
    slotMode: 'interval',
    resourceType: 'person',
    summary: '办公室日常保洁、开荒保洁',
    description: '按预约时段上门保洁，请提前清理贵重物品。',
    portalKey: 'onsite',
    runtime: {
      needDispatch: true,
      needDoubleConfirm: true,
      needStart: true,
      needFinish: true,
      needResultConfirm: true,
      needReview: true,
      credentialType: 'service_voucher'
    }
  },
  {
    id: '10',
    name: '设备上门安装',
    bizForm: 'onsite',
    sceneId: 'scene-onsite',
    slotMode: 'session',
    resourceType: 'person',
    summary: '办公设备安装调试上门服务',
    description: '适用于打印机、投影仪等设备的安装与调试。',
    portalKey: 'onsite',
    runtime: {
      needDispatch: true,
      needDoubleConfirm: true,
      needServiceForm: true,
      needStart: true,
      needFinish: true,
      needResultConfirm: true,
      needReview: true,
      credentialType: 'service_voucher'
    }
  },
  {
    id: '11',
    name: '公司班车预约',
    bizForm: 'booking',
    sceneId: 'scene-admin',
    slotMode: 'quota',
    resourceType: 'virtual',
    summary: '通勤班车 A/B 线座位预约',
    description: '每日发车前 2 小时截止预约，凭预约记录上车。',
    portalKey: 'booking',
    runtime: { needDispatch: false, needStart: false, needFinish: false, credentialType: 'registration_ticket' }
  },
  {
    id: '12',
    name: '访客来访预约',
    bizForm: 'booking',
    sceneId: 'scene-visit',
    slotMode: 'interval',
    resourceType: 'person',
    summary: '外部访客登记与临时通行证',
    description: '预约成功后生成访客通行证二维码，访客凭码通过门禁。',
    portalKey: 'booking',
    runtime: {
      needDispatch: false,
      needDoubleConfirm: true,
      allowReschedule: true,
      credentialType: 'visitor_pass',
      qrMode: 'dynamic'
    }
  }
];

const RESOURCE_SEEDS: Array<Api.Reservation.Resource & Record<string, unknown> & { status: string }> = [
  {
    id: 'r-room-301',
    serviceId: '1',
    name: '三楼 301 会议室',
    resourceType: 'asset',
    resourceKind: 'room',
    tagNames: ['容纳 12 人', '视频会议'],
    summary: '三楼东侧，含投影与白板',
    status: 'enabled'
  },
  {
    id: 'r-room-302',
    serviceId: '1',
    name: '三楼 302 会议室',
    resourceType: 'asset',
    resourceKind: 'room',
    tagNames: ['容纳 8 人'],
    summary: '三楼西侧，小型讨论室',
    status: 'enabled'
  },
  {
    id: 'r-hall',
    serviceId: '2',
    name: '多功能报告厅',
    resourceType: 'asset',
    resourceKind: 'site',
    tagNames: ['容纳 120 人', '舞台灯光'],
    summary: '一楼大厅，适合大型活动',
    status: 'enabled'
  },
  {
    id: 'r-equip-projector',
    serviceId: '2',
    name: '移动投影仪',
    resourceType: 'asset',
    resourceKind: 'equipment',
    tagNames: ['4K 高清'],
    summary: '可移动使用',
    status: 'enabled'
  },
  {
    id: 'r-staff-nurse',
    serviceId: '3',
    name: '体检护士团队',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['医护', '体检'],
    summary: '负责现场体检引导与采血',
    status: 'enabled'
  },
  {
    id: 'r-staff-trainer',
    serviceId: '4',
    name: '培训讲师团队',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['讲师', '入职培训'],
    summary: '负责新员工入职课程',
    status: 'enabled'
  },
  {
    id: 'r-staff-it-zhang',
    serviceId: '6',
    name: '张伟（运维工程师）',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['桌面运维', '网络'],
    summary: '负责总部办公区 IT 支持',
    status: 'enabled'
  },
  {
    id: 'r-staff-it-li',
    serviceId: '6',
    name: '李娜（运维工程师）',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['桌面运维', '系统'],
    summary: '负责研发区 IT 支持',
    status: 'enabled'
  },
  {
    id: 'r-staff-network',
    serviceId: '7',
    name: '网络维修班组',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['网络', '弱电'],
    summary: '负责园区网络故障处理',
    status: 'enabled'
  },
  {
    id: 'r-staff-repair-wang',
    serviceId: '8',
    name: '王强（维修技师）',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['空调', '水电'],
    summary: '负责空调与水电设施维修',
    status: 'enabled'
  },
  {
    id: 'r-staff-clean-zhao',
    serviceId: '9',
    name: '赵敏（保洁员）',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['保洁', '开荒'],
    summary: '负责办公区日常保洁',
    status: 'enabled'
  },
  {
    id: 'r-staff-install-chen',
    serviceId: '10',
    name: '陈刚（安装工程师）',
    resourceType: 'person',
    resourceKind: 'person',
    tagNames: ['安装', '调试'],
    summary: '负责设备上门安装调试',
    status: 'enabled'
  },
  {
    id: 'r-bus-a',
    serviceId: '11',
    name: '通勤班车 A 线',
    resourceType: 'virtual',
    resourceKind: 'vehicle',
    tagNames: ['45 座'],
    summary: '城东线，途经地铁 2 号线',
    status: 'enabled'
  },
  {
    id: 'r-quota-visit',
    serviceId: '12',
    name: '访客接待额度',
    resourceType: 'virtual',
    resourceKind: 'quota',
    tagNames: ['每日 30 人'],
    summary: '访客预约默认使用',
    status: 'enabled'
  }
];

/** 默认申请表单（form-create rule）：book 页仅在 runtime.applyForm 非空时渲染表单步骤 */
const DEFAULT_APPLY_FORM: unknown[] = [
  { type: 'input', field: 'contact', title: '联系人', props: { placeholder: '请输入联系人' } },
  { type: 'input', field: 'mobile', title: '联系电话', props: { placeholder: '请输入手机号' } },
  { type: 'textarea', field: 'purpose', title: '用途说明', props: { placeholder: '请简要说明用途' } }
];

function buildRuntimeConfig(seed: ServiceSeed): Api.Reservation.ServiceRuntimeConfig {
  return {
    serviceId: seed.id,
    bizForm: seed.bizForm,
    portalKey: seed.portalKey,
    needAccept: true,
    needDispatch: true,
    needDoubleConfirm: true,
    needApproval: false,
    needServiceForm: false,
    needStart: false,
    needFinish: false,
    needResultConfirm: false,
    needReview: true,
    needPay: false,
    autoIssueCredential: true,
    checkinMode: 'qrcode',
    hostCanModify: true,
    allowReschedule: true,
    rescheduleFields: ['slotId', 'resourceId'],
    rescheduleDeadlineMin: 120,
    rescheduleLimit: 2,
    slotMode: seed.slotMode,
    resourceType: seed.resourceType,
    qrMode: 'dynamic',
    dynamicRefreshSec: 60,
    credentialType: 'service_voucher',
    sla: { clockType: 'dual', firstResponseMin: 30, resolveMin: 240, prio: 'normal' },
    applyForm: DEFAULT_APPLY_FORM,
    featureFlags: { notifySms: true, notifyInApp: true },
    ...seed.runtime
  };
}

function buildServices(
  scenes: Array<{ id: string; name: string; remark?: string; status?: string; createTime: string }>
) {
  const sceneName = (id: string) => scenes.find(s => s.id === id)?.name ?? '';
  return SERVICE_SEEDS.map<DemoServiceRow>(seed => {
    const rt = buildRuntimeConfig(seed);
    return {
      id: seed.id,
      name: seed.name,
      bizForm: seed.bizForm,
      sceneId: seed.sceneId,
      sceneName: sceneName(seed.sceneId),
      description: seed.description,
      slotMode: seed.slotMode,
      resourceType: seed.resourceType,
      summary: seed.summary,
      status: seed.status ?? 'enabled',
      needAccept: rt.needAccept,
      needDispatch: rt.needDispatch,
      needDoubleConfirm: rt.needDoubleConfirm,
      needApproval: rt.needApproval,
      needServiceForm: rt.needServiceForm,
      needStart: rt.needStart,
      needFinish: rt.needFinish,
      needResultConfirm: rt.needResultConfirm,
      needReview: rt.needReview,
      needPay: rt.needPay,
      hostCanModify: rt.hostCanModify,
      qrMode: rt.qrMode,
      dynamicRefreshSec: rt.dynamicRefreshSec,
      applyFormId: `form-${seed.id}-apply`,
      serviceFormId: `form-${seed.id}-service`,
      reviewFormId: `form-${seed.id}-review`,
      slaId: seed.id === '6' || seed.id === '7' ? 'sla-1' : 'sla-2',
      createTime: fmtDateTime(dayAt(-30 + Number(seed.id), 9, 0))
    };
  });
}

/* ---------------- 时段 ---------------- */

function buildSlots(slots: Api.Reservation.Slot[]): Api.Reservation.Slot[] {
  const out: Api.Reservation.Slot[] = [...slots];
  const plan: Array<{ serviceId: string; resourceId: string; resourceName: string; hours: number[] }> = [
    { serviceId: '1', resourceId: 'r-room-301', resourceName: '三楼 301 会议室', hours: [9, 10, 11, 14, 15, 16] },
    { serviceId: '1', resourceId: 'r-room-302', resourceName: '三楼 302 会议室', hours: [9, 10, 14, 15, 16] },
    { serviceId: '2', resourceId: 'r-hall', resourceName: '多功能报告厅', hours: [9, 14] },
    { serviceId: '3', resourceId: 'r-staff-nurse', resourceName: '体检护士团队', hours: [8, 9, 10] },
    { serviceId: '4', resourceId: 'r-staff-trainer', resourceName: '培训讲师团队', hours: [9, 14] },
    {
      serviceId: '6',
      resourceId: 'r-staff-it-zhang',
      resourceName: '张伟（运维工程师）',
      hours: [9, 10, 11, 14, 15, 16, 17]
    },
    { serviceId: '7', resourceId: 'r-staff-network', resourceName: '网络维修班组', hours: [9, 10, 14, 15, 16] },
    {
      serviceId: '8',
      resourceId: 'r-staff-repair-wang',
      resourceName: '王强（维修技师）',
      hours: [9, 10, 11, 14, 15, 16]
    },
    { serviceId: '9', resourceId: 'r-staff-clean-zhao', resourceName: '赵敏（保洁员）', hours: [8, 9, 10, 14, 15] },
    { serviceId: '10', resourceId: 'r-staff-install-chen', resourceName: '陈刚（安装工程师）', hours: [9, 14, 15] },
    { serviceId: '11', resourceId: 'r-bus-a', resourceName: '通勤班车 A 线', hours: [7, 18] },
    { serviceId: '12', resourceId: 'r-quota-visit', resourceName: '访客接待额度', hours: [9, 10, 11, 14, 15, 16, 17] }
  ];
  for (const item of plan) {
    for (let day = 0; day < 7; day += 1) {
      item.hours.forEach((hour, idx) => {
        const start = dayAt(day, hour, 0);
        const end = new Date(start);
        end.setHours(end.getHours() + 1);
        const capacity = item.serviceId === '11' || item.serviceId === '3' ? 20 : 3;
        // 今天部分时段预留「已约满」演示候补与抢单池
        const full = day === 0 && hour === 10 && (item.serviceId === '1' || item.serviceId === '6');
        const bookedCount = full ? capacity : (day + hour + idx) % (capacity + 1);
        const remain = Math.max(0, capacity - bookedCount);
        // 20261228-chenweihua：时段 id 带上资源 id 与时分，避免同一服务多资源同时刻生成重复 id
        out.push({
          id: `slot-${item.serviceId}-${item.resourceId}-${fmtDay(start)}-${pad2(hour)}00`,
          serviceId: item.serviceId,
          resourceId: item.resourceId,
          resourceName: item.resourceName,
          slotTime: fmtDateTime(start),
          endTime: fmtDateTime(end),
          capacity,
          bookedCount,
          remain
        });
      });
    }
  }
  return out;
}

/* ---------------- 订单 ---------------- */

interface OrderSeed {
  id: string;
  bizForm: BizForm;
  serviceId: string;
  status: OrderStatus;
  applicantName: string;
  deptName: string;
  providerUserName?: string;
  slotDay: number;
  slotHour: number;
  slotMinute?: number;
  createDay: number;
  prio?: string;
  cancelReason?: string;
  rejectReason?: string;
  remark?: string;
  mobile?: string;
  resourceId?: string;
  slotId?: string;
  score?: number;
}

const ORDER_SEEDS: OrderSeed[] = [
  // booking / 会议室
  {
    id: '1001',
    bizForm: 'booking',
    serviceId: '1',
    status: 'submitted',
    applicantName: '陈晨',
    deptName: '行政部',
    slotDay: 1,
    slotHour: 9,
    createDay: 0,
    remark: '项目周会',
    mobile: '13800138001'
  },
  {
    id: '1002',
    bizForm: 'booking',
    serviceId: '1',
    status: 'accepted',
    applicantName: '刘洋',
    deptName: '市场部',
    slotDay: 1,
    slotHour: 14,
    createDay: 0,
    remark: '客户方案评审',
    mobile: '13800138002',
    prio: 'high'
  },
  {
    id: '1003',
    bizForm: 'booking',
    serviceId: '2',
    status: 'assigned',
    applicantName: '周敏',
    deptName: '人力资源部',
    providerUserName: '行政专员-孙悦',
    slotDay: 2,
    slotHour: 9,
    createDay: -1,
    remark: '新员工欢迎会',
    mobile: '13800138003'
  },
  {
    id: '1004',
    bizForm: 'booking',
    serviceId: '1',
    status: 'provider_confirmed',
    applicantName: '吴磊',
    deptName: '信息中心',
    providerUserName: '行政专员-孙悦',
    slotDay: 1,
    slotHour: 15,
    createDay: -1,
    remark: '系统上线复盘',
    mobile: '13800138004'
  },
  {
    id: '1005',
    bizForm: 'booking',
    serviceId: '1',
    status: 'ready',
    applicantName: '郑爽',
    deptName: '财务部',
    providerUserName: '行政专员-孙悦',
    slotDay: 0,
    slotHour: 16,
    createDay: -1,
    remark: '预算讨论',
    mobile: '13800138005'
  },
  {
    id: '1006',
    bizForm: 'booking',
    serviceId: '1',
    status: 'servicing',
    applicantName: '孙浩',
    deptName: '行政部',
    providerUserName: '行政专员-孙悦',
    slotDay: 0,
    slotHour: 14,
    createDay: -1,
    remark: '供应商洽谈',
    mobile: '13800138006'
  },
  {
    id: '1007',
    bizForm: 'booking',
    serviceId: '2',
    status: 'finished',
    applicantName: '钱雪',
    deptName: '市场部',
    providerUserName: '行政专员-孙悦',
    slotDay: -1,
    slotHour: 14,
    createDay: -3,
    remark: '季度产品宣讲',
    mobile: '13800138007'
  },
  {
    id: '1008',
    bizForm: 'booking',
    serviceId: '1',
    status: 'completed',
    applicantName: '冯涛',
    deptName: '研发部',
    providerUserName: '行政专员-孙悦',
    slotDay: -2,
    slotHour: 10,
    createDay: -4,
    remark: '架构评审',
    mobile: '13800138008',
    score: 5
  },
  {
    id: '1009',
    bizForm: 'booking',
    serviceId: '3',
    status: 'pending_payment',
    applicantName: '褚静',
    deptName: '人力资源部',
    slotDay: 2,
    slotHour: 8,
    createDay: 0,
    remark: '年度体检',
    mobile: '13800138009'
  },
  {
    id: '1010',
    bizForm: 'booking',
    serviceId: '11',
    status: 'confirmed',
    applicantName: '卫华',
    deptName: '行政部',
    slotDay: 1,
    slotHour: 7,
    createDay: -1,
    remark: '班车预约',
    mobile: '13800138010'
  },
  {
    id: '1011',
    bizForm: 'booking',
    serviceId: '12',
    status: 'confirmed',
    applicantName: '蒋琳',
    deptName: '总经办',
    providerUserName: '行政专员-孙悦',
    slotDay: 1,
    slotHour: 10,
    createDay: -1,
    remark: '客户来访',
    mobile: '13800138011',
    resourceId: 'r-quota-visit'
  },
  {
    id: '1012',
    bizForm: 'booking',
    serviceId: '1',
    status: 'cancelled',
    applicantName: '沈鹏',
    deptName: '研发部',
    slotDay: 2,
    slotHour: 11,
    createDay: -2,
    cancelReason: '会议改期',
    mobile: '13800138012'
  },
  {
    id: '1013',
    bizForm: 'booking',
    serviceId: '2',
    status: 'rejected',
    applicantName: '韩梅',
    deptName: '市场部',
    slotDay: 3,
    slotHour: 14,
    createDay: -2,
    rejectReason: '场地当日检修',
    mobile: '13800138013'
  },
  {
    id: '1014',
    bizForm: 'booking',
    serviceId: '1',
    status: 'noshow',
    applicantName: '杨光',
    deptName: '财务部',
    slotDay: -3,
    slotHour: 9,
    createDay: -5,
    mobile: '13800138014'
  },
  {
    id: '1015',
    bizForm: 'booking',
    serviceId: '3',
    status: 'expired',
    applicantName: '朱琳',
    deptName: '行政部',
    slotDay: -4,
    slotHour: 9,
    createDay: -6,
    mobile: '13800138015'
  },
  // signup
  {
    id: '2001',
    bizForm: 'signup',
    serviceId: '4',
    status: 'submitted',
    applicantName: '秦朗',
    deptName: '研发部',
    slotDay: 3,
    slotHour: 9,
    createDay: 0,
    remark: '新员工入职培训',
    mobile: '13800138021'
  },
  {
    id: '2002',
    bizForm: 'signup',
    serviceId: '4',
    status: 'confirmed',
    applicantName: '尤佳',
    deptName: '财务部',
    slotDay: 3,
    slotHour: 9,
    createDay: -1,
    remark: '新员工入职培训',
    mobile: '13800138022'
  },
  {
    id: '2003',
    bizForm: 'signup',
    serviceId: '5',
    status: 'confirmed',
    applicantName: '许巍',
    deptName: '市场部',
    slotDay: 4,
    slotHour: 14,
    createDay: -1,
    remark: '产品发布会报名',
    mobile: '13800138023'
  },
  {
    id: '2004',
    bizForm: 'signup',
    serviceId: '5',
    status: 'completed',
    applicantName: '何洁',
    deptName: '市场部',
    slotDay: -2,
    slotHour: 14,
    createDay: -5,
    remark: '产品发布会报名',
    mobile: '13800138024',
    score: 4
  },
  {
    id: '2005',
    bizForm: 'signup',
    serviceId: '4',
    status: 'cancelled',
    applicantName: '吕梁',
    deptName: '研发部',
    slotDay: 3,
    slotHour: 14,
    createDay: -2,
    cancelReason: '时间冲突',
    mobile: '13800138025'
  },
  // workorder
  {
    id: '3001',
    bizForm: 'workorder',
    serviceId: '6',
    status: 'submitted',
    applicantName: '施琳',
    deptName: '财务部',
    slotDay: 0,
    slotHour: 15,
    createDay: 0,
    prio: 'urgent',
    remark: '财务系统无法登录',
    mobile: '13800138031'
  },
  {
    id: '3002',
    bizForm: 'workorder',
    serviceId: '6',
    status: 'accepted',
    applicantName: '张杰',
    deptName: '研发部',
    slotDay: 0,
    slotHour: 10,
    createDay: 0,
    prio: 'high',
    remark: '新电脑环境安装',
    mobile: '13800138032'
  },
  {
    id: '3003',
    bizForm: 'workorder',
    serviceId: '6',
    status: 'assigned',
    applicantName: '孔明',
    deptName: '研发部',
    providerUserName: '张伟（运维工程师）',
    slotDay: 0,
    slotHour: 14,
    createDay: 0,
    prio: 'high',
    remark: '打印机无法连接',
    mobile: '13800138033'
  },
  {
    id: '3004',
    bizForm: 'workorder',
    serviceId: '6',
    status: 'provider_confirmed',
    applicantName: '曹操',
    deptName: '信息中心',
    providerUserName: '李娜（运维工程师）',
    slotDay: 0,
    slotHour: 16,
    createDay: -1,
    prio: 'normal',
    remark: '邮箱容量扩容',
    mobile: '13800138034'
  },
  {
    id: '3005',
    bizForm: 'workorder',
    serviceId: '6',
    status: 'servicing',
    applicantName: '刘备',
    deptName: '行政部',
    providerUserName: '张伟（运维工程师）',
    slotDay: 0,
    slotHour: 9,
    createDay: -1,
    prio: 'normal',
    remark: '会议室投屏调试',
    mobile: '13800138035'
  },
  {
    id: '3006',
    bizForm: 'workorder',
    serviceId: '6',
    status: 'finished',
    applicantName: '关羽',
    deptName: '市场部',
    providerUserName: '李娜（运维工程师）',
    slotDay: -1,
    slotHour: 15,
    createDay: -1,
    prio: 'normal',
    remark: 'VPN 无法连接',
    mobile: '13800138036'
  },
  {
    id: '3007',
    bizForm: 'workorder',
    serviceId: '6',
    status: 'completed',
    applicantName: '赵云',
    deptName: '研发部',
    providerUserName: '张伟（运维工程师）',
    slotDay: -2,
    slotHour: 10,
    createDay: -3,
    prio: 'normal',
    remark: '开发工具安装',
    mobile: '13800138037',
    score: 5
  },
  // repair
  {
    id: '4001',
    bizForm: 'repair',
    serviceId: '7',
    status: 'submitted',
    applicantName: '马超',
    deptName: '研发部',
    slotDay: 0,
    slotHour: 16,
    createDay: 0,
    prio: 'urgent',
    remark: '工位网络无法上网',
    mobile: '13800138041'
  },
  {
    id: '4002',
    bizForm: 'repair',
    serviceId: '8',
    status: 'accepted',
    applicantName: '黄忠',
    deptName: '后勤保障部',
    slotDay: 0,
    slotHour: 11,
    createDay: 0,
    prio: 'high',
    remark: '二楼空调不制冷',
    mobile: '13800138042'
  },
  {
    id: '4003',
    bizForm: 'repair',
    serviceId: '8',
    status: 'assigned',
    applicantName: '庞统',
    deptName: '行政部',
    providerUserName: '王强（维修技师）',
    slotDay: 0,
    slotHour: 14,
    createDay: -1,
    prio: 'normal',
    remark: '空调异响',
    mobile: '13800138043'
  },
  {
    id: '4004',
    bizForm: 'repair',
    serviceId: '8',
    status: 'servicing',
    applicantName: '魏延',
    deptName: '后勤保障部',
    providerUserName: '王强（维修技师）',
    slotDay: 0,
    slotHour: 10,
    createDay: -1,
    prio: 'normal',
    remark: '空调漏水',
    mobile: '13800138044'
  },
  {
    id: '4005',
    bizForm: 'repair',
    serviceId: '8',
    status: 'completed',
    applicantName: '姜维',
    deptName: '研发部',
    providerUserName: '王强（维修技师）',
    slotDay: -2,
    slotHour: 16,
    createDay: -4,
    prio: 'normal',
    remark: '空调遥控失灵',
    mobile: '13800138045',
    score: 4
  },
  {
    id: '4006',
    bizForm: 'repair',
    serviceId: '7',
    status: 'cancelled',
    applicantName: '邓艾',
    deptName: '研发部',
    slotDay: 1,
    slotHour: 14,
    createDay: -1,
    cancelReason: '已自行恢复',
    mobile: '13800138046'
  },
  // onsite
  {
    id: '5001',
    bizForm: 'onsite',
    serviceId: '9',
    status: 'accepted',
    applicantName: '钟会',
    deptName: '行政部',
    slotDay: 1,
    slotHour: 9,
    createDay: 0,
    remark: '办公室开荒保洁',
    mobile: '13800138051'
  },
  {
    id: '5002',
    bizForm: 'onsite',
    serviceId: '9',
    status: 'provider_confirmed',
    applicantName: '陆逊',
    deptName: '后勤保障部',
    providerUserName: '赵敏（保洁员）',
    slotDay: 0,
    slotHour: 15,
    createDay: -1,
    remark: '会议室保洁',
    mobile: '13800138052'
  },
  {
    id: '5003',
    bizForm: 'onsite',
    serviceId: '10',
    status: 'assigned',
    applicantName: '诸葛',
    deptName: '信息中心',
    providerUserName: '陈刚（安装工程师）',
    slotDay: 1,
    slotHour: 14,
    createDay: -1,
    remark: '打印机上门安装',
    mobile: '13800138053'
  },
  {
    id: '5004',
    bizForm: 'onsite',
    serviceId: '10',
    status: 'completed',
    applicantName: '吕布',
    deptName: '行政部',
    providerUserName: '陈刚（安装工程师）',
    slotDay: -3,
    slotHour: 14,
    createDay: -5,
    remark: '投影仪安装',
    mobile: '13800138054',
    score: 5
  }
];

function orderNoOf(id: string, created: Date): string {
  return `RS${created.getFullYear()}${pad2(created.getMonth() + 1)}${pad2(created.getDate())}${id}`;
}

function minAfter(date: Date, minutes: number): string {
  const next = new Date(date.getTime() + minutes * 60_000);
  return fmtDateTime(next);
}

function rankOf(status: string): number {
  return STATUS_RANK[status] ?? 0;
}

export function buildSteps(
  status: OrderStatus,
  rt: Api.Reservation.ServiceRuntimeConfig
): Api.Reservation.OrderDetail['steps'] {
  interface StepDef {
    key: string;
    label: string;
    at: OrderStatus;
    enabled?: boolean;
  }
  const defs: StepDef[] = [
    { key: 'submitted', label: '提交申请', at: 'submitted' },
    { key: 'accepted', label: '受理审批', at: 'accepted', enabled: rt.needAccept },
    { key: 'assigned', label: '派单', at: 'assigned', enabled: rt.needDispatch },
    { key: 'provider_confirmed', label: '受约人确认', at: 'provider_confirmed', enabled: rt.needDispatch },
    { key: 'confirmed', label: '预约确认', at: 'confirmed' },
    { key: 'pending_payment', label: '支付', at: 'pending_payment', enabled: rt.needPay },
    { key: 'ready', label: '待开始', at: 'ready' },
    { key: 'servicing', label: '服务执行', at: 'servicing' },
    { key: 'finished', label: '结果确认', at: 'finished' },
    { key: 'result_confirmed', label: '评价', at: 'result_confirmed', enabled: rt.needReview },
    { key: 'completed', label: '完成', at: 'completed' }
  ];
  const active = defs.filter(d => d.enabled !== false);
  const negative = ['cancelled', 'rejected', 'noshow', 'expired', 'passed'].includes(status);
  if (negative) {
    const label = STATUS_LABELS[status] ?? status;
    return active.map((d, i) => ({
      key: d.key,
      label: i === 0 ? label : d.label,
      status: i === 0 ? 'done' : 'pending'
    }));
  }
  const curRank = rankOf(status);
  let currentIdx = active.findIndex(d => rankOf(d.at) === curRank);
  if (currentIdx < 0) currentIdx = active.findIndex(d => rankOf(d.at) >= curRank);
  if (currentIdx < 0) currentIdx = active.length - 1;
  return active.map((d, i) => {
    let st: 'done' | 'current' | 'pending' = 'pending';
    if (status === 'completed' || i < currentIdx) st = 'done';
    else if (i === currentIdx) st = 'current';
    return { key: d.key, label: d.label, status: st };
  });
}

// eslint-disable-next-line complexity -- 种子轨迹按订单状态逐条追加，平铺更易核对每种状态的流转
function buildTraces(
  seed: OrderSeed,
  created: Date,
  rt: Api.Reservation.ServiceRuntimeConfig
): Api.Reservation.OrderDetail['traces'] {
  const traces: Api.Reservation.OrderDetail['traces'] = [];
  const status = seed.status;
  const curRank = rankOf(status);
  // eslint-disable-next-line max-params -- 种子内部短助手，固定「动作/文案/操作人/分钟偏移/备注」五参
  const push = (action: string, label: string, operator: string, minutes: number, remark?: string) => {
    traces.push({ action, statusLabel: label, operator, time: minAfter(created, minutes), remark });
  };
  push('submit', '提交申请', seed.applicantName, 0, seed.remark);
  if (status === 'cancelled') {
    push('cancel', '取消预约', seed.applicantName, 30, seed.cancelReason);
    return traces;
  }
  if (status === 'rejected') {
    push('reject', '已驳回', '调度员-刘敏', 25, seed.rejectReason);
    return traces;
  }
  if (status === 'noshow') {
    push('noshow', '已爽约', '系统', 180, '开始后 30 分钟未签到');
    return traces;
  }
  if (status === 'expired') {
    push('expire', '已过期', '系统', 120, '超时未处理自动关闭');
    return traces;
  }
  if (curRank >= 2 && rt.needAccept) push('accept', '受理通过', '调度员-刘敏', 10);
  if (curRank >= 3 && rt.needDispatch) {
    push('dispatch', `派单给 ${seed.providerUserName ?? '待定人员'}`, '系统自动派单', 20);
  }
  if (curRank >= 4 && rt.needDispatch) {
    push('provider_confirm', '受约人已确认', seed.providerUserName ?? '受约人', 30);
  }
  if (curRank >= 5) push('confirm', '预约成立', '系统', 35);
  if (curRank >= 6 && rt.needPay) push('pay', '创建收款单', '系统', 36);
  if (curRank >= 9) push('start', '开始服务', seed.providerUserName ?? '服务人员', 60);
  if (curRank >= 10) push('finish', '服务完成', seed.providerUserName ?? '服务人员', 90);
  if (curRank >= 11) push('result', '结果已确认', seed.applicantName, 100);
  if (curRank >= 12) push('complete', '订单完成', '系统', 110);
  return traces;
}

export function buildActions(status: OrderStatus): Api.Reservation.OrderDetail['actions'] {
  switch (status) {
    case 'submitted':
      return [
        { action: 'accept', label: '受理', primary: true },
        { action: 'reject', label: '受理驳回' },
        { action: 'cancel', label: '取消预约' }
      ];
    case 'accepted':
      return [
        { action: 'approve', label: '通过审批', primary: true },
        { action: 'reject_approval', label: '审批驳回' },
        { action: 'cancel', label: '取消预约' }
      ];
    case 'assigned':
      return [
        { action: 'provider_confirm', label: '受约人确认', primary: true },
        { action: 'provider_reject', label: '受约人拒单' },
        { action: 'reschedule', label: '改期' },
        { action: 'transfer', label: '转派' }
      ];
    case 'provider_confirmed':
    case 'confirmed':
      return [
        { action: 'reschedule', label: '改期' },
        { action: 'transfer', label: '转派' },
        { action: 'cancel', label: '取消预约' }
      ];
    case 'pending_payment':
      return [
        { action: 'pay', label: '去支付', primary: true },
        { action: 'cancel', label: '取消预约' }
      ];
    case 'ready':
      return [
        { action: 'start', label: '开始服务', primary: true },
        { action: 'reschedule', label: '改期' },
        { action: 'cancel', label: '取消预约' }
      ];
    case 'servicing':
      return [{ action: 'finish', label: '结束服务', primary: true }];
    case 'finished':
      return [{ action: 'result', label: '确认结果', primary: true }];
    case 'result_confirmed':
      return [{ action: 'review', label: '去评价', primary: true }];
    default:
      return [];
  }
}

export function makeCredential(
  orderId: string,
  type: Api.Reservation.Credential['credentialType'],
  qrMode: QrMode
): Api.Reservation.Credential {
  const now = new Date();
  const expire = new Date(now.getTime() + 3600_000);
  return {
    orderId,
    credentialType: type,
    qrMode,
    qrToken: `DEMO-${orderId}-${now.getTime().toString(36).toUpperCase()}`,
    qrUrl: '',
    qrExpireAt: fmtDateTime(expire),
    dynamicRefreshSec: 60,
    validFrom: fmtDateTime(now),
    validTo: fmtDateTime(new Date(now.getTime() + 24 * 3600_000)),
    status: 'active'
  };
}

// eslint-disable-next-line complexity -- 种子订单字段组装 + 三类快照条件判断，拆开反而看不清字段对应关系
function makeOrder(
  seed: OrderSeed,
  serviceMap: Map<string, DemoServiceRow>,
  rtMap: Record<string, Api.Reservation.ServiceRuntimeConfig>
): DemoOrderRow {
  const service = serviceMap.get(seed.serviceId);
  const rt = rtMap[seed.serviceId] ?? buildRuntimeConfig(SERVICE_SEEDS.find(s => s.id === seed.serviceId)!);
  const created = dayAt(seed.createDay, 8, 30);
  const slotStart = dayAt(seed.slotDay, seed.slotHour, seed.slotMinute ?? 0);
  const slotEnd = new Date(slotStart.getTime() + 3600_000);
  const status = seed.status;
  const hasProvider = Boolean(seed.providerUserName);
  const taskStates: OrderStatus[] = [
    'submitted',
    'accepted',
    'assigned',
    'provider_confirmed',
    'confirmed',
    'ready',
    'servicing',
    'finished'
  ];
  const trace = buildTraces(seed, created, rt);
  const applyRules = [
    { type: 'input', field: 'contact', title: '联系人', props: { placeholder: '请输入联系人' } },
    { type: 'input', field: 'mobile', title: '联系电话', props: { placeholder: '请输入手机号' } },
    { type: 'textarea', field: 'purpose', title: '用途说明', props: { placeholder: '请简要说明用途' } }
  ];
  const order: DemoOrderRow = {
    id: seed.id,
    orderNo: orderNoOf(seed.id, created),
    bizForm: seed.bizForm,
    serviceId: seed.serviceId,
    taskId: taskStates.includes(status) ? `task-${seed.id}` : undefined,
    status,
    serviceName: service?.name ?? '预约服务',
    applicantName: seed.applicantName,
    deptName: seed.deptName,
    providerUserName: seed.providerUserName,
    slotTime: fmtDateTime(slotStart),
    endTime: fmtDateTime(slotEnd),
    prio: seed.prio ?? 'normal',
    slaFirstResponseAt: rt.needAccept ? minAfter(created, rt.sla?.firstResponseMin ?? 30) : undefined,
    slaResolveAt: minAfter(created, rt.sla?.resolveMin ?? 240),
    createTime: fmtDateTime(created),
    steps: buildSteps(status, rt),
    traces: trace,
    actions: buildActions(status),
    applyFormSnapshot: {
      rules: applyRules,
      values: {
        contact: seed.applicantName,
        mobile: seed.mobile ?? '13800000000',
        purpose: seed.remark ?? `${service?.name ?? '预约'}申请`
      }
    },
    cancelReason: seed.cancelReason,
    rejectReason: seed.rejectReason,
    applicantMobile: seed.mobile,
    resourceId: seed.resourceId,
    slotId: seed.slotId,
    reviewScore: seed.score
  };
  if (hasProvider && status !== 'accepted') {
    order.serviceFormSnapshot = {
      rules: [
        { type: 'input', field: 'summary', title: '服务记录' },
        { type: 'textarea', field: 'result', title: '处理结果' }
      ],
      values: {
        summary: `${seed.providerUserName} 已按预约时段到达现场`,
        result: ['finished', 'result_confirmed', 'completed'].includes(status) ? '问题已处理并验证完成' : '处理中'
      }
    };
  }
  if (
    ['confirmed', 'pending_payment', 'ready', 'servicing', 'finished', 'result_confirmed', 'completed'].includes(status)
  ) {
    order.credential = makeCredential(seed.id, rt.credentialType ?? 'service_voucher', rt.qrMode);
  }
  if (['finished', 'result_confirmed', 'completed'].includes(status)) {
    order.fulfill = {
      actualStartAt: fmtDateTime(slotStart),
      actualEndAt: fmtDateTime(slotEnd),
      remark: '服务按计划完成'
    };
  }
  return order;
}

/* ---------------- 其他配置与台账数据 ---------------- */

function buildFaultCodes(): Api.Reservation.FaultCode[] {
  return [
    {
      id: 'fc-1',
      name: '空调系统',
      children: [
        { id: 'fc-1-1', parentId: 'fc-1', name: '不制冷' },
        { id: 'fc-1-2', parentId: 'fc-1', name: '异响' },
        { id: 'fc-1-3', parentId: 'fc-1', name: '漏水' }
      ]
    },
    {
      id: 'fc-2',
      name: '电力照明',
      children: [
        { id: 'fc-2-1', parentId: 'fc-2', name: '灯不亮' },
        { id: 'fc-2-2', parentId: 'fc-2', name: '跳闸' }
      ]
    },
    {
      id: 'fc-3',
      name: '网络设备',
      children: [
        { id: 'fc-3-1', parentId: 'fc-3', name: '无法上网' },
        { id: 'fc-3-2', parentId: 'fc-3', name: '网速慢' }
      ]
    },
    {
      id: 'fc-4',
      name: '给排水',
      children: [
        { id: 'fc-4-1', parentId: 'fc-4', name: '水龙头漏水' },
        { id: 'fc-4-2', parentId: 'fc-4', name: '下水道堵塞' }
      ]
    }
  ];
}

function buildKb(): DemoKbRow[] {
  const rows: Array<{
    id: string;
    name: string;
    faultCodeId: string;
    faultCodeName: string;
    content: string;
    status?: string;
  }> = [
    {
      id: 'kb-1',
      name: '空调不制冷排查步骤',
      faultCodeId: 'fc-1-1',
      faultCodeName: '不制冷',
      content: '1. 检查空调模式是否处于制冷；2. 检查温度设定；3. 查看滤网是否堵塞；4. 仍无法解决请提交报修。'
    },
    {
      id: 'kb-2',
      name: '空调漏水应急处理',
      faultCodeId: 'fc-1-3',
      faultCodeName: '漏水',
      content: '先关闭电源并放置接水容器，避免水渍扩散，随后在系统提交报修。'
    },
    {
      id: 'kb-3',
      name: '工位无法上网自检',
      faultCodeId: 'fc-3-1',
      faultCodeName: '无法上网',
      content: '检查网线是否松动、IP 是否自动获取、交换机端口指示灯是否正常。'
    },
    {
      id: 'kb-4',
      name: 'Wi-Fi 网速慢处理',
      faultCodeId: 'fc-3-2',
      faultCodeName: '网速慢',
      content: '切换 5G 频段，远离微波炉等干扰源；多人共享时可错峰使用。'
    },
    {
      id: 'kb-5',
      name: '会议室投屏使用指引',
      faultCodeId: 'fc-3-1',
      faultCodeName: '无法上网',
      content: '选择 HDMI 输入源，Type-C 接口支持一线投屏，无线投屏需连接会议室 Wi-Fi。'
    },
    {
      id: 'kb-6',
      name: '跳闸恢复流程',
      faultCodeId: 'fc-2-2',
      faultCodeName: '跳闸',
      content: '断开大功率电器后重新合闸；连续跳闸请勿强行合闸并立即报修。'
    },
    {
      id: 'kb-7',
      name: '打印机无法连接',
      faultCodeId: 'fc-3-1',
      faultCodeName: '无法上网',
      content: '确认打印机与电脑处于同一网段，重新添加打印机并打印测试页。'
    },
    {
      id: 'kb-8',
      name: '水龙头漏水报修须知',
      faultCodeId: 'fc-4-1',
      faultCodeName: '水龙头漏水',
      content: '请说明漏水位置与紧急程度，关闭附近总阀后提交报修并等待师傅上门。'
    }
  ];
  return rows.map((r, i) => ({
    ...r,
    status: 'enabled',
    remark: '',
    createTime: fmtDateTime(dayAt(-10 + i, 10, 0))
  }));
}

/* ---------------- 组装种子库 ---------------- */

export function createSeedDb(): ReservationDemoDb {
  const created = fmtDateTime(dayAt(-20, 9, 0));
  const portals: Record<string, Api.Reservation.PortalAdmin> = {};
  for (const p of PORTAL_SEEDS) portals[p.key] = makePortal(p);

  const scenes = SCENE_SEEDS.map((s, i) => ({ ...s, createTime: fmtDateTime(dayAt(-20 + i, 9, 0)) }));
  const catalogs = CATALOG_SEEDS.map((s, i) => ({ ...s, createTime: fmtDateTime(dayAt(-20 + i, 9, 30)) }));
  const services = buildServices(scenes);
  const serviceMap = new Map(services.map(s => [s.id, s]));

  const runtimeConfigs: Record<string, Api.Reservation.ServiceRuntimeConfig> = {};
  for (const seed of SERVICE_SEEDS) runtimeConfigs[seed.id] = buildRuntimeConfig(seed);

  const slots = buildSlots([]);
  const orders = ORDER_SEEDS.map(seed => makeOrder(seed, serviceMap, runtimeConfigs));

  const credentials: Record<string, Api.Reservation.Credential> = {};
  for (const o of orders) {
    if (o.credential) credentials[o.id] = o.credential;
  }

  const pays: Api.Reservation.OrderPay[] = [
    {
      id: 'pay-1',
      orderId: '1009',
      orderNo: orders.find(o => o.id === '1009')!.orderNo,
      amount: 180,
      direction: 'pay',
      payChannel: 'offline',
      status: 'pending',
      createTime: fmtDateTime(dayAt(0, 8, 40))
    },
    {
      id: 'pay-2',
      orderId: '1008',
      orderNo: orders.find(o => o.id === '1008')!.orderNo,
      amount: 120,
      direction: 'pay',
      payChannel: 'wechat',
      tradeNo: 'WX202612280001',
      status: 'success',
      operatorUserId: 'u-accountant',
      paidTime: fmtDateTime(dayAt(-4, 9, 15)),
      createTime: fmtDateTime(dayAt(-4, 9, 10))
    },
    {
      id: 'pay-3',
      orderId: '4005',
      orderNo: orders.find(o => o.id === '4005')!.orderNo,
      amount: 260,
      direction: 'pay',
      payChannel: 'transfer',
      tradeNo: 'TR202612270002',
      status: 'success',
      operatorUserId: 'u-accountant',
      paidTime: fmtDateTime(dayAt(-4, 15, 20)),
      createTime: fmtDateTime(dayAt(-4, 15, 0))
    },
    {
      id: 'pay-4',
      orderId: '2004',
      orderNo: orders.find(o => o.id === '2004')!.orderNo,
      amount: 60,
      direction: 'refund',
      payChannel: 'alipay',
      tradeNo: 'RF202612260001',
      refundFee: 0,
      refundRule: '活动开始前 24 小时全额退',
      status: 'success',
      refundTime: fmtDateTime(dayAt(-1, 10, 0)),
      createTime: fmtDateTime(dayAt(-1, 9, 55))
    }
  ];

  const grabPool: Api.Reservation.GrabPoolItem[] = [
    {
      orderId: '1002',
      orderNo: orders.find(o => o.id === '1002')!.orderNo,
      serviceName: '三楼会议室预约',
      slotTime: orders.find(o => o.id === '1002')!.slotTime,
      grabDeadline: fmtDateTime(dayAt(0, 18, 0)),
      remainSec: 3600
    },
    {
      orderId: '3002',
      orderNo: orders.find(o => o.id === '3002')!.orderNo,
      serviceName: 'IT 桌面运维工单',
      slotTime: orders.find(o => o.id === '3002')!.slotTime,
      grabDeadline: fmtDateTime(dayAt(0, 17, 30)),
      remainSec: 2400
    },
    {
      orderId: '4002',
      orderNo: orders.find(o => o.id === '4002')!.orderNo,
      serviceName: '空调维保报修',
      slotTime: orders.find(o => o.id === '4002')!.slotTime,
      grabDeadline: fmtDateTime(dayAt(0, 17, 0)),
      remainSec: 1800
    }
  ];

  const queueTickets: Api.Reservation.QueueTicket[] = [
    {
      id: 'q-1',
      ticketNo: 'A001',
      orderId: '3001',
      queueType: 'workorder',
      windowId: '1号窗口',
      callCount: 0,
      status: 'waiting',
      statusLabel: '等待中',
      createTime: fmtDateTime(dayAt(0, 8, 40))
    },
    {
      id: 'q-2',
      ticketNo: 'A002',
      orderId: '3002',
      queueType: 'workorder',
      windowId: '1号窗口',
      callCount: 0,
      status: 'waiting',
      statusLabel: '等待中',
      createTime: fmtDateTime(dayAt(0, 8, 50))
    },
    {
      id: 'q-3',
      ticketNo: 'A003',
      orderId: '4001',
      queueType: 'repair',
      windowId: '2号窗口',
      callCount: 1,
      status: 'calling',
      statusLabel: '叫号中',
      createTime: fmtDateTime(dayAt(0, 9, 5))
    },
    {
      id: 'q-4',
      ticketNo: 'A004',
      orderId: '5001',
      queueType: 'onsite',
      windowId: '2号窗口',
      callCount: 1,
      status: 'passed',
      statusLabel: '已过号',
      createTime: fmtDateTime(dayAt(0, 9, 10))
    },
    {
      id: 'q-5',
      ticketNo: 'A005',
      orderId: '3005',
      queueType: 'workorder',
      windowId: '1号窗口',
      callCount: 2,
      status: 'done',
      statusLabel: '已完成',
      createTime: fmtDateTime(dayAt(0, 9, 20))
    },
    {
      id: 'q-6',
      ticketNo: 'B001',
      orderId: '5002',
      queueType: 'onsite',
      windowId: '3号窗口',
      callCount: 0,
      status: 'waiting',
      statusLabel: '等待中',
      createTime: fmtDateTime(dayAt(0, 9, 30))
    },
    {
      id: 'q-7',
      ticketNo: 'B002',
      orderId: '5003',
      queueType: 'onsite',
      windowId: '3号窗口',
      callCount: 0,
      status: 'waiting',
      statusLabel: '等待中',
      createTime: fmtDateTime(dayAt(0, 9, 40))
    },
    {
      id: 'q-8',
      ticketNo: 'B003',
      orderId: '4004',
      queueType: 'repair',
      windowId: '2号窗口',
      callCount: 1,
      status: 'done',
      statusLabel: '已完成',
      createTime: fmtDateTime(dayAt(0, 9, 45))
    }
  ];

  const waitings: Api.Reservation.Waiting[] = [
    {
      id: 'w-1',
      slotId: `slot-1-r-room-301-${fmtDay(dayAt(0, 10))}-1000`,
      resourceId: 'r-room-301',
      seq: 1,
      aheadCount: 0,
      status: 'waiting',
      offerExpireTime: fmtDateTime(dayAt(0, 12, 0))
    },
    {
      id: 'w-2',
      slotId: `slot-1-r-room-301-${fmtDay(dayAt(0, 10))}-1000`,
      resourceId: 'r-room-301',
      seq: 2,
      aheadCount: 1,
      status: 'waiting',
      offerExpireTime: fmtDateTime(dayAt(0, 12, 0))
    }
  ];

  const faulCodes = buildFaultCodes();

  const dispatchCandidates: Record<string, Api.Reservation.DispatchCandidate[]> = {};
  for (const o of orders) {
    if (['submitted', 'accepted', 'assigned'].includes(o.status)) {
      dispatchCandidates[o.id] = [
        {
          userId: 'u-zhang',
          userName: '张伟（运维工程师）',
          loadToday: 2,
          score: 92,
          distanceKm: 1.2,
          matchReason: '能力匹配 + 距离最近',
          tags: ['网络', '桌面运维']
        },
        {
          userId: 'u-li',
          userName: '李娜（运维工程师）',
          loadToday: 4,
          score: 85,
          distanceKm: 2.4,
          matchReason: '能力匹配',
          tags: ['桌面运维']
        },
        {
          userId: 'u-wang',
          userName: '王强（维修技师）',
          loadToday: 1,
          score: 88,
          distanceKm: 0.8,
          matchReason: '负载最低',
          tags: ['空调', '水电']
        },
        {
          userId: 'u-zhao',
          userName: '赵敏（保洁员）',
          loadToday: 3,
          score: 80,
          distanceKm: 1.9,
          matchReason: '区域匹配',
          tags: ['保洁']
        }
      ];
    }
  }

  const slaPolicies: Api.Reservation.SlaPolicy[] = [
    {
      id: 'sla-1',
      name: '工单标准 SLA',
      serviceId: '6',
      clockType: 'dual',
      firstResponseMin: 30,
      resolveMin: 240,
      businessHourOnly: true,
      warnRatio: 0.8,
      escalateTo: 'it-manager',
      status: 'enabled',
      remark: '工作时间 9:00-18:00',
      createTime: created
    },
    {
      id: 'sla-2',
      name: '通用预约 SLA',
      serviceId: '',
      clockType: 'single',
      firstResponseMin: 60,
      resolveMin: 480,
      businessHourOnly: false,
      warnRatio: 0.85,
      escalateTo: 'ops-manager',
      status: 'enabled',
      remark: '自然日计算',
      createTime: created
    },
    {
      id: 'sla-3',
      name: '紧急报修 SLA',
      serviceId: '8',
      clockType: 'dual',
      firstResponseMin: 15,
      resolveMin: 120,
      businessHourOnly: false,
      warnRatio: 0.7,
      escalateTo: 'facility-lead',
      status: 'enabled',
      remark: '紧急故障优先',
      createTime: created
    },
    {
      id: 'sla-4',
      name: '上门服务 SLA',
      serviceId: '9',
      clockType: 'single',
      firstResponseMin: 45,
      resolveMin: 360,
      businessHourOnly: true,
      warnRatio: 0.8,
      escalateTo: 'onsite-lead',
      status: 'enabled',
      remark: '含路途时间',
      createTime: created
    }
  ];

  const maintPlans: Array<Api.Reservation.ConfigRow & Record<string, unknown>> = [
    {
      id: 'mp-1',
      name: '中央空调季度保养',
      planName: '中央空调季度保养',
      assetId: 'asset-1',
      cycle: 'quarter',
      nextDate: fmtDay(dayAt(7, 9)),
      ownerName: '王强',
      status: 'enabled',
      remark: '每季度首周执行',
      createTime: created
    },
    {
      id: 'mp-2',
      name: '会议室投影仪巡检',
      planName: '会议室投影仪巡检',
      assetId: 'asset-2',
      cycle: 'month',
      nextDate: fmtDay(dayAt(3, 9)),
      ownerName: '张伟',
      status: 'enabled',
      remark: '检查灯泡与连接线',
      createTime: created
    },
    {
      id: 'mp-3',
      name: '通勤班车月度保养',
      planName: '通勤班车月度保养',
      assetId: 'asset-5',
      cycle: 'month',
      nextDate: fmtDay(dayAt(10, 9)),
      ownerName: '李师傅',
      status: 'enabled',
      remark: '保养期间安排备用车辆',
      createTime: created
    },
    {
      id: 'mp-4',
      name: '网络机柜除尘',
      planName: '网络机柜除尘',
      assetId: 'asset-4',
      cycle: 'half_year',
      nextDate: fmtDay(dayAt(15, 9)),
      ownerName: '网络班组',
      status: 'enabled',
      remark: '需提前通知停机窗口',
      createTime: created
    }
  ];

  const assets: Api.Reservation.Asset[] = [
    {
      id: 'asset-1',
      assetNo: 'ZC-2026-001',
      name: '中央空调主机',
      categoryPath: '设施设备/暖通空调',
      model: 'GMV-800',
      location: '地下一层机房',
      deptName: '后勤保障部',
      ownerName: '王强',
      maintExpireAt: fmtDay(dayAt(60, 0)),
      status: 'enabled',
      remark: '',
      createTime: created
    },
    {
      id: 'asset-2',
      assetNo: 'ZC-2026-002',
      name: '会议室投影仪',
      categoryPath: '办公设备/会议设备',
      model: 'Epson CB-2255U',
      location: '三楼 301 会议室',
      deptName: '行政部',
      ownerName: '孙悦',
      maintExpireAt: fmtDay(dayAt(30, 0)),
      status: 'enabled',
      remark: '',
      createTime: created
    },
    {
      id: 'asset-3',
      assetNo: 'ZC-2026-003',
      name: '多功能报告厅音响',
      categoryPath: '办公设备/会议设备',
      model: 'Yamaha TF5',
      location: '一楼报告厅',
      deptName: '行政部',
      ownerName: '孙悦',
      maintExpireAt: fmtDay(dayAt(45, 0)),
      status: 'enabled',
      remark: '',
      createTime: created
    },
    {
      id: 'asset-4',
      assetNo: 'ZC-2026-004',
      name: '核心交换机',
      categoryPath: 'IT 设备/网络设备',
      model: 'H3C S6520',
      location: '二楼网络机房',
      deptName: '信息中心',
      ownerName: '张伟',
      maintExpireAt: fmtDay(dayAt(90, 0)),
      status: 'enabled',
      remark: '',
      createTime: created
    },
    {
      id: 'asset-5',
      assetNo: 'ZC-2026-005',
      name: '通勤班车 A 线',
      categoryPath: '车辆/通勤车辆',
      model: '宇通 45 座',
      location: '地面停车场',
      deptName: '行政部',
      ownerName: '李师傅',
      maintExpireAt: fmtDay(dayAt(20, 0)),
      status: 'enabled',
      remark: '',
      createTime: created
    },
    {
      id: 'asset-6',
      assetNo: 'ZC-2026-006',
      name: '净水设备',
      categoryPath: '设施设备/水处理',
      model: 'A.O.Smith R400',
      location: '二楼茶水间',
      deptName: '后勤保障部',
      ownerName: '王强',
      maintExpireAt: fmtDay(dayAt(50, 0)),
      status: 'enabled',
      remark: '',
      createTime: created
    }
  ];

  const parts: Array<Api.Reservation.ConfigRow & Record<string, unknown>> = [
    {
      id: 'part-1',
      name: '空调滤网',
      code: 'P-ACC-001',
      unit: '片',
      stock: 24,
      price: 35,
      status: 'enabled',
      remark: '通用型号',
      createTime: created
    },
    {
      id: 'part-2',
      name: '投影仪灯泡',
      code: 'P-PRJ-002',
      unit: '个',
      stock: 6,
      price: 680,
      status: 'enabled',
      remark: '适配 Epson CB 系列',
      createTime: created
    },
    {
      id: 'part-3',
      name: '网线 3 米',
      code: 'P-NET-003',
      unit: '根',
      stock: 60,
      price: 12,
      status: 'enabled',
      remark: '超六类',
      createTime: created
    },
    {
      id: 'part-4',
      name: '空调遥控器',
      code: 'P-ACC-004',
      unit: '个',
      stock: 8,
      price: 45,
      status: 'enabled',
      remark: '',
      createTime: created
    },
    {
      id: 'part-5',
      name: '水龙头阀芯',
      code: 'P-PLB-005',
      unit: '个',
      stock: 15,
      price: 28,
      status: 'enabled',
      remark: '通用',
      createTime: created
    }
  ];

  const serviceAreas: Array<Api.Reservation.ConfigRow & Record<string, unknown>> = [
    {
      id: 'area-1',
      name: '总部园区',
      lat: 23.1291,
      lng: 113.2644,
      radius: 2000,
      status: 'enabled',
      remark: '含 A/B/C 栋办公楼',
      createTime: created
    },
    {
      id: 'area-2',
      name: '研发中心',
      lat: 23.135,
      lng: 113.271,
      radius: 1500,
      status: 'enabled',
      remark: '研发园区',
      createTime: created
    },
    {
      id: 'area-3',
      name: '城东办公点',
      lat: 23.118,
      lng: 113.302,
      radius: 1000,
      status: 'enabled',
      remark: '城东分部',
      createTime: created
    }
  ];

  const dispatchRules: Array<Api.Reservation.ConfigRow & Record<string, unknown>> = [
    {
      id: 'dr-1',
      name: '技能优先派单',
      strategy: 'skill',
      condition: '{"requireSkill":"空调"}',
      prio: 'high',
      status: 'enabled',
      remark: '优先匹配持有对应技能标签的人员',
      createTime: created
    },
    {
      id: 'dr-2',
      name: '负载均衡派单',
      strategy: 'load',
      condition: '{"maxLoadToday":5}',
      prio: 'normal',
      status: 'enabled',
      remark: '当日负载最低者优先',
      createTime: created
    },
    {
      id: 'dr-3',
      name: '距离最近派单',
      strategy: 'distance',
      condition: '{"maxDistanceKm":5}',
      prio: 'normal',
      status: 'enabled',
      remark: '按服务区域距离排序',
      createTime: created
    },
    {
      id: 'dr-4',
      name: '紧急单直达抢单池',
      strategy: 'pool',
      condition: '{"prio":"urgent"}',
      prio: 'urgent',
      status: 'enabled',
      remark: '无人命中时进入抢单池',
      createTime: created
    }
  ];

  const prioRules: Array<Api.Reservation.ConfigRow & Record<string, unknown>> = [
    {
      id: 'pr-1',
      name: 'VIP 申请人置顶',
      prio: 'urgent',
      condition: '{"vip":true}',
      status: 'enabled',
      remark: 'VIP 标记的申请人自动置顶',
      createTime: created
    },
    {
      id: 'pr-2',
      name: 'SLA 即将超时置顶',
      prio: 'high',
      condition: '{"slaWarnRatio":0.8}',
      status: 'enabled',
      remark: '距超时 20% 内提升优先级',
      createTime: created
    },
    {
      id: 'pr-3',
      name: '停机报修置顶',
      prio: 'high',
      condition: '{"type":"downtime"}',
      status: 'enabled',
      remark: '影响生产的停机故障优先',
      createTime: created
    },
    {
      id: 'pr-4',
      name: '常规预约',
      prio: 'normal',
      condition: '{}',
      status: 'enabled',
      remark: '默认优先级',
      createTime: created
    }
  ];

  const payChannels: Api.Reservation.PayChannel[] = [
    {
      id: 'pc-1',
      name: '微信支付',
      channel: 'wechat',
      merchantNoMask: '16******89',
      appIdMask: 'wx******ab',
      certConfigured: true,
      privateKeyConfigured: true,
      apiUrl: 'https://api.mch.weixin.qq.com',
      notifyUrl: '/reservation/pay/notify/wechat',
      minAmount: 1,
      feeRate: 0.006,
      settleAccount: '总部基本户',
      refundSupport: '1',
      priority: 1,
      sandbox: '0',
      enabled: '0',
      remark: '线上主渠道',
      createTime: created
    },
    {
      id: 'pc-2',
      name: '支付宝',
      channel: 'alipay',
      merchantNoMask: '20******36',
      appIdMask: '2021******78',
      certConfigured: true,
      privateKeyConfigured: true,
      apiUrl: 'https://openapi.alipay.com',
      notifyUrl: '/reservation/pay/notify/alipay',
      minAmount: 1,
      feeRate: 0.006,
      settleAccount: '总部基本户',
      refundSupport: '1',
      priority: 2,
      sandbox: '0',
      enabled: '0',
      remark: '',
      createTime: created
    },
    {
      id: 'pc-3',
      name: '银联商务',
      channel: 'union',
      merchantNoMask: '89******12',
      certConfigured: false,
      privateKeyConfigured: false,
      apiUrl: 'https://gateway.95516.com',
      notifyUrl: '',
      minAmount: 1,
      feeRate: 0.005,
      settleAccount: '总部基本户',
      refundSupport: '0',
      priority: 3,
      sandbox: '1',
      enabled: '0',
      remark: '测试环境',
      createTime: created
    },
    {
      id: 'pc-4',
      name: '线下收款',
      channel: 'offline',
      merchantNoMask: '',
      certConfigured: false,
      privateKeyConfigured: false,
      refundSupport: '0',
      priority: 9,
      sandbox: '0',
      enabled: '0',
      remark: '前台现金/刷卡由收费员确认',
      createTime: created
    }
  ];

  const formContent = JSON.stringify([
    { type: 'input', field: 'contact', title: '联系人', props: { placeholder: '请输入联系人' } },
    { type: 'input', field: 'mobile', title: '联系电话', props: { placeholder: '请输入手机号' } },
    { type: 'textarea', field: 'purpose', title: '用途说明', props: { placeholder: '请简要说明用途' } }
  ]);
  const formDefs: Api.Reservation.FormDef[] = [
    {
      id: 'form-1-apply',
      serviceId: 1,
      formType: 'apply',
      formName: '会议室预约申请',
      formContent,
      formOption: '{}',
      version: 2,
      status: 'enabled',
      delFlag: '0',
      createTime: created
    },
    {
      id: 'form-1-service',
      serviceId: 1,
      formType: 'service',
      formName: '会议室服务记录',
      formContent: JSON.stringify([{ type: 'input', field: 'summary', title: '服务记录' }]),
      formOption: '{}',
      version: 1,
      status: 'enabled',
      delFlag: '0',
      createTime: created
    },
    {
      id: 'form-1-review',
      serviceId: 1,
      formType: 'review',
      formName: '会议室评价',
      formContent: JSON.stringify([{ type: 'rate', field: 'score', title: '满意度' }]),
      formOption: '{}',
      version: 1,
      status: 'enabled',
      delFlag: '0',
      createTime: created
    },
    {
      id: 'form-2-apply',
      serviceId: 2,
      formType: 'apply',
      formName: '报告厅申请',
      formContent,
      formOption: '{}',
      version: 1,
      status: 'enabled',
      delFlag: '0',
      createTime: created
    },
    {
      id: 'form-6-apply',
      serviceId: 6,
      formType: 'apply',
      formName: 'IT 工单申请',
      formContent,
      formOption: '{}',
      version: 3,
      status: 'enabled',
      delFlag: '0',
      createTime: created
    }
  ];

  const flowTemplates: Api.Reservation.FlowTemplate[] = [
    {
      id: 'ft-1',
      name: '标准预约流程',
      code: 'STD_BOOKING',
      version: 2,
      status: 'enabled',
      createTime: created,
      updateTime: created
    },
    {
      id: 'ft-2',
      name: '工单处理流程',
      code: 'STD_WORKORDER',
      version: 1,
      status: 'enabled',
      createTime: created,
      updateTime: created
    }
  ];
  const flowSteps: Api.Reservation.FlowStep[] = [
    {
      id: 'fs-1',
      templateId: 'ft-1',
      stepNo: 1,
      stepKey: 'accept',
      enabled: '1',
      autoSkip: '0',
      executorType: 'admin',
      timeoutMinutes: 60,
      sort: 1
    },
    {
      id: 'fs-2',
      templateId: 'ft-1',
      stepNo: 2,
      stepKey: 'dispatch',
      enabled: '1',
      autoSkip: '0',
      executorType: 'auto',
      timeoutMinutes: 30,
      sort: 2
    },
    {
      id: 'fs-3',
      templateId: 'ft-1',
      stepNo: 3,
      stepKey: 'provider_confirm',
      enabled: '1',
      autoSkip: '0',
      executorType: 'provider',
      timeoutMinutes: 120,
      sort: 3
    },
    {
      id: 'fs-4',
      templateId: 'ft-1',
      stepNo: 4,
      stepKey: 'result_confirm',
      enabled: '1',
      autoSkip: '0',
      executorType: 'applicant',
      timeoutMinutes: 240,
      sort: 4
    },
    {
      id: 'fs-5',
      templateId: 'ft-2',
      stepNo: 1,
      stepKey: 'accept',
      enabled: '1',
      autoSkip: '0',
      executorType: 'admin',
      timeoutMinutes: 30,
      sort: 1
    },
    {
      id: 'fs-6',
      templateId: 'ft-2',
      stepNo: 2,
      stepKey: 'dispatch',
      enabled: '1',
      autoSkip: '0',
      executorType: 'auto',
      timeoutMinutes: 15,
      sort: 2
    },
    {
      id: 'fs-7',
      templateId: 'ft-2',
      stepNo: 3,
      stepKey: 'start',
      enabled: '1',
      autoSkip: '0',
      executorType: 'provider',
      timeoutMinutes: 60,
      sort: 3
    },
    {
      id: 'fs-8',
      templateId: 'ft-2',
      stepNo: 4,
      stepKey: 'finish',
      enabled: '1',
      autoSkip: '0',
      executorType: 'provider',
      timeoutMinutes: 120,
      sort: 4
    }
  ];

  const resourceTags: Api.Reservation.ResourceTag[] = [
    { id: 'rt-1', resourceId: 'r-staff-it-zhang', tagType: 'skill', tagValue: '桌面运维' },
    { id: 'rt-2', resourceId: 'r-staff-it-zhang', tagType: 'region', tagValue: '总部园区' },
    { id: 'rt-3', resourceId: 'r-staff-it-zhang', tagType: 'level', tagValue: '高级' },
    { id: 'rt-4', resourceId: 'r-staff-it-li', tagType: 'skill', tagValue: '系统运维' },
    { id: 'rt-5', resourceId: 'r-staff-repair-wang', tagType: 'skill', tagValue: '空调维修' },
    { id: 'rt-6', resourceId: 'r-staff-repair-wang', tagType: 'region', tagValue: '总部园区' },
    { id: 'rt-7', resourceId: 'r-staff-clean-zhao', tagType: 'skill', tagValue: '日常保洁' },
    { id: 'rt-8', resourceId: 'r-staff-install-chen', tagType: 'skill', tagValue: '设备安装' }
  ];

  // 20261228-chenweihua：字段对齐后端 FeRsvSlotRule / FeRsvSlotException
  // （ruleName/weekdays/timeFrom/timeTo/slotMinutes/intervalMin/capacity/status；
  //  例外为 exceptionDate/exceptionType/timeFrom/timeTo/capacity/reason），
  // name 为 ConfigRow 的兼容展示名，与真实字段保持同义。
  const slotRules: Array<Api.Reservation.ConfigRow & Record<string, unknown>> = [
    {
      id: 'sr-1',
      name: '工作日 9:00-18:00 整点时段',
      ruleName: '工作日 9:00-18:00 整点时段',
      serviceId: '1',
      weekdays: '1,2,3,4,5',
      timeFrom: '09:00',
      timeTo: '18:00',
      slotMinutes: 60,
      intervalMin: 60,
      capacity: 1,
      status: '0',
      remark: '整点起约，每场 1 小时',
      createTime: created
    },
    {
      id: 'sr-2',
      name: '工单全天时段',
      ruleName: '工单全天时段',
      serviceId: '6',
      weekdays: '1,2,3,4,5',
      timeFrom: '09:00',
      timeTo: '18:00',
      slotMinutes: 30,
      intervalMin: 30,
      capacity: 3,
      status: '0',
      remark: '每 30 分钟一个时段',
      createTime: created
    },
    {
      id: 'sr-3',
      name: '上门服务时段',
      ruleName: '上门服务时段',
      serviceId: '9',
      weekdays: '1,2,3,4,5,6',
      timeFrom: '08:00',
      timeTo: '17:00',
      slotMinutes: 60,
      intervalMin: 60,
      capacity: 2,
      status: '0',
      remark: '含周末',
      createTime: created
    }
  ];

  const slotExceptions: Array<Api.Reservation.ConfigRow & Record<string, unknown>> = [
    {
      id: 'se-1',
      name: '元旦闭馆',
      serviceId: '1',
      exceptionDate: fmtDay(dayAt(5, 0)),
      exceptionType: 'close',
      reason: '元旦闭馆，全时段关闭',
      remark: '全时段关闭',
      createTime: created
    },
    {
      id: 'se-2',
      name: '设备检修日',
      serviceId: '1',
      exceptionDate: fmtDay(dayAt(8, 0)),
      exceptionType: 'partial',
      timeFrom: '09:00',
      timeTo: '12:00',
      reason: '设备检修，仅下午开放',
      remark: '仅下午开放',
      createTime: created
    }
  ];

  return {
    portals,
    scenes,
    catalogs,
    services,
    runtimeConfigs,
    resources: RESOURCE_SEEDS,
    resourceTags,
    slots,
    slotRules,
    slotExceptions,
    orders,
    pays,
    credentials,
    grabPool,
    queueTickets,
    waitings,
    kb: buildKb(),
    faultCodes: faulCodes,
    slaPolicies,
    maintPlans,
    assets,
    parts,
    serviceAreas,
    dispatchRules,
    prioRules,
    payChannels,
    formDefs,
    flowTemplates,
    flowSteps,
    dispatchCandidates,
    reviews: [
      {
        orderId: '1008',
        score: 5,
        content: '会议室环境很好，设备齐全',
        tags: ['环境好', '设备齐全'],
        createTime: fmtDateTime(dayAt(-2, 11, 0))
      },
      {
        orderId: '2004',
        score: 4,
        content: '发布会组织有序',
        tags: ['组织有序'],
        createTime: fmtDateTime(dayAt(-2, 16, 0))
      },
      {
        orderId: '3007',
        score: 5,
        content: '工程师响应很快',
        tags: ['响应快', '技术专业'],
        createTime: fmtDateTime(dayAt(-2, 12, 0))
      },
      { orderId: '4005', score: 4, content: '维修及时', tags: ['响应快'], createTime: fmtDateTime(dayAt(-2, 17, 0)) },
      {
        orderId: '5004',
        score: 5,
        content: '安装师傅很专业',
        tags: ['技术专业'],
        createTime: fmtDateTime(dayAt(-3, 16, 0))
      }
    ],
    nextSeq: 9000
  };
}
