import { request } from '@/service/request';
import { getAuthorization } from '@/service/request/shared';
import { getServiceBaseURL } from '@/utils/service';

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
 * 20261108-chenweihua：评论附件上传（统一文件接口）。
 * <p>
 * 照抄 service/api/collab-task.ts 的「XHR 两步法」第一步：XHR 直传拿 url，
 * 元数据随评论体一起提交。不用 request() 是因为它只认 JSON 响应体，
 * 而这个接口返回的 Content-Type 与响应包装与业务接口不同。
 */
function uploadBaseUrl() {
  const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
  // 与 src/utils/ssoApi.ts 同一写法：显式断言成 Env.ImportMeta，避免 env 类型推导差异
  return getServiceBaseURL(import.meta.env as Env.ImportMeta, isHttpProxy).baseURL;
}

/** 上传一个物理文件，返回可访问的 url */
export function uploadSuperFormAttachment(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${uploadBaseUrl()}/flowengine/file/upload?module=workflow`);
    const auth = getAuthorization();
    if (auth) xhr.setRequestHeader('Authorization', auth);
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`HTTP ${xhr.status}`));
        return;
      }
      try {
        const resp = JSON.parse(xhr.responseText);
        const payload = resp?.data || resp;
        const url = payload?.url || payload?.relativePath || '';
        if (!url) {
          reject(new Error(resp?.msg || '上传成功但响应缺 url'));
          return;
        }
        resolve(url);
      } catch (e: any) {
        reject(new Error(`解析响应失败: ${e.message}`));
      }
    };
    xhr.onerror = () => reject(new Error('网络错误'));
    xhr.send(formData);
  });
}
