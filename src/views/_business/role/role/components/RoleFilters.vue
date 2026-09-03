<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NTag, NIcon } from 'naive-ui';
;
import { $t } from '@/locales';
import { dataScopeOptions } from '../types';

defineOptions({
  name: 'RoleFilters'
});

interface Props {
  modelValue: Api.System.RoleSearchParams;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'update:modelValue', value: Api.System.RoleSearchParams): void;
  (e: 'search'): void;
  (e: 'reset'): void;
}

const emit = defineEmits<Emits>();

const formData = ref<Api.System.RoleSearchParams>({
  pageNum: 1,
  pageSize: 10,
  roleName: null,
  roleKey: null,
  status: null,
  params: {}
});

const dataScopeValue = computed({
  get: () => (formData.value.params || {}).dataScope,
  set: val => {
    if (!formData.value.params) formData.value.params = {};
    formData.value.params.dataScope = val;
  }
});

watch(
  () => props.modelValue,
  val => {
    formData.value = { ...val };
  },
  { immediate: true, deep: true }
);

function handleSearch() {
  emit('update:modelValue', { ...formData.value });
  emit('search');
}

function handleReset() {
  formData.value = {
    pageNum: 1,
    pageSize: 10,
    roleName: null,
    roleKey: null,
    status: null,
    params: {}
  };
  emit('update:modelValue', { ...formData.value });
  emit('reset');
}

function getDataScopeLabel(value: string | undefined): string {
  if (!value) return '-';
  const option = dataScopeOptions.find(opt => opt.value === value);
  return option?.label || value;
}
</script>

<template>
  <NSpace vertical :size="12">
    <NCard :bordered="false" size="small">
      <NSpace wrap :size="12">
        <NFormItem label="角色名称" path="roleName">
          <NInput
            v-model:value="formData.roleName"
            placeholder="请输入角色名称"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="角色标识" path="roleKey">
          <NInput
            v-model:value="formData.roleKey"
            placeholder="请输入角色标识"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="状态" path="status">
          <NSelect
            v-model:value="formData.status"
            placeholder="请选择状态"
            clearable
            :options="[
              { value: '0', label: '正常' },
              { value: '1', label: '停用' }
            ]"
            style="width: 120px"
          />
        </NFormItem>
        <NFormItem label="数据范围" path="params">
          <NSelect
            v-model:value="dataScopeValue"
            placeholder="请选择数据范围"
            clearable
            :options="dataScopeOptions"
            style="width: 140px"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <n-icon aria-hidden="true"><search-outline /></n-icon>
              </template>
              搜索
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <n-icon aria-hidden="true"><close-outline /></n-icon>
              </template>
              重置
            </NButton>
          </NSpace>
        </NFormItem>
      </NSpace>
    </NCard>
  </NSpace>
</template>

<style scoped></style>
