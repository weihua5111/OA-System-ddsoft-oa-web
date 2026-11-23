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

/**
 * 任务相关附件（fe_crm_task.attachments jsonb 的元素）。
 * 20261123-chenweihua：文件本体走统一附件上传（crm 目录），
 * 这里只存元数据；id/上传人/上传时间由后端生成，前端只读。
 */
export interface CrmTaskAttachment {
  id: string;
  name: string;
  url: string;
  size?: number | null;
  uploaderId?: string | null;
  uploaderName?: string | null;
  uploadTime?: string | null;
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

/** 排序方向 */
export type CrmSortDirection = 'asc' | 'desc';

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
  /**
   * 排序字段（BP-02）。
   *
   * 传的是后端排序白名单里的 key —— 白名单在服务端按「列引用」定义，
   * 白名单外的字段会被忽略并回落到该列表的默认排序，不会拼进 SQL。
   */
  orderBy?: string | null;
  /** 排序方向：asc / desc；不传按 asc 处理 */
  orderDirection?: CrmSortDirection | null;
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
  /**
   * 是否置顶。
   *
   * 20261105-chenweihua（BP-14）：原型《客户列表》行内与底栏都有「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）——
   * 置顶的记录在列表里排最前（与 is_key 重点客户同性质的全局标志位，不是「个人置顶」）。
   */
  isTop?: boolean | null;
  protectFlag: boolean;
  protectExpireDate?: string | null;
  /**
   * 垃圾客户池标记（BP-10）。
   *
   * 20261103-chenweihua：垃圾客户是一个**独立的池**（is_trash='1'），
   * 与「状态 = 已流失」不是一回事 —— 已流失是业务状态，垃圾池是归属状态，
   * 两者可以同时成立（一个已流失的客户仍然躺在垃圾池里等人领取）。
   */
  isTrash?: boolean;
  /**
   * 保护期起始日（BP-10）。
   *
   * 20261103-chenweihua：归属记录页签要展示「保护起始 / 保护截止」两列，
   * 库里原本只有截止日 —— 起始日是客户自己的属性，不能拿归属变更时间冒充。
   */
  protectStartDate?: string | null;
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
  /**
   * 只看垃圾客户池成员（BP-10）。
   *
   * 20261103-chenweihua：垃圾客户页用这个入参过滤；
   * 传 true 时后端不做归属收敛（垃圾池是共享池，口径与公海一致）。
   */
  isTrash?: boolean | null;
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
  /**
   * 客户名称模糊查询。
   *
   * 20261123-chenweihua：列表页筛选条最左侧「客户名称」搜索框专用 ——
   * keyword 是「名称 OR 编号」的联合口径，只想按名称搜时命中编号会造成干扰，
   * 后端单独落在 customer_name 上，与 keyword 可同时生效（AND）。
   */
  customerName?: string | null;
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
  /**
   * 联系人属性七件套。
   *
   * 20261102-chenweihua（BP-12）：此前 fe_crm_lead 没有这几列，
   * 详情页概况信息里的「尊称 / 角色 / 部门职务 / 固定电话 / 传真号码 /
   * 微信账号 / QQ号码」只能写死显示「—」。列定义见迁移 V20261102_01。
   */
  honorific?: string | null;
  role?: string | null;
  position?: string | null;
  tel?: string | null;
  fax?: string | null;
  wechat?: string | null;
  qq?: string | null;
  industry?: string | null;
  city?: string | null;
  ownerId: string;
  ownerName?: string | null;
  deptId?: string | null;
  isPublic: boolean;
  /**
   * 是否置顶。
   *
   * 20261105-chenweihua（BP-14）：原型《销售线索》《公共线索》行内与底栏都有「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）——
   * 置顶的记录在列表里排最前（与 is_key 重点客户同性质的全局标志位，不是「个人置顶」）。
   */
  isTop?: boolean | null;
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
  /**
   * 联系人角色（BP-12，20261102-chenweihua）。
   *
   * 原型的高级搜索面板里有「角色」筛选位，此前因为线索表没有这一列而禁用；
   * 迁移 V20261102_01 补上列后已解禁。
   */
  role?: string | null;
  /**
   * 尊称（BP-12，20261102-chenweihua）。
   *
   * 原型的高级搜索面板里也有「尊称」筛选位，与「角色」同一批解禁。
   */
  honorific?: string | null;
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
  /**
   * 固定电话 / 传真号码 / QQ号码 / 所在地区 / 详细地址 / 下次跟进。
   *
   * 20261102-chenweihua（BP-12）：此前 fe_crm_contact 没有这几列，
   * 详情页概况信息里只能写死显示「—」。列定义见迁移 V20261102_01。
   *
   * 「尊称」不在这里 —— 它落在 gender 列上（先生→male / 女士→female），
   * 另立一列会出现两个真值来源。
   */
  tel?: string | null;
  fax?: string | null;
  qq?: string | null;
  region?: string | null;
  address?: string | null;
  nextFollowupTime?: string | null;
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

/**
 * 业务变更流水（操作日志）。
 *
 * 20261102-chenweihua（BP-12）：对应后端表 fe_crm_biz_change_log ——
 * 线索 / 联系人 / 客户 / 订单的「操作日志」页签查的都是它。
 * 后端 BP-09 已建这张表，BP-12 直接复用，没有另建 fe_crm_biz_op_log。
 */
export interface CrmBizChangeLog {
  id: string;
  /** 业务对象类型：customer / lead / contact / opportunity / order */
  bizType: string;
  bizId: string;
  bizName?: string | null;
  /** 变更类型：transfer / owner_change / field_change / followup / create / convert / other */
  changeType: string;
  /** 变更的字段名（资料变更时填） */
  changeField?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  reason?: string | null;
  operatorId?: string | null;
  operatorName?: string | null;
  deptId?: string | null;
  createTime?: string | null;
}

/** 操作日志查询条件 */
export interface CrmOpLogQuery {
  pageNum?: number;
  pageSize?: number;
  /** 变更时间下界（含，yyyy-MM-dd HH:mm:ss） */
  timeStart?: string | null;
  /** 变更时间上界（含，yyyy-MM-dd HH:mm:ss） */
  timeEnd?: string | null;
}

/** 变更类型 code → 文案 */
export const CRM_CHANGE_TYPE_LABEL: Record<string, string> = {
  transfer: '转移',
  owner_change: '归属变更',
  field_change: '资料变更',
  followup: '跟进',
  create: '新建',
  convert: '转客户',
  trash: '移入垃圾池',
  other: '其它变更'
};

/**
 * 客户归属变更流水（BP-10）。
 *
 * 20261103-chenweihua：客户详情「归属记录」页签的数据源 ——
 * 对应后端表 fe_crm_customer_ownership，一次归属变更一条，
 * 并带上变更当时客户的类型 / 状态 / 行业 / 保护期快照。
 */
export interface CrmCustomerOwnership {
  id: string;
  customerId: string;
  customerName?: string | null;
  /** 变更当时的客户类型快照 */
  customerType?: CrmCustomerType | null;
  /** 变更当时的客户状态快照 */
  customerStatus?: CrmCustomerStatus | null;
  /** 变更当时的所属行业快照 */
  industry?: string | null;
  /** 目前归属人（变更后） */
  ownerId?: string | null;
  ownerName?: string | null;
  /** 原来归属人（变更前） */
  previousOwnerId?: string | null;
  previousOwnerName?: string | null;
  isPublic?: boolean;
  /** 变更当时的保护期起始日 */
  protectStart?: string | null;
  /** 变更当时的保护期截止日 */
  protectEnd?: string | null;
  /** 操作方式：create / claim / transfer / to_public / trash / restore / merge */
  actionType: string;
  reason?: string | null;
  operatorId?: string | null;
  operatorName?: string | null;
  deptId?: string | null;
  /** 操作时间 */
  operateTime?: string | null;
  createTime?: string | null;
}

/** 归属记录查询条件 */
export interface CrmOwnershipQuery {
  pageNum?: number;
  pageSize?: number;
  /** 操作时间下界（含，yyyy-MM-dd HH:mm:ss） */
  timeStart?: string | null;
  /** 操作时间上界（含，yyyy-MM-dd HH:mm:ss） */
  timeEnd?: string | null;
}

/** 归属操作方式 code → 文案 */
export const CRM_OWNERSHIP_ACTION_LABEL: Record<string, string> = {
  create: '新增',
  claim: '领取',
  transfer: '转移',
  to_public: '移入公海',
  trash: '移入垃圾池',
  restore: '移出垃圾池',
  merge: '被合并'
};

/**
 * 客户字段名 → 中文（操作日志的「字段名」列）。
 *
 * 20261103-chenweihua（BP-10）：后端流水里存的是字段 key（customerName / isKey …），
 * 直接把 key 甩给用户看没有意义。
 */
export const CRM_CUSTOMER_FIELD_LABEL: Record<string, string> = {
  customerNo: '客户编号',
  customerName: '客户名称',
  customerType: '客户类型',
  source: '客户来源',
  level: '客户星级',
  status: '客户状态',
  industry: '所属行业',
  scale: '企业规模',
  province: '省份',
  city: '城市',
  district: '区县',
  address: '详细地址',
  website: '网址',
  legalPerson: '法人代表',
  registerCapital: '注册资本',
  establishDate: '成立日期',
  isKey: '重点客户',
  protectFlag: '客户保护',
  protectExpireDate: '保护截止日',
  nextFollowupTime: '下次跟进时间',
  remark: '备注',
  ownerName: '归属人',
  isTrash: '垃圾客户池'
};

/**
 * 线索「角色」code → 文案。
 *
 * 20261102-chenweihua（BP-12）：口径同原型《添加线索》的角色下拉。
 * ⚠️ 与联系人的角色（decision / influencer / user / informer）是**两套**取值，
 *    两张表各自跟随自己的原型，不要混用。
 */
export const CRM_LEAD_ROLE_LABEL: Record<string, string> = {
  normal: '普通人',
  decider: '决策人',
  sub_decider: '分项决策人',
  business_decider: '商务决策',
  finance_decider: '财务决策',
  user: '使用人',
  influencer: '意见影响人'
};

/** 尊称 code → 文案（线索用 mr / ms / unknown） */
export const CRM_HONORIFIC_LABEL: Record<string, string> = {
  unknown: '未知',
  mr: '先生',
  ms: '女士'
};

/**
 * 联系人「尊称」文案（落在 gender 列上）。
 *
 * 20261102-chenweihua（BP-12）：联系人表没有独立的尊称列，
 * 尊称落在 gender 上（先生→male / 女士→female）。
 */
export const CRM_CONTACT_HONORIFIC_LABEL: Record<string, string> = {
  male: '先生',
  female: '女士',
  unknown: '未知'
};

/** 线索字段名 → 中文（操作日志的「字段名」列） */
export const CRM_LEAD_FIELD_LABEL: Record<string, string> = {
  leadName: '线索名称',
  customerName: '客户名称',
  source: '线索来源',
  status: '线索状态',
  level: '意向星级',
  contactName: '联系人姓名',
  contactPhone: '手机号码',
  contactEmail: '电子邮箱',
  honorific: '尊称',
  role: '角色',
  position: '部门职务',
  tel: '固定电话',
  fax: '传真号码',
  wechat: '微信账号',
  qq: 'QQ号码',
  industry: '所属行业',
  city: '所在城市',
  ownerName: '归属人',
  nextFollowupTime: '下次跟进',
  remark: '备注信息'
};

/** 联系人字段名 → 中文（操作日志的「字段名」列） */
export const CRM_CONTACT_FIELD_LABEL: Record<string, string> = {
  contactName: '联系人姓名',
  gender: '尊称',
  birthday: '生日',
  position: '部门职务',
  role: '角色',
  phone: '手机号码',
  wechat: '微信账号',
  email: '电子邮箱',
  tel: '固定电话',
  fax: '传真号码',
  qq: 'QQ号码',
  region: '所在地区',
  address: '详细地址',
  customerName: '关联客户',
  ownerName: '归属人',
  nextFollowupTime: '下次跟进',
  remark: '备注信息',
  followupContent: '跟进内容'
};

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
  /**
   * 是否置顶。
   *
   * 20261105-chenweihua（BP-14）：原型《全部商机》行内与底栏都有「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）——
   * 置顶的记录在列表里排最前（与 is_key 重点客户同性质的全局标志位，不是「个人置顶」）。
   */
  isTop?: boolean | null;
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
  /**
   * 是否置顶。
   *
   * 20261105-chenweihua（BP-14）：原型《全部订单》行内与底栏都有「置顶」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）——
   * 置顶的记录在列表里排最前（与 is_key 重点客户同性质的全局标志位，不是「个人置顶」）。
   */
  isTop?: boolean | null;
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
  /**
   * 创建时间区间（yyyy-MM-dd）。
   *
   * 20261123-chenweihua：与 dateStart/dateEnd（签单日期 → order_date）分开两对字段 ——
   * 列表页同时有「签单日期」「创建时间」两个筛选位，共用一个字段时后端只能猜，
   * 猜错的那一边就是「筛了没反应」。
   */
  createTimeStart?: string | null;
  /** 创建时间上界（含，yyyy-MM-dd） */
  createTimeEnd?: string | null;
}

export interface CrmOrderCmd extends Partial<CrmOrderBase> {
  id?: string;
}

/**
 * 订单转移入参。
 *
 * 20261030-chenweihua（BP-09）：与后端 OrderTransferCmd 一一对应。
 * relatedTypes 的取值 = 原型「转移订单」弹窗里「选择类型」的四个选项
 * （商机 / 回款 / 费用 / 发票），勾了哪些就跟着转移哪些。
 */
export interface CrmOrderTransferCmd {
  /** 接收对象 id */
  ownerId: string;
  /** 接收对象姓名（冗余列） */
  ownerName?: string | null;
  /** 转移原因（必填，后端落变更流水） */
  reason: string;
  /** 要一起转移的关联记录类型 */
  relatedTypes?: string[] | null;
  /** 备注信息 */
  remark?: string | null;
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
  /**
   * 审批时间区间（BP-03）。
   *
   * 20261103-chenweihua：原型的九张审批页都有「审批时间」筛选位，
   * 而契约里只有申请时间一个日期区间位 —— 审批时间此前只能在前端内存里过滤当前这一页。
   */
  approveDateStart?: string | null;
  approveDateEnd?: string | null;
  /**
   * 办公申请单专有筛选位（BP-03）。
   *
   * 20261103-chenweihua：这些字段原先只在 form_data(jsonb) 里，服务端一个都筛不了；
   * 提升成真实列之后，这里补齐对应入参 ——
   * 键名与后端 ApprovalQuery 一致。
   */
  leaveType?: string | null;
  leaveDays?: number | null;
  leaveReason?: string | null;
  travelDays?: number | null;
  travelReason?: string | null;
  loanType?: string | null;
  urgency?: string | null;
  instructContent?: string | null;
  visitCustomer?: string | null;
}

export interface CrmApprovalCmd extends Partial<CrmApprovalBase> {
  id?: string;
}

/** 审批动作 */
export interface CrmApprovalActionCmd {
  result: CrmApprovalAction;
  remark?: string | null;
}

/* ============================ 单据详情（BP-04） ============================ */

/**
 * 单据域。
 *
 * 20261104-chenweihua（BP-04）：与后端 domain 的 CrmDocDomainEnum 同码。
 */
export type CrmDocType = 'order' | 'payment' | 'refund' | 'reimbursement' | 'work_order' | 'task';

/**
 * 单据可执行动作。
 *
 * 20261104-chenweihua（BP-04）：**由服务端按状态算出来下发**。
 * 此前按钮显隐全在前端硬编码（订单一张变体表、工单与任务模板里的 v-if），
 * 前端算出来的显隐不是安全边界 —— 猜错状态或直接调接口，服务端照样放行。
 */
export type CrmDocAction =
  | 'edit'
  | 'submit'
  | 'approve'
  | 'veto'
  | 'return'
  | 'revoke'
  | 'transfer_approval'
  | 'transfer'
  | 'remove'
  | 'add_followup'
  | 'add_task'
  | 'add_work_order'
  | 'team'
  | 'finish'
  | 'reopen'
  | 'work_order_return'
  | 'work_order_transfer'
  | 'cancel'
  | 'unfinish'
  | 'task_start';

/** 动作码 → 中文 */
export const CRM_DOC_ACTION_LABEL: Record<CrmDocAction, string> = {
  edit: '编辑',
  submit: '提交审批',
  approve: '审批通过',
  veto: '审批否决',
  return: '驳回审批',
  revoke: '撤销审批',
  transfer_approval: '转他人审批',
  transfer: '转移负责人',
  remove: '删除',
  add_followup: '写跟进',
  add_task: '新建任务',
  add_work_order: '新建工单',
  team: '团队协作',
  finish: '完结',
  reopen: '重新提交',
  work_order_return: '退回工单',
  work_order_transfer: '转他人处理',
  cancel: '取消',
  unfinish: '标记未完成',
  task_start: '开始处理'
};

/** 审批动作轨迹（BP-04）：一次动作一条 */
export interface CrmApprovalFlow {
  id: string;
  approvalId?: string | null;
  bizType: string;
  bizId: string;
  /** 步序：1 = 提交，2 = 1 级审批，3 = 2 级审批 … */
  stepNo: number;
  /** 步骤名：提交审批 / 1级审批 / 2级审批 / 完结工单 … */
  stepName?: string | null;
  /** 动作码：submit / approve / reject / return / revoke / transfer … */
  action: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  operatorId?: string | null;
  operatorName?: string | null;
  deptId?: string | null;
  remark?: string | null;
  operateTime?: string | null;
}

/**
 * 单据详情（BP-04）。
 *
 * `actions` 是服务端放行的动作集合；`flow` 是审批 / 操作轨迹，
 * 单据动态区直接渲染它，不再在前端硬拼「已提交」「审批结果」两条。
 */
export interface CrmDocDetail<T = unknown> {
  docType: CrmDocType;
  docId: string;
  status: string;
  statusLabel: string;
  actions: CrmDocAction[];
  approval: CrmApproval | null;
  flow: CrmApprovalFlow[];
  doc: T;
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
  /**
   * 回款期次（1 起；同订单内按计划回款日期升序）。
   *
   * 20261030-chenweihua（BP-11）：后端补了 period 列并按历史数据回填。
   */
  period?: number | null;
  /** 归属部门（财务域「下属」页签按此列收敛） */
  deptId?: string | null;
  /**
   * 未回款金额 = 计划回款金额 − 已回款金额。
   *
   * 20261030-chenweihua（BP-11）：派生值，不落库 —— 落库会与源列不同步。
   */
  unreceivedAmount?: number | null;
  /**
   * 逾期天数 = 今天 − 计划回款日期。
   *
   * 20261030-chenweihua（BP-11）：派生值；未收齐且计划日已过才有值，否则是 0。
   */
  overdueDays?: number | null;
  /** 订单总金额（20261030-chenweihua（BP-11）：派生值，取自订单表） */
  orderAmount?: number | null;
  /**
   * 订单归属人（订单的负责人）。
   *
   * 20261030-chenweihua（BP-11）：原型《回款计划》的列是「订单归属人」，
   * 说的是订单的负责人，与计划自己的负责人可能是不同的人。
   */
  orderOwnerName?: string | null;
}

export interface CrmPaymentPlan extends CrmPaymentPlanBase, CrmAuditFields {
  id: string;
}

export interface CrmPaymentPlanQuery extends CrmBaseQuery {
  customerId?: string | null;
  /**
   * 订单 id。
   *
   * 20261030-chenweihua：后端 PaymentPlanQuery 里有 orderId，
   * 计划详情页要按订单取全部期次来推导期次序号，前端这边补上这个入参。
   */
  orderId?: string | null;
  status?: CrmPaymentPlanStatus | null;
  /** 回款期次（20261030-chenweihua（BP-11）） */
  period?: number | null;
  /** 只查已过计划日且未收齐的期次（20261030-chenweihua（BP-11）：逾期状态筛选用） */
  overdueOnly?: boolean | null;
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
  /**
   * 回款期次（1 起）。
   *
   * 20261030-chenweihua（BP-11）：本笔回款冲抵到的第一个回款计划的期次序号；
   * 没冲抵到计划（未挂订单 / 未审批通过）时为空。
   */
  period?: number | null;
  /** 回款类型：full 全款 / partial 部分回款（20261030-chenweihua（BP-11）） */
  paymentType?: CrmPaymentType | null;
  /** 提交时间（单据提交进入审批的时刻；20261030-chenweihua（BP-11）） */
  applyTime?: string | null;
  /** 审批时间（审批通过或驳回的时刻；20261030-chenweihua（BP-11）） */
  approveTime?: string | null;
  /** 归属部门（财务域「下属」页签按此列收敛；20261030-chenweihua（BP-11）） */
  deptId?: string | null;
  /** 订单总金额（20261030-chenweihua（BP-11）：派生值，取自订单表） */
  orderAmount?: number | null;
  /**
   * 逾期状态：normal 正常 / overdue 逾期。
   *
   * 20261030-chenweihua（BP-11）：派生值 —— 该订单的回款计划里有
   * 「已过计划日且未收齐」的期次即为逾期。
   */
  overdue?: CrmOverdueStatus | null;
  /** 逾期天数（20261030-chenweihua（BP-11）：派生值，未逾期时是 0） */
  overdueDays?: number | null;
  /**
   * 是否置顶。
   *
   * 20261105-chenweihua（BP-14）：原型《回款管理》底栏「更多操作⌄」里有「置顶记录」，
   * 后端补了 is_top 标记列（迁移 V20261105_01）——
   * 置顶的记录在列表里排最前（与 is_key 重点客户同性质的全局标志位，不是「个人置顶」）。
   */
  isTop?: boolean | null;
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
  /** 回款类型（20261030-chenweihua（BP-11）） */
  paymentType?: CrmPaymentType | null;
  /** 回款期次（20261030-chenweihua（BP-11）） */
  period?: number | null;
  /** 逾期状态筛选：normal 正常 / overdue 逾期（20261030-chenweihua（BP-11）） */
  overdueStatus?: CrmOverdueStatus | null;
  /** 提交时间下界（含，yyyy-MM-dd HH:mm:ss；20261030-chenweihua（BP-11）） */
  applyTimeStart?: string | null;
  /** 提交时间上界（含，yyyy-MM-dd HH:mm:ss；20261030-chenweihua（BP-11）） */
  applyTimeEnd?: string | null;
  /** 审批完成时间下界（含，yyyy-MM-dd HH:mm:ss；20261030-chenweihua（BP-11）） */
  approveTimeStart?: string | null;
  /** 审批完成时间上界（含，yyyy-MM-dd HH:mm:ss；20261030-chenweihua（BP-11）） */
  approveTimeEnd?: string | null;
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
  /**
   * 退款方式。
   *
   * 20261030-chenweihua（BP-11）：取值域与付款方式一致（转账/现金/支票/其它），
   * 原型《退款管理》的示例值是「现金」。
   */
  method?: CrmPaymentMethod | null;
  /** 联系人（20261030-chenweihua（BP-11）） */
  contactName?: string | null;
  /** 退款描述（20261030-chenweihua（BP-11）） */
  description?: string | null;
  /** 提交时间（单据提交进入审批的时刻；20261030-chenweihua（BP-11）） */
  applyTime?: string | null;
  /** 归属部门（财务域「下属」页签按此列收敛；20261030-chenweihua（BP-11）） */
  deptId?: string | null;
}

export interface CrmRefund extends CrmRefundBase, CrmAuditFields {
  id: string;
}

export interface CrmRefundQuery extends CrmBaseQuery {
  customerId?: string | null;
  /** 关联订单 */
  orderId?: string | null;
  status?: CrmFinanceDocStatus | null;
  /** 退款方式（20261030-chenweihua（BP-11）） */
  method?: CrmPaymentMethod | null;
  /** 提交时间下界（含，yyyy-MM-dd HH:mm:ss；20261030-chenweihua（BP-11）） */
  applyTimeStart?: string | null;
  /** 提交时间上界（含，yyyy-MM-dd HH:mm:ss；20261030-chenweihua（BP-11）） */
  applyTimeEnd?: string | null;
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
  /** 备注信息（20261030-chenweihua（BP-11）：与「票据内容」remark 是两列） */
  remarkInfo?: string | null;
  /** 订单归属人 id（20261030-chenweihua（BP-11）） */
  orderOwnerId?: string | null;
  /** 归属部门（财务域「下属」页签按此列收敛；20261030-chenweihua（BP-11）） */
  deptId?: string | null;
  /**
   * 订单归属人（订单的负责人）。
   *
   * 20261030-chenweihua（BP-11）：派生值，取自订单表 —— 发票的「订单所属人员」
   * 与「发票经手人员」是不同的人，不能混用。
   */
  orderOwnerName?: string | null;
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
  /** 订单归属人 id（20261030-chenweihua（BP-11）：按订单负责人筛选） */
  orderOwnerId?: string | null;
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
  /** 费用名称（20261030-chenweihua（BP-11）） */
  expenseName?: string | null;
  /** 费用描述（20261030-chenweihua（BP-11）） */
  description?: string | null;
  /** 归属部门（财务域「下属」页签按此列收敛；20261030-chenweihua（BP-11）） */
  deptId?: string | null;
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
  /** 费用名称（20261030-chenweihua（BP-11）：按名称模糊筛） */
  expenseName?: string | null;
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
  /**
   * 20261123-chenweihua：紧要程度（原型文案：重要 / 普通 / 重要且紧急）。
   * 四字段只存储与展示，不做定时推送。
   */
  priority?: string | null;
  /** 20261123-chenweihua：参与人员（出参已还原成数组；提交时由 BODY_NORMALIZERS.task 序列化成 jsonb 文本） */
  participants?: CrmTeamMember[];
  /** 20261123-chenweihua：任务提醒时机（原型文案：准时 / 提前 / 延后） */
  remindType?: string | null;
  /** 20261123-chenweihua：提醒方式（原型文案：系统消息 / 邮件通知 / 短信通知） */
  remindWay?: string | null;
  /** 20261123-chenweihua：相关附件（只读，随详情下发；登记/移除走独立端点，不随 TaskCmd 提交） */
  attachments?: CrmTaskAttachment[];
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

/**
 * 任务评论（两级回复，免审核）。
 * 20261123-chenweihua：与信息平台文章评论同一套交互，但任务评论不做审核 —— 发表即可见。
 * 标志位 '0'|'1'、附件 JSON 数组文本均与文章评论同口径；likeNum/isZan/replyChildren
 * 由服务端分页时批量装配，前端只读。
 */
export interface CrmTaskComment {
  id: string;
  taskId: string;
  /** 父级（一级）评论 ID；一级评论为 null */
  replyId?: string | null;
  userId?: string | null;
  userName?: string | null;
  content: string;
  /** 附件 JSON 数组文本 [{name,url}]，前端解析渲染 */
  fileUrls?: string | null;
  /** 置顶标志：0否 1是 */
  topFlag?: string | null;
  /** 加精标志：0否 1是 */
  eliteFlag?: string | null;
  /** 采纳标志：0否 1是 */
  isAcception?: string | null;
  /** 点赞数 */
  likeNum?: number | null;
  /** 当前登录人是否已点赞：0否 1是 */
  isZan?: string | null;
  /** 二级子回复（仅一级评论挂载） */
  replyChildren?: CrmTaskComment[];
  createTime?: string | null;
}

/** 发表任务评论入参：评论人/时间/标志位由服务端生成，前端只报内容与可选的父级、附件 */
export interface CrmTaskCommentCmd {
  replyId?: string;
  content: string;
  fileUrls?: string;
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
  /**
   * 接收人（BP-13）：这份报告交给谁。
   *
   * 20261031-chenweihua：「提交给我的」这一档按它过滤 ——
   * 在这列加出来之前，后端按什么筛出「提交给我的」根本无从表达。
   */
  recipientId?: string | null;
  recipientName?: string | null;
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
  /**
   * 提交关系（BP-13）：三个页签各自的过滤条件。
   *
   * 20261031-chenweihua：后端按这个入参分派到提交人 / 接收人 / 部门，
   * 认不出来的取值会明确报错，不会静默当成「我提交的」。
   */
  relation?: CrmWorkReportRelation | null;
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
  /**
   * 活动地址 / 预计收入 / 参与人员。
   *
   * 20261030-chenweihua：《活动详情》的「概况信息」要展示这三列，
   * 20261030_01 迁移才补上的库列，此前详情弹窗只能显示「—」。
   */
  address?: string | null;
  expectedIncome?: number;
  participants?: string | null;
  /**
   * 实际收入 + 总结人、总结时间。
   *
   * 20261030-chenweihua：只有负责人做过「总结活动」才有值，
   * summaryTime 为空即「尚未总结」—— 据此区分「没总结」与「总结后收益为零」。
   */
  actualIncome?: number;
  summaryBy?: string | null;
  summaryByName?: string | null;
  summaryTime?: string | null;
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

/**
 * 活动总结入参（原型《活动详情》「总结信息」页签）。
 *
 * 20261030-chenweihua：与 CrmCampaignCmd 分开 ——
 * 总结写的是活动结束后的复盘结论，编辑写的是策划期内容，
 * 两者合成一个接口时「保存编辑」会顺手把总结覆盖掉。
 */
export interface CrmCampaignSummaryCmd {
  actualCost?: number | null;
  actualIncome?: number | null;
  summary?: string | null;
}

/**
 * 营销活动日志（详情页「活动日志」页签的流水）。
 *
 * 20261030-chenweihua：这是业务人员在活动页上手写的进展记录，
 * 不是系统操作审计 —— 操作日志另有数据源，两者权限与可删除性都不同。
 */
export interface CrmCampaignLog {
  id: string;
  campaignId: string;
  content: string;
  creatorId?: string | null;
  creatorName?: string | null;
  createTime?: string | null;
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
  /**
   * 接收号码或邮件地址（BP-07）。
   *
   * 20261102-chenweihua：原型《祝福记录》与《客户关怀》的「祝福发送记录」页签
   * 都有这一列，此前后端表上没有对应列，前端只能恒显示「—」。
   */
  receiver?: string | null;
  /**
   * 发送状态（BP-07）。
   *
   * 20261102-chenweihua：sent 发送成功 / failed 发送失败；
   * null 表示没有发送结果（比如走电话渠道处理的关怀），页面显示「—」。
   */
  sendStatus?: CrmCareSendStatus | null;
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
  /** 发送状态（后端 CustomerCareQuery.sendStatus 参与过滤，BP-07） */
  sendStatus?: CrmCareSendStatus | null;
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
  /**
   * 引用的短信模板 id（BP-07）。
   *
   * 20261102-chenweihua：原型《新建群发》有「从短信模板库选择」入口，
   * 《群发详情》也有一行「短信模板」—— 不记它就查不出这单用了哪个模板。
   */
  templateId?: string | null;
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
  /** 引用的邮件模板 id（BP-07），口径同短信群发 */
  templateId?: string | null;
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

/* ============================ 模板库 / 自动祝福（BP-07） ============================ */

/** 模板分类类型：短信 / 邮件 */
export type CrmTemplateCategoryType = 'sms' | 'email';

/**
 * 模板分类。
 *
 * 20261102-chenweihua：原型《模板分类管理》面板的表头是 6 列 ——
 * 分类名称 / 模板数量 / 启用分类 / 创建人员 / 创建时间 / 操作。
 */
export interface CrmTemplateCategory {
  id: string;
  categoryName: string;
  categoryType: CrmTemplateCategoryType;
  categoryTypeLabel?: string | null;
  /**
   * 是否启用。
   *
   * 20261102-chenweihua：出参是 **boolean**（契约附录 A.2「标志位 JSON 一律 boolean」），
   * 库里存的是 char(1) 的 '0' / '1'，换算在服务端做 —— 前端不要再判字符串。
   */
  enabled: boolean;
  remark?: string | null;
  sortOrder?: number | null;
  /** 该分类下的模板数（按分类类型分别统计） */
  templateCount: number;
  createBy?: string | null;
  /** 创建人员姓名 */
  createByName?: string | null;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 模板分类查询条件 */
export interface CrmTemplateCategoryQuery extends CrmBaseQuery {
  /** 分类类型：sms / email */
  categoryType?: CrmTemplateCategoryType | null;
  /** 分类名称 */
  categoryName?: string | null;
}

/** 模板分类新增 / 修改入参 */
export interface CrmTemplateCategoryCmd {
  id?: string;
  categoryName: string;
  categoryType?: CrmTemplateCategoryType;
  /** 是否启用：'1' / '0' */
  enabled?: string | null;
  remark?: string | null;
  sortOrder?: number | null;
}

/**
 * 短信模板。
 *
 * 20261102-chenweihua：原型《短信模板》列表列是
 * 模板内容 / 模板分类 / 创建人员 / 创建时间 / 操作。
 */
export interface CrmSmsTemplate {
  id: string;
  templateContent: string;
  categoryId?: string | null;
  categoryName?: string | null;
  createBy?: string | null;
  createByName?: string | null;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 短信模板查询条件 */
export interface CrmSmsTemplateQuery extends CrmBaseQuery {
  keyword?: string | null;
  categoryId?: string | null;
  createById?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
}

/** 短信模板新增 / 修改入参 */
export interface CrmSmsTemplateCmd {
  id?: string;
  templateContent: string;
  categoryId?: string | null;
}

/**
 * 邮件模板。
 *
 * 20261102-chenweihua：原型《邮件模板》列表列是
 * 模板标题 / 模板正文 / 模板分类 / 创建人员 / 创建时间 / 操作。
 */
export interface CrmEmailTemplate {
  id: string;
  templateTitle: string;
  templateContent: string;
  categoryId?: string | null;
  categoryName?: string | null;
  createBy?: string | null;
  createByName?: string | null;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 邮件模板查询条件 */
export interface CrmEmailTemplateQuery extends CrmBaseQuery {
  keyword?: string | null;
  categoryId?: string | null;
  createById?: string | null;
  dateStart?: string | null;
  dateEnd?: string | null;
}

/** 邮件模板新增 / 修改入参 */
export interface CrmEmailTemplateCmd {
  id?: string;
  templateTitle: string;
  templateContent: string;
  categoryId?: string | null;
}

/** 自动祝福配置类型：生日 / 节假日 */
export type CrmBlessingKind = 'birthday' | 'holiday';

/**
 * 自动祝福的「客户属性」筛选条件。
 *
 * 20261102-chenweihua：全部为 null 表示不限（原型口径：「以上条件留空表示不限」）。
 */
export interface CrmBlessingCustomerFilter {
  customerStatus?: string | null;
  customerType?: string | null;
  customerLevel?: string | null;
  customerSource?: string | null;
  customerScale?: string | null;
  customerFocus?: string | null;
}

/**
 * 自动祝福功能设置。
 *
 * 20261102-chenweihua：对应原型《生日自动祝福功能设置》《节假日自动祝福功能设置》。
 */
export interface CrmBlessingConfig {
  id?: string | null;
  configKind: CrmBlessingKind;
  /** 客户范围：all 全部客户 / specified 指定客户 */
  scopeType: string;
  /** 客户属性筛选条件（对象形状，不是数组） */
  customerFilters: CrmBlessingCustomerFilter;
  /** 联系人口径：primary 首要联系人 / all 全部联系人 */
  contactMode: string;
  smsEnabled: boolean;
  smsContent?: string | null;
  emailEnabled: boolean;
  senderEmail?: string | null;
  emailTitle?: string | null;
  emailContent?: string | null;
  /** 发送时间（HH:mm） */
  sendTime?: string | null;
  enabled: boolean;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 自动祝福配置保存入参 */
export interface CrmBlessingConfigCmd {
  id?: string | null;
  configKind: CrmBlessingKind;
  scopeType?: string | null;
  customerFilters?: CrmBlessingCustomerFilter | null;
  contactMode?: string | null;
  smsEnabled?: boolean | null;
  smsContent?: string | null;
  emailEnabled?: boolean | null;
  senderEmail?: string | null;
  emailTitle?: string | null;
  emailContent?: string | null;
  sendTime?: string | null;
  enabled?: boolean | null;
}

/** 节日日期类型：公历 / 农历 */
export type CrmBlessingDateType = 'solar' | 'lunar';

/**
 * 节假日清单行。
 *
 * 20261102-chenweihua：对应原型《已设置节假日记录》表格行。
 */
export interface CrmBlessingHoliday {
  id: string;
  holidayName: string;
  dateType: CrmBlessingDateType;
  dateMonth?: number | null;
  dateDay?: number | null;
  /** 日期展示文案（服务端按公历/农历生成） */
  dateText?: string | null;
  smsEnabled: boolean;
  smsContent?: string | null;
  emailEnabled: boolean;
  emailContent?: string | null;
  remark?: string | null;
  sortOrder?: number | null;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 节假日清单查询条件 */
export interface CrmBlessingHolidayQuery extends CrmBaseQuery {
  keyword?: string | null;
  dateType?: CrmBlessingDateType | null;
  smsEnabled?: string | null;
  emailEnabled?: string | null;
}

/** 节假日清单新增 / 修改入参 */
export interface CrmBlessingHolidayCmd {
  id?: string;
  holidayName: string;
  dateType?: CrmBlessingDateType | null;
  dateMonth?: number | null;
  dateDay?: number | null;
  smsEnabled?: boolean | null;
  smsContent?: string | null;
  emailEnabled?: boolean | null;
  emailContent?: string | null;
  remark?: string | null;
  sortOrder?: number | null;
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
  /**
   * 导入模板键（BP-06）。
   *
   * 20261102-chenweihua：与 module 分开 —— module 是「导进哪个业务域」，
   * templateKey 是「按哪张模板解析」。
   */
  templateKey?: string | null;
  /**
   * 解析后的行数据（BP-06）。
   *
   * 后端出参是 JSON 数组文本被服务端还原成数组，前端直接当数组用。
   */
  previewPayload?: CrmImportPreviewRow[] | null;
  /** 逐行错误（BP-06）：[{row, field, message}] */
  errorDetail?: CrmImportError[] | null;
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

/* ============================ 批量导入流程（BP-06） ============================ */

/**
 * 一行的校验 / 入库提示（BP-06）。
 *
 * 20261102-chenweihua：带行号是因为用户手上是一份 Excel，
 * 他唯一能定位问题的办法就是「第几行、哪一列、为什么」。
 *
 * **严重级别分两级**：`error` 致命（该行不入库）/
 * `warning` 提醒（该行仍会入库，如同名客户会被更新）。
 */
export interface CrmImportError {
  /** 行号（从 1 开始，与预览表格的行号一致） */
  row: number;
  /** 出错的业务字段名 */
  field?: string | null;
  /** 人话提示 */
  message: string;
  /** 严重级别：error / warning */
  severity?: 'error' | 'warning' | null;
}

/**
 * 预览行（BP-06）。
 *
 * 后端把解析出的行存成「列下标 → 值」的映射，
 * 前端按模板列顺序读，所以这里用「下标字符串 → 值」。
 */
export type CrmImportPreviewRow = Record<string, string | null>;

/** 导入模板的一列（BP-06） */
export interface CrmImportColumn {
  header: string;
  field: string;
  required: boolean;
}

/** 导入模板描述（BP-06） */
export interface CrmImportTemplate {
  templateKey: string;
  templateName: string;
  moduleName: string;
  headers: string[];
  columns: CrmImportColumn[];
  mapping: Record<string, string>;
  /**
   * 本模块的导入规则提示（BP-06）。
   *
   * 20261102-chenweihua：判重口径每个模块不一样（客户按名称、联系人按手机号），
   * 提示由后端给，前端不按模块硬编码。
   */
  tips?: string[];
}

/**
 * 批量导入模块清单项（BP-06）。
 *
 * 20261102-chenweihua：后端声明「哪些域有导入按钮、哪些真接了导入」，
 * 前端据此决定按钮给不给点 —— 未接入的域按钮直接禁用并写清原因，
 * 不给点了只得到一句「尚未接入」的死入口。
 */
export interface CrmImportModule {
  module: string;
  moduleName: string;
  supported: boolean;
}

/**
 * 导入预览结果（BP-06）。
 *
 * 20261102-chenweihua：**「正常条数」与「异常条数」是这一批行里有几个没问题**，
 * 不是「最终能导进去几条」—— 最终入库数在 {@link CrmImportCommit} 里，
 * 两者可能不等（入库阶段还会遇到唯一键冲突）。
 */
export interface CrmImportPreview {
  importId: string;
  module: string;
  moduleName: string;
  fileName?: string | null;
  totalCount: number;
  normalCount: number;
  abnormalCount: number;
  errors: CrmImportError[];
  previewRows: string[][];
}

/**
 * 导入入库结果（BP-06）。
 *
 * successCount + failCount = totalCount —— 每行都有明确归宿。
 */
export interface CrmImportCommit {
  importId: string;
  totalCount: number;
  successCount: number;
  failCount: number;
  errors: CrmImportError[];
  status: CrmRecordStatus;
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
  /**
   * 这一列的码 → 文案表。
   *
   * 20261103-chenweihua（BP-10）：导出文件必须与屏幕所见一致。
   * 有些码在全局状态码表里是另一个含义（变更类型的 'transfer' 是「转移」，
   * 付款方式的 'transfer' 是「转账」），所以由前端把这一列自己的中文表一起传下来 ——
   * 前端渲染这一列用的就是这张表，不存在两侧各维护一份的问题。
   */
  labels?: Record<string, string>;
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

/**
 * 销售排名。
 *
 * 20261031-chenweihua：原来只有 rank / ownerId / ownerName / deptName / amount / count 六项，
 * 8 个指标集里 7 个拿不到自己的口径（后端全回落成成交额排行）。
 * 现在每个指标集需要的数都由后端按自己的口径返回，
 * 与该指标无关的字段是 null（页面上显示「—」，不是 0）。
 */
export interface CrmRankVO {
  rank: number;
  ownerId: string;
  ownerName: string;
  deptName?: string | null;
  /** 归属部门 id（部门排名按它聚合） */
  deptId?: string | null;
  /** 主金额：成交金额 / 回款金额（按当前指标口径） */
  amount: number;
  /** 主数量：订单数 / 呼出次数 / 跟进次数…（按当前指标口径） */
  count: number;
  /** 目标金额（成交金额指标集） */
  targetAmount?: number | null;
  /** 完成率 = 成交金额 ÷ 目标金额 */
  finishRate?: number | null;
  /** 成交金额占比 = 本行 ÷ 全体合计 */
  dealRatio?: number | null;
  /** 线索数量（数量指标集） */
  leadCount?: number | null;
  /** 商机数量（数量指标集） */
  opportunityCount?: number | null;
  /** 客户数量（数量指标集） */
  customerCount?: number | null;
  /** 订单数量（数量指标集） */
  orderCount?: number | null;
  /** 成交订单数（成交订单指标集） */
  dealOrderCount?: number | null;
  /** 成交产品数量（成交订单指标集） */
  productCount?: number | null;
  /** 平均客单价 = 成交金额 ÷ 成交订单数 */
  avgAmount?: number | null;
  /** 回款金额（回款指标集） */
  receivedAmount?: number | null;
  /** 回款次数（回款指标集） */
  paymentCount?: number | null;
  /** 逾期回款期次数（回款指标集） */
  overdueCount?: number | null;
  /** 开票金额（回款指标集） */
  invoicedAmount?: number | null;
  /** 开票数量（回款指标集） */
  invoicedCount?: number | null;
  /** 新增线索数（线索转化率指标集） */
  newLeadCount?: number | null;
  /** 已转客户数（线索转化率指标集） */
  convertedCount?: number | null;
  /** 线索转化率 */
  convertRate?: number | null;
  /** 费用金额（利润率指标集） */
  expenseAmount?: number | null;
  /** 利润额 = 成交金额 − 费用金额 */
  profitAmount?: number | null;
  /** 利润率 */
  profitRate?: number | null;
  /** 跟进次数（跟进指标集） */
  followupCount?: number | null;
  /** 拜访次数（跟进指标集） */
  visitCount?: number | null;
  /** 签到次数（办公域考勤表未建，恒为 null） */
  signInCount?: number | null;
  /** 呼出次数（有效呼出指标集） */
  outCount?: number | null;
  /** 有效呼出次数 */
  validOutCount?: number | null;
  /** 呼入次数 */
  inCount?: number | null;
  /** 呼入累计时长（秒） */
  inDuration?: number | null;
  /** 有效呼出累计时长（秒） */
  validDuration?: number | null;
}

/**
 * 员工绩效（原型《员工绩效》20 列）。
 *
 * 20261031-chenweihua（BP-05）：原先这一页是拿销售排名端点的三个口径在前端拼出来的，
 * 20 列里只能填出 6 列，其余永远显示「—」。现在由 `GET /crm/stat/employee-performance`
 * 一次给出。
 *
 * 缺数的字段一律是 `null`（页面上显示「—」），**不是 0** ——
 * 填 0 等于对外宣称「这一项是 0」，与「这一项没有数据」是两回事。
 */
export interface CrmEmployeePerformanceVO {
  ownerId: string;
  ownerName: string;
  deptId?: string | null;
  deptName?: string | null;
  /** 新增客户 */
  newCustomerCount?: number | null;
  /** 成交客户（成交订单涉及的去重客户数） */
  dealCustomerCount?: number | null;
  /** 转化率 = 成交客户 ÷ 新增客户；新增客户为 0 时为 null */
  conversionRate?: number | null;
  /** 联系记录（通话：呼出 + 呼入） */
  contactRecordCount?: number | null;
  /** 签到记录；考勤数据在宿主 attendance 模块，CRM 域暂不取 */
  checkinRecordCount?: number | null;
  /** 新增商机 */
  newOpportunityCount?: number | null;
  /** 新增线索 */
  newLeadCount?: number | null;
  /** 新增订单 */
  newOrderCount?: number | null;
  /** 成交订单 */
  dealOrderCount?: number | null;
  /** 成交金额 */
  dealAmount?: number | null;
  /** 未收款金额 = 成交金额 − 已收款金额 */
  unpaidAmount?: number | null;
  /** 已收款金额 */
  paidAmount?: number | null;
  /** 退款金额 */
  refundAmount?: number | null;
  /** 发票金额 */
  invoiceAmount?: number | null;
  /** 费用金额 */
  expenseAmount?: number | null;
  /** 提成金额；提成按笔回款算档位，暂为 null */
  commissionAmount?: number | null;
  /** 销量排名 */
  salesRank?: number | null;
  /** 回款排名 */
  paymentRank?: number | null;
}

/**
 * 业绩提成（原型《业绩提成》）。
 *
 * 20261031-chenweihua（BP-05a-2）：原先这一页是拿销售排名端点的两个口径在前端拼出来的，
 * 「回款金额 / 提成合计」两列永远显示「—」。现在由 `GET /crm/stat/commission` 一次给出。
 *
 * <p>**行粒度 = 人 × 月**：原型的「时间」列写的是月份（yyyy-MM），
 * 所以每一行是「某个人在某一个月的提成」，不是「某个人一条」——
 * 不按月拆，几个月的回款会被并成一行，算比例时落在错误的档位上。
 *
 * <p>缺数的字段一律是 `null`（页面上显示「—」），**不是 0** ——
 * 填 0 等于对外宣称「这一项是 0」，与「这一项没有数据」是两回事。
 */
export interface CrmCommissionVO {
  /** 员工 id（雪花 id，JSON 侧为字符串） */
  ownerId: string;
  /** 员工姓名 */
  ownerName: string;
  /** 所属部门 id（雪花 id，JSON 侧为字符串） */
  deptId?: string | null;
  /** 所属部门名称 */
  deptName?: string | null;
  /** 统计月份 yyyy-MM */
  period: string;
  /** 该月已审批通过的订单数 */
  dealOrderCount?: number | null;
  /** 该月已审批通过的订单金额合计 */
  dealAmount?: number | null;
  /** 该月已审批通过的回款单金额合计 */
  paidAmount?: number | null;
  /** 提成合计（两条规则取高后的金额） */
  commissionAmount?: number | null;
  /** 入职基准日期 yyyy-MM-dd；为空表示没有可用日期，时间规则不参与 */
  entryDate?: string | null;
  /** 入职基准日期来源：entry_date（员工档案）/ create_time（账号创建时间） */
  entryDateSource?: 'entry_date' | 'create_time' | null;
  /** 时间规则比例（0.02 / 0.015 / 0.01）；为空表示时间规则不可用 */
  timeRatio?: number | null;
  /** 金额规则比例（0.01 / 0.02 / 0.025 / 0.03） */
  amountRatio?: number | null;
  /** 最终生效的规则：time（时间规则更高）/ amount（金额规则更高）/ both（两者相等） */
  appliedRule?: 'time' | 'amount' | 'both' | null;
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
   * 考勤数（打卡记录总数，事实源是宿主 attendance_checkin_record）。
   *
   * 20261026-chenweihua：CRM 的 27 张表里没有考勤数据源，
   * 后端只能返回 null —— 声明成 number 会让前端把 null 当 0 渲染成「本期无人打卡」，
   * 那是在替后端宣称一个它根本算不出来的结论。故这里是 number | null。
   *
   * 20261031-chenweihua（BP-05 收尾）：事实源已确定在宿主 attendance 模块，
   * 后端已能给出真实条数；保留 number | null 是因为「源不可用」仍要能表达成 null，
   * 前端要显示「—」而不是假 0。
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

/* ============ BP-13：三个聚合端点 + 产品主数据 ============ */

/**
 * 客户成交率分析（按月一行）。
 *
 * 20261031-chenweihua：三个比率的分母不同时，分母为 0 时后端返回 null，
 * 页面显示「—」而不是 0 ——「没有分母」和「比率真的是 0」是两回事。
 */
export interface CrmDealRateVO {
  /** 统计月份（yyyy-MM） */
  month: string;
  /** 首次成交率（%） */
  firstDealRate: number | null;
  /** 续约率（%） */
  renewRate: number | null;
  /** 流失率（%） */
  churnRate: number | null;
}

/** 业务综合统计（按统计周期一行） */
export interface CrmBizComprehensiveVO {
  /** 统计周期（yyyy-MM） */
  period: string;
  /** 指标值（金额类指标是金额，计数类指标是次数） */
  value: number;
}

/** 业务增长统计（按年份 + 月份一行） */
export interface CrmBizGrowthVO {
  year: number;
  /** 统计月份（1~12） */
  month: number;
  /** 增长率（%）；基数为 0 时为 null */
  value: number | null;
}

/** 财务数据分析（按月一行，三系列同行返回） */
export interface CrmFinanceAnalysisVO {
  /** 统计周期（yyyy-MM） */
  period: string;
  /** 成交金额 */
  dealAmount: number;
  /** 销售成本 */
  costAmount: number;
  /** 销售利润（成交金额 − 销售成本） */
  profitAmount: number;
}

/** 产品主数据 */
export interface CrmProduct {
  id: string;
  productNo: string;
  productName: string;
  /** 所属分类 id */
  categoryId?: string | null;
  /** 所属分类名称（列表接口回填） */
  categoryName?: string | null;
  unit?: string | null;
  /** 标准单价（销售价） */
  standardPrice: number;
  /** 成本单价（采购成本）——「销售成本 / 销售利润」的唯一口径来源 */
  costPrice?: number | null;
  spec?: string | null;
  /** active 启用 / inactive 停用 */
  status?: string | null;
  remark?: string | null;
}

/** 产品分类树节点 */
export interface CrmProductCategoryTreeVO {
  id: string;
  categoryNo: string;
  categoryName: string;
  /** 层级：1 / 2 / 3 */
  categoryLevel: string;
  children: CrmProductCategoryTreeVO[];
}

/** 新建产品入参 */
export interface CrmProductCmd {
  productNo?: string | null;
  productName: string;
  categoryId?: string | null;
  unit?: string | null;
  standardPrice?: number | null;
  costPrice?: number | null;
  spec?: string | null;
  status?: string | null;
  remark?: string | null;
}

/**
 * 工作报告的提交关系。
 *
 * 20261031-chenweihua（BP-13）：三个页签各自是**一种业务视角**，
 * 不是同一条数据的归属筛选 —— 后端按这个入参分派到提交人 / 接收人 / 部门。
 */
export type CrmWorkReportRelation = 'submitted' | 'received' | 'subordinate';

/* ============================ 枚举与 label 表 ============================ */

export type CrmCustomerType = 'enterprise' | 'individual';
export type CrmCustomerStatus = 'potential' | 'following' | 'active' | 'lost';
export type CrmCustomerSource = 'visit' | 'phone' | 'online' | 'referral' | 'exhibition' | 'other';
export type CrmLeadStatus = 'new' | 'following' | 'converted' | 'invalid';
/**
 * 跟进 / 任务等子单据可挂靠的业务对象。
 *
 * 20261030-chenweihua：补 `campaign` —— 活动详情的「任务记录」页签要列出挂在活动下的任务，
 * 任务的 biz_type 就得能取这个值。库里该列是 varchar(32)，后端按字符串透传，无需迁移。
 *
 * 20261102-chenweihua（BP-12）：补 `contact` —— 跟进现在可以直接挂在联系人名下
 * （后端 FollowBizTypeEnum 加了 CONTACT），
 * 联系人详情页的「写跟进」写的就是这一类。
 */
export type CrmBizType = 'lead' | 'customer' | 'contact' | 'opportunity' | 'order' | 'campaign';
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
/**
 * 回款类型（20261030-chenweihua（BP-11））。
 *
 * full 全款 = 本笔回款金额 ≥ 订单总金额；partial 部分回款 = 不足订单总金额。
 */
export type CrmPaymentType = 'full' | 'partial';
/**
 * 逾期状态（20261030-chenweihua（BP-11））。
 *
 * overdue 逾期 = 该订单的回款计划里有「已过计划日且未收齐」的期次。
 */
export type CrmOverdueStatus = 'normal' | 'overdue';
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
/**
 * 祝福发送状态（BP-07）。
 *
 * 20261102-chenweihua：sent 发送成功 / failed 发送失败；
 * null 表示没有发送结果（页面显示「—」）。
 */
export type CrmCareSendStatus = 'sent' | 'failed';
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
  contact: '联系人',
  opportunity: '商机',
  order: '订单',
  campaign: '活动'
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

/**
 * 回款类型 label（20261030-chenweihua（BP-11））。
 */
export const CRM_PAYMENT_TYPE_LABEL: Record<CrmPaymentType, string> = {
  full: '全款',
  partial: '部分回款'
};

/**
 * 逾期状态 label（20261030-chenweihua（BP-11））。
 */
export const CRM_OVERDUE_STATUS_LABEL: Record<CrmOverdueStatus, string> = {
  normal: '正常',
  overdue: '逾期'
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

/**
 * 祝福发送状态文案（BP-07）。
 *
 * 20261102-chenweihua：sent / failed 与后端 BlessingSendStatusEnum 一致，
 * 也与群发任务状态里的 sent 同一套口径。
 */
export const CRM_CARE_SEND_STATUS_LABEL: Record<CrmCareSendStatus, string> = {
  sent: '发送成功',
  failed: '发送失败'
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
