<script setup lang="ts">
/**
 * 我的订单视图
 * j前端参考: mealUserTable.vue
 *
 * 功能说明：
 * 1. 用户个人订单列表
 * 2. 订单取消
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';

const message = useMessage();
const loading = ref(false);

interface Order {
  id: string;
  menuName: string;
  price: number;
  orderTime: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

const orders = ref<Order[]>([
  { id: '1', menuName: '红烧肉套餐', price: 15, orderTime: '2026-04-03 11:30', status: 'pending' },
  { id: '2', menuName: '素炒青菜套餐', price: 8, orderTime: '2026-04-02 12:00', status: 'completed' }
]);

const columns: DataTableColumns<Order> = [
  { title: '订单号', key: 'id', width: 100 },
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
    width: 100,
    render(row) {
      return row.status === 'pending'
        ? h(
            NButton,
            { size: 'small', type: 'error', text: true, onClick: () => handleCancel(row) },
            { default: () => '取消订单' }
          )
        : null;
    }
  }
];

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
  <div class="meal-user-table-view">
    <NCard title="我的订单" :bordered="false" style="border-radius: 8px">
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
.meal-user-table-view {
  padding: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
