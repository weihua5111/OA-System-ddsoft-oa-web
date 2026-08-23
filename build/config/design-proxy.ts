// 20260327-陈伟华-创建design模块API代理配置
// 设计器（design）和企业管理系统（soybean）共用同一个后端 RuoYi-Vue-Plus-5.X
// 所有路径保持不变，前端无需任何改动
import type { ProxyOptions } from 'vite';
import { FILE_MANAGER_PROXY_PATTERN } from '../../src/utils/service';

/**
 * 20260327-陈伟华-获取设计器模块的代理配置
 * 从 design 的 vite.config.mts 中迁移所有 proxy 配置
 * 目标后端：VITE_SERVICE_BASE_URL（从环境变量读取，不硬编码）
 *
 * 代理路径说明：
 * - /flowhost -> 后端 RuoYi-Vue-Plus-5.X（工作流 API，移除 /flowhost 前缀）
 * - /admin    -> 后端 RuoYi-Vue-Plus-5.X（context-path=/）
 * - /menu     -> 后端 RuoYi-Vue-Plus-5.X（设计器兼容 API）
 * - /api      -> 后端 RuoYi-Vue-Plus-5.X（通用 API）
 * - /oauth    -> 后端 RuoYi-Vue-Plus-5.X（OAuth 认证）
 * - /config   -> 后端 RuoYi-Vue-Plus-5.X（配置接口）
 * - /sso      -> SSO Center
 * - /resource -> 静态资源（OSS 等）
 * - /filemanager -> 文件上传静态资源
 *
 * @param backendHost 后端服务地址（从 VITE_SERVICE_BASE_URL 读取）
 * @param ssoUrl SSO 统一登录中心地址（从 VITE_SSO_URL 读取）
 */
export function createDesignProxy(backendHost: string, ssoUrl: string): Record<string, ProxyOptions> {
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

  // 设计器管理接口（/admin/xxx -> 后端，路径保持不变）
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

  // 20260425-移除 /menu 代理规则，避免拦截前端路由（如 /menu-admin）
  // 设计器菜单 API 实际通过 /api 代理访问，后端 MenuNodeCompatController 等已注册到 /menu 路径
  // 只要前端 baseURL = /dev-api 调用 /dev-api/menu/xxx，就能正确代理到后端 /menu/xxx
  // proxy['/menu'] = { target: backendHost, ... }  // 已移除：会误拦截 /menu-admin 等前端路由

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
