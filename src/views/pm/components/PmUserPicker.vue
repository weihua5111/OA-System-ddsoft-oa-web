<script setup lang="ts">
// 20261127-chenweihua：成员选择器——轻量用户接口 /pm/meta/users，远程搜索
import { ref, watch } from 'vue';
import { pmMetaApi } from '@/service/api/pm';
import type { PmUserOption } from '@/types/api/pm';

const props = defineProps<{ modelValue?: string | null; disabled?: boolean }>();
const emit = defineEmits<{ (e: 'update:modelValue', v: string | null): void }>();

const options = ref<{ label: string; value: string }[]>([]);
const loading = ref(false);

async function search(keyword: string) {
  loading.value = true;
  try {
    const users: PmUserOption[] = (await pmMetaApi.users(keyword)) || [];
    options.value = users.map(u => ({
      label: `${u.nickName}${u.deptName ? `（${u.deptName}）` : ''}`,
      value: String(u.userId)
    }));
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  v => {
    if (v && !options.value.some(o => o.value === v)) {
      search('');
    }
  },
  { immediate: true }
);

function onChange(v: string | null) {
  emit('update:modelValue', v);
}
</script>

<template>
  <NSelect
    :value="modelValue ?? null"
    :options="options"
    :loading="loading"
    :disabled="disabled"
    filterable
    remote
    clearable
    placeholder="搜索成员"
    @search="search"
    @update:value="onChange"
  />
</template>
