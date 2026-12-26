<script setup lang="ts">
import { ref, watch } from 'vue';
import { NIcon } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import { useDict } from '@/hooks/business/dict';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'DeptFilters'
});

// 与 dept/index.vue 搜索模型一致：补充 RuoYi 基类 params
type DeptSearchModel = Api.System.DeptSearchParams & {
  params?: Record<string, unknown>;
};

interface Props {
  modelValue: DeptSearchModel;
}

interface Emits {
  (e: 'update:modelValue', value: DeptSearchModel): void;
  (e: 'search'): void;
  (e: 'reset'): void;
}

// 状态字典：与旧 dept-search 用同一份 sys_normal_disable，保证选项与 DictTag 一致
const { options: statusOptions } = useDict('sys_normal_disable', false);

// 默认条件（用于重置）：与 index.vue 中 searchParams 初值保持一致
function createDefault(): DeptSearchModel {
  return { deptName: null, status: null, params: {} };
}

// 本地副本：仅点击「搜索」时才把条件同步回父级，避免边输入边请求
const formData = ref<DeptSearchModel>(createDefault());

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
  formData.value = createDefault();
  emit('update:modelValue', { ...formData.value });
  emit('reset');
}
</script>

<!--
  20261016：参考 /system/role 的 RoleFilters，把搜索从独立卡片改成嵌入表格头部的一行紧凑筛选条。
  控件不带 NFormItem（NFormItem 内部是「label/输入/feedback」三行 grid，会额外撑高，
  与右侧 28px 操作按钮组不同基线）；字段语义交由 placeholder 承担；所有控件统一 medium(32px)，
  由 align-items:center 保证与标题、右侧按钮组在同一水平线。
-->
<template>
  <div class="filter-row">
    <NInput
      v-model:value="formData.deptName"
      placeholder="部门名称"
      clearable
      style="width: 160px"
      @keyup.enter="handleSearch"
    />
    <NSelect
      v-model:value="formData.status"
      placeholder="状态"
      clearable
      :options="statusOptions"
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
/* 单行筛选条：垂直居中、固定间距；控件等高(32px)，无需基线补偿 */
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
