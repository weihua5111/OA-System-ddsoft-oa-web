<script setup lang="ts">
/**
 * 智能体调试抽屉。20261221-chenweihua：默认调试草稿配置，也可切换为当前线上版本，便于发布前验收。
 */
import { ref, watch } from 'vue';
import { NDrawer, NDrawerContent, NRadio, NRadioGroup, NSpace, useMessage } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import type { AiAgent } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { useAiStream } from '../composables/useAiStream';
import AiChatPanel from '../components/AiChatPanel.vue';

const props = defineProps<{ show: boolean; agent: AiAgent | null }>();

const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

defineOptions({ name: 'AiAgentDebugDrawer' });

const message = useMessage();
const { hasAuth } = useAuth();
const { items, streaming, send, stop, reset } = useAiStream();
const debugDraft = ref(true);

watch(
  () => props.show,
  show => {
    if (show) reset();
  }
);

async function onSend(payload: { content: string; images: string[] }): Promise<void> {
  if (!props.agent) return;
  if (!hasAuth(AI_PERMS.agentExecute.code)) {
    message.warning('没有调试权限');
    return;
  }
  const body: Record<string, unknown> = { content: payload.content, draft: debugDraft.value };
  if (payload.images.length) body.images = payload.images;
  await send(`/workai/admin/agent/${props.agent.id}/debug`, body, { appendUser: payload.content });
}
</script>

<template>
  <NDrawer :show="show" :width="600" placement="right" @update:show="value => emit('update:show', value)">
    <NDrawerContent :title="`调试：${agent?.name || ''}`" closable>
      <div class="debug-head">
        <NSpace align="center">
          <span class="debug-label">调试对象</span>
          <NRadioGroup v-model:value="debugDraft" :disabled="streaming">
            <NRadio :value="true">草稿配置</NRadio>
            <NRadio :value="false">当前发布版本</NRadio>
          </NRadioGroup>
        </NSpace>
      </div>
      <div class="debug-chat">
        <AiChatPanel
          :items="items"
          :streaming="streaming"
          :disabled="!hasAuth(AI_PERMS.agentExecute.code)"
          empty-text="发送一条消息，验证提示词、知识库与工具调用效果"
          @send="onSend"
          @stop="stop"
        />
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.debug-head {
  margin-bottom: 8px;
}
.debug-label {
  font-size: 12px;
  opacity: 0.65;
}
.debug-chat {
  height: calc(100vh - 150px);
  border: 1px solid rgba(128, 128, 128, 0.22);
  border-radius: 8px;
  overflow: hidden;
}
</style>
