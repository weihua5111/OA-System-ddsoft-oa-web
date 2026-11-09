import { request } from '@/service/request';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';

/**
 * 20261108-chenweihua：超级表单实例的协作能力 API —— 分享 / 成员 / 操作日志 / 评论。
 * <p>
 * 单独成文件而不并进 superForm.ts：这批接口是「协作域」的，与实例的增删改查不同源，
 * 放一起会让 superForm.ts 继续膨胀。类型也定义在本文件里，避免与主会话并改类型文件时冲突。
 * <p>
 * request 已解包 R.data，调用处按需解构 { data, error }。
 */

/* ===================== 类型 ===================== */

/** 已分享人员 */
export interface SuperFormShare {
  /** 被分享人 ID */
  userId: string;
  /** 被分享人姓名 */
  userName: string;
  /** 分享人 ID */
  sharedBy: string;
  /** 分享人姓名 */
  sharedByName: string;
  /** 分享时间 */
  createTime: string;
}

/** 操作日志的动作类型 */
export type SuperFormLogAction = 'create' | 'update' | 'delete' | 'view' | 'share';

/** 操作日志的对象类型 */
export type SuperFormLogTargetType = 'main' | 'record' | 'table' | 'instance';

/** 操作日志 */
export interface SuperFormLog {
  id: string;
  /** 动作类型 */
  action: SuperFormLogAction;
  /** 动作中文名（后端下发） */
  actionName: string;
  /** 对象类型 */
  targetType: SuperFormLogTargetType;
  /** 对象类型中文名（后端下发） */
  targetTypeName: string;
  /** 操作对象 ID */
  targetId?: string;
  /** 操作对象名称 */
  targetName?: string;
  /** 详情 */
  detail?: string;
  /** 操作人 ID */
  operatorId: string;
  /** 操作人姓名 */
  operatorName: string;
  /** 操作时间 */
  createTime: string;
}

/** 操作日志分页结果 */
export interface SuperFormLogPage {
  rows: SuperFormLog[];
  total: number;
}

/** 评论附件 */
export interface SuperFormCommentAttachment {
  /** 文件名 */
  name: string;
  /** 可访问地址 */
  url: string;
  /** 字节数 */
  size?: number;
}

/** 评论 */
export interface SuperFormComment {
  id: string;
  /** 正文 */
  content: string;
  /** 被 @ 的人员 ID */
  mentionIds: string[];
  /** 被 @ 的人员姓名 */
  mentionNames: string[];
  /** 附件 */
  attachments: SuperFormCommentAttachment[];
  /** 评论标签 */
  tag?: string;
  /** 创建人 ID */
  createBy: string;
  /** 创建人姓名 */
  createName: string;
  /** 创建时间 */
  createTime: string;
}

/** 评论附件上传成功后存进评论体的结构 */
export interface SuperFormCommentAttachmentPayload {
  name: string;
  url: string;
  size?: number;
}

/* ===================== 分享 ===================== */

/** 查询实例的已分享人员 */
export function fetchSuperFormShares(instanceId: string) {
  return request<SuperFormShare[]>({
    url: `/superform/instance/${instanceId}/shares`,
    method: 'get'
  });
}

/** 添加分享人员 */
export function createSuperFormShares(instanceId: string, userIds: string[]) {
  return request<null>({
    url: `/superform/instance/${instanceId}/shares`,
    method: 'post',
    data: { userIds }
  });
}

/** 取消分享 */
export function deleteSuperFormShare(instanceId: string, userId: string) {
  return request<null>({
    url: `/superform/instance/${instanceId}/shares/${userId}`,
    method: 'delete'
  });
}

/* ===================== 成员（负责人 / 协作人） ===================== */

/**
 * 20261108-chenweihua：成员变更走全量覆盖。
 * <p>
 * ownerId / collaboratorIds 都是「当前应有的完整名单」，后端按名单重写；
 * 所以调用方必须把没改的那部分也一起传，否则会被清空。
 */
export function updateSuperFormMembers(
  instanceId: string,
  data: {
    ownerId?: string;
    collaboratorIds?: string[];
  }
) {
  return request<null>({
    url: `/superform/instance/${instanceId}/members`,
    method: 'put',
    data
  });
}

/* ===================== 操作日志 ===================== */

/** 查询实例的操作日志（分页） */
export function fetchSuperFormLogs(instanceId: string, params: { pageNum: number; pageSize: number }) {
  return request<SuperFormLogPage>({
    url: `/superform/instance/${instanceId}/logs`,
    method: 'get',
    params
  });
}

/** 记录一条操作日志 */
export function createSuperFormLog(
  instanceId: string,
  data: {
    action: string;
    targetType: string;
    targetId?: string;
    targetName?: string;
    detail?: string;
  }
) {
  return request<null>({
    url: `/superform/instance/${instanceId}/logs`,
    method: 'post',
    data
  });
}

/* ===================== 评论 ===================== */

/** 查询实例的评论列表 */
export function fetchSuperFormComments(instanceId: string) {
  return request<SuperFormComment[]>({
    url: `/superform/instance/${instanceId}/comments`,
    method: 'get'
  });
}

/** 发表评论 */
export function createSuperFormComment(
  instanceId: string,
  data: {
    content: string;
    mentionIds?: string[];
    attachments?: SuperFormCommentAttachmentPayload[];
    tag?: string;
  }
) {
  return request<SuperFormComment>({
    url: `/superform/instance/${instanceId}/comments`,
    method: 'post',
    data
  });
}

/** 删除评论 */
export function deleteSuperFormComment(instanceId: string, commentId: string) {
  return request<null>({
    url: `/superform/instance/${instanceId}/comments/${commentId}`,
    method: 'delete'
  });
}

/* ===================== 主表表单保存 ===================== */

/**
 * 20261108-chenweihua：保存实例的主表表单数据。
 * <p>
 * 复用既有的 PUT /superform/instance；这里只发 id + mainFormData，
 * 不带 configId / tabRecords，避免误改实例本身的其他属性。
 */
export function saveSuperFormInstanceMainForm(instanceId: string, mainFormData: Record<string, unknown>) {
  return request<null>({
    url: '/superform/instance',
    method: 'put',
    data: { id: instanceId, mainFormData }
  });
}

/* ===================== 附件上传 ===================== */

/**
 * 20261109-chenweihua：评论附件上传 —— 改走**统一附件上传接口**。
 * <p>
 * 之前这里自己拼了一个 XHR 直传（`/flowengine/file/upload`，字段名 `file`，
 * 响应里找 `url` / `relativePath`），与系统统一接口对不上，表现为「附件上传失败」。
 * 按《20260812-统一附件上传使用指南.md》：
 * <ul>
 *   <li>业务页面不要自己拼上传请求，统一复用 `uploadFile`；</li>
 *   <li>模块标识决定存储目录与静态映射，超级表单属「表单」⇒ 用 `form`；</li>
 *   <li>返回的 `fileHref` 是相对路径（`/form/2026-11/xxx.png`），后端已做静态映射，
 *       前端直接当链接用即可，不要再拼下载接口（浏览器原生请求不带鉴权头会 401）。</li>
 * </ul>
 *
 * @param file 要上传的文件
 * @returns 可直接访问的相对路径（fileHref）
 */
export async function uploadSuperFormAttachment(file: File): Promise<string> {
  const result = (await uploadFile(file, 'form')) as FileInfo | FileInfo[] | { data?: FileInfo | FileInfo[] };
  // uploadFile 的返回值有三种形状（归一化后的对象 / 数组 / 带 data 的包装），这里逐个摊平
  let payload: FileInfo | undefined;
  if (Array.isArray(result)) {
    payload = result[0];
  } else if ('data' in result && result.data) {
    payload = Array.isArray(result.data) ? result.data[0] : result.data;
  } else {
    payload = result as FileInfo;
  }
  const fileHref = payload?.fileHref || '';
  if (!fileHref) {
    throw new Error('上传成功但响应缺少 fileHref');
  }
  return fileHref;
}
