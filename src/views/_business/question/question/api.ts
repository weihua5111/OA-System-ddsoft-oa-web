import { request } from '@/service/request';

/**
 * 问题管理（栏目 / 分类 / 问题 / 评论）接口
 *
 * 20261104-chenweihua：原实现 13 个函数全部直接调用未 import 的 axios，
 * 项目又没装自动导入插件（build/plugins/unplugin.ts 只配了 unplugin-vue-components），
 * 所以页面一发起请求就 ReferenceError，表现为「栏目管理 / 分类管理」列表空白、新建点不动。
 * 这里统一改成项目封装的 flat request：调用方拿到的是 { data, error }，
 * 由 request 内部的 transform 按后端 R 结构展平，成功时 data 就是业务数据本身，
 * 因此各调用点的 `res.code === 0` 判断一并改为 `error` 判空。
 *
 * 20261104-chenweihua：栏目与分类的读写走 getKnowledgeColumnList 等新地址（知识库那套表），
 * 与旧的 getListColumn / getListClass 区分开 —— 后者是「个人设置-应用分类」在用的
 * info_column / fe_cms_category，两张表结构完全不同，不能混用。
 */

/** 授权人员类型：1-可发布 2-可查看 3-管理人员 */
export type KnowledgeUserType = 1 | 2 | 3;

/** 后端返回的授权人员 */
export interface KnowledgeAuthUser {
  userId: string;
  userName: string;
  type: KnowledgeUserType;
  user?: { id: string; name: string };
}

/** 提交给后端的授权人员 */
export interface KnowledgeAuthUserPayload {
  userId: string;
  userName: string;
  type: KnowledgeUserType;
}

/** 栏目 */
export interface KnowledgeColumn {
  id: number;
  moduleId: string;
  name: string;
  sort: number;
  managerAuth?: string;
  userList?: KnowledgeAuthUser[];
}

/** 分类（栏目下的类型） */
export interface KnowledgeClass extends Omit<KnowledgeColumn, 'id'> {
  id: number;
  columnId: number | null;
  columnName?: string;
}

/** 栏目 / 分类共用的保存入参 */
export interface KnowledgeSavePayload {
  id?: number | string | null;
  moduleId: string;
  name: string;
  sort: number;
  managerAuth: string;
  users: KnowledgeAuthUserPayload[];
  columnId?: number | string | null;
}

/**
 * 所属模块字典
 * 20261104-chenweihua：库里只存 module_id，模块名在前端字典维护，
 * 列表展示与弹窗回填都走 moduleNameOf，避免出现两份不同的名称来源。
 */
export const MODULE_OPTIONS = [
  { label: '知识库', value: '1' },
  { label: '问答', value: '2' },
  { label: '视频', value: '3' }
];

/** 20261104-chenweihua：按 moduleId 取模块名称，取不到返回 '-' */
export function moduleNameOf(moduleId?: string | number | null): string {
  return MODULE_OPTIONS.find(item => item.value === String(moduleId ?? ''))?.label ?? '-';
}

// ==================== 栏目 ====================

/** 获取栏目列表（含授权人员） */
export function getListColumn() {
  return request<KnowledgeColumn[]>({
    url: '/admin/questions/getKnowledgeColumnList',
    method: 'get'
  });
}

/** 保存栏目（id 为空即新增） */
export function saveColumn(data: KnowledgeSavePayload) {
  return request({
    url: '/admin/questions/saveColumn',
    method: 'post',
    data
  });
}

/** 删除栏目 */
export function delColumn(params: { id: number | string }) {
  return request({
    url: '/admin/questions/delColumn',
    method: 'get',
    params
  });
}

// ==================== 分类 ====================

/** 获取分类列表（含所属栏目名与授权人员） */
export function getListClass() {
  return request<KnowledgeClass[]>({
    url: '/admin/questions/getKnowledgeClassList',
    method: 'get'
  });
}

/** 保存分类（id 为空即新增） */
export function saveClass(data: KnowledgeSavePayload) {
  return request({
    url: '/admin/questions/saveClass',
    method: 'post',
    data
  });
}

/** 删除分类 */
export function delClass(params: { id: number | string }) {
  return request({
    url: '/admin/questions/delClass',
    method: 'get',
    params
  });
}

// ==================== 问题 / 评论 ====================

/** 获取问题详情 */
export function getQuestionDetail(params: { id: number | string }) {
  return request({
    url: '/admin/questions/getQuestionDetail',
    method: 'get',
    params
  });
}

/** 保存问题（id 为空即新增） */
export function saveQuestion(data: Record<string, any>) {
  return request({
    url: '/admin/questions/saveQuestion',
    method: 'post',
    data
  });
}

/** 更新问题 */
export function updateQuestion(data: Record<string, any>) {
  return request({
    url: '/admin/questions/updateQuestion',
    method: 'post',
    data
  });
}

/** 获取评论列表 */
export function getCommentList(params: Record<string, any>) {
  return request({
    url: '/admin/questions/getCommentList',
    method: 'get',
    params
  });
}

/** 删除评论 */
export function delComment(params: { id: number | string }) {
  return request({
    url: '/admin/questions/delComment',
    method: 'get',
    params
  });
}

/** 获取分类详情 */
export function getClassDetail(params: { id: number | string }) {
  return request({
    url: '/admin/questions/getClassDetail',
    method: 'get',
    params
  });
}

/** 获取栏目视频详情 */
export function getColumnVideoDetail(params: Record<string, any>) {
  return request({
    url: '/admin/questions/getColumnVideoDetail',
    method: 'get',
    params
  });
}
