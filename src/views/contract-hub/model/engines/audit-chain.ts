/**
 * 不可篡改审计链 —— 每条操作记录带前序哈希，任何改动都能被校验出来
 *
 * 依赖：无（纯逻辑）
 * 被依赖：详情动态审计分区、治理页审计轨迹
 * 约束：使用 Web Crypto 的 SHA-256 异步摘要；校验时逐条重算，
 *       任一环节 hash 或对 prevHash 的引用被改，verify 即返回 brokenAt。
 *       本期为前端演示链，后端接入后由服务端签名替换，但校验契约不变。
 */

export interface AuditEvent {
  seq: number;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  /** 敏感字段变更的可核对前后值 */
  field?: string;
  before?: string;
  after?: string;
  prevHash: string;
  hash: string;
}

export type AuditEventInput = Omit<AuditEvent, 'seq' | 'prevHash' | 'hash'>;

const GENESIS = '0'.repeat(64);

/** 稳定序列化：键排序，避免对象键顺序不同导致哈希漂移 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map(k => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(',')}}`;
}

/** 浏览器 SHA-256；非安全上下文回退到确定性哈希，保证演示可跑 */
async function digest(text: string): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle) {
    const bytes = new TextEncoder().encode(text);
    const hash = await cryptoObj.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // djb2 回退（纯乘加，无位运算），仅用于无 Web Crypto 的演示环境，长度补齐到 64 位
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h, 33) + text.charCodeAt(i);
  }
  return Math.abs(h).toString(16).padStart(8, '0').repeat(8).slice(0, 64);
}

/** 参与摘要的规范字段集：build 与 verify 必须共用，否则 undefined 键的有无会导致哈希漂移 */
function canonicalBase(e: AuditEventInput, seq: number, prevHash: string): Record<string, unknown> {
  return {
    seq,
    timestamp: e.timestamp,
    actor: e.actor,
    action: e.action,
    detail: e.detail,
    field: e.field ?? null,
    before: e.before ?? null,
    after: e.after ?? null,
    prevHash
  };
}

/** 逐条成链：第 n 条 hash = SHA256(seq + 内容 + prevHash) */
export async function buildAuditChain(inputs: AuditEventInput[]): Promise<AuditEvent[]> {
  const chain: AuditEvent[] = [];
  let prevHash = GENESIS;
  for (let i = 0; i < inputs.length; i += 1) {
    const base = { ...inputs[i], seq: i + 1, prevHash };
    // 哈希链必须串行：第 n 条依赖第 n-1 条的 hash，无法并行
    // eslint-disable-next-line no-await-in-loop
    const hash = await digest(stableStringify(canonicalBase(inputs[i], i + 1, prevHash)));
    const event: AuditEvent = { ...base, hash };
    chain.push(event);
    prevHash = hash;
  }
  return chain;
}

export interface AuditVerifyResult {
  valid: boolean;
  /** 第一条被篡改的记录序号，从 1 起；无则 null */
  brokenAt: number | null;
}

/** 校验链：重算每条 hash 并核对 prevHash 引用 */
export async function verifyAuditChain(chain: AuditEvent[]): Promise<AuditVerifyResult> {
  let prevHash = GENESIS;
  for (let i = 0; i < chain.length; i += 1) {
    const event = chain[i];
    // 校验同样必须串行：prevHash 由前一条决定
    // eslint-disable-next-line no-await-in-loop
    const expected = await digest(stableStringify(canonicalBase(event, event.seq, prevHash)));
    if (event.hash !== expected || event.prevHash !== prevHash) {
      return { valid: false, brokenAt: i + 1 };
    }
    prevHash = event.hash;
  }
  return { valid: true, brokenAt: null };
}
