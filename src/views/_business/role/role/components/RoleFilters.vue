<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NIcon } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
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

/** 筛选条件本地副本：与外部 modelValue 双向同步，点「搜索」才把条件提交给列表请求 */
const formData = ref<Api.System.RoleSearchParams>({
  pageNum: 1,
  pageSize: 10,
  roleName: null,
  roleKey: null,
  status: null,
  params: {}
});

/** 数据范围存在 params.dataScope 里，这里包一层 computed 方便 v-model 直接绑定 */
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

/** 搜索：把本地筛选条件回传给父级并触发列表刷新 */
function handleSearch() {
  emit('update:modelValue', { ...formData.value });
  emit('search');
}

/** 重置：清空所有筛选条件（保留分页默认值）并触发列表刷新 */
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
</script>

<!--
  20261015 重写：原先用 NFormItem 包裹每个控件，其内部是「label/输入/feedback」三行 grid，
  即使去掉 label 也会带来额外高度与基线偏移，导致与卡片头部右侧 28px 按钮组不在同一水平线。
  现在控件直接平铺进 flex 行——所有控件统一 medium 尺寸（32px 高），由 align-items:center
  保证与标题、右侧按钮组在同一水平横线上。字段语义由 placeholder 承担。
-->
<template>
  <div class="filter-row">
    <NInput
      v-model:value="formData.roleName"
      placeholder="角色名称"
      clearable
      style="width: 140px"
      @keyup.enter="handleSearch"
    />
    <NInput
      v-model:value="formData.roleKey"
      placeholder="角色标识"
      clearable
      style="width: 140px"
      @keyup.enter="handleSearch"
    />
    <NSelect
      v-model:value="formData.status"
      placeholder="状态"
      clearable
      :options="[
        { value: '0', label: '正常' },
        { value: '1', label: '停用' }
      ]"
      style="width: 100px"
    />
    <NSelect
      v-model:value="dataScopeValue"
      placeholder="数据范围"
      clearable
      :options="dataScopeOptions"
      style="width: 120px"
    />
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
  </div>
</template>

<style scoped>
/* 单行筛选条：垂直居中、固定间距；控件本身高度一致(32px)，无需再做基线补偿 */
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
/* 控件为固定宽度，禁止 flex 收缩，避免挤压后 placeholder 截断 */
.filter-row > * {
  flex: none;
}
</style>
