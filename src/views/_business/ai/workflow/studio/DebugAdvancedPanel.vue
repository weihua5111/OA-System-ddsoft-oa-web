<script setup lang="ts">
/**
 * 工作流调试高级选项：变量覆盖与节点固定输出（Mock）。20261230-chenweihua
 */
import { computed } from 'vue';
import { NButton, NIcon, NInput, NSelect } from 'naive-ui';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';

const props = defineProps<{
  disabled: boolean;
  nodeOptions: { label: string; value: string }[];
  variableOverrides: Record<string, string>;
  pinnedOutputs: Record<string, string>;
}>();

const emit = defineEmits<{
  'update:variableOverrides': [value: Record<string, string>];
  'update:pinnedOutputs': [value: Record<string, string>];
}>();

interface Row {
  key: string;
  value: string;
}

const overrideRows = computed<Row[]>(() =>
  Object.entries(props.variableOverrides || {}).map(([key, value]) => ({ key, value }))
);
const pinnedRows = computed<Row[]>(() =>
  Object.entries(props.pinnedOutputs || {}).map(([key, value]) => ({ key, value }))
);

function updateMap(target: 'var' | 'pin', rows: Row[]): void {
  const map: Record<string, string> = {};
  for (const row of rows) {
    if (row.key.trim()) map[row.key.trim()] = row.value;
  }
  if (target === 'var') emit('update:variableOverrides', map);
  else emit('update:pinnedOutputs', map);
}

function patchRow(target: 'var' | 'pin', index: number, patch: Partial<Row>): void {
  const source = target === 'var' ? overrideRows.value : pinnedRows.value;
  updateMap(
    target,
    source.map((row, i) => (i === index ? { ...row, ...patch } : row))
  );
}

function addRow(target: 'var' | 'pin'): void {
  if (target === 'var') {
    updateMap('var', [...overrideRows.value, { key: '', value: '' }]);
  } else {
    updateMap('pin', [...pinnedRows.value, { key: props.nodeOptions[0]?.value || '', value: '' }]);
  }
}

function removeRow(target: 'var' | 'pin', index: number): void {
  const source = target === 'var' ? overrideRows.value : pinnedRows.value;
  updateMap(
    target,
    source.filter((_, i) => i !== index)
  );
}
</script>

<template>
  <details class="wf-dbg-adv">
    <summary>
      高级调试 · 变量覆盖 / 节点 Mock
      <span v-if="overrideRows.length + pinnedRows.length">
        已配置 {{ overrideRows.length + pinnedRows.length }} 项
      </span>
    </summary>
    <div class="wf-dbg-adv-body">
      <div class="wf-dbg-block">
        <div class="wf-dbg-block-head">
          <strong>变量覆盖</strong>
          <NButton size="tiny" quaternary :disabled="disabled" @click="addRow('var')">
            <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
            添加
          </NButton>
        </div>
        <div v-if="!overrideRows.length" class="wf-dbg-empty">
          运行前覆盖工作流变量，如 input、env.API_BASE、params.userId
        </div>
        <div v-for="(row, index) in overrideRows" :key="index" class="wf-dbg-row">
          <NInput
            :value="row.key"
            size="tiny"
            placeholder="变量名"
            :disabled="disabled"
            @update:value="value => patchRow('var', index, { key: value })"
          />
          <NInput
            :value="row.value"
            size="tiny"
            placeholder="覆盖值"
            :disabled="disabled"
            @update:value="value => patchRow('var', index, { value })"
          />
          <NButton quaternary circle size="tiny" :disabled="disabled" @click="removeRow('var', index)">
            <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
      </div>

      <div class="wf-dbg-block">
        <div class="wf-dbg-block-head">
          <strong>节点固定输出（Mock）</strong>
          <NButton size="tiny" quaternary :disabled="disabled || !nodeOptions.length" @click="addRow('pin')">
            <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
            添加
          </NButton>
        </div>
        <div v-if="!pinnedRows.length" class="wf-dbg-empty">
          Mock 命中的节点不再真实执行，直接使用固定输出并继续后续分支
        </div>
        <div v-for="(row, index) in pinnedRows" :key="index" class="wf-dbg-row is-pin">
          <NSelect
            :value="row.key"
            size="tiny"
            :options="nodeOptions"
            filterable
            placeholder="选择节点"
            :disabled="disabled"
            @update:value="value => patchRow('pin', index, { key: String(value || '') })"
          />
          <NInput
            :value="row.value"
            size="tiny"
            placeholder="固定输出，支持 JSON 或文本"
            :disabled="disabled"
            @update:value="value => patchRow('pin', index, { value })"
          />
          <NButton quaternary circle size="tiny" :disabled="disabled" @click="removeRow('pin', index)">
            <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
      </div>
    </div>
  </details>
</template>

<style scoped>
.wf-dbg-adv {
  border: 1px solid rgb(var(--base-text-color) / 10%);
  border-radius: 9px;
  background: rgb(var(--base-text-color) / 2%);
}
.wf-dbg-adv summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  cursor: pointer;
  font-size: 11px;
  font-weight: 500;
  color: rgb(var(--base-text-color) / 68%);
  user-select: none;
}
.wf-dbg-adv summary span {
  font-weight: 400;
  color: rgb(var(--primary-color));
}
.wf-dbg-adv-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 10px;
  border-top: 1px solid rgb(var(--base-text-color) / 8%);
}
.wf-dbg-block { display: flex; flex-direction: column; gap: 6px; }
.wf-dbg-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
}
.wf-dbg-empty {
  font-size: 11px;
  line-height: 17px;
  color: rgb(var(--base-text-color) / 42%);
}
.wf-dbg-row {
  display: grid;
  grid-template-columns: 1fr 1.3fr auto;
  gap: 6px;
  align-items: center;
}
.wf-dbg-row.is-pin { grid-template-columns: 0.9fr 1.4fr auto; }
</style>