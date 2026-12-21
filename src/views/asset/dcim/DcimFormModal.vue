<script setup lang="ts">
// DCIM 通用表单弹框：字段驱动，统一 NModal/NForm 视觉与校验入口，各域不再各写一套表单壳。
// 依赖：naive-ui。被依赖：DCIM 各业务页（资产/机柜/端口/IP/告警/变更/值班/能效/安全）。
// 约束：只负责收集与基础必填校验，提交动作由父组件调用真实后端接口；失败由请求层提示、窗口不关闭。
import { ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NDatePicker,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import type { FormField } from './dcim-model';

const props = withDefaults(
  defineProps<{
    show: boolean;
    title: string;
    fields: FormField[];
    model: Record<string, any>;
    width?: string;
    saving?: boolean;
  }>(),
  { width: '640px', saving: false }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', payload: Record<string, any>): void;
}>();

const message = useMessage();
const draft = ref<Record<string, any>>({});

watch(
  () => props.show,
  visible => {
    if (visible) draft.value = { ...props.model };
  }
);

function submit(): void {
  for (const field of props.fields) {
    const value = draft.value[field.key];
    if (field.required && (value === null || value === undefined || value === '')) {
      message.warning(`请填写「${field.label}」`);
      return;
    }
  }
  emit('submit', { ...draft.value });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="title"
    :style="{ width }"
    :mask-closable="false"
    @update:show="value => emit('update:show', value)"
  >
    <div class="dcim-form-grid">
      <NFormItem
        v-for="field in fields"
        :key="field.key"
        :label="field.label"
        :class="{ 'is-wide': field.span === 2 }"
        :show-feedback="false"
      >
        <NInput
          v-if="!field.type || field.type === 'text'"
          v-model:value="draft[field.key]"
          :placeholder="field.placeholder || `请输入${field.label}`"
          :disabled="field.disabled"
          clearable
        />
        <NInput
          v-else-if="field.type === 'textarea'"
          v-model:value="draft[field.key]"
          type="textarea"
          :rows="2"
          :placeholder="field.placeholder || `请输入${field.label}`"
        />
        <NInputNumber
          v-else-if="field.type === 'number'"
          v-model:value="draft[field.key]"
          :min="field.min"
          :max="field.max"
          :step="field.step"
          :disabled="field.disabled"
          :placeholder="field.placeholder || `请输入${field.label}`"
          class="dcim-full"
        />
        <NSelect
          v-else-if="field.type === 'select'"
          v-model:value="draft[field.key]"
          :options="field.options || []"
          :placeholder="field.placeholder || `请选择${field.label}`"
          :disabled="field.disabled"
          clearable
          filterable
        />
        <NDatePicker
          v-else-if="field.type === 'date'"
          v-model:formatted-value="draft[field.key]"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="dcim-full"
        />
        <NDatePicker
          v-else-if="field.type === 'datetime'"
          v-model:formatted-value="draft[field.key]"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="dcim-full"
        />
        <NCheckbox v-else-if="field.type === 'checkbox'" v-model:checked="draft[field.key]" />
      </NFormItem>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" :loading="saving" @click="submit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.dcim-full {
  width: 100%;
}
.dcim-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}

.dcim-form-grid .is-wide {
  grid-column: 1 / -1;
}

@media (max-width: 720px) {
  .dcim-form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
