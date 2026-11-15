<script setup lang="ts">
/**
 * Redis Web CLI 终端组件
 *
 * 基于 xterm.js + WebSocket 的浏览器端 Redis 命令行
 * 连接后端 /ws-redis/cli WebSocket 端点
 *
 * 20261016-chenweihua-安全加固：握手改为「连接票据」模式（与 IM 长连接同一范式）。
 * 浏览器 WebSocket 发不出 Authorization 头、后端 sa-token 又是 is-read-cookie=false，
 * 原先裸连时服务端取不到登录态；若把长期令牌拼 URL 又会落进浏览历史与代理日志。
 * 现在先用 POST /auth/connection-ticket 换 60 秒短票据，URL 只带 ticket。
 */
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import { NButton, NIcon, NSpace, useMessage } from 'naive-ui';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { RefreshOutline, TrashOutline } from '@vicons/ionicons5';
import { useAuth } from '@/hooks/business/auth';
import { resolveWsScheme } from '@/utils/wsScheme';
import { issueConnectionTicket } from '@/utils/auth/tokenStore';

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const message = useMessage();
const { hasAuth } = useAuth();

/**
 * 20261114（审计 H4）：Web CLI 可执行任意 Redis 命令，前端不再只靠菜单隐藏。
 * 与后端 SysRedisController 的写操作权限点对齐。注意这只是纵深防御，
 * /ws-redis/cli 端点本身必须由后端做鉴权 + 命令白名单 + 审计。
 */
const REDIS_CLI_PERM = 'monitor:redis:edit';
const terminalRef = ref<HTMLDivElement | null>(null);
const wsStatus = ref<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
let terminal: Terminal | null = null;
let fitAddon: FitAddon | null = null;
let ws: WebSocket | null = null;
let wsUrl = '';

// 输入缓冲（支持多行命令）
let inputBuffer = '';
let isConnected = false;

/**
 * 20261016-chenweihua-安全加固：构造带连接票据的 WS 地址；取不到票据返回 null。
 *
 * 票据由已登录会话签发（内部会先确保内存里有可用令牌），未登录/登录失效时
 * 换不到票，此时不发起连接，由调用方明确提示，避免静默失败难以排查。
 */
async function getWsUrl(): Promise<string | null> {
  const ticket = await issueConnectionTicket('redis');
  if (!ticket) {
    return null;
  }
  const protocol = resolveWsScheme();
  const host = window.location.host;
  return `${protocol}//${host}/ws-redis/cli?ticket=${encodeURIComponent(ticket)}`;
}

function initTerminal() {
  terminal = new Terminal({
    cursorBlink: true,
    cursorStyle: 'bar',
    fontSize: 13,
    fontFamily: '"Cascadia Code", "Fira Code", "Consolas", monospace',
    theme: {
      background: '#1e1e1e',
      foreground: '#d4d4d4',
      cursor: '#ffffff',
      cursorAccent: '#1e1e1e',
      selectionBackground: '#264f78',
      black: '#1e1e1e',
      red: '#f44747',
      green: '#6a9955',
      yellow: '#dcdcaa',
      blue: '#569cd6',
      magenta: '#c586c0',
      cyan: '#4ec9b0',
      white: '#d4d4d4',
      brightBlack: '#808080',
      brightRed: '#f44747',
      brightGreen: '#6a9955',
      brightYellow: '#dcdcaa',
      brightBlue: '#569cd6',
      brightMagenta: '#c586c0',
      brightCyan: '#4ec9b0',
      brightWhite: '#ffffff'
    },
    scrollback: 5000,
    allowTransparency: true
  });

  fitAddon = new FitAddon();
  terminal.loadAddon(fitAddon);

  terminal.onData(data => {
    if (!isConnected) return;

    // 换行 / 回车 → 发送命令
    if (data === '\r' || data === '\n') {
      if (inputBuffer.trim()) {
        ws?.send(inputBuffer.trim());
        terminal?.write('\r\n');
      } else {
        terminal?.write('\r\n');
      }
      inputBuffer = '';
      return;
    }

    // 退格
    if (data === '\x7F') {
      if (inputBuffer.length > 0) {
        inputBuffer = inputBuffer.slice(0, -1);
        terminal?.write('\b \b');
      }
      return;
    }

    // Ctrl+C
    if (data === '\x03') {
      inputBuffer = '';
      terminal?.write('^C\r\n');
      return;
    }

    // Ctrl+L 清屏
    if (data === '\x0C') {
      terminal?.clear();
      terminal?.write('> ');
      return;
    }

    // 普通字符
    inputBuffer += data;
    terminal?.write(data);
  });

  terminal.onResize(() => {
    fitAddon?.fit();
  });

  nextTick(() => {
    if (terminalRef.value) {
      terminal.open(terminalRef.value);
      fitAddon?.fit();
      connectWebSocket();
    }
  });
}

async function connectWebSocket() {
  // 20261114（审计 H4）：无权限时不发握手、不申请连接票据，组件被单独挂载也无效
  if (!hasAuth(REDIS_CLI_PERM)) {
    wsStatus.value = 'error';
    isConnected = false;
    terminal?.write('\r\n\x1B[31m[无 Redis Web CLI 操作权限，已拒绝连接]\x1B[0m\r\n');
    message.error('无 Redis Web CLI 操作权限');
    return;
  }

  if (ws) {
    ws.close();
    ws = null;
  }

  wsStatus.value = 'connecting';
  terminal?.write('\x1B[36m[正在获取连接票据...]\x1B[0m\r\n');

  // 20261016-chenweihua-安全加固：先换票据再连接（票据 60 秒失效，每次连接/重连都换新票）
  const ticketUrl = await getWsUrl();
  if (!ticketUrl) {
    wsStatus.value = 'error';
    isConnected = false;
    terminal?.write('\r\n\x1B[31m[未登录或登录状态已失效，无法获取连接票据]\x1B[0m\r\n');
    terminal?.write('\x1B[33m[请重新登录后再打开 Redis 终端]\x1B[0m\r\n');
    return;
  }
  wsUrl = ticketUrl;

  // 终端回显时遮蔽票据明文，避免它出现在录屏/截图里
  const displayUrl = wsUrl.replace(/ticket=[^&]+/, 'ticket=***');
  terminal?.write(`\x1B[36m[连接中...] ${displayUrl}\x1B[0m\r\n`);

  try {
    ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';

    ws.onopen = () => {
      wsStatus.value = 'connected';
      isConnected = true;
    };

    ws.onmessage = event => {
      const text = typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data);
      // xterm 支持直接写入带颜色的 ANSI 文本
      terminal?.write(text);
    };

    ws.onclose = () => {
      wsStatus.value = 'disconnected';
      isConnected = false;
      terminal?.write('\r\n\x1B[33m[连接已断开，刷新页面重新连接]\x1B[0m\r\n');
    };

    ws.onerror = () => {
      wsStatus.value = 'error';
      isConnected = false;
      terminal?.write('\r\n\x1B[31m[连接错误，请检查后端服务]\x1B[0m\r\n');
    };
  } catch (e) {
    wsStatus.value = 'error';
    terminal?.write(`\r\n\x1B[31m[WebSocket 创建失败: ${e}]\x1B[0m\r\n`);
  }
}

function reconnect() {
  terminal?.clear();
  connectWebSocket();
}

function clearTerminal() {
  terminal?.clear();
  terminal?.write('\x1B[36m[终端已清空]\x1B[0m\r\n');
}

onMounted(() => {
  initTerminal();
});

onUnmounted(() => {
  if (ws) {
    ws.close();
    ws = null;
  }
  if (terminal) {
    terminal.dispose();
    terminal = null;
  }
});
</script>

<template>
  <div class="redis-terminal">
    <!-- 工具栏 -->
    <div class="terminal-toolbar">
      <NSpace align="center">
        <span class="toolbar-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style="vertical-align: middle; margin-right: 4px">
            <path
              d="M4 17l6-6-6-6M12 19h8"
              stroke="#52c41a"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          Redis Web CLI
        </span>
        <span class="ws-badge" :class="[wsStatus]">
          {{
            wsStatus === 'connected'
              ? '已连接'
              : wsStatus === 'connecting'
                ? '连接中...'
                : wsStatus === 'error'
                  ? '错误'
                  : '未连接'
          }}
        </span>
      </NSpace>
      <NSpace>
        <NButton size="tiny" :disabled="wsStatus === 'connected'" @click="connectWebSocket">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          重连
        </NButton>
        <NButton size="tiny" @click="clearTerminal">
          <template #icon>
            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
          </template>
          清屏
        </NButton>
      </NSpace>
    </div>

    <!-- 终端区域 -->
    <div ref="terminalRef" class="terminal-container" />
  </div>
</template>

<style>
@import '@xterm/xterm/css/xterm.css';
</style>

<style scoped>
.redis-terminal {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #1e1e1e;
  border-radius: 8px;
  overflow: hidden;
}

.terminal-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #252526;
  border-bottom: 1px solid #3c3c3c;
}

.toolbar-title {
  font-size: 13px;
  font-weight: 600;
  color: #d4d4d4;
}

.ws-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 500;
}

.ws-badge.connected {
  background: rgba(82, 196, 26, 0.2);
  color: #52c41a;
}

.ws-badge.connecting {
  background: rgba(24, 144, 255, 0.2);
  color: rgb(var(--primary-color));
}

.ws-badge.disconnected,
.ws-badge.error {
  background: rgba(255, 77, 79, 0.2);
  color: #ff4d4f;
}

.terminal-container {
  flex: 1;
  padding: 8px;
  overflow: hidden;
  min-height: 300px;
}

.terminal-container :deep(.xterm) {
  height: 100%;
}

.terminal-container :deep(.xterm-viewport) {
  overflow-y: auto !important;
}

.terminal-container :deep(.n-button) {
  color: #d4d4d4 !important;
}
</style>
