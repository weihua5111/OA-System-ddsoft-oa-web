<script setup lang="ts">
/**
 * 订单列表视图
 * j前端参考: mealAllTable.vue
 *
 * 功能说明：
 * 1. 所有订单列表
 * 2. 订单管理
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';

const message = useMessage();
const loading = ref(false);

interface Order {
  id: string;
  userName: string;
  menuName: string;
  price: number;
  orderTime: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

const orders = ref<Order[]>([
  { id: '1', userName: '张三', menuName: '红烧肉套餐', price: 15, orderTime: '2026-04-03 11:30', status: 'pending' },
  { id: '2', userName: '李四', menuName: '素炒青菜套餐', price: 8, orderTime: '2026-04-03 11:35', status: 'confirmed' }
]);

const columns: DataTableColumns<Order> = [
  { title: '订单号', key: 'id', width: 100 },
  { title: '用户名', key: 'userName', width: 100 },
  { title: '菜品', key: 'menuName', width: 150 },
  {
    title: '价格',
    key: 'price',
    width: 80,
    render(row) {
      return `¥${row.price}`;
    }
  },
  { title: '下单时间', key: 'orderTime', width: 160 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      const map: Record<string, { text: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
        pending: { text: '待确认', type: 'warning' },
        confirmed: { text: '已确认', type: 'info' },
        completed: { text: '已完成', type: 'success' },
        cancelled: { text: '已取消', type: 'default' }
      };
      return h(NTag, { type: map[row.status].type, size: 'small' }, { default: () => map[row.status].text });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render(row) {
      const children: ReturnType<typeof h>[] = [];
      if (row.status === 'pending') {
        children.push(
          h(
            NButton,
            { size: 'small', type: 'primary', text: true, onClick: () => handleConfirm(row) },
            { default: () => '确认' }
          )
        );
      }
      if (row.status !== 'completed' && row.status !== 'cancelled') {
        children.push(
          h(
            NButton,
            { size: 'small', type: 'error', text: true, onClick: () => handleCancel(row) },
            { default: () => '取消' }
          )
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => children });
    }
  }
];

function handleConfirm(order: Order) {
  order.status = 'confirmed';
  message.success('订单已确认');
}

function handleCancel(order: Order) {
  order.status = 'cancelled';
  message.success('订单已取消');
}

function handleRefresh() {
  message.success('刷新成功');
}

onMounted(() => {
  // 加载订单
});
</script>

<template>
  <div class="meal-all-table-view">
    <NCard title="订单列表" :bordered="false" style="border-radius: 8px">
      <template #header-extra>
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
      </template>

      <NSpin :show="loading">
        <NEmpty v-if="orders.length === 0" description="暂无订单" />
        <NDataTable v-else :columns="columns" :data="orders" :row-key="(row: Order) => row.id" />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.meal-all-table-view {
  padding: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
