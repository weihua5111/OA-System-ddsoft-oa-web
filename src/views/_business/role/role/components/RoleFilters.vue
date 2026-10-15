<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NIcon, NTag } from 'naive-ui';
import { $t } from '@/locales';
import { dataScopeOptions } from '../types';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'RoleFilters'
});

interface Props {
  modelValue: Api.System.RoleSearchParams;
}

interface Emits {
  (e: 'update:modelValue', value: Api.System.RoleSearchParams): void;
  (e: 'search'): void;
  (e: 'reset'): void;
}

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
      <div class="filter-row">
        <NFormItem label="角色名称" label-placement="left" label-width="auto" label-align="right" path="roleName">
          <NInput
            v-model:value="formData.roleName"
            placeholder="请输入角色名称"
            clearable
            style="width: 160px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="角色标识" label-placement="left" label-width="auto" label-align="right" path="roleKey">
          <NInput
            v-model:value="formData.roleKey"
            placeholder="请输入角色标识"
            clearable
            style="width: 160px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="状态" label-placement="left" label-width="auto" label-align="right" path="status">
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
        <NFormItem label="数据范围" label-placement="left" label-width="auto" label-align="right" path="params">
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
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </template>
              搜索
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <NIcon aria-hidden="true"><CloseOutline /></NIcon>
              </template>
              重置
            </NButton>
          </NSpace>
        </NFormItem>
      </div>
    </NCard>
  </NSpace>
</template>

<style scoped>
/* 外层用原生 flex 容器，绕开 NSpace 给子元素包 div 加 max-width:100% 的问题 */
.filter-row {
  display: flex;
  flex-wrap: nowrap; /* 强制不换行 */
  align-items: center; /* 所有元素垂直居中 */
  gap: 12px; /* 元素间距 */
}
/* NFormItem 在 flex 容器中只占内容宽度，不撑满 */
.filter-row :deep(.n-form-item) {
  flex: none;
  align-items: center;
}
/* label-placement=left 时让 label 与输入框在同一水平基线 */
.filter-row :deep(.n-form-item--left-labelled .n-form-item-label) {
  padding: 0 8px 0 0;
}
</style>
