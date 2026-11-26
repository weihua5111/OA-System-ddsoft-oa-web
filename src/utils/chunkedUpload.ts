/**
 * 分片上传工具类
 * 支持断点续传、秒传、上传队列管理、暂停/恢复等功能
 * 优化版本：增强稳定性、性能和错误处理
 */

// 20261017-chenweihua：上传接口全部受后端 sa-token 鉴权保护，
// 本文件的请求走裸 fetch（为拿到原生上传进度回调，无法用 axios），
// 必须手工携带 Authorization，引入统一令牌读取函数。
import { getAuthorization } from '@/service/request/shared';
// 20261115-chenweihua：P0-04 全文流式 SHA-256 独立模块（便于标准向量单测）
import { Sha256 } from './sha256';
// 20261126-chenweihua：分片上传同样禁止可执行/脚本类文件（在切片前按原始文件名拦截）
import { assertUploadableFile } from './upload-guard';

// 20260909-陈伟华：定义错误类型枚举，用于区分不同的上传错误
export enum UploadErrorType {
  NETWORK_ERROR = 'network_error', // 网络错误
  TIMEOUT_ERROR = 'timeout_error', // 超时错误
  FILE_TOO_LARGE = 'file_too_large', // 文件过大
  SERVER_ERROR = 'server_error', // 服务器错误
  HASH_CALC_ERROR = 'hash_calc_error', // hash计算错误
  PERMISSION_ERROR = 'permission_error', // 权限错误
  UNKNOWN_ERROR = 'unknown_error' // 未知错误
}

export interface UploadTask {
  id: string;
  file: File;
  status: 'pending' | 'uploading' | 'paused' | 'completed' | 'error';
  progress: number;
  chunks: Chunk[];
  uploadedChunks: number;
  totalChunks: number;
  speed: number; // 上传速度 B/s
  uploadedSize: number;
  totalSize: number;
  errorMessage?: string;
  errorType?: UploadErrorType; // 20260909-陈伟华：新增错误类型字段
  canResume: boolean;
  isDuplicate: boolean; // 是否秒传
  startTime?: number; // 开始时间
  lastUpdateTime?: number; // 最后更新时间
  lastUploadedSize?: number; // 最后上传的大小
  fileHash?: string; // 文件hash用于断点续传
  // 20261115-chenweihua：P0-03 fe/file/slice 链路的上传会话ID（init 返回），
  // 分片上传/续传/合并/取消都以它为键（Redis 上下文 + 统一分片目录）
  uploadId?: string;
  // 20261026-陈伟华：任务级目标目录。上传器是全局单例，parentId 也挂在实例上，
  // 多任务并发（尤其拖到不同文件夹）时实例字段会被后加入的任务覆盖，导致前一个任务
  // 的分片/合并落进错误目录。目录随任务走，才能保证每个任务落到自己的目标文件夹。
  parentId?: string | number | null;
}

export interface Chunk {
  index: number;
  start: number;
  end: number;
  size: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  retryCount: number;
  data?: Blob;
}

export interface UploadOptions {
  chunkSize?: number; // 分片大小，默认5MB
  maxRetries?: number; // 最大重试次数，默认3次
  maxConcurrent?: number; // 最大并发上传数，默认3
  enableResume?: boolean; // 是否启用断点续传，默认true
  enableDeduplication?: boolean; // 是否启用秒传，默认true
  timeout?: number; // 请求超时时间，默认30000ms
  rateLimit?: number; // 限流速度（字节/秒），默认无限制
  enableRateLimit?: boolean; // 是否启用限流，默认false
  parentId?: string | number | null; // 父级目录ID，用于指定上传目录
  onProgress?: (task: UploadTask) => void;
  onComplete?: (task: UploadTask) => void;
  onError?: (task: UploadTask, error: Error) => void;
}

/**
 * 构造带鉴权信息的 fetch 请求头（模块级纯函数，与 ChunkedUploader 实例状态无关）
 *
 * 20261017-chenweihua：裸 fetch 不经过 axios 统一拦截器（src/service/request/index.ts
 * 的 onRequest），必须手工复刻拦截器补的两个关键头，否则受保护接口必然 401：
 * · Authorization —— getAuthorization() 返回值已含「Bearer 」前缀；
 *   换不到令牌（null）时干脆不发该头，也不发 "Bearer null" 这种非法凭据，
 *   由后端返回 401 交给上层错误处理。
 * · clientid —— 与拦截器保持一致（全小写，后端据此区分客户端来源）。
 *
 * @param extra - 额外请求头（如 JSON 接口的 Content-Type；FormData 不要传 Content-Type，
 *                浏览器会自动生成含 boundary 的头）
 */
function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const auth = getAuthorization();
  if (auth) {
    headers.Authorization = auth;
  }
  headers.clientid = import.meta.env.VITE_APP_CLIENT_ID;
  return headers;
}

/**
 * 20261026-陈伟华：读取任务/分片状态必须经过本函数。
 * TS 会对 `task.status = 'uploading'` 之后的属性做字面量收窄，后续再比较
 * `=== 'paused' / 'completed'` 会报 TS2367「类型无交集」；而上传器里状态确实会被
 * pauseTask、分片重试等外部逻辑改写，收窄并不成立。经函数返回 string 可绕开错误收窄。
 */
function currentStatus(item: { status: string }): string {
  return item.status;
}

export class ChunkedUploader {
  private tasks: Map<string, UploadTask> = new Map();
  private chunkSize: number = 5 * 1024 * 1024; // 5MB
  private maxRetries: number = 3;
  private maxConcurrent: number = 3;
  private enableResume: boolean = true;
  private enableDeduplication: boolean = true;
  private timeout: number = 30000; // 30秒超时
  private rateLimit: number = 0; // 限流速度（字节/秒）
  private enableRateLimit: boolean = false; // 是否启用限流
  private activeUploads: number = 0;
  private uploadQueue: string[] = [];
  // 20261026-陈伟华：options / parentId 由调用方（useUpload）在每次入队前配置，
  // 必须对外可写。原为 private，外部赋值在编译期就会报 TS2341，运行时才生效的写法不可接受。
  public options: UploadOptions = {};
  private abortControllers: Map<string, AbortController> = new Map();
  private rateLimiter: Map<string, number[]> = new Map(); // 限流器
  private lastUploadTime: Map<string, number> = new Map(); // 最后上传时间
  public parentId: string | number | null = null; // 父级目录ID

  constructor(options: UploadOptions = {}) {
    this.options = options;
    this.chunkSize = options.chunkSize || this.chunkSize;
    this.maxRetries = options.maxRetries || this.maxRetries;
    this.maxConcurrent = options.maxConcurrent || this.maxConcurrent;
    this.enableResume = options.enableResume !== false;
    this.enableDeduplication = options.enableDeduplication !== false;
    this.timeout = options.timeout || this.timeout;
    this.rateLimit = options.rateLimit || this.rateLimit;
    this.enableRateLimit = options.enableRateLimit || false;
    this.parentId = options.parentId || null;
  }

  /**
   * 动态计算分片大小：根据文件大小调整
   * 小文件（<10MB）：不分片
   * 中等文件（10MB-100MB）：2MB分片
   * 大文件（100MB-1GB）：5MB分片
   * 超大文件（>1GB）：10MB分片
   */
  private calculateChunkSize(fileSize: number): number {
    if (fileSize < 10 * 1024 * 1024) {
      return fileSize; // 小文件不分片
    } else if (fileSize < 100 * 1024 * 1024) {
      return 2 * 1024 * 1024; // 2MB
    } else if (fileSize < 1024 * 1024 * 1024) {
      return 5 * 1024 * 1024; // 5MB
    }
    return 10 * 1024 * 1024; // 10MB
  }

  /**
   * 20261115-chenweihua：P0-04 全文流式 SHA-256。
   * 分块读取文件喂入增量摘要：内存占用恒定（不整文件读入），对全部内容计算真实哈希，
   * 彻底消除原「>100MB 三段采样」的碰撞/伪造风险。每读若干块让出一次事件循环，避免长任务卡顿。
   */
  /* eslint-disable no-await-in-loop, no-plusplus -- 流式哈希必须顺序分块读取（不可并行），块计数为算法固有 */
  private async calculateFileHash(file: File): Promise<string> {
    const hasher = new Sha256();
    const READ_SIZE = 4 * 1024 * 1024; // 4MB 一块
    let offset = 0;
    let blocksSinceYield = 0;
    while (offset < file.size) {
      const end = Math.min(offset + READ_SIZE, file.size);
      const buffer = await file.slice(offset, end).arrayBuffer();
      hasher.update(new Uint8Array(buffer));
      offset = end;
      blocksSinceYield++;
      // 每 8 块（约 32MB）让出一次主线程，保证 UI 响应
      if (blocksSinceYield >= 8) {
        blocksSinceYield = 0;
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    return hasher.digest();
  }
  /* eslint-enable no-await-in-loop, no-plusplus */

  /**
   * 创建分片
   */
  private createChunks(file: File): Chunk[] {
    const chunkSize = this.calculateChunkSize(file.size);
    const chunks: Chunk[] = [];
    const totalChunks = Math.ceil(file.size / chunkSize);

    for (let i = 0; i < totalChunks; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, file.size);
      chunks.push({
        index: i,
        start,
        end,
        size: end - start,
        status: 'pending',
        retryCount: 0
      });
    }

    return chunks;
  }

  /**
   * 20261115-chenweihua：P0-03 秒传检查改走 fe/file/slice/quick-upload/check。
   * 后端按全文 SHA-256 + 创建者查 fe_file_manager.file_md5，命中即返回已有 fileId。
   * 原 admin/file_upload/check-exists 是恒返回 false 的占位，秒传从未生效。
   */
  private async quickUploadCheck(
    file: File,
    fileHash: string,
    parentId: string | number | null
  ): Promise<{ quickUpload: boolean; fileId?: number }> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);
      const params = new URLSearchParams({ fileName: file.name, fileSize: String(file.size), fileMd5: fileHash });
      if (parentId !== null && parentId !== undefined && parentId !== '') {
        params.set('parentId', String(parentId));
      }
      const response = await fetch(`/dev-api/fe/file/slice/quick-upload/check?${params.toString()}`, {
        method: 'GET',
        headers: authHeaders(),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (!response.ok) {
        console.warn('秒传检查失败:', response.status);
        return { quickUpload: false };
      }
      const result = await response.json();
      const data = result.data || {};
      return { quickUpload: data.quickUpload === true, fileId: data.fileId };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.warn('秒传检查超时');
      } else {
        console.error('秒传检查失败:', error);
      }
      return { quickUpload: false };
    }
  }

  /**
   * 20261115-chenweihua：P0-03 初始化分片上传会话，取得 uploadId。
   * fe/file/slice/init 在 Redis 建立上下文（含目标目录/分片大小/总数/归属），
   * 后续 upload/uploaded/merge/cancel 都以 uploadId 为键。sliceSize 必须与前端分片一致。
   */
  private async initUpload(params: {
    file: File;
    fileHash: string;
    parentId: string | number | null;
    sliceSize: number;
    chunkTotal: number;
  }): Promise<{ uploadId: string; uploadedSlices: number[] }> {
    const { file, fileHash, parentId, sliceSize, chunkTotal } = params;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);
    try {
      const suffix = file.name.includes('.') ? file.name.split('.').pop() || '' : '';
      const body: Record<string, unknown> = {
        fileName: file.name,
        fileSize: file.size,
        fileHash,
        fileSuffix: suffix,
        sliceSize,
        chunkTotal
      };
      if (parentId !== null && parentId !== undefined && parentId !== '') {
        body.parentId = parentId;
      }
      const response = await fetch('/dev-api/fe/file/slice/init', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (!response.ok) {
        throw new Error(`初始化分片上传失败: ${response.status} ${response.statusText}`);
      }
      const result = await response.json();
      const isSuccess = result.code === '0' || result.code === '200' || result.code === 0 || result.code === 200;
      if (!isSuccess || !result.data?.uploadId) {
        throw new Error(result.msg || result.message || '初始化分片上传失败');
      }
      return { uploadId: result.data.uploadId, uploadedSlices: result.data.uploadedSlices || [] };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * 20261115-chenweihua：P0-03 分片上传改走 fe/file/slice/upload（uploadId 为键）。
   * 后端 FeSliceUploadService.uploadSlice 统一写盘 + Redis Set 进度 + DB 落库，
   * 与 merge 读取同一分片目录，修复原 admin 路径目录不一致导致合并永远失败的死链。
   */
  private async uploadChunk(chunk: Chunk, file: File, ctx: { taskId: string; uploadId: string }): Promise<void> {
    const { taskId, uploadId } = ctx;
    const controller = new AbortController();
    this.abortControllers.set(`${taskId}-${chunk.index}`, controller);

    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      // 限流处理
      if (this.enableRateLimit && this.rateLimit > 0) {
        await this.applyRateLimit(taskId, chunk.size);
      }

      const chunkData = file.slice(chunk.start, chunk.end);
      const formData = new FormData();
      formData.append('file', chunkData);
      formData.append('uploadId', uploadId);
      formData.append('sliceIndex', String(chunk.index));

      const response = await fetch('/dev-api/fe/file/slice/upload', {
        method: 'POST',
        // FormData 不设 Content-Type，由浏览器自动生成含 boundary 的 multipart 头
        headers: authHeaders(),
        body: formData,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`分片上传失败: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      // 支持多种成功码格式：字符串 '0'/'200' 或数字 0/200
      const isSuccess =
        result.code === '0' ||
        result.code === '200' ||
        result.code === 0 ||
        result.code === 200 ||
        result.success === true ||
        result.success === 'true';

      if (!isSuccess) {
        throw new Error(result.msg || result.message || '分片上传失败');
      }
    } finally {
      this.abortControllers.delete(`${taskId}-${chunk.index}`);
    }
  }

  /**
   * 应用限流策略
   */
  private async applyRateLimit(taskId: string, chunkSize: number): Promise<void> {
    const now = Date.now();
    const lastTime = this.lastUploadTime.get(taskId) || 0;
    const timeDiff = now - lastTime;

    // 计算限流延迟时间
    if (this.rateLimit > 0) {
      const expectedTime = (chunkSize / this.rateLimit) * 1000; // 毫秒
      if (timeDiff < expectedTime) {
        const delay = expectedTime - timeDiff;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    this.lastUploadTime.set(taskId, Date.now());
  }

  /**
   * 动态调整限流速度（根据网络状况）
   */
  private adjustRateLimit(taskId: string, success: boolean, duration: number): void {
    if (!this.enableRateLimit) return;

    const currentSpeed = this.rateLimiter.get(taskId) || [];
    const avgSpeed =
      currentSpeed.length > 0 ? currentSpeed.reduce((a, b) => a + b, 0) / currentSpeed.length : this.rateLimit;

    if (success) {
      // 上传成功，可以适当提高限流速度
      if (duration < 1000 && avgSpeed > 0) {
        this.rateLimit = Math.min(avgSpeed * 1.1, this.rateLimit * 2);
      }
    } else {
      // 上传失败，降低限流速度
      this.rateLimit = Math.max(avgSpeed * 0.8, this.rateLimit * 0.5);
    }

    // 记录当前速度
    const calculatedSpeed = duration > 0 ? (5 * 1024 * 1024) / (duration / 1000) : this.rateLimit;
    currentSpeed.push(calculatedSpeed);
    if (currentSpeed.length > 10) {
      currentSpeed.shift(); // 只保留最近10次记录
    }
    this.rateLimiter.set(taskId, currentSpeed);
  }

  /**
   * 20261115-chenweihua：P0-03 合并改走 fe/file/slice/merge（uploadId 为键）。
   * 后端以 @RequestParam 接收 uploadId/parentId，故用 query 参数而非 JSON body。
   * 合并在事务外做文件 IO、短事务落库，返回 {fileId, filePath}。
   */
  private async mergeChunks(uploadId: string, parentId: string | number | null): Promise<any> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout * 2); // 合并超时时间加倍

    try {
      const params = new URLSearchParams({ uploadId });
      if (parentId !== null && parentId !== undefined && parentId !== '') {
        params.set('parentId', String(parentId));
      }
      const response = await fetch(`/dev-api/fe/file/slice/merge?${params.toString()}`, {
        method: 'POST',
        headers: authHeaders(),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`合并分片失败: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      // 支持多种成功码格式
      const isSuccess =
        result.code === '0' ||
        result.code === '200' ||
        result.code === 0 ||
        result.code === 200 ||
        result.success === true ||
        result.success === 'true';

      if (!isSuccess) {
        throw new Error(result.msg || result.message || '合并分片失败');
      }
      return result;
    } finally {
      if (controller.signal.aborted) {
        console.warn('分片合并请求被取消');
      }
    }
  }

  /**
   * 增强的任务添加
   * @param parentId - 本任务的目标目录；不传则沿用实例默认目录（兼容旧调用方）
   */
  async addTask(file: File, module: string = 'filemanager', parentId?: string | number | null): Promise<UploadTask> {
    // 20261126-chenweihua：入队前先拦截可执行文件；throw 由调用方（useUpload 等）的 catch 提示。
    // 必须在这里拦：分片后各片是无扩展名的 Blob，slice/upload 端点无法再按文件名识别。
    assertUploadableFile(file);
    const taskId = `${file.name}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const task: UploadTask = {
      id: taskId,
      file,
      status: 'pending',
      progress: 0,
      chunks: [],
      uploadedChunks: 0,
      totalChunks: 0,
      speed: 0,
      uploadedSize: 0,
      totalSize: file.size,
      canResume: this.enableResume,
      isDuplicate: false,
      startTime: Date.now(),
      lastUpdateTime: Date.now(),
      lastUploadedSize: 0,
      // 20261026-陈伟华：目录在任务创建时快照下来，后续并发覆盖实例字段也不影响本任务
      parentId: parentId ?? this.parentId
    };

    try {
      // 20261115-chenweihua：P0-04 全文 SHA-256（流式），秒传与续传都以它为键
      const fileHash = await this.calculateFileHash(file);
      task.fileHash = fileHash;

      // 检查是否秒传（fe/file/slice/quick-upload/check）
      if (this.enableDeduplication) {
        const { quickUpload } = await this.quickUploadCheck(file, fileHash, task.parentId ?? null);
        if (quickUpload) {
          task.isDuplicate = true;
          task.status = 'completed';
          task.progress = 100;
          this.tasks.set(taskId, task);
          this.options.onComplete?.(task);
          return task;
        }
      }

      // 创建分片
      task.chunks = this.createChunks(file);
      task.totalChunks = task.chunks.length;

      // 20261115-chenweihua：P0-03 初始化上传会话取 uploadId；sliceSize 与前端分片一致，
      // 后端据此建 Redis 上下文并校验目标目录归属（P0-11）
      const chunkSize = this.calculateChunkSize(file.size);
      const { uploadId, uploadedSlices } = await this.initUpload({
        file,
        fileHash,
        parentId: task.parentId ?? null,
        sliceSize: chunkSize,
        chunkTotal: task.totalChunks
      });
      task.uploadId = uploadId;
      // 会话内已传分片（续传）直接标记完成
      uploadedSlices.forEach(idx => {
        const chunk = task.chunks.find(c => c.index === idx);
        if (chunk) {
          chunk.status = 'completed';
          task.uploadedChunks++;
          task.uploadedSize += chunk.size;
        }
      });

      this.tasks.set(taskId, task);

      // 添加到队列
      this.uploadQueue.push(taskId);
      this.processQueue();

      return task;
    } catch (error) {
      task.status = 'error';
      task.errorMessage = error instanceof Error ? error.message : '任务初始化失败';
      this.tasks.set(taskId, task);
      this.options.onError?.(task, error as Error);
      return task;
    }
  }

  /**
   * 增强的队列处理（带动态并发调整）
   */
  private async processQueue() {
    // 动态调整并发数
    this.adjustConcurrency();

    while (this.uploadQueue.length > 0 && this.activeUploads < this.maxConcurrent) {
      const taskId = this.uploadQueue.shift();
      if (taskId) {
        this.activeUploads++;
        this.processTask(taskId).finally(() => {
          this.activeUploads--;
          this.processQueue();
        });
      }
    }
  }

  /**
   * 增强的任务处理
   * 20261115-chenweihua：P0-03 抽出 ensureUploadSession / recordChunkProgress，降低单方法复杂度
   */
  private async processTask(taskId: string) {
    const task = this.tasks.get(taskId);
    if (!task || task.status === 'paused') return;

    try {
      task.status = 'uploading';
      task.startTime = Date.now();
      task.lastUpdateTime = Date.now();
      task.lastUploadedSize = task.uploadedSize;

      await this.ensureUploadSession(task);

      // 检查断点续传
      if (this.enableResume) {
        await this.checkResume(task);
      }

      // 更新初始进度
      task.progress = Math.round((task.uploadedChunks / task.totalChunks) * 100);
      this.options.onProgress?.(task);

      // 上传分片
      for (let i = 0; i < task.chunks.length; i++) {
        if (currentStatus(task) === 'paused') break;

        const chunk = task.chunks[i];
        if (chunk.status === 'completed') continue;

        chunk.status = 'uploading';
        await this.uploadChunkWithRetry(chunk, task.file, { taskId, uploadId: task.uploadId! });

        if (currentStatus(chunk) === 'completed') {
          this.recordChunkProgress(task, chunk);
        }
      }

      // 所有分片上传完成，合并
      if (currentStatus(task) !== 'paused' && task.uploadedChunks === task.totalChunks) {
        const mergeResult = await this.mergeChunks(task.uploadId!, task.parentId ?? this.parentId);
        task.status = 'completed';
        task.progress = 100;
        task.speed = 0;
        // 将合并结果附加到任务中，供回调使用
        (task as any).mergeResult = mergeResult;
        this.options.onComplete?.(task);
      }
    } catch (error) {
      task.status = 'error';
      task.speed = 0;
      task.errorMessage = error instanceof Error ? error.message : '上传失败';
      // 20260909-陈伟华：新增错误类型识别
      task.errorType = this.classifyError(error);
      this.options.onError?.(task, error as Error);
    }
  }

  /**
   * 20261115-chenweihua：P0-03 保障上传会话——全文哈希 + init 取 uploadId（缺失时重建）。
   */
  private async ensureUploadSession(task: UploadTask): Promise<void> {
    if (!task.fileHash) {
      task.fileHash = await this.calculateFileHash(task.file);
    }
    if (!task.uploadId) {
      const init = await this.initUpload({
        file: task.file,
        fileHash: task.fileHash,
        parentId: task.parentId ?? null,
        sliceSize: this.calculateChunkSize(task.file.size),
        chunkTotal: task.totalChunks
      });
      task.uploadId = init.uploadId;
    }
  }

  /**
   * 20261115-chenweihua：P0-03 单分片完成后的进度/速度更新（从 processTask 抽出）。
   */
  private recordChunkProgress(task: UploadTask, chunk: Chunk): void {
    task.uploadedChunks++;
    task.uploadedSize += chunk.size;
    task.progress = Math.round((task.uploadedChunks / task.totalChunks) * 100);

    const now = Date.now();
    const timeDiff = (now - task.lastUpdateTime!) / 1000; // 秒
    if (timeDiff > 0) {
      const sizeDiff = task.uploadedSize - (task.lastUploadedSize ?? 0);
      task.speed = Math.round(sizeDiff / timeDiff); // 字节/秒
      task.lastUpdateTime = now;
      task.lastUploadedSize = task.uploadedSize;
    }

    this.options.onProgress?.(task);
  }

  /**
   * 20260909-陈伟华：分类错误类型，用于提供更具体的错误提示
   */
  private classifyError(error: any): UploadErrorType {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();
      const name = error.name.toLowerCase();

      // 网络错误
      if (name.includes('network') || message.includes('network') || message.includes('fetch')) {
        return UploadErrorType.NETWORK_ERROR;
      }

      // 超时错误
      if (name.includes('timeout') || message.includes('timeout') || error.name === 'AbortError') {
        return UploadErrorType.TIMEOUT_ERROR;
      }

      // 文件过大错误
      if (message.includes('size') || message.includes('large') || message.includes('exceed')) {
        return UploadErrorType.FILE_TOO_LARGE;
      }

      // 权限错误
      if (message.includes('permission') || message.includes('unauthorized') || message.includes('forbidden')) {
        return UploadErrorType.PERMISSION_ERROR;
      }

      // 服务器错误
      if (message.includes('server') || message.includes('500') || message.includes('502') || message.includes('503')) {
        return UploadErrorType.SERVER_ERROR;
      }
    }

    return UploadErrorType.UNKNOWN_ERROR;
  }

  /**
   * 增强的带重试的分片上传（带性能监控）
   */
  private async uploadChunkWithRetry(
    chunk: Chunk,
    file: File,
    ctx: { taskId: string; uploadId: string }
  ): Promise<void> {
    const { taskId } = ctx;
    for (let retry = 0; retry <= this.maxRetries; retry++) {
      const startTime = Date.now();
      try {
        await this.uploadChunk(chunk, file, ctx);
        const duration = Date.now() - startTime;

        // 记录上传性能
        this.adjustRateLimit(taskId, true, duration);

        chunk.status = 'completed';
        return;
      } catch (error) {
        const duration = Date.now() - startTime;
        chunk.retryCount++;

        // 记录失败性能
        this.adjustRateLimit(taskId, false, duration);

        if (retry === this.maxRetries) {
          chunk.status = 'error';
          throw error;
        }
        // 指数退避重试，增加随机性避免雷群效应
        const backoffTime = 2 ** retry * 1000 + Math.random() * 1000;
        await new Promise(resolve => setTimeout(resolve, backoffTime));
      }
    }
  }

  /**
   * 20261115-chenweihua：P0-03 断点续传检查改走 fe/file/slice/uploaded（uploadId 为键）。
   * 后端 Redis Set 原子读已传分片索引（丢失时回退 DB），重启/多实例进度不丢。
   * 原 admin/file_upload/check-resume 只查内存 ConcurrentHashMap，重启即丢。
   */
  private async checkResume(task: UploadTask): Promise<void> {
    if (!task.uploadId) return;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const response = await fetch(`/dev-api/fe/file/slice/uploaded?uploadId=${encodeURIComponent(task.uploadId)}`, {
        method: 'GET',
        headers: authHeaders(),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.warn('断点续传检查失败:', response.status);
        return;
      }

      const result = await response.json();
      const uploadedChunks: number[] = Array.isArray(result.data) ? result.data : [];
      uploadedChunks.forEach((chunkIndex: number) => {
        const chunk = task.chunks.find(c => c.index === chunkIndex);
        if (chunk && chunk.status !== 'completed') {
          chunk.status = 'completed';
          task.uploadedChunks++;
          task.uploadedSize += chunk.size;
        }
      });
      task.progress = Math.round((task.uploadedChunks / task.totalChunks) * 100);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.warn('断点续传检查超时');
      } else {
        console.error('检查断点续传失败:', error);
      }
    }
  }

  /**
   * 增强的暂停上传
   */
  pauseTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (task && task.status === 'uploading') {
      task.status = 'paused';
      // 取消所有进行中的分片上传
      for (let i = 0; i < task.chunks.length; i++) {
        const controller = this.abortControllers.get(`${taskId}-${i}`);
        if (controller) {
          controller.abort();
        }
      }
      return true;
    }
    return false;
  }

  /**
   * 增强的恢复上传
   */
  resumeTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (task && task.status === 'paused') {
      task.status = 'uploading';
      this.uploadQueue.push(taskId);
      this.processQueue();
      return true;
    }
    return false;
  }

  /**
   * 增强的取消上传
   * 20261115-chenweihua：P0-03 通知后端 fe/file/slice/cancel 清理分片目录 + Redis + DB，
   * 避免已取消任务的分片残留占盘（fire-and-forget，不阻塞本地取消）
   */
  cancelTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (task) {
      task.status = 'error';
      task.errorMessage = '用户取消上传';
      // 取消所有进行中的分片上传
      for (let i = 0; i < task.chunks.length; i++) {
        const controller = this.abortControllers.get(`${taskId}-${i}`);
        if (controller) {
          controller.abort();
        }
      }
      if (task.uploadId) {
        const params = new URLSearchParams({ uploadId: task.uploadId });
        fetch(`/dev-api/fe/file/slice/cancel?${params.toString()}`, {
          method: 'POST',
          headers: authHeaders()
        }).catch(err => console.warn('通知后端取消上传失败:', err));
      }
      this.tasks.delete(taskId);
      return true;
    }
    return false;
  }

  /**
   * 获取任务状态
   */
  getTask(taskId: string): UploadTask | undefined {
    return this.tasks.get(taskId);
  }

  /**
   * 获取所有任务
   */
  getAllTasks(): UploadTask[] {
    return Array.from(this.tasks.values());
  }

  /**
   * 清理已完成的任务
   */
  clearCompletedTasks(): void {
    Array.from(this.tasks.entries()).forEach(([id, task]) => {
      if (task.status === 'completed' || task.status === 'error') {
        this.tasks.delete(id);
      }
    });
  }

  /**
   * 重置上传器
   */
  reset(): void {
    // 取消所有进行中的上传
    this.abortControllers.forEach(controller => controller.abort());
    this.abortControllers.clear();
    this.tasks.clear();
    this.uploadQueue = [];
    this.activeUploads = 0;
    this.rateLimiter.clear();
    this.lastUploadTime.clear();
  }

  /**
   * 获取上传统计信息
   */
  getUploadStats(): {
    totalTasks: number;
    activeTasks: number;
    completedTasks: number;
    failedTasks: number;
    uploadedBytes: number;
    averageSpeed: number;
  } {
    const tasks = this.getAllTasks();
    const activeTasks = tasks.filter(t => t.status === 'uploading').length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const failedTasks = tasks.filter(t => t.status === 'error').length;
    const uploadedBytes = tasks.reduce((sum, t) => sum + t.uploadedSize, 0);

    // 计算平均速度
    const activeTasksWithSpeed = tasks.filter(t => t.status === 'uploading' && t.speed > 0);
    const averageSpeed =
      activeTasksWithSpeed.length > 0
        ? activeTasksWithSpeed.reduce((sum, t) => sum + t.speed, 0) / activeTasksWithSpeed.length
        : 0;

    return {
      totalTasks: tasks.length,
      activeTasks,
      completedTasks,
      failedTasks,
      uploadedBytes,
      averageSpeed
    };
  }

  /**
   * 动态调整并发数（根据网络状况）
   */
  private adjustConcurrency(): void {
    const stats = this.getUploadStats();
    const averageSpeed = stats.averageSpeed;

    // 根据平均速度动态调整并发数
    if (averageSpeed > 5 * 1024 * 1024) {
      // 速度 > 5MB/s，增加并发
      this.maxConcurrent = Math.min(this.maxConcurrent + 1, 6);
    } else if (averageSpeed < 1 * 1024 * 1024) {
      // 速度 < 1MB/s，减少并发
      this.maxConcurrent = Math.max(this.maxConcurrent - 1, 1);
    }
  }

  /**
   * 格式化字节数
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${Math.round((bytes / k ** i) * 100) / 100} ${sizes[i]}`;
  }
}

// 创建全局实例
export const chunkedUploader = new ChunkedUploader();
