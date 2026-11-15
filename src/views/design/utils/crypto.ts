import { AES, Utf8 } from 'crypto-es';
// 20261113-chenweihua：pako 3.x 的 ESM 只有命名导出、无 default（2.x 才有），
// 技术栈升级（d541e873）后默认导入直接炸掉生产构建（rollup "default is not exported"）
import { deflate, inflate } from 'pako';

/**
 * 设计器模板/剪贴板数据的对称加密密钥
 *
 * ⚠️ 生产部署前必读（详见 docs/安全部署指南.md 第 4 节）
 *
 * 该密钥用于 encrypt/decrypt 设计器模板数据与剪贴板内容（useHandleTemplate /
 * clipboard），是**硬编码在源码里的对称密钥**：任何拿到前端产物或本仓库的人都能
 * 直接读出它，进而解密他人导出的模板、或伪造模板数据诱导他人导入。它只防「顺手
 * 看一眼明文」，不提供真正的保密性。
 *
 * 生产处理建议：
 *   1. 通过 `VITE_DESIGN_CRYPTO_KEY` 注入独立的强密钥（32 位以上随机串），
 *      构建期注入即可，不要写在仓库里；注意该值同样会被 Vite 内联进产物，
 *      若模板需跨租户保密，应改由后端加密（见部署指南）。
 *   2. 更换密钥会使**旧模板数据无法解密**；decrypt 会自动回退到旧公钥读历史数据。
 *
 * 20261114（开源前独立安全审计 M5）：**删除硬编码公开密钥 'yft-design' 作为默认值**。
 * 旧值随源码/产物公开，任何人都能解密他人导出的模板或伪造模板诱导导入。
 * 现在未配置 VITE_DESIGN_CRYPTO_KEY 时，改用「每台浏览器生成一次的随机密钥」
 * （存 localStorage），攻击者无法从公开仓库推出它；历史密文仍用旧值兼容读取。
 * 代价：未配置统一密钥时，导出的模板不能跨浏览器/跨设备粘贴——这是刻意的安全取舍，
 * 需要跨设备共享的部署请显式配置 VITE_DESIGN_CRYPTO_KEY（并接受该值会内联进产物）。
 */

/** 旧版公开密钥，仅用于解密历史数据，绝不用于新的加密输出 */
const LEGACY_CRYPTO_KEY = 'yft-design';
const RANDOM_KEY_STORAGE = 'design_crypto_key_v2';

function randomKey(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function resolveCryptoKey(): string {
  const configured = String(import.meta.env.VITE_DESIGN_CRYPTO_KEY || '').trim();
  if (configured) return configured;
  try {
    let key = localStorage.getItem(RANDOM_KEY_STORAGE);
    if (!key) {
      key = randomKey();
      localStorage.setItem(RANDOM_KEY_STORAGE, key);
    }
    return key;
  } catch {
    // localStorage 被禁用：退化为本次页面会话随机密钥（刷新后无法解密本次复制的内容）
    return randomKey();
  }
}

const CRYPTO_KEY = resolveCryptoKey();

if (import.meta.env.PROD && !String(import.meta.env.VITE_DESIGN_CRYPTO_KEY || '').trim()) {
  // eslint-disable-next-line no-console
  console.warn(
    '[design] 未配置 VITE_DESIGN_CRYPTO_KEY，模板剪贴板使用本机随机密钥：' +
      '导出的模板无法跨浏览器粘贴；如需共享请显式配置（注意 VITE_ 值会内联进产物）'
  );
}

/**
 * 加密
 * @param msg 待加密字符串
 */
export const encrypt = (msg: string) => {
  return AES.encrypt(msg, CRYPTO_KEY).toString();
};

/**
 * 解密
 * @param ciphertext 待解密字符串
 */
export const decrypt = (ciphertext: string) => {
  // 20261114（审计 M5）：先试当前密钥，失败再试旧公开密钥读历史数据。
  // 旧密钥只出现在解密路径，永远不用于产生新的密文。
  const candidates = CRYPTO_KEY === LEGACY_CRYPTO_KEY ? [CRYPTO_KEY] : [CRYPTO_KEY, LEGACY_CRYPTO_KEY];
  for (const key of candidates) {
    try {
      const text = AES.decrypt(ciphertext, key).toString(Utf8);
      if (text) return text;
    } catch {
      // 密钥不对时 Utf8 解码会抛错，继续试下一个
    }
  }
  return '';
};

export const zip = (str: string) => {
  const arr = deflate(str, { gzip: true } as any);
  const ret = btoa(String.fromCharCode.apply(null, arr as any));
  return ret;
};

export const unzip = (b64Data: string) => {
  let strData = atob(b64Data);
  const charData = strData.split('').map(x => x.charCodeAt(0));
  const binData = new Uint8Array(charData);
  const data = inflate(binData);
  strData = new TextDecoder('utf-8').decode(data);
  return JSON.parse(strData);
};
