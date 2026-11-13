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
 *   2. 更换密钥会使**旧模板数据无法解密**，请在版本升级说明中提示用户重新导出；
 *      未配置该变量时沿用旧值 'yft-design'，以保证存量数据可读（向后兼容）。
 */
const CRYPTO_KEY = import.meta.env.VITE_DESIGN_CRYPTO_KEY || 'yft-design';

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
  const bytes = AES.decrypt(ciphertext, CRYPTO_KEY);
  return bytes.toString(Utf8);
};

export const zip = (str: string) => {
  const arr = deflate(str, { gzip: true } as any);
  const ret = btoa(String.fromCharCode.apply(null, arr as any));
  return ret;
};

export const unzip = (b64Data: string) => {
  let strData = atob(b64Data);
  const charData = strData.split('').map(function (x) {
    return x.charCodeAt(0);
  });
  const binData = new Uint8Array(charData);
  const data = inflate(binData);
  strData = new TextDecoder('utf-8').decode(data);
  return JSON.parse(strData);
};
