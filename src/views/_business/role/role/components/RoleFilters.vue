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
  <!--
 20261015：去掉外层 NCard/NSpace 独立卡片包裹，本组件现在作为内联筛选行
       直接嵌入「角色列表」卡片头部（NCard #header 插槽）的左侧。 
-->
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
      <NSpace :wrap="false">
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
</template>

<style scoped>
/* 筛选行：所有元素锁在同一水平行、整体垂直居中、不换行。
   注意：不要在这里给 .n-form-item 设 align-items:center。
   Naive 的 left-labelled 表单项用的是 grid，label 的 grid-area 跨了「输入框行 + 反馈行」两行，
   一旦在外层把 align-items 改成 center，label 就会在这两行的高度里居中，文字整体下移约 12px，
   与输入框中心错开。保持 Naive 默认的 flex-start，label 才会贴在 32px 的输入框行内对齐。 */
.filter-row {
  display: flex;
  flex-wrap: nowrap; /* 强制不换行 */
  align-items: center; /* 各表单项作为整体在行内垂直居中 */
  gap: 12px; /* 元素间距 */
}
/* 表单项按内容宽度排列，不被压缩 */
.filter-row :deep(.n-form-item) {
  flex: none;
}
/* 嵌入卡片头部后不再需要校验反馈的 24px 占位，去掉后头部行高更紧凑 */
.filter-row :deep(.n-form-item-feedback-wrapper) {
  min-height: 0;
}
</style>
