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
