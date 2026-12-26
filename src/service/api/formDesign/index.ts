/**
 * 表单设计 API - TypeScript版本
 *
 * 从j前端迁移并适配到新前端(ruoyi-plus-soybean-master)
 * API接口保持原有路径，后端对接 admin/formDesign/*
 *
 * @迁移日期 2026-05-28
 * @适配说明 从axios迁移到新前端的request封装
 */

import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';
import type { PageResult } from '@/service/api/types';

/**
 * 表单设计查询参数
 */
export interface FormDesignQuery {
  pageNo?: number;
  pageSize?: number;
  formName?: string;
  description?: string;
  formGroup?: string;
}

/**
 * 表单设计 VO
 */
export interface FormDesignVo {
  id?: string;
  formId?: string | number;
  formNo?: number;
  formName?: string;
  name?: string;
  formCode?: string;
  code?: string;
  formGroup?: string;
  formGroupName?: string;
  formVersion?: number | string;
  version?: number | string;
  description?: string;
  updateTime?: string;
  createTime?: string;
  createUserName?: string;
  // 市场相关字段
  marketGroup?: string;
  pricing?: string;
  pricingTime?: string;
  industry?: string;
  type?: string;
  cover?: string;
  preview?: string;
  introduce?: string;
  shelvesMarket?: string;
  recommend?: string;
  boutique?: string;
  selected?: string;
  useMost?: string;
  justIn?: string;
  canTry?: string;
  onlinFromDisplayArea?: string;
  onlinFromUpdateArea?: string;
  onlinFromFixedColumnWidth?: string;
}

/**
 * 表单设计分页结果
 */
export type FormDesignPageResult = PageResult<FormDesignVo>;

/**
 * 获取表单列表（分页）
 * @param params 查询参数
 */
export function getFormDesignPage(params: FormDesignQuery): Promise<FlatResponseData<unknown,FormDesignPageResult>> {
  return request.post('/admin/formDesign/findFormPage', params);
}

/**
 * 获取表单列表
 * @param params 查询参数
 */
export function getFormDesignList(params?: FormDesignQuery): Promise<FlatResponseData<unknown,FormDesignVo[]>> {
  return request.get('/admin/formDesign/findFormList', { params });
}

/**
 * 获取表单详情
 * @param params 表单ID
 */
export function getFormDesignInfo(params: { formId: string | number }): Promise<FlatResponseData<unknown,FormDesignVo>> {
  return request.get('/admin/formDesign/getFormInfo', { params });
}

/**
 * 删除表单
 * @param params 表单ID
 */
export function deleteFormDesign(params: { formId: string | number }): Promise<FlatResponseData<unknown,void>> {
  return request.delete('/admin/formDesign/formDelete', { params });
}

/**
 * 获取表单内容
 * @param params 表单ID
 */
export function getFormContent(params: { formId: string | number }): Promise<FlatResponseData<unknown,string>> {
  return request.get('/admin/formDesign/getFormContent', { params });
}

/**
 * 根据表单ID获取表单内容
 * @param params 表单ID
 */
export function getFormContentByFormId(params: { formId: string | number }): Promise<FlatResponseData<unknown,string>> {
  return request.get('/admin/formDesign/getFormContentByFormId', { params });
}

/**
 * 保存表单信息
 * @param data 表单数据
 */
export function saveFormDesignInfo(data: Partial<FormDesignVo>): Promise<FlatResponseData<unknown,string | number>> {
  return request.post('/admin/formDesign/formSave', data);
}

/**
 * 保存表单内容（设计器保存流专用）
 *
 *  20261013-chenweihua：本函数是 `dataForm.vue` 保存流唯一的数据通道，
 *    替换了原先的裸 axios + 硬编码 `/dev-api`（违反《规范》§4.4）。
 *
 * <p><b>为什么不用 `saveFormContentInfo`（上面那个）</b>：
 * 它靠 URL 参数 {@code __rawResponse=1} 让 transform 返回完整 R 对象，
 * 但 transform 里根本没有读这个参数的实现（`grep -rn rawResponse src/` 只命中它自己的注释与调用）。
 * 实际返回的是 `transform` 的 inner data 分支结果，即 `{ version: "1" }` ——
 * 没有 `code` 字段，其调用方 `contentRes.code === 200` 恒为 false。
 * 那是个潜在缺陷（当前调用方 `FormDesignerToolbar.vue` 未被任何页面挂载，属死代码）。
 * 既然要接，就不接一个契约不成立的东西。</p>
 *
 * <p><b>因此这里直接按 transform 的真实行为编码</b>：
 * 该接口响应为 {@code {code, msg, data:{version}}}，
 * 走 transform 的「否则返回 inner data」分支 ⇒ 返回值就是 {@code {version}}。
 * 用「取到了 version」判成功，失败会走 axios reject 抛异常 —— 无需再判 code。</p>
 *
 * <p><b> repeatSubmit 必须显式关闭</b>：设计器有 900ms 防抖自动保存，
 * 而 `handleRepeatSubmit` 的窗口是 <5s 且比对 url+data 完全相同。
 * 不关掉它，「反复微调表单 → 自动保存」会被自己的拦截器静默吞掉，
 * 表现为「界面显示已保存、后端内容却是旧的」。这类问题只在用户
 * 连续编辑时出现，单次点击保存测不出来。
 * 判据：该接口后端没标 {@code @RepeatSubmit}，本就可重复调用。</p>
 *
 * <p><b>数字归一</b>：全局 Jackson 把数字序列化成字符串，
 * 实测返回 {@code {version:"1"}}。TS 声明 {@code number} 零运行时转换，
 * 这里统一 `toNumber`，避免 `currentVersion.value = "1"` 后
 * 下次比较 `1 === "1"` 恒 false 而反复存成新版本。</p>
 */
export function saveFormContent(data: {
  formId: string | number;
  formVersion: number;
  formContent: string;
}): Promise<{ version: number | null }> {
  return request
    .post(
      '/admin/formDesign/formContentSave',
      data,
      // 必须走 headers：`handleRepeatSubmit` 读的是 `config.headers.repeatSubmit`，
      //    而 `CustomAxiosRequestConfig` 里根本没有 repeatSubmit 字段
      //    （只有 skipGlobalError / retriedAfterRefresh），写在外层 TS 会直接报错。
      { headers: { repeatSubmit: false } }
    )
    .then((res: any) => {
      // transform 已解包一层 ⇒ res 就是 data（{version}）。
      // 兼容两种形态：万一后端改为返回完整 R，这里也不会崩。
      const inner = res?.data?.version !== undefined ? res.data : res;
      const rawVersion = inner?.version;
      if (rawVersion === null || rawVersion === undefined || rawVersion === '') {
        return { version: null };
      }
      const n = Number(rawVersion);
      return { version: Number.isNaN(n) ? null : n };
    });
}

/**
 * 查看表单内容
 * @param params 表单ID
 */
export function formContentView(params: { formId: string | number }): Promise<FlatResponseData<unknown,string>> {
  return request.get('/admin/formDesign/formContentView', { params });
}

/**
 * 获取表单字段
 * @param params 表单ID
 */
export function getFormFields(params: { formId: string | number }): Promise<FlatResponseData<unknown,any[]>> {
  return request.get('/admin/formDesign/getFormFields', { params });
}

/**
 * 获取表单版本历史
 * @param params 表单ID
 */
export function getVersionHistory(params: { formId: string | number }): Promise<FlatResponseData<unknown,any[]>> {
  return request.get('/admin/formDesign/versionHistory', { params });
}

/**
 * 获取表单类型字典
 * @param params 字典值
 */
export function getFormTypeList(params: { value: string }): Promise<FlatResponseData<unknown,any[]>> {
  return request.get('/admin/api/dict/getSubclassListValue', { params });
}

/**
 * 获取表单设计分页列表（兼容 fetchGetFormDesignPage 调用）
 * 调用旧版后端：POST /admin/formDesign/findFormPage
 *
 * 注意：旧版响应结构是 { records, total, pageNo, pageSize }，调用方通常期望
 * 直接拿到表单数组。这里同时返回兼容包装，业务方可按 res.data 拿到原始
 * 分页对象，或者通过 res.records 拿到数组。
 */
export async function fetchGetFormDesignPage(params: any): Promise<FlatResponseData<unknown,any>> {
  const res = await getFormDesignPage(params as any);
  const data: any = (res as any).data;
  // 旧版分页：把 records 提到顶层，保持调用方 res.data === 数组 的预期
  if (data && Array.isArray(data.records)) {
    (res as any).records = data.records;
    (res as any).data = data.records;
    (res as any).total = data.total;
  }
  return res;
}

/**
 * 获取字典数据列表（兼容 fetchGetSubclassListValue 调用）
 * 调用旧版后端：GET /admin/api/dict/getSubclassListValue
 */
export function fetchGetSubclassListValue(params: any): Promise<FlatResponseData<unknown,any[]>> {
  return getFormTypeList(params);
}

/**
 * 获取表单数据（工作流实例）
 * @param data 查询参数
 */
export function getFormData(data: any): Promise<FlatResponseData<unknown,any>> {
  return request.post('/admin/workFlowInst/getFormData', data);
}

/**
 * 获取表单数据详情
 * @param data 查询参数
 */
export function getFormDataBySEQID(data: any): Promise<FlatResponseData<unknown,any>> {
  return request.post('/admin/workFlowInst/getFormDataBySEQID', data);
}

/**
 * 获取表单数据报表
 * @param params 表单ID
 */
export function getFormDataReport(params: { formId: string | number }): Promise<FlatResponseData<unknown,any>> {
  return request.get('/admin/formDesign/formDataReport', { params });
}

/**
 * 获取表单数据趋势分析
 * @param params 表单ID
 */
export function getFormDataTrendAnalysis(params: { formId: string | number }): Promise<FlatResponseData<unknown,any>> {
  return request.get('/admin/formDesign/formDataTrendAnalysis', { params });
}

/**
 * 获取表单数据组成分析
 * @param params 表单ID
 */
export function getFormDataCompositionAnalysis(params: { formId: string | number }): Promise<FlatResponseData<unknown,any>> {
  return request.get('/admin/formDesign/formDataCompositionAnalysis', { params });
}

/**
 * 获取表单设计图表数据
 * @param params 查询参数
 */
export function getFormFormdesignChart(params: any): Promise<FlatResponseData<unknown,any>> {
  return request.get('/procate/formFormdesignChart', { params, baseURL: '/flowhost' });
}

/**
 * 获取表单数据权限
 * @param params 表单ID
 */
export function getFormDataAuthority(params: { formId: string | number }): Promise<FlatResponseData<unknown,boolean>> {
  return request.get('/admin/formDesign/formDataAuthority', { params });
}

/**
 * 关注表单
 * @param params 表单ID
 */
export function addFromFollow(params: { formId: string | number }): Promise<FlatResponseData<unknown,void>> {
  return request.get('/admin/fromFollowWithInterest/add', { params });
}

/**
 * 取消关注表单
 * @param params 表单ID
 */
export function deleteByFollow(params: { formId: string | number }): Promise<FlatResponseData<unknown,void>> {
  return request.get('/admin/fromFollowWithInterest/deleteByFromId', { params });
}

/**
 * 获取表单导出明细按钮权限
 * @param params 表单ID
 */
export function getFormExportDetails(params: { formId: string | number }): Promise<FlatResponseData<unknown,boolean>> {
  return request.get('/admin/formDesign/formDataExportDetailsButton', { params });
}

/**
 * 获取预警历史
 * @param params 分页参数
 */
export function getFormWarningHistory(params: any): Promise<FlatResponseData<unknown,any>> {
  return request.get('/admin/formWarningHistory/queryByPage', { params });
}

/**
 * 获取我关注的表单分组树
 */
export function getTreeDataMyInterest(): Promise<FlatResponseData<unknown,any[]>> {
  return request.get('/admin/formDesign/group/treeDataMyInterest');
}

/**
 * 获取指标数据列表
 * @param params 表单ID
 */
export function getFormDataReportList(params: { formId: string | number }): Promise<FlatResponseData<unknown,any[]>> {
  return request.get('/admin/formDesign/formDataReportList', { params });
}

/**
 * 获取表单关联指标数据
 * @param params 表单ID
 */
export function getFormReportListByFormId(params: { formId: string | number }): Promise<FlatResponseData<unknown,any[]>> {
  return request.get('/admin/formDesign/formDataReportListByFormId', { params });
}

/**
 * 获取表单明细数据
 * @param params 查询参数
 */
export function getFormDetailData(params: any): Promise<FlatResponseData<unknown,any>> {
  return request.get('/admin/formDesign/formDetailData', { params });
}

/**
 * 导出表单明细数据
 * @param params 查询参数
 */
export function exportFormDetailData(params: any): Promise<FlatResponseData<unknown, Blob>> {
  return request.get('/admin/formDesign/exportFormDetailData', { params, responseType: 'blob' });
}

/**
 * 导出默认对象
 */
export const formDesignApi = {
  getFormDesignPage,
  fetchGetFormDesignPage,
  getFormDesignList,
  getFormDesignInfo,
  deleteFormDesign,
  getFormContent,
  getFormContentByFormId,
  saveFormDesignInfo,
  saveFormContent,
  formContentView,
  getFormFields,
  getVersionHistory,
  getFormTypeList,
  fetchGetSubclassListValue,
  getFormData,
  getFormDataBySEQID,
  getFormDataReport,
  getFormDataTrendAnalysis,
  getFormDataCompositionAnalysis,
  getFormFormdesignChart,
  getFormDataAuthority,
  addFromFollow,
  deleteByFollow,
  getFormExportDetails,
  getFormWarningHistory,
  getTreeDataMyInterest,
  getFormDataReportList,
  getFormReportListByFormId,
  getFormDetailData,
  exportFormDetailData
};

export default formDesignApi;
