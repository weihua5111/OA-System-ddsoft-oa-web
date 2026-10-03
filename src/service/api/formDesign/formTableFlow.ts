import { request } from '@/service/request';

const formTableFlowApiDef = {
  getFormTableFlowDataList: '/admin/tableFlowData/findList',
  saveFormTableFlowDataUrl: '/admin/tableFlowData/save',
  getUserOperationAuthUrl: '/admin/tableFlowData/getUserOperationAuth',
  tableFlowDataUrgentUrl: '/admin/tableFlowData/urgent',
  deleteFlowDataFileUrl: '/admin/FileUploadServer/deleteFile',
  getOpinionUpdateRecordUrl: '/admin/tableFlowData/findOpinionUpdateRecord',
  getTableContentJsonUrl: '/admin/tableData/openTableForm'
};

export default formTableFlowApiDef;

export function getFormTableFlowData(parameter?: any) {
  return request({ url: formTableFlowApiDef.getFormTableFlowDataList, method: 'get', params: parameter });
}

export function saveTableFlowData(parameter?: any) {
  return request({ url: formTableFlowApiDef.saveFormTableFlowDataUrl, method: 'post', data: parameter });
}

export function getUserOperationAuth(parameter?: any) {
  return request({ url: formTableFlowApiDef.getUserOperationAuthUrl, method: 'get', params: parameter });
}

export function tableFlowDataUrgent(parameter?: any) {
  return request({ url: formTableFlowApiDef.tableFlowDataUrgentUrl, method: 'post', params: parameter });
}

export function deleteFlowDataFile(parameter?: any) {
  return request({ url: formTableFlowApiDef.deleteFlowDataFileUrl, method: 'get', params: parameter });
}

export function getOpinionUpdateRecord(parameter?: any) {
  return request({ url: formTableFlowApiDef.getOpinionUpdateRecordUrl, method: 'get', params: parameter });
}

export function getTableContentJson(parameter?: any) {
  return request({ url: formTableFlowApiDef.getTableContentJsonUrl, method: 'get', params: parameter });
}
