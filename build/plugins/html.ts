import type { Plugin } from 'vite';

/**
 * index.html 构建期处理：
 *   1. 注入 buildTime 元信息；
 *   2. CSP connect-src 通配收敛（20261029-安全审计 L-5）。
 *
 * connect-src 的 `https://*` 是「任意 https 外联」放行，等价于把「页面脚本可
 * 向任何服务器回传数据」写进策略——存储型 XSS 落地后即可轻松外带数据、
 * 接钓鱼回调。收紧需要按部署环境枚举第三方域名，无法在前端仓库硬编码，
 * 因此做成环境变量驱动：
 *   VITE_CSP_CONNECT_EXTRA="https://a.example.com https://b.example.com"
 *   · 未配置 / 留空 → 占位符替换为原 `https://*`，行为与历史完全一致（零破坏，
 *     dev 联调、域名清单未定的部署都不受影响）；
 *   · 配置 → 白名单字面替换进 CSP，产物不再放行任意 https 外联。
 *   非法值防御：只接受 https:// 前缀且不含 `*` 的条目（同源/本机开发态本就在
 *   占位符之外显式列出）——开关不允许被配成通配后门。
 *
 * 应用范围 dev + build 都生效（原 apply:'build' 已去掉）：dev 页面同样按这份
 * meta CSP 执行，占位符若原样留在 HTML，会被浏览器当成无法匹配的 source，
 * connect-src 里等于少了一整段放行——dev 会莫名其妙全被拦。
 */

/** CSP 占位符：必须与 index.html 完全一致 */
const CONNECT_WILDCARD_TOKEN = '__CSP_CONNECT_WILDCARD__';

/**
 * 由 VITE_CSP_CONNECT_EXTRA 计算占位符替换值。
 * 导出供单测直接断言（不必起 vite）。
 */
/* eslint-disable no-continue -- 白名单条目过滤天然是「不合规则跳过」的循环结构 */
export function resolveConnectSrcValue(raw: string | undefined): string {
  if (!raw || !raw.trim()) return 'https://*';
  const entries = raw
    .split(/\s+/)
    .map(s => s.trim())
    .filter(Boolean);
  const accepted: string[] = [];
  for (const entry of entries) {
    if (!/^https:\/\//.test(entry)) {
      console.warn(`[csp] VITE_CSP_CONNECT_EXTRA 丢弃非 https 条目: ${entry}`);
      continue;
    }
    if (entry.includes('*')) {
      console.warn(`[csp] VITE_CSP_CONNECT_EXTRA 丢弃含通配条目: ${entry}`);
      continue;
    }
    accepted.push(entry);
  }
  // 全部被丢弃时回落通配：宁可与历史一致，也不产出「什么都不放行」把 dev 打挂
  return accepted.length > 0 ? accepted.join(' ') : 'https://*';
}

export function setupHtmlPlugin(buildTime: string, cspConnectExtra?: string, mode?: string) {
  // 20261112-chenweihua：生产构建下白名单配置全部非法时直接报错（审计 L11）——
  // 原实现静默回落 https://* 通配，配置错误会把外联面悄悄放宽（fail-open）
  if (mode === 'prod' && cspConnectExtra?.trim() && resolveConnectSrcValue(cspConnectExtra) === 'https://*') {
    throw new Error('[csp] VITE_CSP_CONNECT_EXTRA 配置了值但全部非法，生产构建拒绝回落通配，请检查配置');
  }
  const connectValue = resolveConnectSrcValue(cspConnectExtra);
  const plugin: Plugin = {
    name: 'html-plugin',
    transformIndexHtml(html) {
      let out = html.replace('<head>', `<head>\n    <meta name="buildTime" content="${buildTime}">`);
      if (out.includes(CONNECT_WILDCARD_TOKEN)) {
        out = out.replaceAll(CONNECT_WILDCARD_TOKEN, connectValue);
      } else if (cspConnectExtra) {
        // index.html 被改动丢了占位符时显式告警，不让开关静默失效
        console.warn('[csp] index.html 未找到 connect-src 占位符，VITE_CSP_CONNECT_EXTRA 未生效');
      }
      return out;
    }
  };

  return plugin;
}
