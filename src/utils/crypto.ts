import CryptoJS from 'crypto-js';

/**
 * 随机生成32位的字符串
 *
 * 20261016 安全修复：Math.random() 不是 CSPRNG（种子空间小、序列可预测），
 * 由其生成的 AES 会话密钥存在被预测的风险。改用 crypto.getRandomValues，
 * 输出格式（32 位字母数字）保持不变，与后端密钥解析逻辑兼容。
 * 取模前做拒绝采样，消除 256 % 62 带来的微小偏置。
 *
 * @returns {string}
 */
const generateRandomString = () => {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const charactersLength = characters.length;
  const rejectAbove = 256 - (256 % charactersLength);
  let result = '';
  while (result.length < 32) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (result.length >= 32) break;
      if (byte < rejectAbove) {
        result += characters.charAt(byte % charactersLength);
      }
    }
  }
  return result;
};

/**
 * 随机生成aes 密钥
 *
 * @returns {string}
 */
export const generateAesKey = () => {
  return CryptoJS.enc.Utf8.parse(generateRandomString());
};

/**
 * 加密base64
 *
 * @returns {string}
 */
export const encryptBase64 = (str: CryptoJS.lib.WordArray) => {
  return CryptoJS.enc.Base64.stringify(str);
};

/** 解密base64 */
export const decryptBase64 = (str: string) => {
  return CryptoJS.enc.Base64.parse(str);
};

/**
 * 使用密钥对数据进行加密
 *
 * ⚠️ 生产部署前必读（详见 docs/安全部署指南.md 第 2 节）
 *
 * 当前使用 **AES-ECB**：无 IV、相同明文块恒定出相同密文块，不具备语义安全
 * （攻击者可从密文中看出「哪两段明文相同」，在结构化 JSON 请求体上有可利用的模式）。
 * 之所以保留 ECB，是因为它必须与后端 RuoYi `CryptoFilter` 的解密格式逐字节对齐，
 * **单方面改成 GCM/CBC 会导致后端解不开**。
 *
 * 生产建议：随「接口加密架构决策」一并处理 —— 要么后端同步改为 GCM（需双方同时
 * 发版并约定 IV 传递方式），要么按部署指南退役整条前端加解密链路、传输安全交给
 * TLS。在改完之前，`VITE_APP_ENCRYPT` 保持 N 是更稳妥的选择。
 *
 * @param message
 * @param aesKey
 * @returns {string}
 */
export const encryptWithAes = (message: string, aesKey: CryptoJS.lib.WordArray) => {
  const encrypted = CryptoJS.AES.encrypt(message, aesKey, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7
  });
  return encrypted.toString();
};

/**
 * 使用密钥对数据进行解密
 *
 * @param message
 * @param aesKey
 * @returns {string}
 */
export const decryptWithAes = (message: string, aesKey: CryptoJS.lib.WordArray) => {
  const decrypted = CryptoJS.AES.decrypt(message, aesKey, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7
  });
  return decrypted.toString(CryptoJS.enc.Utf8);
};
