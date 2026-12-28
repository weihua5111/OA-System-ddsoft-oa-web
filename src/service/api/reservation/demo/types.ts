/**
 * 20261228-chenweihua
 * 预约演示内存库的数据结构（只描述演示层内部，不对外暴露）。
 *
 * 依赖：无（Api.Reservation 为全局类型）
 * 被依赖：seed.ts / store.ts / index.ts / store.ts 的页面
 * 约束：所有列表均为可变的浅层集合，store 操作直接改数组/对象，页面重新拉取即见变化。
 */

/** 服务目录行：目录展示字段 + 后台九项 need_* 编排字段（后台 CRUD 共用同一条记录） */
export interface DemoServiceRow extends Api.Reservation.ServiceCatalogItem {
  status?: string;
  needAccept?: boolean;
  needDispatch?: boolean;
  needDoubleConfirm?: boolean;
  needApproval?: boolean;
  needServiceForm?: boolean;
  needStart?: boolean;
  needFinish?: boolean;
  needResultConfirm?: boolean;
  needReview?: boolean;
  needPay?: boolean;
  hostCanModify?: boolean;
  qrMode?: Api.Reservation.QrMode;
  dynamicRefreshSec?: number;
  applyFormId?: string;
  serviceFormId?: string;
  reviewFormId?: string;
  slaId?: string;
  [key: string]: unknown;
}

/** 订单行：订单列表/详情共用，附加手机号供外部查询演示（不影响契约字段） */
export interface DemoOrderRow extends Api.Reservation.OrderDetail {
  applicantMobile?: string;
  resourceId?: string;
  slotId?: string;
  reviewScore?: number;
}

/** 知识库行：列表与后台 CRUD 共用，允许后台扩展字段 */
export interface DemoKbRow extends Api.Reservation.Kb {
  [key: string]: unknown;
}

/** 评价记录行（仅演示层用于统计均分） */
export interface DemoReviewRow {
  orderId: string;
  score: number;
  content: string;
  tags: string[];
  anonymous?: boolean;
  createTime: string;
}

/** 演示内存库整体形态 */
export interface ReservationDemoDb {
  portals: Record<string, Api.Reservation.PortalAdmin>;
  scenes: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  catalogs: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  services: DemoServiceRow[];
  runtimeConfigs: Record<string, Api.Reservation.ServiceRuntimeConfig>;
  resources: Array<Api.Reservation.Resource & Record<string, unknown>>;
  resourceTags: Api.Reservation.ResourceTag[];
  slots: Api.Reservation.Slot[];
  slotRules: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  slotExceptions: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  orders: DemoOrderRow[];
  pays: Api.Reservation.OrderPay[];
  credentials: Record<string, Api.Reservation.Credential>;
  grabPool: Api.Reservation.GrabPoolItem[];
  queueTickets: Api.Reservation.QueueTicket[];
  waitings: Api.Reservation.Waiting[];
  kb: DemoKbRow[];
  faultCodes: Api.Reservation.FaultCode[];
  slaPolicies: Api.Reservation.SlaPolicy[];
  maintPlans: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  assets: Api.Reservation.Asset[];
  parts: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  serviceAreas: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  dispatchRules: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  prioRules: Array<Api.Reservation.ConfigRow & Record<string, unknown>>;
  payChannels: Api.Reservation.PayChannel[];
  formDefs: Api.Reservation.FormDef[];
  flowTemplates: Api.Reservation.FlowTemplate[];
  flowSteps: Api.Reservation.FlowStep[];
  dispatchCandidates: Record<string, Api.Reservation.DispatchCandidate[]>;
  reviews: DemoReviewRow[];
  /** 自增序号，生成 id / 单号 / 票号用 */
  nextSeq: number;
}
