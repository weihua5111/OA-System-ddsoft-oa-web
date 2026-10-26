/**
 * Office 在线预览 API
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 文件预览信息 */
export interface PreviewInfo {
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  previewUrl?: string;
  thumbnailUrl?: string;
  pageCount?: number;
  isConverted?: boolean;
  convertProgress?: number;
}

/** 预览转换参数 */
export interface ConvertParams {
  fileId: string;
  targetFormat: string;
  quality?: number;
  pageRange?: string;
}

/* ========== OnlyOffice 编辑器（接后端真实接口） ========== */

/**
 * 20261025-chenweihua-新增：OnlyOffice 编辑器配置，对应后端 OfficeEditorConfigDTO。
 *
 * <p>这个结构直接喂给 DS 的 {@code new DocsAPI.DocEditor(el, config)}，
 * 所以字段名必须与 DS 的约定一致，不能自己另起一套。</p>
 */
export interface OfficeEditorConfig {
  /** 文档类型：desktop / mobile */
  type?: string;
  /** text（文档）/ spreadsheet（表格）/ presentation（演示） */
  documentType?: string;
  document?: {
    /** 文档 key —— 同 key 才是同一个编辑会话，不能每次都换 */
    key?: string;
    title?: string;
    fileType?: string;
    /** DS 回源下载地址（带签名） */
    url?: string;
    fileInfo?: {
      created?: number;
      modified?: number;
      folder?: string;
      size?: number;
    };
    /**
     * 20261025-chenweihua：DS 的文档权限。
     *
     * <p>只读权限的真正落点在这里 —— 后端把权限判定结果写进这个对象，
     * DS 里的编辑器就会是只读的，前端怎么绕都绕不过去。</p>
     */
    permissions?: {
      /** 能否编辑；false 时编辑器为只读 */
      edit?: boolean;
      /** 能否接受/拒绝修订；false 时修订不可删除 */
      review?: boolean;
    };
  };
  editorConfig?: {
    /** edit / view */
    mode?: string;
    user?: { id?: string; name?: string };
    callbackUrl?: string;
    lang?: string;
    customization?: Record<string, unknown>;
    /** 协同模式：strict（独占）/ fast（多人共编） */
    coEditing?: { mode?: string; change?: boolean };
    chat?: { show?: boolean };
    comments?: { show?: boolean };
  };
  /** JWT token，DS 侧开启 token 时必填 */
  token?: string;
}

/**
 * 20261025-chenweihua-新增：OnlyOffice 引擎状态，对应后端 /fe/file/office/engine-status。
 *
 * <p>前端靠它决定「走 OnlyOffice 还是走原来的预览链」。</p>
 */
export interface OfficeEngineStatus {
  /**
   * 配置上是否启用。
   *
   * <p>类型放宽到含 string：后端在不同路径下可能把它序列化成布尔或字符串，
   * 调用处需要同时兼容 `false` 和 `'false'` 两种表示。</p>
   */
  enabled?: boolean | string;
  /** DS 此刻是否健康（后端带缓存的探活结果） */
  available?: boolean;
  /** 后端视角的 DS 地址（仅用于排查，不用于浏览器加载 SDK） */
  apiUrl?: string;
  /** 归 OnlyOffice 管的「可编辑」扩展名 */
  editableTypes?: string[];
  /** 归 OnlyOffice 管的「可查看」扩展名 */
  viewableTypes?: string[];
  /** 不可用时的原因 */
  message?: string;
  cached?: boolean;
  expireAt?: number;
}

/**
 * 20261025-chenweihua-新增：文件在 OnlyOffice 通道上的权限，对应后端 /fe/file/office/status。
 *
 * <p><b>为什么从「编辑锁状态」改成「权限」</b>：独占编辑已取消，锁不再登记，
 * {@code editing / holderUserId / holderName} 三个字段恒为 false/null，前端拿到的信息全无意义。
 * 现在这个接口回答的是真正要紧的问题 —— <b>当前用户对这份文件能不能改</b>，
 * 前端据此决定要不要给「编辑」入口。</p>
 *
 * <p>后端另外还会把 {@code document.permissions.edit} 下发给 DS，
 * 前端这一层是「不给入口」，后端那一层才是「落死只读」—— 两道闸缺一道都不算数。</p>
 */
export interface OfficeFilePermission {
  /** 能否查看 */
  canView?: boolean;
  /** 能否编辑 —— 只读权限的用户这里为 false */
  canEdit?: boolean;
  /** 兼容字段：独占编辑已取消，恒为 false */
  editing?: boolean;
  /** 兼容字段：独占编辑已取消，恒为 null */
  holderUserId?: string | null;
  /** 兼容字段：独占编辑已取消，恒为 null */
  holderName?: string | null;
}

/** 20261025-chenweihua：兼容旧名，语义等同 {@link OfficeFilePermission} */
export type OfficeEditStatus = OfficeFilePermission;

/**
 * 20261025-chenweihua-补：把后端响应解到「目标载荷」那一层。
 *
 * <p><b>为什么需要它</b>：后端有些接口返回的是<b>双层包装</b> ——
 * 最外层是统一响应 {@code R}，{@code data} 里又是一个「响应 DTO」（自带 code/message/data）。
 * 例如 {@code /fe/file/office/open}：
 * <pre>
 * { code:200, msg:"操作成功",
 *   data:{ code:0, message:"成功", data:{ document, editorConfig, token, type } } }
 * </pre>
 * 而 {@code request} 的 transform 已经剥掉了最外层 R（见 service/request/index.ts），
 * 于是 {@code res.data} 拿到的是那个「响应 DTO」，<b>不是</b>编辑器配置本身。
 * 直接把它当配置用 ⇒ {@code config.document} 是 undefined ⇒
 * 前端抛「后台未返回可用的编辑器配置」⇒ 级联链立刻降级到旧预览链，
 * 表现就是「OnlyOffice 明明接好了，打开的却永远是旧预览窗口」。</p>
 *
 * <p><b>为什么做成「按内容判断」而不是写死剥几层</b>：后端哪天把内层信封去掉
 * （改成单层 R）也不该把前端打挂 —— 判断依据是「当前这层像不像目标载荷」，
 * 而不是「我知道它被包了几层」。</p>
 *
 * @param payload 后端响应（通常是 transform 之后的 res.data）
 * @param isTarget 判定「这层就是我要的载荷」的函数
 * @param maxDepth 最多剥几层，防止异常结构下打转
 */
function unwrapToPayload<T>(payload: unknown, isTarget: (value: any) => boolean, maxDepth = 3): T {
  let current: any = payload;
  for (let depth = 0; depth < maxDepth; depth++) {
    if (!current || typeof current !== 'object') break;
    if (isTarget(current)) break;
    // 响应信封 → 取它的 data 再判
    if (current.data && typeof current.data === 'object') {
      current = current.data;
      continue;
    }
    break;
  }
  return current as T;
}

/** 编辑器配置的判定：带 document 或 editorConfig 就是它 */
function isEditorConfigPayload(value: any): boolean {
  return Boolean(value && (value.document || value.editorConfig));
}

/**
 * 20261025-chenweihua-新增：获取 OnlyOffice 编辑器配置。
 *
 * <p><b>为什么单独加这个函数</b>：本文件原先只有一批「形如 /office/preview/... 的接口」，
 * 后端<b>根本没有</b>这些路径；而 components/office 下的两个组件 import 的
 * {@code getOfficePreviewConfig} 从未被导出 —— 前端的 Office 编辑链路一直是断的。
 * 这里按后端真实存在的接口补上，链路才通得了。</p>
 *
 * <p><b>为什么把 mode 归一化</b>：后端只认 edit / view 两种。
 * 旧调用点传的是 {@code 'embed'}（嵌在页面里的只读预览），
 * 直接透传会让后端落到 view 分支之外的未知值上。</p>
 *
 * <p><b>为什么要按内容解包</b>：后端这个接口是<b>双层包装</b>（R 里面还有一个响应 DTO），
 * transform 只剥最外层 ⇒ {@code res.data} 是那个响应 DTO 而不是配置本身。
 * 直接返回它 ⇒ {@code config.document} 为 undefined ⇒ 打开必然失败并降级。
 * 详见 {@link unwrapToPayload}。</p>
 *
 * @param params fileId 必填；mode 传 'edit' 为可编辑，其余一律按只读处理
 */
export async function getOfficePreviewConfig(params: {
  fileId: string;
  mode?: string;
  fileName?: string;
  type?: string;
  editorVersion?: string;
}): Promise<OfficeEditorConfig> {
  const mode = params.mode === 'edit' ? 'edit' : 'view';
  const query = new URLSearchParams({ fileId: params.fileId, mode });
  if (params.fileName) query.set('fileName', params.fileName);
  if (params.type) query.set('type', params.type);

  const res = await request<OfficeEditorConfig>({
    url: `/fe/file/office/open?${query.toString()}`,
    method: 'get'
  });
  return unwrapToPayload<OfficeEditorConfig>(res?.data ?? res, isEditorConfigPayload);
}

/**
 * 20261025-chenweihua-新增：查询 OnlyOffice 引擎状态。
 *
 * <p>只问后台，不让浏览器直连 DS 探活 —— 与 kkFileView 的做法一致。</p>
 *
 * @param refresh true 时让后台跳过缓存、真去打一次 DS 健康检查。
 *        <p>用于「用户正要打开文件」的时刻：此刻最该确认真实状态，
 *        否则手上这份可能是几十秒前的旧结论。</p>
 */
export async function fetchOfficeEngineStatus(refresh = false): Promise<OfficeEngineStatus> {
  const query = refresh ? '?refresh=true' : '';
  const res = await request<OfficeEngineStatus>({
    url: `/fe/file/office/engine-status${query}`,
    method: 'get'
  });
  // 20261025-chenweihua：同样按内容解包 —— 后端哪天改成双层包装也不会把「可用」判成 false。
  return unwrapToPayload<OfficeEngineStatus>(res?.data ?? res, value =>
    Boolean(value && (value.available !== undefined || value.enabled !== undefined))
  );
}

/**
 * 20261025-chenweihua-新增：查询当前用户对文件的权限（可查看 / 可编辑）。
 *
 * <p>取代原先的「查询编辑锁状态」—— 独占编辑取消后锁不再登记，
 * 那个接口返回的三个字段恒为 false/null，对前端没有任何意义。</p>
 */
export async function fetchOfficeFilePermission(fileId: string | number): Promise<OfficeFilePermission> {
  const res = await request<OfficeFilePermission>({
    url: `/fe/file/office/status?fileId=${encodeURIComponent(String(fileId))}`,
    method: 'get'
  });
  // 20261025-chenweihua：按内容解包，兼容双层包装。
  return unwrapToPayload<OfficeFilePermission>(res?.data ?? res, value =>
    Boolean(value && (value.canView !== undefined || value.canEdit !== undefined))
  );
}

/**
 * 20261025-chenweihua-新增：查询文件的编辑锁状态。
 *
 * <p>保留旧名以免存量调用点断掉；语义已并入 {@link fetchOfficeFilePermission}。</p>
 */
export async function fetchOfficeEditStatus(fileId: string | number): Promise<OfficeFilePermission> {
  return fetchOfficeFilePermission(fileId);
}

/**
 * 20261025-chenweihua-新增：关闭编辑器并释放编辑锁。
 */
export async function closeOfficeEditor(fileId: string | number): Promise<void> {
  // 用 null 而不是 void 作为泛型参数：@typescript-eslint/no-invalid-void-type 不允许
  // void 出现在泛型实参里。后端返回的确实是 R<Void>（data 为 null），语义一致。
  await request<null>({
    url: `/fe/file/office/close?fileId=${encodeURIComponent(String(fileId))}`,
    method: 'post'
  });
}

/** ========== Office 预览 API ========== */

/**
 * 获取文件预览信息
 * @param fileId 文件ID
 */
export function fetchPreviewInfo(fileId: string) {
  return request<PreviewInfo>({
    url: `/office/preview/${fileId}/info`,
    method: 'get'
  });
}

/**
 * 获取预览URL
 * @param fileId 文件ID
 */
export function fetchPreviewUrl(fileId: string) {
  return request<{ url: string; token?: string }>({
    url: `/office/preview/${fileId}/url`,
    method: 'get'
  });
}

/**
 * 转换文件格式
 * @param params 转换参数
 */
export function convertOfficeFile(params: ConvertParams) {
  return request<{ taskId: string }>({
    url: '/office/preview/convert',
    method: 'post',
    data: params
  });
}

/**
 * 获取转换状态
 * @param taskId 任务ID
 */
export function fetchConvertStatus(taskId: string) {
  return request<{
    taskId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress?: number;
    outputUrl?: string;
    error?: string;
  }>({
    url: `/office/preview/convert/${taskId}/status`,
    method: 'get'
  });
}

/**
 * 取消转换任务
 * @param taskId 任务ID
 */
export function cancelConvertTask(taskId: string) {
  return request<void>({
    url: `/office/preview/convert/${taskId}/cancel`,
    method: 'delete'
  });
}

/** ========== Office 编辑 API ========== */

/**
 * 获取编辑URL
 * @param fileId 文件ID
 */
export function fetchEditUrl(fileId: string) {
  return request<{ url: string; token?: string; expiresIn?: number }>({
    url: `/office/edit/${fileId}/url`,
    method: 'get'
  });
}

/**
 * 保存Office文件
 * @param fileId 文件ID
 */
export function saveOfficeFile(fileId: string) {
  return request<void>({
    url: `/office/edit/${fileId}/save`,
    method: 'post'
  });
}

/**
 * 另存为Office文件
 * @param fileId 文件ID
 * @param data 保存参数
 */
export function saveAsOfficeFile(
  fileId: string,
  data: {
    fileName: string;
    folderId?: string;
  }
) {
  return request<{ fileId: string }>({
    url: `/office/edit/${fileId}/saveAs`,
    method: 'post',
    data
  });
}

/** ========== Office 协作 API ========== */

/**
 * 创建协作会话
 * @param fileId 文件ID
 */
export function createCollabSession(fileId: string) {
  return request<{
    sessionId: string;
    shareUrl: string;
    inviteUrl: string;
  }>({
    url: `/office/collab/${fileId}/session`,
    method: 'post'
  });
}

/**
 * 获取协作会话信息
 * @param sessionId 会话ID
 */
export function fetchCollabSessionInfo(sessionId: string) {
  return request<{
    sessionId: string;
    fileId: string;
    participants: Array<{
      userId: string;
      userName: string;
      avatar?: string;
      joinedAt: string;
      cursorPosition?: string;
    }>;
    createdAt: string;
    status: 'active' | 'closed';
  }>({
    url: `/office/collab/session/${sessionId}`,
    method: 'get'
  });
}

/**
 * 加入协作会话
 * @param sessionId 会话ID
 */
export function joinCollabSession(sessionId: string) {
  return request<{
    sessionId: string;
    fileId: string;
    shareUrl: string;
  }>({
    url: `/office/collab/session/${sessionId}/join`,
    method: 'post'
  });
}

/**
 * 离开协作会话
 * @param sessionId 会话ID
 */
export function leaveCollabSession(sessionId: string) {
  return request<void>({
    url: `/office/collab/session/${sessionId}/leave`,
    method: 'post'
  });
}

/**
 * 关闭协作会话
 * @param sessionId 会话ID
 */
export function closeCollabSession(sessionId: string) {
  return request<void>({
    url: `/office/collab/session/${sessionId}/close`,
    method: 'delete'
  });
}

/** ========== Office 签名 API ========== */

/**
 * 发起签名流程
 * @param fileId 文件ID
 * @param data 签名参数
 */
export function initiateSignature(
  fileId: string,
  data: {
    signers: Array<{
      name: string;
      email: string;
      order: number;
      required?: boolean;
    }>;
    message?: string;
    dueDate?: string;
  }
) {
  return request<{ signatureId: string }>({
    url: `/office/signature/${fileId}/initiate`,
    method: 'post',
    data
  });
}

/**
 * 获取签名状态
 * @param signatureId 签名ID
 */
export function fetchSignatureStatus(signatureId: string) {
  return request<{
    signatureId: string;
    fileId: string;
    status: 'pending' | 'sent' | 'viewed' | 'signed' | 'completed' | 'declined' | 'expired';
    signers: Array<{
      name: string;
      email: string;
      status: string;
      signedAt?: string;
    }>;
    createdAt: string;
    completedAt?: string;
  }>({
    url: `/office/signature/${signatureId}/status`,
    method: 'get'
  });
}

/**
 * 取消签名流程
 * @param signatureId 签名ID
 */
export function cancelSignature(signatureId: string) {
  return request<void>({
    url: `/office/signature/${signatureId}/cancel`,
    method: 'delete'
  });
}

/** ========== Office 工具 API ========== */

/**
 * 合并文件
 * @param data 合并参数
 */
export function mergeOfficeFiles(data: {
  fileIds: string[];
  outputName: string;
  format: 'pdf' | 'docx' | 'xlsx' | 'pptx';
}) {
  return request<{ taskId: string }>({
    url: '/office/tools/merge',
    method: 'post',
    data
  });
}

/**
 * 分割文件
 * @param data 分割参数
 */
export function splitOfficeFile(data: {
  fileId: string;
  startPage?: number;
  endPage?: number;
  splitPoints?: number[];
}) {
  return request<{ taskId: string }>({
    url: '/office/tools/split',
    method: 'post',
    data
  });
}

/**
 * 提取页面
 * @param data 提取参数
 */
export function extractOfficePages(data: { fileId: string; pages: number[] }) {
  return request<{ taskId: string }>({
    url: '/office/tools/extract',
    method: 'post',
    data
  });
}

/**
 * 获取任务状态
 * @param taskId 任务ID
 */
export function fetchOfficeTaskStatus(taskId: string) {
  return request<{
    taskId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress?: number;
    outputUrl?: string;
    error?: string;
  }>({
    url: `/office/tasks/${taskId}`,
    method: 'get'
  });
}
