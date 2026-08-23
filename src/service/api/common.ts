/**
 * 通用 API
 * 从j前端 (trunk) 迁移而来
 * @迁移日期 2026-05-28
 */
import { axios } from '@/plugins/axios';

export const commonApi = {
  deptTreeDataUrl: '/admin/api/office/getOfficeTreeData',
  /**
   * 20260722-修复：旧路径 /admin/api/user/getOfficeUserTreeData 已废弃，
   * 改用 RuoYi V5 后端统一路径 /workflow/dept-user/tree。
   * 该接口返回部门+用户的树形结构，供 UserSelector 组件使用。
   */
  deptUserTreeDataUrl: '/workflow/dept-user/tree',
  getFileSystemExcelNameUrl: '/admin/fileContentReading/findExcelName',
  getExcelNameAndSheetListUrl: '/admin/fileContentReading/findExcelNameAndSheetList',
};

/**
 * 获取部门树结构数据
 */
export function getDeptTreeData(params?: any) {
  return axios({
    url: commonApi.deptTreeDataUrl,
    method: 'get',
    params,
  });
}

/**
 * 获取部门用户树结构数据
 */
export function getDeptUserTreeData(params?: any) {
  return axios({
    url: commonApi.deptUserTreeDataUrl,
    method: 'get',
    params,
  });
}

/**
 * 获取文件系统中指定Excel文件的名称
 */
export function getFileSystemExcelName(fileFid: string) {
  return axios({
    url: commonApi.getFileSystemExcelNameUrl,
    method: 'post',
    data: { fileFid },
  });
}

/**
 * 获取excel的名称和sheet列表
 */
export function getExcelNameAndSheetList(fileFid: string) {
  return axios({
    url: commonApi.getExcelNameAndSheetListUrl,
    method: 'post',
    params: { fileFid },
  });
}

/**
 * 从“名称.文件ID”文本中提取 Excel 文件 ID
 */
export function getExcelId(value?: string | null) {
  if (!value) return '';
  const text = String(value).trim();
  if (!text) return '';
  const parts = text.split('.');
  return parts.length > 1 ? parts[parts.length - 1] : text;
}

export default {
  getDeptTreeData,
  getDeptUserTreeData,
  getFileSystemExcelName,
  getExcelNameAndSheetList,
  getExcelId,
};
