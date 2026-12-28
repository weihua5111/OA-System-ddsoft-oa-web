<script setup lang="ts">
// AUDIT-TOP-TIER 3.0 L2-B：台账页通用新增/编辑弹窗（必填校验 + 内存态提交）。
// 仅做前端演示写入：父级在 @submit 中更新本地 ref/reactive，刷新复位。
import { computed, ref, watch } from 'vue';
import {
  type FormInst,
  type FormRules,
  NButton,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect
} from 'naive-ui';
import type { GapBField } from './gapB-kit';

const props = withDefaults(
  defineProps<{
    show: boolean;
    title: string;
    fields: GapBField[];
    initial?: Record<string, unknown>;
    submitText?: string;
    width?: number;
    hint?: string;
  }>(),
  {
    initial: () => ({}),
    submitText: '保存',
    width: 600,
    hint: '演示写入仅保存在当前页面内存，刷新后复位。'
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', values: Record<string, unknown>): void;
}>();

const formRef = ref<FormInst | null>(null);
const inner = ref<Record<string, unknown>>({});

watch(
  () => props.show,
  show => {
    if (show) {
      const next: Record<string, unknown> = {};
      for (const f of props.fields) {
        next[f.key] = props.initial?.[f.key] ?? (f.type === 'number' ? null : '');
      }
      inner.value = next;
    }
  }
);

const rules = computed<FormRules>(() => {
  const result: FormRules = {};
  for (const f of props.fields) {
    if (f.required) {
      result[f.key] = {
        required: true,
        message: `请填写${f.label}`,
        trigger: ['blur', 'change']
      };
    }
  }
  return result;
});

function close(): void {
  emit('update:show', false);
}

async function handleSubmit(): Promise<void> {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  emit('submit', { ...inner.value });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="title"
    :class="width >= 720 ? 'gapb-modal gapb-modal-lg' : 'gapb-modal gapb-modal-md'"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="inner" :rules="rules" label-placement="left" label-width="92px" size="small">
      <div class="gapb-grid">
        <NFormItem
          v-for="f in fields"
          :key="f.key"
          :label="f.label"
          :path="f.key"
          :class="f.span === 2 ? 'gapb-span2' : ''"
        >
          <NInput
            v-if="!f.type || f.type === 'input'"
            v-model:value="inner[f.key] as string"
            :placeholder="f.placeholder || `请输入${f.label}`"
            clearable
          />
          <NInput
            v-else-if="f.type === 'textarea'"
            v-model:value="inner[f.key] as string"
            type="textarea"
            :rows="3"
            :placeholder="f.placeholder || `请输入${f.label}`"
          />
          <NSelect
            v-else-if="f.type === 'select'"
            v-model:value="inner[f.key] as string | number"
            :options="f.options || []"
            :placeholder="f.placeholder || `请选择${f.label}`"
            clearable
          />
          <NInputNumber
            v-else-if="f.type === 'number'"
            v-model:value="inner[f.key] as number | null"
            :min="f.min"
            :max="f.max"
            :placeholder="f.placeholder || `请输入${f.label}`"
            class="gapb-num"
          />
        </NFormItem>
      </div>
    </NForm>
    <div class="gapb-hint">{{ hint }}</div>
    <template #footer>
      <div class="gapb-footer">
        <NButton size="small" @click="close">取消</NButton>
        <NButton size="small" type="primary" @click="handleSubmit">{{ submitText }}</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.gapb-modal-md {
  width: 600px;
  max-width: 94vw;
}
.gapb-modal-lg {
  width: 720px;
  max-width: 94vw;
}
.gapb-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 12px;
}
.gapb-span2 {
  grid-column: span 2;
}
.gapb-num {
  width: 100%;
}
.gapb-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted, #909399);
  line-height: 1.6;
}
.gapb-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 640px) {
  .gapb-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .gapb-span2 {
    grid-column: span 1;
  }
}
</style>
