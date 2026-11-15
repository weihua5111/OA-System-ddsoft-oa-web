/**
 * WebSocket 协议统一决策。
 *
 * 20261114（审计 M8 / H8）：全站有 7 处各自写
 * `location.protocol === 'https:' ? 'wss:' : 'ws:'`。逻辑本身没错，但生产环境
 * 若被以明文 HTTP 提供（entrypoint.sh 无证书时会回落 80 端口），所有长连接
 * 都会悄悄降级成 ws://，票据与消息明文过网。
 *
 * 这里收敛成单一入口：https → wss；http 且为本地开发 → ws 但仅在 DEV 放行；
 * 生产环境的非本机 http 会打一条醒目错误（不自动改协议，避免把仅 HTTP 部署
 * 的连接直接打断），由部署方按 H8 挂证书解决。
 */

let warned = false;

/** 是否为本机地址（含 IPv6 loopback） */
function isLoopbackHost(hostname: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/i.test(hostname);
}

/** 返回当前页面应使用的 WebSocket scheme */
export function resolveWsScheme(): 'wss:' | 'ws:' {
  if (window.location.protocol === 'https:') return 'wss:';

  const loopback = isLoopbackHost(window.location.hostname);
  if (import.meta.env.PROD && !loopback && !warned) {
    warned = true;
    // eslint-disable-next-line no-console
    console.error(
      '[security] 生产环境正在以明文 HTTP 访问，WebSocket 将降级为 ws://；' +
        '请为网关配置 TLS 并强制 HTTPS（见 docs/20261113-开源前独立安全审计报告-第二轮.md H8）'
    );
  }
  return 'ws:';
}
