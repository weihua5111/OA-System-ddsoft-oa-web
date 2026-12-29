// 20261229-chenweihua：幂等 key 持久化存储（localStorage：expense-ai-idempotency）。
// 约束：读写异常时降级为本次会话内存态，不阻塞业务；agent 层保持纯 TS，不直接触碰 DOM。
import type { IdempotencyRecord, IdempotencyStore } from '../agent/approval';

export const IDEMPOTENCY_STORAGE_KEY = 'expense-ai-idempotency';

function readAll(): Record<string, IdempotencyRecord> {
  try {
    const raw = localStorage.getItem(IDEMPOTENCY_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, IdempotencyRecord>;
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, IdempotencyRecord>): void {
  try {
    localStorage.setItem(IDEMPOTENCY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // localStorage 不可用时仅保留内存态，不中断写链路
  }
}

export function createLocalIdempotencyStore(): IdempotencyStore {
  return {
    get(key: string): IdempotencyRecord | undefined {
      return readAll()[key];
    },
    set(record: IdempotencyRecord): void {
      const map = readAll();
      map[record.key] = record;
      writeAll(map);
    },
    all(): IdempotencyRecord[] {
      return Object.values(readAll());
    }
  };
}
