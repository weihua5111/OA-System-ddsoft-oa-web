<template>
  <n-select
    v-model:value="valueModel"
    :options="categoryOptions"
    :placeholder="placeholder"
    :clearable="clearable"
    :disabled="disabled"
  />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { getCategories } from '../api/designTemplate';
import type { DesignTemplateCategory } from '../api/designTemplate';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
    clearable?: boolean;
    disabled?: boolean;
  }>(),
  {
    placeholder: '请选择分类',
    clearable: true,
    disabled: false,
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const categories = ref<DesignTemplateCategory[]>([]);

const categoryOptions = computed(() => {
  return categories.value.map((cat) => ({
    label: cat.categoryName,
    value: cat.categoryCode,
  }));
});

const valueModel = computed({
  get: () => props.modelValue ?? '',
  set: (val: string) => emit('update:modelValue', val)
});


const loadCategories = async () => {
  try {
    const res = await getCategories();
    if (res) {
      categories.value = res;
    }
  } catch (error) {
    console.error('加载分类失败', error);
  }
};

onMounted(() => {
  loadCategories();
});
</script>
