/**
 * 20260106-陈伟华-SSO认证API
 * 用于检测用户是否已在Trunk项目中登录
 */

import request from '@/views/design/utils/request';

/**
 * 20260106-陈伟华-验证SSO登录状态
 * 调用后端SSO验证接口，检查Cookie中的Token是否有效
 *
 * @returns 用户信息或错误信息
 */
/**
 * 20260810-陈伟华-修复：SSO 接口真实路径在 /sso/api/*（SsoAuthController 标注 @RequestMapping("/sso")，
 * 内部方法 @PostMapping("/api/verify")、@PostMapping("/api/logout")）。
 * 前端历史写的是 /api/sso/verify、/api/sso/logout，后端根本不存在该路径（vite 9527 找不到 → 404）。
 * 注意：vite proxy 中 /sso 路径已被代理到 VITE_SSO_URL（本项目后端 8083），所以这里直接走 /sso/api/* 即可。
 *
 * 同时纠正 method：后端 SSO 接口都是 @PostMapping，前端原本是 get，按 REST 应当改为 post。
 */
export function verifySsoLogin() {
  return request({
    url: '/sso/api/verify',
    method: 'post',
    withCredentials: true,
    silenceError: true
  });
}

/**
 * 20260810-陈伟华-修复：见上方说明
 */
export function ssoLogout() {
  return request({
    url: '/sso/api/logout',
    method: 'post',
    withCredentials: true,
    silenceError: true
  });
}
