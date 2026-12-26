<script setup lang="ts">
/**
 * 待办合同列表组件
 * @author chenweihua
 */
import { onMounted, ref } from 'vue';
import type { ContractListItem } from '@/service/api/contract-types';

const props = withDefaults(defineProps<Props>(), {
  type: 'todo'
});

const emit = defineEmits<{
  (e: 'item-click', item: ContractListItem): void;
  (e: 'type-change', key: string): void;
}>();

defineOptions({ name: 'ContractTodoList' });

interface Props {
  type: 'todo' | 'performing' | 'expiring' | 'risk';
}

/** 演示数据的合同分类使用中文标签，视图行类型放宽 type 为字符串 */
type TodoRow = Omit<ContractListItem, 'type'> & { type?: string };

const loading = ref(false);
const dataList = ref<TodoRow[]>([]);

const columns = [
  { title: '合同名称', key: 'name', width: 200, ellipsis: true },
  { title: '合同分类', key: 'type', width: 100 },
  { title: '合同金额', key: 'contractMoney', width: 120 }
];

const tabOptions = [
  { key: 'todo', label: '待办合同' },
  { key: 'performing', label: '履约中合同' },
  { key: 'expiring', label: '即将过期合同' },
  { key: 'risk', label: '风险合同' }
];

function handleTabChange(key: string) {
  emit('type-change', key);
}

onMounted(() => {
  // 模拟数据
  dataList.value = [
    { id: 1, name: '劳动合同', type: '一级合同', contractMoney: 22200 },
    { id: 2, name: '采购合同A', type: '二级合同', contractMoney: 50000 },
    { id: 3, name: '服务协议', type: '三级合同', contractMoney: 35000 }
  ];
});
</script>

<template>
  <div class="todo-list">
    <div class="list-header">
      <NTabs :value="type" @update:value="handleTabChange">
        <NTab v-for="tab in tabOptions" :key="tab.key" :name="tab.key">
          {{ tab.label }}
          <NBadge :value="3" :max="99" />
        </NTab>
      </NTabs>
    </div>

    <NTable :columns="columns" :data="dataList" :loading="loading" :bordered="false" size="small">
      <template #empty>
        <div class="empty-text">暂无数据</div>
      </template>
    </NTable>
  </div>
</template>

<style scoped>
.todo-list {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.list-header {
  padding: 0 0 12px 0;
  border-bottom: 1px solid var(--n-border-color);
  margin-bottom: 12px;
}

.empty-text {
  padding: 40px 0;
  color: var(--n-text-color-3);
}
</style>
