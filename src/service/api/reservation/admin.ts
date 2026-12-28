/**
 * 20261007-chenweihua
 * 后台配置域接口：门户品牌/文案/服务/资源/时段/规则/SLA/资产/巡检/故障/知识库/配件/服务范围/派单规则。
 * 列表接口统一 PageListResult 外壳，权限码由后端校验，前端用 useAuth 控制按钮。
 *
 * 20261228-chenweihua：接入演示数据层——演示开关开启时走内存库（增删改即时生效），
 * 关闭时走真实后端；每个方法保持原签名不变。
 */
import { request } from '@/service/request';
import { isReservationDemo } from './demo/mode';
import { reservationDemoApi } from './demo';

const demoAdmin = reservationDemoApi.admin;

function page<T>(url: string, params: Record<string, unknown>) {
  return request<Api.Reservation.PageListResult<T>>({ url, method: 'get', params });
}
function save(url: string, data: Record<string, unknown>) {
  return request<null>({ url, method: 'post', data });
}
function remove(url: string, id: string) {
  return request<null>({ url, method: 'post', data: { id } });
}

// 门户品牌与文案
export const portalAdminApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.portalAdminApi.page(params)
      : page<Api.Reservation.PortalAdmin>('/reservation/portal/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.portalAdminApi.save(data) : save('/reservation/portal/save', data),
  saveCopy: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.portalAdminApi.saveCopy(data) : save('/reservation/portal/copy/save', data)
};

// 场景/服务类型
export const sceneApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.sceneApi.page(params)
      : page<Api.Reservation.ConfigRow>('/reservation/scene/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.sceneApi.save(data) : save('/reservation/scene/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.sceneApi.remove(id) : remove('/reservation/scene/remove', id)
};

// 服务管理
export const serviceApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.serviceApi.page(params)
      : page<Api.Reservation.ServiceCatalogItem>('/reservation/service/page', params),
  detail: (id: string) =>
    isReservationDemo()
      ? demoAdmin.serviceApi.detail(id)
      : request<Record<string, unknown>>({ url: `/reservation/service/${id}`, method: 'get' }),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.serviceApi.save(data) : save('/reservation/service/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.serviceApi.remove(id) : remove('/reservation/service/remove', id)
};

// 资源管理
export const resourceApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.resourceApi.page(params)
      : page<Api.Reservation.Resource>('/reservation/resource/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.resourceApi.save(data) : save('/reservation/resource/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.resourceApi.remove(id) : remove('/reservation/resource/remove', id)
};

// 时段规则与例外
export const slotApi = {
  rulePage: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.slotApi.rulePage(params)
      : page<Api.Reservation.ConfigRow>('/reservation/slot-rule/page', params),
  exceptionPage: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.slotApi.exceptionPage(params)
      : page<Api.Reservation.ConfigRow>('/reservation/slot-exception/page', params),
  saveRule: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.slotApi.saveRule(data) : save('/reservation/slot-rule/save', data),
  saveException: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.slotApi.saveException(data) : save('/reservation/slot-exception/save', data),
  /**
   * 删除周模板 / 例外日。
   * 20261009-audit：后端 SlotInventoryController 一直提供
   * POST /reservation/slot-rule/remove 与 /reservation/slot-exception/remove，
   * 前端从未封装——配错的时段模板只能新增不能删，页面越用越脏。
   */
  removeRule: (id: string) =>
    isReservationDemo() ? demoAdmin.slotApi.removeRule(id) : remove('/reservation/slot-rule/remove', id),
  removeException: (id: string) =>
    isReservationDemo() ? demoAdmin.slotApi.removeException(id) : remove('/reservation/slot-exception/remove', id),
  /** 批量生成：前端只提交 slotRuleId/from/to，生成逻辑在后端 */
  generate: (data: { slotRuleId: string; from: string; to: string }) =>
    isReservationDemo()
      ? demoAdmin.slotApi.generate(data)
      : request<number>({ url: '/reservation/slot/generate', method: 'post', data })
};

// SLA 策略
export const slaApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.slaApi.page(params)
      : page<Api.Reservation.SlaPolicy>('/reservation/sla/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.slaApi.save(data) : save('/reservation/sla/save', data),
  remove: (id: string) => (isReservationDemo() ? demoAdmin.slaApi.remove(id) : remove('/reservation/sla/remove', id))
};

// 巡检维保计划
export const maintPlanApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.maintPlanApi.page(params)
      : page<Api.Reservation.ConfigRow>('/reservation/maint-plan/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.maintPlanApi.save(data) : save('/reservation/maint-plan/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.maintPlanApi.remove(id) : remove('/reservation/maint-plan/remove', id)
};

// 资产
export const assetApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.assetApi.page(params)
      : page<Api.Reservation.Asset>('/reservation/asset/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.assetApi.save(data) : save('/reservation/asset/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.assetApi.remove(id) : remove('/reservation/asset/remove', id)
};

// 故障分类
export const faultCodeApi = {
  tree: () =>
    isReservationDemo()
      ? demoAdmin.faultCodeApi.tree()
      : request<Api.Reservation.FaultCode[]>({ url: '/reservation/fault-code/tree', method: 'get' }),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.faultCodeApi.save(data) : save('/reservation/fault-code/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.faultCodeApi.remove(id) : remove('/reservation/fault-code/remove', id)
};

// 知识库
export const kbApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.kbApi.page(params) : page<Api.Reservation.Kb>('/reservation/kb/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.kbApi.save(data) : save('/reservation/kb/save', data),
  remove: (id: string) => (isReservationDemo() ? demoAdmin.kbApi.remove(id) : remove('/reservation/kb/remove', id))
};

// 配件耗材
export const partApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.partApi.page(params)
      : page<Api.Reservation.ConfigRow>('/reservation/part/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.partApi.save(data) : save('/reservation/part/save', data),
  remove: (id: string) => (isReservationDemo() ? demoAdmin.partApi.remove(id) : remove('/reservation/part/remove', id))
};

// 服务范围（地理围栏）
export const serviceAreaApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.serviceAreaApi.page(params)
      : page<Api.Reservation.ConfigRow>('/reservation/service-area/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.serviceAreaApi.save(data) : save('/reservation/service-area/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.serviceAreaApi.remove(id) : remove('/reservation/service-area/remove', id)
};

// 派单规则
export const dispatchRuleApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.dispatchRuleApi.page(params)
      : page<Api.Reservation.ConfigRow>('/reservation/dispatch-rule/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.dispatchRuleApi.save(data) : save('/reservation/dispatch-rule/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.dispatchRuleApi.remove(id) : remove('/reservation/dispatch-rule/remove', id)
};

/**
 * 优先级判定规则（VIP / SLA 风险 / 停机报修置顶），后端在派单与排序时消费。
 * 20261009-audit：本域此前是唯一一个漏封装的同构 CRUD 家族——
 * 页面 admin/prio-rule 自己 import request 直连，绕过了本出口
 * （违反 index.ts「外部只从本出口引入预约相关接口」的约定），此处补齐。
 */
export const prioRuleApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.prioRuleApi.page(params)
      : page<Api.Reservation.ConfigRow>('/reservation/prio-rule/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.prioRuleApi.save(data) : save('/reservation/prio-rule/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.prioRuleApi.remove(id) : remove('/reservation/prio-rule/remove', id)
};

// 支付渠道（P2-26；Controller 为 POST 新建 / PUT 更新 / DELETE，与 save() 语义不同）
export const payChannelApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.payChannelApi.page(params)
      : page<Api.Reservation.PayChannel>('/reservation/pay-channel/page', params),
  get: (id: string | number) =>
    isReservationDemo()
      ? demoAdmin.payChannelApi.get(id)
      : request<Api.Reservation.PayChannel>({ url: `/reservation/pay-channel/${id}`, method: 'get' }),
  /** 启用渠道列表（供支付下单选择） */
  listEnabled: (channel?: string) =>
    isReservationDemo()
      ? demoAdmin.payChannelApi.listEnabled(channel)
      : request<Api.Reservation.PayChannel[]>({
          url: '/reservation/pay-channel/enabled',
          method: 'get',
          params: channel ? { channel } : undefined
        }),
  /** 新建（POST 返回 id） */
  create: (data: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.payChannelApi.create(data)
      : request<number>({ url: '/reservation/pay-channel', method: 'post', data }),
  /** 更新（PUT；敏感字段留空时后端保留原值） */
  update: (data: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.payChannelApi.update(data)
      : request<number>({ url: '/reservation/pay-channel', method: 'put', data }),
  remove: (id: string) =>
    isReservationDemo()
      ? demoAdmin.payChannelApi.remove(id)
      : request<number>({ url: `/reservation/pay-channel/${id}`, method: 'delete' })
};

// 表单定义
export const formDefApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.formDefApi.page(params)
      : page<Api.Reservation.FormDef>('/reservation/form/page', params),
  /** 取某服务某类型的当前表单（三段表单按 serviceId+formType 各存一行） */
  getByType: (serviceId: number | string, formType: string) =>
    isReservationDemo()
      ? demoAdmin.formDefApi.getByType(serviceId, formType)
      : request<Api.Reservation.FormDef>({ url: `/reservation/form/${serviceId}/type/${formType}`, method: 'get' }),
  /** 保存：formContent 变化时后端自动升版本（见 FormNotifyConfigApplicationService.saveForm） */
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.formDefApi.save(data) : save('/reservation/form/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.formDefApi.remove(id) : remove('/reservation/form/remove', id)
};

// 场景配置包
export const catalogApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.catalogApi.page(params)
      : page<Api.Reservation.ConfigRow>('/reservation/catalog/page', params),
  save: (data: Record<string, unknown>) =>
    isReservationDemo() ? demoAdmin.catalogApi.save(data) : save('/reservation/catalog/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.catalogApi.remove(id) : remove('/reservation/catalog/remove', id)
};

// 流程模板（P2：步骤级超时/执行人配置；模板+步骤同体提交）
export const flowTemplateApi = {
  page: (params: Record<string, unknown>) =>
    isReservationDemo()
      ? demoAdmin.flowTemplateApi.page(params)
      : page<Api.Reservation.FlowTemplate>('/reservation/flow-template/page', params),
  detail: (id: string) =>
    isReservationDemo()
      ? demoAdmin.flowTemplateApi.detail(id)
      : request<Api.Reservation.FlowTemplate>({ url: `/reservation/flow-template/${id}`, method: 'get' }),
  steps: (id: string) =>
    isReservationDemo()
      ? demoAdmin.flowTemplateApi.steps(id)
      : request<Api.Reservation.FlowStep[]>({ url: `/reservation/flow-template/${id}/steps`, method: 'get' }),
  save: (data: { template: Record<string, unknown>; steps: Array<Record<string, unknown>> }) =>
    isReservationDemo() ? demoAdmin.flowTemplateApi.save(data) : save('/reservation/flow-template/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.flowTemplateApi.remove(id) : remove('/reservation/flow-template/remove', id)
};

// 资源标签（P2：技能/区域/等级，派单能力匹配主数据；保存为全量替换）
export const resourceTagApi = {
  list: (resourceId: string | number) =>
    isReservationDemo()
      ? demoAdmin.resourceTagApi.list(resourceId)
      : request<Api.Reservation.ResourceTag[]>({
          url: '/reservation/resource-tag/list',
          method: 'get',
          params: { resourceId }
        }),
  /** 按标签类型+值反查资源（派单匹配入口） */
  pair: (tagType: string, tagValue: string) =>
    isReservationDemo()
      ? demoAdmin.resourceTagApi.pair(tagType, tagValue)
      : request<Api.Reservation.ResourceTag[]>({
          url: '/reservation/resource-tag/pair',
          method: 'get',
          params: { tagType, tagValue }
        }),
  /** 全量替换某资源的标签 */
  save: (data: { resourceId: string | number; tags: Array<Record<string, unknown>> }) =>
    isReservationDemo() ? demoAdmin.resourceTagApi.save(data) : save('/reservation/resource-tag/save', data),
  remove: (id: string) =>
    isReservationDemo() ? demoAdmin.resourceTagApi.remove(id) : remove('/reservation/resource-tag/remove', id)
};
