<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { fetchDictionaryTypes } from '../api';

defineOptions({
  name: 'DictTypeSelect'
});

interface Props {
  modelValue?: string;
  placeholder?: string;
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: '请选择字典类型'
});

interface Emits {
  (e: 'update:modelValue', value: string): void;
}

const emit = defineEmits<Emits>();

const options = ref<{ label: string; value: string }[]>([]);
const loading = ref(false);

async function loadOptions() {
  loading.value = true;
  try {
    const { error, data } = await fetchDictionaryTypes();
    if (!error && data) {
      options.value = data.map(type => ({ label: type, value: type }));
    }
  } finally {
    loading.value = false;
  }
}

function handleUpdateValue(value: string) {
  emit('update:modelValue', value);
}

onMounted(() => {
  loadOptions();
});
</script>

<template>
  <NSelect
    :model-value="modelValue"
    :options="options"
    :placeholder="placeholder"
    :loading="loading"
    filterable
    clearable
    @update:model-value="handleUpdateValue"
  />
</template>

<style scoped></style>
