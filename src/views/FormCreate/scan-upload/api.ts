/**
 * 表单附件「扫码上传」数据适配层
 *
 * 20261215-chenweihua：前端先行、后端一键切换。
 *   · 阶段 1（当前）：SCAN_UPLOAD_USE_REMOTE = false，全部走本地模拟 —— 会话存 localStorage，
 *     跨标签页用 BroadcastChannel + storage 事件通知，桌面弹窗轮询即可真实跑通全流程。
 *   · 阶段 2（后端就绪）：只把下面这个常量改成 true，业务代码一行都不用动。
 *
 * 契约与《docs/20261215-表单附件扫码上传-设计与实施方案.md》第 3 节一致：
 *   POST   /admin/file_upload/scan/session            需登录    创建会话
 *   GET    /admin/file_upload/scan/session/{id}       需登录    轮询
 *   DELETE /admin/file_upload/scan/session/{id}       需登录    作废
 *   POST   /admin/file_upload/scan/upload             @SaIgnore 凭 token 上传
 */

/** 阶段开关：后端四个接口联调通过后改成 true，其余代码不动 */
export const SCAN_UPLOAD_USE_REMOTE = false;

/** 手机免登录上传页路径（与 router/routes/builtin.ts、guard/route.ts 白名单保持一致） */
export const SCAN_UPLOAD_MOBILE_PATH = '/form-create/scan-upload';

/** 令牌有效期（秒）—— 与后端 Redis TTL 对齐 */
export const SCAN_UPLOAD_TTL_SECONDS = 600;
/** 单会话最多文件数 */
export const SCAN_UPLOAD_MAX_FILES = 10;
/** 桌面轮询间隔（毫秒） */
export const SCAN_UPLOAD_POLL_INTERVAL = 2000;
/** 单令牌每分钟上传次数上限 */
export const SCAN_UPLOAD_RATE_LIMIT_PER_MINUTE = 20;

export type ScanSessionStatus = 'WAITING' | 'DONE' | 'EXPIRED' | 'CLOSED';

export interface ScanUploadedFile {
  fileName: string;
  fileSize: number;
  fileHref: string;
  uploadedAt: number;
}

export interface ScanSessionCreated {
  sessionId: string;
  token: string;
  /** 过期时间戳（毫秒） */
  expireAt: number;
  maxFiles: number;
  accept: string;
}

export interface ScanSessionState {
  status: ScanSessionStatus;
  files: ScanUploadedFile[];
  remaining: number;
}

export interface ScanUploadResult extends ScanUploadedFile {
  remaining: number;
}

export interface CreateScanSessionParams {
  accept?: string;
  maxFiles?: number;
}

/** 手机访问地址 → 扫码上传链接（二维码内容） */
export function buildScanUploadUrl(baseUrl: string, token: string): string {
  const base = (baseUrl || '').replace(/\/+$/, '');
  return `${base}${SCAN_UPLOAD_MOBILE_PATH}?token=${encodeURIComponent(token)}`;
}

/* ------------------------------------------------------------------ 真实接口 */

async function createSessionRemote(params: CreateScanSessionParams): Promise<ScanSessionCreated> {
  const { request } = await import('@/service/request');
  const { data, error } = await request<ScanSessionCreated>({
    url: '/admin/file_upload/scan/session',
    method: 'post',
    data: { accept: params.accept || '', maxFiles: params.maxFiles || SCAN_UPLOAD_MAX_FILES }
  });
  if (error || !data?.sessionId || !data?.token) {
    throw new Error(error?.message || '创建扫码会话失败');
  }
  return data;
}

async function pollSessionRemote(sessionId: string): Promise<ScanSessionState> {
  const { request } = await import('@/service/request');
  const { data, error } = await request<ScanSessionState>({
    url: `/admin/file_upload/scan/session/${encodeURIComponent(sessionId)}`,
    method: 'get'
  });
  if (error || !data) throw new Error(error?.message || '读取扫码会话失败');
  return { status: data.status, files: data.files || [], remaining: data.remaining ?? 0 };
}

async function closeSessionRemote(sessionId: string): Promise<void> {
  const { request } = await import('@/service/request');
  await request({ url: `/admin/file_upload/scan/session/${encodeURIComponent(sessionId)}`, method: 'delete' });
}

/**
 * 手机端上传：刻意不走全站 request 封装。
 * 这个页面是免登录的，request 的 onRequest 会去 ensureSessionToken、响应拦截器会做 401 换发与跳登录页，
 * 在没有会话的页面上只会制造噪音与误跳转；这里用裸 axios 只发一次 multipart。
 */
async function uploadByTokenRemote(token: string, file: File, onProgress?: (percent: number) => void) {
  const [{ default: axios }, { getServiceBaseURL }] = await Promise.all([import('axios'), import('@/utils/service')]);
  const { baseURL } = getServiceBaseURL(import.meta.env);
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upfile', file);
  formData.append('token', token);

  const response = await axios.post<{ code?: number; msg?: string; data?: ScanUploadResult }>(
    `${baseURL}/admin/file_upload/scan/upload`,
    formData,
    {
      timeout: 120000,
      ...(onProgress
        ? {
            onUploadProgress: (event: { loaded: number; total?: number }) => {
              const total = event.total ?? 0;
              if (total > 0) onProgress(Math.min(100, Math.round((event.loaded * 100) / total)));
            }
          }
        : {})
    }
  );
  const body = response.data;
  if (body?.code !== undefined && body.code !== 200) {
    throw new Error(body.msg || '上传失败');
  }
  if (!body?.data?.fileHref) throw new Error('上传未返回文件地址');
  return body.data;
}

/* ------------------------------------------------------------------ 本地模拟 */

const MOCK_STORAGE_KEY = 'fc_scan_upload_sessions_v1';
const MOCK_CHANNEL_NAME = 'fc-scan-upload';
/** 模拟模式下，≤ 该大小的文件把内容存成 dataURL，桌面端收到后能直接看到图 */
const MOCK_INLINE_MAX_BYTES = 1.5 * 1024 * 1024;
/** 与后端 FileSecurityValidator / XSS_CAPABLE_EXTENSIONS 口径一致的禁用后缀（模拟层自检用） */
const FORBIDDEN_EXTENSIONS = ['exe', 'js', 'bat', 'cmd', 'sh', 'html', 'htm', 'svg', 'xml'];

interface MockSession {
  sessionId: string;
  token: string;
  accept: string;
  maxFiles: number;
  createdAt: number;
  expireAt: number;
  closed: boolean;
  files: ScanUploadedFile[];
  rateWindowStart: number;
  rateCount: number;
}

function readMockSessions(): Record<string, MockSession> {
  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, MockSession>) : {};
  } catch {
    return {};
  }
}

function writeMockSessions(sessions: Record<string, MockSession>): boolean {
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(sessions));
    return true;
  } catch {
    // 配额爆了（模拟层塞了太多 dataURL）：整体写不进去就退化成「不落盘」，调用方各自兜底
    return false;
  }
}

function notifyMockChanged(sessionId: string) {
  try {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(MOCK_CHANNEL_NAME);
    channel.postMessage({ sessionId });
    channel.close();
  } catch {
    /* BroadcastChannel 不可用时靠桌面端 2s 轮询兜底 */
  }
}

function randomId(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  window.crypto.getRandomValues(arr);
  return Array.from(arr, byte => byte.toString(16).padStart(2, '0')).join('');
}

function statusOf(session: MockSession): ScanSessionStatus {
  if (session.closed) return 'CLOSED';
  if (Date.now() >= session.expireAt) return 'EXPIRED';
  if (session.files.length >= session.maxFiles) return 'DONE';
  return 'WAITING';
}

function extOf(name: string): string {
  return (name.split('.').pop() || '').toLowerCase();
}

/** 与 RenderField.handleUploadBefore 同一套 accept 判定，保证桌面本地传与手机扫码传口径一致 */
function matchesAccept(file: File, accept: string): boolean {
  if (!accept) return true;
  const ext = extOf(file.name);
  return accept
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)
    .some(type => {
      if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type.toLowerCase());
      if (type.endsWith('/*')) return file.type.startsWith(type.slice(0, -1));
      return file.type === type || ext === type.toLowerCase();
    });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

async function createSessionMock(params: CreateScanSessionParams): Promise<ScanSessionCreated> {
  const now = Date.now();
  const session: MockSession = {
    sessionId: randomId(8),
    token: randomId(16),
    accept: params.accept || '',
    maxFiles: params.maxFiles || SCAN_UPLOAD_MAX_FILES,
    createdAt: now,
    expireAt: now + SCAN_UPLOAD_TTL_SECONDS * 1000,
    closed: false,
    files: [],
    rateWindowStart: now,
    rateCount: 0
  };
  const sessions = readMockSessions();
  sessions[session.sessionId] = session;
  writeMockSessions(sessions);
  notifyMockChanged(session.sessionId);
  return {
    sessionId: session.sessionId,
    token: session.token,
    expireAt: session.expireAt,
    maxFiles: session.maxFiles,
    accept: session.accept
  };
}

async function pollSessionMock(sessionId: string): Promise<ScanSessionState> {
  const session = readMockSessions()[sessionId];
  if (!session) return { status: 'EXPIRED', files: [], remaining: 0 };
  return {
    status: statusOf(session),
    files: session.files,
    remaining: Math.max(0, session.maxFiles - session.files.length)
  };
}

async function closeSessionMock(sessionId: string): Promise<void> {
  const sessions = readMockSessions();
  if (!sessions[sessionId]) return;
  sessions[sessionId].closed = true;
  writeMockSessions(sessions);
  notifyMockChanged(sessionId);
}

async function uploadByTokenMock(
  token: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<ScanUploadResult> {
  const sessions = readMockSessions();
  const session = Object.values(sessions).find(item => item.token === token);
  if (!session) throw new Error('链接无效，请回到电脑重新生成二维码');
  if (session.closed) throw new Error('该上传会话已关闭，请回到电脑重新生成二维码');
  if (Date.now() >= session.expireAt) throw new Error('二维码已过期，请回到电脑重新生成二维码');

  const now = Date.now();
  if (now - session.rateWindowStart >= 60000) {
    session.rateWindowStart = now;
    session.rateCount = 0;
  }
  if (session.rateCount >= SCAN_UPLOAD_RATE_LIMIT_PER_MINUTE) {
    throw new Error('上传过于频繁，请稍后再试');
  }
  session.rateCount += 1;

  if (session.files.length >= session.maxFiles) {
    throw new Error(`已达到上传数量上限（${session.maxFiles} 个）`);
  }
  const ext = extOf(file.name);
  if (FORBIDDEN_EXTENSIONS.includes(ext)) {
    throw new Error(`不支持的文件类型：${ext}`);
  }
  if (!matchesAccept(file, session.accept)) {
    throw new Error(`不支持的文件类型，请上传：${session.accept}`);
  }

  // 先按「不落内容」生成地址，内容能塞进 localStorage 时再换成 dataURL 便于桌面端肉眼确认
  const index = session.files.length + 1;
  const fileHref = `mock://scan-upload/${session.sessionId}/${index}/${encodeURIComponent(file.name)}`;
  if (file.size <= MOCK_INLINE_MAX_BYTES) {
    try {
      const dataUrl = await readAsDataUrl(file);
      const probe = {
        ...session,
        files: [...session.files, { fileName: file.name, fileSize: file.size, fileHref: dataUrl, uploadedAt: now }]
      };
      const nextSessions = { ...sessions, [session.sessionId]: probe };
      if (writeMockSessions(nextSessions)) {
        onProgress?.(100);
        notifyMockChanged(session.sessionId);
        return {
          fileName: file.name,
          fileSize: file.size,
          fileHref: dataUrl,
          uploadedAt: now,
          remaining: Math.max(0, session.maxFiles - probe.files.length)
        };
      }
    } catch {
      /* 读取失败或配额不足：退回 mock:// 地址，流程照常 */
    }
  }

  session.files = [...session.files, { fileName: file.name, fileSize: file.size, fileHref, uploadedAt: now }];
  writeMockSessions({ ...sessions, [session.sessionId]: session });
  onProgress?.(100);
  notifyMockChanged(session.sessionId);
  return {
    fileName: file.name,
    fileSize: file.size,
    fileHref,
    uploadedAt: now,
    remaining: Math.max(0, session.maxFiles - session.files.length)
  };
}

/* ------------------------------------------------------------------ 对外出口 */

/** 创建扫码会话（桌面端，需登录） */
export function createScanSession(params: CreateScanSessionParams = {}): Promise<ScanSessionCreated> {
  return SCAN_UPLOAD_USE_REMOTE ? createSessionRemote(params) : createSessionMock(params);
}

/** 轮询会话状态与已上传文件（桌面端，需登录） */
export function pollScanSession(sessionId: string): Promise<ScanSessionState> {
  return SCAN_UPLOAD_USE_REMOTE ? pollSessionRemote(sessionId) : pollSessionMock(sessionId);
}

/** 作废会话（桌面端关闭弹窗 / 组件卸载时调用） */
export function closeScanSession(sessionId: string): Promise<void> {
  return SCAN_UPLOAD_USE_REMOTE ? closeSessionRemote(sessionId) : closeSessionMock(sessionId);
}

/** 手机端凭令牌上传（免登录） */
export function uploadByScanToken(
  token: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<ScanUploadResult> {
  return SCAN_UPLOAD_USE_REMOTE
    ? uploadByTokenRemote(token, file, onProgress)
    : uploadByTokenMock(token, file, onProgress);
}

/**
 * 订阅会话变化（仅模拟层有效）：手机标签页上传成功后桌面端立刻收到通知，
 * 不用等下一个 2 秒轮询周期。真实接口下 BroadcastChannel 没有对端，返回空清理函数即可。
 */
export function subscribeScanSession(sessionId: string, onChanged: () => void): () => void {
  if (SCAN_UPLOAD_USE_REMOTE || typeof BroadcastChannel === 'undefined') return () => undefined;
  let channel: BroadcastChannel | null = null;
  const onStorage = (event: StorageEvent) => {
    if (event.key === MOCK_STORAGE_KEY) onChanged();
  };
  try {
    channel = new BroadcastChannel(MOCK_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent) => {
      if ((event.data as { sessionId?: string })?.sessionId === sessionId) onChanged();
    };
  } catch {
    channel = null;
  }
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
    try {
      channel?.close();
    } catch {
      /* 已关闭 */
    }
  };
}
