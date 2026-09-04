<template>
  <n-select
    v-model="v"
    :multiple="multiple"
    :options="selectorOptions"
    :render-label="renderLabel"
    @update:value="onChange"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue';
import { NSelect } from 'naive-ui';

import { excelApi } from '@/service/api/excel';

export interface SelectorItem {
  name: string;
  orderId: string | number;
  [key: string]: any;
}

const props = defineProps<{
  multiple?: boolean;
  value?: SelectorItem[];
}>();

const emit = defineEmits(['on-change']);

const selectors = ref<SelectorItem[]>([]);
const v = ref<string | string[] | number | number[]>('');

const selectorOptions = computed(() =>
  selectors.value.map((item) => ({
    label: item.name,
    value: item.orderId,
  })),
);

function renderLabel(option: { label: string; value: any }) {
  return option.label;
}

watch(
  () => props.value,
  (val) => {
    if (props.multiple) {
      v.value = (val || []).map((item: SelectorItem) => item.orderId);
    } else {
      if (val && val.length > 0) {
        v.value = val[0].orderId;
      }
    }
  },
  { immediate: true },
);

onMounted(async () => {
  await getDataSelector();
});

async function getDataSelector() {
  try {
    const res = await excelApi.getExcelDataSelectorList();
    if (res.data) {
      selectors.value = res.data;
    }
  } catch (e) {
    console.error('Failed to load data selectors:', e);
  }
}

function onChange(value: string | string[] | number | number[]) {
  const values = Array.isArray(value) ? value : [value];
  const filtered = selectors.value.filter((item) => values.includes(item.orderId));
  emit('on-change', filtered);
}
</script>
