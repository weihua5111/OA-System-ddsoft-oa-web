<script setup lang="ts">
/**
 * 工作流环境变量 / 对话变量配置对话框，保存于 graph 顶层并由运行时注入模板上下文。20261230-chenweihua
 */
import { computed, ref } from 'vue';
import { NButton, NIcon, NInput, NModal, NSelect, NTabPane, NTabs } from 'naive-ui';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import type { EditorConversationVariable } from '../types';

const props = defineProps<{
  show: boolean;
  env: Record<string, string>;
  conversationVariables: EditorConversationVariable[];
  canEdit: boolean;
}>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  'update:env': [value: Record<string, string>];
  'update:conversationVariables': [value: EditorConversationVariable[]];
}>();

const activeTab = ref('env');
const modalStyle = { width: 'min(680px, 92vw)' };

interface EnvRow {
  key: string;
  value: string;
}

const envRows = computed<EnvRow[]>(() =>
  Object.entries(props.env || {}).map(([key, value]) => ({ key, value }))
);

const typeOptions = [
  { label: '文本', value: 'string' },
  { label: '数字', value: 'number' },
  { label: '布尔', value: 'boolean' },
  { label: '数组', value: 'array' },
  { label: '对象', value: 'object' }
];

const reducerOptions = [
  { label: '并行覆盖', value: 'LAST_WRITE' },
  { label: '追加合并', value: 'APPEND' },
  { label: '数值求和', value: 'SUM' },
  { label: '取最大值', value: 'MAX' },
  { label: '取最小值', value: 'MIN' },
  { label: '对象合并', value: 'MERGE' }
];

function applyEnv(rows: EnvRow[]): void {
  const out: Record<string, string> = {};
  for (const row of rows) {
    if (row.key.trim()) out[row.key.trim()] = row.value;
  }
  emit('update:env', out);
}

function patchEnvRow(index: number, patch: Partial<EnvRow>): void {
  const rows = envRows.value.map((row, i) => (i === index ? { ...row, ...patch } : row));
  applyEnv(rows);
}

function addEnvRow(): void {
  let seq = envRows.value.length + 1;
  let key = `VAR_${seq}`;
  while (Object.hasOwn(props.env, key)) {
    seq += 1;
    key = `VAR_${seq}`;
  }
  applyEnv([...envRows.value, { key, value: '' }]);
}

function removeEnvRow(index: number): void {
  applyEnv(envRows.value.filter((_, i) => i !== index));
}

function patchConvVar(index: number, patch: Partial<EditorConversationVariable>): void {
  emit(
    'update:conversationVariables',
    props.conversationVariables.map((item, i) => (i === index ? { ...item, ...patch } : item))
  );
}

function addConvVar(): void {
  const used = new Set(props.conversationVariables.map(item => item.name));
  let seq = props.conversationVariables.length + 1;
  let name = `conv_var_${seq}`;
  while (used.has(name)) {
    seq += 1;
    name = `conv_var_${seq}`;
  }
  emit('update:conversationVariables', [
    ...props.conversationVariables,
    { name, type: 'string', reducer: 'LAST_WRITE', defaultValue: '', description: '' }
  ]);
}

function removeConvVar(index: number): void {
  emit(
    'update:conversationVariables',
    props.conversationVariables.filter((_, i) => i !== index)
  );
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="环境变量与对话变量"
    class="wf-env-modal"
    :bordered="false"
    :style="modalStyle"
    @update:show="value => emit('update:show', value)"
  >
    <NTabs v-model:value="activeTab" type="line" size="small" animated>
      <NTabPane name="env" :tab="`环境变量 (${envRows.length})`">
        <p class="wf-env-hint">
          环境变量保存在工作流 graph.root.env，模板中可通过 <code>&#123;&#123; env.VAR &#125;&#125;</code> 引用；调试与正式运行都会注入。
        </p>
        <div v-if="!envRows.length" class="wf-env-empty">尚未配置环境变量</div>
        <div v-for="(row, index) in envRows" :key="index" class="wf-env-row">
          <NInput
            :value="row.key"
            size="small"
            placeholder="变量名，如 API_BASE"
            :disabled="!canEdit"
            @update:value="value => patchEnvRow(index, { key: value })"
          />
          <NInput
            :value="row.value"
            size="small"
            placeholder="变量值"
            :disabled="!canEdit"
            @update:value="value => patchEnvRow(index, { value })"
          />
          <NButton
            quaternary
            circle
            size="small"
            :disabled="!canEdit"
            title="删除变量"
            @click="removeEnvRow(index)"
          >
            <template #icon><NIcon :size="15"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
        <NButton size="small" dashed :disabled="!canEdit" @click="addEnvRow">
          <template #icon><NIcon :size="14"><AddOutline /></NIcon></template>
          添加环境变量
        </NButton>
      </NTabPane>

      <NTabPane name="conv" :tab="`对话变量 (${conversationVariables.length})`">
        <p class="wf-env-hint">
          对话变量保存在 graph.conversationVariables，按会话跨轮持久化，模板中可通过
          <code>&#123;&#123; conversation.name &#125;&#125;</code> 或 <code>&#123;&#123; name &#125;&#125;</code> 引用。
          并行分支同时修改变量时按合并策略归并（默认并行覆盖）。
        </p>
        <div v-if="!conversationVariables.length" class="wf-env-empty">尚未配置对话变量</div>
        <div v-for="(item, index) in conversationVariables" :key="index" class="wf-conv-item">
          <div class="wf-conv-row">
            <NInput
              :value="item.name"
              size="small"
              placeholder="变量名"
              :disabled="!canEdit"
              @update:value="value => patchConvVar(index, { name: value })"
            />
            <NSelect
              :value="item.type"
              size="small"
              :options="typeOptions"
              :disabled="!canEdit"
              @update:value="value => patchConvVar(index, { type: value })"
            />
            <NSelect
              :value="item.reducer"
              size="small"
              :options="reducerOptions"
              :disabled="!canEdit"
              @update:value="value => patchConvVar(index, { reducer: value })"
            />
            <NInput
              :value="item.defaultValue"
              size="small"
              placeholder="默认值"
              :disabled="!canEdit"
              @update:value="value => patchConvVar(index, { defaultValue: value })"
            />
            <NButton
              quaternary
              circle
              size="small"
              :disabled="!canEdit"
              title="删除对话变量"
              @click="removeConvVar(index)"
            >
              <template #icon><NIcon :size="15"><TrashOutline /></NIcon></template>
            </NButton>
          </div>
          <NInput
            :value="item.description"
            size="small"
            placeholder="说明（可选）"
            :disabled="!canEdit"
            @update:value="value => patchConvVar(index, { description: value })"
          />
        </div>
        <NButton size="small" dashed :disabled="!canEdit" @click="addConvVar">
          <template #icon><NIcon :size="14"><AddOutline /></NIcon></template>
          添加对话变量
        </NButton>
      </NTabPane>
    </NTabs>
  </NModal>
</template>

<style scoped>
.wf-env-hint {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 19px;
  color: rgb(var(--base-text-color) / 56%);
}
.wf-env-hint code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgb(var(--base-text-color) / 7%);
  font-size: 11px;
}
.wf-env-empty {
  padding: 18px;
  margin-bottom: 10px;
  text-align: center;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 42%);
  border: 1px dashed rgb(var(--base-text-color) / 14%);
  border-radius: 8px;
}
.wf-env-row {
  display: grid;
  grid-template-columns: 1fr 1.4fr auto;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.wf-conv-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px;
  margin-bottom: 8px;
  border: 1px solid rgb(var(--base-text-color) / 10%);
  border-radius: 9px;
  background: rgb(var(--base-text-color) / 2%);
}
.wf-conv-row {
  display: grid;
  grid-template-columns: 1fr 88px 100px 1fr auto;
  gap: 8px;
  align-items: center;
}
</style>
