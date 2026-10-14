import { request } from '@/service/request';

const formDesignApiDef = {
  formDesignPageUrl: '/admin/formDesign/findFormPage',
  formDesignListUrl: '/admin/formDesign/findFormList',
  // 20261014-chenweihua-当前登录用户是否为管理员（表单可见范围：管理员全部 / 其他仅本人创建）
  formDesignIsAdminUrl: '/admin/formDesign/isAdmin',
  getFormDesignInofUrl: '/admin/formDesign/getFormInfo',
  deleteFormDesignUrl: '/admin/formDesign/formDelete',
  getFormContentUrl: '/admin/formDesign/getFormContent',
  getFormContentByFormIdUrl: '/admin/formDesign/getFormContentByFormId',
  saveFormDesignInfoUrl: '/admin/formDesign/formSave',
  saveFormContentInfoUrl: '/admin/formDesign/formContentSave',
  formContentViewUrl: '/admin/formDesign/formContentView',
  formFieldsUrl: '/admin/formDesign/getFormFields',
  formVersionHistory: '/admin/formDesign/versionHistory',
  // 20260629-陈伟华-新增：直接走这个接口（不再需要 /versionHistory 的全字段返回）
  formVersionList: '/admin/formDesign/getFormVersionList',
  formTypeDictUrl: '/admin/api/dict/getSubclassListValue'
};

export default formDesignApiDef;

export function getFormDetails(params?: any) {
  return request({ url: formDesignApiDef.getFormDesignInofUrl, method: 'get', params });
}

export function getFormTypeList(params?: any) {
  return request({ url: formDesignApiDef.formTypeDictUrl, method: 'get', params });
}

export function getFormDesignPage(params?: any) {
  return request({ url: formDesignApiDef.formDesignPageUrl, method: 'post', data: params });
}

/**
 * 20261014-chenweihua-判断当前登录用户是否为管理员。
 *
 * 由后端依据登录身份返回（不依赖前端角色判断），
 * 表单选择器据此提示「可绑定全部表单」还是「仅可绑定本人创建的表单」。
 * 真正的可见范围过滤在后端完成，本接口只用于展示层适配。
 */
export function getFormDesignIsAdmin() {
  return request({ url: formDesignApiDef.formDesignIsAdminUrl, method: 'get' });
}

export function getVersionHistory(parameter?: any) {
  return request({ url: formDesignApiDef.formVersionHistory, method: 'get', params: parameter });
}

/**
 * 20260629-陈伟华-获取指定表单的全部版本号列表（["5","4","3","2","1"]，倒序）
 * 后端从 form_design_content 表查，比 /versionHistory 轻量（不返回内容字段）。
 */
export function getFormVersionList(parameter?: any) {
  return request({ url: formDesignApiDef.formVersionList, method: 'get', params: parameter });
}

export function getFormDesignList(parameter?: any) {
  return request({ url: formDesignApiDef.formDesignListUrl, method: 'get', params: parameter });
}

export function deleteFormDesign(parameter?: any) {
  return request({ url: formDesignApiDef.deleteFormDesignUrl, method: 'delete', params: parameter });
}

export function getFormContent(parameter?: any) {
  return request({ url: formDesignApiDef.getFormContentUrl, method: 'get', params: parameter });
}

export function formContentView(parameter?: any) {
  return request({ url: formDesignApiDef.formContentViewUrl, method: 'get', params: parameter });
}

export function saveFormDesignInfo(parameter?: any) {
  return request({ url: formDesignApiDef.saveFormDesignInfoUrl, method: 'post', data: parameter });
}

export function saveFormContentInfo(parameter?: any) {
  return request({ url: formDesignApiDef.saveFormContentInfoUrl, method: 'post', data: parameter });
}

export function getFormFields(params?: any) {
  return request({ url: formDesignApiDef.formFieldsUrl, method: 'get', params });
}

export function getFormContentByFormId(params?: any) {
  return request({ url: formDesignApiDef.getFormContentByFormIdUrl, method: 'get', params });
}

export function getFormData(parameter?: any) {
  return request({ url: '/admin/workFlowInst/getFormData', method: 'post', data: parameter });
}

export function getFormDataBySEQID(parameter?: any) {
  return request({ url: '/admin/workFlowInst/getFormDataBySEQID', method: 'post', data: parameter });
}

export function getFormDataReport(params?: any) {
  return request({ url: '/admin/formDataReport/formDataReport', method: 'get', params });
}

export function getFormDataTrendAnalysis(params?: any) {
  return request({ url: '/admin/formDataReport/formDataTrendAnalysis', method: 'get', params });
}

export function getFormDataCompositionAnalysis(params?: any) {
  return request({ url: '/admin/formDataReport/formDataCompositionAnalysis', method: 'get', params });
}

export function getFormFormdesignChart(params?: any) {
  return request({ baseURL: '/flowhost', url: '/procate/formFormdesignChart', method: 'get', params });
}

export function getFormDataAuthority(params?: any) {
  return request({ url: '/admin/formDataReport/formDataAuthority', method: 'get', params });
}

export function addFromFollow(params?: any) {
  return request({ url: '/admin/formDataReport/toggleFormFollow', method: 'post', params });
}

export function deleteByFollow(params?: any) {
  return request({ url: '/admin/formDataReport/toggleFormFollow', method: 'post', params });
}

export function getFormExportDetails(params?: any) {
  return request({ url: '/admin/formDataReport/formDataExportDetailsButton', method: 'get', params });
}

export function getFormWarningHistory(params?: any) {
  return request({ url: '/admin/formWarningHistory/queryByPage', method: 'get', params });
}

export function getTreeDataMyInterest(params?: any) {
  return request({ url: '/admin/formDesign/group/treeDataMyInterest', method: 'get', params });
}

export function getFormDataReportList(params?: any) {
  return request({ url: '/admin/formDataReport/formDataReportList', method: 'get', params });
}

export function getFormReportListByFormId(params?: any) {
  return request({ url: '/admin/formDataReport/formDataReportListByFormId', method: 'get', params });
}

export function getFormDetailData(params?: any) {
  return request({ url: '/admin/formDataReport/formDetailData', method: 'get', params });
}

export function exportFormDetailData(params?: any) {
  return request({ url: '/admin/formDataReport/exportFormDetailData', method: 'get', params, responseType: 'blob' });
}
