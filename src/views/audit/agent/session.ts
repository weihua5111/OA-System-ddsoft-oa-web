/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W3 —— 会话/任务 UI 记录存储。
 *
 * v1.1 附录 B.1/G2：默认【纯内存】存储（模块实例内数组，最近 N=20 条），
 * 不探测、不访问任何浏览器全局持久化对象；W5 workspace 会话同样为内存态。
 * 仅在测试中可通过构造参数注入符合 Storage 接口的内存假实现。
 *
 * 边界：只保存 UI 态摘要（prompt/runId/summary/blocks 摘要/时间），
 * 不写业务事实、不存完整能力结果与审批参数。
 */

/** 逻辑命名空间常量：仅用于注入 Storage 时的 key，不用于访问任何全局存储 */
export const SESSION_STORAGE_KEY = 'audit-ai-native-sessions';
export const SESSION_MAX_ITEMS = 20;

export interface SessionBlockSummary {
  id: string;
  type: string;
  title?: string;
}

export interface SessionSummary {
  id: string;
  runId: string;
  prompt: string;
  summary?: string;
  status?: string;
  blocksSummary: SessionBlockSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionStoreOptions {
  /** 逻辑命名空间 key（注入 storage 时使用） */
  key?: string;
  max?: number;
  /**
   * 可选存储注入（主要供测试）：显式传入 Storage 实现时才读写；
   * 缺省或 null 均为纯内存，绝不探测全局对象。
   */
  storage?: Storage | null;
  now?: () => string;
}

export class SessionStore {
  private readonly key: string;
  private readonly max: number;
  private readonly storage: Storage | null;
  private readonly nowFn: () => string;
  private items: SessionSummary[] = [];

  constructor(options: SessionStoreOptions = {}) {
    this.key = options.key ?? SESSION_STORAGE_KEY;
    this.max = options.max ?? SESSION_MAX_ITEMS;
    // 仅使用显式注入的存储；undefined/null 一律内存态（不做任何全局探测）
    this.storage = options.storage ?? null;
    this.nowFn = options.now ?? (() => new Date().toISOString());
    this.load();
  }

  private load(): void {
    if (!this.storage) {
      this.items = [];
      return;
    }
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) {
        this.items = [];
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      this.items = Array.isArray(parsed) ? (parsed as SessionSummary[]) : [];
    } catch {
      this.items = [];
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.key, JSON.stringify(this.items.slice(0, this.max)));
    } catch {
      /* 注入存储不可写时仅保留内存态，不影响运行时 */
    }
  }

  /** 最新在前 */
  list(): SessionSummary[] {
    return this.items.map(item => ({ ...item, blocksSummary: [...item.blocksSummary] }));
  }

  /** 按会话 id 或 runId 查询 */
  get(idOrRunId: string): SessionSummary | undefined {
    const found = this.items.find(item => item.id === idOrRunId || item.runId === idOrRunId);
    return found ? { ...found, blocksSummary: [...found.blocksSummary] } : undefined;
  }

  /** 新增或按 runId 覆盖更新；返回存储后的记录 */
  add(input: Omit<SessionSummary, 'id' | 'createdAt' | 'updatedAt' | 'blocksSummary'> &
    Partial<Pick<SessionSummary, 'id' | 'createdAt' | 'updatedAt' | 'blocksSummary'>>): SessionSummary {
    const now = this.nowFn();
    const existing = input.runId ? this.items.find(item => item.runId === input.runId) : undefined;
    if (existing) {
      existing.prompt = input.prompt;
      existing.summary = input.summary ?? existing.summary;
      existing.status = input.status ?? existing.status;
      existing.blocksSummary = input.blocksSummary ?? existing.blocksSummary;
      existing.updatedAt = now;
      this.persist();
      return { ...existing, blocksSummary: [...existing.blocksSummary] };
    }

    const record: SessionSummary = {
      id: input.id ?? `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      runId: input.runId,
      prompt: input.prompt,
      summary: input.summary,
      status: input.status,
      blocksSummary: input.blocksSummary ?? [],
      createdAt: input.createdAt ?? now,
      updatedAt: input.updatedAt ?? now
    };
    this.items.unshift(record);
    if (this.items.length > this.max) this.items = this.items.slice(0, this.max);
    this.persist();
    return { ...record, blocksSummary: [...record.blocksSummary] };
  }

  /** 按 id 或 runId 删除 */
  remove(idOrRunId: string): boolean {
    const index = this.items.findIndex(item => item.id === idOrRunId || item.runId === idOrRunId);
    if (index < 0) return false;
    this.items.splice(index, 1);
    this.persist();
    return true;
  }

  clear(): void {
    this.items = [];
    if (this.storage) {
      try {
        this.storage.removeItem(this.key);
      } catch {
        /* ignore */
      }
    }
  }
}

export function createSessionStore(options?: SessionStoreOptions): SessionStore {
  return new SessionStore(options);
}
