<script setup lang="ts">
/**
 * 餐饮食堂视图
 * j前端参考: meal.vue
 *
 * 功能说明：
 * 1. 餐饮食堂首页
 * 2. 今日菜单展示
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NIcon, NTag, useMessage } from 'naive-ui';
import { RestaurantOutline } from '@vicons/ionicons5';

const message = useMessage();
const loading = ref(false);

const todayMenu = ref([
  { id: '1', name: '红烧肉', price: 12, category: '荤菜', remain: 50 },
  { id: '2', name: '炒青菜', price: 5, category: '素菜', remain: 100 },
  { id: '3', name: '番茄蛋汤', price: 3, category: '汤类', remain: 80 }
]);

const categories = ['全部', '荤菜', '素菜', '汤类'];
const selectedCategory = ref('全部');

function filterByCategory(cat: string) {
  selectedCategory.value = cat;
  message.info(`筛选: ${cat}`);
}

function handleOrder(item: { id: string; name: string }) {
  message.info(`预约: ${item.name}`);
}

onMounted(() => {
  // 加载菜单
});
</script>

<template>
  <div class="meal-view">
    <div class="page-header">
      <div class="header-icon">
        <NIcon :component="RestaurantOutline" :size="32" aria-hidden="true" />
      </div>
      <div class="header-info">
        <h2>餐饮食堂</h2>
        <p>美味餐食，轻松预约</p>
      </div>
    </div>

    <NCard title="今日菜单" :bordered="false" style="border-radius: 8px; margin-top: 16px">
      <div class="category-tabs">
        <NTag
          v-for="cat in categories"
          :key="cat"
          :type="selectedCategory === cat ? 'primary' : 'default'"
          @click="filterByCategory(cat)"
        >
          {{ cat }}
        </NTag>
      </div>

      <div class="menu-grid">
        <div v-for="item in todayMenu" :key="item.id" class="menu-item">
          <div class="menu-icon">
            <NIcon :component="RestaurantOutline" :size="32" aria-hidden="true" />
          </div>
          <div class="menu-info">
            <div class="menu-name">{{ item.name }}</div>
            <div class="menu-meta">
              <NTag size="small">{{ item.category }}</NTag>
              <span class="menu-price">¥{{ item.price }}</span>
            </div>
            <div class="menu-remain">剩余: {{ item.remain }}</div>
          </div>
          <NButton type="primary" size="small" @click="handleOrder(item)">预约</NButton>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.meal-view {
  padding: 16px;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.header-icon {
  width: 64px;
  height: 64px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.header-info h2 {
  margin: 0 0 4px 0;
  font-size: 20px;
}

.header-info p {
  margin: 0;
  font-size: 14px;
  opacity: 0.9;
}

.category-tabs {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.menu-item:hover {
  background: var(--fill-3);
  transform: translateY(-2px);
}

.menu-icon {
  width: 56px;
  height: 56px;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgb(var(--primary-color));
}

.menu-info {
  flex: 1;
}

.menu-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.menu-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.menu-price {
  font-size: 16px;
  font-weight: 600;
  color: #f56c6c;
}

.menu-remain {
  font-size: 12px;
  color: var(--text-3);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
