/**
 * Excel数据选择器 API
 * 从j前端 (trunk) 迁移而来
 * @迁移日期 2026-05-28
 */
import { axios } from '@/plugins/axios';

export const excelApi = {
  saveExcelDataSelector,
  getExcelDataSelectorList,
  delExcelDataSelector,
  getExcelDataBySelector,
  getSubTableExcelData,
  exportData,
  exportFlowData,
  getFileByFileName,
  exportFlowByData,
  addFileDataSelector,
  getFileDataByOrderId,
  addFileDataSelectorLogs,
  getByUserLogs,
  getByAdminLogs,
  getSeleteExcelTable,
  getSeleteExcelData
};

export default excelApi;

// 保存数据选择器
export function saveExcelDataSelector(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/ExcelDataSelector/saveDataSelector',
    method: 'post',
    data: parameter
  });
}

// 获取所有数据选择器
export function getExcelDataSelectorList(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/ExcelDataSelector/getDataSelectorList',
    method: 'get',
    params: parameter
  });
}

// 删除数据选择器
export function delExcelDataSelector(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/ExcelDataSelector/delDataSelector',
    method: 'get',
    params: parameter
  });
}

// 获取数据选择器对应的 excel 数据
export function getExcelDataBySelector(parameter: unknown) {
  return axios({
    timeout: 500000,
    url: '/admin/file_manager/ExcelDataSelector/getExcelData',
    method: 'post',
    data: parameter
  });
}

// 获取子表单表格相关数据
export function getSubTableExcelData(parameter: unknown) {
  return axios({
    timeout: 500000,
    url: '/admin/fileContentReading/getSubTableExcelData',
    method: 'post',
    data: parameter
  });
}

// 导出数据
export function exportData(data: unknown) {
  return axios({
    url: '/admin/file_manager/ExcelDataSelector/excelExport',
    method: 'post',
    responseType: 'blob',
    data
  });
}

// 流程数据导出
export function exportFlowData(data: unknown) {
  return axios({
    timeout: 500000,
    url: '/admin/workFlowInst/exportFlowData',
    method: 'post',
    data
  });
}

// 流程数据个人导出
export function exportFlowByData(data: unknown) {
  return axios({
    timeout: 500000,
    url: '/admin/workFlowInst/exportFlowDataBy',
    method: 'post',
    data
  });
}

export function getFileByFileName(data: unknown) {
  return axios({
    url: '/admin/workFlowInst/getFileByFileName',
    method: 'post',
    responseType: 'blob',
    params: data
  });
}

// 新增、修改 查询数据选择器配置
export function addFileDataSelector(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/haoFileDataSelectorSettings/add',
    method: 'post',
    data: parameter
  });
}

// 通过数据选择器ID 获取配置
export function getFileDataByOrderId(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/haoFileDataSelectorSettings/getByOrderId',
    method: 'get',
    params: parameter
  });
}

// 新增查询日志
export function addFileDataSelectorLogs(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/haoFileDataSelectorLogs/add',
    method: 'post',
    data: parameter
  });
}

// 根据数据选择器ID 查询个人日志
export function getByUserLogs(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/haoFileDataSelectorLogs/getByUser',
    method: 'get',
    params: parameter
  });
}

// 根据数据选择器ID 管理员查询日志
export function getByAdminLogs(parameter: unknown) {
  return axios({
    url: '/admin/file_manager/haoFileDataSelectorLogs/getByAdmin',
    method: 'get',
    params: parameter
  });
}

// 根据数据选择器ID 获取查询的条件
export function getSeleteExcelTable(parameter: unknown) {
  return axios({
    timeout: 500000,
    url: '/admin/file_manager/ExcelDataSelector/getSeleteExcelTable',
    method: 'post',
    data: parameter
  });
}

// 根据数据选择器ID 获取查询的条件
export function getSeleteExcelData(parameter: unknown) {
  return axios({
    timeout: 500000,
    url: '/admin/file_manager/ExcelDataSelector/getSeleteExcelData',
    method: 'post',
    data: parameter
  });
}
