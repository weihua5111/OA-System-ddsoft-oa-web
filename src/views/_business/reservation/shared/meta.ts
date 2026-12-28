/**
 * 20261228-chenweihua
 * 预约子系统共用展示元数据：内部枚举 → 中文标签 / 图标名 / 语义色调。
 *
 * 仅做展示映射，不承载业务规则；真实状态与权限仍以接口返回为准。
 * 色调只给语义名（primary/info/success/warning/danger），颜色由 CSS 变量决定，不写死色值。
 */
export type Tone = 'primary' | 'info' | 'success' | 'warning' | 'danger';

export interface BizMeta {
  key: Api.Reservation.BizForm;
  /** 完整名称（门户/筛选） */
  label: string;
  /** 短名称（徽标/页签） */
  short: string;
  icon: string;
  tone: Tone;
  route: string;
  /** 卡片主操作文案（按形态区分：预约/报名/提单/报修） */
  cta: string;
}

export const BIZ_META: Record<Api.Reservation.BizForm, BizMeta> = {
  booking: {
    key: 'booking',
    label: '会议空间预约',
    short: '预约',
    icon: 'calplus',
    tone: 'primary',
    route: '/reservation',
    cta: '立即预约'
  },
  signup: {
    key: 'signup',
    label: '活动报名',
    short: '报名',
    icon: 'ticket',
    tone: 'info',
    route: '/reservation/registration',
    cta: '立即报名'
  },
  workorder: {
    key: 'workorder',
    label: '工单处理',
    short: '工单',
    icon: 'desktop',
    tone: 'success',
    route: '/reservation/workbench',
    cta: '立即提单'
  },
  repair: {
    key: 'repair',
    label: '设施报修',
    short: '报修',
    icon: 'wrench',
    tone: 'warning',
    route: '/reservation/book?serviceId=7',
    cta: '立即报修'
  },
  onsite: {
    key: 'onsite',
    label: '上门服务',
    short: '上门',
    icon: 'pin',
    tone: 'primary',
    route: '/reservation/book?serviceId=9',
    cta: '立即预约'
  }
};

export const BIZ_FORM_LIST: Api.Reservation.BizForm[] = ['booking', 'signup', 'workorder', 'repair', 'onsite'];

export function bizMeta(form?: string | null): BizMeta {
  return BIZ_META[(form as Api.Reservation.BizForm) ?? 'booking'] ?? BIZ_META.booking;
}

/** 场景 → 图标（取 shell/nav 的 RSV_ICONS 名称） */
export const SCENE_ICON: Record<string, string> = {
  'scene-meeting': 'calplus',
  'scene-admin': 'ledger',
  'scene-training': 'book',
  'scene-it': 'desktop',
  'scene-facility': 'wrench',
  'scene-onsite': 'route',
  'scene-visit': 'idcard'
};

export const SCENE_LABEL: Record<string, string> = {
  'scene-meeting': '会议室预约',
  'scene-admin': '行政服务',
  'scene-training': '培训活动',
  'scene-it': '技术运维',
  'scene-facility': '设施报修',
  'scene-onsite': '上门服务',
  'scene-visit': '访客接待'
};

export function sceneIcon(sceneId?: string | null, fallback?: string): string {
  if (sceneId && SCENE_ICON[sceneId]) return SCENE_ICON[sceneId];
  return fallback || 'layers';
}

export function sceneLabel(sceneId?: string | null, fallback?: string): string {
  if (sceneId && SCENE_LABEL[sceneId]) return SCENE_LABEL[sceneId];
  return fallback || '综合服务';
}

export const SLOT_MODE_LABEL: Record<string, string> = {
  interval: '时段预约',
  session: '场次预约',
  quota: '名额预约'
};

export const SLOT_MODE_HINT: Record<string, string> = {
  interval: '按固定时段选择开始时间，先到先得',
  session: '按场次整场预约，每场独立名额',
  quota: '在有效期内占用一个名额，不固定时段'
};

export const RESOURCE_TYPE_LABEL: Record<string, string> = {
  person: '人员服务',
  asset: '空间设备',
  virtual: '虚拟名额'
};

export const RESOURCE_KIND_LABEL: Record<string, string> = {
  person: '人员',
  room: '场地',
  vehicle: '车辆',
  equipment: '设备',
  site: '现场',
  quota: '名额'
};

export const CREDENTIAL_LABEL: Record<string, string> = {
  visitor_pass: '访客通行证',
  registration_ticket: '报名电子票',
  service_voucher: '服务核销凭证'
};

export const QR_MODE_LABEL: Record<string, string> = {
  dynamic: '动态二维码',
  static_inline: '静态票码'
};

export const CHECKIN_MODE_LABEL: Record<string, string> = {
  qrcode: '扫码签到',
  code: '核验码签到',
  location: '定位签到',
  manual: '人工签到'
};

/** 运行时配置开关的中文清单（详情页/后台预览共用） */
export const NEED_FLAG_LABEL: Array<{ key: keyof Api.Reservation.ServiceRuntimeConfig; label: string }> = [
  { key: 'needAccept', label: '受理审核' },
  { key: 'needApproval', label: '轻量审批' },
  { key: 'needDispatch', label: '派单分配' },
  { key: 'needDoubleConfirm', label: '受约人确认' },
  { key: 'needServiceForm', label: '服务表单' },
  { key: 'needStart', label: '开始服务' },
  { key: 'needFinish', label: '结束服务' },
  { key: 'needResultConfirm', label: '结果确认' },
  { key: 'needReview', label: '服务评价' },
  { key: 'needPay', label: '在线支付' }
];

/** 把 show 的文本截断成「YYYY-MM-DD HH:mm」短口径，空值回退 '--' */
export function shortTime(value?: string | null): string {
  if (!value) return '--';
  return value.length > 16 ? value.slice(0, 16) : value;
}

/** 把文本日期切成「MM-DD HH:mm」 */
export function shortDate(value?: string | null): string {
  if (!value) return '--';
  return value.length > 16 ? value.slice(5, 16) : value.slice(5);
}

/** 额度进度：已用 / 总量 → 百分比（0-100） */
export function percent(used: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}
