<script setup lang="ts">
/**
 * 自动化归档列表。20261227-chenweihua：归档任务不参与调度，可在此查看并恢复。
 */
import { ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NModal, NPopconfirm, NSpin, NTag, useMessage } from 'naive-ui';
import { archiveAutomation, fetchArchivedAutomations } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiAutomation } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime, statusLabel, statusTagType, triggerLabel } from '../shared';

const props = defineProps<{ show: boolean }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'changed'): void;
}>();

defineOptions({ name: 'AiAutomationArchiveModal' });

const message = useMessage();
const { hasAuth } = useAuth();
const loading = ref(false);
const restoringId = ref('');
const rows = ref<AiAutomation[]>([]);

async function load(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchArchivedAutomations();
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  visible => {
    if (visible) load();
  }
);

async function onRestore(row: AiAutomation): Promise<void> {
  restoringId.value = row.id;
  try {
    await archiveAutomation(row.id, false);
    message.success('已恢复，将按原触发规则重新调度');
    await load();
    emit('changed');
  } catch (e) {
    message.error(errText(e));
  } finally {
    restoringId.value = '';
  }
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    title="已归档自动化"
    style="width: 760px"
    @update:show="value => emit('update:show', value)"
  >
    <NSpin :show="loading">
      <NEmpty v-if="!rows.length" description="暂无归档任务" />
      <div v-else class="arc-list">
        <NCard v-for="row in rows" :key="row.id" size="small" class="arc-item">
          <div class="arc-row">
            <div class="arc-main">
              <div class="arc-title">{{ row.name }}</div>
              <div class="arc-sub">
                {{ triggerLabel(row.triggerType) }} · {{ row.targetType === 'WORKFLOW' ? '工作流' : '智能体' }}
                {{ row.targetId || '-' }} · 最近：{{ fmtTime(row.lastRunTime) }}
                <NTag v-if="row.lastStatus" size="tiny" :type="statusTagType(row.lastStatus)" round>
                  {{ statusLabel(row.lastStatus) }}
                </NTag>
              </div>
              <div v-if="row.lastError" class="arc-error">{{ row.lastError }}</div>
            </div>
            <NPopconfirm v-if="hasAuth(AI_PERMS.automationEdit.code)" @positive-click="onRestore(row)">
              <template #trigger>
                <NButton size="small" type="primary" secondary :loading="restoringId === row.id">恢复</NButton>
              </template>
              确认恢复任务「{{ row.name }}」？恢复后按原触发规则继续调度。
            </NPopconfirm>
          </div>
        </NCard>
      </div>
    </NSpin>
  </NModal>
</template>

<style scoped>
.arc-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 480px;
  overflow-y: auto;
}
.arc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.arc-main {
  min-width: 0;
}
.arc-title {
  font-weight: 500;
}
.arc-sub {
  margin-top: 4px;
  font-size: 12px;
  opacity: 0.65;
}
.arc-error {
  margin-top: 4px;
  font-size: 12px;
  color: #d03050;
  word-break: break-word;
}
</style>
