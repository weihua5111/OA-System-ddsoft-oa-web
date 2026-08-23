/**
 * 商品管理 API 服务
 * FlowEngine 社区 OA 模块 - 商品管理
 * 基于前端 product.js + price.js API 设计
 * 生成时间: 2026-04-20
 */
import { request } from '@/service/request';
import type {
  ProductItem,
  ProductDetail,
  ProductQuery,
  ProductSaveParams,
  ProductStatistics,
  ProductCategory,
  ProductCategoryQuery,
  ProductCategorySaveParams,
  PriceItem,
  PriceDetail,
  PriceQuery,
  PriceSaveParams,
  OrderItem,
  OrderQuery,
  OrderStatistics,
  SettlementParams,
  PayResult,
  PriceLogItem,
  TradeItem,
  ProductItemQuery,
  ProductItemSaveParams,
} from '@/types/api/product';

/**
 * ========== 商品（Product）API ==========
 */

/**
 * 商品管理 API
 * 对应后端: market/product
 */
export function fetchProductList(params?: ProductQuery) {
  return request<{ data: ProductItem[]; totalCount: number }>({
    url: '/market/product/list',
    method: 'get',
    params
  });
}

/**
 * 获取商品详情
 */
export function fetchProductDetail(id: string) {
  return request<ProductDetail>({
    url: `/market/product/${id}`,
    method: 'get'
  });
}

/**
 * 保存商品（新增或更新）
 */
export function saveProduct(data: ProductSaveParams) {
  return request<string>({
    url: '/market/product',
    method: 'post',
    data
  });
}

/**
 * 删除商品
 */
export function deleteProduct(id: string) {
  return request<void>({
    url: `/market/product/${id}`,
    method: 'delete'
  });
}

/**
 * 复制商品
 */
export function copyProduct(id: string) {
  return request<void>({
    url: `/market/product/${id}/copy`,
    method: 'post'
  });
}

/**
 * 获取商品统计
 * 对应后端: /market/product/statistics
 */
export function fetchProductStatistics() {
  return request<ProductStatistics>({
    url: '/market/product/statistics',
    method: 'get'
  });
}

/**
 * ========== 商品价格（Price）API ==========
 */

/**
 * 获取商品列表
 */
export function fetchPriceList(params?: PriceQuery) {
  return request<{ data: PriceItem[]; totalCount: number }>({
    url: '/market/product/price/list',
    method: 'get',
    params
  });
}

/**
 * 获取商品详情
 */
export function fetchPriceDetail(priceId: string) {
  return request<PriceDetail>({
    url: `/market/product/price/${priceId}`,
    method: 'get'
  });
}

/**
 * 保存商品（新增或更新）
 */
export function savePrice(data: PriceSaveParams) {
  return request<string>({
    url: '/market/product/price',
    method: 'post',
    data
  });
}

/**
 * 删除商品
 */
export function deletePrice(priceId: string) {
  return request<void>({
    url: `/market/product/price/${priceId}`,
    method: 'delete'
  });
}

/**
 * 复制商品
 */
export function copyPrice(priceId: string) {
  return request<void>({
    url: `/market/product/price/${priceId}/copy`,
    method: 'post'
  });
}

/**
 * 上下架商品
 */
export function updatePriceState(priceId: string, state: number) {
  return request<void>({
    url: `/market/product/price/${priceId}/status`,
    method: 'put',
    params: { status: state }
  });
}

/**
 * ========== 商品项（ProductItem）API ==========
 * 对应后端: /market/product/item
 */

/**
 * 获取商品项列表
 */
export function fetchGetProductItemList(params?: ProductItemQuery) {
  return request<{ records: any[]; total: number }>({
    url: '/market/product/item/list',
    method: 'get',
    params
  });
}

/**
 * 获取商品项详情
 */
export function fetchGetProductItemDetail(id: string) {
  return request<any>({
    url: `/market/product/item/${id}`,
    method: 'get'
  });
}

/**
 * 保存商品项（新增）
 */
export function fetchSaveProductItem(data: ProductItemSaveParams) {
  return request<string>({
    url: '/market/product/item',
    method: 'post',
    data
  });
}

/**
 * 更新商品项
 */
export function fetchUpdateProductItem(data: ProductItemSaveParams & { id: string }) {
  return request<void>({
    url: `/market/product/item/${data.id}`,
    method: 'put',
    data
  });
}

/**
 * 删除商品项
 */
export function fetchDeleteProductItem(id: string) {
  return request<void>({
    url: `/market/product/item/${id}`,
    method: 'delete'
  });
}

/**
 * 更新商品项状态
 */
export function fetchUpdateProductItemStatus(data: { id: string; status: number }) {
  return request<void>({
    url: `/market/product/item/${data.id}/status`,
    method: 'put',
    params: { status: data.status }
  });
}

/**
 * ========== 订单（Order）API ==========
 */

/**
 * 获取订单列表
 */
export function fetchOrderList(params?: OrderQuery) {
  return request<{ data: OrderItem[]; totalCount: number; allCount?: number }>({
    url: '/community/oa/order/list',
    method: 'post',
    data: params
  });
}

/**
 * 获取订单统计
 */
export function fetchOrderStatistics(state?: number) {
  return request<OrderStatistics>({
    url: '/market/product/order/statistics',
    method: 'get',
    params: { state }
  });
}

/**
 * 删除订单
 */
export function deleteOrder(orderId: string) {
  return request<void>({
    url: `/market/product/order/${orderId}`,
    method: 'delete'
  });
}

/**
 * ========== 购物车 & 支付 API ==========
 */

/**
 * 加入购物车 / 修改数量备注
 */
export function addToCart(data: {
  orderId?: string;
  priceId?: string;
  specifications?: string;
  number?: number;
  remark?: string;
}) {
  return request<void>({
    url: '/market/product/cart',
    method: 'post',
    data
  });
}

/**
 * 合并结算（生成支付）
 */
export function settlementPay(params: SettlementParams) {
  return request<PayResult>({
    url: '/market/product/order/settlement',
    method: 'post',
    data: params
  });
}

/**
 * 订单支付（单个）
 */
export function payOrder(orderId: string, payType: number) {
  return request<PayResult>({
    url: '/market/product/order/pay',
    method: 'post',
    params: { orderId, payType }
  });
}

/**
 * 核销 / 驳回核销
 */
export function writeOffOrder(data: {
  orderId: string;
  illustrate: string;
  type: number;
  filePath?: string;
}) {
  return request<void>({
    url: '/market/product/order/writeoff',
    method: 'post',
    data
  });
}

/**
 * 申请退款
 */
export function refundOrder(data: {
  orderId: string;
  illustrate: string;
  filePath?: string;
}) {
  return request<void>({
    url: '/market/product/order/refund',
    method: 'post',
    data
  });
}

/**
 * 同意退款
 */
export function approveRefund(data: {
  orderId: string;
  illustrate: string;
  filePath?: string;
}) {
  return request<void>({
    url: '/market/product/order/approve-refund',
    method: 'post',
    data
  });
}

/**
 * 修改订单价格
 */
export function updateOrderPrice(data: {
  orderId: string;
  amountMoney: number;
  illustrate: string;
  filePath?: string;
}) {
  return request<void>({
    url: '/market/product/order/price',
    method: 'put',
    data
  });
}

/**
 * ========== 交易流水 & 价格日志 API ==========
 */

/**
 * 获取价格修改日志
 */
export function fetchPriceLog(orderId: string) {
  return request<PriceLogItem[]>({
    url: '/market/product/order/price-log',
    method: 'get',
    params: { orderId }
  });
}

/**
 * 获取交易流水列表
 */
export function fetchTradeList(params?: {
  pageNum?: number;
  pageSize?: number;
  payOrder?: string;
  orderId?: string;
  createBy?: string;
}) {
  return request<{ data: TradeItem[]; totalCount: number }>({
    url: '/market/product/order/trade-list',
    method: 'get',
    params
  });
}

/**
 * 获取购买成功记录
 */
export function fetchPurchaseRecords(params?: {
  pageNum?: number;
  pageSize?: number;
  productId?: string;
  orderId?: string;
}) {
  return request<{ data: TradeItem[]; totalCount: number }>({
    url: '/market/product/order/purchase-records',
    method: 'get',
    params
  });
}

/**
 * ========== 商品分类（Product Category）API ==========
 */

/**
 * 获取商品分类树形列表
 */
export function fetchProductCategoryTree() {
  return request<ProductCategory[]>({
    url: '/market/product/category/tree',
    method: 'get'
  });
}

/**
 * 获取商品分类列表
 */
export function fetchProductCategoryList(params?: ProductCategoryQuery) {
  return request<{ data: ProductCategory[]; totalCount: number }>({
    url: '/market/product/category/list',
    method: 'get',
    params
  });
}

/**
 * 获取商品分类详情
 */
export function fetchProductCategoryDetail(id: string) {
  return request<ProductCategory>({
    url: `/market/product/category/${id}`,
    method: 'get'
  });
}

/**
 * 保存商品分类
 */
export function saveProductCategory(data: ProductCategorySaveParams) {
  return request<string>({
    url: '/market/product/category',
    method: 'post',
    data
  });
}

/**
 * 更新商品分类
 */
export function updateProductCategory(data: ProductCategorySaveParams & { id: string }) {
  return request<void>({
    url: '/market/product/category',
    method: 'put',
    data
  });
}

/**
 * 删除商品分类
 */
export function deleteProductCategory(id: string) {
  return request<void>({
    url: `/market/product/category/${id}`,
    method: 'delete'
  });
}
