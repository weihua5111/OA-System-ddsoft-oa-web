/**
 * 插件 RPC 分发：权限、限流、载荷上限。不创建 iframe。
 * 20260919-chenweihua
 */

import {
  PLUGIN_MAX_BYTES,
  PLUGIN_MAX_CALLS,
  type PluginPermission,
  type PluginResponse,
  methodPermission,
  parseCrash,
  parseRequest,
  payloadTooLarge
} from './protocol';

export interface PluginApi {
  getSelection(): unknown;
  getNodeById(id: string): unknown;
  getPageNodes(): unknown;
  getDocumentMeta(): unknown;
  createNode(input: unknown): string;
  updateNode(id: string, patch: unknown): void;
  deleteNode(id: string): void;
  setSelection(ids: string[]): void;
  notify(message: string): void;
  /** 把本会话已发生的文档改动收成一条撤销。 */
  commit(): void;
}

export interface SessionLimits {
  maxCalls: number;
  maxBytes: number;
}

const DEFAULT_LIMITS: SessionLimits = { maxCalls: PLUGIN_MAX_CALLS, maxBytes: PLUGIN_MAX_BYTES };

/**
 * 一次插件运行。写操作计入 writes，commit 把计数清零，避免空提交。
 */
export class PluginSession {
  calls = 0;
  writes = 0;
  stopped = false;

  constructor(
    private readonly api: PluginApi,
    private readonly permissions: readonly PluginPermission[],
    private readonly limits: SessionLimits = DEFAULT_LIMITS,
    private readonly onCrash?: (message: string) => void
  ) {}

  stop(): void {
    this.stopped = true;
  }

  /** 处理插件消息。崩溃返回 null，由宿主拆掉 iframe。 */
  accept(raw: unknown): PluginResponse | null {
    if (this.stopped) return null;
    const crash = parseCrash(raw);
    if (crash) {
      this.stopped = true;
      this.onCrash?.(crash.message);
      return null;
    }
    const req = parseRequest(raw);
    if (!req) {
      const id =
        raw && typeof raw === 'object' && typeof (raw as { id?: unknown }).id === 'number'
          ? (raw as { id: number }).id
          : 0;
      return { kind: 'res', id, ok: false, error: '消息格式无效' };
    }
    this.calls += 1;
    if (this.calls > this.limits.maxCalls) {
      return { kind: 'res', id: req.id, ok: false, error: 'API 调用超过上限' };
    }
    if (payloadTooLarge(req.params, this.limits.maxBytes)) {
      return { kind: 'res', id: req.id, ok: false, error: '请求过大' };
    }
    const need = methodPermission(req.method);
    if (!need) return { kind: 'res', id: req.id, ok: false, error: '未知方法' };
    if (need !== 'open' && !this.permissions.includes(need)) {
      return { kind: 'res', id: req.id, ok: false, error: 'permission denied' };
    }
    try {
      const result = this.invoke(req.method, req.params);
      if (payloadTooLarge(result, this.limits.maxBytes)) {
        return { kind: 'res', id: req.id, ok: false, error: '返回值超过 4MB' };
      }
      return { kind: 'res', id: req.id, ok: true, result };
    } catch (error) {
      const message = error instanceof Error ? error.message : '插件调用失败';
      return { kind: 'res', id: req.id, ok: false, error: message };
    }
  }

  private invoke(method: string, params: unknown): unknown {
    switch (method) {
      case 'getSelection':
        return this.api.getSelection();
      case 'getNodeById':
        return this.api.getNodeById(readId(params));
      case 'getPageNodes':
        return this.api.getPageNodes();
      case 'getDocumentMeta':
        return this.api.getDocumentMeta();
      case 'createNode': {
        const id = this.api.createNode(params);
        this.writes += 1;
        return id;
      }
      case 'updateNode': {
        const bag = asRecord(params);
        this.api.updateNode(readId(bag.id), bag.patch);
        this.writes += 1;
        return true;
      }
      case 'deleteNode':
        this.api.deleteNode(readId(params));
        this.writes += 1;
        return true;
      case 'setSelection': {
        // 选中要 write 权限，但不进文档撤销，不算 commit 计次
        if (!Array.isArray(params) || params.some(item => typeof item !== 'string')) {
          throw new Error('选中参数必须是 id 数组');
        }
        this.api.setSelection(params);
        return true;
      }
      case 'notify': {
        const text = typeof params === 'string' ? params : '';
        if (!text.trim() || text.length > 200) throw new Error('提示内容无效');
        this.api.notify(text);
        return true;
      }
      case 'commit': {
        if (this.writes === 0) throw new Error('没有可提交的修改');
        this.api.commit();
        const steps = this.writes;
        this.writes = 0;
        return { steps };
      }
      default:
        throw new Error('未知方法');
    }
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('参数无效');
  return value as Record<string, unknown>;
}

function readId(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.includes('::')) {
    throw new Error('节点 id 无效');
  }
  return value;
}
