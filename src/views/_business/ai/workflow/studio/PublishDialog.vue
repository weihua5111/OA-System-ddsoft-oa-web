<script setup lang="ts">
/**
 * 发布确认弹窗：发布前校验结果检查 + 版本说明。20261223-chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NButton, NIcon, NInput, NModal } from 'naive-ui';
import { AlertCircleOutline, CheckmarkCircleOutline, RocketOutline } from '@vicons/ionicons5';
import type { WorkflowIssue } from '../validation';

const props = defineProps<{
  show: boolean;
  workflowName: string;
  issues: WorkflowIssue[];
  nextVersion: number;
  publishing: boolean;
}>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  confirm: [note: string];
}>();

const note = ref('');
const errors = computed(() => props.issues.filter(item => item.level === 'error'));
const warnings = computed(() => props.issues.filter(item => item.level === 'warning'));

watch(
  () => props.show,
  value => {
    if (value) note.value = '';
  }
);

function close(): void {
  if (props.publishing) return;
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="wf-dialog"
    :style="{ width: 'min(520px, calc(100vw - 24px))' }"
    :title="`发布「${workflowName || '未命名工作流'}」`"
    :bordered="false"
    :mask-closable="!publishing"
    @update:show="emit('update:show', $event)"
  >
    <div class="wf-publish-body">
      <div class="wf-publish-version">
        <span>即将发布版本</span>
        <strong>v{{ nextVersion }}</strong>
      </div>

      <div v-if="errors.length" class="wf-publish-check is-error">
        <div class="wf-check-title">
          <NIcon :size="15"><AlertCircleOutline /></NIcon>
          <span>存在 {{ errors.length }} 个必须修复的问题</span>
        </div>
        <ul>
          <li v-for="item in errors" :key="item.id">{{ item.message }}</li>
        </ul>
      </div>
      <div v-else class="wf-publish-check is-ok">
        <NIcon :size="15"><CheckmarkCircleOutline /></NIcon>
        <span>必填项检查通过</span>
      </div>

      <div v-if="warnings.length" class="wf-publish-check is-warning">
        <div class="wf-check-title">
          <NIcon :size="15"><AlertCircleOutline /></NIcon>
          <span>{{ warnings.length }} 个提醒（不影响发布）</span>
        </div>
        <ul>
          <li v-for="item in warnings" :key="item.id">{{ item.message }}</li>
        </ul>
      </div>

      <div class="wf-field">
        <label class="wf-label">版本说明</label>
        <NInput
          v-model:value="note"
          type="textarea"
          size="small"
          :autosize="{ minRows: 3, maxRows: 5 }"
          maxlength="200"
          show-count
          placeholder="说明本次发布变更了什么，方便后续回滚识别"
        />
      </div>
    </div>
    <template #footer>
      <div class="wf-dialog-footer">
        <NButton size="small" :disabled="publishing" @click="close">取消</NButton>
        <NButton
          size="small"
          type="primary"
          :loading="publishing"
          :disabled="errors.length > 0"
          @click="emit('confirm', note.trim() || '发布新版本')"
        >
          <template #icon><NIcon :size="15"><RocketOutline /></NIcon></template>
          确认发布 v{{ nextVersion }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.wf-publish-body { display: flex; flex-direction: column; gap: 12px; }
.wf-publish-version {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--base-text-color) / 2%);
  font-size: 12px;
  color: rgb(var(--base-text-color) / 60%);
}
.wf-publish-version strong { color: rgb(var(--primary-color)); font-size: 14px; }
.wf-publish-check {
  padding: 9px 10px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 18px;
}
.wf-publish-check.is-ok {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgb(var(--success-color));
  background: rgb(var(--success-color) / 9%);
}
.wf-publish-check.is-error { color: rgb(var(--error-color)); background: rgb(var(--error-color) / 8%); }
.wf-publish-check.is-warning { color: rgb(var(--warning-color)); background: rgb(var(--warning-color) / 10%); }
.wf-check-title { display: flex; align-items: center; gap: 6px; font-weight: 600; }
.wf-publish-check ul { margin: 5px 0 0; padding-left: 22px; max-height: 112px; overflow: auto; }
.wf-publish-check li { margin: 2px 0; }
.wf-field { display: flex; flex-direction: column; gap: 6px; }
.wf-label { font-size: 12px; font-weight: 500; color: rgb(var(--base-text-color) / 78%); }
.wf-dialog-footer { display: flex; justify-content: flex-end; gap: 8px; }
</style>