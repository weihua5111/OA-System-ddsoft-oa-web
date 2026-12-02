/**
 * 20261026-chenweihua-流程实例日历 API
 *
 * 依赖：@/service/request
 * 被依赖：src/views/_business/rili-calendar/composables/useFlowEvents.ts
 * 约束：
 *  1. 后端把所有 Number 序列化成字符串（Jackson 3 的 NumberAsStringSerializer 是全局的），
 *     所以 status / holdUpStatus / timeOutStatus 一律声明成 number | string，由前端归一化；
 *  2. startTime / endTime 统一是 "yyyy-MM-dd HH:mm:ss" 本地时间字符串（无时区后缀），
 *     前端按本地时区解析，不要交给 new Date(string) 猜。
 */
import { request } from '@/service/request';

/** 日历里的一条流程实例 */
export interface FlowCalendarInstance {
  /** 流程实例ID */
  instId: string;
  /** 实例标题（fe_wf_inst_info.name，与流程详情页 profile.name 同源；未配置标题时退回流程定义名） */
  title?: string;
  /** 流水号 */
  sn?: string;
  /** 发起人姓名 */
  starterName?: string;
  /** 当前办理人 */
  curhandler?: string;
  /** 当前步骤名称 */
  stepName?: string;
  /** 紧急程度 */
  urgency?: string;
  /** 业务类型 */
  businessType?: string;
  /** 实例状态：1-进行中 2-办理中 3-已完成 9-已结束 99-已作废；挂起另见 holdUpStatus（后端可能序列化成字符串） */
  status?: number | string;
  /** 挂起状态：0-未挂起 1-已挂起 */
  holdUpStatus?: number | string;
  /** 超时状态：0-未超时 1-即将超时（预警） 2-已超时 */
  timeOutStatus?: number | string;
  /** 实例新建（发起）时间 */
  startTime?: string;
  /** 审核结束时间；未办结时为 null */
  endTime?: string | null;
  /** 当前任务ID（用于跳转到审批详情） */
  taskId?: string;
  /** 表单ID（用于跳转到审批详情） */
  formId?: string;
  /**
   * 流程键（对应 fe_wf_model.model_key）
   *
   * 20261027-chenweihua-补：点日历上的流程条要在新窗口打开流程详情，
   * 详情页 URL 的 definitionId 段用的就是它（与审批列表「查看详情」同口径）。
   */
  procKey?: string;
}

/** 查询参数：时间区间为闭区间，格式 "yyyy-MM-dd HH:mm:ss" */
export interface FlowCalendarQuery {
  startTime?: string;
  endTime?: string;
}

/**
 * 获取日历视图要用的流程实例
 *
 * @description 按时间区间返回与该区间有交集的流程实例（个人可见范围）
 * @param params 时间区间（闭区间）
 * @param signal 取消信号：调用方翻月/卸载时丢弃在飞的旧查询用
 *
 * 20261029-chenweihua-补 signal：请求层（packages/axios）在未传 signal 时会自己造一个
 * AbortController 并登记进 abortControllerMap，只有「登出」这类全局动作才会统一取消；
 * 日历需要的取消粒度是「区间一变就掐上一个请求」，只能由调用方把 signal 传进来。
 * 传了 signal 后该请求不进 abortControllerMap，正是想要的隔离。
 */
export function fetchFlowCalendarInstances(params?: FlowCalendarQuery, signal?: AbortSignal) {
  return request<FlowCalendarInstance[]>({
    url: '/workflow/task/calendar',
    method: 'get',
    params,
    signal
  });
}
