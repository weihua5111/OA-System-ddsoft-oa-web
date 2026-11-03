<script setup lang="ts">
/**
 * 客户高级筛选 · 设置筛选字段弹窗（原型《设置筛选字段》）
 *
 * 20261029-chenweihua：原型这一弹窗管的是「高级筛选面板上出现哪几行」，
 * 不是「用哪几个字段去筛」—— 筛选用哪些值是面板上每一行自己的事，
 * 这里只决定**行**的取舍。原型的硬约束是「不得少于5项，最多支持7个」，
 * 少了面板太空，多了面板会被撑出屏幕，所以越界时直接拦在提交前。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NCheckbox, NCheckboxGroup, NModal, NSpace, NText } from 'naive-ui';
import {
  CRM_CUSTOMER_FILTER_FIELDS,
  CRM_CUSTOMER_FILTER_FIELD_DEFAULTS,
  CRM_CUSTOMER_FILTER_FIELD_MAX,
  CRM_CUSTOMER_FILTER_FIELD_MIN,
  CRM_CUSTOMER_FILTER_FIELD_NOTE,
  CRM_CUSTOMER_FILTER_FIELD_RESTORE,
  CRM_CUSTOMER_FILTER_FIELD_TITLE
} from './customerQuickSearch';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 当前启用的筛选字段 */
  value: string[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 确认后的字段集合 */
  'update:value': [value: string[]];
}>();

/** 弹窗里的临时选择 */
const selected = ref<string[]>([]);

/** 打开时把外部值灌进来 */
watch(
  () => props.show,
  show => {
    if (!show) return;
    selected.value = [...props.value];
  },
  { immediate: true }
);

/** 是否越界 */
const overLimit = computed(() => selected.value.length > CRM_CUSTOMER_FILTER_FIELD_MAX);
const underLimit = computed(() => selected.value.length < CRM_CUSTOMER_FILTER_FIELD_MIN);

/** 恢复默认 */
function handleRestore(): void {
  selected.value = [...CRM_CUSTOMER_FILTER_FIELD_DEFAULTS];
}

/** 确认 */
function handleConfirm(): void {
  if (underLimit.value || overLimit.value) return;
  emit('update:value', [...selected.value]);
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    style="width: 460px; max-height: 85vh"
    :title="CRM_CUSTOMER_FILTER_FIELD_TITLE"
    @update:show="v => emit('update:show', v)"
  >
    <NAlert type="info" :bordered="false" size="small" class="crm-filter-field__note">
      {{ CRM_CUSTOMER_FILTER_FIELD_NOTE }}
    </NAlert>

    <NCheckboxGroup :value="selected" @update:value="v => (selected = v as string[])">
      <NSpace vertical :size="4" class="crm-filter-field__list">
        <NCheckbox v-for="field in CRM_CUSTOMER_FILTER_FIELDS" :key="field.value" :value="field.value">
          {{ field.label }}
        </NCheckbox>
      </NSpace>
    </NCheckboxGroup>

    <NText v-if="underLimit || overLimit" depth="3" class="crm-filter-field__count">
      已选 {{ selected.length }} 项，需要 {{ CRM_CUSTOMER_FILTER_FIELD_MIN }} ~ {{ CRM_CUSTOMER_FILTER_FIELD_MAX }} 项
    </NText>

    <template #footer>
      <NSpace justify="space-between">
        <NButton size="small" @click="handleRestore">{{ CRM_CUSTOMER_FILTER_FIELD_RESTORE }}</NButton>
        <NSpace :size="8">
          <NButton @click="emit('update:show', false)">取消</NButton>
          <NButton type="primary" :disabled="underLimit || overLimit" @click="handleConfirm">确定</NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-filter-field__note {
  margin-bottom: 10px;
}

.crm-filter-field__list {
  max-height: 360px;
  overflow-y: auto;
}

.crm-filter-field__count {
  display: block;
  margin-top: 8px;
  font-size: 12px;
}
</style>
