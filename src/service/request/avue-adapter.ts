import { request } from '@/service/request';

/**
 * Avue CRUD 专用请求适配器
 *
 * 项目的 createFlatRequest 返回 { data, error }，
 * Avue 期望 API 函数直接返回后端数据本体。
 * 本适配器解包 { data, error }，成功返回 data，失败抛异常。
 */
export async function avueRequest(config: {
  url: string;
  method?: 'get' | 'post' | 'put' | 'delete';
  data?: any;
  params?: any;
}) {
  const { data, error } = await request({
    url: config.url,
    method: config.method || 'get',
    data: config.data,
    params: config.params
  });
  if (error) throw new Error(error.message || '请求失败');
  return data;
}

/** 列表查询 */
export async function avueList(url: string, params: any) {
  return avueRequest({ url, method: 'get', params });
}

/** 新增 */
export async function avueAdd(url: string, data: any) {
  return avueRequest({ url, method: 'post', data });
}

/** 修改 */
export async function avueUpdate(url: string, data: any) {
  return avueRequest({ url, method: 'put', data });
}

/** 删除 */
export async function avueDelete(url: string, id: string | number) {
  return avueRequest({ url: `${url}/${id}`, method: 'delete' });
}
