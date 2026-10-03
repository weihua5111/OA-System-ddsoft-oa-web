/**
 * 商品管理类型定义
 * FlowEngine 社区 OA 模块 - 商品管理
 * 基于前端 product.js + price.js API 设计
 * 生成时间：2026-04-02
 */

/** 商品列表项 */
export interface ProductItem {
  id?: string;
  productName?: string;
  version?: string;
  url?: string;
  des?: string;
  createBy?: string;
  companyName?: string;
  createDate?: string;
  updateTime?: string;
}

/** 商品详情 */
export interface ProductDetail extends ProductItem {
  productVersions?: ProductVersion[];
  introImages?: string[];
  introUrl?: string;
  customerServiceId?: string;
  menuClassifyId?: string;
  description?: string;
  versionDifferences?: string;
  buttons?: ProductButton[];
}

/** 商品版本 */
export interface ProductVersion {
  id?: string;
  productId?: string;
  versionName?: string;
  versionPrice?: number;
  versionContent?: string;
  versionIntro?: string;
}

/** 商品按钮配置 */
export interface ProductButton {
  id?: string;
  name?: string;
  type?: string;
  url?: string;
}

/** 商品查询参数 */
export interface ProductQuery {
  pageNum?: number;
  pageSize?: number;
  productName?: string;
}

/** 商品保存参数 */
export interface ProductSaveParams {
  id?: string;
  productName: string;
  version?: string;
  url?: string;
  des?: string;
  introImages?: string[];
  introUrl?: string;
  description?: string;
  customerServiceId?: string;
  menuClassifyId?: string;
  versionDifferences?: string;
  buttons?: ProductButton[];
}

/** 商品列表项 */
export interface PriceItem {
  priceId?: string;
  id?: string;
  name?: string;
  productId?: string;
  selectedProductId?: string;
  selectedVersionId?: string;
  selectedVersionName?: string;
  productName?: string;
  createBy?: string;
  createDate?: string;
  state?: number; // 0=上线, 1=下线
  versionName?: string;
  versionId?: string;
  specifications?: string;
  specificationsContent?: string;
  selectedVersionPrice?: number;
}

/** 商品详情 */
export interface PriceDetail extends PriceItem {
  userCoefficient?: UserPriceLevel[];
  params?: ProductSpec[];
  copywriting?: ProductCopywriting;
  refundDays?: number;
  paymentNotificationEmail?: string;
  coverImage?: string;
  previewImages?: string[];
}

/** 用户价格级别 */
export interface UserPriceLevel {
  userStarLevel?: string;
  userLevelPrice?: number;
}

/** 商品规格参数 */
export interface ProductSpec {
  paramName?: string;
  paramImage?: string;
  paramUnit?: string;
  paramPrice?: number;
}

/** 商品文案 */
export interface ProductCopywriting {
  title?: string;
  content?: string;
  images?: string[];
}

/** 商品查询参数 */
export interface PriceQuery {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  productName?: string;
  createBy?: string;
  state?: number;
}

/** 商品保存参数 */
export interface PriceSaveParams {
  priceId?: string;
  name: string;
  selectedProductId: string;
  selectedVersionId: string;
  userCoefficient?: UserPriceLevel[];
  shoppingCart?: boolean;
  buyNow?: boolean;
  independentImage?: boolean;
  refundDays?: number;
  paymentNotificationEmail?: string;
  params?: ProductSpec[];
  copywriting?: ProductCopywriting;
}

/** 订单状态枚举 */
export const ORDER_STATE = {
  PENDING: 0, // 待支付
  PAID: 1, // 已支付
  REFUNDED: 3 // 已退款
} as const;

/** 订单项 */
export interface OrderItem {
  orderId?: string;
  priceId?: string;
  priceName?: string;
  productName?: string;
  versionName?: string;
  specificationsContent?: string;
  number?: number;
  createById?: string;
  createBy?: string;
  createDate?: string;
  amountMoney?: number;
  remark?: string;
  state?: number;
  payType?: number; // 0=微信, 1=支付宝, 2=线下支付
  colourType?: number;
  isorderUser?: boolean;
  isoPerateUser?: boolean;
  iswriteoffUser?: boolean;
  writeoffButton?: boolean;
  fanWriteoffButton?: boolean;
  payButton?: boolean;
  okRefundButton?: boolean;
  isrequestRefundButton?: boolean;
  delSign?: number;
  oaProductOrderWriteOff?: WriteOffItem[];
  oaProductOrderRefund?: RefundItem[];
}

/** 核销项 */
export interface WriteOffItem {
  id?: string;
  orderId?: string;
  illustrate?: string;
  type?: number; // 1=核销, 2=驳回
  filePath?: string;
  createBy?: string;
  createDate?: string;
}

/** 退款项 */
export interface RefundItem {
  id?: string;
  orderId?: string;
  illustrate?: string;
  type?: number; // 1=退款说明, 2=退款内容,
  filePath?: string;
  createBy?: string;
  createDate?: string;
}

/** 订单查询参数 */
export interface OrderQuery {
  pageNum?: number;
  pageSize?: number;
  state?: number;
  orderId?: string;
  priceName?: string;
  versionName?: string;
  startTime?: string;
  endTime?: string;
  createBy?: string;
  delSign?: number;
}

/** 订单统计 */
export interface OrderStatistics {
  total?: number;
  pendingPay?: number;
  paid?: number;
  shipped?: number;
  completed?: number;
  cancelled?: number;
  allCount?: number;
}

/** 合并结算参数 */
export interface SettlementParams {
  orderIds: string;
  payType: number;
}

/** 支付结果 */
export interface PayResult {
  orderId?: string;
  amountMoney?: number;
  codeUrl?: string;
  payUrl?: string;
  bank?: string;
  accountName?: string;
  accountNumber?: string;
  mailbox?: string;
}

/** 价格修改日志 */
export interface PriceLogItem {
  id?: string;
  orderId?: string;
  modifyBy?: string;
  originalPrice?: number;
  modifiedPrice?: number;
  reason?: string;
  filePath?: string;
  createDate?: string;
}

/** 交易流水项 */
export interface TradeItem {
  payOrder?: string;
  orderId?: string;
  amountMoney?: number;
  createBy?: string;
  createDate?: string;
  payType?: number;
  remark?: string;
}

/** 商品统计 */
export interface ProductStatistics {
  total?: number;
  onShelf?: number;
  offShelf?: number;
}

/** 商品分类 */
export interface ProductCategory {
  id?: string;
  name?: string;
  parentId?: string;
  sort?: number;
  status?: number;
  remark?: string;
  createTime?: string;
  updateTime?: string;
  children?: ProductCategory[];
}

/** 商品分类查询参数 */
export interface ProductCategoryQuery {
  name?: string;
  parentId?: string;
  status?: number;
}

/** 商品分类保存参数 */
export interface ProductCategorySaveParams {
  id?: string;
  name: string;
  parentId?: string;
  sort?: number;
  status?: number;
  remark?: string;
}

/**
 * ========== 商品项（ProductItem）类型定义==========
 */

/** 商品项列表 */
export interface ProductItem {
  id?: string;
  name?: string;
  categoryId?: string;
  categoryName?: string;
  productId?: string;
  productName?: string;
  specifications?: string;
  price?: number;
  originalPrice?: number;
  unit?: string;
  stock?: number;
  soldCount?: number;
  remark?: string;
  sort?: number;
  status?: number;
  createTime?: string;
  createBy?: string;
  updateTime?: string;
  updateBy?: string;
}

/** 商品项查询参数 */
export interface ProductItemQuery {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  categoryId?: string;
  productId?: string;
  status?: number;
}

/** 商品项保存参数 */
export interface ProductItemSaveParams {
  id?: string;
  name: string;
  categoryId?: string;
  productId?: string;
  specifications?: string;
  price?: number;
  originalPrice?: number;
  unit?: string;
  stock?: number;
  remark?: string;
  sort?: number;
  status?: number;
}
