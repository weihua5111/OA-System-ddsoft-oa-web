import { request } from '@/service/request';

export interface ProductItemParams {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  categoryId?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  specifications: string;
  price: number;
  status: number;
  createTime: string;
  remark: string;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 获取产品项目列表 */
export function fetchGetProductItemList(params?: ProductItemParams) {
  return request<PageResult<ProductItem>>({
    url: '/product/item/list',
    method: 'get',
    params
  });
}

/** 获取产品项目详情 */
export function fetchGetProductItemDetail(id: string) {
  return request<ProductItem>({
    url: `/product/item/${id}`,
    method: 'get'
  });
}

/** 保存产品项目 */
export function fetchSaveProductItem(data: Partial<ProductItem>) {
  return request<boolean>({
    url: '/product/item',
    method: 'post',
    data
  });
}

/** 更新产品项目 */
export function fetchUpdateProductItem(data: Partial<ProductItem>) {
  return request<boolean>({
    url: '/product/item',
    method: 'put',
    data
  });
}

/** 删除产品项目 */
export function fetchDeleteProductItem(id: string) {
  return request<boolean>({
    url: `/product/item/${id}`,
    method: 'delete'
  });
}

/** 更新产品项目状态 */
export function fetchUpdateProductItemStatus(data: { id: string; status: number }) {
  return request<boolean>({
    url: '/product/item/status',
    method: 'put',
    data
  });
}
