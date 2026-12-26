/**
 * v3.0 步骤配置后端 API 客户端
 *
 * @description
 * 调用后端 v3.0 端点（/workflow/step/setting/v3/configs）。
 * 自动带上 If-Match etag、自动处理 412/409 错误。
 *
 * @author weihua (v3.0 重构)
 * @since 2026-08-05
 */
// 旧路径 @/utils/request 已合并到统一请求层 @/service/request（同名命名导出）
import { request } from '@/service/request';

/** GET /configs/tree 响应 */
export interface ConfigTreeVO {
  modelId: number;
  procVersion: number;
  modelKey: string;
  status: 'draft' | 'published' | 'archived';
  isLatest: boolean;
  etag: string;
  revision: number;
  loadedAt: string;
  steps: Array<{
    stepId: string;
    revision: number;
    doc: any;
    missingTabs?: string[];
  }>;
  emptyStepIds: string[];
}

/** PUT /configs 请求体 */
export interface ConfigPatchDTO {
  modelId: number;
  procVersion: number;
  stepId: string;
  baseRevision: number;
  /** JSON Patch ops 数组 */
  patch: Array<{ op: 'add' | 'replace' | 'remove' | 'test'; path: string; value?: any }>;
  clientOpId?: string;
  message?: string;
  authorId?: string;
  authorName?: string;
}

/** PUT /configs 响应 */
export interface ConfigPatchResultVO {
  modelId: number;
  procVersion: number;
  stepId: string;
  revision: number;
  etag: string;
  clientOpId?: string;
  persisted: boolean;
}

/** 版本列表 VO */
export interface VersionVO {
  modelId: number;
  procVersion: number;
  status: 'draft' | 'published' | 'archived';
  isLatest: boolean;
  publishedAt?: string;
  publishedBy?: string;
  activeInstanceCount: number;
  stepCount: number;
  snapshotHash?: string;
}

/** 发布请求 */
export interface PublishRequest {
  modelKey: string;
  operatorId?: string;
  comment?: string;
}

/** Fork 请求 */
export interface ForkRequest {
  srcModelId: number;
  srcProcVersion: number;
  operatorId?: string;
}

/**
 * GET /configs/tree —— 全量加载某版本配置
 */
export function fetchConfigTree(modelId: number, procVersion: number, ifNoneMatchEtag?: string) {
  return request<ConfigTreeVO>({
    url: '/workflow/step/setting/v3/configs/tree',
    method: 'get',
    params: { modelId, procVersion },
    headers: ifNoneMatchEtag ? { 'If-None-Match': ifNoneMatchEtag } : undefined
  });
}

/**
 * PUT /configs —— JSON Patch 提交
 */
export function fetchPatchConfig(dto: ConfigPatchDTO, ifMatchEtag?: string) {
  return request<ConfigPatchResultVO>({
    url: '/workflow/step/setting/v3/configs',
    method: 'put',
    data: dto,
    headers: ifMatchEtag ? { 'If-Match': ifMatchEtag } : undefined
  });
}

/**
 * GET /configs/{stepId}/diff —— 冲突解决
 */
export function fetchDiff(modelId: number, procVersion: number, stepId: string, fromRev: number, toRev: number) {
  return request<any>({
    url: `/workflow/step/setting/v3/configs/${encodeURIComponent(stepId)}/diff`,
    method: 'get',
    params: { modelId, procVersion, fromRev, toRev }
  });
}

/**
 * POST /configs/publish —— 发布新版本
 */
export function fetchPublish(body: PublishRequest) {
  return request<{
    oldModelId: number;
    oldProcVersion: number;
    newModelId: number;
    newProcVersion: number;
    snapshotHash: string;
    comment: string;
  }>({
    url: '/workflow/step/setting/v3/configs/publish',
    method: 'post',
    data: body
  });
}

/**
 * POST /configs/fork —— 复制历史版本到新草稿
 */
export function fetchFork(body: ForkRequest) {
  return request<{
    srcModelId: number;
    newModelId: number;
    srcProcVersion: number;
    newProcVersion: number;
  }>({
    url: '/workflow/step/setting/v3/configs/fork',
    method: 'post',
    data: body
  });
}

/**
 * GET /configs/versions —— 版本列表
 */
export function fetchVersions(modelKey: string) {
  return request<VersionVO[]>({
    url: '/workflow/step/setting/v3/configs/versions',
    method: 'get',
    params: { modelKey }
  });
}

/**
 * POST /configs/{stepId}/lock —— 获取编辑权短锁
 */
export function fetchLock(stepId: string, modelId: number, procVersion: number, operatorId: string) {
  return request<{ lockToken: string; ttl: number; owner: string }>({
    url: `/workflow/step/setting/v3/configs/${encodeURIComponent(stepId)}/lock`,
    method: 'post',
    data: { modelId, procVersion, operatorId }
  });
}

/**
 * POST /configs/{stepId}/unlock —— 释放编辑权短锁
 */
export function fetchUnlock(stepId: string, modelId: number, procVersion: number) {
  return request<void>({
    url: `/workflow/step/setting/v3/configs/${encodeURIComponent(stepId)}/unlock`,
    method: 'post',
    params: { modelId, procVersion }
  });
}
