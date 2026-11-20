/*
 * 20261120-chenweihua：改为按子路径引入 crypto-js，避免整包进入首屏。
 *
 * 【原写法的问题】`import CryptoJS from 'crypto-js'` 走的是 crypto-js 的 CJS 总入口，
 * 该入口 require 了 AES/DES/TripleDES/RC4/Rabbit/SHA/MD5/PBKDF2 等全部算法
 * （原始体积约 242KB）。而本文件是通过 packages/utils 的 barrel（index.ts）对外导出的，
 * 只要有人 `import { nanoid } from '@sa/utils'`（packages/axios 就是这么写的，且在首屏链路上），
 * 整包 crypto-js 就会被拖进入口 chunk，所有页面都得为它多下载、多解析一次。
 *
 * 【改法】只取用到的两个子路径：aes（含 core / cipher-core / md5 / evpkdf 等必要依赖）
 * 与 enc-utf8（解密后按 UTF-8 还原字符串）。Rollup 不再需要打包其余算法，
 * 对外 API（Crypto 类的 encrypt/decrypt）与密文格式完全不变。
 */
import AES from 'crypto-js/aes';
import Utf8 from 'crypto-js/enc-utf8';

export class Crypto<T extends object> {
  /** Secret */
  secret: string;

  constructor(secret: string) {
    this.secret = secret;
  }

  encrypt(data: T): string {
    const dataString = JSON.stringify(data);
    // AES.encrypt 默认输出 OpenSSL 格式密文（与改造前一致，历史密文仍可解）
    const encrypted = AES.encrypt(dataString, this.secret);
    return encrypted.toString();
  }

  decrypt(encrypted: string) {
    const decrypted = AES.decrypt(encrypted, this.secret);
    const dataString = decrypted.toString(Utf8);
    try {
      return JSON.parse(dataString) as T;
    } catch {
      // avoid parse error
      return null;
    }
  }
}
