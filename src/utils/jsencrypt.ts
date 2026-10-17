import JSEncrypt from 'jsencrypt';
// 密钥对生成 http://web.chacuo.net/netrsakeypair

/**
 * ⚠️ 生产部署前必读（详见 docs/安全部署指南.md 第 2 节）
 *
 * 这两个值来自 `VITE_APP_RSA_PUBLIC_KEY` / `VITE_APP_RSA_PRIVATE_KEY`，而 VITE_ 前缀
 * 变量会被 Vite 在**构建时内联进 JS 产物**——浏览器里根本不存在「看不见的密钥」。
 * 后果是：任何下载了前端产物的人都能拿到本文件的 RSA 私钥，用它解密全部加密响应
 * （业务数据、令牌），并用公钥伪造请求体。**保密性与完整性双向归零**。
 *
 * 生产处理建议（按优先级）：
 *   1. 【推荐】架构修正：后端独持私钥，前端只留公钥做「请求单向加密」，响应不加密
 *      （响应保密性交给 TLS），删除 api-decrypt 链路与本文件的 decrypt 能力。
 *   2. 若必须保留双向加密：整对轮换密钥（openssl 生成 2048 位新密钥对），同时替换
 *      前端 env 与后端 application.yml 的 api-decrypt；轮换完成前保持
 *      `VITE_APP_ENCRYPT=N`，避免带着已泄露的密钥对外提供服务。
 *   3. 仓库自带的任何演示密钥对一律视为已泄露，不得用于生产。
 */

const publicKey = import.meta.env.VITE_APP_RSA_PUBLIC_KEY;

// 前端不建议存放私钥 不建议解密数据 因为都是透明的意义不大
// ⚠️ 同上：此处私钥会随产物分发，仅在上述架构修正完成前作为过渡实现存在。
const privateKey = import.meta.env.VITE_APP_RSA_PRIVATE_KEY;

// 加密
export const encrypt = (txt: string) => {
  const encryptor = new JSEncrypt();
  encryptor.setPublicKey(publicKey!); // 设置公钥
  return encryptor.encrypt(txt); // 对数据进行加密
};

// 解密
export const decrypt = (txt: string) => {
  const encryptor = new JSEncrypt();
  encryptor.setPrivateKey(privateKey!); // 设置私钥
  return encryptor.decrypt(txt); // 对数据进行解密
};
