/**
 * 20261007-chenweihua
 * 门户文案兜底表：PortalConfig 文案键缺失时按 bizForm 回落到这里的内置默认档，绝不显示 undefined。
 *
 * 约束：
 *   1. 页面里禁止硬编码业务文案，统一经 usePortalText() 读「配置 → 兜底表」两级。
 *   2. 键名与 P0 §1.6.2 PortalConfig 的 nav/action/status 分组对齐。
 */
// 20261007-chenweihua: Api 为全局环境命名空间（src/typings/api/*.d.ts），无需导入

type BizForm = Api.Reservation.BizForm;

interface CopyBundle {
  nav: Record<string, string>;
  action: Record<string, string>;
  status: Record<string, string>;
}

/** 各形态默认文案档：booking 预约 / signup 报名 / workorder 工单 / repair 报修 / onsite 上门 */
export const PORTAL_DEFAULT_COPY: Record<BizForm, CopyBundle> = {
  booking: {
    nav: { home: '首页', services: '服务广场', my: '我的预约', todo: '待办', workbench: '工作台', knowledge: '帮助' },
    action: {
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
      finish: '结束服务'
    },
    status: {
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
    }
  },
  signup: {
    nav: { home: '首页', services: '活动广场', my: '我的报名', todo: '待办', workbench: '工作台', knowledge: '帮助' },
    action: {
      submit: '提交报名',
      book: '立即报名',
      cancel: '取消报名',
      reschedule: '改期',
      confirm: '确认',
      review: '评价',
      detail: '查看详情',
      checkin: '签到',
      pay: '去支付',
      dispatch: '派单',
      start: '开始服务',
      finish: '结束服务'
    },
    status: {
      draft: '草稿',
      submitted: '待审核',
      accepted: '已通过',
      assigned: '待确认',
      provider_confirmed: '已确认',
      confirmed: '报名成功',
      pending_payment: '待缴费',
      pending_service_form: '待填信息',
      ready: '待参加',
      servicing: '进行中',
      finished: '待确认',
      result_confirmed: '待评价',
      completed: '已完成',
      cancelled: '已取消',
      rejected: '未通过',
      noshow: '未到场',
      expired: '已过期',
      passed: '已过号'
    }
  },
  workorder: {
    nav: { home: '首页', services: '服务目录', my: '我的工单', todo: '待办', workbench: '工作台', knowledge: '知识库' },
    action: {
      submit: '提交工单',
      book: '我要报单',
      cancel: '撤销工单',
      reschedule: '改期',
      confirm: '确认',
      review: '评价',
      detail: '查看详情',
      checkin: '到达打卡',
      pay: '去支付',
      dispatch: '派单',
      start: '开始处理',
      finish: '处理完成'
    },
    status: {
      draft: '草稿',
      submitted: '待受理',
      accepted: '已受理',
      assigned: '已派单',
      provider_confirmed: '工程师已接单',
      confirmed: '已确认',
      pending_payment: '待支付',
      pending_service_form: '待填处理单',
      ready: '待处理',
      servicing: '处理中',
      finished: '待结果确认',
      result_confirmed: '待评价',
      completed: '已办结',
      cancelled: '已撤销',
      rejected: '已驳回',
      noshow: '爽约',
      expired: '已超时',
      passed: '已过号'
    }
  },
  repair: {
    nav: { home: '首页', services: '报修目录', my: '我的报修', todo: '待办', workbench: '工作台', knowledge: '知识库' },
    action: {
      submit: '提交报修',
      book: '我要报修',
      cancel: '取消报修',
      reschedule: '改约',
      confirm: '确认',
      review: '评价',
      detail: '查看详情',
      checkin: '到达打卡',
      pay: '去支付',
      dispatch: '派单',
      start: '开始维修',
      finish: '维修完成'
    },
    status: {
      draft: '草稿',
      submitted: '待受理',
      accepted: '已受理',
      assigned: '已派单',
      provider_confirmed: '技师已接单',
      confirmed: '已确认',
      pending_payment: '待支付',
      pending_service_form: '待填维修单',
      ready: '待维修',
      servicing: '维修中',
      finished: '待验收',
      result_confirmed: '待评价',
      completed: '已完成',
      cancelled: '已取消',
      rejected: '已驳回',
      noshow: '爽约',
      expired: '已超时',
      passed: '已过号'
    }
  },
  onsite: {
    nav: {
      home: '首页',
      services: '服务目录',
      my: '我的上门服务',
      todo: '待办',
      workbench: '工作台',
      knowledge: '帮助'
    },
    action: {
      submit: '提交叫单',
      book: '立即叫单',
      cancel: '取消叫单',
      reschedule: '改期',
      confirm: '确认',
      review: '评价',
      detail: '查看详情',
      checkin: '到达打卡',
      pay: '去支付',
      dispatch: '派单',
      start: '开始服务',
      finish: '服务完成'
    },
    status: {
      draft: '草稿',
      submitted: '待受理',
      accepted: '已受理',
      assigned: '已派单',
      provider_confirmed: '服务者已接单',
      confirmed: '已确认',
      pending_payment: '待支付',
      pending_service_form: '待填服务单',
      ready: '待上门',
      servicing: '服务中',
      finished: '待验收',
      result_confirmed: '待评价',
      completed: '已完成',
      cancelled: '已取消',
      rejected: '已驳回',
      noshow: '爽约',
      expired: '已超时',
      passed: '已过号'
    }
  }
};

/** 状态色兜底：与功能方案 §10.3 设计语言一致。20261007-chenweihua：键名对齐 OrderStatusEnum 的 18 个 code */
export const STATUS_FALLBACK_COLOR: Record<string, string> = {
  submitted: '#B45309',
  pending_payment: '#B45309',
  pending_service_form: '#B45309',
  accepted: '#0EA5E9',
  assigned: '#0EA5E9',
  provider_confirmed: '#0EA5E9',
  confirmed: '#0EA5E9',
  ready: '#0EA5E9',
  servicing: '#0EA5E9',
  finished: '#0EA5E9',
  result_confirmed: '#0EA5E9',
  completed: '#16A34A',
  cancelled: '#94A3B8',
  rejected: '#DC2626',
  noshow: '#DC2626',
  passed: '#94A3B8',
  expired: '#94A3B8',
  draft: '#94A3B8'
};
