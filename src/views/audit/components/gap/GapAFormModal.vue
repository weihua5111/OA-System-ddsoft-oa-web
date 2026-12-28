<script setup lang="ts">
// 20261227-AUDIT-TOP-TIER-3.0 L2-A：通用演示表单弹窗（新增/编辑共用）。
// 仅做前端必填与范围校验，校验通过后把表单值抛给页面写入内存态；不请求后端。
import { reactive, watch } from 'vue';
import { NButton, NDatePicker, NDrawer, NDrawerContent, NInput, NInputNumber, NSelect } from 'naive-ui';
import { toastError } from '../../feedback';
import type { GapAField } from './gapA-kit';

const props = withDefaults(
  defineProps<{
    show: boolean;
    title: string;
    fields: GapAField[];
    model: Record<string, any>;
    submitText?: string;
    saving?: boolean;
    width?: number;
    hint?: string;
  }>(),
  {
    submitText: '保存',
    saving: false,
    width: 560,
    hint: '演示写入仅保存在当前页面内存中，刷新页面后复位，不影响既有演示数据与编号。'
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', values: Record<string, any>): void;
}>();

const form = reactive<Record<string, any>>({});
const errors = reactive<Record<string, string>>({});

watch(
  () => props.show,
  open => {
    if (!open) return;
    for (const field of props.fields) {
      const current = props.model[field.key];
      form[field.key] =
        current !== undefined && current !== null
          ? current
          : (field.defaultValue ?? (field.type === 'select' ? null : ''));
      errors[field.key] = '';
    }
  },
  { immediate: true }
);

function close(): void {
  emit('update:show', false);
}

function validate(): boolean {
  let valid = true;
  for (const field of props.fields) {
    const value = form[field.key];
    const empty =
      value === '' || value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));
    if (field.required && empty) {
      errors[field.key] = `请填写${field.label}`;
      valid = false;
    } else if (field.type === 'number' && !empty) {
      const num = Number(value);
      if (Number.isNaN(num)) {
        errors[field.key] = `${field.label}必须为数字`;
        valid = false;
      } else if (field.min !== undefined && num < field.min) {
        errors[field.key] = `${field.label}不能小于 ${field.min}`;
        valid = false;
      } else if (field.max !== undefined && num > field.max) {
        errors[field.key] = `${field.label}不能大于 ${field.max}`;
        valid = false;
      }
    }
  }
  return valid;
}

function submit(): void {
  if (!validate()) {
    toastError('请检查表单必填项与取值范围后再提交');
    return;
  }
  emit('submit', { ...form });
}
</script>

<template>
  <NDrawer :show="show" :width="width" placement="right" @update:show="close">
    <NDrawerContent :title="title" closable>
      <div class="gapa-form-hint">{{ hint }}</div>
      <div class="gapa-form-grid">
        <div
          v-for="field in fields"
          :key="field.key"
          class="gapa-f-row"
          :class="{ span2: field.span || field.type === 'textarea' }"
        >
          <label>
            {{ field.label }}
            <i v-if="field.required">*</i>
          </label>
          <div class="gapa-f-ctl">
            <NInput
              v-if="!field.type || field.type === 'text'"
              v-model:value="form[field.key]"
              size="small"
              :placeholder="field.placeholder || `请输入${field.label}`"
              maxlength="120"
            />
            <NInput
              v-else-if="field.type === 'textarea'"
              v-model:value="form[field.key]"
              type="textarea"
              size="small"
              :rows="3"
              :placeholder="field.placeholder || `请输入${field.label}`"
            />
            <NInputNumber
              v-else-if="field.type === 'number'"
              v-model:value="form[field.key]"
              size="small"
              class="gapa-full"
              :min="field.min"
              :max="field.max"
              :placeholder="field.placeholder || `请输入${field.label}`"
            />
            <NSelect
              v-else-if="field.type === 'select'"
              v-model:value="form[field.key]"
              size="small"
              clearable
              :options="field.options || []"
              :placeholder="field.placeholder || `请选择${field.label}`"
            />
            <NDatePicker
              v-else-if="field.type === 'date'"
              v-model:formatted-value="form[field.key]"
              type="date"
              value-format="yyyy-MM-dd"
              size="small"
              class="gapa-full"
              :placeholder="field.placeholder || `请选择${field.label}`"
            />
            <div v-if="errors[field.key]" class="gapa-f-err">{{ errors[field.key] }}</div>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="gapa-m-foot">
          <NButton size="small" @click="close">取消</NButton>
          <NButton size="small" type="primary" :loading="saving" @click="submit">{{ submitText }}</NButton>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.gapa-form-hint {
  margin-bottom: 14px;
  padding: 8px 12px;
  border: 1px dashed var(--pv-border, var(--pv-border-soft));
  border-radius: var(--pv-radius, 6px);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 12px;
  line-height: 1.6;
}
.gapa-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.gapa-f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
  font-size: 12px;
}
.gapa-f-row.span2 {
  grid-column: 1 / -1;
}
.gapa-f-row label {
  padding-top: 4px;
  color: var(--pv-text-2);
}
.gapa-f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
.gapa-f-ctl {
  min-width: 0;
}
.gapa-full {
  width: 100%;
}
.gapa-f-err {
  margin-top: 4px;
  color: var(--pv-error);
  font-size: 11px;
  line-height: 1.4;
}
.gapa-m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
