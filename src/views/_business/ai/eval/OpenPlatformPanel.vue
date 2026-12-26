<script setup lang="ts">
/**
 * 开放能力面板。20261221-chenweihua：MCP JSON-RPC 在线调试 + 页面嵌入令牌签发，
 * 供外部系统以当前用户身份调用已发布能力。
 */
import { onMounted, ref } from 'vue';
import { NButton, NInput, NSelect, NSpace, useMessage } from 'naive-ui';
import { callMcp, fetchCapabilities, issueEmbedToken } from '@/service/api/ai';
import type { AiEmbedToken } from '@/types/api/ai';
import { copyText, errText, fmtTime, parseJsonObject, prettyJson } from '../shared';

defineOptions({ name: 'AiEvalOpenPlatformPanel' });

const message = useMessage();
const embedToken = ref<AiEmbedToken | null>(null);
const issuing = ref(false);
const mcpMethod = ref('tools/list');
const mcpToolCode = ref('');
const mcpArgsText = ref('{}');
const mcpCalling = ref(false);
const mcpResult = ref('');
const mcpUrl = ref('/workai/mcp');
const snippet = ref('');
const mcpToolOptions = ref<{ label: string; value: string }[]>([]);

const mcpMethodOptions = [
  { label: 'initialize', value: 'initialize' },
  { label: 'tools/list', value: 'tools/list' },
  { label: 'tools/call', value: 'tools/call' },
  { label: 'ping', value: 'ping' }
];

function buildSnippet(): void {
  mcpUrl.value = `${window.location.origin}/workai/mcp`;
  snippet.value = [
    `POST ${mcpUrl.value}`,
    'Content-Type: application/json',
    '',
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    '',
    '// tools/call 示例',
    JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: mcpToolCode.value || 'tool_code', arguments: {} }
    })
  ].join('\n');
}

async function onCopy(text: string, tip: string): Promise<void> {
  const ok = await copyText(text);
  if (ok) message.success(tip);
  else message.warning('复制失败，请手动复制');
}

async function onIssueToken(): Promise<void> {
  issuing.value = true;
  try {
    embedToken.value = await issueEmbedToken();
    message.success('嵌入令牌已签发，1 小时内有效');
  } catch (e) {
    message.error(errText(e));
  } finally {
    issuing.value = false;
  }
}

async function onCallMcp(): Promise<void> {
  const params: Record<string, unknown> = {};
  if (mcpMethod.value === 'tools/call') {
    if (!mcpToolCode.value) {
      message.warning('请选择工具');
      return;
    }
    const args = parseJsonObject(mcpArgsText.value);
    if (args === null) {
      message.warning('arguments 需为 JSON 对象');
      return;
    }
    params.name = mcpToolCode.value;
    params.arguments = args;
  }
  mcpCalling.value = true;
  try {
    const res = await callMcp({ jsonrpc: '2.0', id: Date.now(), method: mcpMethod.value, params });
    mcpResult.value = prettyJson(res);
  } catch (e) {
    mcpResult.value = errText(e);
  } finally {
    mcpCalling.value = false;
  }
}

onMounted(async () => {
  try {
    const caps = await fetchCapabilities();
    mcpToolOptions.value = caps.map(t => ({
      label: `${t.name}（${t.code.replace(/\./g, '_')}）`,
      value: t.code.replace(/\./g, '_')
    }));
  } catch {
    mcpToolOptions.value = [];
  }
  buildSnippet();
});
</script>

<template>
  <div class="open-grid">
    <div class="open-block">
      <div class="sub-title"><span>MCP 服务（JSON-RPC 2.0）</span></div>
      <div class="open-desc">
        地址：
        <code>POST {{ mcpUrl }}</code>
        （需登录态或调用方携带系统 Authorization）。工具名由原始编码中的
        <code>.</code>
        替换为
        <code>_</code>
        。
      </div>
      <pre class="code-pre">{{ snippet }}</pre>
      <NButton size="small" secondary @click="onCopy(snippet, '示例已复制')">复制示例</NButton>

      <div class="sub-title mt"><span>在线调用测试</span></div>
      <NSpace align="center" wrap>
        <NSelect v-model:value="mcpMethod" :options="mcpMethodOptions" style="width: 150px" />
        <NSelect
          v-if="mcpMethod === 'tools/call'"
          v-model:value="mcpToolCode"
          :options="mcpToolOptions"
          filterable
          placeholder="选择工具"
          style="width: 260px"
        />
        <NButton type="primary" :loading="mcpCalling" @click="onCallMcp">调用</NButton>
      </NSpace>
      <NInput
        v-if="mcpMethod === 'tools/call'"
        v-model:value="mcpArgsText"
        type="textarea"
        :rows="3"
        placeholder='arguments JSON，如 {"keyword":"张三"}'
        class="mt8"
      />
      <pre v-if="mcpResult" class="code-pre mt8">{{ mcpResult }}</pre>
    </div>

    <div class="open-block">
      <div class="sub-title"><span>页面嵌入令牌</span></div>
      <div class="open-desc">
        签发 1 小时有效的嵌入令牌，第三方页面调用
        <code>POST /workai/assistant/chat/stream</code>
        时通过请求头
        <code>X-AI-Embed-Token</code>
        传递，可免登录以当前用户身份与已发布智能体对话。
      </div>
      <NSpace align="center">
        <NButton type="primary" :loading="issuing" @click="onIssueToken">签发嵌入令牌</NButton>
        <NButton v-if="embedToken" secondary @click="onCopy(embedToken.token, '令牌已复制')">复制令牌</NButton>
      </NSpace>
      <template v-if="embedToken">
        <pre class="code-pre mt8">{{ embedToken.token }}</pre>
        <div class="open-desc">
          有效期 {{ embedToken.expiresIn }} 秒，到期时间：{{ fmtTime(new Date(embedToken.expiresAt).toISOString()) }}
        </div>
        <pre class="code-pre mt8">{{
          `const res = await fetch('/workai/assistant/chat/stream', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-AI-Embed-Token': '<嵌入令牌>'
  },
  body: JSON.stringify({ agentId: '<智能体ID>', content: '你好' })
});`
        }}</pre>
      </template>
    </div>
  </div>
</template>

<style scoped>
.sub-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  margin: 14px 0 8px;
}
.sub-title.mt {
  margin-top: 16px;
}
.open-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.open-block {
  min-width: 0;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 8px;
  padding: 12px;
}
.open-desc {
  font-size: 12px;
  opacity: 0.75;
  line-height: 1.6;
  margin-bottom: 8px;
  word-break: break-all;
}
.code-pre {
  margin: 0;
  padding: 10px;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.1);
  white-space: pre-wrap;
  word-break: break-all;
  font-size: 12px;
  line-height: 1.6;
  max-height: 220px;
  overflow-y: auto;
}
.mt8 {
  margin-top: 8px;
}
@media (max-width: 1000px) {
  .open-grid {
    grid-template-columns: 1fr;
  }
}
</style>
