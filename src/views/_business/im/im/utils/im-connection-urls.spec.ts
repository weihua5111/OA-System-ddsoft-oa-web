/**
 * IM 传输 URL 配置化回归测试。
 *
 * 守的是「配置化不改变默认行为」——本轮把原先写死的
 * `/ws-im-native/websocket` 与三处 `/dev-api` 字面量改为读环境配置
 * （VITE_IM_WS_PATH / VITE_APP_BASE_API），默认值必须逐字节等于历史字面量，
 * 否则没配这些键的部署（本地 dev / 现有生产）会静默换地址。
 * 覆盖分支同理：配了才生效，且尾杠不拼双斜杠。
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildImLongPollingUrl, buildImPollingUrl, buildImSseUrl, getImWsProxyPath } from './im-connection-urls';

describe('im-connection-urls —— 配置化默认行为', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('默认值：WS 代理路径保持历史字面量', () => {
    vi.stubEnv('VITE_IM_WS_PATH', '');
    expect(getImWsProxyPath()).toBe('/ws-im-native/websocket');
  });

  it('默认值：降级链三地址保持 /dev-api 前缀', () => {
    vi.stubEnv('VITE_APP_BASE_API', '');
    expect(buildImPollingUrl()).toMatch(/^\/dev-api\/fe\/im\/transport\/poll\?lastMessageId=\d+$/);
    expect(buildImLongPollingUrl()).toMatch(/^\/dev-api\/fe\/im\/transport\/long-poll\?lastMessageId=\d+$/);
    // 无票据时 SSE 仍返回地址（让后端回 401 继续降级），query 为空
    expect(buildImSseUrl()).toBe('/dev-api/fe/im/transport/sse/connect');
  });

  it('覆盖生效：VITE_IM_WS_PATH / VITE_APP_BASE_API 改变输出', () => {
    vi.stubEnv('VITE_IM_WS_PATH', '/gateway/im-ws/');
    expect(getImWsProxyPath()).toBe('/gateway/im-ws');

    vi.stubEnv('VITE_APP_BASE_API', '/prod-api/');
    expect(buildImPollingUrl()).toMatch(/^\/prod-api\/fe\/im\/transport\/poll\?/);
    expect(buildImSseUrl()).toBe('/prod-api/fe/im/transport/sse/connect');
  });
});
