import { request } from '@/service/request';

/**
 * 表格流程数据 API
 * 从旧项目 trunk/src/api/formTableFlow.js 迁移
 * 旧代码期望 response.code == '0' 格式，返回 raw response body
 */

const formTableFlowApiDef = {
  getFormTableFlowDataList: '/admin/tableFlowData/findList',
  saveFormTableFlowDataUrl: '/admin/tableFlowData/save',
  getUserOperationAuthUrl: '/admin/tableFlowData/getUserOperationAuth',
  tableFlowDataUrgentUrl: '/admin/tableFlowData/urgent',
  deleteFlowDataFileUrl: '/admin/FileUploadServer/deleteFile',
  getOpinionUpdateRecordUrl: '/admin/tableFlowData/findOpinionUpdateRecord',
  getTableContentJsonUrl: '/admin/tableData/openTableForm',
  getFormTableFlowData,
  saveTableFlowData,
  getUserOperationAuth,
  tableFlowDataUrgent,
  deleteFlowDataFile,
  getOpinionUpdateRecord,
  getTableContentJson
};

export default formTableFlowApiDef;

/** 加载表格流程数据列表 */
export function getFormTableFlowData(parameter: any) {
  return request
    .get(formTableFlowApiDef.getFormTableFlowDataList, { params: parameter })
    .then((res: any) => res.response?.data ?? res.data);
}

/** 保存表格流程数据 */
export function saveTableFlowData(parameter: any) {
  return request
    .post(formTableFlowApiDef.saveFormTableFlowDataUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取用户操作权限 */
export function getUserOperationAuth(parameter: any) {
  return request
    .get(formTableFlowApiDef.getUserOperationAuthUrl, { params: parameter })
    .then((res: any) => res.response?.data ?? res.data);
}

/** 催办 */
export function tableFlowDataUrgent(parameter: any) {
  return request
    .post(formTableFlowApiDef.tableFlowDataUrgentUrl, null, { params: parameter })
    .then((res: any) => res.response?.data ?? res.data);
}

/** 删除附件 */
export function deleteFlowDataFile(parameter: any) {
  return request
    .get(formTableFlowApiDef.deleteFlowDataFileUrl, { params: parameter })
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取处理意见修改记录 */
export function getOpinionUpdateRecord(parameter: any) {
  return request
    .get(formTableFlowApiDef.getOpinionUpdateRecordUrl, { params: parameter })
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取表格内容 */
export function getTableContentJson(parameter: any) {
  return request
    .get(formTableFlowApiDef.getTableContentJsonUrl, { params: parameter })
    .then((res: any) => res.response?.data ?? res.data);
}
