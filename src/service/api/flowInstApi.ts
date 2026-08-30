import { request } from '@/service/request';

/**
 * 流程实例 API
 * 从旧项目 trunk/src/api/flowInstApi.js 迁移
 * 旧代码期望 response.code == '0' 格式，因此返回 raw response body
 */

const flowInstApiDef = {
  processSubmitUrl: '/process/submit',
  processModelFormsUrl: '/model/forms',
  getReoprtValueUrl: '/admin/workFlowInst/getReportValue',
  openWorkFlowUrl: '/admin/workFlowInst/openWorkFlow',
  saveWorkFlowInstUrl: '/admin/workFlowInst/saveWorkFlowInst',
  saveWorkFlowInst,
  processSubmit,
  processModelForms,
  getReportValue,
  openWorkFlow,
  getWorkFlowInstFormValUrl: '/admin/workFlowInst/getFlowInstFormValue',
  getWorkFlowInstFormVal,
  getExcelOneCellValUrl: '/admin/fileContentReading/oneCellValue',
  getExcelOneCellVal,
  getExcelListCellValUrl: '/admin/fileContentReading/listCellValue',
  getExcelListCellVal,
  asyncInstDataToFileSystemUrl: '/admin/workFlowInst/asyncInstDataToFileSystem',
  asyncInstDataToFileSystem,
  getFlowInstFormValueListUrl: '/admin/workFlowInst/getFlowInstFormValueList',
  getFlowInstFormValueList,
  getFlowInstFileUrl: '/admin/workFlowInst/getFlowInstFile',
  getFlowInstFile
};

export default flowInstApiDef;

const flowhost = '/flowhost';

/** 提交流程 */
export function processSubmit(parameter: any) {
  return request
    .post(flowhost + flowInstApiDef.processSubmitUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取流程模型表单 */
export function processModelForms(parameter: any) {
  return request
    .get(flowhost + flowInstApiDef.processModelFormsUrl, { params: parameter })
    .then((res: any) => res.response?.data ?? res.data);
}

/**
 * 获取报表控件计算的值
 * @param parameter JSON 字符串或对象
 */
export function getReportValue(parameter: any) {
  return request
    .post(flowInstApiDef.getReoprtValueUrl, parameter, {
      headers: { 'Content-Type': 'application/json;charset=utf-8' }
    })
    .then((res: any) => res.response?.data ?? res.data);
}

/**
 * 打开流程
 * @param parameter 流程实例参数
 */
export function openWorkFlow(parameter: any) {
  return request
    .post(flowInstApiDef.openWorkFlowUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}

/**
 * 保存流程实例
 * @param parameter JSON 字符串或对象
 */
export function saveWorkFlowInst(parameter: any) {
  return request
    .post(flowInstApiDef.saveWorkFlowInstUrl, parameter, {
      headers: { 'Content-Type': 'application/json;charset=utf-8' }
    })
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取一个实例表单值 */
export function getWorkFlowInstFormVal(parameter: any) {
  return request
    .post(flowInstApiDef.getWorkFlowInstFormValUrl, parameter, {
      headers: { 'Content-Type': 'application/json;charset=utf-8' }
    })
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取一个表格单元格的值 */
export function getExcelOneCellVal(parameter: any) {
  return request
    .post(flowInstApiDef.getExcelOneCellValUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取表格区间范围列的值 */
export function getExcelListCellVal(parameter: any) {
  return request
    .post(flowInstApiDef.getExcelListCellValUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}

/** 同步流程实例数据到文件系统 */
export function asyncInstDataToFileSystem(parameter: any) {
  return request
    .post(flowInstApiDef.asyncInstDataToFileSystemUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取流程实例表单值列表 */
export function getFlowInstFormValueList(parameter: any) {
  return request
    .post(flowInstApiDef.getFlowInstFormValueListUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}

/** 获取流程实例文件 */
export function getFlowInstFile(parameter: any) {
  return request
    .post(flowInstApiDef.getFlowInstFileUrl, parameter)
    .then((res: any) => res.response?.data ?? res.data);
}
