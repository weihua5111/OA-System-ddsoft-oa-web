import { request } from '@/service/request';

export interface TradeListParams {
  pageNum?: number;
  pageSize?: number;
  payOrder?: string;
  orderId?: string;
  createBy?: string;
}

export interface ProductsTradingParams {
  pageNum?: number;
  pageSize?: number;
  orderId?: string;
  createBy?: string;
  productName?: string;
  versionName?: string;
}

export interface TradeRecord {
  id: string;
  payOrder: string;
  orderId: string;
  amountMoney: number;
  createBy: string;
  createById: string;
  createDate: string;
  payType: number;
  remark: string;
}

export interface ProductsTradingRecord {
  id: string;
  productName: string;
  versionName: string;
  specificationsContent: string;
  createBy: string;
  createById: string;
  orderId: string;
  title: string;
  content: string;
  files: { name: string; url: string }[];
  createDate: string;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 获取交易列表 */
export function fetchGetTradeList(params?: TradeListParams) {
  return request<PageResult<TradeRecord>>({
    url: '/trade/list',
    method: 'get',
    params
  });
}

/** 获取产品交易列表 */
export function fetchGetProductsTradingList(params?: ProductsTradingParams) {
  return request<PageResult<ProductsTradingRecord>>({
    url: '/products/trading/list',
    method: 'get',
    params
  });
}
