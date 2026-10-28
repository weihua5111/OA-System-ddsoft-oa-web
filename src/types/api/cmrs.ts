/**
 * CMR 客户关系管理中台 —— 前端 DTO 与枚举字典（唯一契约来源）
 *
 * 20261026-chenweihua（契约基准）：
 * - 字段与枚举一律对齐 `docs/20261026-CMR模块-前后端对接契约.md`，
 *   任何字段不一致先改契约文档，再改本文件 —— 禁止单边私自改字段名。
 * - 表结构见 `oa-service/script/ddl/postgresql/migrations/V20261026_01__crm_schema.sql`。
 *
 * 🔴 主键一律 string：雪花 ID 是 19 位十进制数（> 2^53），
 *   用 JS number 承载会丢精度，表现为「按 id 查不到记录」这类极难定位的问题。
 *   后端对应地用 `@JsonSerialize(using = ToStringSerializer.class)` 输出。
 */

/* ============================ 通用 ============================ */

/** 分页结果外壳，与后端 PageResultVO 逐字段对应 */
export interface CrmPageResult<T> {
  rows: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 协作人 */
export interface CrmTeamMember {
  userId: string;
  name: string;
}

/**
 * 产品报价项（商机 / 订单的 products jsonb）
 *
 * 20261029-chenweihua：契约最初只有 5 个字段，但《产品报价》《确认报价》两张原型
 * 还要产品编号 / 标准单价 / 折扣 / 产品规格 / 礼品 / 备注。
 * 后端把 products 当成**透传的 jsonb 文本**处理（Cmd 里是 Object，出入参都原样序列化），
 * 所以这些扩展字段直接跟着 jsonb 走 —— 不需要建列，也不需要改后端。
 * 字段全部可选：老数据（种子数据）只有前 5 个，页面按缺省值渲染，不当成 0。
 */
export interface CrmProductItem {
  productId?: string | null;
  productName: string;
  price: number;
  quantity: number;
  amount: number;
  /** 产品编号 */
  productNo?: string | null;
  /** 标准单价 */
  standardPrice?: number | null;
  /** 折扣（百分数，10 = 9 折） */
  discount?: number | null;
  /** 产品规格 */
  spec?: string | null;
  /** 礼品 */
  gift?: string | null;
  /** 备注 */
  remark?: string | null;
}

/**
 * 报价行（页面编辑态）。
 *
 * 20261029-chenweihua：对应原型《产品报价》《确认报价》《选择产品》三张页面的表格行。
 * 与 {@link CrmProductItem} 的差别只在于「页面上正在编辑的值都是确定的」——
 * jsonb 里没有的字段（规格 / 礼品 / 备注 / 折扣）在页面上是空字符串或 0。
 */
export interface CrmQuoteLine {
  /** 产品编号 */
  productNo: string;
  /** 产品名称 */
  productName: string;
  /** 标准单价 */
  standardPrice: number;
  /** 实际售价（销售单价） */
  price: number;
  /** 数量 */
  quantity: number;
  /** 折扣（百分数，10 = 9 折） */
  discount: number;
  /** 产品规格 */
  spec: string;
  /** 礼品 */
  gift: string;
  /** 备注 */
  remark: string;
}

/** 附件（跟进记录的 attachments jsonb） */
export interface CrmAttachment {
  id: string;
  name: string;
  url: string;
}

/** 所有实体共有的审计字段（前端只读，不提交） */
export interface CrmAuditFields {
  createBy?: string | null;
  createTime?: string | null;
  updateBy?: string | null;
  updateTime?: string | null;
}

/**
 * 数据范围口径（契约 §2.2）。
 *
 * 20261026-chenweihua：后端按当前登录人自动收敛归属，不需要前端显式传 ownerId；
 * `scope` 只用于在页面上切换「我的 / 下属 / 我协作的 / 公海 / 全部」这几个**预设视图**。
 *
 * <p>code 必须与后端 `CrmDataScopeResolver` 里的常量一一对应 —— 两端各写一套短码
 * （前端 sub / 后端 subordinate）时，后端匹配不上就静默按「我的」处理，
 * 页面上表现为「切了下属还是自己的数据」，极难定位。
 */
export type CrmDataScope = 'mine' | 'subordinate' | 'collaborated' | 'public' | 'all';

/** 数据范围 label 表 */
export const CRM_DATA_SCOPE_LABEL: Record<CrmDataScope, string> = {
  mine: '我的',
  subordinate: '下属',
  collaborated: '我协作的',
  public: '公海',
  all: '全部'
};

/** 列表查询的公共筛选位 */
export interface CrmBaseQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string | null;
  ownerId?: string | null;
  deptId?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
  /** 数据范围预设视图；不传则由后端按默认口径收敛 */
  scope?: CrmDataScope | null;
}

/* ============================ 客户域 ============================ */

/** 客户 */
export interface CrmCustomerBase {
  customerNo: string;
  customerName: string;
  customerType: CrmCustomerType;
  source?: CrmCustomerSource | null;
  level: number;
  status: CrmCustomerStatus;
  industry?: string | null;
  scale?: string | null;
  province?: string | null;
  city?: string | null;
  district?: string | null;
  address?: string | null;
  website?: string | null;
  legalPerson?: string | null;
  registerCapital?: number | null;
  establishDate?: string | null;
  taxNo?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  deptName?: string | null;
  team: CrmTeamMember[];
  isPublic: boolean;
  isKey: boolean;
  protectFlag: boolean;
  protectExpireDate?: string | null;
  followupCount: number;
  dealCount: number;
  totalAmount: number;
  lastFollowupTime?: string | null;
  nextFollowupTime?: string | null;
  /** 首联系人姓名（原型客户列表列） */
  firstContactName?: string | null;
  /** 首联系人手机号（原型客户列表「手机号码」列即取此值） */
  firstContactPhone?: string | null;
  /**
   * 所在地区（省 + 市 + 区县拼成的展示文本）。
   *
   * 20261026-chenweihua：后端领域对象上算好，前端与导出文件拿的是同一个值，
   * 不会一个页面显示「广东省深圳市」另一个页面显示「广东省 深圳市 罗湖区」。
   */
  region?: string | null;
  /**
   * 未跟进天数。
   *
   * 20261026-chenweihua：后端算好（距上次跟进了多少天）；
   * 前端也可以自己按 lastFollowupTime 算，但两处算法一旦不同步，
   * 屏幕上的 30 天和导出文件里的 31 天就会打架。
   */
  noFollowupDays?: number | null;
  remark?: string | null;
}

export interface CrmCustomer extends CrmCustomerBase, CrmAuditFields {
  id: string;
}

export interface CrmCustomerQuery extends CrmBaseQuery {
  status?: CrmCustomerStatus | null;
  source?: CrmCustomerSource | null;
  level?: number | null;
  customerType?: CrmCustomerType | null;
  isPublic?: boolean | null;
  isKey?: boolean | null;
  /**
   * 保护客户筛选。
   *
   * 20261026-chenweihua：原型的客户列表有「保护客户 / 下属保护客户」页签，
   * 保护标记在库里是 `protect_flag` + `protect_expire_date` 两列，
   * 不给筛选位就只能在前端过滤当前页 —— 页签筛出来条数和「共 N 条」对不上。
   */
  protectFlag?: boolean | null;
  industry?: string | null;
  city?: string | null;
  /**
   * 最后跟进时间下界（含）。
   *
   * 20261026-chenweihua：原型主筛选行的「最后跟进」筛的是**最后跟进时间**，
   * 与创建时间区间（dateStart / dateEnd）是两件事，不能复用同一对字段。
   */
  lastFollowupStart?: string | null;
  /** 最后跟进时间上界（含） */
  lastFollowupEnd?: string | null;
}

export interface CrmCustomerCmd extends Partial<CrmCustomerBase> {
  id?: string;
}

/** 客户转移 */
export interface CrmCustomerTransferCmd {
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  deptName?: string | null;
  reason?: string | null;
}

/** 客户合并 */
export interface CrmCustomerMergeCmd {
  targetId: string;
  sourceIds: string[];
}

/** 客户批量编辑 */
export interface CrmCustomerBatchCmd {
  ids: string[];
  patch: Partial<CrmCustomerBase>;
}

/** 销售线索 */
export interface CrmLeadBase {
  leadNo: string;
  leadName: string;
  customerName?: string | null;
  source?: CrmCustomerSource | null;
  status: CrmLeadStatus;
  level: number;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  industry?: string | null;
  city?: string | null;
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  isPublic: boolean;
  convertedCustomerId?: string | null;
  convertTime?: string | null;
  followupCount: number;
  lastFollowupTime?: string | null;
  nextFollowupTime?: string | null;
  /**
   * 未跟进天数（后端领域对象算好，表格与导出文件用的是同一个值）。
   * 20261026-chenweihua：原型线索列表有一列「未跟进天数」，它不是库里的一列。
   */
  noFollowupDays?: number | null;
  remark?: string | null;
}

export interface CrmLead extends CrmLeadBase, CrmAuditFields {
  id: string;
}

export interface CrmLeadQuery extends CrmBaseQuery {
  status?: CrmLeadStatus | null;
  source?: CrmCustomerSource | null;
  level?: number | null;
  isPublic?: boolean | null;
  /** 归属人 id（后端 LeadQuery.ownerId 参与过滤） */
  ownerId?: string | null;
  /** 归属部门 id（后端 LeadQuery.deptId 参与过滤） */
  deptId?: string | null;
  /** 创建时间下界（yyyy-MM-dd，后端落在 create_time 上） */
  dateStart?: string | null;
  /** 创建时间上界（yyyy-MM-dd） */
  dateEnd?: string | null;
  /** 最后跟进时间下界（含，yyyy-MM-dd） */
  lastFollowupStart?: string | null;
  /** 最后跟进时间上界（含，yyyy-MM-dd） */
  lastFollowupEnd?: string | null;
}

export interface CrmLeadCmd extends Partial<CrmLeadBase> {
  id?: string;
}

/** 联系人 */
export interface CrmContactBase {
  contactNo?: string | null;
  contactName: string;
  gender?: CrmGender | null;
  birthday?: string | null;
  position?: string | null;
  /**
   * 联系人角色（决策人 / 影响者 / 使用者 / 信息提供者…）。
   *
   * 20261026-chenweihua：原型的联系人列表有一列「角色」，库里的这一列见迁移 V20261026_09。
   */
  role?: string | null;
  /**
   * 最后联系时间。
   *
   * 20261026-chenweihua：由拨打 / 短信 / 写跟进等业务动作回写，**不是统计推导** ——
   * CRM 的跟进记录挂在客户 / 线索 / 商机 / 订单上，联系人名下没有跟进流水。
   */
  lastContactTime?: string | null;
  phone?: string | null;
  wechat?: string | null;
  email?: string | null;
  customerId?: string | null;
  customerName?: string | null;
  isKey: boolean;
  ownerId?: string | null;
  ownerName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmContact extends CrmContactBase, CrmAuditFields {
  id: string;
}

export interface CrmContactQuery extends CrmBaseQuery {
  customerId?: string | null;
  isKey?: boolean | null;
  /**
   * 联系人角色（决策人 / 影响者 / 使用者 / 信息提供者）。
   *
   * 20261027-chenweihua：原型联系人列表的主筛选行有一项「角色」。
   */
  role?: string | null;
  /**
   * 生日区间下界 / 上界（yyyy-MM-dd）。
   *
   * 20261027-chenweihua：原型筛选栏的「联系人生日」是一段日期区间，
   * 语义是「这段时间过生日的联系人」（生日提醒场景），不是「生日等于某一天」。
   */
  birthdayStart?: string | null;
  birthdayEnd?: string | null;
  /**
   * 最后联系时间区间（yyyy-MM-dd HH:mm:ss）。
   *
   * 20261027-chenweihua：与「最后跟进」是两件事 ——
   * 「最后联系」是联系人的动作流水（拨打 / 短信），「最后跟进」是业务对象的跟进记录。
   */
  lastContactStart?: string | null;
  lastContactEnd?: string | null;
  /**
   * 最后跟进时间区间（yyyy-MM-dd HH:mm:ss）。
   *
   * 20261027-chenweihua：CRM 的跟进记录挂在客户 / 线索 / 商机 / 订单上，联系人名下没有跟进流水，
   * 所以这里的口径是「**所属客户**的最后跟进时间落在区间内」——
   * 后端按这个口径把符合条件的客户 id 解析出来再过滤联系人。
   */
  lastFollowupStart?: string | null;
  lastFollowupEnd?: string | null;
}

export interface CrmContactCmd extends Partial<CrmContactBase> {
  id?: string;
}

/** 跟进记录 */
export interface CrmFollowupBase {
  bizType: CrmBizType;
  bizId: string;
  bizName?: string | null;
  followType: CrmFollowType;
  content: string;
  followTime: string;
  nextFollowupTime?: string | null;
  nextContent?: string | null;
  attachments: CrmAttachment[];
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
}

export interface CrmFollowup extends CrmFollowupBase, CrmAuditFields {
  id: string;
}

export interface CrmFollowupQuery extends CrmBaseQuery {
  bizType?: CrmBizType | null;
  bizId?: string | null;
  followType?: CrmFollowType | null;
  creatorId?: string | null;
}

export interface CrmFollowupCmd extends Partial<CrmFollowupBase> {
  id?: string;
}

/* ============================ 商机 / 订单 / 审批 ============================ */

/** 商机 */
export interface CrmOpportunityBase {
  oppNo: string;
  oppName: string;
  customerId: string;
  customerName?: string | null;
  contactId?: string | null;
  contactName?: string | null;
  amount: number;
  stage: CrmOpportunityStage;
  probability: number;
  status: CrmOpportunityStatus;
  products: CrmProductItem[];
  expectedCloseDate?: string | null;
  actualCloseDate?: string | null;
  lossReason?: string | null;
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  team: CrmTeamMember[];
  remark?: string | null;
  /**
   * 商机来源。
   *
   * 20261027-chenweihua：原型《全部商机》的主筛选行有「商机来源」，
   * 口径与线索 / 客户的来源一致（拜访获取 / 电话获取 / 线上获取…）。
   */
  source?: CrmCustomerSource | null;
  /** 商机分类（原型高级搜索面板） */
  category?: string | null;
  /** 商机类型（原型高级搜索面板） */
  oppType?: string | null;
  /**
   * 最后跟进时间。
   *
   * 20261027-chenweihua：原型列表有一列「最后跟进」和「未跟进天数」，
   * 后端领域对象算好，表格与导出文件用同一个值。
   */
  lastFollowupTime?: string | null;
  /** 未跟进天数（后端领域对象算好） */
  noFollowupDays?: number | null;
  /** 下次跟进时间（原型高级搜索面板） */
  nextFollowupTime?: string | null;
}

export interface CrmOpportunity extends CrmOpportunityBase, CrmAuditFields {
  id: string;
}

export interface CrmOpportunityQuery extends CrmBaseQuery {
  stage?: CrmOpportunityStage | null;
  status?: CrmOpportunityStatus | null;
  customerId?: string | null;
  /** 预计金额下界（含） */
  amountMin?: number | null;
  /** 预计金额上界（含） */
  amountMax?: number | null;
  /** 商机来源 */
  source?: CrmCustomerSource | null;
  /** 商机分类 */
  category?: string | null;
  /** 商机类型 */
  oppType?: string | null;
  /** 成交机率下界（含） */
  probabilityMin?: number | null;
  /** 成交机率上界（含） */
  probabilityMax?: number | null;
  /** 最后跟进时间下界（含，yyyy-MM-dd HH:mm:ss） */
  lastFollowupStart?: string | null;
  /** 最后跟进时间上界（含，yyyy-MM-dd HH:mm:ss） */
  lastFollowupEnd?: string | null;
  /** 下次跟进时间下界（含，yyyy-MM-dd HH:mm:ss） */
  nextFollowupStart?: string | null;
  /** 下次跟进时间上界（含，yyyy-MM-dd HH:mm:ss） */
  nextFollowupEnd?: string | null;
  /** 预计签单日期下界（含，yyyy-MM-dd） */
  expectedCloseStart?: string | null;
  /** 预计签单日期上界（含，yyyy-MM-dd） */
  expectedCloseEnd?: string | null;
}

export interface CrmOpportunityCmd extends Partial<CrmOpportunityBase> {
  id?: string;
}

/** 订单 */
export interface CrmOrderBase {
  orderNo: string;
  orderName: string;
  customerId: string;
  customerName?: string | null;
  opportunityId?: string | null;
  opportunityName?: string | null;
  amount: number;
  products: CrmProductItem[];
  orderStatus: CrmOrderStatus;
  payStatus: CrmPayStatus;
  deliveryStatus: CrmDeliveryStatus;
  orderDate: string;
  deliveryDate?: string | null;
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  team: CrmTeamMember[];
  remark?: string | null;
  /**
   * 已回款金额（原型列表的一列）。
   *
   * 20261027-chenweihua：由后端按该订单的回款单汇总，不是订单表上的列 ——
   * 订单表只存订单总金额，回款单在 fe_crm_payment，两者不在一张表里。
   */
  paidAmount?: number | null;
  /**
   * 已开票金额（原型列表的一列）。
   *
   * 20261027-chenweihua：同上，按 fe_crm_invoice 汇总。
   */
  invoicedAmount?: number | null;
}

export interface CrmOrder extends CrmOrderBase, CrmAuditFields {
  id: string;
}

export interface CrmOrderQuery extends CrmBaseQuery {
  orderStatus?: CrmOrderStatus | null;
  payStatus?: CrmPayStatus | null;
  customerId?: string | null;
  /** 来源商机 id：商机详情的「关联订单」页签按商机真实过滤 */
  opportunityId?: string | null;
  /** 执行状态（未发货 / 发货中 / 已发货） */
  deliveryStatus?: CrmDeliveryStatus | null;
  /** 签单日期下界（含，yyyy-MM-dd） */
  orderDateStart?: string | null;
  /** 签单日期上界（含，yyyy-MM-dd） */
  orderDateEnd?: string | null;
}

export interface CrmOrderCmd extends Partial<CrmOrderBase> {
  id?: string;
}

/** 审批单 */
export interface CrmApprovalBase {
  serialNo: string;
  bizType: CrmApprovalBizType;
  bizId?: string | null;
  bizName?: string | null;
  bizAmount?: number | null;
  applicantId: string;
  applicantName?: string | null;
  deptId?: string | null;
  status: CrmApprovalStatus;
  currentApproverId?: string | null;
  currentApproverName?: string | null;
  applyTime: string;
  approveTime?: string | null;
  approveRemark?: string | null;
  formData: Record<string, unknown>;
}

export interface CrmApproval extends CrmApprovalBase, CrmAuditFields {
  id: string;
}

export interface CrmApprovalQuery extends CrmBaseQuery {
  bizType?: CrmApprovalBizType | null;
  /** 业务单据 id：订单提交审批后要反查「这张单的待审批审批单」时用 */
  bizId?: string | null;
  status?: CrmApprovalStatus | null;
  applicantId?: string | null;
  currentApproverId?: string | null;
}

export interface CrmApprovalCmd extends Partial<CrmApprovalBase> {
  id?: string;
}

/** 审批动作 */
export interface CrmApprovalActionCmd {
  result: CrmApprovalAction;
  remark?: string | null;
}

/* ============================ 财务域 ============================ */

/** 回款计划 */
export interface CrmPaymentPlanBase {
  planNo: string;
  customerId: string;
  customerName?: string | null;
  orderId?: string | null;
  orderNo?: string | null;
  planAmount: number;
  receivedAmount: number;
  planDate: string;
  status: CrmPaymentPlanStatus;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
}

export interface CrmPaymentPlan extends CrmPaymentPlanBase, CrmAuditFields {
  id: string;
}

export interface CrmPaymentPlanQuery extends CrmBaseQuery {
  customerId?: string | null;
  status?: CrmPaymentPlanStatus | null;
}

export interface CrmPaymentPlanCmd extends Partial<CrmPaymentPlanBase> {
  id?: string;
}

/** 回款单 */
export interface CrmPaymentBase {
  paymentNo: string;
  customerId?: string | null;
  customerName?: string | null;
  orderId?: string | null;
  orderNo?: string | null;
  amount: number;
  paymentDate: string;
  method: CrmPaymentMethod;
  status: CrmFinanceDocStatus;
  approvalId?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
}

export interface CrmPayment extends CrmPaymentBase, CrmAuditFields {
  id: string;
}

export interface CrmPaymentQuery extends CrmBaseQuery {
  customerId?: string | null;
  /** 关联订单：订单详情页要列出该订单下的全部回款单 */
  orderId?: string | null;
  status?: CrmFinanceDocStatus | null;
  method?: CrmPaymentMethod | null;
}

export interface CrmPaymentCmd extends Partial<CrmPaymentBase> {
  id?: string;
}

/** 退款单 */
export interface CrmRefundBase {
  refundNo: string;
  customerId?: string | null;
  customerName?: string | null;
  orderId?: string | null;
  orderNo?: string | null;
  amount: number;
  refundDate: string;
  reason?: string | null;
  status: CrmFinanceDocStatus;
  approvalId?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
}

export interface CrmRefund extends CrmRefundBase, CrmAuditFields {
  id: string;
}

export interface CrmRefundQuery extends CrmBaseQuery {
  customerId?: string | null;
  /** 关联订单 */
  orderId?: string | null;
  status?: CrmFinanceDocStatus | null;
}

export interface CrmRefundCmd extends Partial<CrmRefundBase> {
  id?: string;
}

/** 发票 */
export interface CrmInvoiceBase {
  invoiceNo: string;
  invoiceCode?: string | null;
  customerId?: string | null;
  customerName?: string | null;
  orderId?: string | null;
  orderNo?: string | null;
  amount: number;
  taxAmount: number;
  invoiceType: CrmInvoiceType;
  invoiceDate: string;
  status: CrmInvoiceStatus;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
}

export interface CrmInvoice extends CrmInvoiceBase, CrmAuditFields {
  id: string;
}

export interface CrmInvoiceQuery extends CrmBaseQuery {
  customerId?: string | null;
  /** 关联订单 */
  orderId?: string | null;
  invoiceType?: CrmInvoiceType | null;
  status?: CrmInvoiceStatus | null;
}

export interface CrmInvoiceCmd extends Partial<CrmInvoiceBase> {
  id?: string;
}

/** 费用 */
export interface CrmExpenseBase {
  expenseNo: string;
  customerId?: string | null;
  customerName?: string | null;
  opportunityId?: string | null;
  opportunityName?: string | null;
  orderId?: string | null;
  expenseType: CrmExpenseType;
  amount: number;
  expenseDate: string;
  status: CrmExpenseStatus;
  reimbursementId?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
}

export interface CrmExpense extends CrmExpenseBase, CrmAuditFields {
  id: string;
}

export interface CrmExpenseQuery extends CrmBaseQuery {
  customerId?: string | null;
  opportunityId?: string | null;
  /** 关联订单 */
  orderId?: string | null;
  expenseType?: CrmExpenseType | null;
  status?: CrmExpenseStatus | null;
}

export interface CrmExpenseCmd extends Partial<CrmExpenseBase> {
  id?: string;
}

/** 报销单 */
export interface CrmReimbursementBase {
  reimbursementNo: string;
  applicantId: string;
  applicantName?: string | null;
  deptId?: string | null;
  amount: number;
  status: CrmFinanceDocStatus;
  applyTime: string;
  approveTime?: string | null;
  approvalId?: string | null;
  expenseIds: string[];
  remark?: string | null;
}

export interface CrmReimbursement extends CrmReimbursementBase, CrmAuditFields {
  id: string;
}

export interface CrmReimbursementQuery extends CrmBaseQuery {
  applicantId?: string | null;
  status?: CrmFinanceDocStatus | null;
}

export interface CrmReimbursementCmd extends Partial<CrmReimbursementBase> {
  id?: string;
}

/* ============================ 工单 / 办公域 ============================ */

/** 工单 */
export interface CrmWorkOrderBase {
  orderNo: string;
  title: string;
  orderType: CrmWorkOrderType;
  customerId?: string | null;
  customerName?: string | null;
  contactId?: string | null;
  contactName?: string | null;
  status: CrmWorkOrderStatus;
  priority: CrmPriority;
  content?: string | null;
  processResult?: string | null;
  handlerId?: string | null;
  handlerName?: string | null;
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
  finishTime?: string | null;
  remark?: string | null;
}

export interface CrmWorkOrder extends CrmWorkOrderBase, CrmAuditFields {
  id: string;
}

export interface CrmWorkOrderQuery extends CrmBaseQuery {
  orderType?: CrmWorkOrderType | null;
  status?: CrmWorkOrderStatus | null;
  priority?: CrmPriority | null;
  handlerId?: string | null;
  creatorId?: string | null;
  customerId?: string | null;
}

export interface CrmWorkOrderCmd extends Partial<CrmWorkOrderBase> {
  id?: string;
}

/** 任务 */
export interface CrmTaskBase {
  taskNo: string;
  title: string;
  taskType: CrmTaskType;
  bizType?: CrmBizType | null;
  bizId?: string | null;
  bizName?: string | null;
  status: CrmTaskStatus;
  startTime?: string | null;
  deadline?: string | null;
  finishTime?: string | null;
  content?: string | null;
  result?: string | null;
  creatorId?: string | null;
  creatorName?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmTask extends CrmTaskBase, CrmAuditFields {
  id: string;
}

export interface CrmTaskQuery extends CrmBaseQuery {
  taskType?: CrmTaskType | null;
  status?: CrmTaskStatus | null;
  creatorId?: string | null;
  /** 关联业务类型与业务单据：详情页要列出「挂在某客户/订单下的任务」 */
  bizType?: CrmBizType | null;
  bizId?: string | null;
}

export interface CrmTaskCmd extends Partial<CrmTaskBase> {
  id?: string;
}

/** 日程 */
export interface CrmScheduleBase {
  title: string;
  scheduleType?: string | null;
  startTime: string;
  endTime?: string | null;
  status: CrmScheduleStatus;
  location?: string | null;
  content?: string | null;
  remindType?: string | null;
  creatorId?: string | null;
  creatorName?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmSchedule extends CrmScheduleBase, CrmAuditFields {
  id: string;
}

export interface CrmScheduleQuery extends CrmBaseQuery {
  status?: CrmScheduleStatus | null;
}

export interface CrmScheduleCmd extends Partial<CrmScheduleBase> {
  id?: string;
}

/** 工作报告 */
export interface CrmWorkReportBase {
  reportNo?: string | null;
  reportType: CrmWorkReportType;
  title: string;
  content?: string | null;
  workSummary?: string | null;
  workPlan?: string | null;
  submitterId: string;
  submitterName?: string | null;
  deptId?: string | null;
  submitTime?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  status: CrmWorkReportStatus;
  remark?: string | null;
}

export interface CrmWorkReport extends CrmWorkReportBase, CrmAuditFields {
  id: string;
}

export interface CrmWorkReportQuery extends CrmBaseQuery {
  reportType?: CrmWorkReportType | null;
  status?: CrmWorkReportStatus | null;
  /** 提交人：工作报告列表按「提交给我的 / 我提交的」筛选 */
  submitterId?: string | null;
}

export interface CrmWorkReportCmd extends Partial<CrmWorkReportBase> {
  id?: string;
}

/* ============================ 营销域 ============================ */

/** 业绩目标 */
export interface CrmTargetBase {
  targetNo?: string | null;
  targetName: string;
  scope: CrmTargetScope;
  metric: CrmTargetMetric;
  targetAmount: number;
  targetCount: number;
  achievedAmount: number;
  achievedCount: number;
  period: CrmTargetPeriod;
  year: number;
  month: number;
  quarter: number;
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmTarget extends CrmTargetBase, CrmAuditFields {
  id: string;
}

/**
 * 业绩目标查询条件。
 *
 * 20261026-chenweihua：这里的 `scope` 是**目标范围**（member/dept/company），
 * 与契约 §2.2 的数据范围 `scope`（mine/subordinate/...）不是一回事，
 * 所以要 Omit 掉基类里的那个 —— 否则 TS 报「incorrectly extends」，
 * 目标又是部门级视图、本就不按数据范围收敛。
 */
export interface CrmTargetQuery extends CrmBaseQuery {
  /** 目标范围（成员 / 部门 / 公司）；与数据范围 scope 是两回事 */
  targetScope?: CrmTargetScope | null;
  metric?: CrmTargetMetric | null;
  period?: CrmTargetPeriod | null;
  year?: number | null;
  month?: number | null;
  quarter?: number | null;
}

export interface CrmTargetCmd extends Partial<CrmTargetBase> {
  id?: string;
}

/** 营销活动 */
export interface CrmCampaignBase {
  campaignNo?: string | null;
  campaignName: string;
  campaignType?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  status: CrmCampaignStatus;
  budget: number;
  actualCost: number;
  targetCount: number;
  actualCount: number;
  content?: string | null;
  summary?: string | null;
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmCampaign extends CrmCampaignBase, CrmAuditFields {
  id: string;
}

export interface CrmCampaignQuery extends CrmBaseQuery {
  status?: CrmCampaignStatus | null;
  /**
   * 活动类型。
   *
   * 20261027-chenweihua：后端 CampaignQuery.campaignType 会真正参与过滤
   * （营销活动表有 campaign_type 列），前端此前没声明这个入参。
   */
  campaignType?: string | null;
}

export interface CrmCampaignCmd extends Partial<CrmCampaignBase> {
  id?: string;
}

/** 竞争对手 */
export interface CrmCompetitorBase {
  competitorNo?: string | null;
  competitorName: string;
  website?: string | null;
  industry?: string | null;
  scale?: string | null;
  province?: string | null;
  city?: string | null;
  companyIntro?: string | null;
  advantage?: string | null;
  disadvantage?: string | null;
  strategy?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmCompetitor extends CrmCompetitorBase, CrmAuditFields {
  id: string;
}

export interface CrmCompetitorQuery extends CrmBaseQuery {
  industry?: string | null;
  city?: string | null;
}

export interface CrmCompetitorCmd extends Partial<CrmCompetitorBase> {
  id?: string;
}

/** 客户关怀 */
export interface CrmCustomerCareBase {
  customerId: string;
  customerName?: string | null;
  contactId?: string | null;
  contactName?: string | null;
  birthday?: string | null;
  careType: CrmCareType;
  status: CrmCareStatus;
  handleTime?: string | null;
  handleUserId?: string | null;
  handleUserName?: string | null;
  wishContent?: string | null;
  sendChannel?: string | null;
  remark?: string | null;
}

export interface CrmCustomerCare extends CrmCustomerCareBase, CrmAuditFields {
  id: string;
}

export interface CrmCustomerCareQuery extends CrmBaseQuery {
  customerId?: string | null;
  careType?: CrmCareType | null;
  status?: CrmCareStatus | null;
  /** 发送方式（后端 CustomerCareQuery.sendChannel 参与过滤） */
  sendChannel?: string | null;
}

export interface CrmCustomerCareCmd extends Partial<CrmCustomerCareBase> {
  id?: string;
}

/* ============================ 群发 / 记录域 ============================ */

/** 短信群发 */
export interface CrmSmsTaskBase {
  taskNo?: string | null;
  taskName: string;
  content: string;
  targetType?: string | null;
  targetIds: string[];
  targetCount: number;
  status: CrmMassSendStatus;
  auditUserId?: string | null;
  auditUserName?: string | null;
  auditTime?: string | null;
  auditRemark?: string | null;
  sendTime?: string | null;
  sentCount: number;
  arriveCount: number;
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmSmsTask extends CrmSmsTaskBase, CrmAuditFields {
  id: string;
}

export interface CrmSmsTaskQuery extends CrmBaseQuery {
  status?: CrmMassSendStatus | null;
  /**
   * 发送人 id。
   *
   * 20261027-chenweihua：后端 SmsTaskQuery.creatorId 会真正参与过滤
   * （群发任务表有 creator_id 列），前端此前没声明这个入参。
   */
  creatorId?: string | null;
  /** 审核状态筛选（后端 SmsTaskQuery.auditStatus 参与过滤） */
  auditStatus?: CrmMassSendAuditStatus | null;
}

export interface CrmSmsTaskCmd extends Partial<CrmSmsTaskBase> {
  id?: string;
}

/** 邮件群发 */
export interface CrmEmailTaskBase {
  taskNo?: string | null;
  taskName: string;
  content: string;
  targetType?: string | null;
  targetIds: string[];
  targetCount: number;
  status: CrmMassSendStatus;
  auditUserId?: string | null;
  auditUserName?: string | null;
  auditTime?: string | null;
  auditRemark?: string | null;
  sendTime?: string | null;
  sentCount: number;
  arriveCount: number;
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmEmailTask extends CrmEmailTaskBase, CrmAuditFields {
  id: string;
}

export interface CrmEmailTaskQuery extends CrmBaseQuery {
  status?: CrmMassSendStatus | null;
  /** 发送人 id（后端 EmailTaskQuery.creatorId 会真正参与过滤） */
  creatorId?: string | null;
  /** 审核状态筛选（后端 EmailTaskQuery.auditStatus 参与过滤） */
  auditStatus?: CrmMassSendAuditStatus | null;
}

export interface CrmEmailTaskCmd extends Partial<CrmEmailTaskBase> {
  id?: string;
}

/** 群发审核动作 */
export interface CrmMassSendAuditCmd {
  pass: boolean;
  remark?: string | null;
}

/** 通话记录 */
export interface CrmCallRecordBase {
  callNo?: string | null;
  bizType?: CrmBizType | null;
  bizId?: string | null;
  bizName?: string | null;
  callerId?: string | null;
  callerName?: string | null;
  calleePhone?: string | null;
  direction: CrmCallDirection;
  duration: number;
  status: CrmCallStatus;
  recordUrl?: string | null;
  callTime: string;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmCallRecord extends CrmCallRecordBase, CrmAuditFields {
  id: string;
}

export interface CrmCallRecordQuery extends CrmBaseQuery {
  bizType?: CrmBizType | null;
  bizId?: string | null;
  direction?: CrmCallDirection | null;
  /**
   * 接通状态。
   *
   * 20261027-chenweihua：后端 CallRecordQuery.status 会真正参与过滤
   * （通话记录表有 status 列），前端此前没声明这个入参。
   */
  status?: CrmCallStatus | null;
}

export interface CrmCallRecordCmd extends Partial<CrmCallRecordBase> {
  id?: string;
}

/** 短信记录 */
export interface CrmSmsRecordBase {
  bizType?: CrmBizType | null;
  bizId?: string | null;
  bizName?: string | null;
  receiverPhone?: string | null;
  content?: string | null;
  status: CrmSmsSendStatus;
  sendTime: string;
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
  remark?: string | null;
}

export interface CrmSmsRecord extends CrmSmsRecordBase, CrmAuditFields {
  id: string;
}

export interface CrmSmsRecordQuery extends CrmBaseQuery {
  bizType?: CrmBizType | null;
  bizId?: string | null;
  status?: CrmSmsSendStatus | null;
  /**
   * 操作人（发送人）id。
   *
   * 20261027-chenweihua：后端 SmsRecordQuery.creatorId 会真正参与过滤
   * （短信记录表有 creator_id 列），前端此前没声明这个入参，
   * 导致「发送人员」筛选只能落在前端。
   */
  creatorId?: string | null;
}

export interface CrmSmsRecordCmd extends Partial<CrmSmsRecordBase> {
  id?: string;
}

/** 导入记录 */
export interface CrmImportRecordBase {
  module: string;
  fileName?: string | null;
  totalCount: number;
  successCount: number;
  failCount: number;
  status: CrmRecordStatus;
  errorMsg?: string | null;
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
  importTime?: string | null;
}

export interface CrmImportRecord extends CrmImportRecordBase, CrmAuditFields {
  id: string;
}

export interface CrmImportRecordQuery extends CrmBaseQuery {
  module?: string | null;
  status?: CrmRecordStatus | null;
  /**
   * 操作人 id（后端 ImportRecordQuery.creatorId 会真正参与过滤）。
   *
   * 20261027-chenweihua：前端此前没声明这个入参，「操作人员」筛选只能落在前端。
   */
  creatorId?: string | null;
}

export interface CrmImportRecordCmd extends Partial<CrmImportRecordBase> {
  id?: string;
}

/** 导出记录 */
export interface CrmExportRecordBase {
  module: string;
  fileName?: string | null;
  fileUrl?: string | null;
  totalCount: number;
  status: CrmRecordStatus;
  errorMsg?: string | null;
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
  exportTime?: string | null;
}

export interface CrmExportRecord extends CrmExportRecordBase, CrmAuditFields {
  id: string;
}

export interface CrmExportRecordQuery extends CrmBaseQuery {
  module?: string | null;
  status?: CrmRecordStatus | null;
  /**
   * 操作人 id（后端 ExportRecordQuery.creatorId 会真正参与过滤）。
   *
   * 20261027-chenweihua：前端此前没声明这个入参，「操作人员」筛选只能落在前端。
   */
  creatorId?: string | null;
}

export interface CrmExportRecordCmd extends Partial<CrmExportRecordBase> {
  id?: string;
}

/**
 * 导出任务（原型「导出处理中」面板）
 *
 * 20261026-chenweihua：全量导出是异步任务 ——
 * 后端先把记录建成 processing 并立刻返回 id，文件在后台生成，
 * 前端轮询 detail 看 progress 到 100 后才出现「下载导出文件」。
 */
export interface CrmExportTask {
  id: string;
  /** 模块名（customer / lead / contact / opportunity …） */
  module: string;
  /** 导出文件名 */
  fileName: string;
  /** 下载地址 */
  fileUrl: string;
  /** 导出的总条数 */
  totalCount: number;
  /** 生成进度 0-100 */
  progress: number;
  /** processing 处理中 / success 成功 / failed 失败 */
  status: CrmRecordStatus | 'processing';
  /** 失败原因 */
  errorMsg?: string | null;
  /** 完成时间 */
  exportTime?: string | null;
  createTime: string;
}

/** 创建导出任务的入参 */
export interface CrmExportTaskCmd {
  /** 模块名 */
  module: string;
  /** 列表当前的筛选条件，原样传给后端当导出范围 */
  query?: Record<string, unknown>;
  /** 导出文件名前缀 */
  fileName?: string;
  /** 导出列（前端当前列设置的结果） */
  columns?: CrmExportTaskColumn[];
}

/** 导出任务的一列 */
export interface CrmExportTaskColumn {
  /** 字段 key（与实体属性名一致） */
  key: string;
  /** 表头文案 */
  title: string;
}

/* ============================ 统计 ============================ */

/** 工作台概览 */
export interface CrmDashboardVO {
  customerCount: number;
  leadCount: number;
  opportunityCount: number;
  orderCount: number;
  dealAmount: number;
  receivedAmount: number;
  pendingTaskCount: number;
  pendingApprovalCount: number;
}

/** 销售漏斗 */
export interface CrmFunnelVO {
  stage: CrmOpportunityStage;
  label: string;
  count: number;
  amount: number;
  /** 概率金额：金额按赢率加权后的合计 */
  probabilityAmount: number;
  conversionRate: number;
}

/** 销售预测 */
export interface CrmForecastVO {
  month: string;
  /** 该月预计成交的商机数 */
  count: number;
  forecastAmount: number;
  probabilityAmount: number;
}

/** 业绩完成度 */
export interface CrmPerformanceVO {
  ownerId: string;
  ownerName: string;
  targetAmount: number;
  achievedAmount: number;
  completionRate: number;
}

/** 销售排名 */
export interface CrmRankVO {
  rank: number;
  ownerId: string;
  ownerName: string;
  deptName?: string | null;
  amount: number;
  count: number;
}

/** 客户数据分析 */
export interface CrmCustomerStatVO {
  dimension: string;
  groupName: string;
  newCount: number;
  newRatio: number;
  followupCount: number;
  dealAmount: number;
}

/** 综合数据统计 */
export interface CrmSummaryVO {
  approvalCount: number;
  taskCount: number;
  workReportCount: number;
  /**
   * 考勤数。
   *
   * 20261026-chenweihua：CRM 的 27 张表里没有考勤数据源，
   * 后端只能返回 null —— 声明成 number 会让前端把 null 当 0 渲染成「本期无人打卡」，
   * 那是在替后端宣称一个它根本算不出来的结论。故这里是 number | null。
   */
  attendanceCount: number | null;
  workOrderCount: number;
  smsSentCount: number;
  emailSentCount: number;
  callCount: number;
}

/**
 * 通用报表端点的列定义。
 *
 * 20261026-chenweihua：原型的报表页有 50 张上下，列各不相同。
 * 若每张报表各写一个接口，Controller / Application / Repository 要为每张报表各写一套，
 * 那是 50 份几乎一样的代码；改为「一个端点 + report key」后，
 * 后端按 key 分派取数逻辑，前端按 key 拿列定义与行数据。
 */
export interface CrmReportColumnVO {
  /** 列字段 key */
  key: string;
  /** 列标题 */
  title: string;
  /** 是否数值列（数值列右对齐并带千分位） */
  numeric?: boolean;
}

/**
 * 通用报表的一行。
 *
 * 20261026-chenweihua：用 Record 而不是为每张报表定义一个 interface ——
 * 报表的行是「动态列」，用固定 interface 就得为 50 张报表写 50 个 interface 且没法复用。
 */
export type CrmReportRow = Record<string, unknown>;

/** 通用报表顶部摘要卡 */
export interface CrmReportSummaryItem {
  label: string;
  value: number | string | null;
  /** 单位（¥ / % / 条…），后端给，前端只负责拼接 */
  unit?: string | null;
}

/** 通用报表图表序列 */
export interface CrmReportChartVO {
  /** 系列名 */
  name: string;
  /** 分类轴标签 */
  labels: string[];
  /** 数值轴数据，与 labels 一一对应 */
  values: number[];
}

/** 通用报表结果 */
export interface CrmReportVO {
  /** 报表 key（与请求一致，前端可据此断言没拿到别的报表） */
  report: string;
  columns: CrmReportColumnVO[];
  rows: CrmReportRow[];
  /** 总条数（分页用） */
  total: number;
  summary?: CrmReportSummaryItem[];
  chart?: CrmReportChartVO[];
}

/* ============================ 枚举与 label 表 ============================ */

export type CrmCustomerType = 'enterprise' | 'individual';
export type CrmCustomerStatus = 'potential' | 'following' | 'active' | 'lost';
export type CrmCustomerSource = 'visit' | 'phone' | 'online' | 'referral' | 'exhibition' | 'other';
export type CrmLeadStatus = 'new' | 'following' | 'converted' | 'invalid';
export type CrmBizType = 'lead' | 'customer' | 'opportunity' | 'order';
export type CrmFollowType = 'visit' | 'phone' | 'wechat' | 'sms' | 'email' | 'qq' | 'other';
export type CrmGender = 'male' | 'female' | 'unknown';
/**
 * 商机销售阶段。
 *
 * 20261026-chenweihua：与原型《CRM 中台-开发级功能清单》§6 对齐 ——
 * 初步洽谈 → 深入沟通 → 产品报价 → 成交商机 / 流失商机。
 * 原型的「需求确认」「谈判中」合并为「深入沟通」，漏斗才是一层一层的。
 */
export type CrmOpportunityStage = 'initial' | 'communicate' | 'quote' | 'won' | 'lost';
export type CrmOpportunityStatus = 'open' | 'won' | 'lost';
export type CrmOrderStatus = 'unsubmitted' | 'approving' | 'approved' | 'revoked' | 'rejected' | 'returned';
export type CrmPayStatus = 'unpaid' | 'partial' | 'paid';
export type CrmDeliveryStatus = 'undelivered' | 'delivering' | 'delivered';
export type CrmApprovalBizType =
  'order' | 'payment' | 'refund' | 'reimbursement' | 'leave' | 'travel' | 'loan' | 'request' | 'visit';
export type CrmApprovalStatus = 'approving' | 'approved' | 'rejected' | 'revoked' | 'returned';
/**
 * 财务单据状态（回款 / 退款 / 报销）。
 *
 * 20261026-chenweihua：三张单据的状态机「同订单审批模式」，
 * 比审批单多一个「未提交」草稿态 —— 草稿是单据自己的状态，还没产生审批单，
 * 所以不能塞进 CrmApprovalStatus（那是审批单的状态取值）。
 */
export type CrmFinanceDocStatus = 'unsubmitted' | CrmApprovalStatus;
export type CrmApprovalAction = 'approved' | 'rejected' | 'returned';
export type CrmPaymentPlanStatus = 'pending' | 'partial' | 'received' | 'overdue';
export type CrmPaymentMethod = 'transfer' | 'cash' | 'check' | 'other';
export type CrmInvoiceType = 'special' | 'normal' | 'electronic';
export type CrmInvoiceStatus = 'issued' | 'voided';
export type CrmExpenseType = 'travel' | 'entertain' | 'transport' | 'gift' | 'other';
export type CrmExpenseStatus = 'unreimbursed' | 'reimbursed';
export type CrmWorkOrderType = 'normal' | 'after_sale' | 'repair';
export type CrmWorkOrderStatus = 'pending' | 'returned' | 'finished';
export type CrmPriority = 'low' | 'normal' | 'high' | 'urgent';
export type CrmTaskType = 'normal' | 'followup';
export type CrmTaskStatus = 'not_started' | 'doing' | 'cancelled' | 'timeout' | 'finished' | 'unfinished';
export type CrmScheduleStatus = 'not_started' | 'doing' | 'timeout' | 'finished' | 'cancelled';
export type CrmWorkReportType = 'daily' | 'weekly' | 'monthly';
export type CrmWorkReportStatus = 'submitted' | 'read';
export type CrmTargetScope = 'member' | 'dept' | 'company';
export type CrmTargetMetric = 'amount' | 'customer' | 'opportunity' | 'followup';
export type CrmTargetPeriod = 'month' | 'quarter' | 'year';
export type CrmCampaignStatus = 'not_started' | 'doing' | 'finished' | 'locked' | 'void';
export type CrmCareType = 'birthday' | 'holiday';
export type CrmCareStatus = 'unhandled' | 'handled' | 'ignored' | 'expired';
export type CrmMassSendStatus = 'draft' | 'pending_audit' | 'audit_failed' | 'pending_send' | 'sent';
/**
 * 群发审核状态筛选档位。
 *
 * 20261027-chenweihua：后端群发状态把「审核结论」与「发送进度」揉在一个字段里，
 * 所以审核页需要单独一个筛选维度（all=排除草稿 / pending=待审核 / approved=已通过 / rejected=已否决）。
 */
export type CrmMassSendAuditStatus = 'all' | 'pending' | 'approved' | 'rejected';
export type CrmCallDirection = 'in' | 'out';
export type CrmCallStatus = 'connected' | 'no_answer';
export type CrmSmsSendStatus = 'sent' | 'failed';
export type CrmRecordStatus = 'processing' | 'success' | 'failed';

export const CRM_CUSTOMER_TYPE_LABEL: Record<CrmCustomerType, string> = {
  enterprise: '企业客户',
  individual: '个人客户'
};

export const CRM_CUSTOMER_STATUS_LABEL: Record<CrmCustomerStatus, string> = {
  potential: '潜在客户',
  following: '跟进中',
  active: '成交客户',
  lost: '已流失'
};

export const CRM_CUSTOMER_SOURCE_LABEL: Record<CrmCustomerSource, string> = {
  visit: '拜访获取',
  phone: '电话获取',
  online: '线上获取',
  referral: '转介绍',
  exhibition: '展会获取',
  other: '其它'
};

export const CRM_LEAD_STATUS_LABEL: Record<CrmLeadStatus, string> = {
  new: '新线索',
  following: '跟进中',
  converted: '已转客户',
  invalid: '无效线索'
};

export const CRM_BIZ_TYPE_LABEL: Record<CrmBizType, string> = {
  lead: '线索',
  customer: '客户',
  opportunity: '商机',
  order: '订单'
};

export const CRM_FOLLOW_TYPE_LABEL: Record<CrmFollowType, string> = {
  visit: '到访',
  phone: '电话',
  wechat: '微信',
  sms: '短信',
  email: '邮件',
  qq: 'QQ',
  other: '其它'
};

export const CRM_GENDER_LABEL: Record<CrmGender, string> = {
  male: '男',
  female: '女',
  unknown: '未知'
};

export const CRM_OPPORTUNITY_STAGE_LABEL: Record<CrmOpportunityStage, string> = {
  initial: '初步洽谈',
  communicate: '深入沟通',
  quote: '产品报价',
  won: '成交商机',
  lost: '流失商机'
};

export const CRM_OPPORTUNITY_STATUS_LABEL: Record<CrmOpportunityStatus, string> = {
  open: '进行中',
  won: '赢单',
  lost: '输单'
};

export const CRM_ORDER_STATUS_LABEL: Record<CrmOrderStatus, string> = {
  unsubmitted: '未提交',
  approving: '审批中',
  approved: '已通过',
  revoked: '已撤销',
  rejected: '被否决',
  returned: '被驳回'
};

export const CRM_PAY_STATUS_LABEL: Record<CrmPayStatus, string> = {
  unpaid: '未付款',
  partial: '部分付款',
  paid: '已付款'
};

export const CRM_DELIVERY_STATUS_LABEL: Record<CrmDeliveryStatus, string> = {
  undelivered: '未交付',
  delivering: '交付中',
  delivered: '已交付'
};

export const CRM_APPROVAL_BIZ_TYPE_LABEL: Record<CrmApprovalBizType, string> = {
  order: '订单',
  payment: '回款',
  refund: '退款',
  reimbursement: '报销',
  leave: '请假',
  travel: '出差',
  loan: '借款',
  request: '请示',
  visit: '拜访'
};

export const CRM_APPROVAL_STATUS_LABEL: Record<CrmApprovalStatus, string> = {
  approving: '审批中',
  approved: '已通过',
  rejected: '被否决',
  revoked: '已撤销',
  returned: '被驳回'
};

/** 财务单据状态文案：比审批单多「未提交」草稿态 */
export const CRM_FINANCE_DOC_STATUS_LABEL: Record<CrmFinanceDocStatus, string> = {
  unsubmitted: '未提交',
  approving: '审批中',
  approved: '已通过',
  rejected: '被否决',
  revoked: '已撤销',
  returned: '被驳回'
};

export const CRM_PAYMENT_PLAN_STATUS_LABEL: Record<CrmPaymentPlanStatus, string> = {
  pending: '待回款',
  partial: '部分回款',
  received: '已回款',
  overdue: '逾期'
};

export const CRM_PAYMENT_METHOD_LABEL: Record<CrmPaymentMethod, string> = {
  transfer: '转账',
  cash: '现金',
  check: '支票',
  other: '其它'
};

export const CRM_INVOICE_TYPE_LABEL: Record<CrmInvoiceType, string> = {
  special: '专用发票',
  normal: '普通发票',
  electronic: '电子发票'
};

export const CRM_INVOICE_STATUS_LABEL: Record<CrmInvoiceStatus, string> = {
  issued: '已开具',
  voided: '已作废'
};

export const CRM_EXPENSE_TYPE_LABEL: Record<CrmExpenseType, string> = {
  travel: '差旅',
  entertain: '招待',
  transport: '交通',
  gift: '礼品',
  other: '其它'
};

export const CRM_EXPENSE_STATUS_LABEL: Record<CrmExpenseStatus, string> = {
  unreimbursed: '未报销',
  reimbursed: '已报销'
};

export const CRM_WORK_ORDER_TYPE_LABEL: Record<CrmWorkOrderType, string> = {
  normal: '普通工单',
  after_sale: '售后工单',
  repair: '维修工单'
};

export const CRM_WORK_ORDER_STATUS_LABEL: Record<CrmWorkOrderStatus, string> = {
  pending: '待处理',
  returned: '被退回',
  finished: '已完结'
};

export const CRM_PRIORITY_LABEL: Record<CrmPriority, string> = {
  low: '低',
  normal: '普通',
  high: '高',
  urgent: '紧急'
};

export const CRM_TASK_TYPE_LABEL: Record<CrmTaskType, string> = {
  normal: '普通任务',
  followup: '跟进任务'
};

export const CRM_TASK_STATUS_LABEL: Record<CrmTaskStatus, string> = {
  not_started: '未开始',
  doing: '进行中',
  cancelled: '已取消',
  timeout: '已超时',
  finished: '已完成',
  unfinished: '未完成'
};

export const CRM_SCHEDULE_STATUS_LABEL: Record<CrmScheduleStatus, string> = {
  not_started: '未开始',
  doing: '执行中',
  timeout: '已超时',
  finished: '已结束',
  cancelled: '已取消'
};

export const CRM_WORK_REPORT_TYPE_LABEL: Record<CrmWorkReportType, string> = {
  daily: '日报',
  weekly: '周报',
  monthly: '月报'
};

export const CRM_WORK_REPORT_STATUS_LABEL: Record<CrmWorkReportStatus, string> = {
  submitted: '已提交',
  read: '已阅'
};

export const CRM_TARGET_SCOPE_LABEL: Record<CrmTargetScope, string> = {
  member: '成员目标',
  dept: '部门目标',
  company: '公司目标'
};

export const CRM_TARGET_METRIC_LABEL: Record<CrmTargetMetric, string> = {
  amount: '成交金额',
  customer: '新增客户',
  opportunity: '新增商机',
  followup: '跟进次数'
};

export const CRM_TARGET_PERIOD_LABEL: Record<CrmTargetPeriod, string> = {
  month: '月',
  quarter: '季',
  year: '年'
};

export const CRM_CAMPAIGN_STATUS_LABEL: Record<CrmCampaignStatus, string> = {
  not_started: '未开始',
  doing: '进行中',
  finished: '已结束',
  locked: '已锁定',
  void: '已作废'
};

export const CRM_CARE_TYPE_LABEL: Record<CrmCareType, string> = {
  birthday: '生日',
  holiday: '节假日'
};

export const CRM_CARE_STATUS_LABEL: Record<CrmCareStatus, string> = {
  unhandled: '未处理',
  handled: '已处理',
  ignored: '已忽略',
  expired: '已过期'
};

export const CRM_MASS_SEND_STATUS_LABEL: Record<CrmMassSendStatus, string> = {
  draft: '未提交',
  pending_audit: '待审核',
  audit_failed: '未通过',
  pending_send: '待发送',
  sent: '已发送'
};

export const CRM_CALL_DIRECTION_LABEL: Record<CrmCallDirection, string> = {
  in: '呼入',
  out: '呼出'
};

export const CRM_CALL_STATUS_LABEL: Record<CrmCallStatus, string> = {
  connected: '已接通',
  no_answer: '未接通'
};

export const CRM_SMS_SEND_STATUS_LABEL: Record<CrmSmsSendStatus, string> = {
  sent: '已发送',
  failed: '发送失败'
};

export const CRM_RECORD_STATUS_LABEL: Record<CrmRecordStatus, string> = {
  processing: '处理中',
  success: '成功',
  failed: '失败'
};
