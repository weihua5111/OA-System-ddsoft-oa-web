<script setup lang="ts">
/**
 * 画布左上信息浮层：草稿问题清单与可用变量清单。20261223-chenweihua
 */
import { computed } from 'vue';
import { NIcon } from 'naive-ui';
import { AlertCircleOutline, CheckmarkCircleOutline, CloseOutline, CopyOutline } from '@vicons/ionicons5';
import type { WorkflowIssue, WorkflowVariable } from '../validation';

const props = defineProps<{
  panel: 'validation' | 'variables';
  issues: WorkflowIssue[];
  variables: WorkflowVariable[];
}>();

const emit = defineEmits<{
  close: [];
  focus: [nodeId: string];
  select: [nodeId: string];
}>();

const errors = computed(() => props.issues.filter(item => item.level === 'error'));
const warnings = computed(() => props.issues.filter(item => item.level === 'warning'));

async function copyToken(token: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(token);
  } catch {
    // 复制失败不阻塞界面
  }
}
</script>

<template>
  <div class="wf-info-pop">
    <div class="wf-info-head">
      <strong>{{ panel === 'validation' ? '草稿校验' : '可用变量' }}</strong>
      <span v-if="panel === 'validation'">
        {{ errors.length ? `${errors.length} 个错误` : warnings.length ? `${warnings.length} 个提醒` : '检查通过' }}
      </span>
      <span v-else>共 {{ variables.length }} 个</span>
      <button type="button" title="关闭" @click="emit('close')">
        <NIcon :size="14"><CloseOutline /></NIcon>
      </button>
    </div>
    <div class="wf-info-body">
      <template v-if="panel === 'validation'">
        <div v-if="!issues.length" class="wf-info-empty is-ok">
          <NIcon :size="16"><CheckmarkCircleOutline /></NIcon>
          <span>所有检查已通过，可以保存并发布</span>
        </div>
        <template v-else>
          <button
            v-for="item in issues"
            :key="item.id"
            type="button"
            class="wf-issue-row"
            :class="`is-${item.level}`"
            :disabled="!item.nodeId"
            @click="item.nodeId && emit('focus', item.nodeId)"
          >
            <NIcon :size="14"><AlertCircleOutline /></NIcon>
            <span>{{ item.message }}</span>
          </button>
        </template>
      </template>
      <template v-else>
        <button
          v-for="item in variables"
          :key="item.token"
          type="button"
          class="wf-var-row"
          :title="`${item.label} · ${item.source}`"
          @click="copyToken(item.token)"
        >
          <div class="wf-var-row-main">
            <code>{{ item.token }}</code>
            <span>{{ item.label }} · {{ item.source }}</span>
          </div>
          <NIcon :size="13"><CopyOutline /></NIcon>
        </button>
      </template>
    </div>
    <div v-if="panel === 'variables'" class="wf-info-foot">点击变量可复制到剪贴板，在节点配置中直接粘贴使用</div>
  </div>
</template>

<style scoped>
.wf-info-pop {
  width: 330px;
  max-height: calc(100% - 120px);
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color) / 97%);
  backdrop-filter: blur(10px);
  box-shadow: 0 12px 34px rgb(var(--base-text-color) / 15%);
  overflow: hidden;
  z-index: 18;
}
.wf-info-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 10px;
  border-bottom: 1px solid rgb(var(--base-text-color) / 8%);
}
.wf-info-head strong { font-size: 12px; }
.wf-info-head span { font-size: 10px; color: rgb(var(--base-text-color) / 45%); }
.wf-info-head button {
  margin-left: auto;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: rgb(var(--base-text-color) / 55%);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.wf-info-head button:hover { background: rgb(var(--base-text-color) / 7%); color: rgb(var(--base-text-color)); }
.wf-info-body { flex: 1; overflow: auto; padding: 7px; display: flex; flex-direction: column; gap: 3px; }
.wf-info-empty {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 18px 10px;
  justify-content: center;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 55%);
}
.wf-info-empty.is-ok { color: rgb(var(--success-color)); }
.wf-issue-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 7px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  text-align: left;
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
  color: rgb(var(--base-text-color) / 72%);
}
.wf-issue-row:hover:not(:disabled) { background: rgb(var(--base-text-color) / 5%); }
.wf-issue-row:disabled { cursor: default; }
.wf-issue-row.is-error { color: rgb(var(--error-color)); }
.wf-issue-row.is-warning { color: rgb(var(--warning-color)); }
.wf-issue-row .n-icon { flex: none; margin-top: 1px; }
.wf-var-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: rgb(var(--base-text-color) / 55%);
}
.wf-var-row:hover { background: rgb(var(--base-text-color) / 5%); color: rgb(var(--primary-color)); }
.wf-var-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.wf-var-row code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: rgb(var(--base-text-color));
}
.wf-var-row span { font-size: 10px; color: rgb(var(--base-text-color) / 45%); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wf-info-foot {
  padding: 7px 10px;
  border-top: 1px solid rgb(var(--base-text-color) / 8%);
  font-size: 10px;
  color: rgb(var(--base-text-color) / 42%);
  line-height: 15px;
}
</style>