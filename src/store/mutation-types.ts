/**
 * 认证相关 localStorage key 常量（兼容旧系统迁移引用）
 *
 * 背景：旧系统前端通过 `Vue.ls.get(ACCESS_TOKEN)` 读写登录态；
 * 迁移至新系统后 `src/store/mutation-types` 模块未同步落地，导致
 * FormCreate / market / price / product 等页面按旧路径导入时构建失败。
 *
 * 本文件仅重建缺失的常量定义，key 取值与旧系统保持一致，
 * 保证 `Vue.ls.get(ACCESS_TOKEN)` 仍能读到既有登录态缓存。
 */

/** 访问令牌在 localStorage 中的存储键 */
export const ACCESS_TOKEN = 'ACCESS_TOKEN';

/** 用户信息在 localStorage 中的存储键 */
export const USER_INFO = 'USER_INFO';
