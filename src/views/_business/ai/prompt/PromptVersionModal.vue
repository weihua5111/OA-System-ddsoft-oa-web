<script setup lang="ts">
/**
 * 提示词版本管理。20261227-chenweihua：发布当前草稿为不可变版本，支持查看与回滚。
 */
import { ref, watch } from 'vue';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchPromptVersions, publishPrompt, rollbackPromptVersion } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiPrompt, AiPromptVersion } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime } from '../shared';

const props = defineProps<{ show: boolean; prompt: AiPrompt | null }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'changed'): void;
}>();

defineOptions({ name: 'AiPromptVersionModal' });

const message = useMessage();
const { hasAuth } = useAuth();
const loading = ref(false);
const publishing = ref(false);
const changeNote = ref('');
const versions = ref<AiPromptVersion[]>([]);

async function load(): Promise<void> {
  if (!props.prompt) return;
  loading.value = true;
  try {
    versions.value = await fetchPromptVersions(props.prompt.id);
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.show, props.prompt?.id],
  ([visible]) => {
    if (visible) {
      changeNote.value = '';
      load();
    }
  }
);

async function onPublish(): Promise<void> {
  if (!props.prompt) return;
  publishing.value = true;
  try {
    await publishPrompt(props.prompt.id, changeNote.value.trim());
    message.success('已发布新版本');
    changeNote.value = '';
    emit('changed');
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    publishing.value = false;
  }
}

async function onRollback(v: AiPromptVersion): Promise<void> {
  if (!props.prompt) return;
  try {
    await rollbackPromptVersion(props.prompt.id, v.versionNo);
    message.success(`已回滚到 v${v.versionNo}`);
    emit('changed');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :title="`版本管理 · ${props.prompt?.name || ''}`"
    style="width: 720px"
    @update:show="value => emit('update:show', value)"
  >
    <div class="ver-head">
      <div class="ver-current">
        当前草稿基于版本：
        <NTag v-if="props.prompt?.currentVersion" type="primary" size="small" round>
          v{{ props.prompt.currentVersion }}
        </NTag>
        <NTag v-else size="small" round>未发布</NTag>
      </div>
      <NSpace v-if="hasAuth(AI_PERMS.promptEdit.code)" :size="8">
        <NInput v-model:value="changeNote" placeholder="版本说明（可选）" maxlength="100" style="width: 220px" />
        <NButton type="primary" size="small" :loading="publishing" @click="onPublish">发布当前内容</NButton>
      </NSpace>
    </div>
    <NSpin :show="loading">
      <div v-if="!versions.length" class="ver-empty">
        <NEmpty description="暂无版本，点击「发布当前内容」生成首个不可变版本" />
      </div>
      <div v-else class="ver-list">
        <div v-for="v in versions" :key="v.versionNo" class="ver-item">
          <div class="ver-item-head">
            <NSpace align="center" :size="8">
              <NTag type="info" size="small" round>v{{ v.versionNo }}</NTag>
              <span class="ver-time">{{ fmtTime(v.createTime) }}</span>
              <span v-if="v.changeNote" class="ver-note">{{ v.changeNote }}</span>
            </NSpace>
            <NPopconfirm v-if="hasAuth(AI_PERMS.promptEdit.code)" @positive-click="onRollback(v)">
              <template #trigger>
                <NButton text type="primary" size="small">回滚到此版本</NButton>
              </template>
              确认将当前草稿恢复为 v{{ v.versionNo }}？已有智能体不会自动变更，需重新选择提示词版本。
            </NPopconfirm>
          </div>
          <pre class="ver-content">{{ v.content }}</pre>
        </div>
      </div>
    </NSpin>
  </NModal>
</template>

<style scoped>
.ver-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.ver-current {
  font-size: 13px;
  opacity: 0.85;
}
.ver-empty {
  padding: 24px 0;
}
.ver-list {
  max-height: 440px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ver-item {
  border: 1px solid var(--n-border-color, rgba(128, 128, 128, 0.24));
  border-radius: 8px;
  padding: 10px 12px;
}
.ver-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.ver-time {
  font-size: 12px;
  opacity: 0.6;
}
.ver-note {
  font-size: 12px;
  opacity: 0.8;
}
.ver-content {
  margin: 0;
  padding: 8px;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.08);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 160px;
  overflow-y: auto;
  font-family: inherit;
}
</style>
