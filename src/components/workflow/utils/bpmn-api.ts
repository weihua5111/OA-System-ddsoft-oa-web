/**
 * BPMN 模型 API 调用封装
 * 复用现有的 ModelController 接口，不修改后端代码
 */
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';

/**
 * 全局 request 运行时 resolve flat 信封 { data, error, response }（响应 transform 已提取内层 data）。
 * 本模块历史函数签名按“已解包业务数据”暴露给调用方；为保持既有调用方代码与运行时取值方式不变，
 * 在模块边界做一次精确断言，不在这里做 .data 解包（解包会改变当前运行时返回值）。
 */
function asUnwrapped<T>(promise: Promise<FlatResponseData<unknown, T>>): Promise<T> {
  return promise as unknown as Promise<T>;
}

/**
 * 模型编辑器 JSON 响应
 */
export interface ModelEditorJsonResp {
  modelId?: string;
  name?: string;
  key?: string;
  description?: string;
  modelComment?: string;
  modelRevision?: number;
  creationDate?: string;
  lastUpdated?: string;
  editorJsonValue?: any;
}

/**
 * 模型基本信息
 */
export interface ModelInfo {
  id?: string;
  name?: string;
  key?: string;
  description?: string;
  category?: string;
  version?: number;
  editorJsonValue?: string;
  thumbnail?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/**
 * 模型列表查询参数
 */
export interface ModelListQuery {
  keyword?: string;
  category?: string;
  pageNum?: number;
  pageSize?: number;
}

/**
 * 模型列表响应
 */
export interface ModelListResp {
  list: ModelInfo[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/**
 * 保存模型参数
 */
export interface SaveModelParams {
  id?: string;
  name?: string;
  key?: string;
  description?: string;
  category?: string;
  editorJsonValue?: string;
}

/**
 * 获取模型编辑器 JSON 数据
 * 调用后端接口: GET /flowable/rest/models/{modelId}/editor/json
 * 这是旧设计器使用的接口，返回 Flowable 格式的流程图 JSON
 */
export function getModelEditorJson(modelId: string): Promise<ModelEditorJsonResp> {
  return asUnwrapped(
    request<ModelEditorJsonResp>({
      url: `/flowable/rest/models/${modelId}/editor/json`,
      method: 'get'
    })
  );
}

/**
 * 获取模型基本信息
 * 调用后端接口: GET /model/findOne
 */
export function getModel(modelId: string): Promise<ModelInfo> {
  return asUnwrapped(
    request<ModelInfo>({
      url: '/model/findOne',
      method: 'get',
      params: { id: modelId }
    })
  );
}

/**
 * 保存模型编辑器 JSON 数据
 * 调用后端接口: PUT /flowable/rest/models/{modelId}/editor/json
 */
export function saveModelEditorJson(modelId: string, editorJsonNode: any): Promise<void> {
  return asUnwrapped(
    request<void>({
      url: `/flowable/rest/models/${modelId}/editor/json`,
      method: 'put',
      data: editorJsonNode,
      headers: {
        'Content-Type': 'application/json;charset=UTF-8'
      }
    })
  );
}

/**
 * 保存模型基本信息
 * 调用后端接口: POST /model/save
 */
export function saveModelInfo(params: SaveModelParams): Promise<void> {
  return asUnwrapped(
    request<void>({
      url: '/model/save',
      method: 'post',
      data: params,
      headers: {
        'Content-Type': 'application/json;charset=UTF-8'
      }
    })
  );
}

/**
 * 获取模型列表
 * 调用后端接口: GET /model/list
 */
export function getModelList(params?: ModelListQuery): Promise<ModelListResp> {
  return asUnwrapped(
    request<ModelListResp>({
      url: '/model/list',
      method: 'get',
      params
    })
  );
}

/**
 * 删除模型
 * 调用后端接口: POST /model/deleteModel
 */
export function deleteModel(modelId: string): Promise<void> {
  return asUnwrapped(
    request<void>({
      url: '/model/deleteModel',
      method: 'post',
      params: { modelId }
    })
  );
}

/**
 * 部署模型
 * 调用后端接口: POST /model/deploy
 */
export function deployModel(modelId: string): Promise<void> {
  return asUnwrapped(
    request<void>({
      url: '/model/deploy',
      method: 'post',
      params: { modelid: modelId }
    })
  );
}
