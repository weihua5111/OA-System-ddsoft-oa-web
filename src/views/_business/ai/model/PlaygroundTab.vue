<script setup lang="ts">
/**
 * 模型调试台。20261221-chenweihua：直连模型流式输出，不写会话与运行记录，用于验证厂商/模型与参数效果。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NInput, NInputNumber, NSelect, useMessage } from 'naive-ui';
import { fetchModels } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiModel } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { useAiStream } from '../composables/useAiStream';
import AiChatPanel from '../components/AiChatPanel.vue';
import { errText } from '../shared';

defineOptions({ name: 'AiModelPlaygroundTab' });

const message = useMessage();
const { hasAuth } = useAuth();
const { items, streaming, send: sendStream, stop, reset } = useAiStream();

const models = ref<AiModel[]>([]);
const modelId = ref<string | null>(null);
const temperature = ref(0.7);
const maxTokens = ref(2048);
const systemPrompt = ref('');

const modelOptions = computed(() =>
  models.value.map(m => ({
    label: `${m.displayName || m.modelKey}（${m.providerCode || ''}）`,
    value: m.id
  }))
);

async function loadModels(): Promise<void> {
  try {
    const list = await fetchModels({ modelType: 'CHAT' });
    models.value = list.filter(m => m.status === '0');
    if (!modelId.value) {
      const def = models.value.find(m => m.isDefault === '1') || models.value[0];
      modelId.value = def?.id || null;
    }
  } catch (e) {
    message.error(errText(e));
  }
}

async function onSend(payload: { content: string; images: string[] }): Promise<void> {
  if (!modelId.value) {
    message.warning('请先选择调试模型');
    return;
  }
  const history = items.value
    .filter(item => item.content.trim())
    .map(item => ({ role: item.role, content: item.content }));
  const messages = systemPrompt.value.trim()
    ? [{ role: 'system', content: systemPrompt.value.trim() }, ...history]
    : history;
  const body = {
    modelId: modelId.value,
    messages,
    temperature: temperature.value,
    maxTokens: maxTokens.value
  };
  await sendStream('/workai/admin/model/playground', body, { appendUser: payload.content });
}

function clearChat(): void {
  reset();
}

onMounted(loadModels);
</script>

<template>
  <div class="playground">
    <div class="playground-toolbar">
      <NSelect
        v-model:value="modelId"
        :options="modelOptions"
        placeholder="选择对话模型"
        style="width: 260px"
        :disabled="!hasAuth(AI_PERMS.modelExecute.code)"
      />
      <div class="param">
        <span>温度</span>
        <NInputNumber v-model:value="temperature" :min="0" :max="2" :step="0.1" size="small" style="width: 110px" />
      </div>
      <div class="param">
        <span>最大输出</span>
        <NInputNumber v-model:value="maxTokens" :min="64" :max="8192" :step="256" size="small" style="width: 120px" />
      </div>
      <NButton size="small" :disabled="streaming" @click="clearChat">清空对话</NButton>
    </div>
    <NInput
      v-model:value="systemPrompt"
      type="textarea"
      :rows="2"
      placeholder="系统提示词（可选），如：你是一名严谨的企业办公助手"
      class="system-input"
    />
    <div class="playground-chat">
      <AiChatPanel
        :items="items"
        :streaming="streaming"
        :disabled="!modelId || !hasAuth(AI_PERMS.modelExecute.code)"
        empty-text="选择模型后输入内容，验证流式输出与参数效果"
        @send="onSend"
        @stop="stop"
      />
    </div>
  </div>
</template>

<style scoped>
.playground {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.playground-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.param {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  opacity: 0.9;
}
.system-input {
  max-width: 100%;
}
.playground-chat {
  height: 480px;
  border: 1px solid rgba(128, 128, 128, 0.22);
  border-radius: 8px;
  overflow: hidden;
}
</style>
