// 20260327-陈伟华-兼容后端 API 代理配置
// 设计器（design）和 DDSoft Web 共用同一个后端 oajava，路径保持不变
// 20261125：老设计器（yft-design）已下线，此文件保留为通用兼容代理（工作流等模块仍在用）
import type { ProxyOptions } from 'vite';
import { FILE_MANAGER_PROXY_PATTERN } from '../../src/utils/service';

/**
 * 获取兼容后端代理配置
 *
 * 代理路径说明：
 * - /flowhost -> 后端 oajava（工作流 API，移除 /flowhost 前缀）
 * - /admin    -> 后端 oajava（context-path=/）
 * - /api      -> 后端 oajava（通用 API）
 * - /oauth    -> 后端 oajava（OAuth 认证）
 * - /config   -> 后端 oajava（配置接口）
 * - /sso      -> SSO Center
 * - /resource -> 静态资源（OSS 等）
 * - /filemanager -> 文件上传静态资源
 *
 * @param backendHost 后端服务地址（从 VITE_SERVICE_BASE_URL 读取）
 * @param ssoUrl SSO 统一登录中心地址（从 VITE_SSO_URL 读取）
 */
export function createCompatProxy(backendHost: string, ssoUrl: string): Record<string, ProxyOptions> {
  const proxy: Record<string, ProxyOptions> = {};

  // 20260430-工作流 API 代理：/flowhost/* -> 后端（移除 /flowhost 前缀）
  // 前端 workflow 模块使用 /flowhost 作为 API 基础路径
  proxy['/flowhost'] = {
    target: backendHost,
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/flowhost/, ''),
    secure: false
  };

  // SSO 认证（/api/sso -> /sso/api，/sso -> SSO Center）
  proxy['/api/sso'] = {
    target: backendHost,
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/sso/, '/sso/api'),
    secure: false
  };

  // 管理接口（/admin/xxx -> 后端，路径保持不变）
  proxy['/admin'] = {
    target: backendHost,
    changeOrigin: true,
    secure: false
  };

  // 通用 API（/api/xxx -> 后端，路径保持不变）
  proxy['/api'] = {
    target: backendHost,
    changeOrigin: true,
    secure: false
  };

  // OAuth 认证接口
  proxy['/oauth'] = {
    target: backendHost,
    changeOrigin: true,
    secure: false
  };

  // 配置接口
  proxy['/config'] = {
    target: backendHost,
    changeOrigin: true,
    secure: false
  };

  // SSO Center（直接转发，不重写路径）
  if (ssoUrl) {
    proxy['/sso'] = {
      target: ssoUrl,
      changeOrigin: true,
      secure: false
    };
  }

  // 静态资源（OSS 图片等）
  proxy['/resource'] = {
    target: backendHost,
    changeOrigin: true,
    secure: false
  };

  // 文件上传静态资源
  proxy[FILE_MANAGER_PROXY_PATTERN] = {
    target: backendHost,
    changeOrigin: true,
    secure: false
  };

  return proxy;
}
