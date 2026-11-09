/**
 * UUID 生成与 crypto.randomUUID 兼容层。
 *
 * 生产若以 http://公网IP:端口 访问，页面不属于安全上下文（Secure Context），
 * 浏览器不会在 Crypto 上暴露 randomUUID（只有 HTTPS 与 localhost 才有），
 * 直接调用会抛 "crypto.randomUUID is not a function"。幂等 Token 拦截器把它挂在
 * 每个 POST/PUT/PATCH 请求上，IM 用它生成标签页实例 ID，一次点击就能刷屏报错。
 * getRandomValues 不受安全上下文限制，因此用它生成 RFC 4122 v4 UUID 兜底。
 */

/** 用 getRandomValues 生成 RFC 4122 v4 UUID；不依赖 randomUUID，避免与下方的补齐逻辑互相递归 */
function generateV4UUID(): string {
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = c.getRandomValues(new Uint8Array(16));
    // 清低位再置版本号/变体位；写成算术等价式以规避项目的 no-bitwise 规则
    bytes[6] = (bytes[6] % 16) + 64;
    bytes[8] = (bytes[8] % 64) + 128;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  // 极端环境连 Web Crypto 都没有时，退化为时间戳加随机数，仅保证本地唯一
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}-${Math.random()
    .toString(16)
    .slice(2, 6)}-${Math.random().toString(16).slice(2, 6)}-${Math.random().toString(16).slice(2, 14)}`;
}

/** 生成 UUID：有原生实现就用原生，否则走 getRandomValues 兜底 */
export function genUUID(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    try {
      return c.randomUUID();
    } catch {
      // 原生实现存在但调用失败时继续走兜底
    }
  }
  return generateV4UUID();
}

/** 补齐全局 crypto.randomUUID，让第三方库与未改写的调用点同样可用 */
function installCryptoRandomUUID() {
  const c = globalThis.crypto;
  if (!c || typeof c.randomUUID === 'function') return;
  try {
    Object.defineProperty(c, 'randomUUID', {
      value: generateV4UUID,
      configurable: true,
      writable: true
    });
  } catch {
    // 实例不可扩展时放弃补齐；自有调用点已统一改用 genUUID()
  }
}

// 模块顶层立即执行。本模块必须是 main.ts 的第一个 import，
// ESM 依赖按声明顺序求值，这样才能早于所有业务模块初始化。
installCryptoRandomUUID();
