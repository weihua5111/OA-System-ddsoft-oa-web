/**
 * 20261007-chenweihua
 * 综合预约服务系统前后端共享契约类型。
 *
 * 依赖：无（纯类型）
 * 被依赖：src/service/api/reservation/*、src/store/modules/reservation/*、src/views/_business/reservation/**
 * 约束：
 *   1. 本文件字段名与后端 P0 冻结的 VO 一一对应，任何一方不得单方面改名。
 *   2. 出参里的 ID 字段一律 string（雪花 ID 防精度丢失）。
 */
declare namespace Api {
  namespace Reservation {
    /** 业务形态：决定用户看到的是哪套系统、哪套文案、哪套默认流程 */
    type BizForm = 'booking' | 'signup' | 'workorder' | 'repair' | 'onsite';

    /** 时段三模式：间隔 / 场次 / 名额池 */
    type SlotMode = 'interval' | 'session' | 'quota';

    /** 资源库存语义：人员 / 空间物品 / 虚拟容量 */
    type ResourceType = 'person' | 'asset' | 'virtual';

    /**
     * 资源展示语义分类（20261007 补，之前是裸 string）。
     * 与 ResourceType 正交：前者管「库存能不能被占用」，本类型管「在界面上怎么称呼它」。
     * 取值抄自后端 DDL `fe_rsv_resource.resource_kind` 列注释，不另造。
     */
    type ResourceKind = 'person' | 'room' | 'vehicle' | 'equipment' | 'site' | 'quota';

    /** 凭证渲染模式：动态二维码 / 内联静态票 */
    type QrMode = 'dynamic' | 'static_inline';

    /**
     * 18 态订单主状态（S0-S11 主链 + SP 待支付 + 5 异常终态）。
     * 20261007-chenweihua 审计修复：字面量此前与后端 OrderStatusEnum 漂移
     * （dispatched/serving/awaiting_result_confirm/reviewed 等为臆造值），现与
     * flowengine-reservation-domain 的 OrderStatusEnum.code 严格一一对应。
     */
    type OrderStatus =
      | 'draft'
      | 'submitted'
      | 'accepted'
      | 'assigned'
      | 'provider_confirmed'
      | 'confirmed'
      | 'pending_payment'
      | 'pending_service_form'
      | 'ready'
      | 'servicing'
      | 'finished'
      | 'result_confirmed'
      | 'completed'
      | 'cancelled'
      | 'rejected'
      | 'noshow'
      | 'expired'
      | 'passed';

    /** 门户配置：品牌 + 文案 + 首页布局 + 快捷入口，匿名可取 */
    interface PortalConfig {
      portalKey: string;
      bizForm: BizForm;
      siteName: string;
      siteSubtitle?: string;
      logoUrl?: string;
      logoDarkUrl?: string;
      faviconUrl?: string;
      brandColor: string;
      accentColor: string;
      /** 主色/强调/侧栏背景/文字/边框等颜色令牌 */
      colorTokens: Record<string, string>;
      themeMode: 'light' | 'dark' | 'follow';
      fontFamily?: string;
      radiusStyle: 'flat' | 'rounded';
      density: 'compact' | 'loose';
      heroTitle?: string;
      heroSubtitle?: string;
      bannerUrls: string[];
      noticeText?: string;
      quickEntries: Array<{ bizForm: string; icon: string; title: string; route: string }>;
      /** 首页区块：type 决定渲染哪种区块，order 决定排序，enabled 决定是否渲染 */
      layoutBlocks: Array<{ type: string; enabled: boolean; order: number; props?: Record<string, unknown> }>;
      navLabels: Record<string, string>;
      actionLabels: Record<string, string>;
      statusLabels: Record<string, { label: string; color: string }>;
    }

    /** 服务运行时配置：前台所有页面渲染的统一依据（页面不允许自己判断业务分支） */
    interface ServiceRuntimeConfig {
      serviceId: string;
      bizForm: BizForm;
      portalKey: string;
      needAccept: boolean;
      needDispatch: boolean;
      needDoubleConfirm: boolean;
      needServiceForm: boolean;
      needStart: boolean;
      needFinish: boolean;
      needResultConfirm: boolean;
      needReview: boolean;
      needPay: boolean;
      needApproval: boolean;
      autoIssueCredential: boolean;
      checkinMode: 'qrcode' | 'code' | 'location' | 'manual';
      /** 受约人确认时可否改时间/改人 */
      hostCanModify: boolean;
      allowReschedule: boolean;
      rescheduleFields: string[];
      rescheduleDeadlineMin: number;
      rescheduleLimit: number;
      slotMode: SlotMode;
      resourceType: ResourceType;
      /** form-create rule 数组，用 FormCreateRenderer 渲染 */
      applyForm?: unknown[];
      serviceForm?: unknown[];
      reviewForm?: unknown[];
      /** 凭证类型，取值须与后端 CredentialTypeEnum 的 code 一致 */
      credentialType?: 'visitor_pass' | 'registration_ticket' | 'service_voucher';
      qrMode: QrMode;
      dynamicRefreshSec: number;
      sla?: { clockType: 'dual' | 'single'; firstResponseMin?: number; resolveMin?: number; prio: string };
      featureFlags: Record<string, boolean | string | number>;
    }

    /** 后台 CRUD 通用字段声明（AdminCrud 抽屉表单用） */
    interface CrudField {
      key: string;
      label: string;
      type?: 'text' | 'number' | 'switch' | 'textarea' | 'select';
      options?: Array<{ label: string; value: string | number }>;
    }

    /** 分页结果统一外壳 */
    interface PageListResult<T> {
      total: number;
      rows: T[];
      pageNum: number;
      pageSize: number;
    }

    /** 时段（含余量） */
    interface Slot {
      id: string;
      serviceId: string;
      resourceId: string;
      resourceName?: string;
      slotTime: string;
      endTime: string;
      capacity: number;
      bookedCount: number;
      remain: number;
    }

    /** 服务目录项（广场卡片） */
    interface ServiceCatalogItem {
      id: string;
      name: string;
      bizForm: BizForm;
      sceneId?: string;
      sceneName?: string;
      coverUrl?: string;
      description?: string;
      slotMode: SlotMode;
      resourceType: ResourceType;
      /** 可约状态摘要，由后端聚合，前端只展示 */
      summary?: string;
    }

    /** 资源 */
    interface Resource {
      id: string;
      serviceId?: string;
      name: string;
      resourceType: ResourceType;
      /** 展示语义分类，与 resourceType 正交；取值见 fe_rsv_resource.resource_kind 列注释 */
      resourceKind: ResourceKind;
      tagNames?: string[];
      summary?: string;
      status?: string;
    }

    /** 表单定义（三段表单的 form-create rule，按服务+类型版本化；字段对齐后端 FeRsvFormDef） */
    interface FormDef {
      id?: string;
      /** 所属服务主键（保存必填） */
      serviceId?: number | null;
      /** 表单类型：apply 申请 / service 服务 / review 评价 */
      formType?: 'apply' | 'service' | 'review';
      formName?: string;
      /** form-create 的 rule JSON（字段定义/校验/联动），对应后端 form_content */
      formContent?: string;
      /** 表单选项 JSON（下拉数据源等运行时配置），与 rule 分离，对应后端 form_option */
      formOption?: string;
      /** 版本号：formContent 变化时后端自动递增，前端不传 */
      version?: number;
      status?: string;
      delFlag?: string;
      createBy?: number;
      createTime?: string;
      updateBy?: number;
      updateTime?: string;
    }

    /** 订单列表项 */
    interface Order {
      id: string;
      orderNo: string;
      bizForm: BizForm;
      /** 所属服务，列表页按它拉运行时配置（如 hostCanModify） */
      serviceId?: string;
      /** 受约人待办主键（受约人 Tab 填充，接单/拒单入口）；台账等列表为 undefined */
      taskId?: string;
      status: OrderStatus;
      serviceName: string;
      applicantName?: string;
      deptName?: string;
      providerUserName?: string;
      slotTime?: string;
      endTime?: string;
      prio?: string;
      slaFirstResponseAt?: string;
      slaResolveAt?: string;
      createTime: string;
    }

    /** 订单详情（进度 + 时间轴 + 表单快照 + 可执行动作） */
    interface OrderDetail extends Order {
      /** 进度节点（后端按 need* 裁剪后返回） */
      steps: Array<{ key: string; label: string; status: 'done' | 'current' | 'pending'; time?: string }>;
      /** 全链路轨迹 */
      traces: Array<{ action: string; statusLabel: string; operator: string; time: string; remark?: string }>;
      /** 可执行动作列表由后端返回，前端不判断能不能执行 */
      actions: Array<{ action: string; label: string; primary?: boolean }>;
      /** 申请表单快照（form-create rule + 值） */
      applyFormSnapshot?: { rules: unknown[]; values: Record<string, unknown> };
      serviceFormSnapshot?: { rules: unknown[]; values: Record<string, unknown> };
      /** 凭证信息，qrMode 决定渲染方式 */
      credential?: Credential;
      cancelReason?: string;
      /** 审批驳回原因（审批驳回后回填） */
      rejectReason?: string;
      /** 履约详情（实际完成时间等），后端 OrderDetailVO 顶层字段 */
      fulfill?: { actualStartAt?: string; actualEndAt?: string; remark?: string };
    }

    /**
     * 支付流水（GET /reservation/pay/list）。
     * 20261007-chenweihua（P4 审计修复）：与后端 OrderPayVO 逐字段对齐，
     * 排除审计字段（delFlag/createBy/updateBy/updateTime），ID 一律 String（雪花 ID 防截断）。
     */
    interface OrderPay {
      id: string;
      orderId: string;
      orderNo: string;
      /** 金额 */
      amount: number;
      /** 方向：pay 收款 / refund 退费 */
      direction: 'pay' | 'refund';
      /** 支付渠道 offline/transfer/wechat/alipay/union */
      payChannel?: string;
      /** 渠道交易号 */
      tradeNo?: string;
      /** 退费规则快照 */
      refundRule?: string;
      /** 退费手续费 */
      refundFee?: number;
      status: string;
      operatorUserId?: string;
      /** 收款时间 */
      paidTime?: string;
      /** 退费时间 */
      refundTime?: string;
      remark?: string;
      createTime?: string;
    }

    /** 数字凭证（访客码 / 电子票 / 服务核销码）。审计修复：credentialType 枚举与后端冻结值对齐，补 dynamicRefreshSec */
    interface Credential {
      orderId: string;
      credentialType: 'visitor_pass' | 'registration_ticket' | 'service_voucher';
      qrMode: QrMode;
      qrUrl?: string;
      qrToken?: string;
      qrExpireAt?: string;
      /** 动态码建议刷新周期（秒），后端下发 */
      dynamicRefreshSec?: number;
      validFrom?: string;
      validTo?: string;
      status: string;
    }

    /**
     * 工作台待办 Tab。
     * 20261007-chenweihua（P4 审计修复）：补上受约人四栏（P4-17）的取值——
     * 原类型只声明了派单员三个 Tab，受约人页却传 pending_confirm/pending_service/serving/finished，
     * 后端未识别的 Tab 会走「不加条件」分支，四栏拿到的是同一份全量数据。
     * 后端已同步支持这四个取值（FeRsvOrderRepositoryImpl.applyQuery）。
     */
    type WorkbenchTab =
      | 'pending_accept'
      | 'pending_dispatch'
      | 'sla_warn'
      | 'pending_confirm'
      | 'pending_service'
      | 'serving'
      | 'finished';

    /** 派单候选（含命中原因，前端只展示） */
    interface DispatchCandidate {
      userId: string;
      userName: string;
      loadToday: number;
      score?: number;
      distanceKm?: number;
      /** 命中原因：能力匹配/负载最低/距离最近 */
      matchReason: string;
      tags?: string[];
    }

    /** 抢单池条目 */
    interface GrabPoolItem {
      orderId: string;
      orderNo: string;
      serviceName: string;
      slotTime?: string;
      grabDeadline: string;
      remainSec: number;
    }

    /**
     * 排队叫号票（GET /reservation/queue/list）。
     * 20261007-chenweihua（P4 审计修复）：大屏原先借 workbench/pending 的 tab 拉队列，
     * 而后端 workbenchTab 不认识 queue_* 取值 → 三个队列拿到的是同一份全量单。
     * 改用本类型对应的专用接口，一次请求拿全量再按 status 分组。
     */
    interface QueueTicket {
      id: string;
      ticketNo: string;
      orderId?: string;
      queueType?: string;
      windowId?: string;
      callCount?: number;
      status: 'waiting' | 'calling' | 'passed' | 'done';
      statusLabel?: string;
      createTime?: string;
    }

    /**
     * 候补条目（POST /reservation/waiting/{slotId}、GET /reservation/waiting/list）。
     * 20261009-audit：对应后端 WaitingVO（id/slotId/resourceId/seq/aheadCount 等）。
     */
    interface Waiting {
      id: string;
      slotId: string;
      resourceId?: string;
      /** 候补序号（时段内按加入顺序） */
      seq: number;
      /** 前面还有几位 */
      aheadCount?: number;
      /** waiting / offered / confirmed / expired / cancelled */
      status?: string;
      /** 转正确认窗口截止（被 offer 时非空） */
      offerExpireTime?: string;
      orderId?: string;
    }

    /** 派单结果（POST /reservation/dispatch/auto）：outcome 表达落点，前端不必猜字段是否为空 */
    interface DispatchResult {
      outcome: 'assigned' | 'in_pool' | 'to_manual';
      providerUserId?: string;
      providerName?: string;
      taskId?: string;
      reason?: string;
    }

    /** 部门统计行 */
    interface DeptStat {
      deptId: string;
      deptName: string;
      total: number;
      completed: number;
      cancelled: number;
      noshow: number;
      avgScore?: number;
      /** 完成率（%）。20261007 P4 审计修复：对齐后端 DeptStatVO.completeRate，替代历史残留 utilization */
      completeRate?: number;
    }

    /** 门户（后台管理） */
    interface PortalAdmin extends PortalConfig {
      id: string;
      parentId?: string;
      loginBgUrl?: string;
      welcomeText?: string;
      termsText?: string;
    }

    /** 后台通用配置行 */
    interface ConfigRow {
      id: string;
      name: string;
      status?: string;
      remark?: string;
      createTime: string;
    }

    /**
     * 支付渠道（PayChannelVO，已脱敏）。
     * 20261009-audit：merchantNo/appId 只回掩码（merchantNoMask/appIdMask），
     * cert/privateKey 只回是否已配置（certConfigured/privateKeyConfigured）——
     * DDL 要求任何 VO 不得回传敏感原值。
     */
    interface PayChannel {
      id: string;
      name: string;
      channel: string;
      merchantNoMask?: string;
      appIdMask?: string;
      certConfigured?: boolean;
      privateKeyConfigured?: boolean;
      apiUrl?: string;
      notifyUrl?: string;
      minAmount?: number;
      feeRate?: number;
      settleAccount?: string;
      refundSupport?: string;
      priority?: number;
      sandbox?: string;
      enabled?: string;
      remark?: string;
      createTime?: string;
    }

    /** SLA 策略 */
    interface SlaPolicy extends ConfigRow {
      serviceId?: string;
      clockType: 'dual' | 'single';
      firstResponseMin?: number;
      resolveMin?: number;
      businessHourOnly?: boolean;
      warnRatio?: number;
      escalateTo?: string;
    }

    /** 资产 */
    interface Asset extends ConfigRow {
      assetNo: string;
      categoryPath?: string;
      model?: string;
      location?: string;
      deptName?: string;
      ownerName?: string;
      maintExpireAt?: string;
    }

    /** 故障分类节点（树） */
    interface FaultCode {
      id: string;
      parentId?: string;
      name: string;
      children?: FaultCode[];
    }

    /** 知识库条目 */
    interface Kb extends ConfigRow {
      faultCodeId?: string;
      faultCodeName?: string;
      content: string;
    }

    /** BI 面板数据（大屏唯一数据源） */
    interface BiPanel {
      panelId: string;
      title: string;
      kpis: Array<{ key: string; label: string; value: number | string; unit?: string; trend?: number }>;
      trend: Array<{ date: string; value: number }>;
      rank: Array<{ name: string; value: number }>;
      alerts: Array<{ level: 'warn' | 'error'; text: string; time: string }>;
    }

    /** 外部人员订单查询结果（免登） */
    interface ExternalOrder {
      id: string;
      orderNo: string;
      bizForm: BizForm;
      status: OrderStatus;
      serviceName: string;
      slotTime?: string;
      credential?: Credential;
    }

    /** 周期预约提交结果（P3-4，对齐后端 RecurringSubmitResultVO） */
    interface RecurringSubmitResult {
      /**
       * 父单主键。仅作分组容器：不占库存、不参与流转，列表查询里被排除，
       * 用途是「按整个周期取消/统计」时能一次定位到全部子单。
       */
      parentOrderId: string;
      /** 成功创建的子单主键列表 */
      childOrderIds: string[];
      /** 被跳过的期次及原因（skipConflict=false 整批失败时为空列表） */
      skipped: Array<{ date: string; reason: string }>;
    }

    /** 流程模板（P2：步骤级超时/执行人配置） */
    interface FlowTemplate {
      id: string;
      name: string;
      code: string;
      version?: number;
      status?: string;
      createTime?: string;
      updateTime?: string;
    }

    /** 流程步骤（step_key 决定对应 need_* 开关） */
    interface FlowStep {
      id?: string;
      templateId?: string;
      stepNo: number;
      stepKey:
        | 'accept'
        | 'dispatch'
        | 'provider_confirm'
        | 'applicant_confirm'
        | 'service_form'
        | 'start'
        | 'finish'
        | 'result_confirm'
        | 'review';
      enabled?: '0' | '1';
      autoSkip?: '0' | '1';
      executorType: 'applicant' | 'provider' | 'admin' | 'auto';
      timeoutMinutes?: number;
      sort?: number;
    }

    /** 资源标签（技能/区域/等级，派单能力匹配主数据） */
    interface ResourceTag {
      id?: string;
      resourceId?: string;
      tagType: 'skill' | 'region' | 'level' | string;
      tagValue: string;
    }
  }
}
