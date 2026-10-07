/**
 * 20261007-chenweihua
 * 门户文案兜底表：PortalConfig 文案键缺失时按 bizForm 回落到这里的内置默认档，绝不显示 undefined。
 *
 * 约束：
 *   1. 页面里禁止硬编码业务文案，统一经 usePortalText() 读「配置 → 兜底表」两级。
 *   2. 键名与 P0 §1.6.2 PortalConfig 的 nav/action/status 分组对齐。
 *   3. 20261007-chenweihua（P4 审计修复）：store.text() 的兜底链最后一级是「原样返回 key」，
 *      所以只要本表缺键，页面就会把 `provider_serving` / `wb_sla_warn` / `grab` 这类
 *      内部键名当文案直接渲染到界面上（英文键泄漏）。原表只覆盖了 12 个 action、
 *      6 个 nav，而页面实际用到 14 个 action、16 个 nav（含 provider_/wb_ 前缀的
 *      工作台页签），缺口 4 action + 10 nav。此处补齐为「页面用到的键 = 表里有的键」，
 *      并保证 5 个形态档键集完全一致（便于对照维护）。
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
    nav: {
      home: '首页',
      services: '服务广场',
      my: '我的预约',
      todo: '待办',
      workbench: '工作台',
      knowledge: '帮助',
      // 服务执行页分区标题
      service_form: '服务表单',
      result_form: '结果录入',
      attachments: '附件',
      // 受约人工作台页签（provider/index.vue）
      provider_pending_confirm: '待我确认',
      provider_pending_service: '待我服务',
      provider_serving: '服务中',
      provider_finished: '已完成',
      // 运营工作台页签（workbench/index.vue）
      wb_pending_accept: '待受理',
      wb_pending_dispatch: '待派单',
      wb_sla_warn: '超时预警'
    },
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
      finish: '结束服务',
      grab: '抢单',
      transfer: '转派',
      reason: '原因',
      execute_submit: '提交'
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
    nav: {
      home: '首页',
      services: '活动广场',
      my: '我的报名',
      todo: '待办',
      workbench: '工作台',
      knowledge: '帮助',
      service_form: '信息表单',
      result_form: '结果录入',
      attachments: '附件',
      provider_pending_confirm: '待我确认',
      provider_pending_service: '待我审核',
      provider_serving: '审核中',
      provider_finished: '已通过',
      wb_pending_accept: '待受理',
      wb_pending_dispatch: '待派单',
      wb_sla_warn: '超时预警'
    },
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
      finish: '结束服务',
      grab: '接单',
      transfer: '转派',
      reason: '原因',
      execute_submit: '提交'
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
    nav: {
      home: '首页',
      services: '服务目录',
      my: '我的工单',
      todo: '待办',
      workbench: '工作台',
      knowledge: '知识库',
      service_form: '处理单',
      result_form: '结果录入',
      attachments: '附件',
      provider_pending_confirm: '待我确认',
      provider_pending_service: '待我处理',
      provider_serving: '处理中',
      provider_finished: '已办结',
      wb_pending_accept: '待受理',
      wb_pending_dispatch: '待派单',
      wb_sla_warn: '超时预警'
    },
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
      finish: '处理完成',
      grab: '接单',
      transfer: '转派',
      reason: '原因',
      execute_submit: '提交'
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
    nav: {
      home: '首页',
      services: '报修目录',
      my: '我的报修',
      todo: '待办',
      workbench: '工作台',
      knowledge: '知识库',
      service_form: '维修单',
      result_form: '结果录入',
      attachments: '附件',
      provider_pending_confirm: '待我确认',
      provider_pending_service: '待我维修',
      provider_serving: '维修中',
      provider_finished: '已完成',
      wb_pending_accept: '待受理',
      wb_pending_dispatch: '待派单',
      wb_sla_warn: '超时预警'
    },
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
      finish: '维修完成',
      grab: '接单',
      transfer: '转派',
      reason: '原因',
      execute_submit: '提交'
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
      knowledge: '帮助',
      service_form: '服务单',
      result_form: '结果录入',
      attachments: '附件',
      provider_pending_confirm: '待我确认',
      provider_pending_service: '待我上门',
      provider_serving: '服务中',
      provider_finished: '已完成',
      wb_pending_accept: '待受理',
      wb_pending_dispatch: '待派单',
      wb_sla_warn: '超时预警'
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
      finish: '服务完成',
      grab: '接单',
      transfer: '转派',
      reason: '原因',
      execute_submit: '提交'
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

/**
 * 通用文案档：字段标签 / 步骤名 / 空态等，5 个 bizForm 完全一致、不随形态变化。
 * 单独一档是为了避免在 5 个形态档里重复同一批键（17×5 条）。
 *
 * 20261007-chenweihua（P4 审计修复）：原实现把这些标签直接硬编码在页面里
 * （`title="Trace"` / `placeholder="name"` / `description="no portals"` / `:title="k"`
 * 其中 k 是 `resource|slot|form|confirm|pay` 这样的内部键名），
 * 既违反「页面零业务文案」，也让界面出现裸英文/裸键名。
 * store.text() 的兜底链因此扩展为四级：
 *   门户配置 → 本形态默认档 → 本通用档 → 原样返回 key。
 * 键名前缀约定：f_ 字段标签 / step_ 步骤名 / empty_ 空态。
 */
export const COMMON_COPY: CopyBundle = {
  nav: {
    // 「我的单据」页签（my/index.vue）。
    // 放通用档而不是五份形态默认档：这五个键是形态固有语义（我的预约/我的报名/…），
    // 每个门户都会用到；且此前 navLabels.my_booking 等键在前后端都不存在，
    // 五个页签全部回落到 nav.my，页面上五个 Tab 显示成同一个名字。
    my_booking: '我的预约',
    my_signup: '我的报名',
    my_workorder: '我的工单',
    my_repair: '我的维修',
    my_onsite: '我的服务',
    // 步骤名（预约向导 NSteps）
    step_resource: '选资源',
    step_slot: '选时段',
    step_form: '填表单',
    step_confirm: '确认',
    step_pay: '支付',
    // 字段标签
    f_service_id: '服务 ID',
    f_resource: '资源',
    f_slot: '时段',
    f_name: '名称',
    f_rule_name: '规则名称',
    f_week_rules: '周排班规则',
    f_exceptions: '例外日期',
    f_generate: '批量生成',
    f_panel_id: '面板 ID',
    f_user_id: '受约人 ID',
    f_mobile: '手机号',
    f_code: '验证码',
    f_search: '搜索',
    f_trace: '流转轨迹',
    f_form: '表单快照',
    f_credential: '凭证',
    f_preview: '预览',
    slot: '时段',
    // 空态
    empty_fault_code: '暂无故障代码',
    empty_portal: '暂无门户配置'
  },
  action: {},
  status: {}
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
