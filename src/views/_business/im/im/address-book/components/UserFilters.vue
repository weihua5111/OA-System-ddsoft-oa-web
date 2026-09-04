<script setup lang="ts">
/**
 * FlowEngine IM 用户筛选组件
 * 通讯录搜索和筛选组件
 * @author chenweihua
 */
import { ref, onMounted } from 'vue';
import { NInput, NSelect, NButton, NSpace, NAutoComplete } from 'naive-ui';

import { fetchPositionList } from '../../api';

interface Props {
  searchName?: string;
  position?: string | null;
}

interface Position {
  value: string;
  name: string;
}

const props = withDefaults(defineProps<Props>(), {
  searchName: '',
  position: null,
});

const emit = defineEmits<{
  (e: 'update:searchName', value: string): void;
  (e: 'update:position', value: string | null): void;
  (e: 'search'): void;
  (e: 'filter-change', value: string | null): void;
}>();

// 岗位列表
const positionOptions = ref<{ label: string; value: string }[]>([]);
const positionList = ref<Position[]>([]);

// 搜索名称
const localSearchName = ref(props.searchName);

// 加载岗位列表
async function loadPositions() {
  try {
    const res = await fetchPositionList();
    if (res.data) {
      positionList.value = res.data;
      positionOptions.value = res.data.map((p: Position) => ({
        label: p.name,
        value: p.value,
      }));
    }
  } catch (error) {
    console.error('加载岗位列表失败', error);
  }
}

// 搜索名称变化
function handleSearchNameChange(value: string) {
  emit('update:searchName', value);
}

// 职位筛选变化
function handlePositionChange(value: string | null) {
  emit('update:position', value);
  emit('filter-change', value);
}

// 执行搜索
function handleSearch() {
  emit('search');
}

// 重置筛选
function handleReset() {
  emit('update:searchName', '');
  emit('update:position', null);
  emit('filter-change', null);
  emit('search');
}

// 自动完成过滤
const positionSuggestions = ref<string[]>([]);
function handleSearchInput(value: string) {
  if (value) {
    positionSuggestions.value = positionList.value
      .filter((p) => p.name.includes(value))
      .map((p) => p.name);
  } else {
    positionSuggestions.value = [];
  }
}

// 初始化
onMounted(() => {
  loadPositions();
});
</script>

<template>
  <div class="user-filters">
    <NSpace align="center" :size="12">
      <NInput
        v-model:value="localSearchName"
        placeholder="搜索姓名..."
        clearable
        style="width: 200px"
        @update:value="handleSearchNameChange"
        @keyup.enter="handleSearch"
      >
        <template #prefix>
          <i class="i-carbon-search text-gray-400" />
        </template>
      </NInput>

      <NSelect
        :value="position"
        :options="positionOptions"
        placeholder="选择岗位"
        clearable
        style="width: 160px"
        @update:value="handlePositionChange"
      />

      <NButton type="primary" @click="handleSearch">
        <i class="i-carbon-search mr-1" />
        搜索
      </NButton>

      <NButton @click="handleReset">
        <i class="i-carbon-reset mr-1" />
        重置
      </NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.user-filters {
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
}
</style>
