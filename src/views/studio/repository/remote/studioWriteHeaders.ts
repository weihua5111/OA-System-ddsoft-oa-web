/**
 * Studio REST 写请求统一请求头（含幂等键 X-Request-Key）。
 *
 * 20261227-chenweihua：后端 Studio REST 兼容入口（StudioRestActionSupport）从请求头
 * `X-Request-Key`（或查询参数 `requestKey`）读取外部幂等键，交给
 * StudioWriteActionGatewayAdapter 拼成 `studio-rest:<userId>:<key>` 进入 Action Gateway，
 * 与 /action/invoke 共用同一幂等、HITL、Outbox 与调用审计链。
 *
 * 前端在每个写请求发出时生成一次性 UUID（带 `studio-fe-` 前缀，便于审计区分来源）；
 * 同一次逻辑重放需要复用同一个 key 时由调用方显式传入 requestKey。
 * `repeatSubmit: false`（关闭请求层 5 秒防重提交，自动保存/防抖写必须）与
 * `Cache-Control: no-cache` 保持不变。
 */

export const STUDIO_REQUEST_KEY_HEADER = 'X-Request-Key';
export const STUDIO_REQUEST_KEY_PREFIX = 'studio-fe-';

/** 16 字节随机数的 RFC 4122 v4 UUID（crypto 不可用时退化为时间戳+随机串，仅作兜底） */
function randomUuid(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0'));
    return [
      hex.slice(0, 4).join(''),
      hex.slice(4, 6).join(''),
      hex.slice(6, 8).join(''),
      hex.slice(8, 10).join(''),
      hex.slice(10, 16).join('')
    ].join('-');
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 12)}`;
}

/** 生成一个新的 Studio 写请求幂等键（每次写请求一个，不超过后端 request_key 128 字符上限） */
export function newStudioRequestKey(): string {
  return `${STUDIO_REQUEST_KEY_PREFIX}${randomUuid()}`;
}

/** 写请求统一请求头：每次调用生成新幂等键；逻辑重放可传固定 requestKey 复用 */
export function studioWriteHeaders(requestKey: string = newStudioRequestKey()): Record<string, string | boolean> {
  return {
    repeatSubmit: false,
    'Cache-Control': 'no-cache',
    [STUDIO_REQUEST_KEY_HEADER]: requestKey
  };
}
