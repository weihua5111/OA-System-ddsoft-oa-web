import { request } from '@/service/request';

/**
 * 数据选择器 API
 * 从旧项目 trunk/src/api/dataSelectorApi.js 迁移
 * 旧代码期望 response.code == '0' 格式，返回 raw response body
 */

export const getDataSelectorByid = (orderId: string | number) => {
  return request
    .get('/admin/file_manager/ExcelDataSelector/getDataSelectorByid', { params: { orderId } })
    .then((res: any) => res.response?.data ?? res.data);
};

export const getSelectorData = ({ id, conditionList }: { id: string | number; conditionList: any[] }) => {
  return request
    .post('/admin/file_manager/ExcelDataSelector/getData', { id, conditionList })
    .then((res: any) => res.response?.data ?? res.data);
};
